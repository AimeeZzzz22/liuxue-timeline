// 首页"我的情况"：三个小方块，显示的都是用户自己在工具里填过的东西（不登录时只存在这台手机上）。
// 走到哪一站，就显示那一站最有用的三样；没填的显示"还没填"，点进去就是对应的工具。
import { daysBetween, fmtShortCN } from './dates';
import type { Profile } from './store';
import { docAlerts, docInfos, unemployment, unemploymentLimit, type DocInfo, type DocKey } from './tools';

export type TileTone = 'ok' | 'hot' | 'bad' | 'empty';
export interface MyTile {
  key: string;
  label: string;
  value: string;
  unit: string;
  note: string;
  tone: TileTone;
  /** 点一下去哪个工具 */
  to: 'docs' | 'apply' | 'unemployed';
}

/** 还剩多少：90 天以内按天，之后按月，两年以上按年 */
export function spanParts(days: number): { value: string; unit: string } {
  if (days >= 730) return { value: String(Math.floor(days / 365)), unit: '年' };
  if (days >= 90) return { value: String(Math.floor(days / 30)), unit: '个月' };
  return { value: String(days), unit: '天' };
}

const DOC_PROMPT: Record<DocKey, string> = {
  passport: '填到期日，快到期会提醒', visa: '填签证页上的到期日', travelSig: '填上次签字的日期', ead: '填卡上的结束日期', i20: ''
};
const DOC_LABEL: Partial<Record<DocKey, string>> = { visa: '签证', travelSig: '旅行签字', ead: 'EAD 卡' };

function docTile(d: DocInfo, alert: boolean): MyTile {
  const label = DOC_LABEL[d.key] ?? d.name;
  if (d.state === 'empty' || d.daysLeft === undefined || !d.until) return { key: d.key, label, value: '还没填', unit: '', note: DOC_PROMPT[d.key], tone: 'empty', to: 'docs' };
  if (d.state === 'expired') return { key: d.key, label, value: '已过期', unit: '', note: d.key === 'visa' ? '人在美国不受影响，出境后要重办' : `${fmtShortCN(d.until)}到期的`, tone: alert ? 'bad' : 'ok', to: 'docs' };
  const s = spanParts(d.daysLeft);
  return { key: d.key, label, ...s, note: `${fmtShortCN(d.until)}到期`, tone: alert ? 'hot' : 'ok', to: 'docs' };
}

function waitTile(p: Profile, today: string): MyTile {
  const st = p.app?.steps ?? {};
  if (st.card) return { key: 'wait', label: 'I-765', value: '卡到了', unit: '', note: '把卡上的日期填进证件有效期', tone: 'ok', to: 'apply' };
  if (st.approved) return { key: 'wait', label: 'I-765', value: '已批准', unit: '', note: '等 EAD 卡寄到', tone: 'ok', to: 'apply' };
  if (st.filed) return { key: 'wait', label: '递交 I-765 后', value: String(Math.max(0, daysBetween(st.filed, today))), unit: '天', note: '最近常常要等几个月', tone: 'ok', to: 'apply' };
  return { key: 'wait', label: '递交 I-765', value: '还没填', unit: '', note: '填递交日期，这里显示等了几天', tone: 'empty', to: 'apply' };
}

function unTile(p: Profile, today: string): MyTile {
  const d = p.docs ?? {};
  if (!d.eadStart) return { key: 'un', label: '失业天数', value: '还没填', unit: '', note: '填 OPT 开始日期和工作的起止日期', tone: 'empty', to: 'unemployed' };
  const u = unemployment(d.eadStart, d.eadEnd, p.jobs ?? [], today, unemploymentLimit(p));
  const running = u.phase === 'running' && !u.employedToday;
  return {
    key: 'un', label: '失业天数', value: String(u.used), unit: `/ ${u.limit} 天`,
    note: u.left < 0 ? '已经超过上限' : u.employedToday ? '现在有工作，不再累计' : `还剩 ${u.left} 天`,
    tone: u.left < 0 ? 'bad' : running && u.left <= 30 ? 'hot' : 'ok', to: 'unemployed'
  };
}

export function myTiles(p: Profile, today: string): MyTile[] {
  const infos = docInfos(p, today);
  const alerts = new Set(docAlerts(p, today).map((x) => x.key));
  const doc = (k: DocKey) => { const d = infos.find((x) => x.key === k); return d ? docTile(d, alerts.has(k)) : null; };
  const pending = !!p.app?.steps.filed && !p.app.steps.card;
  let tiles: (MyTile | null)[];
  if (p.current >= 6 && p.current <= 8) tiles = [unTile(p, today), pending ? waitTile(p, today) : doc('ead'), doc('passport')];
  else if (p.current === 5) tiles = [waitTile(p, today), doc('passport'), doc('travelSig')];
  else tiles = [doc('passport'), doc('travelSig'), doc('visa')];
  return tiles.filter((x): x is MyTile => !!x);
}
