// “工具”这一栏：不按工具来分，按“最近发生了什么事”来分。点一件，答一两句，要做的事和日子就排好。
// 平时查东西用的（证件、名词表这些）放在下面。
import { useState } from 'react';
import { AskCard } from '../components/AskCard';
import { Chevron, Search } from '../components/Icons';
import { Phrases } from '../components/Phrases';
import { useWhere } from '../lib/account';
import { todayLocal } from '../lib/dates';
import { EVENTS, activeEvents, dueRows, eventList, groupOf, lineOf, nextRow, planRows, relationOf, routeOf, titleOf, type EventId } from '../lib/events';
import { headOf, mineOf } from '../lib/grad';
import { useProfile } from '../lib/store';
import { docAlerts, docInfos } from '../lib/tools';
import { useNav, type Route } from '../nav';

export function Tools() {
  const where = useWhere(), p = useProfile(), nav = useNav(), today = todayLocal();
  const mine = groupOf(p);
  // 别的阶段的事也看得到，不然提前想了解的人找不着
  const [other, setOther] = useState(false);
  const group = other ? (mine === 'study' ? 'work' : 'study') : mine;
  const act = activeEvents(p, today), rows = planRows(p, today), live = act.filter((x) => !x.over);
  const due = dueRows(rows, today), nx = nextRow(rows, today), rel = relationOf(p, today);
  // 正在办、又不在这一组里的，也要排进来，不然放进计划的事会找不到
  const ids = [...live.map((x) => x.id).filter((id) => !eventList(p, group, today).includes(id)), ...eventList(p, group, today)];

  const hint = (id: EventId): { text: string; on: boolean } => {
    const x = act.find((e) => e.id === id);
    if (!x) return { text: EVENTS[id].hint, on: false };
    if (x.over) return { text: '办完了', on: false };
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
    ...(live.some((x) => x.id === 'apply') ? [] : [{ route: { name: 'grad' } as const, title: '读研读博的申请', cls: '', text: grad.length ? `选了 ${grad.length} 个项目` : '选学校，截止日和材料就排好' }]),
    { route: { name: 'status' }, title: '身份说明', cls: '', text: 'F-1 身份本身，和毕业后的几条路' },
    { route: { name: 'glossary' }, title: '名词表', cls: '', text: 'I-20、SEVIS、EAD 这些词是什么意思' }
  ];

  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head ev-title"><div><h1>最近有什么事？</h1><span>点一下，要做的事和日子都排好。</span></div></header>

        {due.length > 0 && <AskCard row={due[0]} more={due.length - 1} place="bottom" />}

        <div className="card ev-list">
          {ids.map((id) => {
            const h = hint(id);
            return (
              <button key={id} className={'pressable' + (h.on ? ' is-on' : '')} onClick={() => nav.push(routeOf(id))}>
                <span><b>{live.some((x) => x.id === id) ? titleOf(id, p) : EVENTS[id].title}</b><small><Phrases text={h.text} /></small></span>
                <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true"><circle cx="17" cy="17" r="15.500" strokeWidth="2.400" /><path className="plus" d="M17 10.500v13M10.500 17h13" strokeWidth="2.800" strokeLinecap="round" /><path className="tick" d="M10.500 17.500l4.600 4.600 8.800-9.600" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            );
          })}
        </div>
        <button className="text-btn left pressable" onClick={() => setOther(!other)}>{group === 'study' ? '看上班以后会遇到的事' : '看在读时会遇到的事'}</button>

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
