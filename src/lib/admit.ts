// 录取了：把那张票印出来。在哪儿记的都一样（首页来问、我的计划里打勾、项目卡片上点“录取”），所以放在最外面，不跟着某一页走。
import { useSyncExternalStore } from 'react';

export interface Admitted {
  key: number;
  /** 哪一个项目 */
  id: number;
  undo: () => void;
}
let now: Admitted | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const set = (x: Admitted | null): void => { now = x; listeners.forEach((l) => l()); };

export const showAdmit = (id: number, undo: () => void): void => set({ key: ++seq, id, undo });
export const hideAdmit = (): void => set(null);
export function useAdmit(): Admitted | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => now);
}
