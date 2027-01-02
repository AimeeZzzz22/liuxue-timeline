// 读研的申请。打开先回答一件事：这两周有没有事。有就说先办哪件，按钮在最底下；没有就直接说没事，也没有按钮。
// 自己加的项目（库里没有的学校）和从库里选的放在一起，一样会提醒。
import { useEffect, useRef, useState } from 'react';
import { AskBody, AskSheet } from '../components/AskCard';
import { DateRow } from '../components/Fields';
import { Flow } from '../components/Flow';
import { Chevron } from '../components/Icons';
import { Grow } from '../components/Motion';
import { Header, Section, Source } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { Checks } from '../components/Result';
import { useSheet } from '../components/Sheet';
import { Swipe, SwipeHint } from '../components/Swipe';
import { TERM, UIUC_SURE, type Program } from '../content/programs';
import { STATUS_VERIFIED_ON } from '../content/status';
import { useWhere } from '../lib/account';
import { daysBetween, fmtCN, fmtShortCN, todayLocal, toUTC } from '../lib/dates';
import { ctxOf, doOf } from '../lib/doit';
import { dueRows, planRows } from '../lib/events';
import { flowOf } from '../lib/flow';
import { STATUS, STATUS_LABEL, firstDay, hasSure, headOf, isBlank, mineOf, needsOf, resultWhen, type Mine } from '../lib/grad';
import { REDUCED, clamp, mix, revealIn, spring } from '../lib/motion';
import { changeItem, changeStatus, dropProgram, markRow, sawDates, sweepBlank, takeOut } from '../lib/plan';
import { useProfile } from '../lib/store';
import { useBelow, useNav } from '../nav';
import { PickPage } from './GradPick';

const CHIP: Record<string, string> = { todo: 'st-empty', sent: 'chip-soft', interview: 'st-soon', admit: 'st-ok', wait: 'st-soon', reject: 'st-empty', miss: 'st-empty' };
/** 排在前面的：录取的，还没填日子的，快截止的，在等的（先出结果的在前），最后是有结果的 */
const RANK: Record<string, number> = { admit: 0, todo: 1, interview: 2, wait: 2, sent: 2, reject: 3, miss: 3 };
const order = (today: string) => (a: Mine, b: Mine): number => {
  const when = (m: Mine): number => toUTC(RANK[m.x.status] === 2 ? resultWhen(m, today).from : firstDay(m) ?? today);
  return RANK[a.x.status] - RANK[b.x.status] || (a.x.status === 'todo' ? Number(!!a.due) - Number(!!b.due) : 0) || when(a) - when(b) || a.x.id - b.x.id;
};

export function Grad() {
  const p = useProfile(), n = (p.grad ?? []).length;
  // 第一次来先选学校；点了底下那条，就在这一页换成计划
  const [picking, setPicking] = useState(n === 0);
  useEffect(() => sweepBlank, []);
  return picking || n === 0 ? <PickPage onDone={() => setPicking(false)} /> : <Plan />;
}

