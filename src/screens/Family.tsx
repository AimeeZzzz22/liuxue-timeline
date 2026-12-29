import { Chevron } from '../components/Icons';
import { ALWAYS_SHARED, SHARE_ITEMS } from '../content/sharing';
import { isShared, useProfile } from '../lib/store';
import { useNav } from '../nav';

export function Family() {
  const p = useProfile();
  const nav = useNav();
  const visible = [ALWAYS_SHARED, ...SHARE_ITEMS.filter((x) => x.ready && isShared(p, x.key)).map((x) => x.label)];

  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head"><div><h1>家人</h1></div></header>

        <div className="card pad">
          <span className="card-title">爸妈会看到</span>
          <div className="pills on-white">{visible.map((v) => <span key={v}>{v}</span>)}</div>
        </div>

        <div className="card list">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'share' })}>
            <span><b>分享设置</b><small>你决定爸妈能看到什么</small></span><Chevron />
          </button>
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'parent' })}>
            <span><b>预览爸妈看到的样子</b><small>按你现在的分享设置</small></span><Chevron />
          </button>
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'welcome' })}>
            <span><b>预览爸妈第一次打开</b><small>他们点开邀请后看到的第一屏</small></span><Chevron />
          </button>
        </div>

        <div className="soft-card">
          <span className="soft-title">邀请爸妈</span>
          <span>还没上线。上线后，把邀请发到爸妈的微信，他们点开就能看，不用下载 app，也不用注册。</span>
        </div>
      </div>
    </div>
  );
}
