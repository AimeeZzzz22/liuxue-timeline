// 带着票走。iPhone 上，主屏幕的图标和 Safari 各存各的，微信和浏览器也是：在这边出的票，到那边打开是空的。
// 两个办法：
//   1. iPhone 浏览器里：把票写进这个网页的安装说明（manifest）里，放到主屏幕的图标自己带着票。网址的 # 后面不会发给任何服务器。
//   2. 从微信换到浏览器，或者第 1 个办法没成：复制一串字，到那边点“搬过来”。
import { b64 } from './snapshot';
import { repair } from './repair';
import { getProfile, replaceAll, subscribe, usable, type Profile } from './store';

const TAG = 'LXLX1.';
/** 这串太长的话，就不写进图标里了（平时只有一两千个字） */
const MAX = 12000;
const IN_HASH = /^#\/t\/(LXLX1\.[\w-]+)$/;
/** 从微信换过来的记号。里面没有任何内容，别人拿到也只是打开第一屏 */
export const MOVED = '#/m';
/** 这个图标里带的那张票已经用过了：之后以手机上的为准；删过数据的，也不会自己又回来 */
const TAKEN = 'liuxue-timeline/carried';

/** signed：在那边登录过账号。登录状态不带，到这边要再登录一次 */
export interface Carried { profile: Profile; signed: boolean }

export function packTicket(p: Profile, signed = false): string {
  // 照片太大，不带；示例的开关也不带
  const { safePhoto: _a, peek: _b, ...rest } = p;
  return TAG + b64.to(JSON.stringify({ p: rest, s: signed ? 1 : 0 }));
}

/** 一段字里找到那张票。不是我们的、坏了的，返回 null */
export function unpackTicket(text: string): Carried | null {
  const m = /LXLX1\.([\w-]+)/.exec(text);
  if (!m) return null;
  try {
    const x = JSON.parse(b64.from(m[1])) as { p?: unknown; s?: unknown }, r = repair(x.p);
    return r ? { profile: usable({ ...r.profile, demo: false, peek: undefined }), signed: x.s === 1 } : null;
  } catch {
    return null;
  }
}

const sum = (s: string): string => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
const taken = (): string | null => { try { return localStorage.getItem(TAKEN); } catch { return null; } };
const take = (id: string): void => { try { localStorage.setItem(TAKEN, id); } catch { /* 记不住的话，下次打开再看一遍，手机上有票就不会动 */ } };

/** 这台手机的图标带过票来：带得过来，就不用再问“搬过来” */
export const cameByIcon = (): boolean => taken() !== null;

let here: Carried | null = null;
/** 打开 app 时先看一眼：是不是带着票来的。要在画界面之前调用 */
export function takeFromIcon(): void {
  const m = IN_HASH.exec(location.hash);
  if (!m) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  const id = sum(m[1]), first = taken() !== id;
  take(id);
  // 手机上已经有自己的票了：不动它。图标里带的永远是放上去那天的
  if (!first || getProfile().demo === false) return;
  const got = unpackTicket(m[1]);
  if (!got) return;
  replaceAll(got.profile);
  here = got;
}
/** 刚跟着图标过来的那张。只拿一次，用来说一声“票跟过来了” */
export function arrivedTicket(): Carried | null { const x = here; here = null; return x; }

/** 图标点开的网址，带着票 */
export const iconUrl = (base: string, packed: string): string => `${base}#/t/${packed}`;

/** 换上带着票的安装说明。图标、名字和原来的一样，只有点开的网址不同 */
export function manifestFor(base: string, packed: string): string {
  return JSON.stringify({
    name: '留学路线 SeaSync', short_name: '留学路线', description: '孩子和爸妈共用的一条留学时间线', lang: 'zh-CN',
    id: base, start_url: iconUrl(base, packed), scope: base, display: 'standalone', orientation: 'portrait', background_color: '#F2F5F4', theme_color: '#F2F5F4',
    icons: [192, 512].map((n) => ({ src: `${base}icons/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' }))
  });
}

/** iPhone 的浏览器里：票一变，安装说明跟着变。它在人点“添加到主屏幕”时才去读，所以要一直是新的 */
export function keepIconFresh(signed: () => boolean): () => void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) return () => {};
  const plain = link.href, base = new URL('.', location.origin + location.pathname).href;
  const put = (): void => {
    const p = getProfile(), packed = p.demo ? '' : packTicket(p, signed());
    const href = packed && packed.length <= MAX ? 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(manifestFor(base, packed)) : plain;
    if (link.href !== href) link.href = href;
  };
  put();
  return subscribe(put);
}

// ---------- 复制、粘贴 ----------

/** 先用新的办法复制；有的 app 里不让用，就退回老办法 */
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 往下试老办法 */ }
  const el = document.createElement('textarea');
  el.value = text;
  el.readOnly = true;
  el.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(el);
  el.select();
  el.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  el.remove();
  return ok;
}

export async function copyTicket(signed: boolean): Promise<boolean> {
  const ok = await copy(`这是我在“留学路线”里的票，别发给别人。到浏览器里打开留学路线，点“搬过来”就行。\n${packTicket(getProfile(), signed)}`);
  // 换到浏览器以后，第一屏认得出是从这边过来的
  if (ok) history.replaceState(history.state, '', location.pathname + location.search + MOVED);
  return ok;
}

export type PasteResult = 'ok' | 'denied' | 'none';
/** 在新的地方把票取出来。iPhone 会先弹一个“粘贴”让人点 */
export async function pasteTicket(): Promise<{ r: PasteResult; signed: boolean }> {
  let text = '';
  try { text = await navigator.clipboard.readText(); } catch { return { r: 'denied', signed: false }; }
  const got = unpackTicket(text);
  if (!got) return { r: 'none', signed: false };
  replaceAll(got.profile);
  if (location.hash === MOVED) history.replaceState(history.state, '', location.pathname + location.search);
  return { r: 'ok', signed: got.signed };
}
