// OPT 从哪天开始：毕业后的 60 天画成一条，拖到哪天就是哪天。下面马上写出选了这天会怎样。
import { useEffect, useRef, type PointerEvent as PE } from 'react';
import type { DoCtx } from '../content/doit';
import { addDays, daysBetween, fmtCN, fmtShortCN } from '../lib/dates';
import { optPick } from '../lib/doit';
import { fillDraft } from '../lib/draft';
import { clamp } from '../lib/motion';
import { SFX, haptic } from '../lib/sound';
import { Phrases } from './Phrases';

const WEEK = '日一二三四五六';
export function OptBar({ c }: { c: DoCtx }) {
  const at = c.v('optFrom'), want = /^\d{4}-/.test(c.a.want ?? '') ? c.a.want : c.a.want === 'now' ? addDays(c.end, 1) : undefined, x = optPick(c.p, at, want);
  const box = useRef<HTMLDivElement>(null), hold = useRef<number | null>(null), last = useRef(at), n = daysBetween(x.lo, x.hi), i = daysBetween(x.lo, x.from);
  useEffect(() => { last.current = at; }, [at]);
  const put = (d: string): void => { if (d === last.current) return; last.current = d; fillDraft(c.at('optFrom'), d); haptic(); };
  const go = (e: PE): void => { const r = box.current!.getBoundingClientRect(); put(addDays(x.lo, clamp(Math.round(((e.clientX - r.left - 14) / (r.width - 28)) * n), 0, n))); };
  const step = (k: number): void => { put(addDays(x.lo, clamp(i + k, 0, n))); SFX.tick(); };
  const marks = [x.lo, addDays(x.lo, Math.round(n / 2)), x.hi], dow = WEEK[new Date(x.from + 'T00:00:00Z').getUTCDay()], today = c.today;
  return (
    <div className="ob">
      <div className="ob-day" aria-live="polite"><b>{at ? fmtShortCN(x.from) : '拖到你想要的那天'}</b>{at && <small>{x.from.slice(0, 4)} 年，周{dow}，毕业后第 {i + 1} 天</small>}</div>
      <div className="ob-bar" ref={box} role="slider" tabIndex={0} aria-label="OPT 从哪天开始" aria-valuemin={0} aria-valuemax={n} aria-valuenow={i} aria-valuetext={at ? fmtCN(x.from) : '还没选'}
        onPointerDown={(e) => { hold.current = e.pointerId; try { box.current!.setPointerCapture(e.pointerId); } catch { /* 手指已经离开了 */ } go(e); }}
        onPointerMove={(e) => { if (hold.current === e.pointerId) go(e); }} onPointerUp={() => { if (hold.current !== null) SFX.tick(); hold.current = null; }} onPointerCancel={() => { hold.current = null; }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } }}>
        <i><u style={{ width: `${(i / n) * 100}%` }} /></i>
        <b className={at ? '' : 'is-wait'} style={{ left: `calc(14px + (100% - 28px) * ${i / n})` }} />
      </div>
      <div className="ob-ends"><span>{fmtShortCN(marks[0])}</span><span>{fmtShortCN(marks[1])}</span><span>{fmtShortCN(marks[2])}</span></div>
      {at && <div className="ob-fine"><button className="mini-btn outline-mini pressable" onClick={() => step(-1)} aria-label="早一天">早一天</button><button className="mini-btn outline-mini pressable" onClick={() => step(1)} aria-label="晚一天">晚一天</button></div>}
      {at ? (
        <ul className="ob-so">
          <li><b>{fmtCN(x.end)}</b><span>12 个月用到这天</span></li>
          {x.gap !== undefined
            ? <li className={x.gap > 90 ? 'is-bad' : ''}><b>{x.gap === 0 ? '一天也不算' : `${x.gap} 天`}</b><span><Phrases text={x.gap === 0 ? '开始那天就上班，不数失业天数' : `到 ${fmtShortCN(want!)}上班，这些天算失业，上限 90 天`} /></span></li>
            : <li><b>最多空 90 天</b><span><Phrases text={`从 ${fmtShortCN(x.from)}起，没有工作的日子就开始数`} /></span></li>}
          {x.stemFrom && <li><b>{fmtCN(x.stemFrom)}</b><span>这天起，能交 24 个月的延期</span></li>}
        </ul>
      ) : <p className="ob-tip"><Phrases text="有工作的，选上班那天或者早几天。还在找的，选晚一点，能多找一阵。" /></p>}
      {at && x.from > addDays(today, 0) && daysBetween(today, x.from) < 90 && <p className="ob-tip"><Phrases text={`离这天只有 ${daysBetween(today, x.from)} 天。平均要等 90 到 120 天，卡没到手就不能上班。`} /></p>}
    </div>
  );
}
