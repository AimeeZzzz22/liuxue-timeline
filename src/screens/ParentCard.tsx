// 爸妈收到的那张"好消息"卡片。现在是给孩子看的预览。
import { useEffect, useRef } from 'react';
import { useTilt } from '../components/Motion';
import { Header } from '../components/Parts';
import { landSeal, rise, sweep } from '../lib/motion';
import { SFX } from '../lib/sound';
import { Seal } from '../components/Seal';
import { milestone } from '../content/milestones';
import { fmtShortCN } from '../lib/dates';
import { parentStations } from '../lib/progress';
import { useState } from 'react';
import { useIsPreview, useViewProfile } from '../lib/store';
import { openTell } from '../lib/tell';
import { useNav } from '../nav';

const REPLIES = ['太好了，辛苦了！', '为你高兴，注意休息。', '周末视频庆祝一下？'];

/** root：爸妈直接从链接打开这张卡片，它就是第一屏，没有返回 */
export function ParentCard({ station, k, root: isRoot = false }: { station: number; k: string; root?: boolean }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const nav = useNav();
  const [copied, setCopied] = useState('');
  const reply = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* 复制不了也给个反馈 */ }
    setCopied(text);
    SFX.tick();
    setTimeout(() => setCopied(''), 2200);
  };
  const m = milestone(station, k);
  // 每学期都有的那个章，说最近那一次
  const rec = [...p.stamps].reverse().find((x) => x.station === station && x.key === k);
  const list = parentStations(p);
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
      if (ticket.current) sweep(ticket.current, 800);
    }, 520);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!m || !rec) return null;

  return (
    <div className="screen parent">
      {isRoot ? <div className="top-pad" /> : <Header title={preview ? '爸妈会收到的卡片' : '孩子的好消息'} sub={preview ? '预览' : fmtShortCN(rec.date)} />}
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
        {REPLIES.map((r) => <button key={r} className="card reply rise pressable" onClick={() => reply(r)}>{r}<small>{copied === r ? '已复制，去微信发给孩子' : ''}</small></button>)}
        <p className="footnote rise">{preview ? '爸妈点一句会复制下来，再去微信发给你。' : '点一句会复制下来，再去微信发给孩子。'}</p>
        {isRoot && <button className="outline pressable rise" onClick={() => nav.push({ name: 'parent' })}>看看孩子的整条路线</button>}
      </div>
      {preview && !p.demo && <div className="footer"><button className="primary pressable" onClick={() => openTell(station, k)}>{rec.told ? '再发一次给爸妈' : '告诉爸妈'}</button></div>}
    </div>
  );
}
