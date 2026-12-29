// 爸妈收到的那张"好消息"卡片。现在是给孩子看的预览。
import { useEffect, useRef } from 'react';
import { useTilt } from '../components/Motion';
import { Header } from '../components/Parts';
import { landSeal, rise, sweep } from '../lib/motion';
import { SFX, haptic } from '../lib/sound';
import { Seal } from '../components/Seal';
import { milestone } from '../content/milestones';
import { fmtShortCN } from '../lib/dates';
import { visibleStations } from '../lib/progress';
import { useProfile } from '../lib/store';

const REPLIES = ['太好了，辛苦了！', '为你高兴，注意休息。', '周末视频庆祝一下？'];

export function ParentCard({ station, k }: { station: number; k: string }) {
  const p = useProfile();
  const m = milestone(station, k);
  const rec = p.stamps.find((x) => x.station === station && x.key === k);
  const list = visibleStations(p);
  const pos = list.findIndex((x) => x.id === station);
  const root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null), seal = useRef<SVGSVGElement>(null);
  const tilt = useTilt(ticket, { max: 7 });
  useEffect(() => {
    if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 760, gap: 70 });
    // 页面滑进来站稳之后，章才落下
    const t = setTimeout(async () => {
      if (!seal.current || !wrap.current) return;
      await landSeal(seal.current, wrap.current, null, tilt.current);
      SFX.thump();
      haptic(2);
      if (ticket.current) sweep(ticket.current, 800);
    }, 520);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!m || !rec) return null;

  return (
    <div className="screen parent">
      <Header title="爸妈会收到的卡片" sub="预览" />
      <div className="scroll" ref={root}>
        <div className="lift" ref={wrap}><div className="ticket" ref={ticket}>
          <div className="ticket-top good">
            <span className="chip chip-primary">好消息</span>
            <div className="good-row">
              <b>{m.parent.title}</b>
              <Seal ref={seal} text={m.seal} date={rec.date} size={112} className="on-ticket landing" />
            </div>
            <span className="ticket-kicker">{fmtShortCN(rec.date)} · 第 {pos + 1} 站，共 {list.length} 站</span>
          </div>
          <div className="ticket-stub col">
            <span className="soft-title">这意味着</span>
            <span>{m.parent.means}</span>
            <span className="soft-title">接下来</span>
            <span>{m.parent.next}</span>
          </div>
        </div></div>

        <span className="label rise">回一句</span>
        {REPLIES.map((r) => <div key={r} className="card reply rise">{r}</div>)}
        <p className="footnote">爸妈点一句就能回复你。回复功能和邀请爸妈一起上线。</p>
      </div>
    </div>
  );
}
