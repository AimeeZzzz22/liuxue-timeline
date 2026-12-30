// 日期计算。所有日期都用 'YYYY-MM-DD' 字符串，按 UTC 零点处理，避免时区把日期算差一天。

const DAY = 86400000;

export function toUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  return fromUTC(toUTC(iso) + n * DAY);
}

/** 从 from 到 to 还有几天；to 已经过去时是负数 */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / DAY);
}

/** 用户手机上的今天（按当地日期） */
export function todayLocal(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** OPT 申请窗口：项目结束日前 90 天到结束日后 60 天 */
export function optWindow(programEnd: string): { earliest: string; latest: string } {
  return { earliest: addDays(programEnd, -90), latest: addDays(programEnd, 60) };
}

/** 学校在 SEVIS 里推荐 OPT（签发新 I-20）之后，30 天内必须递交 I-765 */
export function i765Deadline(i20Issued: string): string {
  return addDays(i20Issued, 30);
}

/** 两个截止日里更早的那个，才是真正的最后期限 */
export function earlier(a: string, b: string): string {
  return toUTC(a) <= toUTC(b) ? a : b;
}

export function fmtMD(iso: string): string {
  return iso.slice(5, 7) + '.' + iso.slice(8, 10);
}

export function fmtYM(iso: string): string {
  return iso.slice(0, 4) + '.' + iso.slice(5, 7);
}

export function fmtCN(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y} 年 ${m} 月 ${d} 日`;
}

export function fmtShortCN(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${m} 月 ${d} 日`;
}

/** 往后推几个月；目标月份没有这一天时（比如 8 月 31 日加 6 个月），取那个月的最后一天 */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return fromUTC(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, last)));
}

/** "还有 3 年 2 个月""还有 23 天"这样的说法；过去的日期返回"已过 5 天" */
export function fmtSpan(days: number): string {
  const n = Math.abs(days);
  const text = n >= 730 ? `${Math.floor(n / 365)} 年` : n >= 365 ? `1 年 ${Math.floor((n - 365) / 30)} 个月`.replace(' 0 个月', '') : n >= 90 ? `${Math.floor(n / 30)} 个月` : `${n} 天`;
  return days < 0 ? `已过 ${text}` : days === 0 ? '今天' : `还有 ${text}`;
}
