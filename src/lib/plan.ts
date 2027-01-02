// “我的计划”的动作：放进去、拿掉、办完一步、过几天再问、放进手机日历。算法都在 events.ts，这里只管改资料和给反馈。
import { FACTS, FINISH, SEAL_OUT } from '../content/small';
import { stationById } from '../content/stations';
import { playEnd, setArrival } from './arrive';
import { addDays, daysBetween, todayLocal, toUTC } from './dates';
import { dropDraft } from './draft';
import { activeEvents, addEvent, askFrom, askLater, didOf, fmtDay, jobsOf, lineOf, markStep, nextRow, planDay, planRows, removeEvent, titleOf, unmarkStep, type Answers, type EventId, type Row } from './events';
import { showAdmit } from './admit';
import { STATUS_LABEL, addBlank, addProgram, dropItems, isBlank, mineOf, parseKey, patchItem, resultWhen, seenDates, setStatus, type GradItem } from './grad';
import type { CalEvent } from './ics';
import { setTook, type Place } from './move';
import { visibleStations } from './progress';
import { backSmall, doSmall, jumpSmall, missSmall, sealPlan, smallRoute, startIntern, type SmallDone, type SmallStep } from './small';
import { SFX, haptic } from './sound';
import { getProfile, update, type Profile } from './store';
import { clearForm } from './tax';
import { openTell } from './tell';
import { showToast, type Toast } from './toast';

/** 改一笔资料，给回“怎么改回去”：把动过的几项原样放回去 */
function change(patch: Partial<Profile>): () => void {
  const p = getProfile();
  const before = Object.fromEntries((Object.keys(patch) as (keyof Profile)[]).map((k) => [k, p[k]])) as Partial<Profile>;
  update(patch);
  return () => { update(before); SFX.untick(); haptic(); };
}
type Good = SmallDone['good'];
/** 好消息：提示条上多一个“告诉爸妈”。看示例的时候没有 */
function tellOf(good: Good, note?: string): Pick<Toast, 'note' | 'action'> {
  return good && !getProfile().demo ? { note: note ?? '好消息，要不要告诉爸妈？', action: { label: '告诉爸妈', run: () => openTell(good.station, good.key) } } : { note };
}

/** 改一笔资料，弹一条说清楚做了什么，能撤销 */
function commit(patch: Partial<Profile>, title: string, note: string | undefined, place: Place, sound: () => void = SFX.tick, good?: Good): void {
  const undo = change(patch);
  sound();
  haptic();
  showToast({ title, ...tellOf(good, note), place, undo });
}

/** 上一回已经办完了，这是新的一回：勾过的材料从头来 */
const startOver = (id: EventId): void => { if (activeEvents(getProfile(), todayLocal()).find((x) => x.id === id)?.over !== undefined) dropDraft(id); };

export function putInPlan(id: EventId, a: Answers): void {
  startOver(id);
  update(addEvent(getProfile(), id, a, todayLocal()));
  SFX.chime();
  haptic(2);
}

/** 信里改的是计划里也有的日子（哪天开始、旧工作最后一天）：直接改计划，两边永远是同一个日子。计划里没有的，回 false，由信自己记着 */
export function moveDay(id: EventId, which: 'from' | 'last', to: string): boolean {
  const p = getProfile(), s = p.events?.[id], today = todayLocal(), day = s && planDay(s, id, which);
  if (!s || !day) return false;
  if (day === to) return true;
  const jobs = jobsOf(p).map((j) => (j.end === day ? { ...j, end: to } : j)), put = (a: Answers): Partial<Profile> => ({ events: { ...p.events, [id]: { ...s, a: { ...s.a, ...a } } } });
  commit(which === 'last' ? { jobs, ...put({ last: to }) } : id === 'change' ? markStep(p, id, 'start', '', today, { start: to }) : put({ start: to }), '计划里的日子也改了', `${titleOf(id, p)}：${which === 'last' ? `做到 ${fmtDay(to, today)}` : `从 ${fmtDay(to, today)}开始`}。`, 'top');
  return true;
}

