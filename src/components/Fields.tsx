import type { DocState, CheckState } from '../lib/tools';

const LABEL: Record<DocState, string> = { ok: '有效', soon: '快到期', expired: '已过期', empty: '还没填' };

export function StatusChip({ state }: { state: DocState }) {
  return <span className={'chip st-' + state}>{LABEL[state]}</span>;
}

export function DateRow({ label, value, onChange, min, max }: { label: string; value?: string; onChange: (v: string | undefined) => void; min?: string; max?: string }) {
  return (
    <label className="date-row">
      <span>{label}</span>
      <input type="date" value={value ?? ''} min={min} max={max} onChange={(e) => onChange(e.target.value || undefined)} />
    </label>
  );
}

const SYMBOL: Record<Exclude<CheckState, 'todo'>, string> = { ok: '✓', fix: '!', unknown: '?', info: 'i' };

export function Mark({ state, on = false }: { state: CheckState; on?: boolean }) {
  if (state === 'todo') return <span className={'mark mark-todo' + (on ? ' is-on' : '')} aria-hidden="true">{on ? '✓' : ''}</span>;
  return <span className={'mark mark-' + state} aria-hidden="true">{SYMBOL[state]}</span>;
}
