import { useEffect } from 'react';
import { DateInput } from '../components/Calendar';
import { RollNumber } from '../components/Motion';
import { Header, PolicyTag, Source } from '../components/Parts';
import { CalendarNote, useToCalendar } from '../components/ToCalendar';
import { UNCOVERED_NOTE, schoolById } from '../content/schools';
import { VERIFIED_ON, stationById } from '../content/stations';
import { fmtMD, todayLocal } from '../lib/dates';
import { OPTIONAL_STATIONS, countdownFor, isGrad, stateOf, visibleStations } from '../lib/progress';
import { goToStation, setTook } from '../lib/move';
import { hideToast } from '../lib/toast';
import { milestone } from '../content/milestones';
import { Seal } from '../components/Seal';
import { calendarEvents } from '../lib/reminders';
import { update, useProfile } from '../lib/store';
import { GuideBlock } from '../components/GuideBlock';
import { useBelow, useNav } from '../nav';

const STATE_LABEL = { done: '已完成', now: '办理中', next: '还没到', skip: '跳过了' } as const;

export function Detail({ id }: { id: number }) {
  const p = useProfile();
  const today = todayLocal();
  const s = stationById(id);
  const school = schoolById(p.school);
  const list = visibleStations(p);
  const pos = list.findIndex((x) => x.id === id);
  const st = stateOf(p, id);
  const cd = st === 'now' ? countdownFor(p, id, today) : null;
  const note = (isGrad(p) && school.gradNotes?.[id]) || school.notes[id];
  const nav = useNav();
  const place = useBelow() === 'route' ? 'top' : 'bottom';
  // 换完站又点进来看说明的：上一次的提示先收起，免得挡着这一页的按钮
  useEffect(() => hideToast(), []);
  const stamps = p.stamps.filter((x) => x.station === id);
  // 换完站就回到来的地方（首页或完整路线），在那里看得到换过去的样子
  const go = (to: number) => { goToStation(to, place); nav.back(); };

  const { put, busy } = useToCalendar(), addToCalendar = () => void put(calendarEvents(p), 'OPT 截止日');

  return (
    <div className="screen">
      <Header title={s.name} sub={pos < 0 ? '不在你现在的路线上' : `第 ${pos + 1} 站，共 ${list.length} 站 · ${STATE_LABEL[st]}`} />
      <div className="scroll">
        {cd && (
          <div className="deadline is-now">
            <div><small>最晚递交</small><b className="num">{fmtMD(cd.date)}</b></div>
            <div><small>{cd.overdue ? '已超过' : '还剩'}</small><b className="num"><RollNumber value={Math.abs(cd.daysLeft)} stagger={90} /> 天</b></div>
          </div>
        )}

        {cd && !cd.overdue && (
          <>
            <button className="outline pressable" disabled={busy} onClick={addToCalendar}>{busy ? '正在准备…' : '把截止日加到手机日历'}</button>
            <CalendarNote n={calendarEvents(p).length} />
          </>
        )}

        {id === 5 && st === 'now' && p.checked['5-0'] && (
          <div className="card field col">
            <span><b>新 I-20 是哪天签发的</b><small>填了之后，我们帮你算 I-765 的 30 天期限</small></span>
            <DateInput label="I-20 签发日" value={p.i20Issued} max={today} clear onChange={(v) => update({ i20Issued: v, ...(p.app?.kind === 'opt' ? { app: { ...p.app, steps: { ...p.app.steps, i20: v } } } : {}) })} />
          </div>
        )}

        <GuideBlock id={id} p={p} school={school} startOpen={st === 'now'} />

        <div className="card pad">
          <span className="card-title">全美通用的规则</span>
          <span className="rule">{s.deadline}。</span>
          <Source name={s.source.name} url={s.source.url} on={VERIFIED_ON} />
        </div>

        <div className="soft-card">
          <span className="soft-title">{school.covered ? `${school.short} 的要求` : '你学校的要求'}</span>
          <span>{school.covered ? (note ? note.text : '这一站没有学校另外的要求，按全美通用的规则办。') : UNCOVERED_NOTE}</span>
          {school.covered && note && <Source name={school.officeName} url={note.url} on={school.verifiedOn} />}
        </div>

        <PolicyTag s={s} />

        {stamps.length > 0 && (
          <div className="card pad">
            <span className="card-title">这一站盖过的章</span>
            <div className="seal-row">
              {stamps.map((x) => {
                const m = milestone(x.station, x.key);
                return m ? <button key={x.key + x.date} className="pressable" onClick={() => nav.push({ name: 'card', station: x.station, key: x.key })} aria-label={`${m.seal}，看爸妈收到的卡片`}><Seal text={m.seal} date={x.date} size={92} /></button> : null;
              })}
            </div>
          </div>
        )}

        <button className="report-link pressable" onClick={() => nav.push({ name: 'report', place: s.name })}>这一页有内容过时或不对？告诉我们</button>
        <p className="footnote">这里的内容是整理好的说明，不是法律意见。具体情况以学校国际学生办公室和官方页面为准。</p>
      </div>
      {st === 'next' && pos >= 0 && (
        <div className="footer"><button className="outline pressable" onClick={() => go(id)}>我到这一站了</button></div>
      )}
      {(st === 'done' || st === 'skip') && pos >= 0 && (
        <div className="footer">
          {st === 'skip'
            ? <button className="outline pressable" onClick={() => setTook(id, true)}>这一站我走过</button>
            : <button className="outline pressable" onClick={() => go(id)}>回到这一站</button>}
          {st === 'skip'
            ? <button className="text-btn pressable" onClick={() => go(id)}>回到这一站</button>
            : OPTIONAL_STATIONS.includes(id) && <button className="text-btn pressable" onClick={() => setTook(id, false)}>其实没走过，算跳过</button>}
        </div>
      )}
    </div>
  );
}
