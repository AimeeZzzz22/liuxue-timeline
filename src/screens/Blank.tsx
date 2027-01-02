// 信里的一个空：一次只问一个，填完接着下一个。同一家公司的几封信只填一次。
import { useLayoutEffect, useRef, useState } from 'react';
import { Calendar } from '../components/Calendar';
import { Header } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { FILLS, type FillKey } from '../content/doit';
import { addDays, todayLocal } from '../lib/dates';
import { HAN, ctxOf, doOf, tidy, type DoId } from '../lib/doit';
import { fillDraft, useDraft } from '../lib/draft';
import type { Answers } from '../lib/events';
import { moveDay } from '../lib/plan';
import { SFX, haptic } from '../lib/sound';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

export function Blank({ id, k: key, run, fresh, a }: { id: DoId; k: string; run: FillKey[]; fresh?: boolean; a?: Answers }) {
  const p = useProfile(), nav = useNav(), d = useDraft(), c = ctxOf(p, todayLocal(), id, key, a, d), page = doOf(id, key, c);
  const [i, setI] = useState(0), k = run[i], f = FILLS[k], was = (x: FillKey): string => (fresh ? '' : c.v(x)), [v, setV] = useState(() => was(k)), han = HAN.test(v), box = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null);
  const next = (val?: string): void => {
    if (val !== undefined) {
      // 计划里也有的日子，改计划；没有的才自己记
      const inPlan = !a && id !== 'x' && (k === 'from' ? key !== 'report0' : k === 'last') && moveDay(id, k as 'from' | 'last', val);
      fillDraft(c.at(k), inPlan ? '' : val);
      // 开始那天改到了结束那天之后：结束那天要重新填
      const end = k === 'from' ? 'to' : k === 'vfrom' ? 'vto' : undefined;
      if (end && c.v(end) && c.v(end) <= val) fillDraft(c.at(end), '');
    }
    SFX.tick();
    haptic();
    if (i + 1 < run.length) { setI(i + 1); setV(was(run[i + 1])); return; }
    if (run.length > 1) SFX.chime();
    nav.back();
  };
  // 返回先退一个空，退到头了才离开
  const back = (): void => { if (i > 0) { setI(i - 1); setV(c.v(run[i - 1])); } else nav.back(); };
  useLayoutEffect(() => {
    box.current?.scrollTo(0, 0);
    // 有大按钮可以选的，不弹键盘，不然会把按钮顶上去
    if (FILLS[run[i]].opts) return;
    // 键盘开着的时候接着下一个空，不用再点一次；刚进来时等页面滑到位
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), i ? 0 : 360);
    return () => clearTimeout(t);
  }, [i, run]);
  const ok = !!v.trim() && !han && (f.kind !== 'num' || /^\d{1,3}(\.\d)?$/.test(v.trim())), typed = f.kind === 'text' || f.kind === 'long' || f.kind === 'num';
  const lo = k === 'to' || k === 'vto' ? c.v(k === 'to' ? 'from' : 'vfrom') : '', start = v || (lo ? addDays(lo, 1) : undefined);
  return (
    <div className="screen">
      <Header title={page?.name ?? '填一下'} sub={run.length > 1 ? `第 ${i + 1} 个空，共 ${run.length} 个` : '改一下'} onBack={back} />
      <div className="scroll" ref={box}>
        <div className="tx-cell do-blank-page">
          <h1>{f.q}</h1>
          {f.hint && <p><Phrases text={f.hint} /></p>}
          {f.opts && <div className={'do-opts' + (f.kind === 'num' ? ' is-two' : '')}>{f.opts.map(([label, x]) => <button key={x} className="ev-opt pressable" aria-pressed={v === x} onClick={() => next(x)}>{label}</button>)}</div>}
          {f.kind === 'day' && <div className="card pad do-cal"><Calendar value={v || undefined} min={lo ? addDays(lo, 1) : undefined} start={start} onPick={(x) => next(x)} /></div>}
          {typed && <label><span>{f.opts ? '别的数' : f.label}</span><textarea ref={input} rows={f.kind === 'long' ? 3 : 1} className={f.kind === 'long' ? undefined : 'is-one'} inputMode={f.kind === 'num' ? 'decimal' : 'text'} maxLength={f.kind === 'long' ? 400 : 90} value={v} placeholder={f.hold ? `比如 ${f.hold}` : undefined} autoComplete="off" autoCapitalize={f.kind === 'long' ? 'none' : 'words'} autoCorrect="off" spellCheck={false} enterKeyHint="next" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (ok) next(tidy(k, v)); } }} /></label>}
          {k === 'prof' && ok && !/^(?:prof|dr)/i.test(v.trim()) && <p className="tx-note">前面加上 Professor 或 Dr.，更礼貌。</p>}
          {han && <p className="tx-bad">信是写给美国人看的，这里要写英文。</p>}
          {typed && <button className="primary pressable" disabled={!ok} onClick={() => next(tidy(k, v))}>{i + 1 < run.length ? '下一个' : '填进去'}</button>}
          {run.length > 1 && <button className="text-btn pressable" onClick={() => next()}>这个先空着</button>}
        </div>
      </div>
    </div>
  );
}
