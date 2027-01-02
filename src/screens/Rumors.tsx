// 父母版"最近流传的说法"。看到文章拿不准，先来这里对一对。由团队维护的列表，不用 AI。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Fold } from '../components/Accordion';
import { Header } from '../components/Parts';
import { RUMORS, RUMORS_VERIFIED_ON, type Rumor } from '../content/rumors';
import { fmtShortCN } from '../lib/dates';
import { rise } from '../lib/motion';
import { SFX } from '../lib/sound';
import { useIsPreview, useViewProfile } from '../lib/store';

function shareText(r: Rumor): string {
  return `“${r.claim}”\n结论：${r.label}\n${r.fact}\n对孩子的影响：${r.impact}\n来源：${r.source}（核对于 ${fmtShortCN(RUMORS_VERIFIED_ON)}）`;
}

export function Rumors() {
  const p = useViewProfile();
  const preview = useIsPreview();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 220, gap: 45 }); }, []);

  // 和孩子现在这一站有关的排在前面
  const list = useMemo(() => {
    const key = q.trim().toLowerCase();
    const hit = RUMORS.filter((r) => !key || (r.claim + r.fact + r.label).toLowerCase().includes(key));
    return [...hit].sort((a, b) => Number(b.stations.includes(p.current)) - Number(a.stations.includes(p.current)));
  }, [q, p.current]);

  const share = async (r: Rumor) => {
    const text = shareText(r);
    try {
      if (navigator.share) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setSent(r.id);
      SFX.tick();
      setTimeout(() => setSent(null), 1800);
    } catch { /* 用户取消了分享 */ }
  };

  return (
    <div className="screen parent">
      <Header title="最近流传的说法" sub={(preview ? '爸妈版预览 · ' : '') + '看到文章拿不准，先来对一对'} />
      <div className="scroll" ref={root}>
        <label className="search rise">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜关键词，比如 OPT、抽签" aria-label="搜索说法" enterKeyHint="search" />
        </label>

        {list.map((r) => (
          <div className="rise" key={r.id}>
            <Fold open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} head={<><span className="claim">“{r.claim}”</span><span className="claim-tags"><span className={'chip verdict-' + r.verdict}>{r.label}</span>{r.stations.includes(p.current) && <span className="chip chip-soft">和孩子现在这一站有关</span>}</span></>}>
              <span>{r.fact}</span>
              <div className="suggest"><span><b className="soft-title">对孩子的影响：</b>{r.impact}</span></div>
              <div className="fold-foot">
                <span className="source-plain">来源：{r.source} · <span className="nb">核对于 {fmtShortCN(RUMORS_VERIFIED_ON)}</span></span>
                <button className="mini-btn outline-mini pressable" onClick={() => share(r)}>{sent === r.id ? '好了' : '转给家人'}</button>
              </div>
            </Fold>
          </div>
        ))}
        {list.length === 0 && <div className="card pad rise"><span className="card-title">没有找到</span><span>换一个关键词试试。这份列表由我们整理和更新，没有收录的说法不代表是真的或假的。</span></div>}
        <p className="footnote rise">这里写的不是法律意见。列表里没有的说法，不代表是真的或假的。拿不准时，以学校国际学生办公室和官方页面为准。</p>
      </div>
    </div>
  );
}
