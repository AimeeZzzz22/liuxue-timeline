import { Header } from '../components/Parts';
import { Switch } from '../components/Switch';
import { ALWAYS_SHARED, SHARE_ITEMS } from '../content/sharing';
import { isShared, setShare, useProfile } from '../lib/store';
import { useNav } from '../nav';

export function Share() {
  const p = useProfile();
  const nav = useNav();
  const all = p.share.all;
  const visible = [ALWAYS_SHARED, ...SHARE_ITEMS.filter((x) => x.ready && isShared(p, x.key)).map((x) => x.label)];

  return (
    <div className="screen">
      <Header title="分享设置" sub="你决定爸妈能看到什么" />
      <div className="scroll">
        <button className={'sync pressable' + (all ? ' is-on' : '')} role="switch" aria-checked={all} onClick={() => setShare({ all: !all })}>
          <span><b>完全同步</b><small>所有内容都给爸妈看，以后新增的也是</small></span>
          <Switch on={all} />
        </button>

        <span className="label">或者一项一项选</span>
        <div className="card rows">
          <div className="kv"><span className="ink">{ALWAYS_SHARED}</span><small className="muted">始终同步</small></div>
          {SHARE_ITEMS.map((x) => {
            const on = isShared(p, x.key);
            return x.ready ? (
              <button key={x.key} className="kv pressable" role="switch" aria-checked={on} disabled={all} onClick={() => setShare({ items: { ...p.share.items, [x.key]: !on } })}>
                <span className="ink two"><b>{x.label}</b>{x.note && <small>{x.note}</small>}</span>
                <Switch on={on} />
              </button>
            ) : (
              <div key={x.key} className="kv is-off">
                <span className="ink two"><b>{x.label}</b>{x.note && <small>{x.note}</small>}</span>
                <small className="chip policy-proposed">还没上线</small>
              </div>
            );
          })}
        </div>

        <div className="soft-card">
          <span className="soft-title">爸妈现在能看到</span>
          <div className="pills">{visible.map((v) => <span key={v}>{v}</span>)}</div>
          <span className="small muted">关掉的内容在爸妈那边直接不出现，他们不会看到提示，也不会收到提醒。</span>
        </div>

        <button className="link pressable" onClick={() => nav.push({ name: 'parent' })}>预览爸妈看到的样子</button>
      </div>
    </div>
  );
}
