// 一件事：没放进计划的，一句一句问，答完给结果；放进计划的，看现在办到哪、下一步是什么。
import { useState } from 'react';
import { AskCard } from '../components/AskCard';
import { OtherDay, TwoDays } from '../components/DatePick';
import { Chevron } from '../components/Icons';
import { Header, Source } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { Result } from '../components/Result';
import { RowList, StepList } from '../components/StepRows';
import { GUIDES, GUIDES_VERIFIED_ON } from '../content/guides';
import { TAX_ON, TAX_SOURCES } from '../content/tax';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { todayLocal } from '../lib/dates';
import { ctxOf, doOf, perkOf } from '../lib/doit';
import { EVENTS, activeEvents, addEvent, dueRows, factsOf, planRows, refill, titleOf, type Answers, type EventId, type Outcome, type Pack, type Question } from '../lib/events';
import { markRow, putInPlan, takeOut } from '../lib/plan';
import { SFX, haptic } from '../lib/sound';
import { getProfile, setDocs, setTrip, update, useProfile } from '../lib/store';
import { left } from '../lib/tax';
import { useBelow, useNav } from '../nav';
import { useTaxCtx } from './Form8843';

export function EventScreen({ id: first, fill }: { id: EventId; fill?: boolean }) {
  const p = useProfile(), nav = useNav(), today = todayLocal();
  const [id, setId] = useState(first);
  const live = activeEvents(p, today).find((x) => x.id === id && !x.over);
  // null：在看已经放进计划的那一份；否则是正在答的
  const [a, setA] = useState<Answers | null>(() => (live ? (fill ? refill(live.saved.a) : null) : {}));
  const [trail, setTrail] = useState<string[]>([]);
  const def = EVENTS[id];

  if (a === null && live) return <Running id={id} out={live.out} onEdit={() => { setA({}); setTrail([]); }} />;

  const ans = a ?? {};
  const qs = def.questions({ p, today }, ans), i = qs.findIndex((x) => ans[x.key] === undefined), q = i < 0 ? undefined : qs[i];
  const answer = (x: Question, v: string, more: Answers = {}) => { setA({ ...ans, ...more, [x.key]: v }); setTrail([...trail, x.key]); SFX.tick(); haptic(); };
  // 返回先退一题，退到头了才离开这一页
  const back = () => {
    const last = trail[trail.length - 1];
    if (!last) { nav.back(); return; }
    const rest = { ...ans };
    delete rest[last];
    setA(rest);
    setTrail(trail.slice(0, -1));
  };
  const jump = (to: EventId) => { setId(to); setA(activeEvents(p, today).some((x) => x.id === to && !x.over) ? null : {}); setTrail([]); };

  if (q) return (
    <div className="screen">
      <Header title={titleOf(id, p)} sub={i > 0 ? `第 ${i + 1} 句` : def.most > 1 ? `最多答 ${def.most} 句` : '答一句就好'} onBack={back} />
      <Ask key={q.key} q={q} ans={ans} onAnswer={(v, more) => answer(q, v, more)} onDates={(more) => { if (q.toDocs) setDocs({ eadStart: more.eadStart, eadEnd: more.eadEnd }); answer(q, 'dates', q.toDocs ? {} : more); }} onFact={(v) => { if (q.fact) setDocs({ [q.fact.field]: v }); answer(q, 'date'); }} />
    </div>
  );

  const out = def.outcome({ p: { ...p, ...factsOf(id, { p, today }, ans) }, today }, ans);
  // 接着要去别的页的（填 8843）：回来时看到的是“在我的计划里”，不是刚才那几句问答
  const add = () => { putInPlan(id, ans); if (out.then) { setA(null); setTrail([]); nav.push(out.then.to); } else nav.back(); };
  // 只是告诉你、但要记下来的：以后不再问
  const seen = () => { if (out.noted) update(addEvent(getProfile(), id, ans, today)); nav.back(); };
  const go = () => {
    if (out.go?.answers) { setA({ ...out.go.answers }); setTrail([]); }
    else if (out.go?.event) jump(out.go.event);
    else if (out.go?.grad) nav.push({ name: 'grad' });
  };
  return (
    <div className="screen">
      <Header title={titleOf(id, p)} sub="算好了" onBack={back} />
      <div className="scroll ev-in" key="result">
        <Result out={out} />
        {id === 'tax' && ans.inc === 'yes' && out.steps.length > 0 && <FicaRow />}
        {out.steps.length > 0 && <StepList steps={out.steps} id={out.saveAs ?? id} a={ans} />}
        <Foot id={id} />
      </div>
      <div className="footer">
        {!out.info && <button className="primary pressable" onClick={add}>{live ? '改好了' : out.then?.label ?? '放进我的计划'}</button>}
        {out.go && <button className={(out.info ? 'primary' : 'text-btn') + ' pressable'} onClick={go}>{out.go.label}</button>}
        {out.info && <button className={(out.go ? 'text-btn' : 'primary') + ' pressable'} onClick={seen}>知道了</button>}
      </div>
    </div>
  );
}

