// “照着办”那几页里用的几块：写好的信、表上一格一格写什么、一样一样勾的材料。
import { useEffect, useRef, useState } from 'react';
import type { FillKey, FormRow, Letter, TickRow } from '../content/doit';
import { FILLS, type DoCtx } from '../content/doit';
import { copy } from '../lib/carry';
import { blanksIn, mailto, parts, plainOf } from '../lib/doit';
import { flipTick, useDraft } from '../lib/draft';
import { SFX, haptic } from '../lib/sound';
import { Phrases, words } from './Phrases';

/** 去填一个或几个空 */
export type Ask = (run: FillKey[], /** 重新填一遍，不带上次的 */ fresh?: boolean) => void;

/** 一段字，空的地方能点：没填的是橙色，填过的是蓝色，都能点开改 */
export function Filled({ text, c, ask }: { text: string; c: DoCtx; ask: Ask }) {
  return <>{parts(text, c).map((x, i) => ('text' in x ? <span key={i}>{words(x.text)}</span> : <span key={i}>{x.lead}<Gap k={x.k} show={x.show} ask={ask} /></span>))}</>;
}

/** 一个空。用能跟着换行的字，不用按钮：填进去的一长句，在按钮里会自成一块 */
function Gap({ k, show, ask }: { k: FillKey; show: string; ask: Ask }) {
  return <span role="button" tabIndex={0} className={'do-gap' + (show ? ' is-on' : '')} aria-label={`${FILLS[k].label}：${show || '还没填'}`} onClick={() => ask([k])} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ask([k]); } }}>{show || FILLS[k].label}</span>;
}

/** 复制以后，按钮上停两秒“已复制” */
export function CopyBtn({ text, label, cls }: { text: string; label: string; cls: string }) {
  const [ok, setOk] = useState(false), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  return <button className={cls + ' pressable'} onClick={() => { void copy(text); SFX.tick(); haptic(); setOk(true); clearTimeout(t.current); t.current = window.setTimeout(() => setOk(false), 2200); }}>{ok ? '已复制' : label}</button>;
}

export function LetterCard({ x, c, ask }: { x: Letter; c: DoCtx; ask: Ask }) {
  const left = blanksIn(c, x.subject, x.text), text = plainOf(x.text, c), subject = x.subject ? plainOf(x.subject, c) : '';
  return (
    <div className={'do-letter' + (x.plain ? ' is-plain' : '')}>
      {(x.mailTo || x.subject) && <div className="do-top" lang="en">{x.mailTo && <span><i>To</i>{x.mailTo}</span>}{x.subject && <span><i>Subject</i><b><Filled text={x.subject} c={c} ask={ask} /></b></span>}</div>}
      <div className="do-text" lang="en"><Filled text={x.text} c={c} ask={ask} /></div>
      {x.note && <p className="do-note"><Phrases text={x.note} /></p>}
      {!x.say && <div className="do-act">
        {left.length > 0
          ? <><button className="primary pressable" onClick={() => ask(left)}>填 {left.length} 个空</button><CopyBtn cls="text-btn" text={text} label="先复制" /></>
          : x.plain ? <CopyBtn cls="primary" text={text} label="复制" />
          : <><a className="primary pressable" href={mailto(x.mailTo, subject, text)}>用邮件打开</a><CopyBtn cls="text-btn" text={text} label="复制正文" /></>}
        {left.length === 0 && x.next && <button className="text-btn pressable" onClick={() => ask(x.next!.run, true)}>{x.next.label}</button>}
      </div>}
    </div>
  );
}

export function FormRows({ xs, c, ask }: { xs: FormRow[]; c: DoCtx; ask: Ask }) {
  const left = blanksIn(c, ...xs.map((r) => r.a));
  return (
    <div className="do-rows">
      {xs.map((r) => {
        const ready = r.copy && !blanksIn(c, r.a).length;
        return (
          <div key={r.q}>
            <span><small lang="en">{r.q}</small><b><Filled text={r.a} c={c} ask={ask} /></b>{r.why && <span className="do-why"><Phrases text={r.why} /></span>}</span>
            {ready && <CopyBtn cls="mini-btn outline-mini" text={plainOf(r.a, c)} label="复制" />}
            {r.tel && <a className="mini-btn outline-mini pressable" href={`tel:${r.tel}`}>打电话</a>}
          </div>
        );
      })}
      {left.length > 0 && <button className="mini-btn pressable do-fill" onClick={() => ask(left)}>填 {left.length} 个空</button>}
    </div>
  );
}

/** 勾过的只记在这台手机上 */
export function Ticks({ xs, base }: { xs: TickRow[]; base: string }) {
  const { t } = useDraft();
  return (
    <div className="do-ticks">
      {xs.map((x) => {
        const k = `${base}.${x.key}`, on = !!t[k];
        return (
          <button key={x.key} className="check pressable" role="checkbox" aria-checked={on} onClick={() => { if (flipTick(k)) SFX.tick(); else SFX.untick(); haptic(); }}>
            <span className={'mark mark-todo' + (on ? ' is-on' : '')} aria-hidden="true">{on ? '✓' : ''}</span>
            <span><b>{words(x.t)}</b>{x.d && <small>{words(x.d)}</small>}</span>
          </button>
        );
      })}
    </div>
  );
}