/** 放进过手机日历、还没到的那几条：我们删不了别的 app 里的东西，得说一声 */
export function leftInCalendar(p: Profile, mine: (id: string, key: string) => boolean, today: string): string | undefined {
  const n = (p.calendar ?? '').split('|').filter((x) => {
    const [name, date] = x.split(':'), dot = name.indexOf('.');
    return !!date && dot > 0 && mine(name.slice(0, dot), name.slice(dot + 1)) && toUTC(date) > toUTC(today);
  }).length;
  return n ? `手机日历里还有它的 ${n} 个日子，要去日历里自己删。` : undefined;
}

/** 整件事都不办了 */
export function takeOut(id: EventId, place: Place = 'bottom'): void {
  const p = getProfile(), today = todayLocal(), n = id === 'apply' ? (p.grad ?? []).filter((x) => !isBlank(x)).length : 0;
  const note = [n > 0 && `选的 ${n} 个项目也一起删了。`, leftInCalendar(p, (x) => x === id, today)].filter(Boolean).join('\n') || undefined;
  const title = `删掉了：${titleOf(id, p)}`, undo = change(removeEvent(p, id, today));
  // 报税：填过的 8843（名字、地址）也一起删，撤销时一起放回来
  const back = id === 'tax' ? clearForm() : undefined, back2 = dropDraft(id);
  SFX.untick();
  haptic();
  showToast({ title, note: note ?? (back ? '填过的 8843 也一起删了。' : undefined), place, undo: () => { undo(); back?.(); back2(); } });
}

/** brief：读研申请那一页上有图，接下来是什么一眼就看得到，只说这一件 */
export function markRow(r: Row, on: string, extra: Answers | undefined, place: Place, brief = false): void {
  const p = getProfile(), today = todayLocal(), step = markStep(p, r.id, r.key, on, today, extra), seal = sealPlan({ ...p, ...step }, r.id, r.key, on || today), patch = { ...step, ...seal.patch }, q = { ...p, ...patch };
  // 录取了：不弹那一条，把票印出来
  if (r.kind === 'result' && extra?.res === 'admit') { const id = parseKey(r.key)?.n; if (id !== undefined) { showAdmit(id, change(patch)); return; } }
  if (brief && r.id === 'apply' && r.kind !== 'go') { commit(patch, briefOf(q, r, today, extra), undefined, place, SFX.chime); return; }
  const arrived = patch.current !== undefined && patch.current !== p.current ? stationById(patch.current).name : '';
  // 决定去哪所学校以后，接下来的是换 I-20 的几步
  const nx = nextRow(planRows(q, today).filter((x) => (r.kind === 'go' ? x.id === 'study' : x.id === r.id) || (r.id === 'lost' && x.id === 'change')), today);
  // 下一步已经到日子的，卡片上马上就会问，这里不重复
  const after = !nx ? '这件事办完了。' : toUTC(askFrom(nx)) <= toUTC(today) ? '' : `接下来：${lineOf(nx, today).replace('：', '，')}。`;
  const res = r.kind === 'result' ? extra?.res : undefined, title = `记好了：${res ? `${shortOf(p, r)}，${STATUS_LABEL[res]}` : didOf(r)}`;
  const note = [arrived && `路线也走到了“${arrived}”。`, (!arrived || nx) && after].filter(Boolean).join('\n') || undefined;
  // 在首页上答的、而且走到了下一大站：先盖章换票，换完再说
  if (arrived && place === 'top' && patch.current! > p.current) {
    const undo = change(patch);
    SFX.tick();
    haptic();
    setArrival({ seal: SEAL_OUT[p.current] ?? FACTS[patch.current!].seal, say: { title, ...tellOf(seal.good, note), place, undo } });
    return;
  }
  commit(patch, title, note, place, nx ? SFX.tick : SFX.chime, seal.good);
}

