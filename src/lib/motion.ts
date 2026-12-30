// 动效的规则（2026-12-29 定）：
// 整个界面只有"票"是有实体的东西，其他都安静。不加道具、不加装饰性的元素。
// 位移用弹簧，不用固定时长的缓动；能跟手的地方跟手；落下的东西加速、到位就停。
export const REDUCED = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface SpringOpts { stiffness?: number; damping?: number; mass?: number; v0?: number; delay?: number; hold?: boolean }

export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** 弹簧从 0 走到 1 的每一帧（60 帧每秒），会有一点过头再回来 */
export function springValues({ stiffness = 300, damping = 26, mass = 1, v0 = 0 }: SpringOpts = {}): number[] {
  const out: number[] = [];
  let x = 0, v = v0;
  const dt = 1 / 240;
  for (let i = 0; i < 240 * 3; i++) {
    v += ((-stiffness * (x - 1) - damping * v) / mass) * dt;
    x += v * dt;
    if (i % 4 === 3) out.push(x);
    if (Math.abs(x - 1) < 0.0006 && Math.abs(v) < 0.006) break;
  }
  out.push(1);
  return out;
}

/** 用弹簧驱动一个元素。默认播完就放手，元素回到自己本来的样子；hold 为 true 时停在最后一帧 */
export function spring(el: Element, fn: (p: number) => Keyframe, opts: SpringOpts = {}): Animation {
  const vals = springValues(opts);
  const a = el.animate(vals.map(fn), { duration: (vals.length * 1000) / 60, fill: 'both', easing: 'linear', delay: opts.delay ?? 0 });
  if (!opts.hold) a.finished.then(() => a.cancel()).catch(() => {});
  return a;
}

export function tween(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions & { hold?: boolean } = {}): Animation {
  const { hold = true, ...rest } = opts;
  const a = el.animate(frames, { fill: 'both', easing: 'ease-out', ...rest });
  if (!hold) a.finished.then(() => a.cancel()).catch(() => {});
  return a;
}

/** 一组元素从上到下依次落位 */
export function rise(els: Iterable<Element>, { start = 60, gap = 55 } = {}): void {
  if (REDUCED) return;
  [...els].forEach((el, i) => spring(el, (p) => ({ transform: `translateY(${mix(22, 0, p)}px)`, opacity: Math.min(1, p * 1.6) }), { stiffness: 210, damping: 24, delay: start + i * gap }));
}

/** 数字逐位滚动：只换变了的那一位，旧的向上模糊消失，新的从下面进来 */
export function roll(el: HTMLElement, text: string, { fromBlank = false, stagger = 55 } = {}): void {
  const chars = [...text];
  let cells = [...el.querySelectorAll<HTMLElement>(':scope > span')];
  if (cells.length !== chars.length) {
    el.innerHTML = chars.map(() => '<span><i></i></span>').join('');
    cells = [...el.querySelectorAll<HTMLElement>(':scope > span')];
    fromBlank = true;
  }
  chars.forEach((c, i) => {
    const cell = cells[i];
    const cur = cell.querySelector<HTMLElement>('i:not(.out)')!;
    const prev = cur.textContent ?? '';
    if (!fromBlank && prev === c) return;
    const up = fromBlank || Number(c) >= Number(prev || 0) ? 1 : -1;
    if (prev && !REDUCED) {
      const o = cur.cloneNode(true) as HTMLElement;
      o.className = 'out';
      cell.appendChild(o);
      tween(o, [{ transform: 'translateY(0)', filter: 'blur(0)', opacity: 1 }, { transform: `translateY(${-55 * up}%)`, filter: 'blur(3px)', opacity: 0 }], { duration: 170, easing: 'ease-in', delay: i * stagger }).finished.then(() => o.remove()).catch(() => o.remove());
    }
    cur.textContent = c;
    if (!REDUCED) spring(cur, (p) => ({ transform: `translateY(${mix(70 * up, 0, p)}%)`, filter: `blur(${Math.max(0, mix(4, 0, p * 1.4))}px)`, opacity: Math.min(1, p * 2) }), { stiffness: 420, damping: 24, delay: i * stagger + 40 });
  });
}

