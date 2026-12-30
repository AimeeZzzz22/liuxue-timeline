// 父母版"问一问"。问题跟着孩子现在这一站走；全部是预设内容。
import { useEffect, useRef, useState } from 'react';
import { Fold } from '../components/Accordion';
import { Header } from '../components/Parts';
import { QUESTIONS, type Question } from '../content/questions';
import { POLICY_LABEL, VERIFIED_ON, stationById } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { rise } from '../lib/motion';
import { SFX } from '../lib/sound';
import { useIsPreview, useViewProfile } from '../lib/store';

/** 一组问题，同一时间只展开一条。first：进来时先展开第几条，-1 是都不展开 */
export function QAList({ qs, first = 0 }: { qs: Question[]; first?: number }) {
  const [open, setOpen] = useState(first);
  const [copied, setCopied] = useState(-1);
  const copy = async (text: string, i: number) => {
    try { await navigator.clipboard.writeText(text); } catch { /* 有的浏览器不让复制，按钮上照样给个反馈 */ }
    setCopied(i);
    SFX.tick();
    setTimeout(() => setCopied(-1), 1800);
  };
  return (
    <>
      {qs.map((x, i) => (
        <div className="rise" key={x.q}>
          <Fold open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} head={x.q}>
            <span>{x.a}</span>
            {x.policy && <span className={'chip policy-' + x.policy}>{POLICY_LABEL[x.policy]}</span>}
            {x.askKid && (
              <div className="suggest">
                <span className="soft-title">可以这样问</span>
                <span>“{x.askKid}”</span>
                <button className="mini-btn pressable" onClick={() => copy(x.askKid!, i)}>{copied === i ? '已复制' : '复制这句话'}</button>
              </div>
            )}
            {x.source && <span className="source-plain">来源：{x.source} · 核对于 {fmtShortCN(VERIFIED_ON)}</span>}
          </Fold>
        </div>
      ))}
    </>
  );
}

export function Ask() {
  const p = useViewProfile();
  const preview = useIsPreview();
  const s = stationById(p.current);
  const qs = QUESTIONS[s.id] ?? [];
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 220, gap: 45 }); }, []);

  return (
    <div className="screen parent">
      <Header title="问一问" sub={(preview ? '爸妈版预览 · ' : '') + '先在这里查，不用急着问孩子'} />
      <div className="scroll" ref={root}>
        <div className="now-strip rise"><b>孩子现在这一站：{s.name}</b><span className="chip chip-primary">办理中</span></div>
        <span className="label rise">这一站，家长常问的</span>
        <QAList qs={qs} />
        <p className="footnote rise">这里的回答是整理好的说明，不是法律意见。孩子走到下一站时，这里的问题会跟着换。其他站的问题，可以在“整条路线”里点开那一站看。</p>
      </div>
    </div>
  );
}
