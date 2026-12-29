import type { ReactNode } from 'react';
import { POLICY_LABEL, type Station } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { todoChip, todoKey } from '../lib/progress';
import { toggleTodo, type Profile } from '../lib/store';
import { useNav } from '../nav';
import { Back, Check } from './Icons';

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
  return (
    <div className="card todos">
      {s.todos.map((text, i) => {
        const key = todoKey(s.id, i);
        const on = locked || !!p.checked[key];
        const chip = on ? null : todoChip(p, s.id, i, today);
        return (
          <button key={key} className={'todo' + (locked ? '' : ' pressable')} role="checkbox" aria-checked={on} disabled={locked} onClick={() => toggleTodo(key)}>
            <span className={'box' + (on ? ' is-on' : '')}>{on && <Check size={14} />}</span>
            <span className={'todo-text' + (on ? ' is-done' : '')}>{text}</span>
            {chip && <span className="chip chip-soft">{chip}</span>}
          </button>
        );
      })}
    </div>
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