// ---------- 首页上的小路线 ----------

/** 记好了以后怎么说。走到下一大站的，等首页把票换完再说 */
function finish(d: SmallDone): void {
  const from = getProfile().current, undo = change(d.patch);
  if (d.to === undefined) {
    const say = { title: d.end ? `${d.did}，一路走完了` : `记好了：${d.did}`, ...tellOf(d.good), place: 'top' as const, undo };
    if (d.end) playEnd({ seal: FINISH[from].seal, say }); else showToast(say);
    return;
  }
  const pos = visibleStations(getProfile()).findIndex((s) => s.id === d.to), one = d.skipped.length === 1 ? d.skipped[0] : undefined;
  const more = one ? { note: `路过的“${one.name}”先算跳过。`, action: { label: '其实走过', run: () => setTook(one.id, true) } } : tellOf(d.good);
  setArrival({ seal: SEAL_OUT[from] ?? FACTS[d.to].seal, say: { title: `到第 ${pos + 1} 站了：${stationById(d.to).name}`, ...more, place: 'top', undo } });
}
export const tapSmall = (key: string, on: string, extra?: Answers): void => finish(doSmall(getProfile(), key, on, todayLocal(), extra));
export const gotIntern = (start: string): void => { startOver('intern'); finish(startIntern(getProfile(), start, todayLocal())); };

/** 一次跳过几步 */
export function jumpTo(key: string): void {
  const p = getProfile(), today = todayLocal(), r = smallRoute(p, today), i = r.steps.findIndex((x) => x.key === key);
  // 哪天交的，后面几步都要靠它算
  const date = [5, 7].includes(r.id) && r.steps.slice(r.at, i).some((x) => x.key === 'filed');
  showToast({ title: '前面的都算办过了', note: date ? 'I-765 是哪天交的，之后会来问你一句。' : undefined, place: 'top', undo: change(jumpSmall(p, key, today)) });
}
export function backTo(x: SmallStep): void { const p = getProfile(); commit(backSmall(p, x.key, todayLocal()), `退回到：${x.now}`, undefined, 'top', SFX.untick); }
export function missedDraw(): void { commit(missSmall(getProfile(), todayLocal()), '记好了：这次没抽中', undefined, 'top', SFX.untick); }
/** 小路线来问的那句，说了“还没” */
export function laterSmall(x: SmallStep): void {
  const p = getProfile(), on = addDays(todayLocal(), x.ask?.again ?? 7);
  commit({ nag: { ...p.nag, [`${p.current}.${x.key}`]: on } }, `好，${fmtDay(on, todayLocal())}再来问你`, undefined, 'top', SFX.untick);
}

/** 交了的，顺便说什么时候有消息：这是记这一笔马上能换来的东西 */
function briefOf(q: Profile, r: Row, today: string, extra?: Answers): string {
  const k = parseKey(r.key), m = mineOf(q, today).find((x) => x.x.id === k?.n);
  if (k?.t === 'l') return `${k.n} 位推荐人找好了`;
  if (k?.t === 'p' && m) { const w = resultWhen(m, today); return w.text ? `${m.short} 交了，${w.text}出结果` : `${m.short} 交了，${fmtDay(w.from, today)}来问你有没有结果`; }
  if (extra?.res === 'reject') { const n = mineOf(q, today).filter((x) => ['sent', 'interview', 'wait'].includes(x.x.status)).length; return n ? `记好了，还有 ${n} 个在等` : '记好了'; }
  return extra?.res && m ? `记好了：${m.short}，${STATUS_LABEL[extra.res]}` : `记好了：${didOf(r)}`;
}

/** “UC Irvine”：这一行说的是哪所学校 */
function shortOf(p: Profile, r: Row): string { return mineOf(p, todayLocal()).find((m) => m.x.id === parseKey(r.key)?.n)?.short ?? ''; }

