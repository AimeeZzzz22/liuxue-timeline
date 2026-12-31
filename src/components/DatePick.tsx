// 选日子。先给几个最常用的按钮；“别的日子”点开才出现日期栏，要再点一下“就这天”才算数
// （iPhone 的日期选择器每拨一下都会变，不能一变就往下走）。
import { useEffect, useRef, useState } from 'react';
import type { DateField } from '../lib/events';
import { toUTC } from '../lib/dates';

export const dateOk = (v: string | undefined, f: DateField): boolean =>
  !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && (!f.min || toUTC(v) >= toUTC(f.min)) && (!f.max || toUTC(v) <= toUTC(f.max));

/** 日期不在范围里时，说清楚为什么不能选 */
function why(v: string | undefined, f: DateField): string {
  if (!v || dateOk(v, f)) return '';
  return f.max && toUTC(v) > toUTC(f.max) ? '这一天还没到，再看一下。' : '这一天太早了，再看一下。';
}

export function OtherDay({ label, field, onPick, startOpen = false }: { label: string; field: DateField; onPick: (v: string) => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen), [v, setV] = useState(field.init ?? '');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open || startOpen) return;
    try { ref.current?.showPicker(); } catch { ref.current?.focus(); }
  }, [open, startOpen]);
  if (!open) return <button className="ev-opt pressable" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="ev-date">
      <span className="label">{field.label}</span>
      <input ref={ref} type="date" value={v} min={field.min} max={field.max} aria-label={field.label} onChange={(e) => setV(e.target.value)} />
      {why(v, field) && <span className="hint">{why(v, field)}</span>}
      <button className="primary pressable" disabled={!dateOk(v, field)} onClick={() => onPick(v)}>就这天</button>
    </div>
  );
}

/** 一次填两个日子。onChange 用来让后一栏跟着前一栏走 */
export function TwoDays({ fields, value, onChange, onDone, button = '好了' }: { fields: DateField[]; value: Record<string, string>; onChange: (key: string, v: string) => void; onDone: () => void; button?: string }) {
  const val = (f: DateField) => value[f.key] ?? f.init ?? '';
  return (
    <div className="ev-date">
      {fields.map((f) => (
        <label key={f.key}>
          <span className="label">{f.label}</span>
          <input type="date" value={val(f)} min={f.min} max={f.max} onChange={(e) => onChange(f.key, e.target.value)} />
          {why(val(f), f) && <span className="hint">{why(val(f), f)}</span>}
        </label>
      ))}
      <button className="primary pressable" disabled={!fields.every((f) => dateOk(val(f), f))} onClick={() => { fields.forEach((f) => { if (!value[f.key] && f.init) onChange(f.key, f.init); }); onDone(); }}>{button}</button>
    </div>
  );
}
