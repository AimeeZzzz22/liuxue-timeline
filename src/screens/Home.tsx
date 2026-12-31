import { useAccount } from '../lib/account';
import { myTiles } from '../lib/mine';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Arrow, Chevron, Search } from '../components/Icons';
import { JumpSheet, jumped } from '../components/JumpSheet';
import { RollNumber, useTilt } from '../components/Motion';
import { Section } from '../components/Parts';
import { Seal } from '../components/Seal';
import { useSheet } from '../components/Sheet';
import { SmallAskCard, SmallRoute } from '../components/SmallRoute';
import { FINISH } from '../content/small';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtShortCN, todayLocal, addMonths, daysBetween } from '../lib/dates';
import { REDUCED, landSeal, mix, rise, spring, sweep, tween } from '../lib/motion';
import { setPlayer, takeArrival, type Arrival } from '../lib/arrive';
import { STUDY_STATION, countdownFor, stateOf, visibleStations, hasFiled } from '../lib/progress';
import { getProfile, update, useProfile, type Profile } from '../lib/store';
import { docAlerts, unemployment, unemploymentLimit } from '../lib/tools';
import { sameStep, smallAsk, smallRoute } from '../lib/small';
import { SFX, haptic } from '../lib/sound';
import { showToast } from '../lib/toast';
import { AskCard } from '../components/AskCard';
import { Phrases } from '../components/Phrases';
import { activeEvents, appSteps, dueRows, fmtDay, nextRow, planRows } from '../lib/events';
import { headOf } from '../lib/grad';
import { tapSmall } from '../lib/plan';
import { useCovered, useNav } from '../nav';

function greeting(h: number): string {
  return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
}

// 进场只在打开 app 时播一次，切换底部标签回来不重播
let entered = false;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
type Shown = Pick<Profile, 'current' | 'took'>;
const shownOf = (p: Profile): Shown => ({ current: p.current, took: p.took });

