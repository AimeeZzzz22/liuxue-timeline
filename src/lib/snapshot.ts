// 不用服务器的分享：把孩子选择分享的内容装进链接里，爸妈点开链接就能看到父母版。
//
// 要知道的限制（界面上也写明了）：
// - 链接里的内容是发送那一刻的，之后有变化要再发一次。截止日的"还剩几天"是打开时现算的，所以一直是准的。
// - 拿到链接的人都能看到里面的内容，也没法收回。所以只包含孩子在分享设置里打开的项目，而且提醒只发给爸妈。
// - 内容放在网址的 # 后面，浏览器不会把这一段发给服务器。
// 等有了服务器，这里换成真正的账号和同步；父母版的页面不用改。
//
// 从链接里读出来的东西是不可信的输入：decode 时逐项检查，不合格就整个丢掉。
import { MILESTONES } from '../content/milestones';
import { SCHOOLS } from '../content/schools';
import { STATIONS } from '../content/stations';
import { stateOf, todoKey, visibleStations } from './progress';
import { BASE64, PHOTO_MAX_CHARS } from './photo';
import { freshSafe } from './safe';
import { smallCount } from './small';
import { DEMO, isShared, type Profile } from './store';

export interface Snapshot {
  school: string;
  stem: boolean;
  current: number;
  /** 发送的日期 */
  at: string;
  /** 项目结束日期：只有分享了"截止日期和进度"才带 */
  end?: string;
  /** 当前这一站走完了几小步、一共几小步：同上。只有两个数，不说是哪一步 */
  prog?: [number, number];
  /** 以前的进度：三条待办里勾了哪几条。旧链接里还有，新的不再发 */
  done?: number[];
  /** 孩子点过"告诉爸妈"的章 */
  stamps: { station: number; key: string; date: string }[];
  /** 最近一次报平安的时间（秒）：只有分享了"报平安"、而且还没过期才带 */
  safe?: number;
  /** 这一次报平安带的照片和一句话：只跟着 safe 一起出现 */
  safePhoto?: string;
  safeNote?: string;
  /** 这条链接要直接打开哪张好消息卡片 */
  focus?: { station: number; key: string };
  /** 孩子选的是“毕业后继续读书”的路线：爸妈那边的路线要和孩子的一样 */
  study?: boolean;
  /** 孩子跳过的站：爸妈那边直接不出现 */
  skip?: number[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (x: unknown): x is string => typeof x === 'string' && DATE.test(x) && !Number.isNaN(Date.parse(x));
const isStation = (x: unknown): x is number => Number.isInteger(x) && STATIONS.some((s) => s.id === x);
const hasMilestone = (station: number, key: unknown): key is string => typeof key === 'string' && (MILESTONES[station] ?? []).some((m) => m.key === key);

export function buildSnapshot(p: Profile, today: string, focus?: { station: number; key: string }, now: number = Date.now()): Snapshot {
  const snap: Snapshot = {
    school: p.school, stem: p.stem, current: p.current, at: today,
    stamps: p.stamps.filter((x) => x.told || (focus && x.station === focus.station && x.key === focus.key)).map(({ station, key, date }) => ({ station, key, date }))
  };
  if (p.path?.after === 'study') snap.study = true;
  const skip = visibleStations(p).filter((s) => stateOf(p, s.id) === 'skip').map((s) => s.id);
  if (skip.length) snap.skip = skip;
  if (isShared(p, 'deadlines')) {
    snap.end = p.programEnd;
    snap.prog = smallCount(p, today);
  }
  if (isShared(p, 'safety')) {
    const at = freshSafe(p.safe, now);
    if (at) {
      snap.safe = Math.floor(at / 1000);
      if (p.safePhoto) snap.safePhoto = p.safePhoto;
      if (p.safeNote) snap.safeNote = p.safeNote;
    }
  }
  if (focus) snap.focus = focus;
  return snap;
}

export const b64 = {
  to(text: string): string {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  from(text: string): string {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
};

/** 传输用的样子：键名缩短。链接里和服务器上存的都是这个 */
export function toWire(s: Snapshot): Record<string, unknown> {
  const o: Record<string, unknown> = { v: 1, s: s.school, t: s.stem ? 1 : 0, c: s.current, a: s.at, m: s.stamps.map((x) => [x.station, x.key, x.date]) };
  if (s.end) o.e = s.end;
  if (s.prog) o.q = s.prog;
  if (s.done) o.d = s.done;
  if (s.safe) {
    o.p = s.safe;
    if (s.safePhoto) o.i = s.safePhoto;
    if (s.safeNote) o.n = s.safeNote;
  }
  if (s.focus) o.f = [s.focus.station, s.focus.key];
  if (s.study) o.w = 1;
  if (s.skip?.length) o.k = s.skip;
  return o;
}

/** 检查读进来的内容（来自链接或服务器，都当作不可信），不合格返回 null */
export function fromWire(input: unknown): Snapshot | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null;
  const o = input as Record<string, unknown>;
  if (o.v !== 1 || !isStation(o.c) || !isDate(o.a)) return null;
  const snap: Snapshot = {
    school: typeof o.s === 'string' && o.s in SCHOOLS ? o.s : 'other',
    stem: o.t === 1, current: o.c, at: o.a, stamps: []
  };
  if (o.w !== undefined) { if (o.w !== 1) return null; snap.study = true; }
  if (o.k !== undefined) {
    if (!Array.isArray(o.k) || o.k.length > STATIONS.length || !o.k.every(isStation)) return null;
    snap.skip = o.k as number[];
  }
  if (o.e !== undefined) { if (!isDate(o.e)) return null; snap.end = o.e; }
  if (o.d !== undefined) {
    if (!Array.isArray(o.d) || o.d.length > 10 || !o.d.every((i) => Number.isInteger(i) && i >= 0 && i < 10)) return null;
    snap.done = o.d as number[];
  }
  if (o.q !== undefined) {
    const q = o.q;
    if (!Array.isArray(q) || q.length !== 2 || !q.every((n) => Number.isInteger(n) && n >= 0 && n <= 20) || q[0] > q[1] || q[1] < 1) return null;
    snap.prog = [q[0], q[1]];
  }
  if (o.p !== undefined) {
    // 2020 年之后、不晚于明天的整数秒
    if (!Number.isInteger(o.p) || (o.p as number) < 1577836800 || (o.p as number) > Date.now() / 1000 + 86400) return null;
    snap.safe = o.p as number;
    // 照片和那句话只在有报平安时间的时候才认；格式不对就整条不要
    if (o.i !== undefined) {
      if (typeof o.i !== 'string' || o.i.length > PHOTO_MAX_CHARS + 10000 || !BASE64.test(o.i)) return null;
      snap.safePhoto = o.i;
    }
    if (o.n !== undefined) {
      if (typeof o.n !== 'string' || o.n.length > 40) return null;
      snap.safeNote = o.n;
    }
  }
  if (!Array.isArray(o.m) || o.m.length > 40) return null;
  for (const row of o.m) {
    if (!Array.isArray(row) || !isStation(row[0]) || !hasMilestone(row[0], row[1]) || !isDate(row[2])) return null;
    snap.stamps.push({ station: row[0], key: row[1], date: row[2] });
  }
  if (o.f !== undefined) {
    if (!Array.isArray(o.f) || !isStation(o.f[0]) || !hasMilestone(o.f[0], o.f[1])) return null;
    const f = { station: o.f[0], key: o.f[1] as string };
    if (!snap.stamps.some((x) => x.station === f.station && x.key === f.key)) return null;
    snap.focus = f;
  }
  return snap;
}

/** 离线链接：内容装在网址里，放不下照片，所以照片只走同步链接 */
export function encodeSnapshot(s: Snapshot): string {
  const w = toWire(s);
  delete w.i;
  return b64.to(JSON.stringify(w));
}

export function decodeSnapshot(text: string): Snapshot | null {
  try {
    if (text.length > 4000) return null;
    return fromWire(JSON.parse(b64.from(text)));
  } catch {
    return null;
  }
}

/** 父母版的页面读的是"一份资料"。这里把链接里的内容还原成同样的形状，没分享的项目就是关着的 */
export function snapshotToProfile(s: Snapshot): Profile {
  const checked: Record<string, boolean> = {};
  (s.done ?? []).forEach((i) => { checked[todoKey(s.current, i)] = true; });
  return {
    ...DEMO,
    school: s.school, stem: s.stem, current: s.current,
    took: s.skip?.length ? Object.fromEntries(s.skip.map((i) => [i, false])) : undefined,
    programEnd: s.end ?? '2000-01-01', i20Issued: undefined, doneWhen: {}, checked,
    small: undefined, prog: s.prog,
    share: { all: false, items: { deadlines: !!s.end, safety: !!s.safe } },
    safe: s.safe ? s.safe * 1000 : undefined, safePhoto: s.safePhoto, safeNote: s.safeNote,
    stamps: s.stamps.map((x) => ({ ...x, told: true })), demo: false, sound: true,
    // 爸妈这边只需要知道路线的形状；读的是本科还是研究生不发过去
    path: s.study ? { level: 'ug', after: 'study' } : undefined
  };
}

export type LinkKind = 'p' | 'c';

/** 离线链接：内容直接装在链接里（没有服务器时的办法，也是连不上服务器时的备用） */
export function shareUrl(s: Snapshot, kind: LinkKind, base: string = location.origin + location.pathname): string {
  return `${base}#/${kind}/${encodeSnapshot(s)}`;
}

/** 同步链接：链接里只有一串随机字符，内容在服务器上，所以能自动更新，也能让它失效 */
export function syncUrl(token: string, focus?: { station: number; key: string }, base: string = location.origin + location.pathname): string {
  return `${base}#/s/${token}${focus ? `/c/${focus.station}.${focus.key}` : ''}`;
}

export type Link =
  | { type: 'offline'; kind: LinkKind; snap: Snapshot }
  | { type: 'sync'; token: string; focus?: { station: number; key: string } };

export function readLink(hash: string): Link | null {
  const s = /^#\/s\/([A-Za-z0-9_-]{24,128})(?:\/c\/(\d)\.([a-z0-9-]{1,24}))?$/.exec(hash);
  if (s) {
    if (s[2] === undefined) return { type: 'sync', token: s[1] };
    const station = Number(s[2]);
    return isStation(station) && hasMilestone(station, s[3]) ? { type: 'sync', token: s[1], focus: { station, key: s[3] } } : null;
  }
  const m = /^#\/([pc])\/([A-Za-z0-9_-]+)$/.exec(hash);
  if (!m) return null;
  const snap = decodeSnapshot(m[2]);
  if (!snap) return null;
  if (m[1] === 'c' && !snap.focus) return null;
  return { type: 'offline', kind: m[1] as LinkKind, snap };
}

/** 一串猜不到的随机字符 */
export function randomId(bytes: number): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  let bin = '';
  a.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** 把链接交给手机的分享菜单（可以直接选微信）；没有分享菜单的地方改成复制 */
export async function shareLink(data: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(`${data.text}\n${data.url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
