-- 限流：没有登录，所以按"来源地址 + 当天"计数，超过上限就返回 busy。
-- 不存原始 IP：存的是 sha256(地址 + 日期 + 用途)，第二天就对不上了，也没法还原。两天前的计数会被清掉。
-- 另外每种用途都有一个全站每天的总上限，防止有人伪造来源地址绕过单个上限。
-- "让链接失效"（share_revoke）不限流：收回分享必须随时能用。

create table if not exists public.rate_hits (
  bucket text not null,
  day date not null default current_date,
  n integer not null default 0,
  primary key (bucket, day)
);

alter table public.rate_hits enable row level security;
revoke all on public.rate_hits from anon, authenticated;

-- 记一次，并回答"还在上限以内吗"。p_per_ip 是每个来源每天的上限，p_total 是全站每天的上限。
create or replace function public.rate_ok(p_kind text, p_per_ip integer, p_total integer) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  h json;
  ip text;
  mine integer;
  everyone integer;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  ip := btrim(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1), ''));
  if ip = '' then ip := 'unknown'; end if;

  insert into public.rate_hits (bucket, day, n)
  values (p_kind || ':' || public.share_hash(ip || ':' || current_date::text || ':' || p_kind), current_date, 1)
  on conflict (bucket, day) do update set n = public.rate_hits.n + 1
  returning n into mine;

  insert into public.rate_hits (bucket, day, n) values (p_kind || ':all', current_date, 1)
  on conflict (bucket, day) do update set n = public.rate_hits.n + 1
  returning n into everyone;

  -- 每天第一次有人用到这种用途时，顺手清掉两天前的计数
  if everyone = 1 then
    delete from public.rate_hits where day < current_date - 1;
  end if;

  return mine <= p_per_ip and everyone <= p_total;
end $$;

revoke all on function public.rate_ok(text, integer, integer) from public, anon, authenticated;

-- 保存分享：每个来源每天 400 次保存、20 条新分享、40 张新照片
create or replace function public.share_put(p_owner text, p_token text, p_snapshot jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  th text;
  oh text;
  cur public.shares%rowtype;
  photo text;
begin
  if p_owner is null or length(p_owner) not between 32 and 128
     or p_token is null or length(p_token) not between 24 and 128
     or p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or octet_length((p_snapshot - 'i')::text) > 4000 then
    return 'bad_request';
  end if;
  if p_snapshot ? 'i' then
    if jsonb_typeof(p_snapshot -> 'i') <> 'string' then return 'bad_request'; end if;
    photo := p_snapshot ->> 'i';
    if length(photo) > 160000 or photo !~ '^[A-Za-z0-9+/]+=*$' then return 'bad_request'; end if;
  end if;
  if not public.rate_ok('put', 400, 60000) then return 'busy'; end if;
  th := public.share_hash(p_token);
  oh := public.share_hash(p_owner);
  select * into cur from public.shares where token_hash = th;
  if not found then
    if not public.rate_ok('new', 20, 3000) then return 'busy'; end if;
    if photo is not null and not public.rate_ok('photo', 40, 5000) then return 'busy'; end if;
    insert into public.shares (token_hash, owner_hash, snapshot) values (th, oh, p_snapshot);
    return 'ok';
  end if;
  if cur.owner_hash <> oh then return 'forbidden'; end if;
  if cur.revoked then return 'revoked'; end if;
  -- 照片没换就不算一张新照片
  if photo is not null and photo is distinct from (cur.snapshot ->> 'i')
     and not public.rate_ok('photo', 40, 5000) then
    return 'busy';
  end if;
  update public.shares set snapshot = p_snapshot, updated_at = now() where token_hash = th;
  return 'ok';
end $$;

-- 读取分享：每个来源每天 3000 次
create or replace function public.share_get(p_token text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cur public.shares%rowtype;
  th text;
begin
  if p_token is null or length(p_token) not between 24 and 128 then
    return jsonb_build_object('status', 'not_found');
  end if;
  if not public.rate_ok('get', 3000, 300000) then
    return jsonb_build_object('status', 'busy');
  end if;
  th := public.share_hash(p_token);
  select * into cur from public.shares where token_hash = th;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if cur.revoked then return jsonb_build_object('status', 'revoked'); end if;
  if jsonb_typeof(cur.snapshot -> 'p') = 'number'
     and (cur.snapshot ->> 'p')::numeric < extract(epoch from now()) - 72 * 3600 then
    cur.snapshot := cur.snapshot - 'p' - 'i' - 'n';
    update public.shares set snapshot = cur.snapshot where token_hash = th;
  end if;
  return jsonb_build_object('status', 'ok', 'snapshot', cur.snapshot, 'updated_at', cur.updated_at);
end $$;

-- 报告：每个来源每天 10 条，全站每天 200 条
create or replace function public.report_put(p_place text, p_body text, p_link text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_place is null or p_body is null
     or char_length(p_place) not between 1 and 80
     or char_length(btrim(p_body)) not between 5 and 600
     or char_length(coalesce(p_link, '')) > 300 then
    return 'bad_request';
  end if;
  if not public.rate_ok('report', 10, 200) then
    return 'busy';
  end if;
  insert into public.reports (place, body, link) values (p_place, btrim(p_body), coalesce(p_link, ''));
  return 'ok';
end;
$$;
