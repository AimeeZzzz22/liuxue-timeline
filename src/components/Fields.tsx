import type { DocState } from '../lib/tools';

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
