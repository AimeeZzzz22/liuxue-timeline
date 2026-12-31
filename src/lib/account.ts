// 账号（可选）。登录后，把这台手机上的资料存一份到账号里；换手机、重装后登录就能找回。
// 不登录时这个文件什么都不做，app 和以前一样只用手机上的那一份。
// 和 sync.ts 一样只用最普通的网络请求，不依赖任何库。密码只在登录那一下发给服务器，这里不保存。
import { useSyncExternalStore } from 'react';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import { DEMO, getProfile, replaceAll, subscribe, type Profile } from './store';
import { rpc, syncEnabled } from './sync';
import { upgrade } from './upgrade';

const SKEY = 'liuxue-timeline/session/v1';
const CKEY = 'liuxue-timeline/cloud/v1';

/** 登录后服务器给的两串凭证。access 一小时左右过期，用 refresh 换新的 */
interface Session { access: string; refresh: string; exp: number; email: string; name?: string }
/** at：这台手机上一次和账号对齐时，账号里那一份的时间；dirty：那之后手机上又改过 */
export interface CloudState { at?: string; dirty: boolean }
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'busy';
export interface Remote { data: Profile; at: string }
export interface Account {
  email?: string;
  /** 注册时起的用户名。只用来显示，登录用的是邮箱；不要求真名，也不要求和别人不一样 */
  name?: string;
  status: SaveStatus;
  savedAt?: number;
  /** 账号里的和手机上的不一样，而且两边都改过：要人来选留哪一份 */
  conflict?: Remote;
  /** 登录过期了，要重新登录。手机上的内容不受影响 */
  expired?: boolean;
}

// ---------- 不碰网络的部分（有测试） ----------

/** 键按字母顺序排好再转成文字，这样两份内容能直接比 */
export function stable(x: unknown): string {
  if (Array.isArray(x)) return '[' + x.map(stable).join(',') + ']';
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}';
  }
  return JSON.stringify(x) ?? 'null';
}

/** 两份资料是不是一样。声音开关和“先看看示例”只是这台手机的状态，不算 */
export function sameProfile(a: Profile, b: Profile): boolean {
  const core = (p: Profile) => stable({ ...p, sound: undefined, peek: undefined, demo: undefined });
  return core(a) === core(b);
}

/** 要存到账号里的那一份 */
export function toCloud(p: Profile): Profile {
  return { ...p, peek: undefined };
}

/** 从账号里取回来的内容先检查一遍；对不上格式就当作没有 */
export function fromCloud(data: unknown): Profile | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const d = data as Partial<Profile>;
  if (typeof d.school !== 'string' || typeof d.programEnd !== 'string' || typeof d.current !== 'number') return null;
  if (d.doneWhen !== undefined && (typeof d.doneWhen !== 'object' || d.doneWhen === null)) return null;
  if (d.checked !== undefined && (typeof d.checked !== 'object' || d.checked === null)) return null;
  if (d.stamps !== undefined && !Array.isArray(d.stamps)) return null;
  if (d.share !== undefined && (typeof d.share !== 'object' || d.share === null || typeof d.share.items !== 'object' || d.share.items === null)) return null;
  // 和 store.ts 里读手机上那一份的规则一样：示例数据里的日期不能混进来
  const took = d.took && typeof d.took === 'object' && !Array.isArray(d.took) ? d.took : undefined;
  const events = d.events && typeof d.events === 'object' && !Array.isArray(d.events) ? d.events : undefined;
  // 小路线上的记录只认“键是字、值也是字”的，别的丢掉这一项
  const notes = (x: unknown): Record<string, string> | undefined => (x && typeof x === 'object' && !Array.isArray(x) && Object.values(x).every((v) => typeof v === 'string') ? (x as Record<string, string>) : undefined);
  return upgrade({ ...DEMO, i20Issued: undefined, doneWhen: {}, checked: {}, ...d, took, events, small: notes(d.small), nag: notes(d.nag), demo: false, peek: undefined });
}

export type Action = 'none' | 'push' | 'adopt' | 'synced' | 'conflict';

