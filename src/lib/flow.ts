// 读研读博那张图上的每一行：是什么状态，哪天截止，什么时候出结果。只算日子，不碰界面。
// 图分两半：左边是最近两周，放大；右边是以后几个月，压小。日子近了，事情就从右边走到左边；左边空着，就是没事。
import { COLORS, PLAIN, type Colors } from '../content/programs';
import { addDays, daysBetween, fmtCN, fmtShortCN, toUTC } from './dates';
import { NEAR, STATUS_LABEL, firstDay, lettersDone, lettersOf, mineOf, resultWhen, type Mine } from './grad';
import type { Profile } from './store';

export type LaneState = 'todo' | 'over' | 'wait' | 'open' | 'won' | 'lost' | 'miss';
export interface Lane {
  id: number;
  name: string;
  state: LaneState;
  /** 右边那行小字 */
  tag: string;
  /** 要赶的那天：优先日还没过就按优先日，soft 说的就是它 */
  flag?: string;
  soft?: boolean;
  /** 有优先日的，最后截止是哪天 */
  last?: string;
  /** 出结果的那一段。guess：学校没写，先估的；fade：没写到哪天为止 */
  from?: string;
  to?: string;
  guess?: boolean;
  fade?: boolean;
  colors: Colors;
}
export interface FlowData {
  lanes: Lane[];
  /** 还没找好的推荐人：几位，几个项目要，哪天去问 */
  letters?: { n: number; tag: string; at: string };
  /** 图要画到哪天 */
  end: string;
}

const day = (d: string, today: string): string => (Math.abs(daysBetween(today, d)) < 300 ? fmtShortCN(d) : fmtCN(d));
const after = (a: string, b: string): boolean => toUTC(a) > toUTC(b);

/** 什么时候可能出结果，画成从哪天到哪天 */
function span(m: Mine, today: string): Pick<Lane, 'from' | 'to' | 'guess' | 'fade'> {
  const w = resultWhen(m, today), to = m.g?.result?.to;
  if (!w.text) return { from: w.from, to: addDays(w.from, 31), guess: true };
  return to && after(to, w.from) ? { from: w.from, to } : { from: w.from, to: addDays(w.from, 45), fade: true };
}

export function laneOf(m: Mine, today: string): Lane | null {
  const st = m.x.status, colors = COLORS[m.school] ?? PLAIN, name = colors.tag ? m.short.replace(m.school, colors.tag) : m.short, base = { id: m.x.id, name, colors };
  if (st === 'admit' || st === 'reject') return { ...base, state: st === 'admit' ? 'won' : 'lost', tag: m.x.res ? `${day(m.x.res, today)}出的结果` : '' };
  if (st === 'miss') return { ...base, state: 'miss', tag: m.due ? `${day(m.due, today)}截止的` : '' };
  if (st === 'todo') {
    if (!m.due) return null;
    if (after(today, m.due)) return { ...base, state: 'over', tag: `${day(m.due, today)}截止了`, flag: m.due };
    const flag = firstDay(m)!;
    // 还没交的，先按这天交上去来画，看得到大概什么时候有结果
    return { ...base, state: 'todo', tag: m.early ? `最好 ${day(flag, today)}前交` : `${day(flag, today)}截止`, flag, soft: !!m.early, last: m.early ? m.due : undefined, ...span({ ...m, x: { ...m.x, sent: flag } }, flag) };
  }
  const s = span(m, today), open = !after(s.from!, today), text = m.g?.result?.text, late = open && after(today, s.to!);
  const tag = st !== 'sent' ? STATUS_LABEL[st] : late && !s.guess && !s.fade ? '过了学校写的日子' : text ? `${text}出结果` : open ? '没看到学校写哪天' : `学校没写，${day(s.from!, today)}来问`;
  return { ...base, state: open ? 'open' : 'wait', tag, ...s };
}

export function flowOf(p: Profile, today: string): FlowData {
  const lanes = mineOf(p, today).map((m) => laneOf(m, today)).filter((x): x is Lane => !!x), L = lettersOf(p, today);
  const need = L && lettersDone(p.events?.apply, L.n) === undefined ? L : null, at = need ? addDays(need.first, -28) : '';
  const days = lanes.filter((x) => ['todo', 'wait', 'open'].includes(x.state)).flatMap((x) => [x.to, x.last, x.flag]).filter((d): d is string => !!d);
  // 至少画两个月，最多画十一个月
  const far = Math.max(60, ...days.map((d) => daysBetween(today, d)));
  return {
    lanes, end: addDays(today, Math.min(330, far)),
    letters: need ? { n: need.n, tag: need.all ? `${need.who.length} 个都要` : `${need.who.length} 个要`, at: after(at, today) ? at : today } : undefined
  };
}

/** 往后看的时候：从第 off 天起的两周里，有几件事。已经在等消息的，没记结果之前一直算着 */
export function countIn(f: FlowData, today: string, off: number): number {
  const a = addDays(today, off), b = addDays(a, NEAR), within = (d: string | undefined): boolean => !!d && !after(a, d) && !after(d, b);
  return (within(f.letters?.at) ? 1 : 0) + f.lanes.filter((x) => (x.state === 'todo' && within(x.flag)) || x.state === 'open' || (x.state === 'wait' && !after(x.from!, a) && !after(a, x.to!))).length;
}
