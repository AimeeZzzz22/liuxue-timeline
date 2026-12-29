import { useState } from 'react';
import { Header } from '../components/Parts';
import { Seal } from '../components/Seal';
import { MILESTONES } from '../content/milestones';
import { stationById } from '../content/stations';
import { todayLocal } from '../lib/dates';
import { visibleStations } from '../lib/progress';
import { update, useProfile } from '../lib/store';
import { useNav } from '../nav';

export function StampScreen({ id }: { id: number }) {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const options = MILESTONES[id] ?? [];
  const taken = new Set(p.stamps.filter((x) => x.station === id).map((x) => x.key));
  const firstFree = options.find((m) => !taken.has(m.key));
  const [sel, setSel] = useState(firstFree?.key ?? '');
  const [done, setDone] = useState(false);
  const m = options.find((x) => x.key === sel);
  const list = visibleStations(p);
  const next = list[list.findIndex((x) => x.id === id) + 1];

  const stamp = () => {
    if (!m) return;
    update({ stamps: [...p.stamps, { station: id, key: m.key, date: today }] });
    setDone(true);
    // 安卓上有一下轻微震动；iPhone 的网页 app 不支持震动
    if ('vibrate' in navigator) navigator.vibrate(18);
  };

  const moveOn = () => {
    if (!next) return;
    const ym = today.slice(0, 7);
    update({ current: next.id, doneWhen: { ...p.doneWhen, [id]: ym } });
    nav.back();
  };

  return (
    <div className="screen">
      <Header title="报个喜" sub={done ? '盖好了' : `${stationById(id).name} · 选一个进展`} />
      <div className="scroll">
        {!done && (
          <div className="card choices" role="radiogroup" aria-label="选一个进展">
            {options.map((x) => {
              const used = taken.has(x.key);
              return (
                <button key={x.key} className={'choice pressable' + (sel === x.key ? ' is-on' : '')} role="radio" aria-checked={sel === x.key} disabled={used} onClick={() => setSel(x.key)}>
                  <span><b>{x.label}</b>{used && <small>已经盖过了</small>}</span>
                  <i />
                </button>
              );
            })}
          </div>
        )}

        <div className={'card seal-stage' + (done ? ' is-done' : '')}>
          {m ? <Seal text={m.seal} date={today} ghost={!done} fresh={done} size={176} /> : <span className="muted">这一站的章都盖过了</span>}
          <span className="small muted">{done ? '这个章会留在你的路线上。' : '这是章盖上去的样子。'}</span>
        </div>

        {done && m && (
          <>
            <button className="outline pressable" onClick={() => nav.push({ name: 'card', station: id, key: m.key })}>看看爸妈会收到什么</button>
            {m.completes && next && (
              <div className="soft-card">
                <span className="soft-title">这一站走完了</span>
                <span>要进入下一站“{next.name}”吗？不想现在换也可以，之后在“我的”里改。</span>
                <button className="primary pressable" onClick={moveOn}>进入下一站</button>
              </div>
            )}
          </>
        )}

        {!done && <p className="footnote center">只有你盖了章，爸妈才会收到。不盖就什么都不会发。邀请爸妈的功能上线前，章只保存在你这边。</p>}
      </div>
      <div className="footer">
        {done ? (
          <button className="primary pressable" onClick={nav.back}>完成</button>
        ) : (
          <button className="primary pressable" disabled={!m} onClick={stamp}>盖章</button>
        )}
      </div>
    </div>
  );
}
