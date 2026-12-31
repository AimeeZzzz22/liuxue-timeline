// 日历的摆法：一个月有哪几格、哪天能选、年份列哪几个。都是纯函数，有测试。
// 日期是 'YYYY-MM-DD'、月份是 'YYYY-MM' 的字符串，位数固定，所以可以直接比大小。
import { fromUTC, toUTC } from './dates';

export interface Range { min?: string; max?: string }

export const ymOf = (iso: string): string => iso.slice(0, 7);
export const yearOf = (iso: string): number => Number(iso.slice(0, 4));
export const makeYM = (y: number, m: number): string => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;

/** 往后（或往前）推几个月 */
export function addYM(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number), t = y * 12 + (m - 1) + n;
  return makeYM(Math.floor(t / 12), (t % 12) + 1);
}

/** 一个月摆成 6 行 7 列，从周日开始；不属于这个月的格子空着 */
export function monthGrid(ym: string): (string | null)[] {
  const first = toUTC(ym + '-01'), lead = new Date(first).getUTCDay();
  return Array.from({ length: 42 }, (_, i) => {
    const d = fromUTC(first + (i - lead) * 86400000);
    return ymOf(d) === ym ? d : null;
  });
}

export const dayOk = (d: string, r: Range): boolean => (!r.min || d >= r.min) && (!r.max || d <= r.max);
export const monthOk = (ym: string, r: Range): boolean => (!r.min || ym >= ymOf(r.min)) && (!r.max || ym <= ymOf(r.max));
export const yearOk = (y: number, r: Range): boolean => (!r.min || y >= yearOf(r.min)) && (!r.max || y <= yearOf(r.max));

/** 打开时先翻到哪个月：选过的那天 > 建议的那天 > 今天；出了能选的范围，就停在最近的一头 */
export function startMonth(r: Range, today: string, value?: string, start?: string): string {
  const d = value || start || today;
  return ymOf(r.max && d > r.max ? r.max : r.min && d < r.min ? r.min : d);
}

/** 换了年份以后落在哪个月：原来的月份在那一年不能选，就取最近的一个 */
export function clampYM(ym: string, r: Range): string {
  if (r.min && ym < ymOf(r.min)) return ymOf(r.min);
  if (r.max && ym > ymOf(r.max)) return ymOf(r.max);
  return ym;
}

export const YEARS = 12;

/** 年份一页列 12 个，从哪一年开始。
 *  只能选过去的，今年排在最后；其余的从去年排起（护照最长十年，一页正好够）；要看的那一年不在里面就翻过去 */
export function yearPage(r: Range, today: string, focus: number): number {
  let from = r.max ? yearOf(r.max) - (YEARS - 1) : r.min ? yearOf(r.min) : yearOf(today) - 1;
  while (focus < from) from -= YEARS;
  while (focus > from + YEARS - 1) from += YEARS;
  return from;
}