/** 截止日过了，没交：以后不再问 */
export function markMissed(r: Row, place: Place): void {
  const p = getProfile(), k = parseKey(r.key);
  if (k) commit(setStatus(p, k.n, 'miss', todayLocal()), `记好了：${shortOf(p, r)} 没交`, '以后不再问这一个。', place, SFX.untick);
}

export function unmarkRow(r: Row, place: Place): void {
  commit(unmarkStep(getProfile(), r.id, r.key), `改回没办：${r.title}`, undefined, place, SFX.untick);
}

export function askAgain(r: Row, place: Place): void {
  const today = todayLocal(), { patch, on } = askLater(getProfile(), r, today);
  commit(patch, `好，${daysBetween(today, on) === 1 ? '明天' : fmtDay(on, today)}再来问你`, r.hot && r.date && daysBetween(today, r.date) >= 0 ? `最晚是 ${fmtDay(r.date, today)}。` : undefined, place, SFX.untick);
}

// ---------- 读研申请：加、删、改一个项目 ----------

/** 点一下加进来，再点一下去掉。已经交过、有结果的，去掉时给一次撤销的机会 */
export function toggleProgram(pid: string, place: Place): void {
  const p = getProfile(), had = p.grad?.find((x) => x.pid === pid);
  if (had && had.status !== 'todo') { dropProgram(had, place); return; }
  update(had ? dropItems(p, (x) => x.id === had.id) : addProgram(p, pid, Date.now(), todayLocal()));
  if (had) SFX.untick(); else SFX.tick();
  haptic();
}
export function dropProgram(x: GradItem, place: Place): void {
  const p = getProfile(), m = mineOf(p, todayLocal()).find((y) => y.x.id === x.id);
  if (isBlank(x)) { update(dropItems(p, (y) => y.id === x.id)); return; }
  const note = leftInCalendar(p, (id, key) => id === 'apply' && parseKey(key)?.n === x.id && parseKey(key)?.t !== 'l', todayLocal());
  commit(dropItems(p, (y) => y.id === x.id), `删掉了：${m?.short ?? x.school}`, note, place, SFX.untick);
}
export function newBlank(): void { update(addBlank(getProfile(), Date.now(), todayLocal())); SFX.tick(); haptic(); }
/** 点了“自己加一个”又什么都没写的，离开时收掉 */
export function sweepBlank(): void { const p = getProfile(); if (p.grad?.some(isBlank)) update(dropItems(p, isBlank)); }
export const changeItem = (id: number, v: Partial<GradItem>): void => update(patchItem(getProfile(), id, v));
export function changeStatus(id: number, status: string): void {
  const p = getProfile(), was = p.grad?.find((x) => x.id === id)?.status, patch = setStatus(p, id, status, todayLocal());
  if (status === 'admit' && was !== 'admit') { showAdmit(id, change(patch)); return; }
  update(patch);
  SFX.tick();
  haptic();
}
export const sawDates = (): void => update(seenDates(getProfile()));

// ---------- 放进手机日历 ----------

const upcoming = (rows: Row[], today: string): Row[] => rows.filter((r) => r.done === undefined && !r.hold && !r.over && toUTC(r.date!) > toUTC(today));
const stamp = (r: Row): string => `${r.id}.${r.key}:${r.date}`;

/** 自己写的学校名可能是粘进来的网址：日历文件里不收网址，去掉 */
const plain = (s: string): string => s.replace(/https?:\/\/|:\/\/|www\./gi, '');

export function calendarOf(rows: Row[], today: string): CalEvent[] {
  return upcoming(rows, today).map((r) => ({
    uid: `ev-${r.id}-${r.key}`, date: r.date!, title: plain(`留学路线：${r.title}`),
    note: plain([r.note, r.ask ? '办完了，从主屏幕打开“留学路线”，点一下就记好。' : ''].filter(Boolean).join('。')),
    // 学校的优先日也要提前提醒，当天才知道就晚了
    remindDaysBefore: r.hot || (r.id === 'apply' && parseKey(r.key)?.t === 'e') ? [7, 1, 0] : [0]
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
