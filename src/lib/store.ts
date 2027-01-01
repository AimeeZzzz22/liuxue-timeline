// 用户自己的数据，存在这台手机上（localStorage）。界面不直接读 localStorage，只通过这个文件。
// 登录了账号的话，lib/account.ts 会把这一份另存到账号里；不登录时只有手机上这一份。
import type { EventId, SavedEvent } from './events';
import { isParentLink } from './parent';
import { isDay, onlyRoute, repair } from './repair';
import { upgrade } from './upgrade';
import { createContext, useContext, useSyncExternalStore } from 'react';

export interface Profile {
  school: string;
  /** I-20 第一页的 Program End Date */
  programEnd: string;
  stem: boolean;
  /** 现在走到第几站 */
  current: number;
  /** 学校签发带 OPT 推荐的新 I-20 的日期；还没拿到就不填 */
  i20Issued?: string;
  /** 已走完的站是什么时候完成的，'YYYY-MM' */
  doneWhen: Record<number, string>;
  /** 不是每个人都会走的站（CPT 实习、STEM 延期）走没走过：false 是跳过了，true 是走过。没有记录的按走过算 */
  took?: Record<number, boolean>;
  /** 待办是否勾选，键是 '站点id-序号' */
  checked: Record<string, boolean>;
  /** 首页小路线上记的：键是 '站点id.步骤'，值是哪天办的；空字符串是办过、但不知道哪天。
   *  申请 OPT 和延期那几步记在 app.steps，这里只记一次跳过去、不知道哪天的 */
  small?: Record<string, string>;
  /** 小路线来问过、说“还没”的：哪天再问。键同上 */
  nag?: Record<string, string>;
  /** 只在爸妈那边有：孩子这一站走完了几小步、一共几小步 */
  prog?: [number, number];
  /** 分享设置：all 是完全同步；items 是一项一项选。关掉的内容在爸妈那边直接不出现，也没有任何提示 */
  share: { all: boolean; items: Record<string, boolean> };
  /** 盖过的章，按时间顺序 */
  stamps: { station: number; key: string; date: string; told?: boolean }[];
  /** 上一次把链接发给爸妈是哪天 */
  lastShared?: string;
  /** 同步用的两串随机字符和状态。owner 证明"这条分享是我的"；token 在给爸妈的链接里，没有 token 表示现在没有在分享 */
  sync?: { owner: string; token?: string; pushed?: string; pushedAt?: string; failed?: boolean };
  /** 证件的日期。只存日期，不存号码和照片；不会发给爸妈；登录后会存一份到自己的账号里 */
  docs?: { passport?: string; visa?: string; travelSig?: string; eadStart?: string; eadEnd?: string };
  /** OPT 期间的每一段工作，只记起止日期。没有 end 表示还在做 */
  jobs?: { start: string; end?: string }[];
  /** “我要回国一趟”：打算哪天回美国、当时是哪种情况、要带的东西勾了哪些 */
  trip?: { back?: string; mode?: 'study' | 'pending' | 'opt'; packed?: Record<string, boolean> };
  /** OPT 或 STEM 延期的 I-765 每一步是哪天。不会发给爸妈 */
  app?: { kind: 'opt' | 'stem'; steps: Record<string, string | undefined> };
  /** 以前的“倒推计划”。现在并进了 events.grad，只在读旧数据时用（见 upgrade.ts） */
  plan?: { start?: string; premium?: boolean };
  /** “最近有什么事”：放进计划的每件事，怎么回答的、办到哪了。不会发给爸妈 */
  events?: Partial<Record<EventId, SavedEvent>>;
  /** 上一次放进手机日历的是哪些日子：之后计划变了，好提醒再放一次 */
  calendar?: string;
  /** 读研的申请：每个项目的名字、截止日期和状态。不会发给爸妈。
   *  pid 是项目库里的编号（自己加的没有）；due 是选的时候的截止日；sent 是哪天交的；res 是哪天出的结果 */
  grad?: { id: number; pid?: string; school: string; program: string; due?: string; status: string; sent?: string; res?: string }[];
  /** 最近一次报平安的时间（毫秒）。只有在分享设置里打开了"报平安"才会发给爸妈 */
  safe?: number;
  /** 这一次报平安带的照片（压小后的 JPEG，base64）和一句话。再报一次就换成新的 */
  safePhoto?: string;
  safeNote?: string;
  /** 是否开声音 */
  sound: boolean;
  /** true 表示还在用示例数据，没有做过首次设置 */
  demo: boolean;
  /** 还没出票，但选了"先看看示例" */
  peek?: boolean;
  /** 刚出票，还没问过专业是不是 STEM */
  askStem?: boolean;
  /** 出票前选的路线：现在读什么、毕业后打算、接着读什么。老用户没有这一项，按“本科、毕业后工作”处理 */
  path?: { level: 'ug' | 'ms' | 'phd'; after: 'work' | 'study' | 'unsure'; next?: 'ms' | 'phd' };
}

// 示例数据：2026 年 12 月毕业的 UIUC 本科生，正在申请 OPT。首次设置做好后会被用户自己的数据替换。
export const DEMO: Profile = {
  school: 'uiuc',
  programEnd: '2026-12-16',
  stem: true,
  current: 5,
  i20Issued: '2026-12-21',
  doneWhen: { 1: '2023-07', 2: '2023-08', 4: '2026-06' },
  checked: { '5-0': true },
  small: { '5.asked': '2026-12-09' },
  share: { all: false, items: { deadlines: true } },
  stamps: [],
  sound: true,
  demo: true
};

