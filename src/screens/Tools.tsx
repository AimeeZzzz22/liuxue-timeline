// “工具”这一栏：不按工具来分，按“最近发生了什么事”来分。点一件，答一两句，要做的事和日子就排好。
// 平时查东西用的（证件、名词表这些）放在下面。
import { useState } from 'react';
import { AskCard } from '../components/AskCard';
import { Chevron, Search } from '../components/Icons';
import { Phrases } from '../components/Phrases';
import { Swipe, SwipeHint } from '../components/Swipe';
import { QUICK } from '../content/doit';
import { useWhere } from '../lib/account';
import { addDays, fmtShortCN, todayLocal } from '../lib/dates';
import { ctxOf, doOf, shelfOf } from '../lib/doit';
import { EVENTS, activeEvents, addEvent, dueRows, eventList, groupOf, lineOf, nextRow, planRows, relationOf, routeOf, titleOf, type EventId } from '../lib/events';
import { headOf, mineOf } from '../lib/grad';
import { takeOut } from '../lib/plan';
import { update, useProfile } from '../lib/store';
import { left, taxHot, taxInfo } from '../lib/tax';
import { docAlerts, docInfos } from '../lib/tools';
import { showToast } from '../lib/toast';
import { useNav, type Route } from '../nav';
import { useTaxCtx } from './Form8843';

