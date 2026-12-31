// 走到下一大站时，首页先盖章、换票，换完了才说“到第几站了”。这里放着要说的那一句，首页来取。
// 看不见首页的时候（在别的页面里换的），不走这里，直接说。
import { showToast, type Toast } from './toast';

export type Say = Omit<Toast, 'key' | 'place' | 'ms'> & Partial<Pick<Toast, 'place' | 'ms'>>;
export interface Arrival { /** 落在票上的章 */ seal: string; say: Say }

let waiting: Arrival | null = null;
export function setArrival(a: Arrival): void { waiting = a; }
/** 取走，只能取一次 */
export function takeArrival(): Arrival | null { const a = waiting; waiting = null; return a; }

/** 最后一站也走完了：站不换，只在票上盖一个章。首页不在的时候直接说 */
let player: ((a: Arrival) => void) | null = null;
export function setPlayer(f: typeof player): void { player = f; }
export function playEnd(a: Arrival): void { if (player) player(a); else showToast(a.say); }
