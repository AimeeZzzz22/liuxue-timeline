// 工具：OPT 失业天数。按 OPT 开始日期和每一段工作的起止日期来数。
import { DateRow } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { GUIDES_VERIFIED_ON } from '../content/guides';
import { fmtCN, todayLocal } from '../lib/dates';
import { setDocs, update, useProfile } from '../lib/store';
import { unemployment, unemploymentLimit } from '../lib/tools';

const SRC = 'https://studyinthestates.dhs.gov/sevis-help-hub/student-records/fm-student-employment/unemployment-counter';

export function Unemployed() {
  const p = useProfile();
  const today = todayLocal();
  const d = p.docs ?? {};
  const jobs = p.jobs ?? [];
  const limit = unemploymentLimit(p);
  const un = d.eadStart ? unemployment(d.eadStart, d.eadEnd, jobs, today, limit) : null;
  const setJobs = (next: typeof jobs) => update({ jobs: next });
  const patch = (i: number, v: Partial<(typeof jobs)[number]>) => setJobs(jobs.map((j, k) => (k === i ? { ...j, ...v } : j)));

  const over = !!un && un.left < 0;
  const tone = over ? ' is-bad' : un && un.left <= 30 ? ' is-warn' : '';
  const line = !un ? '' : un.phase === 'before' ? `OPT 从 ${fmtCN(d.eadStart!)} 开始，之前不计天数。`
    : over ? `已经超过 ${limit} 天。请马上联系学校的国际学生办公室。`
    : un.phase === 'ended' ? 'EAD 已经到期，天数不再增加。'
    : un.employedToday ? '今天有工作，天数不会增加。'
    : un.fullOn ? `一直没有工作的话，到 ${fmtCN(un.fullOn)} 就满 ${limit} 天。请留出余量。`
    : `按现在这样，到 EAD 到期也不会满 ${limit} 天。`;

  return (
    <div className="screen">
      <Header title="OPT 失业天数" sub={`累计不能超过 ${limit} 天`} />
      <div className="scroll">
        {un ? (
          <div className={'card pad meter-card' + (over ? ' is-bad' : '')}>
            <div className="meter-top">
              <span className="big">{un.used}<small>/ {limit} 天</small></span>
              <span className="side"><span>{over ? '超过' : '还剩'}</span><b>{Math.abs(un.left)} 天</b></span>
            </div>
            <div className={'meter' + tone} role="img" aria-label={`已用 ${un.used} 天，共 ${limit} 天`}><i style={{ width: Math.min(100, (un.used / limit) * 100) + '%' }} /></div>
            <span className="small">{line}</span>
          </div>
        ) : (
          <div className="card pad">
            <span className="card-title">先填 OPT 的开始日期</span>
            <span>就是 EAD 卡上的开始日期。从这一天起，没有工作的日子会被累计。{p.current < 6 ? '还没拿到 EAD 的话，这个工具暂时用不上。' : ''}</span>
          </div>
        )}

        <div className="card pad">
          <span className="card-title">EAD 卡上的日期</span>
          <DateRow label="开始日期" value={d.eadStart} onChange={(v) => setDocs({ eadStart: v })} />
          <DateRow label="结束日期" value={d.eadEnd} min={d.eadStart} onChange={(v) => setDocs({ eadEnd: v })} />
        </div>

        <div className="card pad">
          <span className="card-title">每一段工作</span>
          <span className="small muted">只记起止日期，不用写公司名字。还在做的工作，结束日期空着。</span>
          {jobs.map((j, i) => (
            <div className="job" key={i}>
              <div className="job-head"><b>第 {i + 1} 段</b><button className="pressable" onClick={() => setJobs(jobs.filter((_, k) => k !== i))}>删除</button></div>
              <DateRow label="开始" value={j.start} min={d.eadStart} onChange={(v) => patch(i, { start: v ?? '' })} />
              <DateRow label="结束" value={j.end} min={j.start || undefined} onChange={(v) => patch(i, { end: v })} />
            </div>
          ))}
          <button className="outline pressable" onClick={() => setJobs([...jobs, { start: '' }])}>{jobs.length ? '再加一段工作' : '加一段工作'}</button>
        </div>

        <div className="soft-card">
          <span className="soft-title">怎么算的</span>
          <span>从 OPT 开始日期数到昨天，不在任何一段工作里的日子都算一天。每周不到 20 小时、或者和专业无关的工作，不算就业。两段工作之间的空档这里全部计入，是偏保守的算法。{limit === 150 ? ' 你有 STEM 延期，所以是 OPT 的 90 天加延期新给的 60 天，一共 150 天。' : ''}</span>
          <Source name="Study in the States · 失业天数" url={SRC} on={GUIDES_VERIFIED_ON} />
        </div>
        <p className="footnote">这里是帮你自己估算，不是法律意见，官方的计数以 SEVIS 里的记录为准。开始工作后 10 天内要向学校或在 SEVP Portal 报告雇主，否则系统会继续计天数。</p>
      </div>
    </div>
  );
}
