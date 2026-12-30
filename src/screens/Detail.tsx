import { useEffect, useRef, useState } from 'react';
import { RollNumber } from '../components/Motion';
import { Header, PolicyTag, Source, Todos } from '../components/Parts';
import { useSheet } from '../components/Sheet';
import { UNCOVERED_NOTE, schoolById } from '../content/schools';
import { VERIFIED_ON, stationById } from '../content/stations';
import { fmtMD, todayLocal } from '../lib/dates';
import { countdownFor, isGrad, stateOf, visibleStations } from '../lib/progress';
import { MILESTONES, milestone } from '../content/milestones';
import { Seal } from '../components/Seal';
import { buildICS, saveICS } from '../lib/ics';
import { calendarEvents } from '../lib/reminders';
import { update, useProfile } from '../lib/store';
import { REDUCED, mix, revealIn, spring } from '../lib/motion';
import { GuideBlock } from '../components/GuideBlock';
import { useNav } from '../nav';
import { StampSheet, type StampResult } from './StampSheet';

const STATE_LABEL = { done: '已完成', now: '办理中', next: '还没到' } as const;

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
  const sheet = useSheet();
  // 刚盖的章：面板收起之后，它在这一页弹出来
  const [fresh, setFresh] = useState<string | null>(null);
  const freshEl = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!fresh || !freshEl.current) return;
    const el = freshEl.current;
    revealIn(el);
    if (!REDUCED) spring(el, (q) => ({ transform: `scale(${mix(0.3, 1, q)}) rotate(${mix(-30, 0, q)}deg)`, opacity: Math.min(1, q * 2) }), { stiffness: 380, damping: 14, delay: 60 });
  }, [fresh]);
  const openStamp = () => sheet.open(<StampSheet id={id} />, (r) => {
    const res = (r ?? {}) as StampResult;
    if (res.key) setFresh(res.key);
    if (res.key && res.preview) nav.push({ name: 'card', station: id, key: res.key });
  });
  const stamps = p.stamps.filter((x) => x.station === id);
  const canStamp = st === 'now' && (MILESTONES[id] ?? []).length > 0;

  const addToCalendar = () => void saveICS(buildICS(calendarEvents(p), today), 'opt-deadlines.ics');

  return (
    <div className="screen">
      <Header title={s.name} sub={`第 ${pos + 1} 站，共 ${list.length} 站 · ${STATE_LABEL[st]}`} />
      <div className="scroll">
        {cd && (
          <div className="deadline is-now">
            <div><small>最晚递交</small><b className="num">{fmtMD(cd.date)}</b></div>
            <div><small>{cd.overdue ? '已超过' : '还剩'}</small><b className="num"><RollNumber value={Math.abs(cd.daysLeft)} stagger={90} /> 天</b></div>
          </div>
        )}

        {cd && !cd.overdue && (
          <button className="outline pressable" onClick={addToCalendar}>把截止日加到手机日历</button>
        )}

        <Todos p={p} s={s} today={today} locked={st === 'done'} />

        {id === 5 && st === 'now' && p.checked['5-0'] && (
          <label className="card field col">
            <span><b>新 I-20 是哪天签发的</b><small>填了之后，我们帮你算 I-765 的 30 天期限</small></span>
            <input type="date" value={p.i20Issued ?? ''} max={today} onChange={(e) => update({ i20Issued: e.target.value || undefined })} />
          </label>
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
                return m ? <button key={x.key} ref={x.key === fresh ? freshEl : undefined} className="pressable" onClick={() => nav.push({ name: 'card', station: x.station, key: x.key })} aria-label={`${m.seal}，看爸妈收到的卡片`}><Seal text={m.seal} date={x.date} size={92} /></button> : null;
              })}
            </div>
          </div>
        )}

        <button className="report-link pressable" onClick={() => nav.push({ name: 'report', place: s.name })}>这一页有内容过时或不对？告诉我们</button>
        <p className="footnote">这里的内容是整理好的说明，不是法律意见。具体情况以学校国际学生办公室和官方页面为准。</p>
      </div>
      {canStamp && (
        <div className="footer">
          <button className="primary pressable" onClick={openStamp}>有进展了，盖个章</button>
        </div>
      )}
    </div>
  );
}
