-- 日历中转。iPhone 只有从一个真的网址（https，类型是 text/calendar）打开日历文件，才会弹出“全部添加”；
-- 网页自己生成的文件不行，系统的分享菜单里也没有“日历”。所以点按钮时，把日历文件放到这里，换回一个谁也猜不到的网址，
-- 再由 functions/calendar 用正确的类型还给手机。
--
-- 只留几分钟：每 4 分钟清一次超过 5 分钟的，所以最多 10 分钟就删掉。
-- 只收我们自己生成的那种日历：一行一行对格式，里面不许有网址，免得被人拿来发广告日历。
-- 和别的表一样不对外开放，只能通过两个函数存和取；不记账号、不记设备，网址里那串随机字符也只存它的哈希。

create table if not exists public.calendar_files (
  token_hash text primary key,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.calendar_files enable row level security;
revoke all on public.calendar_files from anon, authenticated;

-- 存：返回 32 位的随机字符；格式不对返回 bad_request，今天放得太多返回 busy。每个来源每天 300 次，全站每天 20000 次
create or replace function public.calendar_put(p_body text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  token text;
begin
  if p_body is null
     or octet_length(p_body) not between 100 and 20000
     or p_body !~ '^BEGIN:VCALENDAR\r\n'
     or p_body !~ '\r\nEND:VCALENDAR\r\n$'
     -- 单独的换行也算换行：不挡住的话，能在一句话中间塞进别的行
     or replace(p_body, chr(13) || chr(10), '') ~ '[[:cntrl:]]'
     or p_body ~* '://|www\.'
     or exists (
       select 1 from regexp_split_to_table(p_body, '\r\n') as line
       where line !~ '^((BEGIN|END):(VCALENDAR|VEVENT|VALARM)|VERSION:2\.0|PRODID:-//liuxue-timeline//ZH|CALSCALE:GREGORIAN|METHOD:PUBLISH|UID:[A-Za-z0-9-]{1,80}@liuxue-timeline|DTSTAMP:[0-9]{8}T000000Z|DT(START|END);VALUE=DATE:[0-9]{8}|SUMMARY:.{1,120}|DESCRIPTION:.{0,250}|TRANSP:TRANSPARENT|ACTION:DISPLAY|TRIGGER:-?PT[0-9]{1,5}H|)$'
     )
  then
    return 'bad_request';
  end if;
  if not public.rate_ok('cal', 300, 20000) then
    return 'busy';
  end if;
  token := encode(extensions.gen_random_bytes(16), 'hex');
  insert into public.calendar_files (token_hash, body) values (public.share_hash(token), p_body);
  return token;
end $$;

-- 取：没有、过期、网址不对，都返回空
create or replace function public.calendar_get(p_token text) returns text
language sql stable security definer set search_path = ''
as $$
  select f.body from public.calendar_files f
  where p_token ~ '^[0-9a-f]{32}$'
    and f.token_hash = public.share_hash(p_token)
    and f.created_at > now() - interval '10 minutes'
$$;

revoke all on function public.calendar_put(text) from public;
revoke all on function public.calendar_get(text) from public;
grant execute on function public.calendar_put(text) to anon, authenticated;
grant execute on function public.calendar_get(text) to anon, authenticated;

-- 定时清理。清理本身的运行记录也只留两天
create extension if not exists pg_cron;
select cron.schedule('calendar-files-purge', '*/4 * * * *', $$delete from public.calendar_files where created_at < now() - interval '5 minutes'$$);
select cron.schedule('cron-history-purge', '17 9 * * *', $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
