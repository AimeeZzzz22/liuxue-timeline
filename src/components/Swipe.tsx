// 向左滑，右边露出“删除”，和手机自带的邮件一样：滑一点，露出按钮；一直往左滑，松手就删。
// 横着滑才接管，竖着滑还是滚这一页。删了会弹一条能撤销的，所以不再问“确定吗”。
import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react';
import { REDUCED, clamp, mix } from '../lib/motion';
import { haptic } from '../lib/sound';

const W = 84, KEY = 'liuxue-timeline/swiped';
/** 同一时间只开着一条 */
let shutOther: (() => void) | null = null;
/** 这一次打开 app，已经演示过了 */
let peeked = false;

/** 会不会用了：滑着删过一次，就不再提示 */
export const knowsSwipe = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const hints = new Set<() => void>();
const learned = (): void => { try { localStorage.setItem(KEY, '1'); } catch { /* 记不住，下次再提示一遍也没关系 */ } hints.forEach((f) => f()); };

/** name：删的是哪一条，读给看不见的人听。gap：这一列里，一条和一条之间隔多少。peek：还不会用的人，自己先动一下给他看 */
export function Swipe({ name, onDelete, gap = 0, peek = false, children }: { name: string; onDelete: () => void; gap?: number; peek?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null), red = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const s = useRef({ x: 0, raf: 0, armed: false, busy: false, moved: false, hint: false, id: -1, on: false, x0: 0, y0: 0, base: 0, lx: 0, lt: 0, v: 0 }).current;

  const set = (x: number): void => {
    s.x = x;
    const w = box.current?.offsetWidth ?? 360, armed = -x > w * 0.56;
    if (front.current) front.current.style.transform = Math.abs(x) < 0.1 ? '' : `translate3d(${x}px,0,0)`;
    if (red.current) {
      red.current.style.width = Math.max(W, -x) + 'px';
      red.current.style.visibility = x < -0.5 ? 'visible' : 'hidden';
      // 滑过了头，松手就会删：字跟着手指走，同时震一下
      (red.current.firstElementChild as HTMLElement).style.transform = armed ? `translateX(${x + W}px)` : '';
    }
    if (armed !== s.armed) { s.armed = armed; if (s.on) haptic(); }
  };
  const go = (to: number, v0 = 0, then?: () => void): void => {
    cancelAnimationFrame(s.raf);
    if (REDUCED) { set(to); then?.(); return; }
    let x = s.x, v = v0, last = performance.now();
    const f = (t: number): void => {
      const dt = Math.min(0.032, (t - last) / 1000);
      last = t;
      v += (-380 * (x - to) - 34 * v) * dt;
      x += v * dt;
      if (Math.abs(x - to) < 0.3 && Math.abs(v) < 8) { set(to); then?.(); return; }
      set(x);
      s.raf = requestAnimationFrame(f);
    };
    s.raf = requestAnimationFrame(f);
  };
  const shut = (v0 = 0): void => { if (shutOther === shut) shutOther = null; setOpen(false); go(0, v0); };
  const reveal = (v0 = 0): void => { if (shutOther && shutOther !== shut) shutOther(); shutOther = shut; setOpen(true); go(-W, v0); };

  const remove = (v0 = 0): void => {
    if (s.busy) return;
    s.busy = true;
    learned();
    if (shutOther === shut) shutOther = null;
    const el = box.current, w = el?.offsetWidth ?? 360;
    // 删完以后这一条还在的话（比如撤销得快），放回原来的样子
    const end = (): void => { onDelete(); requestAnimationFrame(() => { s.busy = false; if (!box.current) return; box.current.style.cssText = ''; setOpen(false); set(0); }); };
    if (REDUCED || !el) { end(); return; }
    go(-w, v0, () => {
      const h = el.offsetHeight;
      el.style.overflow = 'hidden';
      const a = el.animate([{ height: h + 'px', marginBottom: '0px' }, { height: '0px', marginBottom: -gap + 'px' }], { duration: 190, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
      a.finished.then(() => { end(); a.cancel(); }).catch(end);
    });
  };

  const down = (e: PE): void => {
    if (s.busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    Object.assign(s, { id: e.pointerId, on: false, moved: false, x0: e.clientX, y0: e.clientY, base: s.hint ? 0 : s.x, lx: e.clientX, lt: e.timeStamp, v: 0 });
    cancelAnimationFrame(s.raf);
  };
  const move = (e: PE): void => {
    if (e.pointerId !== s.id) return;
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
    if (!s.on) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      // 竖着滑的，或者合着的时候往右滑的，都不归这里管
      if (Math.abs(dx) < Math.abs(dy) * 1.2 || (dx > 0 && s.base === 0)) { s.id = -1; if (s.base) shut(); return; }
      s.on = s.moved = true;
      s.x0 = e.clientX;
      if (shutOther && shutOther !== shut) shutOther();
      box.current?.classList.add('is-dragging');
      try { box.current?.setPointerCapture(e.pointerId); } catch { /* 手指已经离开了 */ }
      return;
    }
    const dt = e.timeStamp - s.lt;
    if (dt > 0) s.v = mix(s.v, (e.clientX - s.lx) / dt, 0.6);
    s.lx = e.clientX;
    s.lt = e.timeStamp;
    const x = s.base + (e.clientX - s.x0);
    set(x > 0 ? clamp(x * 0.2, 0, 14) : x);
  };
  const up = (): void => {
    if (s.id === -1) return;
    s.id = -1;
    if (!s.on) { if (s.x && s.x !== -W) go(s.base, 0, () => { s.hint = false; }); return; }
    s.hint = false;
    s.on = false;
    box.current?.classList.remove('is-dragging');
    const v0 = s.v * 1000;
    if (s.armed) remove(v0);
    else if (s.v < -0.35 || (s.v < 0.35 && -s.x > W / 2)) reveal(v0);
    else shut(v0);
  };
  // 滑过、或者正露着“删除”的时候，点到那一条上不算点开它
  const click = (e: React.MouseEvent): void => {
    // 演示时露出来的那一点红，点到了不算要删
    if (red.current?.contains(e.target as Node)) { if (s.hint) { e.stopPropagation(); e.preventDefault(); } return; }
    // 正在演示的时候点它，照样算点开
    if (s.moved || (s.x < -1 && !s.hint)) { e.stopPropagation(); e.preventDefault(); if (!s.moved) shut(); }
    s.moved = false;
  };

  // 露着的时候，点别的地方就收回去
  useEffect(() => {
    if (!open) return;
    const away = (e: Event): void => { if (!box.current?.contains(e.target as Node)) shut(); };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => () => { cancelAnimationFrame(s.raf); if (shutOther === shut) shutOther = null; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 还没滑过的人看不出来能滑：进来以后自己往左动一下，露一点红，再回去
  useEffect(() => {
    if (!peek || peeked || REDUCED || knowsSwipe()) return;
    const t = setTimeout(() => { if (s.id !== -1 || s.busy || s.x || !box.current?.offsetParent) return; peeked = s.hint = true; go(-46, 0, () => setTimeout(() => { if (s.id === -1 && !s.busy && s.x < -1 && s.x > -W) go(0, 0, () => { s.hint = false; }); }, 260)); }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peek]);

  return (
    <div className="sw" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}>
      <button ref={red} className="sw-del" aria-label={`删除${name}`} aria-hidden={!open} tabIndex={open ? 0 : -1} onClick={() => remove()}><span>删除</span></button>
      <div className="sw-front" ref={front}>{children}</div>
    </div>
  );
}

/** 列表下面的一行小字。滑着删过一次以后就不再出现 */
export function SwipeHint({ text }: { text: string }) {
  const [show, setShow] = useState(() => !knowsSwipe());
  useEffect(() => { const f = (): void => setShow(!knowsSwipe()); hints.add(f); return () => { hints.delete(f); }; }, []);
  return show ? <p className="footnote sw-hint">{text}</p> : null;
}
