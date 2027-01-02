// 每一步是哪天：OPT 或 STEM 延期的 I-765，办过的每一步记一个日期，记错了在这里改。不记收据号。
import { useWhere } from '../lib/account';
import { FILED_TODO } from '../lib/progress';
import { DateRow } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { GUIDES_VERIFIED_ON } from '../content/guides';
import { todayLocal } from '../lib/dates';
import { APP_STEPS, appView, type AppKind, type StepKey } from '../lib/apply';
import { appSteps } from '../lib/events';
import { update, useProfile } from '../lib/store';

export function Apply({ kind }: { kind: AppKind }) {
  const where = useWhere(), p = useProfile(), today = todayLocal();
  const steps = appSteps(p, kind), v = appView(kind, steps, today);
  // 首页的小路线、票上的倒数、站点说明里的签发日期，看的都是同一份，所以一起改
  const set = (key: StepKey, d?: string) => update({
    app: { kind, steps: { ...steps, [key]: d } },
    // 以前一次跳过去、记成“不知道哪天”的：在这里填了日子，或者清掉了，都按这里的算
    small: Object.fromEntries(Object.entries(p.small ?? {}).filter(([k]) => k !== `${kind === 'opt' ? 5 : 7}.${key}`)),
    ...(kind === 'opt' ? { checked: { ...p.checked, ...(d ? { '5-0': true } : {}), ...(key === 'filed' ? { [FILED_TODO]: !!d } : {}) }, ...(key === 'i20' ? { i20Issued: d } : {}) } : {})
  });

  return (
    <div className="screen">
      <Header title="每一步是哪天" sub={kind === 'opt' ? 'OPT 的 I-765' : 'STEM 延期的 I-765'} />
      <div className="scroll">
        <div className="card pad meter-card">
          <div className="meter-top">
            <span className="big">{v.done}<small>/ {APP_STEPS.length} 步</small></span>
            {v.waited !== undefined && <span className="side"><span>递交后已等</span><b>{v.waited} 天</b></span>}
          </div>
          <div className="meter" role="img" aria-label={`走完 ${v.done} 步，共 ${APP_STEPS.length} 步`}><i style={{ width: (v.done / APP_STEPS.length) * 100 + '%' }} /></div>
          {v.done === 0 && <span className="small muted">办过的，在下面填上日期。</span>}
        </div>

        {v.notes.map((n) => <div key={n.text} className={'alert' + (n.tone === 'bad' ? ' is-bad' : n.tone === 'info' ? ' is-info' : '')}><span><small>{n.text}</small></span></div>)}

        <div className="card pad">
          <span className="card-title">每一步是哪天</span>
          {APP_STEPS.map((s, i) => (
            <DateRow key={s.key} label={`${i + 1}. ${s.label}`} value={steps[s.key]} max={today} onChange={(d) => set(s.key, d)} />
          ))}
        </div>

        <div className="soft-card">
          <span className="soft-title">要知道的</span>
          <span>这里只记日期，帮你看还剩几天、等了多久。真正的审批状态要去 USCIS 网站用收据上的号码查；我们不保存这个号码。中途收到补材料通知（RFE）的话，按通知上的截止日期补交。</span>
          <Source name="ISSS 官网 · OPT" url="https://isss.illinois.edu/students/employment/f1-opt/" on={GUIDES_VERIFIED_ON} />
        </div>
        <p className="footnote">这里的日期{where}。等待时间是学校页面上的平均数，最近常常更久，每个人不一样。这里写的不是法律意见。</p>
      </div>
    </div>
  );
}