/** 一道光从左到右扫过票面一次 */
export function sweep(el: HTMLElement, dur = 900): void {
  if (REDUCED) return;
  const t0 = performance.now();
  const f = (t: number) => {
    const p = Math.min(1, (t - t0) / dur);
    el.style.setProperty('--sheen', String(mix(-60, 60, p * p * (3 - 2 * p))));
    el.style.setProperty('--glow', String(Math.sin(p * Math.PI)));
    if (p < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}

export interface Tilt { nudge(rx: number, ry: number): void; destroy(): void }

/** 票跟着手指倾斜：按住时朝手指的方向倒，光和影子跟着变，松手弹回 */
export function tiltable(el: HTMLElement, { max = 6, press = 0.975, lift = 0 } = {}): Tilt {
  const s = { rx: 0, ry: 0, sc: 1, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0, ts: 1, raf: 0, last: 0 };
  let down = false;
  const paint = () => {
    const moving = Math.abs(s.rx) + Math.abs(s.ry) > 0.01 || Math.abs(s.sc - 1) > 0.0005;
    el.style.transform = moving ? `rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg) scale(${s.sc.toFixed(4)})` : '';
    const tiltAmt = (Math.abs(s.ry) + Math.abs(s.rx)) / max;
    el.style.setProperty('--sheen', String((s.ry / max) * 46));
    el.style.setProperty('--glow', String(Math.min(1, tiltAmt)));
    el.style.setProperty('--shx', String(-s.ry * 1.6));
    el.style.setProperty('--shy', String(s.rx * 1.6));
    el.style.setProperty('--lift', String(lift + tiltAmt / 2));
  };
  const step = (t: number) => {
    const dt = Math.min(0.032, (t - s.last) / 1000 || 0.016);
    s.last = t;
    const k = 300, c = 22;
    s.vx += (-k * (s.rx - s.tx) - c * s.vx) * dt; s.rx += s.vx * dt;
    s.vy += (-k * (s.ry - s.ty) - c * s.vy) * dt; s.ry += s.vy * dt;
    s.vs += (-k * 1.4 * (s.sc - s.ts) - c * 1.2 * s.vs) * dt; s.sc += s.vs * dt;
    const still = Math.abs(s.rx - s.tx) + Math.abs(s.ry - s.ty) + Math.abs(s.vx) + Math.abs(s.vy) < 0.02 && Math.abs(s.sc - s.ts) < 0.0005;
    if (still) { s.rx = s.tx; s.ry = s.ty; s.sc = s.ts; }
    paint();
    s.raf = still ? 0 : requestAnimationFrame(step);
  };
  const go = () => { if (!s.raf) { s.last = performance.now(); s.raf = requestAnimationFrame(step); } };
  const aim = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1), ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    s.ty = nx * max; s.tx = -ny * max * 0.8;
  };
  const onDown = (e: PointerEvent) => { if (REDUCED) return; down = true; s.ts = press; aim(e); go(); };
  const onMove = (e: PointerEvent) => { if (down) { aim(e); go(); } };
  const onUp = () => { if (!down) return; down = false; s.tx = s.ty = 0; s.ts = 1; go(); };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  if (lift) paint();
  return {
    nudge(rx, ry) { if (REDUCED) return; s.vx += rx; s.vy += ry; go(); },
    destroy() {
      cancelAnimationFrame(s.raf);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
    }
  };
}

/** 章落到票上：加速落下、没有回弹；票被压下去一点再弹回来；只有一圈很淡的墨晕 */
export async function landSeal(seal: Element, surface: Element, ring?: Element | null, tilt?: Tilt | null): Promise<void> {
  const s = seal as HTMLElement | SVGElement;
  if (REDUCED) { s.style.opacity = '1'; return; }
  const fall = tween(seal, [
    { transform: 'translate(18px,-150px) scale(2.3) rotate(-16deg)', opacity: 0, filter: 'blur(7px)' },
    { opacity: 0.55, filter: 'blur(4px)', offset: 0.45 },
    { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, filter: 'blur(0)' }
  ], { duration: 250, easing: 'cubic-bezier(.55,0,1,.5)' });
  await fall.finished;
  s.style.opacity = '1';
  fall.cancel();
  spring(surface, (p) => ({ transform: `translateY(${mix(9, 0, p)}px) scale(${mix(0.972, 1, p)})` }), { stiffness: 520, damping: 13 });
  tilt?.nudge(46, -64);
  spring(seal, (p) => ({ transform: `scale(${mix(0.93, 1, p)})` }), { stiffness: 600, damping: 16 });
  if (ring) tween(ring, [{ transform: 'scale(.96)', opacity: 0.32 }, { transform: 'scale(1.42)', opacity: 0 }], { duration: 480, hold: false });
}

/** 让一个元素出现在它所在的那一页里：只滚这一页自己的滚动区。不用 scrollIntoView，它会连外层一起滚，把整个 app 顶上去 */
export function revealIn(el: Element): void {
  const sc = el.closest('.scroll');
  if (!sc) return;
  const a = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
  const dy = a.top < b.top ? a.top - b.top - 12 : a.bottom > b.bottom ? a.bottom - b.bottom + 12 : 0;
  if (dy) sc.scrollBy({ top: dy, behavior: REDUCED ? 'auto' : 'smooth' });
}
