// 家长常问的问题，在每一步的说明里。全部是预设内容。
import { useState } from 'react';
import type { Question } from '../content/questions';
import { POLICY_LABEL, VERIFIED_ON } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { Fold } from './Accordion';
import { Copy } from './Copy';

/** 一组问题，同一时间只展开一条 */
export function QAList({ qs }: { qs: Question[] }) {
  const [open, setOpen] = useState(-1);
  return (
    <>
      {qs.map((x, i) => (
        <Fold key={x.q} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} head={x.q}>
          <span>{x.a}</span>
          {x.policy && <span className={'chip policy-' + x.policy}>{POLICY_LABEL[x.policy]}</span>}
          {x.askKid && (
            <div className="suggest">
              <span className="soft-title">可以这样问</span>
              <span>“{x.askKid}”</span>
              <Copy text={x.askKid} />
            </div>
          )}
          {x.source && <span className="source-plain">来源：{x.source} · <span className="nb">核对于 {fmtShortCN(VERIFIED_ON)}</span></span>}
        </Fold>
      ))}
    </>
  );
}
