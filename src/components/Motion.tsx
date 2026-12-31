import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { REDUCED, mix, revealIn, roll, spring, tiltable, tween, type Tilt } from '../lib/motion';

/** 会滚动的数字。intro 为 false 时第一次直接显示，不播进场 */
export function RollNumber({ value, intro = true, stagger }: { value: number | string; intro?: boolean; stagger?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  const text = String(value);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current && !intro) el.innerHTML = [...text].map((c) => `<span><i>${c}</i></span>`).join('');
    else roll(el, text, { fromBlank: first.current, stagger });
    first.current = false;
  }, [text, intro, stagger]);
  return <span className="roll" ref={ref} aria-label={text} />;
}

/** 让一个元素能跟着手指倾斜 */
export function useTilt(ref: RefObject<HTMLElement | null>, opts?: { max?: number; press?: number; lift?: number }): RefObject<Tilt | null> {
  const tilt = useRef<Tilt | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const t = tiltable(ref.current, opts);
    tilt.current = t;
    return () => { t.destroy(); tilt.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return tilt;
}

/** 手指按下时缩小一点，松开弹回。打勾的方框、圆圈都用它 */
export function usePress(ref: RefObject<Element | null>, off = false): { onPointerDown: () => void; onPointerLeave: () => void; onPointerCancel: () => void; release: () => void } {
  const held = useRef<Animation | null>(null);
  const press = () => { if (off || REDUCED || !ref.current) return; held.current?.cancel(); held.current = tween(ref.current, [{ transform: 'scale(1)' }, { transform: 'scale(.82)' }], { duration: 90 }); };
  const release = () => { if (!held.current || !ref.current) return; spring(ref.current, (q) => ({ transform: `scale(${mix(0.82, 1, q)})` }), { stiffness: 520, damping: 15 }); held.current.cancel(); held.current = null; };
  return { onPointerDown: press, onPointerLeave: release, onPointerCancel: release, release };
}

/** 里面的内容变高变矮时，外框平滑地跟着变，不会一下子跳过去；变高了放不下，就把这一页往上滚一点。
    quiet：不是人点开的，是别处改了内容才变高的，就不滚，免得正看着的地方跑掉 */
export function Grow({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), still = useRef(quiet);
  still.current = quiet;
  useEffect(() => {
    const box = outer.current, el = inner.current;
    if (!box || !el || typeof ResizeObserver === 'undefined') return;
    let h = el.offsetHeight;
    const ro = new ResizeObserver(() => {
      const next = el.offsetHeight, was = h;
      if (next === was) return;
      h = next;
      const host = box.closest('.card') ?? box;
      if (REDUCED) { if (next > was && !still.current) revealIn(host); return; }
      const a = box.animate([{ height: was + 'px', overflow: 'hidden' }, { height: next + 'px', overflow: 'hidden' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1)' });
      if (next > was && !still.current) a.finished.then(() => revealIn(host)).catch(() => {});
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={outer}><div ref={inner}>{children}</div></div>;
}
