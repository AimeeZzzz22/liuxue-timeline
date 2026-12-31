// 和服务器之间的动作：存分享、取分享、让链接失效，还有日历中转。只用最普通的网络请求，不依赖任何库。
// 服务器上只有"爸妈可以看到的那一份"；孩子没分享的内容不会发出去。
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import { todayLocal } from './dates';
import { fromWire, toWire, type Snapshot } from './snapshot';

/** 服务器给的时间换成看的人当地的日期 */
function localDate(x: unknown): string | null {
  if (typeof x !== 'string') return null;
  const d = new Date(x);
  return Number.isNaN(d.getTime()) ? null : todayLocal(d);
}

export const syncEnabled = !!(SUPABASE_URL && SUPABASE_KEY);

export async function rpc(fn: string, body: unknown, timeoutMs = 9000, userToken?: string): Promise<unknown> {
  // 公开密钥放在 apikey 这个头里。旧式的 anon 密钥（eyJ 开头）还要同时放进 Authorization；新式的 sb_publishable 不用
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: SUPABASE_KEY };
  if (SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  // 登录了账号的请求带上这个人自己的凭证，服务器靠它认出是谁
  if (userToken) headers.Authorization = `Bearer ${userToken}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: ctl.signal
    });
    if (!res.ok) throw new Error('http ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export type PutResult = 'ok' | 'revoked' | 'forbidden' | 'bad_request' | 'offline';

export async function putShare(owner: string, token: string, snap: Snapshot): Promise<PutResult> {
  try {
    const r = await rpc('share_put', { p_owner: owner, p_token: token, p_snapshot: toWire(snap) });
    return r === 'ok' || r === 'revoked' || r === 'forbidden' || r === 'bad_request' ? r : 'offline';
  } catch {
    return 'offline';
  }
}

export type GetResult =
  | { status: 'ok'; snap: Snapshot; updatedAt: string }
  | { status: 'revoked' | 'not_found' | 'offline' };

export async function getShare(token: string): Promise<GetResult> {
  try {
    const r = (await rpc('share_get', { p_token: token })) as { status?: string; snapshot?: unknown; updated_at?: unknown } | null;
    if (r?.status === 'revoked') return { status: 'revoked' };
    // 服务器说今天请求太多：当作暂时连不上，而不是“链接不存在”
    if (r?.status === 'busy') return { status: 'offline' };
    if (r?.status !== 'ok') return { status: 'not_found' };
    const snap = fromWire(r.snapshot);
    // 服务器上的内容对不上格式，当作链接坏了，不显示
    if (!snap) return { status: 'not_found' };
    return { status: 'ok', snap, updatedAt: localDate(r.updated_at) ?? snap.at };
  } catch {
    return { status: 'offline' };
  }
}

export async function revokeShare(owner: string, token: string): Promise<'ok' | 'forbidden' | 'not_found' | 'offline'> {
  try {
    const r = await rpc('share_revoke', { p_owner: owner, p_token: token });
    return r === 'ok' || r === 'forbidden' || r === 'not_found' ? r : 'offline';
  } catch {
    return 'offline';
  }
}

/**
 * 日历中转：把日历文件放到服务器上几分钟，换回一个真的网址。iPhone 从这样的网址打开，才会弹出“全部添加”。
 * 连不上、今天放得太多、格式不对，都返回 null，由界面换另一种办法。
 */
export async function calendarLink(ics: string): Promise<string | null> {
  if (!syncEnabled) return null;
  try {
    const r = await rpc('calendar_put', { p_body: ics }, 7000);
    return typeof r === 'string' && /^[0-9a-f]{32}$/.test(r) ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/calendar/${r}.ics` : null;
  } catch {
    return null;
  }
}
