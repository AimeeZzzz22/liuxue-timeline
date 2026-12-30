// 第一次打开看到的：一张空票。填学校和毕业日期，点"出票"，就是自己的路线。
import { useEffect, useRef, useState } from 'react';
import { Arrow } from '../components/Icons';
import { SCHOOLS } from '../content/schools';
import { STATIONS } from '../content/stations';
import { todayLocal } from '../lib/dates';
import { rise } from '../lib/motion';
import { inferCurrent } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { update } from '../lib/store';

export function FirstTicket() {
  const [school, setSchool] = useState('uiuc');
  const [end, setEnd] = useState('');
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 120, gap: 70 }); }, []);
  // 学校的颜色跟着选的走，票面当场变色
  useEffect(() => {
    const t = (SCHOOLS[school] ?? SCHOOLS.other).theme, el = document.documentElement.style;
    el.setProperty('--primary', t.primary); el.setProperty('--accent', t.accent); el.setProperty('--soft', t.soft);
    // 离开这一屏时交还给 app 自己设颜色（先清掉，回到默认；出票后 app 会按选的学校重新设）
    return () => { el.removeProperty('--primary'); el.removeProperty('--accent'); el.removeProperty('--soft'); };
  }, [school]);

  const issue = () => {
    if (!end) return;
    SFX.chime();
    haptic();
    update({ school, programEnd: end, stem: true, current: inferCurrent(end, todayLocal()), demo: false, peek: false, askStem: true, checked: {}, i20Issued: undefined, doneWhen: {}, stamps: [] });
  };

  return (
    <div className="screen first">
      <div className="scroll" ref={root}>
        <div className="first-lead rise">
          <span className="brand"><b>留学进度</b> SeaSync<i>测试版</i></span>
          <h1>先出一张<br />你自己的票</h1>
          <span>到了美国之后，签证、实习、OPT 这些手续每一步什么时候办、怎么办，都印在这张票上；爸妈也能看懂你走到了哪一步。填两项就够。</span>
        </div>

        <div className="lift rise"><div className="ticket is-blank">
          <span className="ticket-top">
            <span className="ticket-row"><span className="ticket-kicker">SeaSync</span><span className="ticket-kicker">还没出票</span></span>
            <span className="ticket-route"><span><small>从</small><b>— —</b></span><Arrow /><span className="right"><small>到</small><b>— —</b></span></span>
            <span className="ticket-dashes" aria-hidden="true">{STATIONS.map((x) => <i key={x.id} />)}</span>
          </span>
          <div className="ticket-stub col first-fields">
            <span className="label">学校</span>
            <div className="seg two" role="radiogroup" aria-label="学校">
              {[['uiuc', 'UIUC'], ['other', '其他学校']].map(([id, name]) => <button key={id} role="radio" aria-checked={school === id} className={'pressable' + (school === id ? ' is-on' : '')} onClick={() => setSchool(id)}>{name}</button>)}
            </div>
            <span className="label">哪天毕业</span>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="哪天毕业" />
            <span className="hint">就是 I-20 第一页上的 Program End Date。记不清先填大概的，之后能改。</span>
          </div>
        </div></div>
      </div>
      <div className="footer">
        <button className="primary pressable" disabled={!end} onClick={issue}>出票</button>
        <button className="text-btn pressable" onClick={() => update({ peek: true })}>先看看示例</button>
        <span className="first-note">不用注册。你填的内容只存在这台手机上。</span>
      </div>
    </div>
  );
}
