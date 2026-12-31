// 选日子。先给几个最常用的按钮；“别的日子”点开就是日历，点哪天就是哪天，不用再确认一遍。
import { useState } from 'react';
import type { DateField } from '../lib/events';
import { daysBetween, fmtShortCN, toUTC, todayLocal } from '../lib/dates';
import { Calendar } from './Calendar';

export const dateOk = (v: string | undefined, f: DateField): boolean =>
  !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && (!f.min || toUTC(v) >= toUTC(f.min)) && (!f.max || toUTC(v) <= toUTC(f.max));

/** 离今天近的不写年份，远的写上；放不下要换行的话，只在年份后面断开 */
function ShortDay({ v }: { v: string }) {
  const far = Math.abs(daysBetween(todayLocal(), v)) >= 300;
  return <>{far && <><span>{v.slice(0, 4)} 年</span> </>}<span>{fmtShortCN(v)}</span></>;
}

export function OtherDay({ label, field, onPick, startOpen = false }: { label: string; field: DateField; onPick: (v: string) => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  if (!open) return <button className="ev-opt pressable" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="ev-date">
      <div className="ev-date-head"><b>{field.label}</b>{!startOpen && <button className="text-btn pressable" onClick={() => setOpen(false)}>返回</button>}</div>
      <Calendar min={field.min} max={field.max} start={field.init} onPick={onPick} />
    </div>
  );
}

/** 一次填两个日子：选完前一个，自动跳到后一个。onChange 用来让后一栏跟着前一栏走 */
export function TwoDays({ fields, value, onChange, onDone, button = '好了' }: { fields: DateField[]; value: Record<string, string>; onChange: (key: string, v: string) => void; onDone: () => void; button?: string }) {
  const val = (f: DateField) => value[f.key] ?? f.init ?? '', [at, setAt] = useState(0), f = fields[at], ready = fields.every((x) => dateOk(val(x), x));
  // 改了前一个，后一个就不合适了（比如回来的日子早于出发）：当作还没选
  const shown = (x: DateField) => (dateOk(val(x), x) ? val(x) : '');
  return (
    <div className="ev-date">
      {fields.length > 1 ? (
        <div className="ev-two" role="tablist">
          {fields.map((x, i) => <button key={x.key} role="tab" aria-selected={i === at} className={'pressable' + (i === at ? ' is-on' : '')} onClick={() => setAt(i)}><small>{x.label}</small><b className={shown(x) ? '' : 'is-empty'}>{shown(x) ? <ShortDay v={shown(x)} /> : '选一天'}</b></button>)}
        </div>
      ) : <div className="ev-date-head"><b>{f.label}</b></div>}
      <Calendar key={f.key} value={shown(f) || undefined} min={f.min} max={f.max} start={at > 0 ? val(fields[at - 1]) || undefined : undefined} onPick={(v) => { onChange(f.key, v); if (at < fields.length - 1) setAt(at + 1); }} />
      <button className="primary pressable" disabled={!ready} onClick={() => { fields.forEach((x) => { if (!value[x.key] && x.init) onChange(x.key, x.init); }); onDone(); }}>{button}</button>
    </div>
  );
}
