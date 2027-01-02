// “照着办”：把一页的内容按这个人的情况算出来，把填过的空放进信里。内容在 content/doit.ts，这里不写规则。
import { DO_ON, FILLS, PAGES, SHELF, en, usFmt, type DoCtx, type DoPage, type FillKey, type Src } from '../content/doit';
import { programById } from '../content/programs';
import { schoolById } from '../content/schools';
import { addDays, fmtCN, fmtShortCN, daysBetween, todayLocal, toUTC } from './dates';
import { getDraft, type Draft } from './draft';
import { appSteps, factsOf, jobsOf, planDay, sooner, type Answers, type EventId } from './events';
import { todoOf } from './grad';
import type { Profile } from './store';
import { taxForm, taxYear } from './tax';
import { onOpt, unemployment, unemploymentLimit, type Job } from './tools';

/** x 是不属于哪一件事的几页：工作许可怎么说、邀请信、退课、可疑的电话 */
export type DoId = EventId | 'x';
export { DO_ON };

const SCHOOL_EN: Record<string, string> = { uiuc: 'University of Illinois Urbana-Champaign' };
const DEGREE = { ug: "bachelor's degree", ms: "master's degree", phd: 'doctoral degree' };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isoOr = (x: string | undefined): string => (x && ISO.test(x) ? x : '');

/** 计划里的编号换成内容的编号：推荐人那一行后面带着人数 */
export const pageKey = (id: DoId, key: string): string => (id === 'apply' ? key.replace(/^l\d+$/, 'l') : key);

// 说的是一份工作的几个空：每一份分开记。不然换了公司，给学校的报告里还写着旧公司的名字
const OF_JOB: FillKey[] = ['co', 'role', 'hr', 'from', 'to', 'hours', 'does', 'uses', 'learn', 'boss', 'last'];
const SCOPE: Record<DoId, string> = { intern: 'i', apply: 'a', study: 's', move: 'm', grad: 'o', tax: 'o', trip: 't', change: 'x', lost: 'x', stem: 'x', x: 'x' };

interface Spot { /** 第几份工作，从 0 数 */ n: number; job?: Job }
/** 这一页说的是哪一份工作。preview：还没放进计划，按刚才答的几句算 */
function spotOf(id: DoId, key: string, p: Profile, a: Answers, today: string, preview: boolean): Spot {
  const facts = preview && (id === 'change' || id === 'lost') ? factsOf(id, { p, today }, a).jobs : undefined;
  const jobs = [...(facts ?? jobsOf(p))].sort((x, y) => toUTC(x.start) - toUTC(y.start)), L = jobs.length, open = jobs.findIndex((j) => !j.end);
  const ev = id === 'change' ? p.events?.change : undefined, two = id === 'change' && !!a.start && a.start !== 'none' && ev?.done?.report0 === undefined && L > 1;
  const n = id === 'change' ? (key === 'report0' && two ? L - 2 : L - 1) : id === 'lost' ? (key === 'found' ? L : L - 1) : open >= 0 ? open : L - 1;
  const at = Math.max(0, n);
  return { n: at, job: jobs[at] };
}

/** 别处已经知道的，不用再填一次 */
function known(k: FillKey, id: DoId, key: string, p: Profile, a: Answers, today: string, job?: Job): string {
  if (k === 'me') { const f = taxForm(taxYear(today)); return `${f.first} ${f.last}`.trim(); }
  if (k === 'degree') return DEGREE[p.path?.level ?? 'ug'];
  if (k === 'school') return SCHOOL_EN[p.school] ?? '';
  if (k === 'from') return id === 'intern' ? isoOr(a.start) : isoOr(job?.start);
  if (k === 'last') return isoOr(job?.end) || isoOr(a.last);
  // 只有一个项目对得上的，名字直接填好
  if (k === 'prog' && id === 'apply') { const xs = (p.grad ?? []).filter((x) => (key === 'reply' ? x.status === 'admit' : ['sent', 'interview', 'wait'].includes(x.status))), name = xs.length === 1 ? (programById(xs[0].pid)?.full ?? xs[0].program).trim() : ''; return HAN.test(name) ? '' : name; }
  // 想哪天上班答过的：就从那天开始，不超过毕业后 60 天
  if (k === 'optFrom') return a.want === 'now' ? addDays(p.programEnd, 1) : a.want === 'none' ? addDays(p.programEnd, 60) : isoOr(a.want) ? sooner(a.want, addDays(p.programEnd, 60)) : '';
  return '';
}