/** 手机上的一份、账号里的一份，该怎么办 */
export function decide(local: Profile, remote: Remote | null, cs: CloudState): Action {
  if (!remote) return local.demo ? 'none' : 'push';
  // 手机上还是示例数据：直接用账号里的
  if (local.demo) return 'adopt';
  if (remote.at === cs.at) return cs.dirty ? 'push' : 'synced';
  // 账号里的在别处改过（或者这台手机第一次登录这个账号）
  if (sameProfile(local, remote.data)) return 'synced';
  if (cs.at !== undefined && !cs.dirty) return 'adopt';
  return 'conflict';
}

/** 登录、注册失败时给人看的话 */
export function authMessage(status: number, body: unknown): string {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const code = String(b.error_code ?? b.code ?? b.error ?? '');
  if (code === 'invalid_credentials' || code === 'invalid_grant') return '邮箱或密码不对。';
  if (code === 'user_already_exists' || code === 'email_exists') return '这个邮箱已经注册过了，请直接登录。';
  if (code === 'weak_password') return '密码太短或太简单，至少 8 位。';
  if (code === 'email_address_invalid' || code === 'validation_failed') return '邮箱格式不对，检查一下。';
  if (code === 'signup_disabled' || code === 'email_provider_disabled' || code === 'email_address_not_authorized' || code === 'over_email_send_rate_limit' || code === 'email_not_confirmed' || code === 'needs_setup') return '注册功能还没在服务器上打开，暂时不能注册或登录。';
  if (status === 429 || code === 'over_request_rate_limit') return '试的次数太多了，过几分钟再试。';
  return '没有成功，稍后再试一次。';
}

export const MIN_PASSWORD = 8;
/** 用户名：2 到 20 个字，去掉两头的空格 */
export const cleanName = (s: string): string => s.trim().replace(/\s+/g, ' ').slice(0, 20);
export const nameOk = (s: string): boolean => cleanName(s).length >= 2;
export const looksLikeEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

// ---------- 状态 ----------

function read<T>(key: string): T | null {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function write(key: string, v: unknown): void {
  try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* 存不了就只在内存里 */ }
}

let session: Session | null = read<Session>(SKEY);
let cloud: CloudState = read<CloudState>(CKEY) ?? { dirty: false };
let acct: Account = { email: session?.email, name: session?.name, status: 'idle' };
const listeners = new Set<() => void>();
let rev = 0;
let applying = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined;

function setAcct(patch: Partial<Account>): void {
  acct = { ...acct, ...patch };
  listeners.forEach((l) => l());
}
function setCloud(c: CloudState): void { cloud = c; write(CKEY, c); }
function setSession(s: Session | null): void { session = s; write(SKEY, s); }

export function useAccount(): Account {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => acct);
}
export const accountEnabled = syncEnabled;
/** 页面底下那句“内容存在哪”。登录了就不能再说“只在这台手机上” */
export function useWhere(): string {
  const a = useAccount();
  return a.email && !a.expired ? '保存在这台手机上和你的账号里（只有你能看），不会发给爸妈' : '只保存在这台手机上，不会发给爸妈';
}
export const signedIn = (): boolean => !!session;

// ---------- 登录服务 ----------

interface AuthReply { ok: boolean; status: number; body: unknown }