function Plan() {
  const where = useWhere(), p = useProfile(), nav = useNav(), below = useBelow(), sheet = useSheet(), today = todayLocal();
  const all = mineOf(p, today), rows = planRows(p, today).filter((r) => r.id === 'apply'), due = dueRows(rows, today);
  const now = headOf(p, today), needs = needsOf(p, today), moved = all.filter((m) => m.was);
  /** 图上、底下的按钮上记的都是同一行 */
  const mark = (key: string): void => {
    const r = rows.find((x) => x.key === key);
    if (!r) return;
    if (r.kind === 'result') sheet.open(<AskSheet row={r} place="bottom" brief />, undefined, { short: true }); else markRow(r, today, undefined, 'bottom', true);
  };

  const [open, setOpen] = useState<number | null>(null), blank = all.find((m) => isBlank(m.x))?.x.id, fresh = useRef<HTMLDivElement>(null);
  // 刚点了“自己加一个”：直接打开那张空的
  useEffect(() => { if (blank !== undefined) setOpen(blank); }, [blank]);
  useEffect(() => { if (open !== null && open === blank) fresh.current?.scrollIntoView({ block: 'center' }); }, [open, blank]);
  // 点了图上的学校名：打开下面那一张，滚过去
  const cardsAt = useRef<HTMLDivElement>(null), jump = (id: number): void => {
    setOpen(id);
    setTimeout(() => { const el = cardsAt.current?.querySelector(`[data-card="${id}"]`), sc = el?.closest('.scroll'); if (el && sc) sc.scrollBy({ top: el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12, behavior: REDUCED ? 'auto' : 'smooth' }); }, 60);
  };
  // 这一页上的次序定了就不动：不然刚写完日子、刚点了“交了”，那一行就跑到别的位置去了。下次进来再重新排
  const sorted = [...all].sort(order(today)), kept = useRef<number[]>([]);
  if (kept.current.length !== sorted.length || sorted.some((m) => !kept.current.includes(m.x.id))) kept.current = sorted.map((m) => m.x.id);
  const cards = kept.current.map((id) => all.find((m) => m.x.id === id)).filter((m): m is Mine => !!m);
  const flow = flowOf(p, today);
  // 一个都不剩了，这件事也就不办了：退回去，不留在一张空的页上
  const all0 = (): void => { takeOut('apply'); nav.back(); }, gone = (m: Mine): void => { if (all.length === 1 && !isBlank(m.x)) all0(); else dropProgram(m.x, 'top'); };
  flow.lanes.sort((a, b) => kept.current.indexOf(a.id) - kept.current.indexOf(b.id));

  return (
    <div className="screen">
      <Header title="读研的申请" sub={`${TERM}入学 · 选了 ${all.length} 个`} />
      <div className="scroll ev-in">
        {moved.length > 0 && (
          <div className="alert"><span>
            <b>{moved.map((m) => m.short).join('、')} 的截止日改了</b>
            {moved.map((m) => <small key={m.x.id}><Phrases text={`${moved.length > 1 ? `${m.short}：` : ''}从 ${fmtShortCN(m.was!)}改到 ${fmtShortCN(m.due!)}。`} /></small>)}
            <small>计划已经跟着改好了。</small>
            <button className="text-btn left pressable" onClick={sawDates}>知道了</button>
          </span></div>
        )}
        <Say head={now.head} sub={now.sub} />
        {flow.lanes.length > 0 && <Flow data={flow} count={now.count} free={now.free} today={today} onSend={(id) => mark('p' + id)} onOpen={jump} />}
        {needs.length > 0 && <Section title={all.length > 1 ? '合起来要准备什么' : '要准备什么'}><Checks xs={needs} /></Section>}
        {hasSure(p) && <Sure />}
        <Mails all={all} />

        <Section title="选了的项目">
          <div className="grad-cards" ref={cardsAt}>
            {cards.map((m, i) => <div key={m.x.id} data-card={m.x.id} ref={m.x.id === blank ? fresh : undefined}><Swipe name={m.school || '这一个'} gap={10} peek={i === 0} onDelete={() => gone(m)}><ProjectCard m={m} today={today} open={open === m.x.id} onToggle={() => setOpen(open === m.x.id ? null : m.x.id)} onDrop={() => gone(m)} /></Swipe></div>)}
          </div>
          <SwipeHint text="不想申请哪个，把它往左滑，就能删掉。" />
        </Section>
        <div className="pair">
          <button className="outline pressable" onClick={() => { setOpen(null); nav.push({ name: 'gradpick' }); }}>再加几个</button>
          <button className="outline pressable" onClick={() => (below === 'myplan' ? nav.back() : nav.push({ name: 'myplan' }))}>看我的计划</button>
        </div>

        <div className="soft-card">
          <span className="soft-title">接着读书，对身份意味着什么</span>
          <span>换到更高的学位层级要办新的 I-20，新项目要在 5 个月内开学。开始新项目时，没用完的 OPT 会自动终止；读完之后，可以再有 12 个月 OPT。换学校的话，由现在的学校把 SEVIS 记录转过去。</span>
          <Source name="USCIS 政策手册 · Practical Training" url="https://uscis.gov/node/92821" on={STATUS_VERIFIED_ON} />
        </div>
        <p className="footnote">这里的内容{where}。学校会改日期和要求，交之前再看一眼官网。身份那几句不是法律意见。</p>
        <button className="text-btn pressable danger-text" onClick={all0}>不申请了，全部删掉</button>
      </div>
      {(due.length > 0 || now.act) && (
        <div className="footer dock">
          {due.length > 0
            ? <AskBody key={due[0].key} row={due[0]} place="bottom" brief />
            : <button key={now.act!.key} className={(now.act!.soft ? 'outline' : 'primary') + ' pressable'} onClick={() => mark(now.act!.key)}>{now.act!.label}</button>}
        </div>
      )}
    </div>
  );
}

