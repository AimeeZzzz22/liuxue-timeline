// 告诉爸妈的面板：小路线上办完一步、又是好消息的，票已经盖好章，在这里决定发不发。
// 点“告诉爸妈”，把这张票的链接交给手机的分享菜单（见 lib/snapshot.ts）。真的发出去了，票才会送走、画对勾。
import { useEffect, useRef, useState } from 'react';
import { useTilt } from '../components/Motion';
import { Seal } from '../components/Seal';
import { useSheet } from '../components/Sheet';
import { milestone } from '../content/milestones';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { todayLocal } from '../lib/dates';
import { REDUCED, landSeal, mix, spring, sweep, tween } from '../lib/motion';
import { visibleStations } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { ensureShare } from '../lib/sharing';
import { buildSnapshot, shareLink, shareUrl, syncUrl } from '../lib/snapshot';
import { syncEnabled } from '../lib/sync';
import { update, useProfile } from '../lib/store';

export function StampSheet({ id, k }: { id: number; k: string }) {
  const p = useProfile();
  const sheet = useSheet();
  const today = todayLocal();
  const station = stationById(id), m = milestone(id, k);
  const pos = visibleStations(p).findIndex((x) => x.id === id);
  // 每学期都有的那个章，说的是最近那一次
  const at = p.stamps.map((x) => x.station === id && x.key === k).lastIndexOf(true), on = p.stamps[at]?.date ?? today;
  const [phase, setPhase] = useState<'ask' | 'sent' | 'copied'>('ask');
  const [busy, setBusy] = useState(false);
  // 票已经送出去了：之后这一屏不再显示票，显示对勾
  const [flown, setFlown] = useState(false);
  const [offline, setOffline] = useState(false);

  const pass = useRef<HTMLDivElement>(null), pw = useRef<HTMLDivElement>(null), seal = useRef<SVGSVGElement>(null), ring = useRef<HTMLDivElement>(null);
  const msg = useRef<HTMLDivElement>(null), acts = useRef<HTMLDivElement>(null), ok = useRef<HTMLDivElement>(null);
  const tilt = useTilt(pass, { max: 9, press: 0.985, lift: 0.25 });

  // 面板升起来站稳以后，章落下
  useEffect(() => {
    const t = setTimeout(async () => {
      if (!seal.current || !pw.current) return;
      await landSeal(seal.current, pw.current, ring.current, tilt.current);
      SFX.thump();
      haptic(2);
      if (pass.current) sweep(pass.current, 800);
    }, 420);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 界面换到新的一步之后，文字和按钮依次进场；票送出去之后画对勾
  useEffect(() => {
    if (phase === 'ask' || REDUCED) return;
    if (msg.current) spring(msg.current, (q) => ({ opacity: Math.min(1, q * 1.6), transform: `translateY(${mix(10, 0, q)}px)`, filter: `blur(${Math.max(0, mix(3, 0, q * 1.5))}px)` }), { stiffness: 320, damping: 24 });
    if (acts.current) [...acts.current.children].forEach((b, i) => spring(b, (q) => ({ transform: `translateY(${mix(10, 0, q)}px)`, opacity: Math.min(1, q * 1.5) }), { stiffness: 300, damping: 24, delay: i * 50 }));
  }, [phase]);
  useEffect(() => {
    const el = ok.current;
    if (!flown || !el) return;
    if (REDUCED) { el.querySelectorAll<SVGElement>('circle,path').forEach((x) => { x.style.strokeDashoffset = '0'; }); return; }
    tween(el.querySelector('circle')!, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' });
    tween(el.querySelector('path')!, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 240, delay: 330, easing: 'cubic-bezier(.3,.7,.2,1)' });
    spring(el.querySelector('svg')!, (q) => ({ transform: `scale(${mix(0.8, 1, q)})` }), { stiffness: 300, damping: 15 });
  }, [flown]);

  if (!m) return null;

  // 告诉爸妈：先把链接交给分享菜单。真的发出去了，票才抬起来、送走，然后画出对勾。
  const tell = async () => {
    if (!pw.current) return;
    setBusy(true);
    const stamps = at < 0 ? [...p.stamps, { station: id, key: k, date: on, told: true }] : p.stamps.map((x, i) => (i === at ? { ...x, told: true } : x));
    const told = { ...p, stamps };
    const focus = { station: id, key: k };
    let url: string;
    if (syncEnabled) {
      // 先把"这个章也给爸妈看"存到服务器，再发链接；没连上就不发，免得发出去一个打不开的链接
      const s = await ensureShare(told, today);
      if (!s.ok) { setBusy(false); setOffline(true); return; }
      url = syncUrl(s.token, focus);
    } else {
      url = shareUrl(buildSnapshot(told, today, focus), 'c');
    }
    setOffline(false);
    const r = await shareLink({ title: m.parent.title, text: `${m.label}，点开看看这是什么意思。`, url });
    if (r === 'cancelled' || r === 'failed') { setBusy(false); return; }
    update({ stamps, lastShared: today });
    if (r === 'copied') { setPhase('copied'); setBusy(false); SFX.tick(); return; }
    if (!REDUCED) {
      await tween(pw.current, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(8px) scale(1.035)' }], { duration: 170, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished;
      SFX.whoosh();
      await tween(pw.current, [{ transform: 'translateY(8px) scale(1.035) rotate(0deg)' }, { transform: 'translateY(-125vh) scale(.86) rotate(-5deg)' }], { duration: 420, easing: 'cubic-bezier(.5,0,.75,.2)' }).finished;
    }
    setFlown(true);
    setPhase('sent');
    setBusy(false);
    SFX.chime();
    haptic();
  };

  const TEXT = {
    ask: offline ? ['没连上服务器', '链接还没发。连上网后再点一次就行'] : ['要告诉爸妈吗', '发个链接，他们点开就能看到这张票和它的意思'],
    sent: ['已经发给爸妈', '他们点开链接，就能看到这张票和它的意思'],
    copied: ['链接已复制', '去微信粘贴给爸妈，他们点开就能看到这张票']
  }[phase];

  return (
    <>
      <span className="cap">{station.name}{pos >= 0 ? ` · 第 ${pos + 1} 站` : ''}</span>
      <div className="stage">
        {!flown && (
          <div className="pw lift" ref={pw}>
            <div className="ticket pass" ref={pass}>
              <div className="ticket-top">
                <div className="ticket-row"><span className="ticket-kicker">留学路线 · {schoolById(p.school).short}</span>{pos >= 0 && <span className="chip chip-primary">第 {pos + 1} 站</span>}</div>
                <span className="big">{m.seal}</span>
                <span className="ticket-goal">{m.label}</span>
              </div>
              <div className="ticket-stub">
                <span><small>日期</small><b className="num">{on.replace(/-/g, '.')}</b></span>
                <span><small>这一站</small><b className="stub-text">{station.name}</b></span>
              </div>
              <div className="ringfx" ref={ring} />
              <Seal ref={seal} text={m.seal} date={on} size={124} className="on-ticket" />
            </div>
          </div>
        )}
        {flown && (
          <div className="ok" ref={ok}>
            <svg width="76" height="76" viewBox="0 0 76 76" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><circle pathLength="1" cx="38" cy="38" r="33" transform="rotate(-90 38 38)" /><path pathLength="1" d="M24 39l10 10 19-21" /></svg>
          </div>
        )}
        <div className="msg" ref={msg}><b>{TEXT[0]}</b><span>{TEXT[1]}</span></div>
      </div>
      <div className="acts" ref={acts}>
        {phase === 'ask'
          ? <><button className="primary pressable" disabled={busy} onClick={tell}>告诉爸妈</button><button className="text-btn pressable" style={{ visibility: busy ? 'hidden' : 'visible' }} onClick={() => sheet.close()}>先不说</button></>
          : <button className="primary pressable" onClick={() => sheet.close()}>完成</button>}
      </div>
    </>
  );
}
