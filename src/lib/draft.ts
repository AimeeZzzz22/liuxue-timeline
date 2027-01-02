// “照着办”那几页里填的几个空（公司、职位、导师的名字……），和勾过的材料。
// 用来替他把邮件写好。只存在这台手机上：不上传，不进账号，爸妈看不到（见 About.tsx）。
import { useSyncExternalStore } from 'react';

export interface Draft {
  /** 填过的空，按“哪一类.哪一个”存：同一家公司的几封信只填一次 */
  f: Record<string, string>;
  /** 勾过的材料 */
  t: Record<string, true>;
}
export const EMPTY: Draft = { f: {}, t: {} };
const KEY = 'liuxue-timeline/draft/v1';
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** 存过的东西看过再用，坏的那一项当没填 */
export function readDraft(raw: string | null): Draft {
  let x: unknown;
  try { x = JSON.parse(raw ?? 'null'); } catch { return EMPTY; }
  if (!isObj(x)) return EMPTY;
  const f = isObj(x.f) ? Object.fromEntries(Object.entries(x.f).filter((e): e is [string, string] => typeof e[1] === 'string' && e[0].length < 40).slice(0, 200).map(([k, v]) => [k, v.slice(0, 600)])) : {};
  const t = isObj(x.t) ? Object.fromEntries(Object.entries(x.t).filter((e): e is [string, true] => e[1] === true && e[0].length < 60).slice(0, 400)) : {};
  return { f, t };
}

let now: Draft | null = null;
const hear = new Set<() => void>();
export function getDraft(): Draft {
  if (!now) { try { now = readDraft(localStorage.getItem(KEY)); } catch { now = EMPTY; } }
  return now;
}
function put(d: Draft): void {
  now = d;
  try { if (d === EMPTY) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 存不下就只在这一次里有效 */ }
  hear.forEach((h) => h());
}
export const useDraft = (): Draft => useSyncExternalStore((h) => { hear.add(h); return () => hear.delete(h); }, getDraft);

export function fillDraft(key: string, v: string): void {
  const d = getDraft(), f = { ...d.f };
  if (v.trim()) f[key] = v.trim(); else delete f[key];
  put({ ...d, f });
}
export function flipTick(key: string): boolean {
  const d = getDraft(), t = { ...d.t }, on = !t[key];
  if (on) t[key] = true; else delete t[key];
  put({ ...d, t });
  return on;
}
/** 这件事重新来一遍（第二次实习、下一次回国）：勾过的材料收掉；实习换了公司，公司那几样也重新填。给回“怎么放回去” */
export function dropDraft(id: string): () => void {
  const was = getDraft(), keep = <T,>(x: Record<string, T>, pre: string): Record<string, T> => Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith(pre)));
  put({ f: id === 'intern' ? keep(was.f, 'i.') : was.f, t: keep(was.t, `${id}.`) });
  return () => put(was);
}
/** 删掉填过的，给回“怎么放回去” */
export function clearDraft(): () => void { const was = getDraft(); put(EMPTY); return () => put(was); }