export function Home() {
  const acctNow = useAccount();
  const signedInNow = !!acctNow.email && !acctNow.expired;
  const live = useProfile();
  const nav = useNav();
  const sheet = useSheet();
  const covered = useCovered();
  const today = todayLocal();
  // 走到下一大站时，资料已经改好了，但先不换：线流进终点、盖章、旧票滑走，新票再进来
  const shown = useRef<Shown>(shownOf(live)), [, redraw] = useReducer((x: number) => x + 1, 0), fresh = useRef(false), said = useRef<Arrival | null>(null), pop = useRef(false);
  const going = live.current !== shown.current.current;
  if (!going) shown.current = shownOf(live);
  const p: Profile = going ? { ...live, ...shown.current } : live;

  const school = schoolById(p.school);
  const list = visibleStations(p);
  const s = stationById(p.current);
  const pos = list.findIndex((x) => x.id === s.id);
  const cd = countdownFor(p, s.id, today);
  // 工具里填过日期之后，快到期的东西在这里提醒
  const allAlerts = docAlerts(p, today);
  const un = p.docs?.eadStart && p.current >= 6 ? unemployment(p.docs.eadStart, p.docs.eadEnd, p.jobs ?? [], today, unemploymentLimit(p)) : null;
  // 示例数据里没有证件日期，给两个示例数字，让人看得出这一排平时长什么样（按今天往后推，永远不会过期）。
  // 只在显示时加，不写进资料里，所以不会混进用户自己的数据。
  const tiles = myTiles(p.demo ? { ...p, docs: { passport: addMonths(today, 26), travelSig: addMonths(today, -8) } } : p, today);
  // 方块里已经显示的，下面的提醒就不再重复
  const inTiles = new Set(tiles.map((t) => t.key));
  const alerts = allAlerts.filter((a) => !inTiles.has(a.key));
  // 到日子了就先问这一句：计划里的排前面，没有再轮到小路线自己要问的
  const sr = smallRoute(p, today), step = sr.steps[sr.at], over = sr.at === sr.steps.length && !!sr.next.last;
  const rows = planRows(p, today), due = dueRows(rows, today), nx = nextRow(rows, today);
  const own = !p.demo && !due.length && !going ? smallAsk(p, today) : null;
  // 正在申请的：这两周有没有事，打开就看得到
  const applying = p.grad?.length && !activeEvents(p, today).find((x) => x.id === 'apply')?.over ? headOf(p, today) : null;
  const unWarn = !inTiles.has('un') && un && un.phase === 'running' && !un.employedToday && un.left <= 30 ? un : null;
  // 交了 I-765 以后，票上写的是等到哪了。5 是申请 OPT，7 是延期
  const filed = s.id === 5 ? hasFiled(p) : s.id === 7 && p.app?.kind === 'stem' && !!p.app.steps.filed, app = filed ? appSteps(p, s.id === 5 ? 'opt' : 'stem') : {};
  const passed = filed && sr.steps.some((x) => x.key === 'approved' && x.done !== undefined);

  const root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLButtonElement>(null), lift = useRef<HTMLDivElement>(null), seal = useRef<SVGSVGElement>(null);
  const [mark, setMark] = useState('');
  const intro = useRef(!entered).current;
  // 一打开就已经走完的：章直接在票上；刚走完的，章要落下来
  const ended = useRef(over).current;
  useTilt(ticket);

  useEffect(() => {
    if (entered) return;
    entered = true;
    if (root.current) rise(root.current.querySelectorAll('.rise'));
    const t = setTimeout(() => ticket.current && sweep(ticket.current), 620);
    return () => clearTimeout(t);
  }, []);

  /** 回到最上面看票，章落下来 */
  const land = async (dead: () => boolean) => {
    const sc = root.current, el = lift.current;
    if (!sc || !el) return;
    if (sc.scrollTop > 8) { sc.scrollTo({ top: 0, behavior: 'smooth' }); await wait(480); }
    if (dead() || !seal.current) return;
    await landSeal(seal.current, el);
    SFX.thump();
    haptic(2);
  };

  // 换到了新的一站
  useEffect(() => {
    if (!going) return;
    const el = lift.current, sc = root.current, ink = seal.current, forward = live.current > shown.current.current;
    said.current = takeArrival() ?? said.current;
    const say = () => { if (said.current) showToast(said.current.say); said.current = null; };
    const swap = () => { shown.current = shownOf(getProfile()); fresh.current = true; };
    // 看不见、或者不是在首页上办完的：直接换，看得见的时候票弹一下
    if (covered || REDUCED || !el || !sc || (forward && !said.current)) { swap(); pop.current = !REDUCED; say(); redraw(); return; }
    let dead = false;
    const run = async () => {
      if (forward) {
        setMark(said.current!.seal);
        // 等线流进终点
        await wait(420);
        if (dead) return;
        SFX.chime();
        haptic(2);
        await wait(460);
        if (dead) return;
        await land(() => dead);
        await wait(620);
        if (dead) return;
      } else if (sc.scrollTop > 8) sc.scrollTo({ top: 0, behavior: 'smooth' });
      const dir = forward ? 1 : -1;
      await tween(el, [{ transform: 'none' }, { transform: `translateX(${-116 * dir}%) rotate(${-5 * dir}deg)` }], { duration: 280, easing: 'cubic-bezier(.5,0,.8,.4)' }).finished.catch(() => {});
      if (dead) return;
      flushSync(() => { swap(); setMark(''); redraw(); });
      if (ink) ink.style.opacity = '';
      el.getAnimations().forEach((a) => a.cancel());
      spring(el, (q) => ({ transform: `translateX(${mix(112 * dir, 0, q)}%) rotate(${mix(4 * dir, 0, q)}deg)` }), { stiffness: 190, damping: 22 });
      if (forward) { SFX.chime(); haptic(2); }
      say();
    };
    void run();
    return () => { dead = true; el.getAnimations().forEach((a) => a.cancel()); if (ink) { ink.getAnimations().forEach((a) => a.cancel()); ink.style.opacity = ''; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.current, covered]);

  // 在别的页面里换的站：回到这里，票弹一下、光扫过一次
  useEffect(() => {
    if (!pop.current || covered) return;
    pop.current = false;
    const t = setTimeout(() => {
      if (REDUCED || !lift.current || !ticket.current) return;
      spring(lift.current, (q) => ({ transform: `scale(${mix(0.94, 1, q)})` }), { stiffness: 260, damping: 14 });
      sweep(ticket.current);
    }, 380);
    return () => clearTimeout(t);
  });

  // 最后一站也走完了：票不换，章盖上去就留在那里
  useEffect(() => {
    setPlayer((a) => { void (async () => { setMark(a.seal); if (!REDUCED) { await wait(420); SFX.chime(); haptic(2); await wait(460); } await land(() => false); showToast(a.say); })(); });
    return () => setPlayer(null);
  }, []);

  // 撤销了、退回去了：章也收走
  useEffect(() => { if (!over && !going && seal.current) seal.current.style.opacity = ''; }, [over, going]);

  // 问话的卡片答完就收起：下面几块从原来的位置滑上来
  const ask = useRef<HTMLDivElement>(null), askH = useRef(0);
  useLayoutEffect(() => {
    const h = ask.current ? ask.current.offsetHeight + 12 : 0, gone = h === 0 ? askH.current : 0;
    askH.current = h;
    if (covered || !gone || REDUCED) return;
    for (let el = lift.current?.nextElementSibling; el; el = el.nextElementSibling) spring(el, (q) => ({ transform: `translateY(${mix(gone, 0, q)}px)` }), { stiffness: 230, damping: 27 });
  });
  // 最上面问的那一步，答了就是小路线上的那一步：由它来记，线会接着往下走
  const yesOwn = () => { if (own) { SFX.tick(); haptic(); tapSmall(own.key, today); } };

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
                <span className="chip chip-primary">{over ? '走完了' : '办理中'}</span>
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
              ) : over ? (
                <span className="wide"><small>一路走完了</small><b className="stub-text">{sr.steps[sr.steps.length - 1].did}</b></span>
              ) : filed ? (
                <span className="wide"><small>{passed ? '已批准' : '已递交'}</small><b className="stub-text">{passed ? `${app.approved ? `${fmtShortCN(app.approved)}批准` : '批准了'}，等 EAD 卡寄到` : app.filed ? `${fmtShortCN(app.filed)}递交，在等审批` : '在等审批'}</b></span>
              ) : (
                <span className="wide"><small>要注意的时间</small><b className="stub-text">{s.deadline}</b></span>
              )}
            </span>
            <Seal ref={seal} text={over ? FINISH[s.id].seal : mark} date={today} size={116} className={'on-ticket home-seal' + (ended && over && !mark ? ' is-set' : '')} />
          </button>
        </div>

        {due.length > 0 ? <div className="rise" ref={ask}><AskCard row={due[0]} more={due.length - 1} place="top" /></div>
          : own && <div className="rise" ref={ask}><SmallAskCard x={own} onYes={yesOwn} /></div>}

        <div className="rise">
          <Section title="我的情况" right={<span className="count">{signedInNow ? '只有你能看' : '只存在这台手机上'}</span>}>
            <div className="my-tiles">
              {tiles.map((t) => (
                <button key={t.key} className={'my-tile pressable is-' + t.tone + (/^\D{3,}$/.test(t.value) ? ' is-word' : '')} onClick={() => nav.push(t.to)}>
                  <small>{t.label}</small>
                  <span><b>{t.value}</b>{t.unit && <i>{t.unit}</i>}</span>
                  <em>{t.note}</em>
                </button>
              ))}
            </div>
          </Section>
        </div>

        {/* 已经在“毕业后升学”那一站的，小路线第一步自己有“去选学校” */}
        {!p.demo && (applying || (p.path?.after === 'study' && p.current !== STUDY_STATION)) && (
          <button className="card pad ask-card rise pressable" onClick={() => nav.push({ name: 'grad' })}>
            <span><b>{applying ? `读研的申请：${applying.head}` : `毕业后接着读${p.path?.next === 'phd' ? '博士' : '硕士'}`}</b><small><Phrases text={applying ? applying.sub : p.path?.next === 'phd' ? '博士项目还没收进来。自己加上学校和截止日，到日子来提醒。' : '选好想申请的学校，截止日和要准备的材料就排好了。'} /></small></span>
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
          <SmallRoute key={p.current} p={p} today={today} fresh={fresh.current} asking={due.length > 0 ? sameStep(due[0], step) : !!own} onJump={() => sheet.open(<JumpSheet />, jumped, { short: true })} />
        </div>

        {nx && due.length === 0 && !sameStep(nx, step) && (
          <button className="plan-peek pressable rise" onClick={() => nav.push({ name: 'myplan' })}>
            <span><small>我的计划 · {daysBetween(today, nx.date!) <= 0 ? '现在就能做' : fmtDay(nx.date!, today)}</small><b><Phrases text={nx.title} /></b></span><Chevron />
          </button>
        )}

      </div>
    </div>
  );
}
