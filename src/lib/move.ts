// 换站。首页、完整路线、站点说明里的换站都走这里：改资料、响一声、底下弹出“到第几站了 · 撤销”。
import { useSyncExternalStore } from 'react';
import type { Station } from '../content/stations';
import { stationById } from '../content/stations';
import { moveTo, visibleStations } from './progress';
import { SFX, haptic } from './sound';
import { getProfile, update } from './store';

export interface MoveNote {
  key: number;
  title: string;
  /** 路过、先算跳过的站 */
  skipped: Station[];
  /** 放在上面还是下面：不能盖住手指正在点的地方，也不能盖住刚换好的票 */
  place: 'top' | 'bottom';
  undo: () => void;
}

let note: MoveNote | null = null;
let seq = 0;
const listeners = new Set<() => void>();
function show(n: MoveNote | null): void { note = n; listeners.forEach((l) => l()); }

export const hideMoveNote = (): void => show(null);
export function useMoveNote(): MoveNote | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => note);
}

export function goToStation(id: number, place: MoveNote['place'] = 'bottom'): void {
  const p = getProfile();
  if (p.current === id) return;
  const before = { current: p.current, took: p.took };
  const { patch, skipped } = moveTo(p, id);
  update(patch);
  SFX.tick();
  haptic();
  const pos = visibleStations(p).findIndex((s) => s.id === id);
  show({
    key: ++seq,
    title: `${id > p.current ? '到' : '回到'}第 ${pos + 1} 站了：${stationById(id).name}`,
    skipped, place,
    undo: () => { update(before); SFX.untick(); haptic(); show(null); }
  });
}

/** 改“走没走过”。跳过的站不算完成，爸妈那边也不出现 */
export function setTook(id: number, took: boolean): void {
  update({ took: { ...getProfile().took, [id]: took } });
  if (took) SFX.tick(); else SFX.untick();
  haptic();
}
