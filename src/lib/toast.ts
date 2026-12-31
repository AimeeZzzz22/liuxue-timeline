// 底下（或上面）弹出的一条：说清楚刚才做了什么，能撤销。点错了不要紧，所以动手之前不用再问一遍。
import { useSyncExternalStore } from 'react';

export interface Toast {
  key: number;
  title: string;
  note?: string;
  /** 第二行右边的按钮 */
  action?: { label: string; run: () => void };
  undo?: () => void;
  /** 放在上面还是下面：不能盖住手指正在点的地方，也不能盖住刚变的内容 */
  place: 'top' | 'bottom';
  ms: number;
}

let toast: Toast | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const set = (t: Toast | null): void => { toast = t; listeners.forEach((l) => l()); };

export function showToast(t: Omit<Toast, 'key' | 'place' | 'ms'> & Partial<Pick<Toast, 'place' | 'ms'>>): void {
  set({ place: 'bottom', ms: t.note ? 10000 : 6500, ...t, key: ++seq });
}
export const hideToast = (): void => set(null);
export function useToast(): Toast | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => toast);
}
