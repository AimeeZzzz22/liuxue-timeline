// 工具：证件有效期。只记日期，按规则算出哪天到期、现在要不要处理。
import { useWhere } from '../lib/account';
import { DateRow, StatusChip } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { CalendarNote, useToCalendar } from '../components/ToCalendar';
import { GUIDES_VERIFIED_ON } from '../content/guides';
import { schoolById } from '../content/schools';
import { fmtCN, fmtSpan, todayLocal } from '../lib/dates';
import { setDocs, useProfile } from '../lib/store';
import { docInfos, type DocKey } from '../lib/tools';
import { useNav } from '../nav';

export function Docs() {
  const where = useWhere();
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const d = p.docs ?? {};
  const infos = docInfos(p, today);
  const school = schoolById(p.school);
  // 还没过期、填了日期的，可以加到手机日历：到期前 90 天和 30 天各提醒一次
  const dated = infos.filter((x) => x.key !== 'i20' && x.until && (x.daysLeft ?? -1) >= 0);
  const { put, busy } = useToCalendar();
  const toCalendar = () => void put(dated.map((x) => ({ uid: 'doc-' + x.key, date: x.until!, title: `${x.name}到期`, note: x.note, remindDaysBefore: [90, 30] })), '证件到期日');

  const input = (key: DocKey) => {
    if (key === 'passport') return <DateRow label="有效期至" value={d.passport} onChange={(v) => setDocs({ passport: v })} />;
    if (key === 'visa') return <DateRow label="到期日" value={d.visa} onChange={(v) => setDocs({ visa: v })} />;
    if (key === 'travelSig') return <DateRow label="最近一次签字" value={d.travelSig} max={today} onChange={(v) => setDocs({ travelSig: v })} />;
    if (key === 'ead') return (
      <>
        <DateRow label="开始日期" value={d.eadStart} onChange={(v) => setDocs({ eadStart: v })} />
        <DateRow label="结束日期" value={d.eadEnd} min={d.eadStart} onChange={(v) => setDocs({ eadEnd: v })} />
      </>
    );
    return <button className="text-btn left pressable" onClick={() => nav.push({ name: 'setup' })}>修改项目结束日期</button>;
  };

  return (
    <div className="screen">
      <Header title="证件有效期" sub="只记日期，不记号码，不存照片" />
      <div className="scroll">
        {infos.map((x) => (
          <div key={x.key} className="card pad doc">
            <div className="doc-head"><b>{x.name}</b><StatusChip state={x.state} /></div>
            {x.until && x.daysLeft !== undefined && <span className="doc-until">{fmtCN(x.until)} · {fmtSpan(x.daysLeft)}</span>}
            <span className="small muted">{x.note}</span>
            {input(x.key)}
          </div>
        ))}

        {dated.length > 0 && <button className="outline pressable" disabled={busy} onClick={toCalendar}>{busy ? '正在准备…' : '把到期日加到手机日历'}</button>}
        {dated.length > 0 && <CalendarNote n={dated.length} />}

        <div className="soft-card">
          <span className="soft-title">这些规则从哪里来</span>
          <span>护照要多留 6 个月、旅行签字在读管 12 个月而 OPT 期间只管 6 个月，是学校出入境页面上写的要求。</span>
          {school.covered && <Source name={school.officeName + ' · 出入境'} url="https://isss.illinois.edu/students/f1j1-travel/" on={GUIDES_VERIFIED_ON} />}
        </div>
        <p className="footnote">这里的日期{where}。到期提醒是按规则算出来的，不是法律意见，具体情况以学校国际学生办公室为准。</p>
      </div>
    </div>
  );
}
