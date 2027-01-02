// 照着办：一步一步做完这一步。邮件、表、材料都备好了；办完了，在最下面点一下。
import { useState, type ReactNode } from 'react';
import { AskSheet, needsMore } from '../components/AskCard';
import { FormRows, CopyBtn, Filled, LetterCard, Ticks } from '../components/DoParts';
import { Chevron } from '../components/Icons';
import { OptBar } from '../components/OptBar';
import { Header, Source } from '../components/Parts';
import { Phrases, words } from '../components/Phrases';
import { useSheet } from '../components/Sheet';
import type { DoCtx, FillKey, Item } from '../content/doit';
import { EVENTS, planRows, titleOf, type Answers } from '../lib/events';
import { stationById } from '../content/stations';
import { todayLocal } from '../lib/dates';
import { DO_ON, blanksIn, cptUsed, ctxOf, doOf, plainOf, sourcesOf, type DoId } from '../lib/doit';
import { useDraft } from '../lib/draft';
import { markRow } from '../lib/plan';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

export function DoScreen({ id, k, a }: { id: DoId; k: string; a?: Answers }) {
  const p = useProfile(), nav = useNav(), sheet = useSheet(), d = useDraft(), today = todayLocal(), [openAt] = useState(today);
  const c = ctxOf(p, openAt, id, k, a, d), page = doOf(id, k, c), row = a || id === 'x' ? undefined : planRows(p, today).find((r) => r.id === id && r.key === k);
  if (!page) return <div className="screen"><Header title="照着办" sub="" /><div className="scroll"><p>这一步不用另外准备什么。</p></div></div>;
  const ask = (run: FillKey[], fresh?: boolean): void => nav.push({ name: 'blank', id, key: k, run, a, fresh }), base = `${id}.${k}`;
  const done = (): void => {
    if (!row) return;
    if (row.kind === 'fill') { nav.push({ name: 'event', id: row.id, fill: true }); return; }
    if (needsMore(row)) { sheet.open(<AskSheet row={row} place="bottom" />, undefined, { short: true }); return; }
    markRow(row, today, undefined, 'bottom');
    nav.back();
  };
  // 要照着表填的，先打开网页，再看下面怎么填
  const links = (x: Item): ReactNode => x.links?.map((l) => <a key={l.url} className="mini-btn pressable" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>);
  const inPlan = id !== 'x' && (!!a || !!p.events?.[id]);
  return (
    <div className="screen">
      <Header title={page.name} sub={inPlan ? titleOf(id, p) : '现成的，随时能用'} />
      <div className="scroll do-page">
        <div className="tx-head"><h1>{page.h}</h1>{page.sub && <span><Phrases text={page.sub} /></span>}</div>
        <ol className="tx-steps">
          {page.items.map((x) => (
            <li key={x.key} className={x.hot ? 'is-hot' : undefined}>
              <b>{words(x.t)}</b>
              {x.d && <span><Phrases text={x.d} /></span>}
              {x.widget === 'opt' && <div className="do-wide"><OptBar c={c} /></div>}
              {x.widget === 'cpt' && <CptCount c={c} ask={ask} />}
              {x.ticks && <Ticks xs={x.ticks} base={`${base}.${x.key}`} />}
              {x.rows && links(x)}
              {x.rows && <FormRows xs={x.rows} c={c} ask={ask} />}
              {x.letter && <LetterCard x={x.letter} c={c} ask={ask} />}
              {x.copy && <div className="do-copy"><span lang="en"><Filled text={x.copy} c={c} ask={ask} /></span>{blanksIn(c, x.copy).length ? <button className="mini-btn pressable" onClick={() => ask(blanksIn(c, x.copy))}>写一下</button> : <CopyBtn cls="mini-btn" text={plainOf(x.copy, c)} label="复制" />}</div>}
              {!x.rows && links(x)}
              {x.to && <button className="mini-btn outline-mini pressable do-to" onClick={() => nav.push(x.to!.route)}>{x.to.label}<Chevron /></button>}
            </li>
          ))}
        </ol>
        {page.tip && <div className="soft-card"><span><Phrases text={page.tip} /></span></div>}
        {id !== 'x' && id !== 'apply' && <div className="card list"><button className="nav-row pressable" onClick={() => nav.push({ name: 'detail', id: EVENTS[id].station })}><span><b>整件事怎么办</b><small>材料、费用、常见的坑，在“{stationById(EVENTS[id].station).name}”里</small></span><Chevron /></button></div>}
        <p className="footnote"><Phrases text={`填的内容只在这台手机上，不上传。${page.from.length ? '按官方页面整理的，不是法律意见，拿不准先问学校。' : ''}`} /></p>
        {page.from.length > 0 && <div className="sources">{sourcesOf(page, p).map((s) => <Source key={s.url} name={s.name} url={s.url} on={DO_ON} />)}</div>}
      </div>
      {row?.ask && (
        <div className="footer do-foot">
          <b>{row.done !== undefined ? '这一步办过了' : <Phrases text={row.ask} />}</b>
          {row.done !== undefined ? <button className="outline pressable" onClick={nav.back}>回去</button> : <button className="primary pressable" onClick={done}>{row.yes ?? '办好了'}</button>}
        </div>
      )}
    </div>
  );
}

/** 这次实习算几个月全职 CPT：起止日期和小时数填过就直接算 */
function CptCount({ c, ask }: { c: DoCtx; ask: (run: FillKey[]) => void }) {
  const r = cptUsed(c.v('from'), c.v('to'), c.v('hours')), need = (['from', 'to', 'hours'] as FillKey[]).filter((k) => !c.v(k));
  if (!r) return <button className="mini-btn outline-mini pressable" onClick={() => ask(need.length ? need : ['from', 'to', 'hours'])}>填日子，算一下</button>;
  return (
    <div className="do-sum">
      <b>{r.full ? [r.months && `${r.months} 个月`, r.days && `${r.days} 天`].filter(Boolean).join('零 ') : '不算'}</b>
      <span><Phrases text={r.full ? `这次是全职，用掉这么多。${r.months >= 12 ? '已经满 12 个月，先问学校。' : '以前做过的全职 CPT，也要加进来。'}` : '这次是兼职，不影响毕业后的 OPT。'} /></span>
      <button className="text-btn left pressable" onClick={() => ask(['from', 'to', 'hours'])}>改日子或小时数</button>
    </div>
  );
}
