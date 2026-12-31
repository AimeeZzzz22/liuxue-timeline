// 选日子用的日历。不用手机自带的那个：在 iPhone 上点开年月选完、一点确定，它会整个关掉，回不到选日子那一步。
// 这里点标题换年月，点完月份就回到选日子；点了哪天就是哪天，不用再确认一遍。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { YEARS, addYM, clampYM, dayOk, makeYM, monthGrid, monthOk, startMonth, yearOk, yearPage, type Range } from '../lib/calgrid';
import { fmtCN, todayLocal } from '../lib/dates';
import { REDUCED } from '../lib/motion';
import { SFX, haptic } from '../lib/sound';
import { Back, Chevron } from './Icons';
import { useSheet } from './Sheet';

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

interface Props extends Range {
  value?: string;
  /** 还没选过时，先翻到哪一天的那个月 */
  start?: string;
  onPick: (iso: string) => void;
}

export function Calendar({ value, min, max, start, onPick }: Props) {
  const today = todayLocal(), r: Range = { min, max };
  const [ym, setYm] = useState(() => startMonth(r, today, value, start));
  const [view, setView] = useState<'day' | 'ym'>('day');
  const [sel, setSel] = useState(value);
  const [y, m] = ym.split('-').map(Number);
  const [from, setFrom] = useState(() => yearPage(r, today, y));

  // ---------- 左右滑着翻月：跟着手指走，松手时用弹簧停到最近的一个月 ----------
  const box = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null);
  const off = useRef(0), raf = useRef(0), slide = useRef(0), speed = useRef(0);
  const paint = () => { if (track.current) track.current.style.transform = `translate3d(calc(-33.3333% + ${off.current}px), 0, 0)`; };
  const settle = (v0 = 0) => {
    cancelAnimationFrame(raf.current);
    if (REDUCED) { off.current = 0; paint(); return; }
    let v = v0, last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(0.032, (t - last) / 1000);
      last = t;
      v += (-300 * off.current - 32 * v) * dt;
      off.current += v * dt;
      if (Math.abs(off.current) < 0.4 && Math.abs(v) < 6) { off.current = 0; paint(); return; }
      paint();
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const turn = (n: 1 | -1, v0 = 0) => {
    const next = addYM(ym, n);
    if (!monthOk(next, r)) { settle(v0); return; }
    slide.current = n;
    speed.current = v0;
    setYm(next);
  };
  // 月份已经换了，先把画面摆回换之前的位置，再滑过去：连着点几下也接得上
  useLayoutEffect(() => {
    const n = slide.current;
    slide.current = 0;
    if (!n) { cancelAnimationFrame(raf.current); off.current = 0; paint(); return; }
    off.current += n * (box.current?.offsetWidth ?? 0);
    paint();
    settle(speed.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ym, view]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const drag = useRef({ on: false, lock: false, x0: 0, y0: 0, base: 0, lx: 0, lt: 0, v: 0, moved: false });
  const onDown = (e: React.PointerEvent) => { drag.current = { on: true, lock: false, x0: e.clientX, y0: e.clientY, base: off.current, lx: e.clientX, lt: e.timeStamp, v: 0, moved: false }; };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.on) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { d.on = false; return; }
      d.lock = d.moved = true;
      cancelAnimationFrame(raf.current);
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
    const n = dx < 0 ? 1 : -1, edge = !monthOk(addYM(ym, n), r);
    off.current = d.base + (edge ? Math.sign(dx) * Math.pow(Math.abs(dx), 0.7) : dx);
    paint();
    if (e.timeStamp > d.lt) d.v = (e.clientX - d.lx) / (e.timeStamp - d.lt);
    d.lx = e.clientX;
    d.lt = e.timeStamp;
  };
  const onUp = () => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    if (!d.lock) return;
    const w = box.current?.offsetWidth ?? 1, go = Math.abs(off.current) > w * 0.28 || Math.abs(d.v) > 0.35;
    if (go && off.current) turn(off.current < 0 ? 1 : -1, d.v * 1000); else settle(d.v * 1000);
  };

  const tapDay = (d: string) => {
    if (drag.current.moved) { drag.current.moved = false; return; }
    setSel(d);
    SFX.tick();
    haptic();
    // 让人看到选中了哪一天，再往下走
    setTimeout(() => onPick(d), REDUCED ? 0 : 160);
  };
  const tapYear = (n: number) => { setYm(clampYM(makeYM(n, m), r)); SFX.tick(); haptic(); };
  const tapMonth = (n: number) => { setYm(makeYM(y, n)); setView('day'); SFX.tick(); haptic(); };
  const toYM = () => { setFrom(yearPage(r, today, y)); setView('ym'); };

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className={'cal-title pressable' + (view === 'ym' ? ' is-open' : '')} aria-expanded={view === 'ym'} aria-label={`${y} 年 ${m} 月，${view === 'ym' ? '回到选日子' : '换年份和月份'}`} onClick={() => (view === 'ym' ? setView('day') : toYM())}>
          <span>{y} 年 {m} 月</span><i aria-hidden="true"><Chevron /></i>
        </button>
        {view === 'day' ? (
          <span className="cal-turn">
            <button type="button" className="pressable" aria-label="上一个月" disabled={!monthOk(addYM(ym, -1), r)} onClick={() => turn(-1)}><Back /></button>
            <button type="button" className="pressable" aria-label="下一个月" disabled={!monthOk(addYM(ym, 1), r)} onClick={() => turn(1)}><Chevron /></button>
          </span>
        ) : <button type="button" className="cal-ok pressable" onClick={() => setView('day')}>去选日子</button>}
      </div>

      {view === 'day' ? (
        <div className="cal-days" key="day">
          <div className="cal-week" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
          <div className="cal-view" ref={box} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <div className="cal-track" ref={track}>
              {[-1, 0, 1].map((k) => {
                const mm = addYM(ym, k), here = k === 0;
                return (
                  <div key={mm} className="cal-month" aria-hidden={!here}>
                    {monthGrid(mm).map((d, i) => d
                      ? <button type="button" key={d} tabIndex={here ? 0 : -1} disabled={!dayOk(d, r)} aria-pressed={sel === d} aria-label={`${fmtCN(d)}，星期${WEEK[i % 7]}${d === today ? '，今天' : ''}`} className={(sel === d ? 'is-on' : '') + (d === today ? ' is-today' : '')} onClick={() => tapDay(d)}><span>{Number(d.slice(8))}</span></button>
                      : <i key={'x' + i} aria-hidden="true" />)}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="cal-ym" key="ym">
          <div className="cal-label"><span>先点年份</span>
            <span className="cal-turn is-small">
              <button type="button" className="pressable" aria-label="更早的年份" disabled={!yearOk(from - 1, r)} onClick={() => setFrom(from - YEARS)}><Back /></button>
              <button type="button" className="pressable" aria-label="更晚的年份" disabled={!yearOk(from + YEARS, r)} onClick={() => setFrom(from + YEARS)}><Chevron /></button>
            </span>
          </div>
          <div className="cal-grid">{Array.from({ length: YEARS }, (_, i) => from + i).map((n) => <button type="button" key={n} className={'pressable' + (n === y ? ' is-on' : '')} aria-pressed={n === y} disabled={!yearOk(n, r)} onClick={() => tapYear(n)}>{n}</button>)}</div>
          <div className="cal-label"><span>再点月份，就回到选日子</span></div>
          <div className="cal-grid">{MONTHS.map((n) => <button type="button" key={n} className={'pressable' + (n === m ? ' is-on' : '')} aria-pressed={n === m} disabled={!monthOk(makeYM(y, n), r)} onClick={() => tapMonth(n)}>{n} 月</button>)}</div>
        </div>
      )}
    </div>
  );
}

interface FieldProps extends Range {
  label: string;
  value?: string;
  start?: string;
  onChange: (v: string | undefined) => void;
  /** 可以不填的日子，给一个“清掉” */
  clear?: boolean;
}

/** 从底部升起来的日历：点一天就选好、收起 */
function DaySheet({ label, value, min, max, start, onChange, clear }: FieldProps) {
  const sheet = useSheet();
  return (
    <div className="ask-sheet cal-sheet">
      <div className="cal-sheet-head"><b>{label}</b>{clear && value && <button type="button" className="text-btn pressable" onClick={() => { onChange(undefined); sheet.close(); }}>清掉</button>}</div>
      <Calendar value={value} min={min} max={max} start={start} onPick={(d) => { onChange(d); sheet.close(); }} />
    </div>
  );
}

/** 表单里的一个日期：看起来是一栏，点开是上面那个日历 */
export function DateInput(props: FieldProps) {
  const sheet = useSheet(), { label, value } = props;
  return (
    <button type="button" className={'date-btn pressable' + (value ? '' : ' is-empty')} aria-label={`${label}：${value ? fmtCN(value) : '还没填'}`} onClick={() => sheet.open(<DaySheet {...props} />, undefined, { short: true })}>
      <span>{value ? fmtCN(value) : '选一天'}</span><i aria-hidden="true"><Chevron /></i>
    </button>
  );
}
