// 首页上的小路线：这一站里一步一步办什么。办完一步点一下，线往下走一截；走完最后一步，线流进下一大站。
// 点圆圈走到那一步，点名字看说明，和“完整路线”那一页一样。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SMALL_DO } from '../content/doit';
import { schoolById } from '../content/schools';
import { fmtShortCN, todayLocal, toUTC } from '../lib/dates';
import type { Answers, Row } from '../lib/events';
import { REDUCED, clamp, mix, revealIn, spring } from '../lib/motion';
import { backTo, gotIntern, jumpTo, laterSmall, missedDraw, tapSmall } from '../lib/plan';
import { visibleStations } from '../lib/progress';
import { canBack, canJump, rowText, smallRoute, type SmallLink, type SmallStep } from '../lib/small';
import { SFX, haptic } from '../lib/sound';
import { getProfile, type Profile } from '../lib/store';
import { goToStation } from '../lib/move';
import { useNav } from '../nav';
import { AskBody } from './AskCard';
import { OtherDay } from './DatePick';
import { Chevron } from './Icons';
import { Phrases } from './Phrases';

/** 从原来的地方滑过去。差得太远的（收起一整个日历）只滑最后一段 */
const slide = (e: Element, dy: number) => { const d = clamp(dy, -120, 120); spring(e, (q) => ({ transform: `translateY(${mix(d, 0, q)}px)` }), { stiffness: 230, damping: 26 }); };
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, REDUCED ? 0 : ms));

interface Props {
  p: Profile;
  today: string;
  /** 最上面正在问的就是现在这一步：这里的按钮还在，只是不抢眼。滑到这里的人不用再翻回去 */
  asking: boolean;
  /** 刚换到这一站：一行一行落位 */
  fresh: boolean;
  /** 其实已经走到更后面了 */
  onJump: () => void;
}