export function Tools() {
  const where = useWhere(), p = useProfile(), nav = useNav(), today = todayLocal();
  const mine = groupOf(p);
  // 别的阶段的事也看得到，不然提前想了解的人找不着
  const [other, setOther] = useState(false);
  const group = other ? (mine === 'study' ? 'work' : 'study') : mine;
  const act = activeEvents(p, today), rows = planRows(p, today), live = act.filter((x) => !x.over);
  const due = dueRows(rows, today), nx = nextRow(rows, today), rel = relationOf(p, today);
  // 正在办的单独放一块，在最上面：不管是哪个阶段的事都找得到，往左滑能删。没开始的放在下面
  const doing = live.map((x) => x.id), hot = taxHot(p, today), tx = taxInfo(today), cx = useTaxCtx(), rest = eventList(p, group, today).filter((id) => !doing.includes(id) && !(hot && id === 'tax'));

  const hint = (id: EventId): { text: string; on: boolean } => {
    const x = act.find((e) => e.id === id);
    if (!x) return { text: EVENTS[id].hint, on: false };
    if (x.over) return { text: '办完了', on: false };
    // 报税：表填到一半的，说还差几格
    const gap = left(cx).length;
    if (id === 'tax' && x.saved.a.inc === 'no' && x.saved.done?.form === undefined && cx.f.ok.length > 0 && gap > 0) return { text: `8843 填到一半，还差 ${gap} 格`, on: true };
    const moved = id === 'apply' && mineOf(p, today).find((m) => m.was);
    if (moved) return { text: `${moved.short} 的截止日改了，去看一眼`, on: true };
    // 和它自己那一页最上面说的是同一句：这两周有没有事
    if (id === 'apply') return { text: headOf(p, today).head, on: true };
    const mineRows = rows.filter((r) => r.id === id);
    if (mineRows.length && mineRows.every((r) => r.hold)) return { text: '先放着，等有工作再说', on: true };
    const n = nextRow(mineRows, today);
    return { text: n ? lineOf(n, today) : '都排好了', on: true };
  };

  const docs = docInfos(p, today).filter((x) => x.key !== 'i20'), alerts = docAlerts(p, today);
  const bad = alerts.filter((x) => x.state === 'expired'), soon = alerts.filter((x) => x.state === 'soon'), filled = docs.filter((x) => x.state !== 'empty');
  const docLine = bad.length ? { cls: 'is-bad', text: `${bad.map((x) => x.name).join('、')}已过期` }
    : soon.length ? { cls: 'is-warn', text: `${soon.map((x) => x.name).join('、')}快到期了` }
    : { cls: '', text: filled.length ? `填了 ${filled.length} 项，没有要马上处理的` : '填上日子，快到期会提醒你' };
  const grad = p.grad ?? [];
  const look: { route: Route; title: string; cls: string; text: string }[] = [
    { route: { name: 'docs' }, title: '证件有效期', ...docLine },
    // 正在办的时候，它已经排在最上面的列表里了
    ...(live.some((x) => x.id === 'apply') ? [] : [{ route: { name: 'grad' } as const, title: '读研的申请', cls: '', text: grad.length ? `选了 ${grad.length} 个项目` : '选学校，截止日和材料就排好' }]),
    { route: { name: 'fica' }, title: '工资里多扣了一笔？', cls: '', text: 'F-1 前五年不用交的 7.65%，能要回来' },
    { route: { name: 'status' }, title: '身份说明', cls: '', text: 'F-1 身份本身，和毕业后的几条路' },
    { route: { name: 'glossary' }, title: '名词表', cls: '', text: 'I-20、SEVIS、EAD 这些词是什么意思' }
  ];

  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head ev-title"><div><h1>最近有什么事？</h1><span>点一下，要做的事和日子都排好。</span></div></header>

        {due.length > 0 && <AskCard row={due[0]} more={due.length - 1} place="bottom" />}

        {doing.length > 0 && (
          <>
            <span className="label">正在办的</span>
            <div className="card ev-list">
              {doing.map((id, i) => <Swipe key={id} name={titleOf(id, p)} peek={i === 0} onDelete={() => takeOut(id)}><EventRow title={titleOf(id, p)} text={hint(id).text} on onTap={() => nav.push(routeOf(id))} /></Swipe>)}
            </div>
            <SwipeHint text="不办了？把它往左滑，就能删掉。" />
          </>
        )}
        {hot && tx && (
          <div className="card pad tx-hot">
            <small>每个国际学生，每年都要办</small>
            <h2>报 {tx.year} 年的税</h2>
            <span>没有收入也要寄一张表，{fmtShortCN(tx.no)}截止。有收入的，{fmtShortCN(tx.yes)}截止。</span>
            <button className="primary pressable" onClick={() => nav.push({ name: 'event', id: 'tax' })}>看我要办什么</button>
            <div className="ev-foot-btns">
              <button className="text-btn pressable" onClick={() => { const was = p.nag, on = addDays(today, 30); update({ nag: { ...was, 'tax.hot': on } }); showToast({ title: '好，先放着', note: `它在下面的列表里。${fmtShortCN(on)}再提醒你。`, undo: () => update({ nag: was }) }); }}>先放着</button>
              <button className="text-btn pressable" onClick={() => { const was = p.events; update(addEvent(p, 'tax', { had: '1' }, today)); showToast({ title: '好，明年一月再提醒你', undo: () => update({ events: was }) }); }}>已经报过了</button>
            </div>
          </div>
        )}

        {(doing.length > 0 || hot) && <span className="label">别的事</span>}
        <div className="card ev-list">
          {rest.map((id) => <EventRow key={id} title={titleOf(id, p)} text={hint(id).text} on={false} onTap={() => nav.push(routeOf(id))} />)}
        </div>
        <button className="text-btn left pressable" onClick={() => setOther(!other)}>{group === 'study' ? '看上班以后会遇到的事' : '看在读时会遇到的事'}</button>

        <span className="label">现成的邮件和表格</span>
        <div className="card list">
          {QUICK[mine].map(([id, key]) => { const page = doOf(id, key, ctxOf(p, today, id, key))!; return <button key={id + key} className="nav-row tool-row pressable" onClick={() => nav.push({ name: 'do', id, key })}><span><b>{page.name}</b><small>{page.perk}</small></span><Chevron /></button>; })}
          <button className="nav-row tool-row pressable" onClick={() => nav.push({ name: 'shelf' })}><span><b>看全部 {shelfOf(p, today).reduce((n, g) => n + g.xs.length, 0)} 份</b><small>写给公司、导师、学校的，还有几张表的填法</small></span><Chevron /></button>
        </div>

        <span className="label">随时能查</span>
        <button className="search-btn pressable" onClick={() => nav.push({ name: 'search' })}><Search /><span>搜一搜：I-765、旅行签字、加急…</span></button>
        <div className="card list">
          {look.map((r) => (
            <button key={r.title} className="nav-row tool-row pressable" onClick={() => nav.push(r.route)}>
              <span><b>{r.title}</b><small className={r.cls}>{r.text}</small></span><Chevron />
            </button>
          ))}
        </div>

        <p className="footnote">这里填的{where}。我们不需要、也不保存证件号码和照片。</p>
      </div>

      {live.length > 0 && (
        <div className="ev-bar">
          <button className="pressable" onClick={() => nav.push({ name: 'myplan' })}>
            <span><small>正在办 {live.length} 件事</small><b><Phrases text={rel ? rel.short : due.length ? '按日子看全部' : nx ? lineOf(nx, today) : '都排好了'} /></b></span>
            <Chevron />
          </button>
        </div>
      )}
    </div>
  );
}

/** 一件事。on：正在办，圆圈里是勾；不然是加号 */
function EventRow({ title, text, on, onTap }: { title: string; text: string; on: boolean; onTap: () => void }) {
  return (
    <button className={'pressable' + (on ? ' is-on' : '')} onClick={onTap}>
      <span><b>{title}</b><small><Phrases text={text} /></small></span>
      <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true"><circle cx="17" cy="17" r="15.500" strokeWidth="2.400" /><path className="plus" d="M17 10.500v13M10.500 17h13" strokeWidth="2.800" strokeLinecap="round" /><path className="tick" d="M10.500 17.500l4.600 4.600 8.800-9.600" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}
