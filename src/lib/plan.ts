// “我的计划”的动作：放进去、拿掉、办完一步、过几天再问、放进手机日历。算法都在 events.ts，这里只管改资料和给反馈。
import { stationById } from '../content/stations';
import { daysBetween, todayLocal, toUTC } from './dates';
import { EVENTS, addEvent, askFrom, askLater, didOf, fmtDay, lineOf, markStep, nextRow, planRows, removeEvent, unmarkStep, type Answers, type EventId, type Row } from './events';
import type { CalEvent } from './ics';
import type { Place } from './move';
import { SFX, haptic } from './sound';
import { getProfile, update, type Profile } from './store';
import { showToast } from './toast';

/** 改一笔资料，弹一条说清楚做了什么；撤销就是把动过的几项原样放回去 */
function commit(patch: Partial<Profile>, title: string, note: string | undefined, place: Place, sound: () => void = SFX.tick): void {
  const p = getProfile();
  const before = Object.fromEntries((Object.keys(patch) as (keyof Profile)[]).map((k) => [k, p[k]])) as Partial<Profile>;
  update(patch);
  sound();
  haptic();
  showToast({ title, note, place, undo: () => { update(before); SFX.untick(); haptic(); } });
}

export function putInPlan(id: EventId, a: Answers): void {
  update(addEvent(getProfile(), id, a, todayLocal()));
  SFX.chime();
  haptic(2);
}

export function takeOut(id: EventId, place: Place = 'bottom'): void {
  commit(removeEvent(getProfile(), id, todayLocal()), `拿掉了：${EVENTS[id].title}`, undefined, place, SFX.untick);
}

export function markRow(r: Row, on: string, extra: Answers | undefined, place: Place): void {
  const p = getProfile(), today = todayLocal(), patch = markStep(p, r.id, r.key, on, today, extra), q = { ...p, ...patch };
  const arrived = patch.current !== undefined && patch.current !== p.current ? stationById(patch.current).name : '';
  const nx = nextRow(planRows(q, today).filter((x) => x.id === r.id || (r.id === 'lost' && x.id === 'change')), today);
  // 下一步已经到日子的，卡片上马上就会问，这里不重复
  const after = !nx ? '这件事办完了。' : toUTC(askFrom(nx)) <= toUTC(today) ? '' : `接下来：${lineOf(nx, today).replace('：', '，')}。`;
  commit(patch, `记好了：${didOf(r)}`, [arrived && `路线也走到了“${arrived}”。`, (!arrived || nx) && after].filter(Boolean).join('\n') || undefined, place, nx ? SFX.tick : SFX.chime);
}

export function unmarkRow(r: Row, place: Place): void {
  commit(unmarkStep(getProfile(), r.id, r.key), `改回没办：${r.title}`, undefined, place, SFX.untick);
}

export function askAgain(r: Row, place: Place): void {
  const today = todayLocal(), { patch, on } = askLater(getProfile(), r, today);
  commit(patch, `好，${daysBetween(today, on) === 1 ? '明天' : fmtDay(on, today)}再来问你`, r.hot && r.date && daysBetween(today, r.date) >= 0 ? `最晚是 ${fmtDay(r.date, today)}。` : undefined, place, SFX.untick);
}

// ---------- 放进手机日历 ----------

const upcoming = (rows: Row[], today: string): Row[] => rows.filter((r) => r.done === undefined && !r.hold && !r.over && toUTC(r.date!) > toUTC(today));
const stamp = (r: Row): string => `${r.id}.${r.key}:${r.date}`;

export function calendarOf(rows: Row[], today: string): CalEvent[] {
  return upcoming(rows, today).map((r) => ({
    uid: `ev-${r.id}-${r.key}`, date: r.date!, title: `留学路线：${r.title}`,
    note: [r.note, r.ask ? '办完了，从主屏幕打开“留学路线”，点一下就记好。' : ''].filter(Boolean).join('。'),
    remindDaysBefore: r.hot ? [7, 1, 0] : [0]
  }));
}

export interface CalendarState {
  /** none：没有可放的；new：还没放过；same：放过，日子没变；changed：放过之后有日子变了，或者多了几个 */
  kind: 'none' | 'new' | 'same' | 'changed';
  /** 这次要放进去的几行：没放过的是全部，变了的只放变了的 */
  rows: Row[];
  /** 改了日子的：日历里旧的那条要自己删 */
  moved: { title: string; was: string; now: string }[];
}
export function calendarState(p: Profile, rows: Row[], today: string): CalendarState {
  const xs = upcoming(rows, today);
  if (!xs.length) return { kind: 'none', rows: [], moved: [] };
  if (!p.calendar) return { kind: 'new', rows: xs, moved: [] };
  const had = new Map(p.calendar.split('|').map((x) => x.split(':') as [string, string]));
  const diff = xs.filter((r) => had.get(`${r.id}.${r.key}`) !== r.date);
  if (!diff.length) return { kind: 'same', rows: xs, moved: [] };
  // 旧的日子已经过去的，日历里那条不会再响，不用管
  const moved = diff.flatMap((r) => { const was = had.get(`${r.id}.${r.key}`); return was && toUTC(was) > toUTC(today) ? [{ title: r.title, was, now: r.date! }] : []; });
  return { kind: 'changed', rows: diff, moved };
}
/** 记下放过哪些日子：之后哪天变了，好提醒再放一次 */
export function savedToCalendar(rows: Row[]): void { update({ calendar: upcoming(rows, todayLocal()).map(stamp).join('|') }); }