export function SmallRoute({ p, today, asking, fresh, onJump }: Props) {
  const nav = useNav(), r = smallRoute(p, today), n = r.steps.length, list = visibleStations(p);
  // hit：刚点了，正在画勾；more：点了以后还要多问一句；peek：点了名字，在看说明
  const [hit, setHit] = useState<string | null>(null), [more, setMore] = useState<'yes' | 'intern' | null>(null), [peek, setPeek] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null), flow = useRef<HTMLElement>(null), tops = useRef<Map<string, number> | null>(null), was = useRef({ at: r.at, h: 0 });

  const rows = (): HTMLElement[] => [...(box.current?.querySelectorAll<HTMLElement>('.sr-row') ?? [])];
  const mid = (e: HTMLElement): number => e.offsetTop + (e.querySelector<HTMLElement>('.sr-dot')?.offsetHeight ?? 0) / 2;
  /** 动手之前记下每一行在哪，换完好滑过去 */
  const remember = () => { tops.current = new Map(rows().map((e) => [e.dataset.k!, e.offsetTop])); };

  // 线走到现在这一步；行的位置变了，从原来的地方滑过去
  const shape = `${r.at}|${r.steps.map((x) => x.key).join()}|${peek ?? ''}|${more ?? ''}`;
  useLayoutEffect(() => {
    const xs = rows(), line = flow.current, old = tops.current, before = was.current;
    if (!line || !xs.length) return;
    const h = Math.max(0, mid(xs[r.at]) - mid(xs[0]));
    line.style.height = `${h}px`;
    was.current = { at: r.at, h };
    tops.current = new Map(xs.map((e) => [e.dataset.k!, e.offsetTop]));
    if (REDUCED || !old) return;
    if (Math.abs(before.h - h) > 1) spring(line, (q) => ({ height: `${Math.max(0, mix(before.h, h, q))}px` }), { stiffness: 200, damping: 24 });
    xs.forEach((e) => {
      const y = old.get(e.dataset.k!);
      if (y === undefined) spring(e, (q) => ({ opacity: clamp(q * 1.5, 0, 1), transform: `translateY(${mix(14, 0, q)}px)` }), { stiffness: 230, damping: 25 });
      else if (y !== e.offsetTop) slide(e, y - e.offsetTop);
    });
    // 卡片变高变矮，下面的两行字也跟着滑，不跳
    const grew = (old.get('end') ?? 0) - xs[n].offsetTop;
    if (grew) for (let e = box.current?.nextElementSibling; e; e = e.nextElementSibling) slide(e, grew);
    if (before.at === r.at) return;
    const now = xs[r.at], dot = now.querySelector('.sr-dot i'), text = now.querySelector('.sr-more');
    if (r.at === n) { if (dot) spring(dot, (q) => ({ transform: `scale(${mix(1.6, 1, q)})` }), { stiffness: 380, damping: 12, delay: 260 }); return; }
    if (dot) spring(dot, (q) => ({ transform: `scale(${mix(0.5, 1, q)})` }), { stiffness: 420, damping: 16, delay: 60 });
    if (text) spring(text, (q) => ({ opacity: clamp(q * 1.4, 0, 1), transform: `translateY(${mix(-10, 0, q)}px)` }), { stiffness: 230, damping: 26, delay: 90 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape]);

  // 换到这一站：一行一行落位
  useEffect(() => {
    if (fresh && !REDUCED) rows().forEach((e, i) => spring(e, (q) => ({ opacity: clamp(q * 1.5, 0, 1), transform: `translateY(${mix(16, 0, q)}px)` }), { stiffness: 230, damping: 25, delay: 120 + i * 45 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 多问的那一句可能在屏幕外面：滚上来一点
  useEffect(() => {
    if (!more && !peek) return;
    const t = setTimeout(() => { const e = box.current?.querySelector(peek ? '.sr-peek' : '.sr-more'); if (e) revealIn(e); }, 60);
    return () => clearTimeout(t);
  }, [more, peek]);

  /** 先把勾画出来，再往下走 */
  const mark = async (x: SmallStep, on: string, extra?: Answers) => {
    if (hit) return;
    setHit(x.key);
    SFX.tick();
    haptic();
    await wait(340);
    remember();
    setHit(null);
    setMore(null);
    setPeek(null);
    tapSmall(x.key, on, extra);
  };
  const yes = (x: SmallStep) => { if (hit) return; if (x.more) { remember(); setPeek(null); setMore('yes'); SFX.tick(); } else void mark(x, todayLocal()); };
  const toggle = (key: string) => { remember(); setPeek(peek === key ? null : key); SFX.untick(); };
  const go = (x: SmallStep, i: number) => {
    if (hit) return;
    remember();
    setMore(null);
    setPeek(null);
    if (i < r.at) backTo(x); else { jumpTo(x.key); SFX.tick(); haptic(); }
  };
  const link = (l: SmallLink) => { if (l.to) nav.push(l.to); else { remember(); setPeek(null); setMore('intern'); SFX.tick(); } };

  return (
    <section>
      <div className="section-head"><h2>这一站的小路线</h2><span className="count">{r.at < n ? `第 ${r.at + 1} 步，共 ${n} 步` : '都走完了'}</span></div>
      <div className="card sr" ref={box}>
        <i className="sr-rail" aria-hidden="true" /><i className="sr-flow" ref={flow} aria-hidden="true" />
        {r.steps.map((x, i) => {
          const st = i < r.at ? 'done' : i === r.at ? 'now' : 'next', name = st === 'done' ? x.did : x.now;
          const can = st === 'done' ? canBack(r, i) : canJump(r, i), open = peek === x.key;
          return (
            <div key={x.key} data-k={x.key} className={`sr-row is-${st}${hit === x.key ? ' is-hit' : ''}`}>
              <button className="sr-dot" disabled={st === 'now' ? !!x.off : !can} aria-label={st === 'now' ? `${x.now}：${x.yes}` : st === 'done' ? `退回到这一步：${x.now}` : `走到这一步：${x.now}`} onClick={() => (st === 'now' ? yes(x) : go(x, i))}>
                <i /><svg aria-hidden="true" width="28" height="28" viewBox="0 0 34 34" fill="none"><path pathLength="1" d="M10 17.600l4.900 4.900 9.200-10" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <div className="sr-text">
                {st === 'now' ? (
                  <>
                    <div className="sr-name"><b><Phrases text={name} /></b><button className="sr-how pressable" onClick={() => { const to = SMALL_DO[`${r.id}.${x.key}`]; nav.push(to ? { name: 'do', id: to[0], key: to[1] } : { name: 'detail', id: r.id }); }}>怎么办<Chevron /></button></div>
                    <div className="sr-more">
                      <p className={x.hot ? 'is-hot' : undefined}><Phrases text={x.note} /></p>
                      {more ? (
                        <More x={x} p={p} intern={more === 'intern'} onMark={(on, extra) => { if (more === 'intern') { setMore(null); gotIntern(extra?.start ?? 'tbd'); } else void mark(x, on, extra); }} onBack={() => { remember(); setMore(null); }} />
                      ) : (
                        <>
                          {!x.off && (
                            <div className={x.no ? 'two-btn' : undefined}>
                              <button className={(x.wait || asking ? 'outline' : 'primary') + ' pressable'} onClick={() => yes(x)}>{x.yes}</button>
                              {x.no && <button className="outline pressable" onClick={() => { remember(); missedDraw(); }}>{x.no}</button>}
                            </div>
                          )}
                          {x.links && <div className="ev-chips">{x.links.map((l) => <button key={l.label} className="pressable" onClick={() => link(l)}>{l.label}</button>)}</div>}
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <button className="sr-name" aria-expanded={open} onClick={() => toggle(x.key)}><b><Phrases text={name} /></b>{x.when && <small>{x.when}</small>}</button>
                    {open && (
                      <div className="sr-peek">
                        {x.note && <p><Phrases text={x.note} /></p>}
                        {can && <button className="text-btn left pressable" onClick={() => go(x, i)}>{st === 'done' ? '退回到这一步' : '已经走到这一步了'}</button>}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        {/* 终点：下一大站。整站都走完了却还停在这里的（退回来看的），从这里往前走 */}
        <div data-k="end" className={'sr-row is-end' + (r.at === n ? ' is-in' : '')}>
          <span className="sr-dot"><i /></span>
          <div className="sr-text">
            <button className="sr-name" disabled={!r.next.id} onClick={() => r.next.id && nav.push({ name: 'detail', id: r.next.id })}><b><Phrases text={r.next.name} /></b><small>{r.next.last ? '终点' : '下一大站'}</small></button>
            {r.at === n && r.next.id && p.current === getProfile().current && <button className="primary pressable" onClick={() => goToStation(r.next.id!, 'top', { onHome: true })}>去这一站</button>}
            {r.at === n && r.id === 9 && <div className="sr-more"><p><Phrases text="要换一张新票，到“我的”里改毕业日期和路线。" /></p></div>}
          </div>
        </div>
      </div>
      <p className="route-tip"><span><i aria-hidden="true" />点圆圈，走到那一步</span><span>点名字，看说明</span></p>
      <div className="sr-links"><button className="link pressable" onClick={() => nav.push({ name: 'route' })}>查看全部 {list.length} 站</button>{!r.next.last && <button className="link pressable" onClick={onJump}>其实已经走到更后面了</button>}</div>
    </section>
  );
}

/** 点了以后多问的那一句，就在原地问 */
function More({ x, p, intern, onMark, onBack }: { x: SmallStep; p: Profile; intern: boolean; onMark: (on: string, extra?: Answers) => void; onBack: () => void }) {
  const today = todayLocal(), kind = intern ? 'begin' : x.more;
  const back = <button className="text-btn pressable" onClick={onBack}>先不记</button>;
  if (kind === 'where') return (
    <div className="ask-stage is-next">
      <b className="ask-q">去哪读？</b>
      <div className="two-btn"><button className="outline pressable" onClick={() => onMark(today, { where: 'stay' })}>留在{p.school === 'uiuc' ? ' UIUC' : '本校'}</button><button className="outline pressable" onClick={() => onMark(today, { where: 'move' })}>换学校</button></div>
      {back}
    </div>
  );
  if (kind === 'begin') {
    const term = (schoolById(p.school).termStarts ?? []).find((d) => toUTC(d) > toUTC(today) && toUTC(d) < toUTC(p.programEnd));
    return (
      <div className="ask-stage is-next">
        <b className="ask-q">哪天开始上班？</b>
        <div className="two-btn">{term && <button className="outline pressable" onClick={() => onMark(today, { start: term })}>{fmtShortCN(term)}开学</button>}<button className="outline pressable" onClick={() => onMark(today, { start: 'tbd' })}>还没定</button></div>
        <OtherDay label="选个日子" field={{ key: 'start', label: '第一天', min: today, max: p.programEnd }} onPick={(v) => onMark(today, { start: v })} />
        {back}
      </div>
    );
  }
  const row = { ...rowText(x), id: x.ev?.id ?? 'grad', tagName: '', saved: { a: {}, on: today }, ask: '' } as Row;
  return <><AskBody key={x.key} row={row} place="top" from={kind === 'card' ? 'card' : 'day'} onMark={onMark} />{back}</>;
}

/** 计划里没有、由小路线自己来问的那一句（可以办 OPT 了、公司登记了吗） */
export function SmallAskCard({ x, onYes }: { x: SmallStep; onYes: () => void }) {
  return (
    <div className="card pad ask-now">
      <span className="kicker">来问你一句</span>
      <div className="ask-stage">
        <b className="ask-q"><Phrases text={x.ask!.q} /></b>
        <div className="two-btn">
          <button className="primary pressable" onClick={onYes}>{x.yes.replace(/^开始办 OPT 了$/, '开始了')}</button>
          <button className="outline pressable" onClick={() => (x.no ? missedDraw() : laterSmall(x))}>{x.no ?? x.ask!.no}</button>
        </div>
        {x.no && <button className="text-btn pressable" onClick={() => laterSmall(x)}>{x.ask!.no}</button>}
      </div>
    </div>
  );
}