/** 最上面那一句大字。换了一句的时候，轻轻落下来一次 */
function Say({ head, sub }: { head: string; sub: string }) {
  const el = useRef<HTMLDivElement>(null), was = useRef(head);
  useEffect(() => {
    if (was.current === head) return;
    was.current = head;
    if (!el.current) return;
    revealIn(el.current);
    if (!REDUCED) spring(el.current, (q) => ({ transform: `translateY(${mix(10, 0, q)}px)`, opacity: clamp(q * 1.6, 0, 1) }), { stiffness: 280, damping: 24 });
  }, [head]);
  return <div className="say" ref={el} aria-live="polite"><h2>{head}</h2><span><Phrases text={sub} /></span></div>;
}

/** 现成的邮件：还没交的找老师，在等的问招生办，录取了的回信。对不上的不放 */
function Mails({ all }: { all: Mine[] }) {
  const p = useProfile(), nav = useNav(), has = (...xs: string[]): boolean => all.some((m) => xs.includes(m.x.status) && !isBlank(m.x));
  const keys = [has('todo') && 'l', has('sent', 'interview', 'wait') && 'ask', has('admit') && 'reply'].filter((x): x is string => !!x);
  if (!keys.length) return null;
  return (
    <Section title="现成的邮件">
      <div className="card list">
        {keys.map((key) => { const page = doOf('apply', key, ctxOf(p, todayLocal(), 'apply', key))!; return <button key={key} className="nav-row tool-row pressable" onClick={() => nav.push({ name: 'do', id: 'apply', key })}><span><b>{page.name}</b><small>{key === 'l' ? '学校和截止日都填进去了' : page.perk}</small></span><Chevron /></button>; })}
      </div>
    </Section>
  );
}

/** 先只说一句，想看条件再点开：两条都要对着成绩单看，不用一上来就占一大块 */
function Sure() {
  const [open, setOpen] = useState(false);
  return (
    <div className="soft-card">
      <Grow>
        <div className="grad-in">
          <button className="sure-head pressable" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>UIUC MCS</b><small>{UIUC_SURE.title}</small></span><span className="chip chip-primary">{open ? '收起' : '看条件'}</span></button>
          {open && (
            <>
              <span>{UIUC_SURE.lead}</span>
              <ul className="plain-list">{UIUC_SURE.items.map((x) => <li key={x}>{x}</li>)}</ul>
              <Source name={UIUC_SURE.source.name} url={UIUC_SURE.source.url} on={UIUC_SURE.on} />
            </>
          )}
        </div>
      </Grow>
    </div>
  );
}