async function authCall(path: string, body: unknown, bearer?: string): Promise<AuthReply> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: SUPABASE_KEY };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/${path}`, { method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal });
    let json: unknown = null;
    try { json = await res.json(); } catch { /* 有的回应没有内容 */ }
    return { ok: res.ok, status: res.status, body: json };
  } finally {
    clearTimeout(timer);
  }
}

function sessionFrom(body: unknown, fallbackEmail: string, fallbackName?: string): Session | null {
  const b = (body && typeof body === 'object' ? body : {}) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; user?: { email?: unknown; user_metadata?: { name?: unknown } } };
  const meta = b.user?.user_metadata?.name;
  if (typeof b.access_token !== 'string' || typeof b.refresh_token !== 'string') return null;
  const secs = typeof b.expires_in === 'number' ? b.expires_in : 3600;
  return { access: b.access_token, refresh: b.refresh_token, exp: Date.now() + secs * 1000, email: typeof b.user?.email === 'string' ? b.user.email : fallbackEmail, name: typeof meta === 'string' && meta ? cleanName(meta) : fallbackName };
}

function expire(): void {
  const email = session?.email ?? acct.email;
  setSession(null);
  acct = { email, status: 'idle', expired: true };
  listeners.forEach((l) => l());
}

let refreshing: Promise<string | null> | null = null;
/** 拿一串还能用的凭证；快过期了就先换新的。同一时间只换一次 */
async function token(): Promise<string | null> {
  if (!session) return null;
  if (session.exp - Date.now() > 60000) return session.access;
  refreshing ??= (async () => {
    const cur = session;
    if (!cur) return null;
    try {
      const r = await authCall('token?grant_type=refresh_token', { refresh_token: cur.refresh });
      const next = r.ok ? sessionFrom(r.body, cur.email, cur.name) : null;
      if (next) { setSession(next); return next.access; }
      // 服务器明确说这串凭证不能用了：要重新登录。别的情况（比如服务器出错）当作暂时连不上
      if (r.status >= 400 && r.status < 500 && r.status !== 429) expire();
      return null;
    } catch {
      return null;
    }
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export type AuthResult = { ok: true } | { ok: false; msg: string };

async function enter(mode: 'in' | 'up', email: string, password: string, name?: string): Promise<AuthResult> {
  const mail = email.trim().toLowerCase();
  try {
    const r = mode === 'up'
      ? await authCall('signup', { email: mail, password, data: { name: cleanName(name ?? '') } })
      : await authCall('token?grant_type=password', { email: mail, password });
    if (!r.ok) return { ok: false, msg: authMessage(r.status, r.body) };
    const s = sessionFrom(r.body, mail);
    // 注册成功却没有给凭证：服务器还开着“先验证邮箱”，而我们现在发不了验证信
    if (!s) return { ok: false, msg: authMessage(r.status, { code: 'needs_setup' }) };
    setSession(s);
    setCloud({ dirty: false });
    acct = { email: s.email, name: s.name, status: 'idle' };
    listeners.forEach((l) => l());
    await syncNow();
    return { ok: true };
  } catch {
    return { ok: false, msg: '没连上服务器，检查一下网络。' };
  }
}
export const signIn = (email: string, password: string) => enter('in', email, password);
export const signUp = (email: string, password: string, name: string) => enter('up', email, password, name);

/** 只在这台手机上退出：不动账号里的内容，也不动手机上的内容 */
export function forget(): void {
  clearTimeout(pushTimer);
  setSession(null);
  setCloud({ dirty: false });
  acct = { status: 'idle' };
  listeners.forEach((l) => l());
}

export async function signOut(): Promise<void> {
  // 退出前把还没存上去的改动存一次
  if (cloud.dirty && !acct.conflict) await push();
  const t = session?.access;
  forget();
  if (t) { try { await authCall('logout?scope=local', {}, t); } catch { /* 连不上也没关系，这台手机上已经退出了 */ } }
}

export async function deleteAccount(): Promise<'ok' | 'offline'> {
  const t = await token();
  if (!t) return 'offline';
  try {
    const r = await rpc('account_delete', {}, 12000, t);
    if (r !== 'ok' && r !== 'signed_out') return 'offline';
    forget();
    return 'ok';
  } catch {
    return 'offline';
  }
}

// ---------- 和账号对齐 ----------

function adopt(r: Remote): void {
  applying = true;
  try { replaceAll(r.data); } finally { applying = false; }
  setCloud({ at: r.at, dirty: false });
  setAcct({ status: 'saved', savedAt: Date.now(), conflict: undefined });
}

function schedulePush(ms = 1500): void {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void push(), ms);
}

async function push(retry = true): Promise<void> {
  if (!session || acct.conflict) return;
  const local = getProfile();
  if (local.demo) return;
  const t = await token();
  if (!t) { if (session) setAcct({ status: 'offline' }); return; }
  const mine = rev;
  setAcct({ status: 'saving' });
  try {
    const r = (await rpc('account_put', { p_data: toCloud(local), p_base: cloud.at ?? null }, 15000, t)) as { status?: string; data?: unknown; updated_at?: unknown } | null;
    const at = typeof r?.updated_at === 'string' ? r.updated_at : undefined;
    if (r?.status === 'ok' && at) {
      setCloud({ at, dirty: rev !== mine });
      setAcct({ status: 'saved', savedAt: Date.now() });
      if (rev !== mine) schedulePush();
    } else if (r?.status === 'conflict' && at) {
      const data = fromCloud(r.data);
      if (data && sameProfile(local, data)) { setCloud({ at, dirty: rev !== mine }); setAcct({ status: 'saved', savedAt: Date.now() }); }
      // 账号里那一份读不出来：用手机上的盖掉它
      else if (!data) { setCloud({ at, dirty: true }); if (retry) await push(false); else setAcct({ status: 'offline' }); }
      else if (cloud.at !== undefined && !cloud.dirty) adopt({ data, at });
      else setAcct({ status: 'idle', conflict: { data, at } });
    } else if (r?.status === 'signed_out') expire();
    else setAcct({ status: r?.status === 'busy' || r?.status === 'bad_request' ? 'busy' : 'offline' });
  } catch {
    setAcct({ status: 'offline' });
  }
}

let lastPull = 0;
/** 看一眼账号里的那一份，决定是存上去、取下来，还是请人来选 */
export async function syncNow(): Promise<void> {
  if (!session || acct.conflict) return;
  lastPull = Date.now();
  const t = await token();
  if (!t) { if (session) setAcct({ status: 'offline' }); return; }
  let r: { status?: string; data?: unknown; updated_at?: unknown } | null;
  try {
    r = (await rpc('account_get', {}, 9000, t)) as typeof r;
  } catch {
    setAcct({ status: 'offline' });
    return;
  }
  if (r?.status === 'signed_out') { expire(); return; }
  if (r?.status !== 'ok' && r?.status !== 'none') { setAcct({ status: 'offline' }); return; }
  const local = getProfile();
  const at = typeof r.updated_at === 'string' ? r.updated_at : undefined;
  const data = r.status === 'ok' ? fromCloud(r.data) : null;
  if (r.status === 'ok' && at && !data) {
    // 账号里有东西但读不出来：手机上有自己的内容就盖掉它，没有就先不动
    setCloud({ at, dirty: !local.demo });
    if (!local.demo) await push();
    return;
  }
  const remote = data && at ? { data, at } : null;
  const act = decide(local, remote, cloud);
  if (act === 'push') { setCloud({ ...cloud, dirty: true }); await push(); }
  else if (act === 'adopt' && remote) adopt(remote);
  else if (act === 'synced') { setCloud({ at: remote?.at, dirty: false }); setAcct({ status: 'saved', savedAt: acct.savedAt ?? Date.now() }); }
  else if (act === 'conflict' && remote) setAcct({ status: 'idle', conflict: remote });
  else setAcct({ status: 'idle' });
}

/** 两边不一样时，人选了留哪一份 */
export async function resolveConflict(keep: 'cloud' | 'phone'): Promise<void> {
  const c = acct.conflict;
  if (!c) return;
  if (keep === 'cloud') { adopt(c); return; }
  setCloud({ at: c.at, dirty: true });
  setAcct({ conflict: undefined });
  await push();
}

let started = false;
/** 孩子这边的 app 打开时调用一次 */
export function startAccount(): void {
  if (started || !accountEnabled) return;
  started = true;
  subscribe(() => {
    if (applying || !session) return;
    if (getProfile().demo) return;
    rev++;
    if (!cloud.dirty) setCloud({ ...cloud, dirty: true });
    if (!acct.conflict) schedulePush();
  });
  window.addEventListener('online', () => void syncNow());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastPull > 30000) void syncNow();
  });
  if (session) void syncNow();
}
