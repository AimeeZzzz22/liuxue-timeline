// 爸妈版：一条线。走完的几步、现在这一步、后面的几步。每一步的说明只在点开的那一页里，这里不重复。
import { useEffect, useRef } from 'react';
import { Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { milestone } from '../content/milestones';
import { schoolById } from '../content/schools';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { rise } from '../lib/motion';
import { parentStations, stateOf } from '../lib/progress';
import { useIsPreview, useViewProfile } from '../lib/store';
import { useNav } from '../nav';
import { isFresh } from './ParentHome';

export function ParentLine() {
  const p = useViewProfile(), preview = useIsPreview(), nav = useNav(), list = parentStations(p), root = useRef<HTMLDivElement>(null);
  // 首页上放不下的、一个月以前的好消息，挂在它那一步下面
  const old = p.stamps.filter((x) => x.told && !isFresh(x.date, todayLocal()));
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 200, gap: 40 }); }, []);
  return (
    <div className="screen parent pline-screen">
      <Header title="整条路线" sub={(preview ? '爸妈版预览 · ' : '') + `${schoolById(p.school).short} · 一共 ${list.length} 步，点一步看说明`} />
      <div className="scroll" ref={root}>
        <div className="p-line">
          {list.map((x, i) => {
            const st = stateOf(p, x.id), go = (): void => nav.push({ name: 'pstation', id: x.id });
            const flags = old.filter((o) => o.station === x.id).map((o) => {
              const ms = milestone(o.station, o.key);
              return ms && <button key={o.key + o.date} className="p-flag pressable" onClick={() => nav.push({ name: 'card', station: o.station, key: o.key })}><span>{ms.parent.title}</span><small>{fmtShortCN(o.date)}的好消息</small></button>;
            });
            if (st !== 'now') return (
              <div key={x.id} className={'p-st rise' + (st === 'done' ? ' is-done' : '')} data-n={st === 'done' ? '✓' : i + 1}>
                <button className="p-st-b pressable" onClick={go}><span>{x.name}</span><small>{x.parent.alias}{st === 'done' ? ' · 已走完' : ` · ${x.when}`}</small></button>
                {flags.length > 0 && st === 'done' && <i className="p-seg" aria-hidden="true" />}
                {flags}
              </div>
            );
            return (
              <div key={x.id} className="p-st is-now rise" data-n={i + 1}>
                <button className="p-now pressable" onClick={go}>
                  <small className="kicker">孩子现在在这一步</small>
                  <h2>{x.name}</h2>
                  <span>{x.parent.alias}</span>
                  <b className="p-more">这是什么，我能做什么<Chevron /></b>
                </button>
                {flags}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