/** 已经放进计划的一件事 */
function Running({ id, out, onEdit }: { id: EventId; out: Outcome; onEdit: () => void }) {
  const p = useProfile(), nav = useNav(), below = useBelow(), today = todayLocal(), def = EVENTS[id];
  const rows = planRows(p, today).filter((r) => r.id === id), due = dueRows(rows, today)[0];
  // 有日子的能打勾，没日子的（提醒、前提）照样写出来，顺序不变
  const list = out.steps.map((x) => rows.find((r) => r.key === x.key) ?? { ...x, id: undefined });
  const app = id === 'grad' || id === 'stem', work = id === 'change' || id === 'lost';
  // 最先要办、又有现成东西可以照着办的那一步
  const todo = list.find((x) => x.ask && x.done === undefined && !('hold' in x && x.hold) && perkOf(id, x.key, p, undefined, today)), name = todo && doOf(id, todo.key, ctxOf(p, today, id, todo.key))?.name;
  const plan = (): void => (below === 'myplan' ? nav.back() : nav.push({ name: 'myplan' }));
  return (
    <div className="screen">
      <Header title={titleOf(id, p)} sub="在我的计划里" />
      <div className="scroll">
        <Result out={out} />
        {due && <AskCard row={due} place="bottom" how={!todo} />}
        {id === 'tax' && <TaxCard />}
        <RowList rows={list} place="bottom" ev={id} />
        {out.pack && <PackList pack={out.pack} />}
        {id !== 'tax' && <div className="card list">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'detail', id: def.station })}><span><b>具体怎么办</b><small>一步步的做法、材料、费用，在“{stationById(def.station).name}”里</small></span><Chevron /></button>
          {app && <button className="nav-row pressable" onClick={() => nav.push({ name: 'apply', kind: id === 'stem' ? 'stem' : 'opt' })}><span><b>每一步是哪天</b><small>日子记错了，在这里改</small></span><Chevron /></button>}
          {work && <button className="nav-row pressable" onClick={() => nav.push({ name: 'unemployed' })}><span><b>失业天数怎么数的</b><small>每一段工作的起止，记错了在这里改</small></span><Chevron /></button>}
        </div>}
        <Foot id={id} />
      </div>
      <div className="footer">
        {todo ? <button className="primary pressable" onClick={() => nav.push({ name: 'do', id, key: todo.key })}>照着办：{name}</button> : <button className="primary pressable" onClick={plan}>看我的计划</button>}
        <div className="ev-foot-btns">{todo && <button className="text-btn pressable" onClick={plan}>看我的计划</button>}<button className="text-btn pressable" onClick={onEdit}>重新回答</button><button className="text-btn pressable" onClick={() => { takeOut(id); nav.back(); }}>删掉这件事</button></div>
      </div>
    </div>
  );
}

/** 一句问话：大字问题在上，选项在手指够得到的下面 */
function Ask({ q, ans, onAnswer, onDates, onFact }: { q: Question; ans: Answers; onAnswer: (v: string, more?: Answers) => void; onDates: (more: Answers) => void; onFact: (v: string) => void }) {
  const nav = useNav();
  const [two, setTwo] = useState(q.opts.length === 0), [val, setVal] = useState<Answers>({}), [fact, setFact] = useState(false);
  const pair = q.dates && q.dates.length === 2 ? q.dates.map((f, i) => (i === 1 && val[q.dates![0].key] ? { ...f, min: val[q.dates![0].key] } : f)) : null;
  const one = q.dates && q.dates.length === 1 ? q.dates[0] : null;
  return (
    <>
      <div className="scroll ev-in">
        <div className="ev-q">
          <h2>{q.q}</h2>
          {q.hint && <p><Phrases text={q.hint} /></p>}
          {q.fixEnd && <button className="text-btn left pressable" onClick={() => nav.push({ name: 'setup' })}>毕业日期不对？改一下</button>}
        </div>
      </div>
      <div className={'footer ev-opts' + (q.grid ? ' is-grid' : '')}>
        {!two && !fact && q.opts.map((o) => <button key={o.value + o.label} className="ev-opt pressable" aria-pressed={ans[q.key] === o.value} onClick={() => (o.to ? nav.push(o.to) : onAnswer(o.value, o.set))}>{o.label}</button>)}
        {!fact && one && <OtherDay label={q.datesLabel ?? '别的日子'} field={one} startOpen={!q.opts.length} onPick={(v) => onAnswer(v)} />}
        {pair && !two && <button className="ev-opt pressable" onClick={() => setTwo(true)}>{q.datesLabel ?? '别的日子'}</button>}
        {pair && two && <TwoDays fields={pair} value={val} onChange={(k, v) => setVal((x) => ({ ...x, [k]: v }))} onDone={() => onDates(Object.fromEntries(pair.map((f) => [f.key, val[f.key] ?? f.init ?? ''])))} />}
        {q.fact && !fact && <button className="text-btn pressable" onClick={() => setFact(true)}>{q.fact.label}</button>}
        {q.fact && fact && <><OtherDay label="" startOpen field={{ key: 'd', label: q.fact.past ? '签字日期' : '到期日', max: q.fact.past ? todayLocal() : undefined }} onPick={onFact} /><button className="text-btn pressable" onClick={() => setFact(false)}>还是答是不是</button></>}
      </div>
    </>
  );
}

