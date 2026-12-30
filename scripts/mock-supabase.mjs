// 本地开发用的假服务器：行为和 supabase/migrations/0001_shares.sql 里的三个函数一致，数据只在内存里。
// 用法：node scripts/mock-supabase.mjs，然后在 .env.local 里写
//   VITE_SUPABASE_URL=http://localhost:54321
//   VITE_SUPABASE_KEY=dev
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const rows = new Map();
const hash = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
const okLen = (s, lo) => typeof s === 'string' && s.length >= lo && s.length <= 128;

const fns = {
  share_put({ p_owner, p_token, p_snapshot }) {
    if (!okLen(p_owner, 32) || !okLen(p_token, 24) || typeof p_snapshot !== 'object' || p_snapshot === null || Array.isArray(p_snapshot) || JSON.stringify({ ...p_snapshot, i: undefined }).length > 4000 || (p_snapshot.i !== undefined && (typeof p_snapshot.i !== 'string' || p_snapshot.i.length > 160000 || !/^[A-Za-z0-9+/]+=*$/.test(p_snapshot.i)))) return 'bad_request';
    const th = hash(p_token), oh = hash(p_owner), cur = rows.get(th);
    if (!cur) { rows.set(th, { owner: oh, snapshot: p_snapshot, revoked: false, updated_at: new Date().toISOString() }); return 'ok'; }
    if (cur.owner !== oh) return 'forbidden';
    if (cur.revoked) return 'revoked';
    cur.snapshot = p_snapshot; cur.updated_at = new Date().toISOString();
    return 'ok';
  },
  share_get({ p_token }) {
    const cur = okLen(p_token, 24) ? rows.get(hash(p_token)) : null;
    if (!cur) return { status: 'not_found' };
    if (cur.revoked) return { status: 'revoked' };
    return { status: 'ok', snapshot: cur.snapshot, updated_at: cur.updated_at };
  },
  share_revoke({ p_owner, p_token }) {
    const cur = rows.get(hash(p_token ?? ''));
    if (!cur) return 'not_found';
    if (cur.owner !== hash(p_owner ?? '')) return 'forbidden';
    cur.revoked = true; cur.snapshot = null;
    return 'ok';
  },
  report_put({ p_place, p_body, p_link }) {
    const body = (p_body ?? '').trim();
    if (!p_place || p_place.length > 80 || body.length < 5 || body.length > 600 || (p_link ?? '').length > 300) return 'bad_request';
    reports.push({ place: p_place, body, link: p_link ?? '' });
    console.log('report', JSON.stringify(reports[reports.length - 1]));
    return 'ok';
  }
};
const reports = [];

const port = Number(process.env.PORT ?? 54321);
createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, apikey, authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
  const fn = fns[(req.url ?? '').replace('/rest/v1/rpc/', '')];
  if (req.method !== 'POST' || !fn) { res.writeHead(404).end(); return; }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    try { res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(fn(JSON.parse(body || '{}')))); }
    catch { res.writeHead(400).end(); }
  });
}).listen(port, () => console.log('mock supabase on ' + port));
