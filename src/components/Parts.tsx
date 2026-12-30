import { useRef, type ReactNode } from 'react';
import { POLICY_LABEL, type Station } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { todoChip, todoKey } from '../lib/progress';
import { REDUCED, mix, spring, tween } from '../lib/motion';
import { SFX, haptic } from '../lib/sound';
import { toggleTodo, type Profile } from '../lib/store';
import { useNav } from '../nav';
import { Back } from './Icons';

export function Header({ title, sub }: { title: string; sub: string }) {
  const nav = useNav();
  return (
    <header className="bar">
      <button className="icon-btn pressable" aria-label="返回" onClick={nav.back}><Back /></button>
      <div className="bar-text">
        <h1>{title}</h1>
        <span>{sub}</span>
      </div>
    </header>
  );
}

/** locked：这一站已经走完，待办全部显示为完成，不能再改 */
export function Todos({ p, s, today, locked = false }: { p: Profile; s: Station; today: string; locked?: boolean }) {
  const card = useRef<HTMLDivElement>(null);
  const toggle = (key: string, willBeOn: boolean) => {
    toggleTodo(key);
    if (willBeOn) SFX.tick(); else SFX.untick();
    haptic();
    const count = s.todos.filter((_, i) => (todoKey(s.id, i) === key ? willBeOn : !!p.checked[todoKey(s.id, i)])).length;
    if (willBeOn && count === s.todos.length) {
      // 全部做完：一声提示音，卡片外一圈淡淡的光
      SFX.chime();
      haptic(2);
      if (card.current && !REDUCED) card.current.animate([{ boxShadow: '0 0 0 0 color-mix(in srgb, var(--primary) 28%, transparent), 0 6px 16px -8px rgba(22,33,31,.12)' }, { boxShadow: '0 0 0 10px transparent, 0 6px 16px -8px rgba(22,33,31,.12)' }], { duration: 650, easing: 'ease-out' });
    }
  };
  return (
    <div className="card todos" ref={card}>
      {s.todos.map((text, i) => {
        const key = todoKey(s.id, i);
        const on = locked || !!p.checked[key];
        return <TodoRow key={key} text={text} on={on} locked={locked} chip={on ? null : todoChip(p, s.id, i, today)} onToggle={() => toggle(key, !on)} />;
      })}
    </div>
  );
}

export function TodoRow({ text, on, locked, chip, onToggle }: { text: string; on: boolean; locked: boolean; chip: string | null; onToggle: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  const held = useRef<Animation | null>(null);
  // 手指按下时方框缩小，松开弹回
  const press = () => { if (locked || REDUCED || !box.current) return; held.current?.cancel(); held.current = tween(box.current, [{ transform: 'scale(1)' }, { transform: 'scale(.82)' }], { duration: 90 }); };
  const release = () => { if (!held.current || !box.current) return; spring(box.current, (q) => ({ transform: `scale(${mix(0.82, 1, q)})` }), { stiffness: 520, damping: 15 }); held.current.cancel(); held.current = null; };
  return (
    <button className={'todo' + (on ? ' is-on' : '')} role="checkbox" aria-checked={on} disabled={locked} onPointerDown={press} onPointerLeave={release} onPointerCancel={release} onClick={() => { release(); onToggle(); }}>
      <span className="box" ref={box}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7" /></svg></span>
      <span className="todo-text"><span className="t">{text}</span></span>
      {chip && <span className="chip chip-soft">{chip}</span>}
    </button>
  );
}

export function PolicyTag({ s }: { s: Station }) {
  if (!s.policy) return null;
  return (
    <div className="policy">
      <span className="muted">相关政策</span>
      <span>{s.policy.name}</span>
      <span className={'chip policy-' + s.policy.status}>{POLICY_LABEL[s.policy.status]}</span>
    </div>
  );
}

export function Source({ name, url, on }: { name: string; url: string; on: string }) {
  return (
    <a className="source" href={url} target="_blank" rel="noopener noreferrer">
      来源：{name} · 核对于 {fmtShortCN(on)}
    </a>
  );
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="section-head">
        <h2>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}
