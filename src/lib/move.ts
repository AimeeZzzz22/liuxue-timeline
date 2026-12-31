// 换站。首页、完整路线、站点说明里的换站都走这里：改资料、响一声、弹出“到第几站了 · 撤销”。
import { FACTS } from '../content/small';
import { stationById } from '../content/stations';
import { setArrival, type Say } from './arrive';
import { moveTo, visibleStations } from './progress';
import { SFX, haptic } from './sound';
import { getProfile, update } from './store';
import { showToast } from './toast';

export type Place = 'top' | 'bottom';

export interface MoveOpts {
  /** 路过的实习、延期，已经问过走没走过 */
  took?: Record<number, boolean>;
  /** 在首页上换的：等票换完了再说 */
  onHome?: boolean;
  /** 到了那一站，小路线上已经办过的几步 */
  small?: Record<string, string>;
}

export function goToStation(id: number, place: Place = 'bottom', { took, onHome, small }: MoveOpts = {}): void {
  const p = getProfile();
  if (p.current === id) return;
  const before = { current: p.current, took: p.took, small: p.small };
  const { patch, skipped } = moveTo(took ? { ...p, took: { ...p.took, ...took } } : p, id);
  update(small ? { ...patch, small: { ...p.small, ...small } } : patch);
  if (!onHome) SFX.tick();
  haptic();
  const pos = visibleStations(p).findIndex((s) => s.id === id), one = skipped.length === 1 ? skipped[0] : null;
  const say: Say = {
    title: `${id > p.current ? '到' : '回到'}第 ${pos + 1} 站了：${stationById(id).name}`,
    note: skipped.length ? `路过的${skipped.map((s) => `“${s.name}”`).join('、')}先算跳过。${one ? '' : '走过的话，点那一站改。'}` : undefined,
    action: one ? { label: '其实走过', run: () => setTook(one.id, true) } : undefined,
    place,
    undo: () => { update(before); SFX.untick(); haptic(); }
  };
  if (onHome && id > p.current) setArrival({ seal: FACTS[id].seal, say }); else showToast(say);
}

/** 改“走没走过”。跳过的站不算完成，爸妈那边也不出现 */
export function setTook(id: number, took: boolean): void {
  update({ took: { ...getProfile().took, [id]: took } });
  if (took) SFX.tick(); else SFX.untick();
  haptic();
}
