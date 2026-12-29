// 爸妈点开邀请后看到的第一屏。现在是给孩子看的预览。
import { useEffect, useRef } from 'react';
import { useTilt } from '../components/Motion';
import { Header } from '../components/Parts';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { rise, sweep } from '../lib/motion';
import { visibleStations } from '../lib/progress';
import { isShared, useIsPreview, useViewProfile } from '../lib/store';
import { useNav } from '../nav';

/** onStart：爸妈真的打开链接时，点"开始查看"之后做什么；预览时不传，接到父母版主屏 */
export function Welcome({ onStart }: { onStart?: () => void }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const nav = useNav();
  const s = stationById(p.current);
  const list = visibleStations(p);
  const pos = list.findIndex((x) => x.id === s.id);
  const [y, m] = p.programEnd.split('-').map(Number);
  const root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLDivElement>(null);
  useTilt(ticket);
  useEffect(() => {
    if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 220, gap: 70 });
    const t = setTimeout(() => ticket.current && sweep(ticket.current), 800);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="screen parent">
      {preview ? <Header title="爸妈第一次打开" sub="预览 · 他们点开链接后看到的" /> : <div className="top-pad" />}
      <div className="scroll" ref={root}>
        <div className="hello rise"><span className="muted">您好</span><h1>孩子邀请您<br />查看留学路线</h1></div>
        <div className="lift rise"><div className="ticket" ref={ticket}>
          <div className="ticket-top">
            <span className="ticket-kicker">{schoolById(p.school).short}{isShared(p, 'deadlines') ? ` · ${y} 年 ${m} 月毕业` : ''}</span>
            <b className="welcome-big">现在走到第 {pos + 1} 站，共 {list.length} 站</b>
          </div>
          <div className="ticket-stub col"><span>孩子现在在“{s.name}”这一站，也就是{s.parent.alias}。</span></div>
        </div></div>

        <span className="label rise">在这里，您可以</span>
        <div className="card list rise">
          <div className="plain-row">看到孩子走到哪一步，每一步是什么意思</div>
          <div className="plain-row">有疑问先在这里查，不用急着问孩子</div>
          <div className="plain-row">孩子有好消息时，第一时间收到</div>
        </div>
        <p className="footnote rise">您看到的内容由孩子决定。这里不会显示孩子的位置，也不会要求您转账或提供银行信息。</p>
      </div>
      <div className="footer"><button className="primary pressable big-btn" onClick={onStart ?? (() => nav.push({ name: 'parent' }))}>开始查看</button></div>
    </div>
  );
}
