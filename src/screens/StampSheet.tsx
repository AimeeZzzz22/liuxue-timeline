// 盖章面板。一张票，章落在票上。
// 盖完可以"告诉爸妈"：把这张票的链接交给手机的分享菜单（见 lib/snapshot.ts）。真的发出去了，票才会送走、画对勾。
import { useEffect, useRef, useState } from 'react';
import { useTilt } from '../components/Motion';
import { Seal } from '../components/Seal';
import { useSheet } from '../components/Sheet';
import { MILESTONES } from '../content/milestones';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtYM, todayLocal } from '../lib/dates';
import { REDUCED, landSeal, mix, spring, sweep, tween } from '../lib/motion';
import { goToStation } from '../lib/move';
import { visibleStations } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { ensureShare } from '../lib/sharing';
import { buildSnapshot, shareLink, shareUrl, syncUrl } from '../lib/snapshot';
import { syncEnabled } from '../lib/sync';
import { update, useProfile } from '../lib/store';

export interface StampResult { key?: string; preview?: boolean; /** 盖完章进了下一站 */ moved?: boolean }

export function StampSheet({ id, place }: { id: number; place: 'top' | 'bottom' }) {
  const p = useProfile();
  const sheet = useSheet();
  const today = todayLocal();
  const station = stationById(id);
  const list = visibleStations(p);
  const pos = list.findIndex((x) => x.id === id);
  const next = list[pos + 1];
  const options = MILESTONES[id] ?? [];
  const taken = useRef(new Set(p.stamps.filter((x) => x.station === id).map((x) => x.key))).current;
  const free = options.filter((m) => !taken.has(m.key));
  const [sel, setSel] = useState(free[0]?.key ?? '');
  const [phase, setPhase] = useState<'pick' | 'done' | 'sent' | 'copied' | 'next'>('pick');
  const [busy, setBusy] = useState(false);
  // 票已经送出去了：之后这一屏不再显示票，显示对勾
  const [flown, setFlown] = useState(false);
  const [offline, setOffline] = useState(false);
  const m = options.find((x) => x.key === sel);

  const pass = useRef<HTMLDivElement>(null), pw = useRef<HTMLDivElement>(null), seal = useRef<SVGSVGElement>(null), ring = useRef<HTMLDivElement>(null);
  const msg = useRef<HTMLDivElement>(null), acts = useRef<HTMLDivElement>(null), big = useRef<HTMLSpanElement>(null), ok = useRef<HTMLDivElement>(null);
  const tilt = useTilt(pass, { max: 9, press: 0.985, lift: 0.25 });

  // 界面换到新的一步之后，文字和按钮依次进场；票送出去之后画对勾
  useEffect(() => {
    if (phase === 'pick' || REDUCED) return;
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

  const pick = (key: string) => {
    if (key === sel || busy) return;
    setSel(key);
    SFX.tick();
    if (big.current && !REDUCED) spring(big.current, (q) => ({ opacity: Math.min(1, q * 1.6), transform: `translateY(${mix(8, 0, q)}px)`, filter: `blur(${Math.max(0, mix(3, 0, q * 1.5))}px)` }), { stiffness: 320, damping: 24 });
  };

  const stamp = async () => {
    if (!m || !seal.current || !pw.current) return;
    setBusy(true);
    await landSeal(seal.current, pw.current, ring.current, tilt.current);
    SFX.thump();
    haptic(2);
    update({ stamps: [...p.stamps, { station: id, key: m.key, date: today }] });
    sheet.setResult({ key: m.key } satisfies StampResult);
    if (pass.current) { const el = pass.current; setTimeout(() => sweep(el, 800), 220); }
    await new Promise((r) => setTimeout(r, 260));
    if (msg.current && !REDUCED) await tween(msg.current, [{ opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-8px)', filter: 'blur(3px)' }], { duration: 140, easing: 'ease-in', hold: false }).finished;
    setPhase('done');
    setBusy(false);
  };

  // 告诉爸妈：先把链接交给分享菜单。真的发出去了，票才抬起来、送走，然后画出对勾。
  const tell = async () => {
    if (!m || !pw.current) return;
    setBusy(true);
    const stamps = (p.stamps.some((x) => x.station === id && x.key === m.key) ? p.stamps : [...p.stamps, { station: id, key: m.key, date: today }]).map((x) => (x.station === id && x.key === m.key ? { ...x, told: true } : x));
    const told = { ...p, stamps };
    const focus = { station: id, key: m.key };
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

  const moveOn = () => {
    if (!next) return;
    update({ doneWhen: { ...p.doneWhen, [id]: fmtYM(today).replace('.', '-') } });
    goToStation(next.id, place);
    sheet.setResult({ key: m?.key, moved: true } satisfies StampResult);
    sheet.close();
  };
  const canMoveOn = !!(m?.completes && next);
  // 告诉完爸妈，或者选了只留给自己之后：这一站走完了就问要不要进入下一站，否则收起
  const afterTell = () => { if (canMoveOn) setPhase('next'); else sheet.close(); };

  const TEXT = {
    pick: ['这一步办成了吗', '盖了章，它会留在你的路线上'],
    done: offline ? ['没连上服务器', '章已经盖好了。告诉爸妈这一步可以稍后再试'] : ['盖好了', '按住这张票可以晃一晃看'],
    sent: ['已经发给爸妈', '他们点开链接，就能看到这张票和它的意思'],
    copied: ['链接已复制', '去微信粘贴给爸妈，他们点开就能看到这张票'],
    next: ['这一站走完了', `可以进入下一站：${next?.name ?? ''}`]
  }[phase];

  return (
    <>
      <span className="cap">{station.name} · 第 {pos + 1} 站</span>
      <div className="stage">
        {!flown && (
          <div className="pw lift" ref={pw}>
            <div className="ticket pass" ref={pass}>
              <div className="ticket-top">
                <div className="ticket-row"><span className="ticket-kicker">留学路线 · {schoolById(p.school).short}</span><span className="chip chip-primary">第 {pos + 1} 站</span></div>
                <span className="big" ref={big}>{m ? m.seal : '都盖过了'}</span>
                <span className="ticket-goal">{m ? m.label : '这一站的章都盖过了'}</span>
              </div>
              <div className="ticket-stub">
                <span><small>日期</small><b className="num">{today.replace(/-/g, '.')}</b></span>
                <span><small>这一站</small><b className="stub-text">{station.name}</b></span>
              </div>
              <div className="ringfx" ref={ring} />
              {m && <Seal ref={seal} text={m.seal} date={today} size={124} className="on-ticket" />}
            </div>
          </div>
        )}
        {flown && (
          <div className="ok" ref={ok}>
            <svg width="76" height="76" viewBox="0 0 76 76" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><circle pathLength="1" cx="38" cy="38" r="33" transform="rotate(-90 38 38)" /><path pathLength="1" d="M24 39l10 10 19-21" /></svg>
          </div>
        )}
        {phase === 'pick' && free.length > 1 && (
          <div className="opts" role="radiogroup" aria-label="选一个进展">
            {free.map((x) => <button key={x.key} role="radio" aria-checked={x.key === sel} className={'pressable' + (x.key === sel ? ' is-on' : '')} onClick={() => pick(x.key)}>{x.seal}</button>)}
          </div>
        )}
        <div className="msg" ref={msg}><b>{TEXT[0]}</b><span>{TEXT[1]}</span></div>
      </div>
      <div className="acts" ref={acts}>
        {phase === 'pick' && <><button className="primary pressable" disabled={!m || busy} onClick={stamp}>盖章</button><button className="text-btn pressable" style={{ visibility: busy ? 'hidden' : 'visible' }} onClick={() => sheet.close()}>先不盖</button></>}
        {phase === 'done' && <><button className="primary pressable" disabled={busy} onClick={tell}>告诉爸妈</button><button className="text-btn pressable" style={{ visibility: busy ? 'hidden' : 'visible' }} onClick={afterTell}>只留给自己</button></>}
        {(phase === 'sent' || phase === 'copied') && <button className="primary pressable" onClick={afterTell}>{canMoveOn ? '下一步' : '完成'}</button>}
        {phase === 'next' && <><button className="primary pressable" onClick={moveOn}>进入下一站</button><button className="text-btn pressable" onClick={() => sheet.close()}>先留在这一站</button></>}
      </div>
    </>
  );
}
