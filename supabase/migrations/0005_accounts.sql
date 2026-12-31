-- 账号（可选）：登录后，把手机上的那一份资料存一份到账号里，换手机时能恢复。
-- 每个账号只有一行；表不对外开放，只能通过下面三个函数读写，函数里用 auth.uid() 认人，所以只能碰到自己的那一行。
-- 不存：证件号码、证件照片、USCIS 收据号（app 里本来就没有地方填这些）。
-- 账号删掉时，这一行跟着删（on delete cascade）。

create table if not exists public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;

-- 取：账号里现在存的那一份
create or replace function public.account_get() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  cur public.accounts%rowtype;
begin
  if me is null then return jsonb_build_object('status', 'signed_out'); end if;
  select * into cur from public.accounts where user_id = me;
  if not found then return jsonb_build_object('status', 'none'); end if;
  return jsonb_build_object('status', 'ok', 'data', cur.data, 'updated_at', cur.updated_at);
end $$;

-- 存：p_base 是这台手机上一次看到的 updated_at。
-- 账号里的内容在那之后被别的手机改过，就不覆盖，把账号里的那一份还回去，让人自己选留哪一份。
-- 每个账号每天最多存 3000 次；一份最大约 1.2 MB（主要是报平安那张压小的照片）。
create or replace function public.account_put(p_data jsonb, p_base timestamptz) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  cur public.accounts%rowtype;
  hits integer;
  ts timestamptz;
begin
  if me is null then return jsonb_build_object('status', 'signed_out'); end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 1200000 then
    return jsonb_build_object('status', 'bad_request');
  end if;

  insert into public.rate_hits (bucket, day, n)
  values ('acct:' || public.share_hash(me::text || ':' || current_date::text), current_date, 1)
  on conflict (bucket, day) do update set n = public.rate_hits.n + 1
  returning n into hits;
  if hits > 3000 then return jsonb_build_object('status', 'busy'); end if;

  select * into cur from public.accounts where user_id = me for update;
  if found and (p_base is null or cur.updated_at <> p_base) then
    return jsonb_build_object('status', 'conflict', 'data', cur.data, 'updated_at', cur.updated_at);
  end if;

  ts := clock_timestamp();
  insert into public.accounts (user_id, data, updated_at) values (me, p_data, ts)
  on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at;
  return jsonb_build_object('status', 'ok', 'updated_at', ts);
end $$;

-- 删：删掉账号本身，账号里存的那一份跟着删。只能删自己。
create or replace function public.account_delete() returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return 'signed_out'; end if;
  delete from auth.users where id = me;
  return 'ok';
end $$;

revoke all on function public.account_get() from public, anon;
revoke all on function public.account_put(jsonb, timestamptz) from public, anon;
revoke all on function public.account_delete() from public, anon;
grant execute on function public.account_get() to authenticated;
grant execute on function public.account_put(jsonb, timestamptz) to authenticated;
grant execute on function public.account_delete() to authenticated;
