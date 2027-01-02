// 报税：该报哪一年、8843 表怎么填、在美国待了几天、工资里多扣了多少。
// 表上的名字、地址、出入境的日子只存在这台手机上：不进账号，不发给爸妈（见 About.tsx）。
import { useSyncExternalStore } from 'react';
import { CELLS, TAX_YEARS, type CellKey, type TaxYear } from '../content/tax';
import type { School } from '../content/schools';
import { addDays, daysBetween } from './dates';
import type { Profile } from './store';

/** 现在该报的是去年的 */
export const taxYear = (today: string): number => Number(today.slice(0, 4)) - 1;
/** 这一年的日子核对过没有；没核对过的年份，工具不出现 */
export const taxInfo = (today: string): TaxYear | undefined => TAX_YEARS[taxYear(today)];
/** 还没开始办、也没说过“报过了”“先放着”：一月到六月放在列表上面 */
export function taxHot(p: Profile, today: string): boolean {
  const t = taxInfo(today);
  return !!t && today <= t.no && p.current !== 1 && p.events?.tax?.a.year !== String(t.year) && !((p.nag?.['tax.hot'] ?? '') > today);
}

// ---------- 表上填的东西 ----------

export interface Trip { /** 离开美国那天 */ out: string; /** 回来那天 */ back: string }
export interface TaxForm {
  year: number;
  first: string; last: string; home: string; us: string;
  /** 第一次入境那天。2024 年以后才来的要问：那一年从这天算起 */
  arrived: string;
  trips: Trip[];
  /** 最近一次入境：从上面两样算得出来的，不用填 */
  entry: string;
  status: string; cit: string; ppc: string; school: string; adv: string;
  /** 填过、点了“填进去”的格 */
  ok: string[];
}
export const BLANK: TaxForm = { year: 0, first: '', last: '', home: '', us: '', arrived: '', trips: [], entry: '', status: 'F-1', cit: 'China', ppc: 'China', school: '', adv: '', ok: [] };

const KEY = 'liuxue-timeline/tax-form/v1';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** 存过的东西一项一项看过再用，坏的那一项当没填 */
export function readForm(raw: string | null): TaxForm {
  let x: unknown;
  try { x = JSON.parse(raw ?? 'null'); } catch { return BLANK; }
  if (!isObj(x) || typeof x.year !== 'number') return BLANK;
  const s = (k: keyof TaxForm): string => (typeof x[k] === 'string' ? (x[k] as string).slice(0, 200) : (BLANK[k] as string)), d = (k: keyof TaxForm): string => (DATE.test(s(k)) ? s(k) : '');
  return {
    year: x.year, first: s('first'), last: s('last'), home: s('home'), us: s('us'), arrived: d('arrived'), entry: d('entry'), status: s('status'), cit: s('cit'), ppc: s('ppc'), school: s('school'), adv: s('adv'),
    trips: tidy(Array.isArray(x.trips) ? x.trips.filter((t): t is Trip => isObj(t) && typeof t.out === 'string' && typeof t.back === 'string' && DATE.test(t.out) && DATE.test(t.back)).map((t) => ({ out: t.out, back: t.back })) : []),
    ok: Array.isArray(x.ok) ? x.ok.filter((k): k is string => CELLS.some((c) => c.key === k)) : []
  };
}
/** 按先后排，去掉倒着的和叠在一起的 */
export function tidy(ts: Trip[]): Trip[] {
  const out: Trip[] = [];
  for (const t of [...ts].sort((a, b) => a.out.localeCompare(b.out))) if (t.back > t.out && (!out.length || t.out >= out[out.length - 1].back)) out.push(t);
  return out.slice(0, 20);
}
/** 换了一年：名字、地址、学校都留着，天数和入境的日子要重新看一遍 */
export function forYear(f: TaxForm, year: number): TaxForm {
  return f.year === year ? f : { ...f, year, entry: '', ok: f.year ? f.ok.filter((k) => !['days', 'entry', 'addr'].includes(k)) : [] };
}

let form: TaxForm | null = null;
const hear = new Set<() => void>();
function get(): TaxForm {
  if (!form) { try { form = readForm(localStorage.getItem(KEY)); } catch { form = BLANK; } }
  return form;
}
function put(f: TaxForm): void {
  form = f;
  try { if (f === BLANK) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* 存不下就只在这一次里有效 */ }
  hear.forEach((h) => h());
}
export function useTaxForm(year: number): { f: TaxForm; save: (v: Partial<TaxForm>) => void } {
  const raw = useSyncExternalStore((h) => { hear.add(h); return () => hear.delete(h); }, get), f = forYear(raw, year);
  return { f, save: (v) => put({ ...forYear(get(), year), ...v }) };
}
export const taxForm = (year: number): TaxForm => forYear(get(), year);
/** 删掉填过的，给回“怎么放回去” */
export function clearForm(): () => void { const was = get(); put(BLANK); return () => put(was); }

// ---------- 算 ----------

