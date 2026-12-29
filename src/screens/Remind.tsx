import { useEffect, useRef } from 'react';
import { Header } from '../components/Parts';
import { stationById } from '../content/stations';
import { fmtMD, todayLocal } from '../lib/dates';
import { buildICS, saveICS } from '../lib/ics';
import { rise } from '../lib/motion';
import { calendarEvents, upcomingReminders } from '../lib/reminders';
import { useProfile } from '../lib/store';

const LATER = [
  ['手机通知', '到时间直接弹出来'],
  ['邮件', '发到你的学校邮箱'],
  ['政策有变动时通知我', '只通知和你当前这一站有关的'],
  ['同时提醒爸妈', '需要先在分享设置里分享截止日期']
];

export function Remind() {
  const p = useProfile();
  const today = todayLocal();
  const list = upcomingReminders(p, today);
  const events = calendarEvents(p);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 220, gap: 50 }); }, []);

  return (
    <div className="screen">
      <Header title="提醒" sub="到时间我们来提醒，你不用自己记" />
      <div className="scroll" ref={root}>
        <span className="label rise">接下来会提醒你</span>
        {list.length > 0 ? (
          <div className="card list rise">
            {list.map((r) => (
              <div key={r.date + r.title} className={'remind-row' + (r.past ? ' is-past' : '')}>
                <b className="num">{fmtMD(r.date)}</b>
                <span><b>{r.title}</b><small>{r.past ? '这一天已经过了' : r.sub}</small></span>
              </div>
            ))}
          </div>
        ) : (
          <div className="card pad rise"><span className="card-title">现在没有要提醒的</span><span>“{stationById(p.current).name}”这一站没有能算出具体日期的截止日。走到申请 OPT 时，这里会列出要提醒的日子。</span></div>
        )}

        {events.length > 0 && <button className="primary pressable rise" onClick={() => void saveICS(buildICS(events, today), 'opt-deadlines.ics')}>把这些加到手机日历</button>}
        <p className="footnote rise">现在的提醒靠手机自带的日历：加进去之后，日历会在截止日之前提醒你。日期是按你填的项目结束日期和通用规则算的。</p>

        <span className="label rise">以后会有的提醒方式</span>
        <div className="card rows rise">
          {LATER.map(([name, note]) => (
            <div key={name} className="kv is-off"><span className="ink two"><b>{name}</b><small>{note}</small></span><small className="chip policy-proposed">还没上线</small></div>
          ))}
        </div>
      </div>
    </div>
  );
}
