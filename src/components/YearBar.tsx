// 一年一条：深色是在美国的日子，浅色是离开的。两头的圆柄能拖，拖到哪天就是哪天。
import { useRef, type PointerEvent as PE } from 'react';
import { addDays, daysBetween } from '../lib/dates';
import { clamp } from '../lib/motion';
import { haptic } from '../lib/sound';
import { dayNo, yearLen, type Trip } from '../lib/tax';

export function YearBar({ year, from, trips, onChange }: { year: number; /** 从哪天起在美国；整年都不在就是空的 */ from: string; trips: Trip[]; onChange: (i: number, t: Trip) => void }) {
  const box = useRef<HTMLDivElement>(null), hold = useRef<{ i: number; k: 'out' | 'back'; id: number } | null>(null);
  const len = yearLen(year), a = `${year}-01-01`, z = `${year}-12-31`, pos = (d: string): number => (d < a ? 0 : d > z ? len : dayNo(d)), pc = (n: number): string => `${(n / len) * 100}%`;
  const mine = trips.map((t, i) => ({ t, i })).filter(({ t }) => t.back >= a && t.out <= z);
  const at = (e: PE): number => { const r = box.current!.getBoundingClientRect(); return clamp(Math.round(((e.clientX - r.left) / r.width) * len), 0, len - 1); };
  const move = (i: number, k: 'out' | 'back', n: number): void => {
    const t = trips[i], before = trips[i - 1]?.back ?? (from || a), after = trips[i + 1]?.out ?? '9999-12-31', d = addDays(a, n);
    const lo = k === 'out' ? before : addDays(t.out, 1), hi = k === 'out' ? addDays(t.back, -1) : after, v = d < lo ? lo : d > hi ? hi : d;
    if (v === t[k]) return;
    haptic();
    onChange(i, { ...t, [k]: v });
  };
  const down = (e: PE): void => {
    const n = at(e);
    let best = len;
    for (const { t, i } of mine) for (const k of ['out', 'back'] as const) { if (t[k] < a || t[k] > z) continue; const g = Math.abs(pos(t[k]) - n); if (g < best) { best = g; hold.current = { i, k, id: e.pointerId }; } }
    if (best > len / 9) { hold.current = null; return; }
    try { box.current!.setPointerCapture(e.pointerId); } catch { /* 手指已经离开了 */ }
  };
  return (
    <div className="yb" ref={box} aria-hidden="true" onPointerDown={down} onPointerMove={(e) => { const h = hold.current; if (h && h.id === e.pointerId) move(h.i, h.k, at(e)); }} onPointerUp={() => { hold.current = null; }} onPointerCancel={() => { hold.current = null; }}>
      <div className="yb-t"><i style={{ left: from ? pc(pos(from)) : '100%', right: 0 }} />{mine.map(({ t, i }) => <u key={i} style={{ left: pc(pos(t.out)), width: pc(Math.max(0, pos(t.back) - pos(t.out))) }} />)}</div>
      {mine.flatMap(({ t, i }) => (['out', 'back'] as const).filter((k) => t[k] >= a && t[k] <= z).map((k) => <b key={i + k} style={{ left: pc(pos(t[k])) }} />))}
      <div className="yb-m">{['1 月', '4 月', '7 月', '10 月'].map((m) => <span key={m}>{m}</span>)}</div>
    </div>
  );
}
export const nextTrip = (trips: Trip[], year: number, from: string, today: string): Trip => {
  // 新加的先放在暑假；那段时间已经有了，就接在最后一次后面
  const last = trips.filter((t) => t.out.startsWith(String(year))).pop(), a = last ? addDays(last.back, 21) : `${year}-05-20`, out = a > `${year}-12-20` ? `${year}-12-20` : from && a <= from ? addDays(from, 30) : a;
  const back = addDays(out, last ? 21 : 80);
  return { out, back: back > addDays(today, 60) ? addDays(out, 7) : daysBetween(out, back) > 0 ? back : addDays(out, 7) };
};
