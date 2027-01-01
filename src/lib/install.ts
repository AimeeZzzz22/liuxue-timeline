// 放到主屏幕：先弄清是在哪里打开的，再决定教哪几步。
// iPhone 上没有办法替人点“添加到主屏幕”，只能教；安卓的 Chrome 能直接弹出系统自己的安装框。
import { useSyncExternalStore } from 'react';

/** app：已经是从图标打开的；wechat：微信里；inapp：别的 app 里自带的浏览器；ios、android：手机浏览器；desktop：电脑 */
export type Where = 'app' | 'wechat' | 'inapp' | 'ios' | 'android' | 'desktop';
export interface Env { ua: string; standalone: boolean; touch: number; lang: string }
export type Glyph = 'dots' | 'share' | 'plus' | 'ok' | 'out' | 'carry' | 'menu';
export interface HowStep { icon: Glyph; t: string; d?: string }

const IN_APP = /\bQQ\/|Weibo|xhsdiscover|DingTalk|AliApp|Instagram|FBAN|FBAV|\bLine\//i;

export function whereOf(e: Env): Where {
  if (e.standalone) return 'app';
  const phone = /iPhone|iPod|iPad|Android|HarmonyOS/i.test(e.ua), pad = /Macintosh/.test(e.ua) && e.touch > 1;
  if (!phone && !pad) return 'desktop';
  if (/MicroMessenger/i.test(e.ua)) return 'wechat';
  if (IN_APP.test(e.ua)) return 'inapp';
  // 别的 app 里自带的浏览器，网址栏里不会说自己是 Safari；安卓上会带 wv
  if (/iPhone|iPod|iPad/.test(e.ua)) return /Safari\//.test(e.ua) ? 'ios' : 'inapp';
  if (pad) return 'ios';
  return /; wv\)/.test(e.ua) ? 'inapp' : 'android';
}

/** 教哪几步。手机是中文的写中文按钮，是英文的写英文按钮，照着屏幕上的字找得到 */
export function howTo(e: Env, where: Where = whereOf(e)): HowStep[] {
  const zh = /^zh/i.test(e.lang), SHARE = zh ? '共享' : 'Share', HOME = zh ? '添加到主屏幕' : 'Add to Home Screen', ADD = zh ? '添加' : 'Add';
  // 这两种，先点“带上这张票”，点完才看到下面这两步
  const IN: HowStep = { icon: 'carry', t: '在浏览器里点“搬过来”', d: '然后照着放到主屏幕。' };
  if (where === 'wechat') return [{ icon: 'dots', t: '点右上角的 ···', d: '选“在浏览器打开”。' }, IN];
  if (where === 'inapp') return [{ icon: 'out', t: '用手机浏览器打开', d: '一般在右上角或底下的菜单里。' }, IN];
  if (where === 'ios') {
    const other = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(e.ua), pad = !/iPhone|iPod/.test(e.ua), v = Number(/Version\/(\d+)/.exec(e.ua)?.[1] ?? 0);
    const first: HowStep = other ? { icon: 'share', t: `点浏览器的“${SHARE}”图标`, d: '一般在地址栏旁边。' }
      : pad ? { icon: 'share', t: `点右上角的“${SHARE}”图标` }
      // 2025 年秋天起的 Safari 把它收进了 ··· 里；改过标签页布局的人，图标还露在外面
      : v >= 26 ? { icon: 'dots', t: `点底下的 ···，再点“${SHARE}”`, d: `没有 ··· 的，直接点“${SHARE}”图标。` }
      : { icon: 'share', t: `点底下中间的“${SHARE}”图标` };
    return [first, { icon: 'plus', t: `往下滑，选“${HOME}”` }, { icon: 'ok', t: `点右上角的“${ADD}”`, d: '别的都不用改。' }];
  }
  return [
    { icon: 'menu', t: '点浏览器的菜单', d: '一般是右上角的三个点。' },
    { icon: 'plus', t: '选“添加到主屏幕”', d: '有的手机上写的是“安装应用”。' },
    { icon: 'ok', t: '点确定' }
  ];
}

// ---------- 这台手机上的情况 ----------

const STOP = 'liuxue-timeline/install';
interface Ask extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export interface Install {
  where: Where;
  /** 安卓 Chrome 能直接弹安装框 */
  canAsk: boolean;
  /** 刚出完票，先停在“放到主屏幕”这一屏 */
  just: boolean;
  /** 首页那一条，点过“不用了” */
  hushed: boolean;
}

export const envNow = (): Env => ({
  ua: navigator.userAgent, touch: navigator.maxTouchPoints ?? 0, lang: navigator.language ?? 'zh',
  standalone: ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || (navigator as { standalone?: boolean }).standalone === true
});
const inBrowser = typeof window !== 'undefined' && typeof matchMedia !== 'undefined';
const hushedNow = (): boolean => { try { return localStorage.getItem(STOP) === 'no'; } catch { return false; } };

let asker: Ask | null = null;
let now: Install = { where: inBrowser ? whereOf(envNow()) : 'desktop', canAsk: false, just: false, hushed: inBrowser && hushedNow() };
const listeners = new Set<() => void>();
const set = (patch: Partial<Install>): void => { now = { ...now, ...patch }; listeners.forEach((l) => l()); };

if (inBrowser) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); asker = e as Ask; set({ canAsk: true }); });
  window.addEventListener('appinstalled', () => { asker = null; hush(); });
}

export const installNow = (): Install => now;
export function useInstall(): Install {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => now);
}
/** 是在手机浏览器或微信里开的，值得教他放到主屏幕 */
export const canTeach = (i: Install = now): boolean => i.where !== 'app' && i.where !== 'desktop';
/** 票刚出好（或者刚搬过来） */
export const issued = (): void => { if (canTeach()) set({ just: true }); };
export const kept = (): void => set({ just: false });
/** 首页那一条不再出现。“我的”里一直有 */
export function hush(): void {
  try { localStorage.setItem(STOP, 'no'); } catch { /* 记不住的话，下次打开还会有这一条 */ }
  set({ hushed: true });
}

/** 安卓：弹出系统的安装框。返回他装了没有 */
export async function askInstall(): Promise<boolean> {
  const a = asker;
  if (!a) return false;
  asker = null;
  set({ canAsk: false });
  try { await a.prompt(); return (await a.userChoice).outcome === 'accepted'; } catch { return false; }
}
