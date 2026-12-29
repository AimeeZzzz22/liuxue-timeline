import { Check, Chevron } from '../components/Icons';
import { RollNumber } from '../components/Motion';
import { Header } from '../components/Parts';
import { schoolById } from '../content/schools';
import { fmtYM, todayLocal } from '../lib/dates';
import { countdownFor, stateOf, visibleStations } from '../lib/progress';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

export function RouteScreen() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const list = visibleStations(p);
  const pos = list.findIndex((x) => x.id === p.current);
  const [y, m] = p.programEnd.split('-').map(Number);

  return (
    <div className="screen">
      <Header title="我的留学路线" sub={`${schoolById(p.school).short} · ${y} 年 ${m} 月毕业`} />
      <div className="scroll">
        <div className="summary">
          <b>已走完 {pos} 站，正在第 {pos + 1} 站</b>
          <span className="dots" role="img" aria-label={`${list.length} 站中完成 ${pos} 站`}>
            {list.map((x) => <i key={x.id} className={'is-' + stateOf(p, x.id)} />)}
          </span>
        </div>

        <ol className="route">
          {list.map((x, i) => {
            const st = stateOf(p, x.id);
            const cd = st === 'now' ? countdownFor(p, x.id, today) : null;
            const open = () => nav.push({ name: 'detail', id: x.id });
            return (
              <li key={x.id} className={'is-' + st} style={{ '--i': i } as React.CSSProperties}>
                <span className="dot">{st === 'done' && <Check />}</span>
                {st === 'now' ? (
                  <button className="now-card pressable" onClick={open}>
                    <span>
                      <b>{x.name}</b>
                      <small>办理中{cd ? (cd.overdue ? ' · 已超过截止日' : <> · 还剩 <RollNumber value={cd.daysLeft} stagger={90} /> 天</>) : ''}</small>
                    </span>
                    <Chevron />
                  </button>
                ) : (
                  <button className="row pressable" onClick={open}>
                    <span className="name">{x.name}</span>
                    <span className="when">{st === 'done' ? (p.doneWhen[x.id] ? fmtYM(p.doneWhen[x.id] + '-01') : '已完成') : x.when}</span>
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
