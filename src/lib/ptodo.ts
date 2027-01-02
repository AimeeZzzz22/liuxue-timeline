// 爸妈自己的清单：点过“放进我的清单”的那几件事，和哪几样办完了。
// 只存在爸妈这台手机上：孩子看不到，也不发到服务器。孩子看预览时随便点，只在内存里，不留下来。
import { useSyncExternalStore } from 'react';
import { HELP, type HelpAnswers, type HelpCtx, type HelpId, type HelpOut } from '../content/help';
import { termOf } from '../content/term';
import { addDays, fmtShortCN } from './dates';
import { useIsPreview } from './store';

const KEY = 'liuxue-timeline/parent-todo/v1';
/** on：放进来的那天。日子都从那天算，之后不会跟着今天往后跑。step、end：那时候孩子走到哪一步、分享没分享毕业日期 */
export interface Kept { a: HelpAnswers; on: string; step: number; end?: string; done: Record<string, true> }
/** skip：说过“这件不用我管”的 */
export interface Todo { items: Partial<Record<HelpId, Kept>>; skip: string[] }
const EMPTY: Todo = { items: {}, skip: [] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** 存过的东西，一项一项看过再用；哪一件坏了只丢哪一件 */
export function readTodo(raw: string | null): Todo {
  let x: unknown;
  try { x = JSON.parse(raw ?? 'null'); } catch { return EMPTY; }
  if (!isObj(x)) return EMPTY;
  const items: Todo['items'] = {};
  if (isObj(x.items)) for (const [id, k] of Object.entries(x.items)) {
    if (!(id in HELP) || !isObj(k) || !isObj(k.a) || typeof k.on !== 'string' || !DATE.test(k.on) || typeof k.step !== 'number') continue;
    const a = Object.fromEntries(Object.entries(k.a).filter((e): e is [string, string] => typeof e[1] === 'string'));
    items[id as HelpId] = { a, on: k.on, step: k.step, end: typeof k.end === 'string' && DATE.test(k.end) ? k.end : undefined, done: Object.fromEntries(Object.entries(isObj(k.done) ? k.done : {}).filter((e): e is [string, true] => e[1] === true)) };
  }
  return { items, skip: Array.isArray(x.skip) ? x.skip.filter((s): s is string => typeof s === 'string').slice(-20) : [] };
}

let real: Todo | null = null, trial: Todo = EMPTY;
const hear = new Set<() => void>();
function get(preview: boolean): Todo {
  if (preview) return trial;
  if (!real) { try { real = readTodo(localStorage.getItem(KEY)); } catch { real = EMPTY; } }
  return real;
}
function put(preview: boolean, t: Todo): void {
  if (preview) trial = t;
  else { real = t; try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* 存不下就只在这一次里有效 */ } }
  hear.forEach((f) => f());
}

/** 放进来那天算出来的那一份。规则改了、算不出来了，就当没有 */
export function outOf(id: HelpId, k: Kept, c: HelpCtx): HelpOut | null {
  const then: HelpCtx = { ...c, today: k.on, step: k.step, end: k.end, term: termOf(c.school.id, k.on) };
  return HELP[id].show(then) ? HELP[id].out(then, k.a) : null;
}
export interface PRow { id: HelpId; key: string; date: string; when: string; title: string; info: boolean; done: boolean; /** 该办的日子已经过了 */ late: boolean }
export function rowsOf(id: HelpId, k: Kept, c: HelpCtx): PRow[] {
  return (outOf(id, k, c)?.steps ?? []).flatMap((s) => {
    if (!s.date) return [];
    const past = s.date < c.today, info = !!s.info, done = !!k.done[s.key] || (info && past);
    return [{ id, key: s.key, date: s.date, when: s.when ?? fmtShortCN(s.date), title: s.title, info, done, late: past && !done && !s.when }];
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
/** 还在清单里的：算得出来，也没过期 */
export function keptIds(t: Todo, c: HelpCtx): HelpId[] {
  return (Object.keys(t.items) as HelpId[]).filter((id) => { const o = outOf(id, t.items[id]!, c); return !!o && c.today <= (o.till ?? addDays(t.items[id]!.on, 300)); })
    .sort((a, b) => (rowsOf(a, t.items[a]!, c).find((r) => !r.done)?.date ?? '9999').localeCompare(rowsOf(b, t.items[b]!, c).find((r) => !r.done)?.date ?? '9999'));
}
/** 底下那一条：还有几样没办，最近的是哪一样 */
export function todoLine(t: Todo, c: HelpCtx): { left: number; text: string } | null {
  const ids = keptIds(t, c);
  if (!ids.length) return null;
  const open = ids.flatMap((id) => rowsOf(id, t.items[id]!, c)).filter((r) => !r.done).sort((a, b) => a.date.localeCompare(b.date)), todo = open.filter((r) => !r.info), x = todo[0] ?? open[0];
  // 今天就能办的，不用再写一遍“现在就能办”
  return { left: todo.length, text: !x ? '都办完了' : x.date <= c.today && !x.late ? x.title : `${x.when}：${x.title}` };
}

export interface TodoApi { todo: Todo; keep: (id: HelpId, a: HelpAnswers, c: HelpCtx) => () => void; drop: (id: HelpId) => () => void; flip: (id: HelpId, key: string) => boolean; skip: (tag: string) => () => void }
/** 每个动作都还给一个“撤销” */
export function useTodo(): TodoApi {
  const preview = useIsPreview();
  const todo = useSyncExternalStore((f) => { hear.add(f); return () => hear.delete(f); }, () => get(preview));
  const change = (fn: (t: Todo) => Todo): (() => void) => { const was = get(preview); put(preview, fn(was)); return () => put(preview, was); };
  return {
    todo,
    keep: (id, a, c) => change((t) => ({ ...t, items: { ...t.items, [id]: { a, on: c.today, step: c.step, end: c.end, done: {} } } })),
    drop: (id) => change((t) => { const items = { ...t.items }; delete items[id]; return { ...t, items }; }),
    flip: (id, key) => {
      const k = get(preview).items[id];
      if (!k) return false;
      const done = { ...k.done }, on = !done[key];
      if (on) done[key] = true; else delete done[key];
      change((t) => ({ ...t, items: { ...t.items, [id]: { ...k, done } } }));
      return on;
    },
    skip: (tag) => change((t) => ({ ...t, skip: [...t.skip.filter((x) => x !== tag), tag] }))
  };
}
/** 只给测试用 */
export const forgetTodo = (): void => { real = null; trial = EMPTY; };
