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
import { milestone } from '../content/milestones';
import { fmtWhen, freshSafe } from '../lib/safe';
import { isShared, useIsPreview, useViewProfile } from '../lib/store';
import { useNav } from '../nav';
import { Chevron } from '../components/Icons';

/** sentAt：爸妈从链接打开时，孩子是哪天发的。pushed：这一屏是从好消息卡片点进来的，要有返回 */
export function ParentHome({ sentAt, pushed = false, live = false }: { sentAt?: string; pushed?: boolean; live?: boolean }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const today = todayLocal();
  const school = schoolById(p.school);
  const list = visibleStations(p);
  const s = stationById(p.current);
  const pos = list.findIndex((x) => x.id === s.id);
  const showDeadlines = isShared(p, 'deadlines');
  const cd = showDeadlines ? countdownFor(p, s.id, today) : null;
  const schoolNote = school.parentNotes[s.id];
  const nav = useNav();
  // 报平安：孩子打开了这一项、而且是 3 天之内的，才显示；否则这一行直接不出现
  const now = Date.now();
  const safe = isShared(p, 'safety') ? freshSafe(p.safe, now) : null;
  const news = [...p.stamps].reverse().slice(0, 3);
  const next = list[pos + 1];
  const root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLDivElement>(null);
  useTilt(ticket);
  useEffect(() => {
    if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 200 });
    const t = setTimeout(() => ticket.current && sweep(ticket.current), 760);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="screen parent">
      {preview ? <Header title="爸妈看到的样子" sub="预览 · 按你现在的分享设置" /> : pushed ? <Header title="整条路线" sub="孩子发给您的" /> : <div className="top-pad" />}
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

        {safe && (
          <div className="card safe-row rise" role="status">
            <i />
            <span><b>孩子报了平安</b><small>{fmtWhen(safe, now)}{preview ? '' : ' · 按您手机上的时间'}</small></span>
          </div>
        )}

        <div className="card pad explain rise">
          <span className="soft-title">这是什么</span>
          <span>{s.parent.what}</span>
          <span className="soft-title">这样正常吗</span>
          <span>{s.parent.normal}</span>
          <span className="soft-title">我能做什么</span>
          <span>{s.parent.help}</span>
        </div>

        {schoolNote && <div className="soft-card rise"><span>{schoolNote}</span></div>}

        <div className="two-btn rise">
          <button className="primary pressable" onClick={() => nav.push({ name: 'ask' })}>有疑问，问一问</button>
          <button className="outline pressable" onClick={() => nav.push({ name: 'rumors' })}>最近流传的说法</button>
        </div>

        <div className="card list rise">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'pstation', id: s.id })}>
            <span><b>这一站的详细说明</b><small>孩子一般要做什么、会听到哪些词、家长常问的</small></span><Chevron />
          </button>
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'glossary', parent: true })}>
            <span><b>名词表</b><small>I-20、EAD 这些词是什么意思</small></span><Chevron />
          </button>
        </div>

        {next && (
          <button className="card pad next-card pressable rise" style={{ textAlign: 'left', width: '100%' }} onClick={() => nav.push({ name: 'pstation', id: next.id })}>
            <span className="kicker">下一站 · {next.when}</span>
            <b>{next.name}，也就是{next.parent.alias}</b>
            <span>{next.parent.what}</span>
            <span className="small muted">点开可以提前了解</span>
          </button>
        )}

        {news.length > 0 && (
          <section className="rise">
            <div className="section-head"><h2>孩子的好消息</h2></div>
            <div className="card list">
              {news.map((x) => {
                const ms = milestone(x.station, x.key);
                return ms ? (
                  <button key={x.station + x.key} className="nav-row pressable" onClick={() => nav.push({ name: 'card', station: x.station, key: x.key })}>
                    <span><b>{ms.parent.title}</b><small>{fmtShortCN(x.date)}</small></span><Chevron />
                  </button>
                ) : null;
              })}
            </div>
          </section>
        )}

        <section className="rise">
          <div className="section-head"><h2>整条路线</h2><span className="small muted">点任意一站看说明</span></div>
          <ol className="mini-route all">
            {list.map((x) => {
              const st = stateOf(p, x.id);
              return (
                <li key={x.id} className={'is-' + st + ' pressable'} role="button" tabIndex={0} onClick={() => nav.push({ name: 'pstation', id: x.id })}>
                  <i />
                  <span className="name">{x.name}<small>{x.parent.alias}</small></span>
                  <span className="when">{st === 'done' ? '已完成' : st === 'now' ? '现在' : x.when}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {!preview && sentAt && <p className="footnote">{live ? `内容会自动更新，最近一次更新是 ${fmtShortCN(sentAt)}。` : `这是孩子在 ${fmtShortCN(sentAt)} 发给您的。之后有变化，孩子会再发一次新的链接。`}</p>}
        <p className="footnote">您看到的内容由孩子决定。这里不会显示孩子的位置，也不会要求您转账或提供银行信息。</p>
      </div>
    </div>
  );
}
