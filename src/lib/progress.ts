// 把"用户数据 + 知识库"算成界面要显示的东西。界面里不做任何日期判断。
import { STATIONS, type Station } from '../content/stations';
import { daysBetween, earlier, i765Deadline, optWindow } from './dates';
import type { PathAnswers } from './path';
import type { Profile } from './store';

export type StationState = 'done' | 'now' | 'next' | 'skip';
/** “30 天内递交 I-765 并缴费”这条待办 */
export const FILED_TODO = '5-1';
export const hasFiled = (p: Profile): boolean => !!p.checked[FILED_TODO] || (p.app?.kind !== 'stem' && !!p.app?.steps.filed);
/** “毕业后升学”这一站：只在继续读书的路线上出现，排在实习（第 4 站）之后 */
export const STUDY_STATION = 9;
/** 硕士、博士：有些学校规定和本科不一样 */
export const isGrad = (p: Profile): boolean => p.path?.level === 'ms' || p.path?.level === 'phd';

/** 不是每个人都会走的站。跨过去时不能直接算“已完成”，不然自己和爸妈都会看到一件没做过的事 */
export const OPTIONAL_STATIONS = [4, 7];

export function visibleStations(p: Pick<Profile, 'path' | 'stem'>): Station[] {
  // 毕业后继续读书的：工作那几站（申请 OPT 之后的）不出现
  if (p.path?.after === 'study') return STATIONS.filter((s) => s.id <= 4 || s.id === STUDY_STATION);
  return STATIONS.filter((s) => s.id !== STUDY_STATION && (p.stem || s.id !== 7));
}

export function stateOf(p: Pick<Profile, 'current' | 'took'>, id: number): StationState {
  if (id === p.current) return 'now';
  if (id > p.current) return 'next';
  return p.took?.[id] === false ? 'skip' : 'done';
}

/** 爸妈那边的路线：孩子跳过的站不出现，也没有任何提示 */
export function parentStations(p: Profile): Station[] {
  return visibleStations(p).filter((s) => stateOf(p, s.id) !== 'skip');
}

/** 这一站有没有办过的痕迹：盖过章、勾过待办或材料，或者在“我找到实习了”里办过 CPT */
const touched = (p: Profile, id: number): boolean =>
  p.stamps.some((x) => x.station === id) || Object.keys(p.checked).some((k) => p.checked[k] && (k.startsWith(`${id}-`) || k.startsWith(`doc-${id}-`)))
  || (id === 4 && !!(p.events?.intern?.done?.cpt ?? p.events?.intern?.done?.i20));

export interface Move {
  patch: Pick<Profile, 'current' | 'took'>;
  /** 这一次路过、先算跳过的站 */
  skipped: Station[];
}

/** 换到某一站：往前、往后、一次跨几站都行。勾过的待办、盖过的章都不动 */
export function moveTo(p: Profile, id: number): Move {
  const took: Record<number, boolean> = { ...p.took };
  const skipped: Station[] = [];
  for (const s of visibleStations(p)) {
    if (s.id < p.current || s.id >= id || !OPTIONAL_STATIONS.includes(s.id) || took[s.id] !== undefined) continue;
    took[s.id] = touched(p, s.id);
    if (!took[s.id]) skipped.push(s);
  }
  // 正站在这一站上，就没有跳没跳过这回事
  delete took[id];
  return { patch: { current: id, took: Object.keys(took).length ? took : undefined }, skipped };
}

export interface Countdown {
  /** 最后期限 */
  date: string;
  daysLeft: number;
  overdue: boolean;
}

/** 这一站有没有能算出具体日期的截止日。目前只有申请 OPT 这一站有。 */
export function countdownFor(p: Profile, id: number, today: string): Countdown | null {
  if (id !== 5) return null;
  // 已经递交了（勾了那条待办，或在“我要毕业了”里记过递交日期），就没有截止日可数了
  if (hasFiled(p)) return null;
  // 拿到新 I-20 以后，30 天内 USCIS 要收到申请：和“项目结束后 60 天”比，哪个早按哪个
  const end = optWindow(p.programEnd).latest, date = p.i20Issued ? earlier(i765Deadline(p.i20Issued), end) : end;
  const daysLeft = daysBetween(today, date);
  return { date, daysLeft, overdue: daysLeft < 0 };
}

/** 单条待办上的小标签，比如"还剩 22 天" */
export function todoChip(p: Profile, id: number, index: number, today: string): string | null {
  if (id === 5 && index === 1 && p.i20Issued && !hasFiled(p)) {
    const left = countdownFor(p, id, today)!.daysLeft;
    return left < 0 ? '已过期' : left === 0 ? '今天截止' : `还剩 ${left} 天`;
  }
  return null;
}

export function todoKey(id: number, index: number): string {
  return `${id}-${index}`;
}

export function doneCount(p: Profile, s: Station): number {
  return s.todos.filter((_, i) => p.checked[todoKey(s.id, i)]).length;
}

/** 首次设置时，按日期猜用户大概走到哪一站，作为默认选项；用户可以自己改 */
export function inferCurrent(programEnd: string, today: string): number {
  const w = optWindow(programEnd);
  if (daysBetween(today, w.earliest) > 0) return 3;
  if (daysBetween(today, w.latest) >= 0) return 5;
  return 6;
}

/** 改路线之后要存的东西。现在这一站如果不在新路线上，就换到最接近的一站；这时这一站勾过的待办不再适用 */
export function applyPath(p: Profile, a: PathAnswers, today: string): Partial<Profile> {
  if (!a.level || !a.after) return {};
  const next: Profile = {
    ...p,
    path: { level: a.level, after: a.after, next: a.after === 'study' ? a.next : undefined },
    stem: a.after === 'work' ? a.stem !== 'no' : p.stem,
    askStem: a.after === 'work' && a.stem === 'unsure'
  };
  let current = p.current;
  if (!visibleStations(next).some((s) => s.id === current)) {
    const guess = inferCurrent(p.programEnd, today);
    current = a.after === 'study' ? STUDY_STATION : guess === 6 && p.current <= 5 ? 5 : guess;
  }
  const moved = current !== p.current;
  return { path: next.path, stem: next.stem, askStem: next.askStem, current, ...(moved ? { checked: {}, i20Issued: undefined } : {}) };
}
