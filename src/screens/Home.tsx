import { useEffect, useRef } from 'react';
import { Arrow, Chevron, Search } from '../components/Icons';
import { RollNumber, useTilt } from '../components/Motion';
import { Section, Source, Todos } from '../components/Parts';
import { UNCOVERED_NOTE, schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtMD, todayLocal } from '../lib/dates';
import { REDUCED, mix, rise, spring, sweep } from '../lib/motion';
import { countdownFor, doneCount, stateOf, visibleStations } from '../lib/progress';
import { useProfile } from '../lib/store';
import { docAlerts, unemployment, unemploymentLimit } from '../lib/tools';
import { useNav, useRootCovered } from '../nav';

function greeting(h: number): string {
  return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
}

// 进场只在打开 app 时播一次，切换底部标签回来不重播
let entered = false;

export function Home() {
  const p = useProfile();
  const nav = useNav();
  const covered = useRootCovered();
  const today = todayLocal();
  const school = schoolById(p.school);
  const list = visibleStations(p);
  const s = stationById(p.current);
  const pos = list.findIndex((x) => x.id === s.id);
  const cd = countdownFor(p, s.id, today);
  const note = school.notes[s.id];
  const around = list.slice(Math.max(0, pos - 1), pos + 2);
  const done = doneCount(p, s);
  // 工具里填过日期之后，快到期的东西在这里提醒
  const alerts = docAlerts(p, today);
  const un = p.docs?.eadStart && p.current >= 6 ? unemployment(p.docs.eadStart, p.docs.eadEnd, p.jobs ?? [], today, unemploymentLimit(p)) : null;
  const unWarn = un && un.phase === 'running' && !un.employedToday && un.left <= 30 ? un : null;

  const root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLButtonElement>(null), lift = useRef<HTMLDivElement>(null);
  const intro = useRef(!entered).current;
  useTilt(ticket);

  useEffect(() => {
    if (entered) return;
    entered = true;
    if (root.current) rise(root.current.querySelectorAll('.rise'));
    const t = setTimeout(() => ticket.current && sweep(ticket.current), 620);
    return () => clearTimeout(t);
  }, []);

  // 换到了新的一站：等回到主屏看得见的时候，票弹一下、光扫过一次
  const shown = useRef(p.current), pending = useRef(false);
  useEffect(() => {
    if (shown.current !== p.current) { shown.current = p.current; pending.current = true; }
    if (pending.current && !covered) {
      pending.current = false;
      const t = setTimeout(() => {
        if (REDUCED || !lift.current || !ticket.current) return;
        spring(lift.current, (q) => ({ transform: `scale(${mix(0.94, 1, q)})` }), { stiffness: 260, damping: 14 });
        sweep(ticket.current);
      }, 380);
      return () => clearTimeout(t);
    }
  }, [p.current, covered]);

  return (
    <div className="screen">
      <div className="scroll" ref={root}>
        <header className="home-head rise">
          <div>
            <span className="muted small">{greeting(new Date().getHours())}</span>
            <h1>我的留学路线</h1>
          </div>
          <span className="school-pill"><i />{school.short}</span>
        </header>

        <button className="search-btn pressable rise" onClick={() => nav.push({ name: 'search' })}><Search /><span>搜一搜：I-765、旅行签字、加急…</span></button>

        <div className="lift rise" ref={lift}>
          <button className="ticket" ref={ticket} onClick={() => nav.push({ name: 'detail', id: s.id })} aria-label={`当前这一站：${s.name}，查看详情`}>
            <span className="ticket-top">
              <span className="ticket-row">
                <span className="ticket-kicker">当前办理 · 第 {pos + 1} 站，共 {list.length} 站</span>
                <span className="chip chip-primary">办理中</span>
              </span>
              <span className="ticket-route">
                <span><small>从</small><b>{s.from}</b></span>
                <Arrow />
                <span className="right"><small>到</small><b>{s.to}</b></span>
              </span>
              <span className="ticket-goal">{s.goal}</span>
            </span>
            <span className="ticket-stub">
              {cd ? (
                <>
                  <span><small>最晚递交</small><b className="num">{fmtMD(cd.date)}</b></span>
                  <span><small>{cd.overdue ? '已超过' : '还剩'}</small><b className={'num' + (cd.overdue ? ' danger' : '')}><RollNumber value={Math.abs(cd.daysLeft)} intro={intro} stagger={90} /> 天</b></span>
                </>
              ) : (
                <span className="wide"><small>要注意的时间</small><b className="stub-text">{s.deadline}</b></span>
              )}
              {cd && (
                <span><small>学校出件</small><b className="stub-text">{school.i20BusinessDays ? `${school.i20BusinessDays} 工作日` : '以学校为准'}</b></span>
              )}
            </span>
          </button>
        </div>

        {(alerts.length > 0 || unWarn) && (
          <div className="card notice rise" aria-label="要留意">
            {alerts.map((a) => (
              <button key={a.key} className={'notice-row pressable' + (a.state === 'expired' ? ' is-bad' : '')} onClick={() => nav.push({ name: 'docs' })}>
                <i /><b>{a.name}{a.state === 'expired' ? '已过期' : `还有 ${a.daysLeft} 天到期`}</b><Chevron />
              </button>
            ))}
            {unWarn && (
              <button className={'notice-row pressable' + (unWarn.left < 0 ? ' is-bad' : '')} onClick={() => nav.push({ name: 'unemployed' })}>
                <i /><b>{unWarn.left < 0 ? `失业天数已超过 ${unWarn.limit} 天` : `失业天数还剩 ${unWarn.left} 天`}</b><Chevron />
              </button>
            )}
          </div>
        )}

        <div className="rise">
          <Section title="接下来要做" right={<span className={'count' + (done === s.todos.length ? ' is-all' : '')}>完成 <RollNumber value={done} intro={false} /> / {s.todos.length}</span>}>
            <Todos p={p} s={s} today={today} />
          </Section>
        </div>

        <div className="rise">
          <Section title="路线" right={<button className="link pressable" onClick={() => nav.push({ name: 'route' })}>查看全部 {list.length} 站</button>}>
            <ol className="mini-route">
              {around.map((x) => {
                const st = stateOf(p, x.id);
                return (
                  <li key={x.id} className={'is-' + st}>
                    <i />
                    <span className="name">{x.name}</span>
                    <span className="when">{st === 'done' ? '已完成' : st === 'now' ? '现在' : x.when}</span>
                  </li>
                );
              })}
            </ol>
          </Section>
        </div>

        <div className="soft-card rise">
          <span className="soft-title">{school.covered ? `${school.short} 的要求` : '你学校的要求'}</span>
          <span>{school.covered ? (note ? note.text : '这一站没有学校另外的要求，按全美通用的规则办。') : UNCOVERED_NOTE}</span>
          {school.covered && note && <Source name={school.officeName} url={note.url} on={school.verifiedOn} />}
        </div>

        {p.demo && (
          <button className="demo-card pressable rise" onClick={() => nav.push({ name: 'setup' })}>
            <span><b>现在显示的是示例数据</b><small>填上你的学校和毕业日期，换成你自己的路线</small></span>
            <Chevron />
          </button>
        )}
      </div>
    </div>
  );
}