const KEY = 'liuxue-timeline/profile/v1';
/** 资料坏了、动手去掉坏的那一项之前，先把原来那份另存在这里 */
const BACKUP = 'liuxue-timeline/backup/v1';
/** 去掉了哪几样：重新打开以后，告诉他一声 */
const LOST = 'liuxue-timeline/lost';
const listeners = new Set<() => void>();
let state: Profile = load();

/** 存下来的那一份，变成界面能用的 */
export function usable(saved: Partial<Profile>): Profile {
  // 用户自己的资料里没有的项目，不能拿示例数据来补：示例里那个 I-20 签发日只属于示例；分享设置没了，就当什么都没分享
  const own: Profile = saved.demo === false ? { ...DEMO, i20Issued: undefined, doneWhen: {}, checked: {}, small: undefined, share: { all: false, items: {} }, ...saved } : { ...DEMO, ...saved };
  // 以前就填过递交日期的人：把“递交 I-765”那条待办补上勾
  if (own.app?.kind === 'opt' && own.app.steps.filed && !own.checked['5-1']) own.checked = { ...own.checked, '5-1': true };
  return upgrade(own);
}

function load(): Profile {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return DEMO;
    const saved = JSON.parse(raw) as Partial<Profile>;
    // 自己的票上没有毕业日期：不能拿示例的日期来顶，那样所有日子都是错的
    if (saved.demo === false && !isDay(saved.programEnd)) throw new Error('programEnd');
    return usable(saved);
  } catch {
    // 隐私模式下 localStorage 可能不可用，这时只在内存里保存
    if (!raw) return DEMO;
  }
  // 点的是别人发来的链接：这台手机上自己那份先不动，等他自己打开时再说
  if (isParentLink()) return DEMO;
  // 有资料，但是读不出来：去掉坏的那一项再读。不能就这么当成第一次打开，那样再出一张票，原来的就被盖掉了
  const fixed = mend();
  return fixed && fixed !== 'gone' ? fixed : DEMO;
}

/**
 * 检查存着的那一份，去掉坏掉的几项，存回去（原来那份先另存好）。
 * 返回修好的那一份；没有坏的，返回 null；坏得没法接着用，返回 'gone'，下次打开就是第一屏
 */
export function mend(how: 'check' | 'route' = 'check'): Profile | 'gone' | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    let saved: unknown = null;
    try { saved = JSON.parse(raw); } catch { /* 整段都不是能读的东西 */ }
    const r = repair(saved);
    if (r && how === 'check' && r.lost.length === 0) return null;
    localStorage.setItem(BACKUP, raw);
    if (!r) { localStorage.setItem(LOST, '[]'); localStorage.removeItem(KEY); return 'gone'; }
    const kept = JSON.parse(JSON.stringify(how === 'route' ? onlyRoute(r.profile) : r.profile)) as Partial<Profile>, p = usable(kept);
    localStorage.setItem(KEY, JSON.stringify(kept));
    localStorage.setItem(LOST, JSON.stringify(how === 'route' ? ['工具里填的日期和计划'] : r.lost));
    return p;
  } catch {
    return null;
  }
}

/** 上次打开时去掉了哪几样。空的一串，是整份都读不出来。只拿一次 */
export function takeLost(): string[] | null {
  try {
    const x = localStorage.getItem(LOST);
    if (!x) return null;
    localStorage.removeItem(LOST);
    const list: unknown = JSON.parse(x);
    return Array.isArray(list) ? list.filter((y): y is string => typeof y === 'string') : null;
  } catch {
    return null;
  }
}

export function update(patch: Partial<Profile>): void {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // 同上
  }
  listeners.forEach((l) => l());
}

/** 现在这一份（不在界面组件里时用） */
export function getProfile(): Profile {
  return state;
}

/** 每次内容变了就通知一声。返回的函数用来取消 */
export function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 整份换掉：登录后用账号里的那一份时用 */
export function replaceAll(p: Profile): void {
  state = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // 同上
  }
  listeners.forEach((l) => l());
}

/** 清空这台手机上的全部内容，回到第一次打开的样子。调用之前要先让分享链接失效（见 Me.tsx） */
export function wipeAll(): void {
  state = { ...DEMO, sound: state.sound };
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(BACKUP);
  } catch {
    // 同上
  }
  listeners.forEach((l) => l());
}

/** 这一项现在是不是分享给爸妈 */
export function isShared(p: Profile, key: string): boolean {
  return p.share.all || !!p.share.items[key];
}

export function setShare(patch: Partial<Profile['share']>): void {
  update({ share: { ...state.share, ...patch } });
}

/** 报一次平安：记下现在的时间 */
export function checkIn(now: number = Date.now(), extra: { photo?: string; note?: string } = {}): void {
  update({ safe: now, safePhoto: extra.photo || undefined, safeNote: extra.note?.trim().slice(0, 40) || undefined });
}

export function setDocs(patch: NonNullable<Profile['docs']>): void {
  update({ docs: { ...state.docs, ...patch } });
}

export function setTrip(patch: NonNullable<Profile['trip']>): void {
  update({ trip: { ...state.trip, ...patch } });
}

/** 材料清单里的一项：勾上、去掉 */
export function toggleTodo(key: string): void {
  update({ checked: { ...state.checked, [key]: !state.checked[key] } });
}

export function useProfile(): Profile {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state
  );
}

/** 父母版的页面读哪一份资料。爸妈打开链接时，这里放的是链接里的内容；孩子自己预览时是空的，读孩子自己的资料 */
export const ViewProfile = createContext<Profile | null>(null);

export function useViewProfile(): Profile {
  const own = useProfile();
  return useContext(ViewProfile) ?? own;
}

/** 现在是孩子在预览，还是爸妈真的打开了链接 */
export function useIsPreview(): boolean {
  return useContext(ViewProfile) === null;
}
