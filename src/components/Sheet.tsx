// 从底部升起的面板。升起时后面的页面缩小变暗；可以按住顶部的小横条往下拖着收起。
// 面板、遮罩、后面的页面三样东西始终用同一个进度同步移动。
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { REDUCED, clamp, mix } from '../lib/motion';
import { SFX } from '../lib/sound';

interface SheetApi {
  /** short：内容多高面板就多高，用来问一句短的 */
  open(node: ReactNode, onClosed?: (result: unknown) => void, opts?: { short?: boolean }): void;
  close(): void;
  /** 面板里的内容用它登记"关掉之后要告诉外面什么" */
  setResult(r: unknown): void;
}
const Ctx = createContext<SheetApi>({ open: () => {}, close: () => {}, setResult: () => {} });
export const useSheet = () => useContext(Ctx);

export function SheetHost({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ReactNode>(null);
  const [short, setShort] = useState(false);
  const stack = useRef<HTMLDivElement>(null), dim = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null);
  const pos = useRef(0), raf = useRef(0), result = useRef<unknown>(undefined), onClosed = useRef<((r: unknown) => void) | undefined>(undefined), isOpen = useRef(false);

  const set = useCallback((p: number) => {
    pos.current = p;
    if (!sheet.current || !dim.current || !stack.current) return;
    const k = clamp(p, 0, 1);
    sheet.current.style.transform = `translateY(${mix(105, 0, p)}%)`;
    dim.current.style.opacity = String(k);
    stack.current.style.transform = k < 0.001 ? '' : `translateY(${mix(0, 10, k)}px) scale(${mix(1, 0.94, k)})`;
    stack.current.style.borderRadius = k < 0.001 ? '' : mix(0, 22, k) + 'px';
  }, []);

  const animTo = useCallback((to: number, v0 = 0) => new Promise<void>((res) => {
    cancelAnimationFrame(raf.current);
    if (REDUCED) { set(to); res(); return; }
    let x = pos.current, v = v0, last = performance.now();
    const k = 240, c = 27;
    const f = (t: number) => {
      const dt = Math.min(0.032, (t - last) / 1000);
      last = t;
      v += (-k * (x - to) - c * v) * dt;
      x += v * dt;
      if (Math.abs(x - to) < 0.001 && Math.abs(v) < 0.01) { set(to); res(); return; }
      set(x);
      raf.current = requestAnimationFrame(f);
    };
    raf.current = requestAnimationFrame(f);
  }), [set]);

  const close = useCallback((v0 = 0) => {
    if (!isOpen.current) return;
    isOpen.current = false;
    if (dim.current) dim.current.style.pointerEvents = 'none';
    void animTo(0, v0).then(() => {
      const r = result.current, cb = onClosed.current;
      result.current = undefined;
      onClosed.current = undefined;
      setContent(null);
      cb?.(r);
    });
  }, [animTo]);

  const open = useCallback((node: ReactNode, cb?: (r: unknown) => void, opts?: { short?: boolean }) => {
    if (isOpen.current) return;
    isOpen.current = true;
    result.current = undefined;
    onClosed.current = cb;
    setShort(!!opts?.short);
    setContent(node);
  }, []);

  useEffect(() => {
    if (!content || !isOpen.current) return;
    if (dim.current) dim.current.style.pointerEvents = 'auto';
    SFX.sheet();
    void animTo(1);
  }, [content, animTo]);

  // 系统返回（安卓返回键、手势）时，把面板一起收掉
  useEffect(() => {
    const onPop = () => close();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [close]);

  // 拖动：往下跟手，往上有阻力；松手时看距离和速度
  const drag = useRef({ y0: null as number | null, ly: 0, lt: 0, vy: 0 });
  const onDown = (e: React.PointerEvent) => { drag.current = { y0: e.clientY, ly: e.clientY, lt: e.timeStamp, vy: 0 }; (e.currentTarget as Element).setPointerCapture(e.pointerId); cancelAnimationFrame(raf.current); };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.y0 === null || !sheet.current) return;
    const h = sheet.current.offsetHeight * 1.05, dy = e.clientY - d.y0;
    set(dy >= 0 ? 1 - dy / h : 1 + Math.pow(-dy, 0.7) / h);
    const dt = e.timeStamp - d.lt;
    if (dt > 0) d.vy = (e.clientY - d.ly) / dt;
    d.ly = e.clientY;
    d.lt = e.timeStamp;
  };
  const onUp = () => {
    const d = drag.current;
    if (d.y0 === null || !sheet.current) return;
    d.y0 = null;
    const v0 = (-d.vy * 1000) / (sheet.current.offsetHeight * 1.05);
    if (pos.current < 0.72 || d.vy > 0.7) close(v0);
    else void animTo(1, v0);
  };

  const api = useRef<SheetApi>({ open, close: () => close(), setResult: (r) => { result.current = r; } });
  api.current = { open, close: () => close(), setResult: (r) => { result.current = r; } };
  const stable = useRef<SheetApi>({ open: (n, cb, o) => api.current.open(n, cb, o), close: () => api.current.close(), setResult: (r) => api.current.setResult(r) });

  return (
    <Ctx.Provider value={stable.current}>
      <div className="stack" ref={stack}>{children}</div>
      <div className="dim" ref={dim} onClick={() => close()} />
      <div className={'sheet' + (short ? ' is-short' : '')} ref={sheet} role="dialog" aria-modal="true" aria-hidden={!content}>
        <div className="grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}><i /></div>
        {content}
      </div>
    </Ctx.Provider>
  );
}
