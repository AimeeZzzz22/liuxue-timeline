// 盖章面板。一张票，章落在票上。
// FAMILY_LIVE：邀请爸妈上线之前，不能假装"已经告诉爸妈"，所以盖完之后只提供预览。上线后改成 true，会启用"告诉爸妈"那一步（票送出去、画对勾）。
import { useRef, useState } from 'react';
import { useTilt } from '../components/Motion';
import { Seal } from '../components/Seal';
import { useSheet } from '../components/Sheet';
import { MILESTONES } from '../content/milestones';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtYM, todayLocal } from '../lib/dates';
import { REDUCED, landSeal, mix, spring, sweep, tween } from '../lib/motion';
import { visibleStations } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { update, useProfile } from '../lib/store';

const FAMILY_LIVE = false;

export interface StampResult { key?: string; preview?: boolean }

export function StampSheet({ id }: { id: number }) {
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
  const [phase, setPhase] = useState<'pick' | 'done' | 'sent'>('pick');
  const [busy, setBusy] = useState(false);
  const m = options.find((x) => x.key === sel);

  const pass = useRef<HTMLDivElement>(null), pw = useRef<HTMLDivElement>(null), seal = useRef<SVGSVGElement>(null), ring = useRef<HTMLDivElement>(null);
  const msg = useRef<HTMLDivElement>(null), acts = useRef<HTMLDivElement>(null), big = useRef<HTMLSpanElement>(null), ok = useRef<HTMLDivElement>(null);
  const tilt = useTilt(pass, { max: 9, press: 0.985, lift: 0.25 });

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
    requestAnimationFrame(() => {
      if (REDUCED) return;
      if (msg.current) spring(msg.current, (q) => ({ opacity: Math.min(1, q * 1.6), transform: `translateY(${mix(10, 0, q)}px)`, filter: `blur(${Math.max(0, mix(3, 0, q * 1.5))}px)` }), { stiffness: 320, damping: 24 });
      if (acts.current) [...acts.current.children].forEach((b, i) => spring(b, (q) => ({ transform: `translateY(${mix(10, 0, q)}px)`, opacity: Math.min(1, q * 1.5) }), { stiffness: 300, damping: 24, delay: i * 50 }));
    });
  };

  // 告诉爸妈：票先抬起来一点，再送出去，然后画出对勾。等邀请爸妈上线后启用。
  const tell = async () => {
    if (!pw.current) return;
    setBusy(true);
    if (!REDUCED) {
      await tween(pw.current, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(8px) scale(1.035)' }], { duration: 170, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished;
      SFX.whoosh();
      await tween(pw.current, [{ transform: 'translateY(8px) scale(1.035) rotate(0deg)' }, { transform: 'translateY(-125vh) scale(.86) rotate(-5deg)' }], { duration: 420, easing: 'cubic-bezier(.5,0,.75,.2)' }).finished;
    }
    setPhase('sent');
    setBusy(false);
    SFX.chime();
    haptic();
    requestAnimationFrame(() => {
      const el = ok.current;
      if (!el || REDUCED) return;
      tween(el.querySelector('circle')!, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' });
      tween(el.querySelector('path')!, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 240, delay: 330, easing: 'cubic-bezier(.3,.7,.2,1)' });
      spring(el.querySelector('svg')!, (q) => ({ transform: `scale(${mix(0.8, 1, q)})` }), { stiffness: 300, damping: 15 });
    });
  };

  const moveOn = () => {
    if (!next) return;
    update({ current: next.id, doneWhen: { ...p.doneWhen, [id]: fmtYM(today).replace('.', '-') } });
    sheet.close();
  };
  const preview = () => { if (m) sheet.setResult({ key: m.key, preview: true } satisfies StampResult); sheet.close(); };

  const TEXT = {
    pick: ['这一步办成了吗', '盖了章，它会留在你的路线上'],
    done: m?.completes && next ? ['这一站走完了', `可以进入下一站：${next.name}`] : ['盖好了', '按住这张票可以晃一晃看'],
    sent: ['已经告诉爸妈', '他们会收到这张票，上面写着这意味着什么']
  }[phase];

  return (
    <>
      <span className="cap">{station.name} · 第 {pos + 1} 站</span>
      <div className="stage">
        {phase !== 'sent' && (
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
        {phase === 'sent' && (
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
        {phase === 'done' && (m?.completes && next
          ? <><button className="primary pressable" onClick={moveOn}>进入下一站</button><button className="text-btn pressable" onClick={() => sheet.close()}>先留在这一站</button></>
          : FAMILY_LIVE
            ? <><button className="primary pressable" disabled={busy} onClick={tell}>告诉爸妈</button><button className="text-btn pressable" onClick={() => sheet.close()}>只留给自己</button></>
            : <><button className="primary pressable" onClick={() => sheet.close()}>完成</button><button className="text-btn pressable" onClick={preview}>看看爸妈会收到什么</button></>)}
        {phase === 'sent' && <button className="primary pressable" onClick={() => sheet.close()}>完成</button>}
      </div>
    </>
  );
}
