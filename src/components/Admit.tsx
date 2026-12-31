// 录取了，才出票。票从下面升上来，学校的颜色从左到右印上去，字跟着出来，最后落下“录取”两个字。
// 整个界面里只有票是有实体的东西，这也是它唯一一次这么热闹。不加彩带，不加道具。
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { COLORS, PLAIN, TERM } from '../content/programs';
import { schoolById } from '../content/schools';
import { hideAdmit, useAdmit, type Admitted } from '../lib/admit';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { planRows } from '../lib/events';
import { mineOf } from '../lib/grad';
import { REDUCED, clamp, mix, spring, sweep, tween } from '../lib/motion';
import { askAgain, markRow } from '../lib/plan';
import { SFX, haptic } from '../lib/sound';
import { getProfile, useProfile } from '../lib/store';
import { navNow } from '../nav';
import { asksMore } from './AskCard';
import { Arrow } from './Icons';

export function AdmitHost() {
  const a = useAdmit();
  return a && <Reveal key={a.key} a={a} />;
}

/** 名字占多宽：汉字按一个半多一点的字母算；太长的分几行放，按最长的那个词算 */
const wide = (s: string): number => { const n = (x: string): number => [...x].reduce((a, c) => a + (c > '\u2e80' ? 1.65 : 1), 0); return n(s) <= 12 ? n(s) : Math.max(...s.split(/\s+/).map(n)); };
/** 两头的学校名用同一个字号：屏幕窄、名字长，字就小一点，一行放得下 */
const fit = (from: string, to: string): string => `min(28px, calc((min(100vw, 480px) - 130px) / ${((wide(from) + wide(to)) * 0.63).toFixed(2)}))`;
const pause = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, REDUCED ? 0 : ms); });

function Reveal({ a }: { a: Admitted }) {
  const p = useProfile(), today = todayLocal(), m = mineOf(p, today).find((x) => x.x.id === a.id), school = schoolById(p.school);
  const c = COLORS[m?.school ?? ''] ?? PLAIN, from = school.covered ? school.short : '现在的学校', to = m?.school ?? '', stay = from === to, end = stay && m?.g ? m.g.abbr : c.tag ?? to;
  const root = useRef<HTMLDivElement>(null), pass = useRef<HTMLDivElement>(null), wash = useRef<HTMLSpanElement>(null), word = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(REDUCED);

  useLayoutEffect(() => {
    const el = root.current, t = pass.current;
    if (!el || !t || REDUCED) { SFX.chime(); haptic(2); return; }
    let off = false;
    const words = [...t.querySelectorAll<HTMLElement>('.ticket-row, .ticket-route b, .ticket-goal')], late = [...el.querySelectorAll<HTMLElement>('.ad-late')];
    if (wash.current) wash.current.style.clipPath = 'inset(0 100% 0 0)';
    [...words, ...late, ...(word.current ? [word.current] : [])].forEach((e) => { e.style.opacity = '0'; });
    const show = (e: HTMLElement): void => { e.style.opacity = ''; };
    void (async () => {
      tween(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, hold: false });
      spring(t, (q) => ({ transform: `translateY(${mix(130, 0, q)}px) scale(${mix(0.8, 1, q)}) rotate(${mix(-5, 0, q)}deg)`, opacity: clamp(q * 2, 0, 1) }), { stiffness: 200, damping: 22 });
      SFX.whoosh();
      await pause(560);
      if (off) return;
      // 印：颜色从左到右，字从模糊到清楚
      words.forEach((e, i) => { show(e); spring(e, (q) => ({ opacity: clamp(q * 1.5, 0, 1), filter: `blur(${Math.max(0, mix(8, 0, q * 1.2))}px)` }), { stiffness: 190, damping: 24, delay: 110 + i * 110 }); });
      for (let i = 0; i < 5; i++) setTimeout(() => { if (!off) { SFX.tick(); haptic(); } }, i * 120);
      if (wash.current) {
        const w = wash.current, run = tween(w, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], { duration: 680, easing: 'cubic-bezier(.45,.1,.2,1)' });
        await run.finished.catch(() => {});
        w.style.clipPath = '';
        run.cancel();
      }
      if (off) return;
      if (word.current) { show(word.current); spring(word.current, (q) => ({ transform: `scale(${mix(1.9, 1, q)})`, opacity: clamp(q * 2, 0, 1) }), { stiffness: 420, damping: 20 }); }
      spring(t, (q) => ({ transform: `scale(${mix(0.965, 1, q)})` }), { stiffness: 460, damping: 12 });
      SFX.thump();
      haptic(2);
      sweep(t, 900);
      await pause(180);
      if (off) return;
      SFX.chime();
      late.forEach((e, i) => { show(e); spring(e, (q) => ({ opacity: clamp(q * 1.5, 0, 1), transform: `translateY(${mix(i ? 24 : -18, 0, q)}px)` }), { stiffness: 220, damping: 22, delay: i * 90 }); });
      setReady(true);
    })();
    return () => { off = true; };
  }, []);
  // 资料被别处改掉了（另一台手机同步过来），就收起来
  useEffect(() => { if (!m || m.x.status !== 'admit') hideAdmit(); }, [m]);
  if (!m) return null;

  const row = () => planRows(getProfile(), today).find((r) => r.id === 'apply' && r.key === 'g' + a.id);
  const leave = async (then: () => void): Promise<void> => {
    if (root.current && !REDUCED) await tween(root.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in' }).finished.catch(() => {});
    hideAdmit();
    then();
  };
  const go = (): void => void leave(() => { const r = row(); if (!r) return; if (asksMore(r)) navNow.push({ name: 'event', id: 'study' }); else markRow(r, today, undefined, 'bottom'); });
  const wait = (): void => void leave(() => { const r = row(); if (r) askAgain(r, 'bottom'); });
  // 已经在办别的学校的手续了，就不再问去不去
  const decided = !!p.events?.study;

  return (
    <div className="admit" ref={root} role="dialog" aria-modal="true" aria-label={`${m.school} 录取你了`} style={{ '--accent': c.base, '--on-accent': c.on } as CSSProperties}>
      <h2 className={'ad-late' + (m.school.length > 18 ? ' is-long' : '')}>{m.school}<br />录取你了</h2>
      <div className="lift">
        <div className="ticket" ref={pass}>
          <div className="ticket-top">
            <span className="ad-wash" ref={wash} />
            <div className="ticket-row"><span className="ticket-kicker">{m.g ? TERM : '新的一站'}</span><span className="chip chip-primary">出票了</span></div>
            <div className="ticket-route"><span><small>从</small><b style={{ fontSize: fit(from, end) }}>{from}</b></span><Arrow /><span className="right"><small>到</small><b style={{ fontSize: fit(from, end) }}>{end}</b></span></div>
            <span className="ticket-goal">{m.name || '研究生'}</span>
          </div>
          <div className="ticket-stub"><span className="ad-stub"><b ref={word}>录取</b><small>{fmtShortCN(m.x.res ?? today)}</small></span></div>
        </div>
      </div>
      <div className="ad-acts ad-late" inert={!ready}>
        {decided
          ? <button className="primary pressable" onClick={() => void leave(() => {})}>好</button>
          : <div className="two-btn"><button className="primary pressable" onClick={go}>就去这里</button><button className="outline pressable" onClick={wait}>再等等</button></div>}
        <button className="text-btn pressable" onClick={() => void leave(a.undo)}>点错了，改回来</button>
      </div>
    </div>
  );
}
