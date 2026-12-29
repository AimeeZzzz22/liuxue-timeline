// 孩子这边的分享：建立、自动同步、让链接失效。
import { buildSnapshot, randomId, toWire } from './snapshot';
import { update, type Profile } from './store';
import { putShare, revokeShare, type PutResult } from './sync';

/** 和上次推上去的比，只比内容，不比日期 */
function fingerprint(p: Profile, today: string): string {
  const w = toWire(buildSnapshot(p, today));
  delete w.a;
  return JSON.stringify(w);
}

async function push(p: Profile, owner: string, token: string, today: string): Promise<PutResult> {
  const r = await putShare(owner, token, buildSnapshot(p, today));
  if (r === 'ok') update({ sync: { owner, token, pushed: fingerprint(p, today), pushedAt: today, failed: false } });
  else if (r === 'revoked' || r === 'forbidden') update({ sync: { owner } }); // 服务器说这条已经失效了：这边也放下，下次发会新建
  else update({ sync: { ...(p.sync ?? { owner }), owner, token, failed: true } });
  return r;
}

/** 发链接之前调用：没有分享就新建一条，并把现在的内容推上去。返回可以放进链接的 token */
export async function ensureShare(p: Profile, today: string): Promise<{ ok: true; token: string } | { ok: false; reason: PutResult }> {
  const owner = p.sync?.owner ?? randomId(32);
  const token = p.sync?.token ?? randomId(24);
  const r = await push(p, owner, token, today);
  if (r === 'ok') return { ok: true, token };
  if (r === 'revoked' || r === 'forbidden') {
    // 旧的那条用不了了，换一条新的再试一次
    const fresh = randomId(24);
    const again = await push(p, owner, fresh, today);
    return again === 'ok' ? { ok: true, token: fresh } : { ok: false, reason: again };
  }
  return { ok: false, reason: r };
}

/** 自动同步：有分享、而且内容变了，才推 */
export async function pushIfChanged(p: Profile, today: string): Promise<void> {
  const s = p.sync;
  if (!s?.token) return;
  if (!s.failed && s.pushed === fingerprint(p, today)) return;
  await push(p, s.owner, s.token, today);
}

/** 让链接失效。服务器上的内容当场清空 */
export async function stopShare(p: Profile): Promise<'ok' | 'offline'> {
  const s = p.sync;
  if (!s?.token) return 'ok';
  const r = await revokeShare(s.owner, s.token);
  if (r === 'offline') return 'offline';
  update({ sync: { owner: s.owner } });
  return 'ok';
}
