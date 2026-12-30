// 工具：倒推计划。填想哪天开始上班，往回算每件事最晚哪天做。只算毕业后的 OPT。
import { DateRow } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { GUIDES_VERIFIED_ON } from '../content/guides';
import { Switch } from '../components/Switch';
import { fmtCN, todayLocal } from '../lib/dates';
import { makePlan } from '../lib/apply';
import { buildICS, saveICS } from '../lib/ics';
import { update, useProfile } from '../lib/store';
import { useNav } from '../nav';

export function Plan() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const start = p.plan?.start, premium = !!p.plan?.premium;
  const plan = makePlan(p.programEnd, start, premium, today);
  const set = (patch: NonNullable<typeof p.plan>) => update({ plan: { ...p.plan, ...patch } });
  const toCalendar = () => void saveICS(buildICS(plan.items.filter((x) => !x.past && x.key !== 'end').map((x) => ({ uid: 'plan-' + x.key, date: x.date, title: x.title, note: x.note ?? '', remindDaysBefore: [7, 1] })), today), 'opt-plan.ics');

  return (
    <div className="screen">
      <Header title="倒推计划" sub="想哪天上班，往回算每件事哪天做" />
      <div className="scroll">
        <div className="card pad">
          <div className="kv"><span>毕业日期</span><b>{fmtCN(p.programEnd)}</b></div>
          <DateRow label="想哪天开始上班" value={start} onChange={(v) => set({ start: v })} />
          <button className="kv pressable" role="switch" aria-checked={premium} style={{ minHeight: 48 }} onClick={() => set({ premium: !premium })}><span>打算加急（另加 1,780 美元）</span><Switch on={premium} /></button>
          {p.demo && <span className="small muted">现在用的是示例里的毕业日期。</span>}
          <button className="text-btn left pressable" onClick={() => nav.push({ name: 'setup' })}>毕业日期不对？改一下</button>
        </div>

        {plan.warns.map((n) => <div key={n.text} className={'alert' + (n.tone === 'bad' ? ' is-bad' : '')}><span><small>{n.text}</small></span></div>)}

        <div className="card pad">
          <span className="card-title">{start ? '按这个日期往回算' : '还没填入职日期：先看整个时间范围'}</span>
          <ol className="how plan-list">
            {plan.items.map((x) => (
              <li key={x.key} className={x.past ? 'is-past' : ''}>
                <b>{fmtCN(x.date)}{x.past ? ' · 已过' : ''}</b>
                <span className="at-school">{x.title}</span>
                {x.note && <span>{x.note}</span>}
              </li>
            ))}
          </ol>
        </div>

        <button className="outline pressable" onClick={toCalendar}>把还没到的日子加到手机日历</button>

        <div className="soft-card">
          <span className="soft-title">怎么算的</span>
          <span>可以递交的时间是毕业前 90 天到毕业后 60 天；OPT 开始日期只能选毕业后 60 天以内。审批时间按学校给的平均最长 120 天算（最近常常更久，要好几个月，所以能早交就早交），加急按 30 个工作日算；学校出新 I-20 按最多 10 个工作日算。</span>
          <Source name="ISSS 官网 · OPT" url="https://isss.illinois.edu/students/employment/f1-opt/" on={GUIDES_VERIFIED_ON} />
        </div>
        <p className="footnote">这是按平均时间做的估算，不是保证。审批可能更快也可能更慢，开始日期最后由 USCIS 决定；重要的日子请留出余量。</p>
      </div>
    </div>
  );
}
