// 爸妈首页上“孩子那边”的几张卡：什么时候打电话合适、这几天的天气、学校的日子。都是按学校所在的城市说的。
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { TermDay } from '../content/term';
import { addDays, fmtShortCN } from '../lib/dates';
import { clamp, mix, REDUCED } from '../lib/motion';
import { BANDS, bandSay, callThen, callWindow, dialFrom, dialHour, hm, kidHour, weekOf, type Day, type Mood } from '../lib/there';
import { WX_NAME, wxSay, type WxDay } from '../lib/weather';
import { WxIcon, type WxNow } from './Sky';

// ---------- 拖动条 ----------
/** 半小时一格；最右边停在最后一格，再过去就绕回最左边了 */
const LAST = 23.5, snap = (x: number): number => Math.min(LAST, Math.round(x * 2) / 2);
export interface Dial {
  /** 圆点离最左边几个小时；null 是现在 */
  pos: number | null;
  /** 拖着走 */
  set: (x: number) => void;
  /** 轻点一下、或者回到现在：滑过去，上面的天色跟着一路变 */
  glide: (to: number | null) => void;
}
/** now：现在这一刻，圆点该在第几个小时 */
export function useDial(now: number): Dial {
  const [pos, setPos] = useState<number | null>(null), raf = useRef(0);
  const stop = (): void => cancelAnimationFrame(raf.current);
  const glide = (to: number | null): void => {
    stop();
    if (REDUCED) { setPos(to); return; }
    const a = pos ?? now, b = to ?? now, ms = 260 + 18 * Math.abs(b - a);
    let t0 = 0;
    const f = (t: number): void => {
      t0 ||= t;
      const k = (t - t0) / ms;
      if (k >= 1) { setPos(to); return; }
      setPos(mix(a, b, 1 - (1 - k) ** 3));
      raf.current = requestAnimationFrame(f);
    };
    raf.current = requestAnimationFrame(f);
  };
  // 切出去再回来，看到的一定是现在，不是上次拖到的钟点
  useEffect(() => {
    const f = (): void => { if (document.hidden) { cancelAnimationFrame(raf.current); setPos(null); } };
    document.addEventListener('visibilitychange', f);
    return () => { cancelAnimationFrame(raf.current); document.removeEventListener('visibilitychange', f); };
  }, []);
  return { pos, set: (x) => { stop(); setPos(x); }, glide };
}

/** 两种说法放在同一个格子里，只露一个：换来换去，下面的东西不会动 */
function Both({ on, a, b }: { on: boolean; a: ReactNode; b: ReactNode }) {
  return <div className="ph-both"><div className={on ? 'is-off' : ''}>{a}</div><div className={on ? '' : 'is-off'}>{b}</div></div>;
}

