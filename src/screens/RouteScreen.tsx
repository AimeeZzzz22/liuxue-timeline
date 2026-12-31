// 完整路线。点左边的圆圈，就换到那一站；点名字，看那一站怎么办。
import { useEffect, useRef, useState } from 'react';
import { Check, Chevron } from '../components/Icons';
import { RollNumber } from '../components/Motion';
import { Header } from '../components/Parts';
import { schoolById } from '../content/schools';
import { fmtYM, todayLocal } from '../lib/dates';
import { REDUCED } from '../lib/motion';
import { goToStation } from '../lib/move';
import { countdownFor, stateOf, visibleStations } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { useProfile } from '../lib/store';
import { useCovered, useNav } from '../nav';

/** 换站时圆点沿着线一站一站走过去，不是直接跳到。被别的页面盖着时先不走，等看得见了再走 */
function useTravel(target: number, ids: number[], covered: boolean): { at: number; moving: boolean; landed: boolean } {
  const [at, setAt] = useState(target);
  const list = useRef(ids);
  list.current = ids;
  const [landed, setLanded] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => { if (!covered) shownAt.current = performance.now(); }, [covered]);
  useEffect(() => {
    if (at === target || covered) return;
    const i = list.current.indexOf(at), j = list.current.indexOf(target);
    if (REDUCED || i < 0 || j < 0) { setAt(target); return; }
    // 刚从说明页滑回来：等页面站稳再开始走
    const wait = Math.max(120, 420 - (performance.now() - shownAt.current));
    const t = setTimeout(() => {
      const next = list.current[i + Math.sign(j - i)];
      setAt(next);
      setLanded(true);
      if (next === target) SFX.chime(); else SFX.tick();
      haptic();
    }, wait);
    return () => clearTimeout(t);
  }, [at, target, covered]);
  return { at, moving: at !== target, landed };
}

export function RouteScreen() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const list = visibleStations(p);
  const { at, moving, landed } = useTravel(p.current, list.map((x) => x.id), useCovered());
  const view = { ...p, current: at };
  const pos = list.findIndex((x) => x.id === at);
  const skipped = list.filter((x) => stateOf(view, x.id) === 'skip').length;
  const [y, m] = p.programEnd.split('-').map(Number);

  return (
    <div className="screen">
      <Header title="我的留学路线" sub={`${schoolById(p.school).short} · ${y} 年 ${m} 月毕业`} />
      <div className="scroll">
        <div className="summary">
          <b>{skipped > 0 ? `走完 ${pos - skipped} 站，跳过 ${skipped} 站` : `已走完 ${pos} 站，正在第 ${pos + 1} 站`}</b>
          <span className="dots" role="img" aria-label={`第 ${pos + 1} 站，共 ${list.length} 站`}>
            {list.map((x) => <i key={x.id} className={'is-' + stateOf(view, x.id)} />)}
          </span>
        </div>
        <p className="route-tip"><span><i aria-hidden="true" />点圆圈，换到那一站</span><span>点名字，看怎么办</span></p>

        <ol className="route">
          {list.map((x, i) => {
            const st = stateOf(view, x.id);
            const cd = st === 'now' ? countdownFor(p, x.id, today) : null;
            const open = () => nav.push({ name: 'detail', id: x.id });
            const mark = st === 'done' ? <Check /> : st === 'skip' ? <em aria-hidden="true" /> : null;
            return (
              <li key={x.id} className={'is-' + st} style={{ '--i': i } as React.CSSProperties}>
                {st === 'now' && !moving
                  ? <span className="dot" />
                  : <button className="dot pressable" aria-label={`换到这一站：${x.name}`} onClick={() => goToStation(x.id, 'top')}>{mark}</button>}
                {st === 'now' && !moving ? (
                  <button className={'now-card pressable' + (landed ? ' is-landing' : '')} onClick={open}>
                    <span>
                      <b>{x.name}</b>
                      <small>办理中{cd ? (cd.overdue ? ' · 已超过截止日' : <> · 还剩 <RollNumber value={cd.daysLeft} stagger={90} /> 天</>) : ''}</small>
                    </span>
                    <Chevron />
                  </button>
                ) : (
                  <button className="row pressable" onClick={open}>
                    <span className="name">{x.name}</span>
                    <span className="when">{st === 'done' ? (p.doneWhen[x.id] ? fmtYM(p.doneWhen[x.id] + '-01') : '已完成') : st === 'skip' ? '跳过了' : st === 'now' ? '' : x.when}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>

        <p className="footnote">后面几站的时间是按通用规则写的，走到那一步时会换成你的实际日期。</p>
      </div>
    </div>
  );
}
