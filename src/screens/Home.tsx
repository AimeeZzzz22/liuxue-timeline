import { useAccount } from '../lib/account';
import { myTiles } from '../lib/mine';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Arrow, Chevron, Search } from '../components/Icons';
import { RollNumber, useTilt } from '../components/Motion';
import { Section, Todos } from '../components/Parts';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtShortCN, todayLocal, addMonths, daysBetween } from '../lib/dates';
import { REDUCED, mix, rise, spring, sweep } from '../lib/motion';
import { countdownFor, doneCount, stateOf, visibleStations, hasFiled } from '../lib/progress';
import { update, useProfile } from '../lib/store';
import { docAlerts, unemployment, unemploymentLimit } from '../lib/tools';
import { goToStation } from '../lib/move';
import { AskCard } from '../components/AskCard';
import { Phrases } from '../components/Phrases';
import { activeEvents, dueRows, fmtDay, nextRow, planRows } from '../lib/events';
import { headOf } from '../lib/grad';
import { useCovered, useNav } from '../nav';

function greeting(h: number): string {
  return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
}

// 进场只在打开 app 时播一次，切换底部标签回来不重播
let entered = false;

export function Home() {
  const acctNow = useAccount();
  const signedInNow = !!acctNow.email && !acctNow.expired;
  const p = useProfile();
  const nav = useNav();
  const covered = useCovered();
  const today = todayLocal();
  const school = schoolById(p.school);
  const list = visibleStations(p);
  const s = stationById(p.current);
  const pos = list.findIndex((x) => x.id === s.id);
  const cd = countdownFor(p, s.id, today);
  const around = list.slice(Math.max(0, pos - 1), pos + 2);
  const done = doneCount(p, s);
  // 工具里填过日期之后，快到期的东西在这里提醒
  const allAlerts = docAlerts(p, today);
  const un = p.docs?.eadStart && p.current >= 6 ? unemployment(p.docs.eadStart, p.docs.eadEnd, p.jobs ?? [], today, unemploymentLimit(p)) : null;
  // 示例数据里没有证件日期，给两个示例数字，让人看得出这一排平时长什么样（按今天往后推，永远不会过期）。
  // 只在显示时加，不写进资料里，所以不会混进用户自己的数据。
  const tiles = myTiles(p.demo ? { ...p, docs: { passport: addMonths(today, 26), travelSig: addMonths(today, -8) } } : p, today);
  // 方块里已经显示的，下面的提醒就不再重复
  const inTiles = new Set(tiles.map((t) => t.key));
  const alerts = allAlerts.filter((a) => !inTiles.has(a.key));
  // 到日子了就先问这一句；没到日子的，在待办上面写一行“下一件”
  const rows = planRows(p, today), due = dueRows(rows, today), nx = nextRow(rows, today);
  // 正在申请的：这两周有没有事，打开就看得到
  const applying = p.grad?.length && !activeEvents(p, today).find((x) => x.id === 'apply')?.over ? headOf(p, today) : null;
  const unWarn = !inTiles.has('un') && un && un.phase === 'running' && !un.employedToday && un.left <= 30 ? un : null;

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

  // 换站时，这条线像车上的站牌一样移过一站：留下的几行滑到新位置，新的一行从边上进来
  const line = useRef<HTMLOListElement>(null), tops = useRef(new Map<number, number>()), hold = useRef<number | null>(null), from = useRef(p.current);
  useLayoutEffect(() => {
    const ol = line.current;
    if (!ol) return;
    // 上面的待办换了一站，高度会变：把按钮留在手指底下，方便接着点下一站
    if (hold.current !== null) {
      const sc = ol.closest('.scroll'), btn = ol.querySelector('.go-btn');
      if (sc && btn) sc.scrollTop += btn.getBoundingClientRect().top - hold.current;
      hold.current = null;
    }
    const rows = [...ol.children] as HTMLLIElement[], was = tops.current, forward = p.current >= from.current;
    tops.current = new Map(rows.map((r) => [Number(r.dataset.id), r.offsetTop]));
    from.current = p.current;
    if (!was.size || REDUCED) return;
    rows.forEach((r) => {
      const old = was.get(Number(r.dataset.id)), dy = old === undefined ? (forward ? 44 : -44) : old - r.offsetTop;
      if (dy) spring(r, (q) => ({ transform: `translateY(${mix(dy, 0, q)}px)`, opacity: old === undefined ? Math.min(1, q * 1.4) : 1 }), { stiffness: 260, damping: 25 });
    });
  }, [p.current]);
  // 问话的卡片答完就收起：下面几块从原来的位置滑上来；路线往前走了一站，就回到最上面看票
  const ask = useRef<HTMLDivElement>(null), askH = useRef(0), was = useRef(p.current);
  useLayoutEffect(() => {
    const h = ask.current ? ask.current.offsetHeight + 12 : 0, gone = h === 0 ? askH.current : 0, moved = was.current !== p.current;
    askH.current = h;
    was.current = p.current;
    if (covered || !gone || !root.current) return;
    if (moved) root.current.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    if (!REDUCED) for (let el = lift.current?.nextElementSibling; el; el = el.nextElementSibling) spring(el, (q) => ({ transform: `translateY(${mix(gone, 0, q)}px)` }), { stiffness: 230, damping: 27 });
  });
  const goNext = (id: number) => { hold.current = line.current?.querySelector('.go-btn')?.getBoundingClientRect().top ?? null; goToStation(id, 'top'); };

  return (
    <div className="screen home">
      <div className="scroll" ref={root}>
        <header className="home-head rise">
          <div>
            <span className="muted small">{greeting(new Date().getHours())}</span>
            <h1>我的留学路线</h1>
          </div>
          <span className="school-pill"><i />{school.short}</span>
        </header>

        {p.demo && (
          <button className="peek pressable rise" onClick={() => update({ peek: false })}><span>现在看的是示例</span><b>出我自己的票 ›</b></button>
        )}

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
              <span className="ticket-dashes" aria-hidden="true">{list.map((x) => <i key={x.id} className={'is-' + stateOf(p, x.id)} />)}</span>
            </span>
            <span className="ticket-stub">
              {cd ? (
                <span className="count-row">
                  <b className={'big' + (cd.overdue ? ' danger' : '')}><RollNumber value={Math.abs(cd.daysLeft)} intro={intro} stagger={90} /></b>
                  <span><b>{cd.overdue ? '天前已截止' : '天后截止'}</b><small>最晚 {fmtShortCN(cd.date)}递交</small></span>
                </span>
              ) : s.id === 5 && hasFiled(p) ? (
                <span className="wide"><small>已递交</small><b className="stub-text">{p.app?.steps.filed ? `${fmtShortCN(p.app.steps.filed)}递交，在等审批` : '在等审批'}</b></span>
              ) : (
                <span className="wide"><small>要注意的时间</small><b className="stub-text">{s.deadline}</b></span>
              )}
            </span>
          </button>
        </div>

        {due.length > 0 && <div className="rise" ref={ask}><AskCard row={due[0]} more={due.length - 1} place="top" /></div>}

        <div className="rise">
          <Section title="我的情况" right={<span className="count">{signedInNow ? '只有你能看' : '只存在这台手机上'}</span>}>
            <div className="my-tiles">
              {tiles.map((t) => (
                <button key={t.key} className={'my-tile pressable is-' + t.tone} onClick={() => nav.push(t.to)}>
                  <small>{t.label}</small>
                  <span><b>{t.value}</b>{t.unit && <i>{t.unit}</i>}</span>
                  <em>{t.note}</em>
                </button>
              ))}
            </div>
          </Section>
        </div>

        {!p.demo && (applying || p.path?.after === 'study') && (
          <button className="card pad ask-card rise pressable" onClick={() => nav.push({ name: 'grad' })}>
            <span><b>{applying ? `读研读博：${applying.head}` : `毕业后接着读${p.path?.next === 'phd' ? '博士' : '硕士'}`}</b><small><Phrases text={applying ? applying.sub : '选好想申请的学校，截止日和要准备的材料就排好了。'} /></small></span>
          </button>
        )}
        {p.path?.after === 'unsure' && !p.demo && (
          <button className="card pad ask-card rise pressable" onClick={() => nav.push({ name: 'path' })}>
            <span><b>毕业后的打算还没定</b><small>路线先按“工作”排着。想好了点这里改，路线会跟着变。</small></span>
          </button>
        )}

        {p.askStem && (
          <div className="card pad ask-card rise">
            <span><b>票出好了。再问一句：你的专业是 STEM 吗？</b><small>理工科可以多一站“STEM OPT 延期”。不确定就先选“是”，之后能改。</small></span>
            <div className="two-btn"><button className="outline pressable" onClick={() => update({ stem: true, askStem: false })}>是</button><button className="outline pressable" onClick={() => update({ stem: false, askStem: false })}>不是</button></div>
            <button className="text-btn left pressable" onClick={() => nav.push({ name: 'route' })}>现在这一站不对？换一站</button>
          </div>
        )}

        {(alerts.length > 0 || unWarn) && (
          <div className="warn-card rise" aria-label="要留意">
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
            {nx && due.length === 0 && (
              <button className="plan-peek pressable" onClick={() => nav.push({ name: 'myplan' })}>
                <span><small>我的计划 · {daysBetween(today, nx.date!) <= 0 ? '现在就能做' : fmtDay(nx.date!, today)}</small><b><Phrases text={nx.title} /></b></span><Chevron />
              </button>
            )}
            <Todos p={p} s={s} today={today} />
          </Section>
        </div>

        <div className="rise">
          <Section title="路线" right={<button className="link pressable" onClick={() => nav.push({ name: 'route' })}>查看全部 {list.length} 站</button>}>
            <ol className="mini-route is-home" ref={line}>
              {around.map((x) => {
                const st = stateOf(p, x.id);
                return (
                  <li key={x.id} data-id={x.id} className={'is-' + st}>
                    <i />
                    <button className="name pressable" onClick={() => nav.push({ name: 'detail', id: x.id })}>{x.name}{st === 'next' && <small>{x.when}</small>}</button>
                    {st === 'next'
                      ? <button className="go-btn pressable" aria-label={`到这一站了：${x.name}`} onClick={() => goNext(x.id)}>到这一站了</button>
                      : <span className="when">{st === 'done' ? '已完成' : st === 'skip' ? '跳过了' : '现在'}</span>}
                  </li>
                );
              })}
            </ol>
          </Section>
        </div>

      </div>
    </div>
  );
}