/** 按住圆点拖、按哪一段都行；竖着滑是滚页面，不算 */
function Track({ dial, now, gap, here }: { dial: Dial; now: number; gap: number; here: string }) {
  const box = useRef<HTMLDivElement>(null), d = useRef<{ id: number; x: number; /** 手指离圆点中心多远：按住圆点时不让它跳 */ off: number; on: boolean } | null>(null), [held, setHeld] = useState(false);
  const x = dial.pos ?? now, mine = dialHour(snap(x), gap);
  const hourOf = (px: number): number => { const r = box.current!.getBoundingClientRect(); return clamp(((px - r.left) / r.width) * 24, 0, LAST); };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button || !e.isPrimary) return;
    const r = box.current!.getBoundingClientRect(), dot = r.left + (x / 24) * r.width, near = Math.abs(e.clientX - dot) <= 28;
    d.current = { id: e.pointerId, x: e.clientX, off: near ? e.clientX - dot : 0, on: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const s = d.current;
    if (!s || s.id !== e.pointerId) return;
    if (!s.on) {
      if (Math.abs(e.clientX - s.x) < 4) return;
      s.on = true; setHeld(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    dial.set(hourOf(e.clientX - s.off));
  };
  const up = (e: PointerEvent<HTMLDivElement>): void => {
    const s = d.current;
    if (!s || s.id !== e.pointerId) return;
    d.current = null; setHeld(false);
    if (s.on) dial.set(snap(hourOf(e.clientX - s.off)));
    else if (!s.off) dial.glide(snap(hourOf(e.clientX)));
  };
  const drop = (): void => { if (d.current?.on) dial.set(snap(x)); d.current = null; setHeld(false); };
  return (
    <div className={'ph-dial' + (held ? ' is-held' : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={drop}>
      <div ref={box} className="ph-track" aria-hidden="true">{BANDS.map((b) => <i key={b.mood} className={'is-' + b.mood} style={{ width: `${(b.h / 24) * 100}%` }} />)}</div>
      <input type="range" min={0} max={47} step={1} value={Math.round(snap(x) * 2)} onChange={(e) => dial.set(Number(e.target.value) / 2)} aria-label={`${here}几点`} aria-valuetext={`${here} ${hm(mine)}，那边 ${hm(kidHour(mine, gap))}`} />
      <i className="ph-dot" aria-hidden="true" style={{ left: `${(x / 24) * 100}%` }} />
    </div>
  );
}

/** after：卡片最下面接着放的那一行（联系不上孩子） */
export function CallCard({ dial, now, gap, here, day, after }: { dial: Dial; now: number; gap: number; here: string; day: Day; after?: ReactNode }) {
  const moved = dial.pos !== null, from = dialFrom(gap), mine = dialHour(snap(dial.pos ?? now), gap), h = kidHour(mine, gap);
  const name: Record<Mood, string> = { free: '最合适', sleep: '在睡觉', busy: day === 'off' ? '白天' : day === 'work' ? '上班' : '上课' };
  let at = from;
  return (
    <div className="ph-card rise">
      <h2>什么时候打电话合适？</h2>
      <div className="ph-call">
        <Both on={moved} a={<b>{callWindow(gap, here)}</b>} b={<b>{callThen(h, day)}</b>} />
        <Both on={moved} a={<span className="ph-mut">差 {Math.abs(gap)} 个小时。<span className="ph">拖圆点，看别的钟点。</span></span>} b={<span className="ph-mut">{here} {hm(mine)}，那边 {hm(h)}<button className="ph-back" tabIndex={moved ? 0 : -1} onClick={() => dial.glide(null)}>回到现在</button></span>} />
      </div>
      <div>
        <Track dial={dial} now={now} gap={gap} here={here} />
        <div className="ph-track-n" aria-hidden="true">{BANDS.map((b) => { const f = at; at = (at + b.h) % 24; return <span key={b.mood} style={{ width: `${(b.h / 24) * 100}%` }}>{name[b.mood]}<small>{bandSay(f, b.h)}</small></span>; })}</div>
      </div>
      {after}
    </div>
  );
}

// ---------- 天气 ----------
/** 还没取到的时候先把位置占好，取到了不会把下面的顶下去 */
export function WeatherCard({ city, today, wx }: { city: string; today: string; wx: WxNow }) {
  if (wx.state === 'off') return null;
  const ok = wx.state === 'ok', wait = wx.state === 'wait';
  const days: WxDay[] = ok ? wx.days : [0, 1, 2, 3, 4].map((i) => ({ date: addDays(today, i), wx: 'part', ...(wait ? { hi: 0, lo: 0 } : {}) }));
  return (
    <div className="ph-card rise">
      <h2>{city}这几天的天气</h2>
      <div className={'ph-wx' + (ok ? '' : wait ? ' is-wait' : ' is-none')} aria-hidden={!ok}>{days.map((d) => <div key={d.date}><small>{d.date === today ? '今天' : d.date === addDays(today, 1) ? '明天' : weekOf(d.date)}</small><WxIcon wx={d.wx} /><b>{d.hi !== undefined ? `${d.hi}°` : '–'}</b><small>{d.lo !== undefined ? `${d.lo}°` : '–'}</small><small>{WX_NAME[d.wx]}</small></div>)}</div>
      <b className="ph-wx-say" role="status">{ok ? wxSay(wx.days, today) : wait ? '正在看那边的天气…' : '现在取不到那边的天气。'}</b>
      <span className="ph-src">上面最高，下面最低 · <span className="ph">来自美国国家气象局</span></span>
    </div>
  );
}

// ---------- 学校的日子 ----------
/** 每个日子点开，说的是和爸妈有什么关系 */
export function TermDays({ days, today }: { days: TermDay[]; today: string }) {
  const [open, setOpen] = useState('');
  return (
    <div className="ph-days">
      {days.map((d) => (
        <div key={d.date} className={(open === d.date ? 'is-open' : '') + (d.date < today ? ' is-past' : '')}>
          <button aria-expanded={open === d.date} onClick={() => setOpen(open === d.date ? '' : d.date)}><span className="d">{fmtShortCN(d.date)}</span><b>{d.name}</b><svg className="fold-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
          <div className="fold-body" aria-hidden={open !== d.date}><div><p>{d.why}</p></div></div>
        </div>
      ))}
    </div>
  );
}
