import { Chevron } from '../components/Icons';
import { ALWAYS_SHARED, SHARE_ITEMS } from '../content/sharing';
import { useState } from 'react';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { buildSnapshot, shareLink, shareUrl } from '../lib/snapshot';
import { SFX } from '../lib/sound';
import { isShared, update, useProfile } from '../lib/store';
import { useNav } from '../nav';

export function Family() {
  const p = useProfile();
  const nav = useNav();
  const [note, setNote] = useState('');
  const send = async () => {
    const today = todayLocal();
    const r = await shareLink({ title: '我的留学路线', text: '这是我的留学路线，点开就能看到我现在走到哪一步。', url: shareUrl(buildSnapshot(p, today), 'p') });
    if (r === 'cancelled') return;
    if (r === 'failed') { setNote('没能调起分享，也没能复制。换个浏览器再试一次。'); return; }
    update({ lastShared: today });
    SFX.chime();
    setNote(r === 'shared' ? '发出去了。' : '链接已复制，去微信粘贴给爸妈。');
  };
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
          <span className="soft-title">发给爸妈</span>
          <span>把一个链接发到爸妈的微信，他们点开就能看，不用下载 app，也不用注册。</span>
          <button className="primary pressable" onClick={send}>把链接发给爸妈</button>
          {note && <span className="small" role="status">{note}</span>}
          {!note && p.lastShared && <span className="small muted">上次发送：{fmtShortCN(p.lastShared)}</span>}
        </div>

        <div className="card pad">
          <span className="card-title">发之前要知道</span>
          <span className="small">链接里装的是你现在选择分享的内容。之后有变化，要再发一次。</span>
          <span className="small">拿到链接的人都能看到，发出去也收不回来，所以只发给爸妈。</span>
          <span className="small">这是没有账号时的办法。以后有了登录，会换成自动同步，也可以随时收回。</span>
        </div>
      </div>
    </div>
  );
}
