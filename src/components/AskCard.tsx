// 到日子来问的那一句。首页、我的计划、每件事自己的页里用的都是它；在计划里打勾、又需要知道是哪天的，也用它（放在面板里）。
import { useState } from 'react';
import { addDays, addMonths, fmtShortCN, todayLocal } from '../lib/dates';
import { recentDays, type Answers, type DateField, type Row } from '../lib/events';
import { perkOf } from '../lib/doit';
import type { Place } from '../lib/move';
import { askAgain, markMissed, markRow } from '../lib/plan';
import { onOpt } from '../lib/tools';
import { parseKey, whereOf } from '../lib/grad';
import { getProfile } from '../lib/store';
import { useNav } from '../nav';
import { OtherDay, TwoDays } from './DatePick';
import { Chevron } from './Icons';
import { Grow } from './Motion';
import { Phrases } from './Phrases';
import { useSheet } from './Sheet';

type Stage = 'ask' | 'day' | 'card' | 'job' | 'start' | 'result';
/** 点了“是”以后，还要不要多问一句 */
const second = (r: Row): Stage | null => (r.kind === 'card' || r.kind === 'job' || r.kind === 'result' ? r.kind : r.when ? 'day' : null);

interface BodyProps { row: Row; place: Place; from?: Stage; onDone?: () => void; /** 办完只说这一件，不说接下来 */ brief?: boolean; /** 不走计划，由外面来记（首页的小路线） */ onMark?: (on: string, extra?: Answers) => void; /** 下面多一行“怎么办？” */ how?: boolean }
export function AskBody({ row, place, from = 'ask', onDone, brief, onMark, how }: BodyProps) {
  const [stage, setStage] = useState<Stage>(from);
  return <Grow><div className={'ask-stage' + (stage === from ? '' : ' is-next')} key={stage}><AskStage row={row} place={place} stage={stage} setStage={setStage} onDone={onDone} brief={brief} onMark={onMark} how={how} /></div></Grow>;
}

function AskStage({ row, place, stage, setStage, onDone, brief, onMark, how: link }: Omit<BodyProps, 'from'> & { stage: Stage; setStage: (s: Stage) => void }) {
  const nav = useNav(), today = todayLocal();
  const [card, setCard] = useState<Answers>({});
  const done = (on: string, extra?: Answers) => { onDone?.(); if (onMark) onMark(on, extra); else markRow(row, on, extra, place, brief); };
  const yes = () => {
    if (row.kind === 'fill') { onDone?.(); nav.push({ name: 'event', id: row.id, fill: true }); return; }
    if (asksMore(row)) { onDone?.(); nav.push({ name: 'event', id: 'study' }); return; }
    const next = second(row);
    if (next) setStage(next); else done(today);
  };
  const no = () => { if (row.kind === 'start') setStage('start'); else { onDone?.(); if (row.kind === 'late') markMissed(row, place); else askAgain(row, place); } };

  const how = stage === 'ask' && link ? perkOf(row.id, row.key, getProfile(), undefined, today) : undefined;
  if (stage === 'ask') return (
    <>
      <b className="ask-q"><Phrases text={row.ask ?? ''} /></b>
      <div className="two-btn"><button className="primary pressable" onClick={yes}>{row.yes ?? '办好了'}</button><button className="outline pressable" onClick={no}>{row.no ?? '还没'}</button></div>
      {how && <button className="text-btn pressable ask-how" onClick={() => { onDone?.(); nav.push({ name: 'do', id: row.id, key: row.key }); }}>怎么办？{how}<Chevron /></button>}
    </>
  );
  if (stage === 'day') return (
    <>
      <b className="ask-q">{row.when}</b>
      <div className="two-btn">{recentDays(today).map((o) => <button key={o.value} className="outline pressable" onClick={() => done(o.value)}>{o.label}</button>)}</div>
      <OtherDay label="别的日子" field={{ key: 'on', label: '哪一天', max: today }} onPick={(v) => done(v)} />
    </>
  );
  if (stage === 'result') return (
    <>
      <b className="ask-q">是什么结果？</b>
      <div className="two-btn"><button className="primary pressable" onClick={() => done(today, { res: 'admit' })}>录取了</button><button className="outline pressable" onClick={() => done(today, { res: 'reject' })}>没录取</button></div>
      <div className="two-btn"><button className="outline pressable" onClick={() => done(today, { res: 'interview' })}>要面试</button><button className="outline pressable" onClick={() => done(today, { res: 'wait' })}>在候补</button></div>
    </>
  );
  if (stage === 'card') {
    const start: DateField = { key: 'eadStart', label: '开始日期 Valid From' }, end: DateField = { key: 'eadEnd', label: '到期日期 Card Expires', min: card.eadStart };
    const stem = row.id === 'stem';
    return (
      <>
        <b className="ask-q">{stem ? '新卡哪天到期？' : '卡上的两个日子是？'}</b>
        <TwoDays fields={stem ? [end] : [start, end]} value={card} button="记好"
          // OPT 一般是一年：填了开始日期，到期日先替你填上，和卡上不一样就改
          onChange={(k, v) => setCard((c) => ({ ...c, [k]: v, ...(k === 'eadStart' && v && !c.eadEnd ? { eadEnd: addDays(addMonths(v, 12), -1) } : {}) }))}
          onDone={() => done(today, card)} />
      </>
    );
  }
  const mon = addDays(today, ((8 - new Date(today + 'T00:00:00Z').getUTCDay()) % 7) || 7);
  return (
    <>
      <b className="ask-q">{stage === 'job' ? '太好了。哪天开始上班？' : '改到哪天开始？'}</b>
      {stage === 'job'
        ? <div className="two-btn"><button className="outline pressable" onClick={() => done(today, { start: today })}>今天</button><button className="outline pressable" onClick={() => done(today, { start: mon })}>下周一</button></div>
        : <button className="ev-opt pressable" onClick={() => done(today, { start: mon })}>下周一，{fmtShortCN(mon)}</button>}
      <OtherDay label="别的日子" field={{ key: 'start', label: '第一天', min: stage === 'start' ? today : undefined }} onPick={(v) => done(today, { start: v })} />
    </>
  );
}

export function AskCard({ row, more = 0, place, how = true }: { row: Row; more?: number; place: Place; /** 这一页下面已经有“照着办”的，就不用再放一个 */ how?: boolean }) {
  return (
    <div className="card pad ask-now">
      <span className="kicker">来问你一句{more > 0 ? ` · 还有 ${more} 句` : ''}</span>
      <AskBody key={row.id + row.key} row={row} place={place} how={how} />
    </div>
  );
}

/** 在计划里打勾，又需要知道是哪天的：弹一个短面板来问 */
export function AskSheet({ row, place, brief }: { row: Row; place: Place; brief?: boolean }) {
  const sheet = useSheet();
  return <div className="ask-sheet"><span className="cap">{row.title}</span><AskBody row={row} place={place} brief={brief} from={second(row) ?? 'ask'} onDone={() => sheet.close()} /></div>;
}
export const needsMore = (r: Row): boolean => second(r) !== null || r.kind === 'fill';
/** 决定去这所学校：看不出是留在本校还是换学校的、工卡日子还没填的，去“我想接着读书”里答一两句 */
export function asksMore(r: Row): boolean {
  if (r.kind !== 'go') return false;
  const p = getProfile(), x = p.grad?.find((y) => y.id === parseKey(r.key)?.n);
  return !x || !whereOf(p, x) || (onOpt(p) && !p.docs?.eadEnd);
}
