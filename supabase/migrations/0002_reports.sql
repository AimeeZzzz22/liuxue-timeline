-- "报告内容过时"：用户告诉我们哪一页的内容不对。只存哪一页、写了什么、可选的链接，不存任何个人信息。
-- 和 shares 一样：表不对外开放，只能通过函数写入；没有读取的函数，团队在 Supabase 后台里看。
-- 没有登录，所以用两道简单的限制防刷：长度上限，和全站每天最多 200 条。

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  place text not null,
  body text not null,
  link text not null default '',
  status text not null default 'new'
);

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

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
  if (select count(*) from public.reports where created_at > now() - interval '1 day') >= 200 then
    return 'busy';
  end if;
  insert into public.reports (place, body, link) values (p_place, btrim(p_body), coalesce(p_link, ''));
  return 'ok';
end;
$$;

revoke all on function public.report_put(text, text, text) from public;
grant execute on function public.report_put(text, text, text) to anon, authenticated;