function ProjectCard({ m, today, open, onToggle, onDrop }: { m: Mine; today: string; open: boolean; onToggle: () => void; onDrop: () => void }) {
  const { x, g } = m, nav = useNav(), left = m.due ? daysBetween(today, m.due) : null;
  const when = x.status === 'todo' && m.due ? `${fmtShortCN(m.due)}截止，${left! < 0 ? '已经过了' : left === 0 ? '就是今天' : `还有 ${left} 天`}` : x.res ? `${fmtShortCN(x.res)}出的结果` : x.sent ? `${fmtShortCN(x.sent)}交的` : '';
  // 在等的，直接写学校说的大概什么时候出结果，不用点开找
  const news = ['sent', 'interview', 'wait'].includes(x.status) ? resultWhen(m, today).text : undefined;
  return (
    <div className="card pad grad">
      <Grow quiet={!open}>
        <div className="grad-in">
          <button className="grad-head pressable" onClick={onToggle} aria-expanded={open}>
            {isBlank(x)
              ? <span><b>自己加一个</b><small>写上学校和截止日，到时候来提醒。</small></span>
              : <span><b>{m.school}</b>{m.name && <small>{m.name}</small>}{(when || !m.due) && <small>{when || '还没填截止日'}</small>}{news && <small>{news}出结果</small>}</span>}
            <span className={'chip ' + CHIP[x.status]}>{STATUS_LABEL[x.status]}</span>
          </button>
          {open && (
            <>
              {g ? <Facts g={g} m={m} /> : (
                <>
                  <input type="text" value={x.school} maxLength={40} placeholder="学校，比如 Purdue" aria-label="学校" onChange={(e) => changeItem(x.id, { school: e.target.value })} />
                  <input type="text" value={x.program} maxLength={40} placeholder="项目，比如 MS CS" aria-label="项目" onChange={(e) => changeItem(x.id, { program: e.target.value })} />
                  <DateRow label="申请截止日期" value={x.due} onChange={(v) => changeItem(x.id, { due: v })} />
                </>
              )}
              <span className="label">办到哪了</span>
              <div className="opts wrap" role="radiogroup" aria-label="办到哪了">{STATUS.map(([k, v]) => <button key={k} role="radio" aria-checked={x.status === k} className={'pressable' + (x.status === k ? ' is-on' : '')} onClick={() => changeStatus(x.id, k)}>{v}</button>)}</div>
              <div className="grad-foot">
                {g && <button className="text-btn pressable" onClick={() => nav.push({ name: 'report', place: `${g.school} ${g.name}` })}>日子或要求不对</button>}
                <button className="text-btn pressable danger-text" onClick={onDrop}>删掉这个</button>
              </div>
            </>
          )}
        </div>
      </Grow>
    </div>
  );
}

/** 官网上写的要求。没写在那几页上的，合成一句“看官网” */
function Facts({ g, m }: { g: Program; m: Mine }) {
  const rows: [string, string][] = [['截止', `${fmtCN(g.due)}${g.tz ? `，${g.tz}晚上 11:59` : ''}。${g.dueNote ?? ''}`]], look: string[] = [];
  if (m.early) rows.push(['更早一点', `${fmtShortCN(m.early.date)}。${m.early.why}。`]);
  if (g.letters === undefined) look.push('推荐信'); else rows.push(['推荐信', g.letters === 0 ? '不强制，有的话会看。' : g.letters === 'opt' ? '可交可不交。' : `${g.letters} 封。${g.lettersNote ? g.lettersNote + '。' : ''}`]);
  if (g.gre === undefined) look.push('GRE'); else rows.push(['GRE', g.gre === 'yes' ? '要。' : g.gre === 'opt' ? '可交可不交。' : '不用。']);
  if (g.english) rows.push(['托福雅思', g.english.text + '。']); else look.push('托福或雅思');
  if (g.fee) rows.push(['申请费', `${g.fee} 美元。`]); else look.push('申请费');
  if (g.extra) rows.push(['另外准备', g.extra.join('；') + '。']);
  rows.push(['出结果', g.result ? `${g.result.text}出。` : '没看到学校写哪天。先按截止后两个月来问你。']);
  if (g.note) rows.push(['留意', g.note]);
  return (
    <div className="facts">
      <small className="muted">{g.full}</small>
      {rows.map(([k, v]) => <div key={k}><span>{k}</span><span>{v}</span></div>)}
      {look.length > 0 && <div><span>去官网看</span><span>{look.join('、')}。我们看过的页面上没写。</span></div>}
      <div className="sources">{g.sources.map((s) => <Source key={s.url} name={s.name} url={s.url} on={g.on} />)}</div>
    </div>
  );
}