/** 要带的东西：一样样勾，勾完“东西带齐”那一步自动办完 */
function PackList({ pack }: { pack: Pack[] }) {
  const p = useProfile(), packed = p.trip?.packed ?? {};
  const flip = (k: string) => {
    const next = { ...packed, [k]: !packed[k] };
    setTrip({ packed: next });
    if (next[k]) SFX.tick(); else SFX.untick();
    haptic();
    const r = planRows(getProfile(), todayLocal()).find((x) => x.id === 'trip' && x.key === 'pack');
    if (r && r.done === undefined && pack.every((x) => next[x.key])) markRow(r, todayLocal(), undefined, 'top');
  };
  return (
    <section>
      <div className="section-head"><h2>要带的</h2><span className="count">{pack.filter((x) => packed[x.key]).length} / {pack.length}</span></div>
      <div className="card checks">
        {pack.map((x) => (
          <button key={x.key} className="check pressable" role="checkbox" aria-checked={!!packed[x.key]} onClick={() => flip(x.key)}>
            <span className={'mark mark-todo' + (packed[x.key] ? ' is-on' : '')} aria-hidden="true">{packed[x.key] ? '✓' : ''}</span>
            <span><b>{x.title}</b><small>{x.note}</small></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function FicaRow() {
  const nav = useNav();
  return <div className="card list"><button className="nav-row pressable" onClick={() => nav.push({ name: 'fica' })}><span><b>工资里多扣了一笔？</b><small>有的公司会多扣 7.65%，看一眼工资单，能要回来</small></span><Chevron /></button></div>;
}
/** 报税：没有收入的，接着填 8843；有收入的，看一眼工资单 */
function TaxCard() {
  const nav = useNav(), p = useProfile(), c = useTaxCtx(), n = left(c).length, s = p.events?.tax, no = s?.a.inc !== 'yes' && Number(s?.a.y0) > c.year - 5;
  if (!no) return s?.a.inc === 'yes' ? <FicaRow /> : null;
  return (
    <div className="card pad tx-card">
      <span><b>8843 表</b><small>{n ? `还差 ${n} 格要你填` : '都填好了'}</small></span>
      <button className="primary pressable" onClick={() => nav.push({ name: n ? 'f8843' : 'f8843send' })}>{n ? '接着填' : s?.done?.sent !== undefined ? '看一眼' : '去打印、寄出'}</button>
    </div>
  );
}

function Foot({ id }: { id: EventId }) {
  const p = useProfile(), school = schoolById(p.school);
  if (id === 'tax') return <><p className="footnote"><Phrases text="按规则整理的，不是税务意见。拿不准，先问学校的国际学生办公室。" /></p><div className="sources">{TAX_SOURCES.filter((s) => !s.uiuc || school.id === 'uiuc').map((s) => <Source key={s.url} name={s.name} url={s.url} on={TAX_ON} />)}</div></>;
  // 没收录的学校不放 UIUC 的页面
  const src = (GUIDES[EVENTS[id].station]?.sources ?? []).filter((s) => school.covered || !s.url.includes('isss.illinois.edu'));
  const pick = id === 'trip' ? src.filter((s) => s.name.includes('出入境')) : id === 'move' ? src.slice(0, 1) : src;
  return (
    <>
      {id === 'trip' && <div className="soft-card"><span className="soft-title">只去加拿大或墨西哥</span><span>不到 30 天的短途，签证过期了也可能可以直接回来（自动重新生效），但有例外，比如在当地申请了新签证的人。出发前打印好 I-94，并向学校确认。</span></div>}
      <p className="footnote"><Phrases text="按规则算的，不是法律意见。拿不准，先问学校的国际学生办公室。" /></p>
      <div className="sources">{(pick.length ? pick : src).slice(0, 3).map((s) => <Source key={s.url} name={s.name} url={s.url} on={GUIDES_VERIFIED_ON} />)}</div>
    </>
  );
}
