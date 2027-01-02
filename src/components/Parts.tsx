import { useRef, type ReactNode } from 'react';
import { POLICY_LABEL, type Station } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { useNav } from '../nav';
import { Back } from './Icons';
import { usePress } from './Motion';

/** onBack：这一页自己有好几步时，返回先退一步 */
export function Header({ title, sub, onBack }: { title: string; sub: string; onBack?: () => void }) {
  const nav = useNav();
  return (
    <header className="bar">
      <button className="icon-btn pressable" aria-label="返回" onClick={onBack ?? nav.back}><Back /></button>
      <div className="bar-text">
        <h1>{title}</h1>
        <span>{sub}</span>
      </div>
    </header>
  );
}

export function TodoRow({ text, on, locked, chip, onToggle }: { text: string; on: boolean; locked: boolean; chip: string | null; onToggle: () => void }) {
  const box = useRef<HTMLSpanElement>(null), { release, ...press } = usePress(box, locked);
  return (
    <button className={'todo' + (on ? ' is-on' : '')} role="checkbox" aria-checked={on} disabled={locked} {...press} onClick={() => { release(); onToggle(); }}>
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
      来源：{name} · <span className="nb">核对于 {fmtShortCN(on)}</span>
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
