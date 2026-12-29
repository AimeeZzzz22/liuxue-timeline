import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { roll, tiltable, type Tilt } from '../lib/motion';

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
