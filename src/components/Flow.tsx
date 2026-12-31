// 读研读博的那张图。左边是最近两周，放大；右边是以后几个月，压小。左右滑是往后看，松手停在那儿，点“回到今天”回来。
// 每一行的日子由 lib/flow.ts 算好，这里只管画在哪。位置跟着手指每一帧都在变，所以直接改元素的样式，不走重新渲染。
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { addDays, daysBetween, fmtShortCN } from '../lib/dates';
import { countIn, type FlowData, type Lane } from '../lib/flow';
import { NEAR } from '../lib/grad';
import { REDUCED, clamp, mix, spring } from '../lib/motion';

/** 先画这么多行，再多的点一下展开：不然选了十几个，后面的东西都看不到了 */
const FEW = 6;
const PAD = 16;
const PILL: Partial<Record<Lane['state'], string>> = { won: '录取', lost: '没录', miss: '没交' };
/** 这次打开 app 有没有演示过“能滑”。只演示一次 */
let hinted = false;

export function Flow({ data, count, free, today, onSend, onOpen }: { data: FlowData; count: number; /** 真的没事，不是只是没有要交的 */ free?: boolean; today: string; onSend: (id: number) => void; onOpen: (id: number) => void }) {
  const [all, setAll] = useState(false), [away, setAway] = useState(false);
  const lanes = all || data.lanes.length <= FEW + 1 ? data.lanes : data.lanes.slice(0, FEW);
  const box = useRef<HTMLDivElement>(null), title = useRef<HTMLElement>(null), chip = useRef<HTMLElement>(null);
  const width = useRef(0), off = useRef(0), raf = useRef(0), used = useRef(false), swallow = useRef(false), demo = useRef(false);
  /** 刚交的那一行，线画到了几成 */
  const drawn = useRef(new Map<number, number>());

  const at = useMemo(() => {
    const n = (d: string | undefined): number | undefined => (d ? daysBetween(today, d) : undefined);
    return new Map(data.lanes.map((x) => [x.id, { flag: n(x.flag), last: n(x.last), from: n(x.from), to: n(x.to) }]));
  }, [data, today]);
  const span = Math.max(NEAR + 1, daysBetween(today, data.end));
  const months = useMemo(() => {
    const out: { d: number; m: number }[] = [];
    for (let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) + 1; ; m++) {
      if (m > 12) { m = 1; y++; }
      const d = daysBetween(today, `${y}-${String(m).padStart(2, '0')}-01`);
      if (d > span) return out;
      out.push({ d, m });
    }
  }, [today, span]);

  // 每次渲染都换成最新的一份；事件和动画里只调用 paint.current
  const paint = useRef(() => {});
  paint.current = () => {
    const el = box.current, W = width.current;
    if (!el || !W) return;
    const R = W - PAD, half = Math.round(W * 0.42), edge = PAD + half, o = off.current, still = demo.current || Math.abs(o) < 0.5;
    const k2 = (R - edge) / (span - NEAR), X = (d: number): number => { const n = d - o; return n <= NEAR ? PAD + (n / NEAR) * half : edge + (n - NEAR) * k2; };
    el.style.setProperty('--zone', `${edge + 8}px`);

    const c = still ? count : countIn(data, today, Math.round(o));
    el.classList.toggle('is-hot', c > 0);
    if (title.current) title.current.textContent = still ? '这两周' : `${fmtShortCN(addDays(today, Math.round(o)))}起`;
    if (chip.current) chip.current.textContent = c ? `${c} 件` : still && !free ? '0 件' : '没事';

    // 月份：太挤的时候隔一个写一个
    const step = Math.max(1, Math.ceil(30 / (k2 * 30.4)));
    el.querySelectorAll<HTMLElement>('.fw-month').forEach((e, i) => {
      const x = X(months[i]?.d ?? 0), show = i % step === 0;
      e.style.transform = `translateX(${x}px)`;
      e.style.opacity = show ? String(clamp((x - edge - 9) / 8, 0, 1) * clamp((R - 20 - x) / 4, 0, 1)) : '0';
    });

    /** 小旗：近的写“还有几天”，靠着那天的左边；远的只写“截止”，压在那天上 */
    const flag = (e: HTMLElement, d: number, near: string, farText: string): void => {
      const n = d - o, close = Math.round(n) <= NEAR;
      e.classList.toggle('is-near', close);
      const text = still && close ? near : farText;
      if (e.textContent !== text) e.textContent = text;
      const w = e.offsetWidth, q = clamp((NEAR + 5 - n) / 5, 0, 1);
      e.style.transform = `translateX(${Math.max(PAD - (o / NEAR) * half, X(d) - w * (0.5 + 0.5 * q))}px)`;
    };
    const ask = el.querySelector<HTMLElement>('.fw-ask');
    if (ask && data.letters) { const d = daysBetween(today, data.letters.at); flag(ask, d, d <= 0 ? '现在就去问' : `${d} 天后去问`, '去问'); }

    el.querySelectorAll<HTMLElement>('.fw-lane[data-id]').forEach((row) => {
      const id = Number(row.dataset.id), q = at.get(id), x = lanes.find((l) => l.id === id);
      if (!q || !x) return;
      const [f, bar, wire, dot, last] = ['.fw-flag', '.fw-bar', '.fw-wire', '.fw-dot', '.fw-last'].map((s) => row.querySelector<HTMLElement>(s));
      const sent = x.state === 'wait' || x.state === 'open', now = X(0);
      if (f && q.flag !== undefined) flag(f, q.flag, x.state === 'over' ? '交了吗？' : q.flag === 0 ? (x.soft ? '今天交最好' : '今天截止') : `还有 ${q.flag} 天`, x.soft ? '最好交' : '截止');
      if (last && q.last !== undefined) { const l = X(q.last); last.style.transform = `translateX(${l}px)`; last.style.opacity = l > 0 && l < R + 2 ? '1' : '0'; }
      if (q.from === undefined || q.to === undefined) return;
      const a = Math.max(X(q.from), sent ? Math.max(now, 0) : 0), b = Math.min(X(q.to), R);
      if (bar) { bar.style.left = `${a}px`; bar.style.width = `${Math.max(10, b - a)}px`; bar.style.visibility = X(q.to) < 0 ? 'hidden' : ''; }
      if (dot) dot.style.transform = `translateX(${now}px)`;
      if (wire) {
        const s = X(q.flag ?? 0), p = drawn.current.get(id) ?? 1;
        const l = Math.max(0, sent ? mix(s, now, p) : s), r = sent ? mix(s, a, p) : a;
        wire.style.left = `${l}px`;
        wire.style.width = `${Math.max(0, r - l)}px`;
      }
    });
  };

  // 量宽度：转屏、换大字体之后重新画
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = (): void => { width.current = el.clientWidth; paint.current(); };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); };
  }, []);

  // 交了：从那天往两边画一条线，一头是今天，一头是出结果的日子。行变少、换位置：留下的滑过去
  const was = useRef(new Map<number, Lane['state']>()), tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    if (!width.current && box.current) width.current = box.current.clientWidth;
    const el = box.current, before = was.current, old = tops.current, rows = [...(el?.querySelectorAll<HTMLElement>('.fw-lane') ?? [])];
    was.current = new Map(lanes.map((x) => [x.id, x.state]));
    tops.current = new Map(rows.map((r) => [r.dataset.k ?? '', r.offsetTop]));
    if (!REDUCED && old.size) {
      for (const r of rows) {
        const y = old.get(r.dataset.k ?? ''), dy = y === undefined ? 0 : y - r.offsetTop;
        if (y === undefined) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
        else if (dy) spring(r, (q) => ({ transform: `translateY(${mix(dy, 0, q)}px)` }), { stiffness: 220, damping: 25 });
      }
      for (const x of lanes) {
        const from = before.get(x.id), row = rows.find((r) => r.dataset.id === String(x.id));
        if (!row || from === undefined || from === x.state) continue;
        if ((from === 'todo' || from === 'over') && (x.state === 'wait' || x.state === 'open')) {
          const t0 = performance.now(), bar = row.querySelector('.fw-bar');
          drawn.current.set(x.id, 0);
          const f = (t: number): void => {
            const p = clamp((t - t0) / 620, 0, 1);
            drawn.current.set(x.id, 1 - Math.pow(1 - p, 3));
            paint.current();
            if (p < 1) { requestAnimationFrame(f); return; }
            drawn.current.delete(x.id);
            if (bar) spring(bar, (q) => ({ transform: `scaleY(${mix(2.1, 1, q)})` }), { stiffness: 420, damping: 11 });
          };
          requestAnimationFrame(f);
        } else if (PILL[x.state]) {
          const pill = row.querySelector('.fw-pill');
          if (pill) spring(pill, (q) => ({ transform: `scale(${mix(1.5, 1, q)})`, opacity: Math.min(1, q * 2) }), { stiffness: 420, damping: 18 });
        }
      }
    }
    paint.current();
  });
  // 件数变了：跳一下，让人注意到
  const shown = useRef(count);
  useEffect(() => {
    if (shown.current === count) return;
    shown.current = count;
    if (chip.current && !REDUCED) spring(chip.current, (q) => ({ transform: `scale(${mix(1.35, 1, q)})` }), { stiffness: 420, damping: 13 });
  }, [count]);

  const max = Math.max(0, span - 6);
  const go = useCallback((o: number) => { off.current = o; setAway(Math.abs(o) >= 0.5); paint.current(); }, []);
  const glide = useCallback((to: number, k = 130, c = 23) => {
    cancelAnimationFrame(raf.current);
    if (REDUCED) { go(to); return; }
    let x = off.current, v = 0, last = performance.now();
    const f = (t: number): void => {
      const dt = Math.min(0.032, (t - last) / 1000);
      last = t;
      v += (-k * (x - to) - c * v) * dt;
      x += v * dt;
      if (Math.abs(x - to) < 0.05 && Math.abs(v) < 0.4) { go(to); return; }
      go(x);
      raf.current = requestAnimationFrame(f);
    };
    raf.current = requestAnimationFrame(f);
  }, [go]);

  // 第一次看到这张图：自己往后走几天再回来，告诉人它能滑
  useEffect(() => {
    if (hinted || REDUCED || span < 40) return;
    const timer = setTimeout(() => {
      if (used.current || document.visibilityState !== 'visible') return;
      hinted = true;
      // 只是演示，字不跟着变
      demo.current = true;
      const t0 = performance.now(), f = (t: number): void => {
        if (used.current) { demo.current = false; return; }
        const p = clamp((t - t0) / 1700, 0, 1);
        off.current = p < 1 ? Math.sin(p * Math.PI) * 9 : 0;
        if (p === 1) demo.current = false;
        paint.current();
        if (p < 1) raf.current = requestAnimationFrame(f);
      };
      raf.current = requestAnimationFrame(f);
    }, 1500);
    return () => clearTimeout(timer);
  }, [span]);

  // 滑：横着动过 8 个像素才算，不抢上下滚；松手带一点惯性；两头拉不动
  const drag = useRef<{ x: number; o: number; on: boolean; lx: number; lt: number; v: number } | null>(null);
  const down = (e: PointerEvent): void => { swallow.current = false; drag.current = { x: e.clientX, o: off.current, on: false, lx: e.clientX, lt: e.timeStamp, v: 0 }; };
  const move = (e: PointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    const per = (span - NEAR) / (width.current * 1.1 || 1);
    if (!d.on) {
      if (Math.abs(e.clientX - d.x) < 8) return;
      cancelAnimationFrame(raf.current);
      if (!used.current) { used.current = true; hinted = true; demo.current = false; }
      d.on = true; d.x = e.clientX; d.o = off.current;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 已经松手了 */ }
      return;
    }
    const raw = d.o - (e.clientX - d.x) * per, dt = e.timeStamp - d.lt;
    if (dt > 0) d.v = 0.7 * (-(e.clientX - d.lx) * per / dt) + 0.3 * d.v;
    d.lx = e.clientX; d.lt = e.timeStamp;
    go(raw < 0 ? raw * 0.22 : raw > max ? max + (raw - max) * 0.22 : raw);
  };
  const up = (e: PointerEvent): void => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    swallow.current = true;
    const v = e.timeStamp - d.lt > 80 ? 0 : d.v, to = clamp(off.current + v * 220, 0, max);
    glide(to < 1.5 ? 0 : to);
  };

  const guess = lanes.some((x) => x.guess && x.from), bars = lanes.some((x) => x.from);
  return (
    <div className="fw-wrap">
      <div className="card fw" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClickCapture={(e) => { if (swallow.current) { swallow.current = false; e.stopPropagation(); e.preventDefault(); } }}>
        <span className="fw-zone" aria-hidden="true" />
        <div className="fw-top"><b ref={title}>这两周</b><em ref={chip} /></div>
        {months.map((x) => <span key={x.d} className="fw-month" aria-hidden="true"><i /><b>{x.m} 月</b></span>)}
        {data.letters && (
          <div className="fw-lane is-ask" data-k="ask">
            <span className="fw-line"><b>推荐信</b><small>{data.letters.tag}</small></span>
            <span className="fw-flag fw-ask is-near" />
          </div>
        )}
        {lanes.map((x) => (
          <div key={x.id} className={`fw-lane is-${x.state}`} data-id={x.id} data-k={x.id} style={{ '--k': x.colors.ink, '--c': x.colors.base, '--f': x.colors.on } as CSSProperties}>
            <button className="fw-line" aria-label={`${x.name}，${PILL[x.state] ?? ''}${x.tag}。看它的要求`} onClick={() => onOpen(x.id)}>
              <b><span>{x.name}</span>{(x.state === 'wait' || x.state === 'open') && <Sent />}</b><small>{x.tag}</small>
            </button>
            {x.from && <><i className={'fw-wire'} /><i className={'fw-bar' + (x.guess ? ' is-guess' : x.fade ? ' is-fade' : '')} /></>}
            {(x.state === 'wait' || x.state === 'open') && <i className="fw-dot" />}
            {x.last && <i className="fw-last" />}
            {x.flag && <button className="fw-flag" aria-label={`${x.name} 交了`} onClick={() => onSend(x.id)} />}
            {PILL[x.state] && <span className="fw-pill">{PILL[x.state]}</span>}
          </div>
        ))}
        {lanes.length < data.lanes.length && <button className="fw-more pressable" onClick={() => setAll(true)}>还有 {data.lanes.length - lanes.length} 个</button>}
      </div>
      <div className="fw-key">
        {bars && <span><i />出结果的日子</span>}
        {guess && <span><i className="is-guess" />先估的</span>}
        {away ? <button className="pressable" onClick={() => glide(0)}>回到今天</button> : span >= 40 && <em>左右滑，看以后</em>}
      </div>
    </div>
  );
}

const Sent = () => <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label="已经交了"><circle cx="8" cy="8" r="8" fill="var(--primary)" /><path d="M4.600 8.300l2.300 2.300 4.500-4.900" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>;
