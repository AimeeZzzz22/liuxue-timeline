// 父母版主屏。现在只作为"预览"给孩子看；邀请上线后，爸妈打开链接看到的就是这一屏。
// 规则：用和孩子版一样的术语，再加一层解释；孩子没分享的内容直接不出现。
import { Arrow } from '../components/Icons';
import { useEffect, useRef } from 'react';
import { RollNumber, useTilt } from '../components/Motion';
import { Header } from '../components/Parts';
import { rise, sweep } from '../lib/motion';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { countdownFor, doneCount, stateOf, visibleStations } from '../lib/progress';
import { isShared, useProfile } from '../lib/store';

export function ParentHome() {
  const p = useProfile();
  const today = todayLocal();
  const school = schoolById(p.school);
  const list = visibleStations(p);
  const s = stationById(p.current);
  const pos = list.findIndex((x) => x.id === s.id);
  const showDeadlines = isShared(p, 'deadlines');
  const cd = showDeadlines ? countdownFor(p, s.id, today) : null;
  const schoolNote = school.parentNotes[s.id];
  const root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLDivElement>(null);
  useTilt(ticket);
  useEffect(() => {
    if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 200 });
    const t = setTimeout(() => ticket.current && sweep(ticket.current), 760);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="screen parent">
      <Header title="爸妈看到的样子" sub="预览 · 按你现在的分享设置" />
      <div className="scroll" ref={root}>
        <header className="home-head rise">
          <div>
            <span className="muted">您好</span>
            <h1>孩子的留学路线</h1>
          </div>
          <span className="school-pill"><i />{school.short}</span>
        </header>

        <div className="lift rise"><div className="ticket" ref={ticket}>
          <div className="ticket-top">
            <div className="ticket-row">
              <span className="ticket-kicker">孩子现在在 · 第 {pos + 1} 站，共 {list.length} 站</span>
              <span className="chip chip-primary">办理中</span>
            </div>
            <div className="ticket-route">
              <span><small>从</small><b>{s.from}</b></span>
              <Arrow />
              <span className="right"><small>到</small><b>{s.to}</b></span>
            </div>
            <span className="ticket-goal">{s.name}，也就是{s.parent.alias}</span>
          </div>
          {showDeadlines && (
            <div className="ticket-stub">
              {cd ? (
                <>
                  <span><small>最晚递交</small><b>{fmtShortCN(cd.date)}</b></span>
                  <span><small>{cd.overdue ? '已超过' : '还剩'}</small><b><RollNumber value={Math.abs(cd.daysLeft)} stagger={90} /> 天</b></span>
                </>
              ) : (
                <span className="wide"><small>要注意的时间</small><b className="stub-text">{s.deadline}</b></span>
              )}
              <span><small>孩子的进度</small><b>完成 {doneCount(p, s)} / {s.todos.length}</b></span>
            </div>
          )}
        </div></div>

        <div className="card pad explain rise">
          <span className="soft-title">这是什么</span>
          <span>{s.parent.what}</span>
          <span className="soft-title">这样正常吗</span>
          <span>{s.parent.normal}</span>
          <span className="soft-title">我能做什么</span>
          <span>{s.parent.help}</span>
        </div>

        {schoolNote && <div className="soft-card rise"><span>{schoolNote}</span></div>}

        <section className="rise">
          <div className="section-head"><h2>整条路线</h2></div>
          <ol className="mini-route all">
            {list.map((x) => {
              const st = stateOf(p, x.id);
              return (
                <li key={x.id} className={'is-' + st}>
                  <i />
                  <span className="name">{x.name}<small>{x.parent.alias}</small></span>
                  <span className="when">{st === 'done' ? '已完成' : st === 'now' ? '现在' : x.when}</span>
                </li>
              );
            })}
          </ol>
        </section>

        <p className="footnote">您看到的内容由孩子决定。这里不会显示孩子的位置，也不会要求您转账或提供银行信息。</p>
      </div>
    </div>
  );
}
