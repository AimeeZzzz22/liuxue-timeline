// 8843 表上的一格：它在问什么、怎么填。要自己填的几格，填完一格接着下一格。
import { useEffect, useRef, useState } from 'react';
import { Calendar } from '../components/Calendar';
import { Header } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { YearBar, nextTrip } from '../components/YearBar';
import { CELLS, type CellKey } from '../content/tax';
import { addDays, fmtCN, fmtShortCN, todayLocal } from '../lib/dates';
import { asksArrived, daysIn, lastEntry, left, needs, tidy, usDate, valueOf, type TaxForm, type Trip } from '../lib/tax';
import { SFX, haptic } from '../lib/sound';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';
import { useTaxCtx } from './Form8843';

const TEXT: Partial<Record<CellKey, { k: 'first' | 'last' | 'home' | 'us' | 'status' | 'cit' | 'ppc' | 'school' | 'adv'; label: string; hold: string }[]>> = {
  name: [{ k: 'first', label: '名，First name', hold: '比如 Xiaoyu' }, { k: 'last', label: '姓，Last name', hold: '比如 Lin' }],
  addr: [{ k: 'home', label: '国内的家，用拼音', hold: '12 Example Road, Hangzhou, Zhejiang 310000, China' }, { k: 'us', label: '美国的住处', hold: '123 Example St Apt 4, Urbana, IL 61801' }],
  status: [{ k: 'status', label: '现在的身份', hold: 'F-1' }], cit: [{ k: 'cit', label: '国籍，英文', hold: 'China' }], ppc: [{ k: 'ppc', label: '发护照的国家，英文', hold: 'China' }],
  school: [{ k: 'school', label: '学校的名字、地址、电话，英文', hold: '' }], adv: [{ k: 'adv', label: '名字、地址、电话，英文', hold: '' }]
};
/** 表上只认英文字母，中文输入法打出来的全角符号先换掉 */
const plain = (s: string): string => s.replace(/，/g, ', ').replace(/。/g, '. ').replace(/　/g, ' ').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/ {2,}/g, ' ');
const HAN = /[\u3400-\u9fff]/;