export function ctxOf(p: Profile, today: string, id: DoId, key0: string, answers?: Answers, d: Draft = getDraft()): DoCtx {
  const key = pageKey(id, key0), saved = id === 'x' ? undefined : p.events?.[id] ?? (id === 'change' ? p.events?.lost : undefined), a = answers ?? saved?.a ?? {}, eadEnd = p.docs?.eadEnd, work = onOpt(p);
  const i20 = id === 'grad' ? appSteps(p, 'opt').i20 : id === 'stem' ? appSteps(p, 'stem').i20 : undefined;
  const limit = !i20 ? undefined : id === 'grad' ? sooner(addDays(i20, 30), addDays(p.programEnd, 60)) : eadEnd ? sooner(addDays(i20, 60), eadEnd) : addDays(i20, 60);
  const want = todoOf(p, today).filter((m) => !m.g || (typeof m.g.letters === 'number' && m.g.letters > 0));
  const spot = spotOf(id, key, p, a, today, !!answers), at = (k: FillKey): string => (FILLS[k].shared ? `me.${k}` : OF_JOB.includes(k) ? `${id === 'intern' ? 'i' : `w${spot.n}`}.${k}` : k === 'wrong' || k === 'right' ? `${id}-${key}.${k}` : `${SCOPE[id]}.${k}`);
  const count = work && p.docs?.eadStart && toUTC(p.docs.eadStart) <= toUTC(today) ? unemployment(p.docs.eadStart, eadEnd, jobsOf(p), today, unemploymentLimit(p)) : undefined;
  return {
    p, today, a, u: p.school === 'uiuc', end: p.programEnd, eadEnd, limit, grad: (p.path?.level ?? 'ug') !== 'ug', work,
    at,
    // 计划里有的日子，以计划为准
    v: (k) => (saved && !answers && id !== 'x' && (k === 'from' ? key !== 'report0' : k === 'last') && planDay(saved, id, k as 'from' | 'last')) || d.f[at(k)] || known(k, id, key, p, a, today, spot.job),
    day: (x) => (Math.abs(daysBetween(today, x)) < 300 ? fmtShortCN(x) : fmtCN(x)),
    // 自己加的学校写的是中文名的，不往英文信里放，留一个看得见的空
    letters: want.map((m) => { const name = m.g ? `${m.g.school}, ${m.g.full}` : [m.x.school.trim(), m.x.program.trim()].filter(Boolean).join(', '), han = HAN.test(name); return { who: m.short, name: han || !name ? '[school and program, in English]' : name, due: m.early?.date ?? m.due!, han }; }),
    used: count && count.phase !== 'before' ? { used: count.used, left: count.left } : undefined
  };
}

/** 有几份现成的 */
export const shelfOf = (p: Profile, today: string, d?: Draft): { title: string; work?: boolean; xs: { id: DoId; key: string; page: DoPage }[] }[] => SHELF.map((g) => ({ ...g, xs: g.ids.map(([id, key]) => ({ id, key, page: doOf(id, key, ctxOf(p, today, id, key, undefined, d)) })).filter((x): x is { id: DoId; key: string; page: DoPage } => !!x.page) }));

export function doOf(id: DoId, key: string, c: DoCtx): DoPage | null { return PAGES[`${id}.${pageKey(id, key)}`]?.(c) ?? null; }
/** 列表里那一步旁边写的几个字：里面替他备好了什么。没有这一页的就没有 */
export function perkOf(id: DoId, key: string, p: Profile, a?: Answers, today = todayLocal()): string | undefined {
  return PAGES[`${id}.${pageKey(id, key)}`] ? doOf(id, key, ctxOf(p, today, id, key, a))?.perk : undefined;
}
/** 没收录的学校，不放 UIUC 的页面 */
export const sourcesOf = (page: DoPage, p: Profile): Src[] => page.from.filter((s) => s.any || schoolById(p.school).covered || !s.url.includes('isss.illinois.edu'));

// ---------- 信里的空 ----------

const TOKEN = /\{\{(\w+)(?:\|(\w+))?\}\}/;
export type Part = { text: string } | { k: FillKey; /** 填过的，写好了的样子；没填过是空的 */ show: string; lead: string };
/** 前面用 a 还是 an，看第一个音。大写的缩写按字母念：an HR Intern，a UX Designer */
export function article(v: string): string {
  const w = v.trim().split(/[\s/]/)[0];
  const an = /^[A-Z]{2,}s?$/.test(w) || /^[A-Z](?=[\d-])/.test(w) ? /^[AEFHILMNORSX]/.test(w) : /^(?:[aeio]|u(?!ni|s[aei])|hour|hono)/i.test(w) && !/^(?:eu|one)/i.test(w);
  return an ? 'an ' : 'a ';
}
function show(k: FillKey, fmt: string | undefined, v: string): string { return !v ? '' : FILLS[k].kind === 'day' ? (fmt === 'us' ? usFmt(v) : en(v)) : v.replace(/\s*\n\s*/g, ', '); }

