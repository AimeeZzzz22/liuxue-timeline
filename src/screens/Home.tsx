import { Arrow, Chevron } from '../components/Icons';
import { Section, Source, Todos } from '../components/Parts';
import { UNCOVERED_NOTE, schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtMD, todayLocal } from '../lib/dates';
import { countdownFor, doneCount, stateOf, visibleStations } from '../lib/progress';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

function greeting(h: number): string {
  return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
}

export function Home() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const school = schoolById(p.school);
  const list = visibleStations(p);
  const s = stationById(p.current);
  const pos = list.findIndex((x) => x.id === s.id);
  const cd = countdownFor(p, s.id, today);
  const note = school.notes[s.id];
  const around = list.slice(Math.max(0, pos - 1), pos + 2);

  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head">
          <div>
            <span className="muted small">{greeting(new Date().getHours())}</span>
            <h1>我的留学路线</h1>
          </div>
          <span className="school-pill"><i />{school.short}</span>
        </header>

        <button className="ticket pressable" onClick={() => nav.push({ name: 'detail', id: s.id })} aria-label={`当前这一站：${s.name}，查看详情`}>
          <span className="ticket-top">
            <span className="ticket-row">
              <span className="ticket-kicker">当前办理 · 第 {pos + 1} 站，共 {list.length} 站</span>
              <span className="chip chip-primary">办理中</span>
            </span>
            <span className="ticket-route">
              <span><small>从</small><b>{s.from}</b></span>
              <Arrow />
              <span className="right"><small>到</small><b>{s.to}</b></span>
            </span>
            <span className="ticket-goal">{s.goal}</span>
          </span>
          <span className="ticket-stub">
            {cd ? (
              <>
                <span><small>最晚递交</small><b className="num">{fmtMD(cd.date)}</b></span>
                <span><small>{cd.overdue ? '已超过' : '还剩'}</small><b className={'num' + (cd.overdue ? ' danger' : '')}>{Math.abs(cd.daysLeft)} 天</b></span>
              </>
            ) : (
              <span className="wide"><small>要注意的时间</small><b className="stub-text">{s.deadline}</b></span>
            )}
            {cd && (
              <span><small>学校出件</small><b className="stub-text">{school.i20BusinessDays ? `${school.i20BusinessDays} 工作日` : '以学校为准'}</b></span>
            )}
          </span>
        </button>

        <Section title="接下来要做" right={<span className="muted small">完成 {doneCount(p, s)} / {s.todos.length}</span>}>
          <Todos p={p} s={s} today={today} />
        </Section>

        <Section title="路线" right={<button className="link pressable" onClick={() => nav.push({ name: 'route' })}>查看全部 {list.length} 站</button>}>
          <ol className="mini-route">
            {around.map((x) => {
              const st = stateOf(p, x.id);
              return (
                <li key={x.id} className={'is-' + st}>
                  <i />
                  <span className="name">{x.name}</span>
                  <span className="when">{st === 'done' ? '已完成' : st === 'now' ? '现在' : x.when}</span>
                </li>
              );
            })}
          </ol>
        </Section>

        <div className="soft-card">
          <span className="soft-title">{school.covered ? `${school.short} 的要求` : '你学校的要求'}</span>
          <span>{school.covered ? (note ? note.text : '这一站没有学校另外的要求，按全美通用的规则办。') : UNCOVERED_NOTE}</span>
          {school.covered && note && <Source name={school.officeName} url={note.url} on={school.verifiedOn} />}
        </div>

        {p.demo && (
          <button className="demo-card pressable" onClick={() => nav.push({ name: 'setup' })}>
            <span><b>现在显示的是示例数据</b><small>填上你的学校和毕业日期，换成你自己的路线</small></span>
            <Chevron />
          </button>
        )}
      </div>
    </div>
  );
}