export function FormCell({ k: first, run = false }: { k: CellKey; run?: boolean }) {
  const nav = useNav(), c = useTaxCtx(), p = useProfile(), [k, setK] = useState(first), x = CELLS.find((y) => y.key === k)!, need = needs(c), todo = left(c);
  const [v, setV] = useState<Partial<TaxForm>>({}), f = { ...c.f, ...v }, set = (o: Partial<TaxForm>): void => setV((y) => ({ ...y, ...o }));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [k]);
  // “我要回国一趟”里填过的日子，先放进来
  useEffect(() => {
    const t = p.events?.trip?.a;
    if (k === 'days' && !c.f.ok.includes('days') && !c.f.trips.length && t?.go && t.back && t.back > t.go && Number(t.go.slice(0, 4)) >= c.year - 2 && Number(t.go.slice(0, 4)) <= c.year) set({ trips: [{ out: t.go, back: t.back }] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  const texts = TEXT[k] ?? [], han = texts.some((t) => HAN.test(f[t.k])), known = lastEntry(f, c.year, c.y0);
  const ready = k === 'days' ? !asksArrived(c.year, c.y0) || !!f.arrived : k === 'entry' ? !!(f.entry || known) : texts.every((t) => (f[t.k] || valueOf(k, { ...c, f })).trim());
  const edit = texts.length > 0 || k === 'days' || k === 'entry';
  const done = (): void => {
    if (!edit) { nav.back(); return; }
    const clean = Object.fromEntries(Object.entries(v).map(([a, b]) => [a, typeof b === 'string' ? plain(b).trim() : Array.isArray(b) && a === 'trips' ? tidy(b as Trip[]) : b])) as Partial<TaxForm>;
    const ok = [...new Set([...c.f.ok, k])], next = { ...c.f, ...clean, ok };
    c.save({ ...clean, ok });
    SFX.tick();
    haptic();
    const rest = left({ ...c, f: next });
    if (run && rest.length) { setV({}); setK(rest[0]); return; }
    if (run) SFX.chime();
    nav.back();
  };
  return (
    <div className="screen">
      <Header title={/^\d/.test(x.no) ? `第 ${x.no} 格` : x.no} sub={run ? `还差 ${todo.length} 格` : need.includes(k) ? '这一格要你填' : x.hand ? '打印以后手写' : '替你填好了'} />
      <div className="scroll" ref={box}>
        <div className="ev-in tx-cell" key={k}>
          <h1>{x.ask}</h1>
          <small lang="en">{x.en}</small>
          <p><Phrases text={x.why} /></p>
          {texts.map((t) => (
            <label key={t.k}><span>{t.label}</span>
              {['home', 'us', 'school', 'adv'].includes(t.k) ? <textarea rows={2} maxLength={200} value={f[t.k] || (t.k === 'school' || t.k === 'adv' ? valueOf(k, { ...c, f }) : '')} placeholder={t.hold} autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false} onChange={(e) => set({ [t.k]: e.target.value.replace(/\n/g, ' ') })} />
                : <input type="text" maxLength={60} value={f[t.k]} placeholder={t.hold} autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="next" onChange={(e) => set({ [t.k]: e.target.value })} />}
            </label>
          ))}
          {han && <p className="tx-bad">表上要写英文。中文的地址和名字，换成拼音。</p>}
          {k === 'days' && <Days f={f} set={set} year={c.year} y0={c.y0} />}
          {k === 'entry' && <Entry f={f} set={set} known={known} year={c.year} />}
          {!edit && !x.hand && <div className="tx-val"><small>替你填的</small><b>{valueOf(k, c) || (k === 'excl' ? '填了 4a 就有' : '空着')}</b></div>}
          <button className="primary pressable" disabled={edit && (!ready || han)} onClick={done}>{edit ? '填进去' : '知道了'}</button>
        </div>
      </div>
    </div>
  );
}

/** 一个日子，点开就是日历 */
function DayPick({ label, value, min, max, start, open, onOpen, onPick }: { label: string; value: string; min?: string; max?: string; start?: string; open: boolean; onOpen: () => void; onPick: (d: string) => void }) {
  return (
    <div className="tx-day">
      <button className={'date-btn pressable' + (value ? '' : ' is-empty')} aria-expanded={open} aria-label={`${label}：${value ? fmtCN(value) : '还没填'}`} onClick={onOpen}><span>{value ? fmtCN(value) : '选一天'}</span><small>{label}</small></button>
      {open && <Calendar value={value || undefined} min={min} max={max} start={start} onPick={onPick} />}
    </div>
  );
}

function Days({ f, set, year, y0 }: { f: TaxForm; set: (o: Partial<TaxForm>) => void; year: number; y0: number }) {
  const today = todayLocal(), [y, setY] = useState(year), [open, setOpen] = useState(asksArrived(year, y0) && !f.arrived ? 'arrived' : '');
  const asks = asksArrived(year, y0), from = y < y0 ? '' : y === y0 ? f.arrived || `${y}-01-01` : `${y}-01-01`, here = f.trips.map((t, i) => ({ t, i })).filter(({ t }) => t.out.startsWith(String(y)) || t.back.startsWith(String(y)));
  const put = (i: number, t: Trip): void => set({ trips: f.trips.map((x, j) => (j === i ? t : x)) });
  const flip = (k: string): void => setOpen(open === k ? '' : k);
  const add = (): void => { const t = nextTrip(f.trips, y, from, today), all = [...f.trips, t].sort((a, b) => a.out.localeCompare(b.out)); set({ trips: all }); setOpen(''); SFX.tick(); haptic(); };
  return (
    <>
      {asks && <DayPick label="第一次入境" value={f.arrived} min={`${y0}-01-01`} max={`${y0}-12-31` < today ? `${y0}-12-31` : today} start={`${y0}-08-15`} open={open === 'arrived'} onOpen={() => flip('arrived')} onPick={(d) => { set({ arrived: d, trips: f.trips.filter((t) => t.out >= d) }); setOpen(''); }} />}
      {(!asks || f.arrived) && <div className="tx-years" role="tablist">{[year, year - 1, year - 2].map((n) => <button key={n} role="tab" aria-selected={n === y} className={'pressable' + (n === y ? ' is-on' : '')} onClick={() => { setY(n); setOpen(''); }}><small>{n} 年</small><b>{daysIn(n, f, y0)} 天</b></button>)}</div>}
      {asks && !f.arrived ? null : y < y0 ? <p className="tx-note">这一年你还没来，写 0。</p> : (
        <>
          <YearBar year={y} from={from} trips={f.trips} onChange={put} />
          {here.length > 0 && <p className="tx-note">圆柄能左右拖，也能点下面的日子改。</p>}
          {here.map(({ t, i }) => (
            <div key={i} className="tx-trip">
              <DayPick label="离开美国" value={t.out} min={f.trips[i - 1]?.back ?? (asks && f.arrived ? f.arrived : undefined)} max={f.trips[i + 1] ? addDays(f.trips[i + 1].out, -1) : today} open={open === `o${i}`} onOpen={() => flip(`o${i}`)} onPick={(d) => { const late = f.trips[i + 1]?.out ?? '9999', b = addDays(d, 7); put(i, { out: d, back: t.back > d ? t.back : b < late ? b : late }); setOpen(`b${i}`); }} />
              <DayPick label="回到美国" value={t.back} min={addDays(t.out, 1)} max={f.trips[i + 1]?.out} start={t.out} open={open === `b${i}`} onOpen={() => flip(`b${i}`)} onPick={(d) => { put(i, { ...t, back: d }); setOpen(''); }} />
              <button className="text-btn pressable danger-text" onClick={() => { set({ trips: f.trips.filter((_, j) => j !== i) }); setOpen(''); SFX.untick(); haptic(); }}>删掉这一次</button>
            </div>
          ))}
          <button className="outline pressable" onClick={add}>{here.length ? `${y} 年还离开过一次` : `${y} 年离开过美国`}</button>
        </>
      )}
    </>
  );
}

function Entry({ f, set, known, year }: { f: TaxForm; set: (o: Partial<TaxForm>) => void; known: string; year: number }) {
  const [open, setOpen] = useState(!f.entry && !known), v = f.entry || known;
  return (
    <>
      <DayPick label={f.entry ? '你选的' : known ? '按你填的出入境算的' : '最近一次入境'} value={v} max={`${year}-12-31`} start={v || `${year}-08-15`} open={open} onOpen={() => setOpen(!open)} onPick={(d) => { set({ entry: d }); setOpen(false); }} />
      {v && <div className="tx-val"><small>表上写</small><b>F-1, {usDate(v)}</b></div>}
      {known && f.entry && f.entry !== known && <button className="text-btn left pressable" onClick={() => set({ entry: '' })}>还是用 {fmtShortCN(known)}</button>}
    </>
  );
}
