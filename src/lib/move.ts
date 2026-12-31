// 换站。首页、完整路线、站点说明里的换站都走这里：改资料、响一声、弹出“到第几站了 · 撤销”。
import { stationById } from '../content/stations';
import { moveTo, visibleStations } from './progress';
import { SFX, haptic } from './sound';
import { getProfile, update } from './store';
import { showToast } from './toast';

export type Place = 'top' | 'bottom';

export function goToStation(id: number, place: Place = 'bottom'): void {
  const p = getProfile();
  if (p.current === id) return;
  const before = { current: p.current, took: p.took };
  const { patch, skipped } = moveTo(p, id);
  update(patch);
  SFX.tick();
  haptic();
  const pos = visibleStations(p).findIndex((s) => s.id === id), one = skipped.length === 1 ? skipped[0] : null;
  showToast({
    title: `${id > p.current ? '到' : '回到'}第 ${pos + 1} 站了：${stationById(id).name}`,
    note: skipped.length ? `路过的${skipped.map((s) => `“${s.name}”`).join('、')}先算跳过。${one ? '' : '走过的话，点那一站改。'}` : undefined,
    action: one ? { label: '其实走过', run: () => setTook(one.id, true) } : undefined,
    place,
    undo: () => { update(before); SFX.untick(); haptic(); }
  });
}

/** 改“走没走过”。跳过的站不算完成，爸妈那边也不出现 */
export function setTook(id: number, took: boolean): void {
  update({ took: { ...getProfile().took, [id]: took } });
  if (took) SFX.tick(); else SFX.untick();
  haptic();
}