/** 把一段字拆成普通的字和空 */
export function parts(text: string, c: DoCtx): Part[] {
  const out: Part[] = [], bits = text.split(new RegExp(TOKEN.source, 'g'));
  for (let i = 0; i < bits.length; i += 3) {
    // 填的东西自己带着句号（Example Labs, Inc.），后面那个就不要了
    const was = out[out.length - 1], own = !!was && 'show' in was && was.show.endsWith('.') && bits[i].startsWith('.'), bit = own ? bits[i].slice(1) : bits[i];
    if (bit) out.push({ text: bit });
    const k = bits[i + 1] as FillKey | undefined;
    if (!k || !FILLS[k]) continue;
    const fmt = bits[i + 2], v = c.v(k);
    out.push({ k, show: show(k, fmt, v), lead: fmt === 'a' ? (v ? article(v) : 'a ') : fmt === 'the' && /^University\b/i.test(v) ? 'the ' : '' });
  }
  return out;
}
/** 复制出去的样子：没填的写成方括号里的英文，一眼看得到 */
export const plainOf = (text: string, c: DoCtx): string => parts(text, c).map((x) => ('text' in x ? x.text : x.lead + (x.show || `[${FILLS[x.k].en}]`))).join('');
/** 里面有哪几个空，按出现的先后 */
export function keysIn(...texts: (string | undefined)[]): FillKey[] {
  const out: FillKey[] = [];
  for (const t of texts) for (const m of (t ?? '').matchAll(new RegExp(TOKEN.source, 'g'))) { const k = m[1] as FillKey; if (FILLS[k] && !out.includes(k)) out.push(k); }
  return out;
}
/** 还差哪几个。问的时候，和人有关的先问，日子其次，最后才是要写一句话的 */
const ORDER: FillKey[] = ['co', 'school', 'role', 'hr', 'prof', 'boss', 'prog', 'begin', 'parents', 'from', 'to', 'last', 'vfrom', 'vto', 'optFrom', 'hours', 'credits', 'degree', 'major', 'why', 'stay', 'addr', 'course', 'does', 'uses', 'learn', 'reason', 'wrong', 'right', 'update', 'me'];
export const blanksIn = (c: DoCtx, ...texts: (string | undefined)[]): FillKey[] => keysIn(...texts).filter((k) => !c.v(k)).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
export const mailto = (to: string | undefined, subject: string, body: string): string => `mailto:${to ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body).replace(/%0A/g, '%0D%0A')}`;

/** 信是给美国人看的：有中文就提醒。中文输入法打出来的全角符号先换掉 */
export const HAN = /[\u3400-\u9fff]/;
export const plainText = (s: string): string => s.replace(/，/g, ', ').replace(/。/g, '. ').replace(/　/g, ' ').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/ {2,}/g, ' ').trim();

/** 存之前收拾一下：接在句子中间的那几样，不带句号，开头不大写 */
export function tidy(k: FillKey, v: string): string {
  let s = plainText(v);
  if (FILLS[k].kind === 'long') s = s.replace(/[.;,]+$/, '');
  if (k === 'does') s = s.replace(/^(?:I will|I'll|I|to)\s+/i, '');
  if (k === 'reason') s = s.replace(/^because\s+/i, '');
  return ['does', 'learn', 'reason', 'update'].includes(k) ? s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : s;
}

// ---------- 现算的两块 ----------

export interface OptPick { from: string; lo: string; hi: string; end: string; /** 到想上班的那天，中间几天算失业 */ gap?: number; stemFrom?: string }
/** OPT 从哪天开始：能选的范围，和选了以后会怎样 */
export function optPick(p: Profile, from: string, want?: string): OptPick {
  const lo = addDays(p.programEnd, 1), hi = addDays(p.programEnd, 60), x = !from || from < lo ? lo : from > hi ? hi : from, end = addDays(shift(x, 12), -1);
  return { from: x, lo, hi, end, gap: want && ISO.test(want) && want >= x ? daysBetween(x, want) : undefined, stemFrom: p.stem ? addDays(end, -90) : undefined };
}
export function shift(d: string, months: number): string {
  const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)) - 1 + months, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(Number(d.slice(8, 10)), last))).toISOString().slice(0, 10);
}
/** 这次实习，算几个月零几天的全职 CPT。兼职的不算 */
export function cptUsed(from: string, to: string, hours: string): { full: boolean; months: number; days: number; total: number } | null {
  if (!ISO.test(from) || !ISO.test(to) || to < from || !Number(hours)) return null;
  let months = 0;
  while (shift(from, months + 1) <= addDays(to, 1)) months++;
  return { full: Number(hours) > 20, months, days: daysBetween(shift(from, months), addDays(to, 1)), total: daysBetween(from, to) + 1 };
}
