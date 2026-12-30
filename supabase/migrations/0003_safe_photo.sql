-- 报平安可以带一张照片和一句话。照片是压小之后的 JPEG，以 base64 文字放在同一条分享里（键名 i），
-- 所以和其他内容一样：只有拿到链接的人能读，孩子让链接失效时一起清空。
-- 这次改两个函数：
--   share_put：其余内容仍然限制 4000 字节；照片单独限制 160000 个字符，而且只能是 base64 字符。
--   share_get：报平安超过 72 小时的，把时间、照片、那句话从服务器上一起删掉再返回（"3 天后自动消失"在服务器上也成立）。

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
