// 报平安（被动版）：孩子点一下，记下时间；爸妈打开链接时能看到最近一次的时间。
// 不发通知，不显示位置。超过 SAFE_TTL_HOURS 的不再显示，也不再发出去：
// 孩子忘了点的时候，爸妈看到的是"没有这一行"，而不是一个越来越久的"几天前"。
export const SAFE_TTL_HOURS = 72;
export const SAFE_TTL_DAYS = SAFE_TTL_HOURS / 24;

const HOUR = 3600000;

/** 这次报平安现在还该不该显示。时间比现在还晚一天以上的，当作坏数据 */
export function freshSafe(at: number | undefined, now: number): number | null {
  if (!at || !Number.isFinite(at)) return null;
  if (at > now + 24 * HOUR) return null;
  return now - at <= SAFE_TTL_HOURS * HOUR ? at : null;
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** 按看的人自己手机上的时间来说：刚刚、12 分钟前、今天 21:30、昨天 08:05、12 月 27 日 21:30 */
export function fmtWhen(at: number, now: number): string {
  const diff = now - at;
  if (diff < 2 * 60000) return '刚刚';
  if (diff < HOUR) return `${Math.floor(diff / 60000)} 分钟前`;
  const a = new Date(at), n = new Date(now);
  const clock = `${p2(a.getHours())}:${p2(a.getMinutes())}`;
  const day = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000 + 0.5);
  const gap = day(n) - day(a);
  if (gap === 0) return `今天 ${clock}`;
  if (gap === 1) return `昨天 ${clock}`;
  return `${a.getMonth() + 1} 月 ${a.getDate()} 日 ${clock}`;
}
