// 工具：申请进度。OPT 或 STEM 延期的 I-765 走到哪一步，每一步记一个日期。不记收据号。
import { useWhere } from '../lib/account';
import { FILED_TODO } from '../lib/progress';
import { DateRow } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { GUIDES_VERIFIED_ON } from '../content/guides';
import { todayLocal } from '../lib/dates';
import { APP_STEPS, appView, type AppKind, type Steps } from '../lib/apply';
import { update, useProfile } from '../lib/store';

const KINDS: { id: AppKind; label: string }[] = [{ id: 'opt', label: 'OPT' }, { id: 'stem', label: 'STEM 延期' }];

export function Apply() {
  const where = useWhere();
  const p = useProfile();
  const today = todayLocal();
  const kind: AppKind = p.app?.kind ?? (p.current >= 7 && p.stem ? 'stem' : 'opt');
  const steps = (p.app?.steps ?? {}) as Steps;
  const v = appView(kind, steps, today);
  // 填了 OPT 的递交日期，就等于“递交 I-765”这条待办做完了：一起打勾，首页的票也不再倒数截止日
  const set = (patch: Steps) => update({
    app: { kind, steps: { ...steps, ...patch } },
    ...(kind === 'opt' && patch.filed ? { checked: { ...p.checked, [FILED_TODO]: true } } : {})
  });

  return (
    <div className="screen">
      <Header title="申请进度" sub="I-765 走到哪一步了" />
      <div className="scroll">
        <div className="seg two" role="radiogroup" aria-label="哪一种申请">
          {KINDS.map((k) => <button key={k.id} role="radio" aria-checked={kind === k.id} className={'pressable' + (kind === k.id ? ' is-on' : '')} onClick={() => update({ app: { kind: k.id, steps: kind === k.id ? steps : {} } })}>{k.label}</button>)}
        </div>

        <div className="card pad meter-card">
          <div className="meter-top">
            <span className="big">{v.done}<small>/ {APP_STEPS.length} 步</small></span>
            {v.waited !== undefined && <span className="side"><span>递交后已等</span><b>{v.waited} 天</b></span>}
          </div>
          <div className="meter" role="img" aria-label={`走完 ${v.done} 步，共 ${APP_STEPS.length} 步`}><i style={{ width: (v.done / APP_STEPS.length) * 100 + '%' }} /></div>
          {v.done === 0 && <span className="small muted">每办完一步，在下面填上日期。</span>}
        </div>

        {v.notes.map((n) => <div key={n.text} className={'alert' + (n.tone === 'bad' ? ' is-bad' : n.tone === 'info' ? ' is-info' : '')}><span><small>{n.text}</small></span></div>)}

        <div className="card pad">
          <span className="card-title">每一步是哪天</span>
          {APP_STEPS.map((s, i) => (
            <DateRow key={s.key} label={`${i + 1}. ${s.label}`} value={steps[s.key]} max={today} onChange={(d) => set({ [s.key]: d })} />
          ))}
        </div>

        <div className="soft-card">
          <span className="soft-title">要知道的</span>
          <span>这里只记日期，帮你看还剩几天、等了多久。真正的审批状态要去 USCIS 网站用收据上的号码查；我们不保存这个号码。中途收到补材料通知（RFE）的话，按通知上的截止日期补交。</span>
          <Source name="ISSS 官网 · OPT" url="https://isss.illinois.edu/students/employment/f1-opt/" on={GUIDES_VERIFIED_ON} />
        </div>
        <p className="footnote">这里的日期{where}。等待时间是学校页面上的平均数，最近常常更久，每个人不一样。</p>
      </div>
    </div>
  );
}
