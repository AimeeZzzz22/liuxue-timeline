// 算出来的结论：最上面一句大字，下面几样够不够、要不要准备。每件事的页面和“读研读博的申请”都用它。
import type { Outcome } from '../lib/events';
import { Check } from './Icons';
import { Phrases } from './Phrases';

const MARK = { ok: 'ok', bad: 'fix', unk: 'unknown', later: 'unknown' }, SIGN = { ok: '✓', bad: '!', unk: '?', later: '…' };

export function Result({ out }: { out: Pick<Outcome, 'warn' | 'head' | 'sub' | 'checks'> }) {
  return <><ResultHead out={out} /><Checks xs={out.checks} /></>;
}

export function ResultHead({ out }: { out: Pick<Outcome, 'warn' | 'head' | 'sub'> }) {
  return (
    <div className="ev-head">
      <span className={'ev-ico' + (out.warn ? ' is-warn' : '')} aria-hidden="true">{out.warn ? '!' : <Check size={24} />}</span>
      <span><h2>{out.head}</h2><small><Phrases text={out.sub} /></small></span>
    </div>
  );
}

export function Checks({ xs }: { xs: Outcome['checks'] }) {
  if (!xs?.length) return null;
  return (
    <div className="card ev-checks">
      {xs.map((c) => <div key={c.key}><span className={'mark mark-' + MARK[c.state]} aria-hidden="true">{SIGN[c.state]}</span><span><b>{c.name}</b><small>{c.text}</small></span></div>)}
    </div>
  );
}