/** 那一年在美国待了几天。离开和回来那两天都算在美国，只减中间在外面的 */
export function daysIn(year: number, f: Pick<TaxForm, 'arrived' | 'trips'>, y0: number): number {
  if (year < y0) return 0;
  const a = `${year}-01-01`, z = `${year}-12-31`, from = year === y0 && f.arrived > a ? f.arrived : a;
  if (from > z) return 0;
  const out = f.trips.reduce((n, t) => {
    const s = addDays(t.out, 1) > from ? addDays(t.out, 1) : from, e = addDays(t.back, -1) < z ? addDays(t.back, -1) : z;
    return n + Math.max(0, daysBetween(s, e) + 1);
  }, 0);
  return daysBetween(from, z) + 1 - out;
}
/** 要不要问“第一次哪天来的”：表上只问最近三年，更早来的不影响 */
export const asksArrived = (year: number, y0: number): boolean => y0 >= year - 2;
/** 到那一年年底为止，最近一次入境是哪天；算不出来的返回空 */
export function lastEntry(f: TaxForm, year: number, y0: number): string {
  const z = `${year}-12-31`, back = f.trips.map((t) => t.back).filter((d) => d <= z).sort().pop();
  return back ?? (asksArrived(year, y0) ? f.arrived : '');
}

export const usDate = (d: string): string => (d ? `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}` : '');
/** 国际学生办公室：第 9、10 格 */
const OFFICE: Record<string, { school: string; adv: string }> = {
  uiuc: { school: 'University of Illinois Urbana-Champaign, 910 S. Fifth St., M/C 417, Champaign, IL 61820, 217-333-1303', adv: 'International Student and Scholar Services, University of Illinois Urbana-Champaign, 910 S. Fifth St., M/C 417, Champaign, IL 61820, 217-333-1303' }
};

export interface TaxCtx { f: TaxForm; year: number; /** 哪一年第一次拿 F-1 来的 */ y0: number; school: School }
/** 要自己填的几格，按填的先后 */
export function needs({ f, year, y0, school }: TaxCtx): CellKey[] {
  const known = asksArrived(year, y0) || !!lastEntry(f, year, y0);
  return ['name', 'addr', 'days', ...(known ? [] : ['entry'] as const), ...(OFFICE[school.id] ? [] : ['school', 'adv'] as const)];
}
export const left = (c: TaxCtx): CellKey[] => needs(c).filter((k) => !c.f.ok.includes(k));

export function valueOf(key: CellKey, { f, year, y0, school }: TaxCtx): string {
  const days = [year, year - 1, year - 2].map((y) => daysIn(y, f, y0)), entry = f.entry || lastEntry(f, year, y0);
  return {
    name: `${f.first} ${f.last}`.trim(), tin: '有就手写，没有就空着', addr: f.us, entry: entry ? `F-1, ${usDate(entry)}` : '', status: f.status, cit: f.cit, ppc: f.ppc, pass: '打印以后手写',
    days: days.join(' / '), excl: f.ok.includes('days') ? String(days[0]) : '', school: f.school || (OFFICE[school.id]?.school ?? ''), adv: f.adv || (OFFICE[school.id]?.adv ?? ''),
    held: Array.from({ length: 6 }, (_, i) => year - 6 + i).filter((y) => y >= y0).map((y) => `${y} F`).join(', '), five: 'No', green: 'No', sign: '打印以后手写'
  }[key];
}
/** 整张表写成一段字：发给自己，在电脑上照着填 */
export function asText(c: TaxCtx): string {
  const y = c.year;
  return [`Form 8843 (${y})`, ...CELLS.filter((x) => !x.hand).flatMap((x) => {
    const v = valueOf(x.key, c);
    if (x.key === 'name') return [`First name: ${c.f.first}`, `Last name: ${c.f.last}`];
    if (x.key === 'addr') return [`Address in country of residence: ${c.f.home}`, `Address in the United States: ${c.f.us}`];
    if (x.key === 'days') return [`4a  ${[y, y - 1, y - 2].map((k) => `${k}: ${daysIn(k, c.f, c.y0)}`).join('   ')}`];
    return [`${x.no}  ${v || '(leave blank)'}`];
  }), '手写：3b 护照号；有 SSN 的写在右上角；第 2 页最下面签名、写日期。'].join('\n');
}

/** 7.65%：Social Security 6.2%，Medicare 1.45% */
export const FICA_RATE = 0.0765;
export const ficaOf = (wages: number): number => Math.round(Math.max(0, wages) * FICA_RATE * 100) / 100;
export const usd = (n: number): string => '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 输进来的工资：逗号、美元符号都认 */
export const parseUsd = (s: string): number => { const n = parseFloat(s.replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? Math.min(n, 1e7) : 0; };
export function hrMail(o: { year: number; y0: number; wages: number; name: string }): string {
  const n = ficaOf(o.wages);
  return `Hi,

I am an F-1 student and a nonresident alien for tax purposes. I first came to the U.S. in F-1 status in ${o.y0}, so I am exempt from Social Security and Medicare taxes under IRC 3121(b)(19).

It looks like ${n ? `about ${usd(n)} (7.65% of ${usd(o.wages)})` : 'Social Security and Medicare tax'} was withheld from my ${o.year} pay in error. Could you please refund it, and send me a corrected W-2 if mine has already been issued?

Thank you,
${o.name || '[Your name]'}`;
}

/** 那一年里，这一天排在第几（从 0 开始），和这一年有几天 */
export const dayNo = (d: string): number => daysBetween(`${d.slice(0, 4)}-01-01`, d);
export const yearLen = (y: number): number => daysBetween(`${y}-01-01`, `${y}-12-31`) + 1;
