// “其实已经走到更后面了”：不问要去第几站，问最近发生的是哪一件。前面的自动算办完，票直接换过去。
import { useState } from 'react';
import { FACTS } from '../content/small';
import { todayLocal } from '../lib/dates';
import { goToStation } from '../lib/move';
import { REDUCED } from '../lib/motion';
import { gotIntern } from '../lib/plan';
import { OPTIONAL_STATIONS, stateOf, touched, visibleStations } from '../lib/progress';
import { nextBig } from '../lib/small';
import { SFX, haptic } from '../lib/sound';
import { getProfile } from '../lib/store';
import { Phrases } from './Phrases';
import { useSheet } from './Sheet';

interface Picked { id: number; took: Record<number, boolean> }
const ASK: Record<number, { q: string; yes: string }> = { 4: { q: '中间实习过吗？', yes: '实习过' }, 7: { q: '中间延期过 OPT 吗？', yes: '延期过' } };

/** 面板收起以后，按点的那件事换站 */
export function jumped(r: unknown): void {
  const x = r as Picked | undefined;
  if (!x) return;
  if (x.id === 4 && x.id > getProfile().current) { gotIntern('tbd'); return; }
  const small: Record<string, string> | undefined = x.id === 8 ? { '8.ask': todayLocal() } : x.id === 9 ? { '9.admit': todayLocal() } : undefined;
  goToStation(x.id, 'top', { took: x.took, onHome: true, small: x.id > getProfile().current ? small : undefined });
}

export function JumpSheet() {
  const sheet = useSheet(), [p] = useState(getProfile), list = visibleStations(p), here = list.findIndex((s) => s.id === p.current), wait = nextBig(p, p.current).id;
  const [upto, setUpto] = useState(here), [busy, setBusy] = useState(false), [no, setNo] = useState<Record<number, boolean>>({}), [ask, setAsk] = useState<{ to: number; left: number[]; took: Record<number, boolean> } | null>(null);

  // 一件一件勾过去，再收起
  const go = async (id: number, took: Record<number, boolean>) => {
    setBusy(true);
    setNo(took);
    setAsk(null);
    const to = list.findIndex((s) => s.id === id);
    for (let i = here + 1; i <= to; i++) {
      if (took[list[i].id] === false) continue;
      setUpto(i);
      SFX.tick();
      haptic();
      await new Promise((r) => setTimeout(r, REDUCED ? 0 : 110));
    }
    await new Promise((r) => setTimeout(r, REDUCED ? 0 : 220));
    sheet.setResult({ id, took } satisfies Picked);
    sheet.close();
  };
  const pick = (i: number) => {
    const id = list[i].id;
    if (busy) return;
    if (i === here) { sheet.close(); return; }
    if (i < here) { sheet.setResult({ id, took: {} } satisfies Picked); sheet.close(); return; }
    // 路过的实习、延期，走没走过问一句，不替他说
    const left = OPTIONAL_STATIONS.filter((o) => o > p.current && o < id && list.some((s) => s.id === o) && p.took?.[o] === undefined && !touched(p, o));
    if (left.length) { SFX.tick(); setAsk({ to: id, left, took: {} }); } else void go(id, {});
  };
  const answer = (did: boolean) => {
    if (!ask) return;
    const [o, ...left] = ask.left, took = { ...ask.took, [o]: did };
    SFX.tick();
    if (left.length) setAsk({ ...ask, left, took }); else void go(ask.to, took);
  };

  if (ask) return (
    <div className="jump" key={ask.left[0]}>
      <div><h2>{ASK[ask.left[0]].q}</h2><p><Phrases text="没有的话，路线上写“跳过”，爸妈那边也不会出现。" /></p></div>
      <div className="two-btn"><button className="outline pressable" onClick={() => answer(true)}>{ASK[ask.left[0]].yes}</button><button className="outline pressable" onClick={() => answer(false)}>没有</button></div>
    </div>
  );
  return (
    <div className="jump">
      <div><h2>最近发生的是哪一件？</h2><p><Phrases text="点最晚发生的那件。前面的自动算办完，票直接换过去。" /></p></div>
      <div className="card jump-list">
        {list.map((s, i) => {
          const on = i <= upto && stateOf(p, s.id) !== 'skip' && no[s.id] !== false;
          return (
            <button key={s.id} className={'pressable' + (on ? ' is-on' : '')} aria-current={i === here ? 'step' : undefined} onClick={() => pick(i)}>
              <svg width="26" height="26" viewBox="0 0 34 34" fill="none" aria-hidden="true"><circle cx="17" cy="17" r="15.200" strokeWidth="2.800" /><path pathLength="1" d="M10 17.600l4.900 4.900 9.200-10" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span>{FACTS[s.id].t}</span>
              {i === here ? <em>现在在这</em> : s.id === wait && <em>在等这件</em>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
