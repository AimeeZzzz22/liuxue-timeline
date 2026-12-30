// 把"用户数据 + 知识库"算成界面要显示的东西。界面里不做任何日期判断。
import { STATIONS, type Station } from '../content/stations';
import { daysBetween, earlier, i765Deadline, optWindow } from './dates';
import type { Profile } from './store';

export type StationState = 'done' | 'now' | 'next';
/** “毕业后升学”这一站：只在继续读书的路线上出现，排在实习（第 4 站）之后 */
export const STUDY_STATION = 9;
/** 硕士、博士：有些学校规定和本科不一样 */
export const isGrad = (p: Profile): boolean => p.path?.level === 'ms' || p.path?.level === 'phd';

export function visibleStations(p: Profile): Station[] {
  // 毕业后继续读书的：工作那几站（申请 OPT 之后的）不出现
  if (p.path?.after === 'study') return STATIONS.filter((s) => s.id <= 4 || s.id === STUDY_STATION);
  return STATIONS.filter((s) => s.id !== STUDY_STATION && (p.stem || s.id !== 7));
}

export function stateOf(p: Profile, id: number): StationState {
  return id < p.current ? 'done' : id === p.current ? 'now' : 'next';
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
  const date = optWindow(p.programEnd).latest;
  const daysLeft = daysBetween(today, date);
  return { date, daysLeft, overdue: daysLeft < 0 };
}

/** 单条待办上的小标签，比如"还剩 22 天" */
export function todoChip(p: Profile, id: number, index: number, today: string): string | null {
  if (id === 5 && index === 1 && p.i20Issued) {
    const d = earlier(i765Deadline(p.i20Issued), optWindow(p.programEnd).latest);
    const left = daysBetween(today, d);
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
