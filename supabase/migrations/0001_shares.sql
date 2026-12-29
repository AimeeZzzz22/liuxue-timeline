-- 分享给爸妈的内容。在 Supabase 的 SQL Editor 里整段运行一次即可。
--
-- 设计：
-- 1. 服务器上只存"爸妈可以看到的那一份"（学校、第几站，以及孩子在分享设置里打开的项目）。
--    孩子没分享的内容不会离开手机。不存姓名、邮箱、手机号。
-- 2. 没有登录。孩子的手机上有两串随机字符：owner（证明"这条分享是我的"）和 token（放在给爸妈的链接里）。
--    数据库里只存它们的哈希，拿到数据库也还原不出链接。
-- 3. 表不对外开放（开了行级安全、没有任何策略）。读写只能通过下面三个函数。
-- 4. 让链接失效时，内容当场清空，不只是打个标记。

create table if not exists public.shares (
  token_hash text primary key,
  owner_hash text not null,
  snapshot   jsonb,
  revoked    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.shares enable row level security;
revoke all on public.shares from anon, authenticated;

create or replace function public.share_hash(p text) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;

-- 新建或更新一条分享。返回 ok / revoked / forbidden / bad_request
create or replace function public.share_put(p_owner text, p_token text, p_snapshot jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  th text;
  oh text;
  cur public.shares%rowtype;
begin
  if p_owner is null or length(p_owner) not between 32 and 128
     or p_token is null or length(p_token) not between 24 and 128
     or p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or octet_length(p_snapshot::text) > 4000 then
    return 'bad_request';
  end if;
  th := public.share_hash(p_token);
  oh := public.share_hash(p_owner);
  select * into cur from public.shares where token_hash = th;
  if not found then
    insert into public.shares (token_hash, owner_hash, snapshot) values (th, oh, p_snapshot);
    return 'ok';
  end if;
  if cur.owner_hash <> oh then return 'forbidden'; end if;
  if cur.revoked then return 'revoked'; end if;
  update public.shares set snapshot = p_snapshot, updated_at = now() where token_hash = th;
  return 'ok';
end $$;

-- 爸妈打开链接时读取。返回 {status: ok, snapshot, updated_at} / {status: revoked} / {status: not_found}
create or replace function public.share_get(p_token text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cur public.shares%rowtype;
begin
  if p_token is null or length(p_token) not between 24 and 128 then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into cur from public.shares where token_hash = public.share_hash(p_token);
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if cur.revoked then return jsonb_build_object('status', 'revoked'); end if;
  return jsonb_build_object('status', 'ok', 'snapshot', cur.snapshot, 'updated_at', cur.updated_at);
end $$;

-- 让链接失效，同时清空内容。返回 ok / forbidden / not_found
create or replace function public.share_revoke(p_owner text, p_token text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  th text := public.share_hash(coalesce(p_token, ''));
  cur public.shares%rowtype;
begin
  select * into cur from public.shares where token_hash = th;
  if not found then return 'not_found'; end if;
  if cur.owner_hash <> public.share_hash(coalesce(p_owner, '')) then return 'forbidden'; end if;
  update public.shares set revoked = true, snapshot = null, updated_at = now() where token_hash = th;
  return 'ok';
end $$;

revoke all on function public.share_put(text, text, jsonb) from public;
revoke all on function public.share_get(text) from public;
revoke all on function public.share_revoke(text, text) from public;
grant execute on function public.share_put(text, text, jsonb) to anon, authenticated;
grant execute on function public.share_get(text) to anon, authenticated;
grant execute on function public.share_revoke(text, text) to anon, authenticated;
