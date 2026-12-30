import { Chevron } from '../components/Icons';
import { ALWAYS_SHARED, SHARE_ITEMS } from '../content/sharing';
import { useEffect, useState } from 'react';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { ensureShare, stopShare } from '../lib/sharing';
import { buildSnapshot, shareLink, shareUrl, syncUrl, type ShareOutcome } from '../lib/snapshot';
import { syncEnabled } from '../lib/sync';
import { SFX } from '../lib/sound';
import { photoSrc, shrinkPhoto } from '../lib/photo';
import { SAFE_TTL_DAYS, fmtWhen, freshSafe } from '../lib/safe';
import { haptic } from '../lib/sound';
import { checkIn, isShared, setShare, update, useProfile } from '../lib/store';
import { useNav } from '../nav';

const SAY = ['一切都好', '到家了', '刚下课', '在图书馆', '今天有点忙'];

export function Family() {
  const p = useProfile();
  const nav = useNav();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const sharing = syncEnabled && !!p.sync?.token;
  // 报平安
  const safeOn = isShared(p, 'safety');
  const [justNow, setJustNow] = useState(false);
  const [, tick] = useState(0);
  // "12 分钟前"这样的说法要跟着时间走，每半分钟刷新一次
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const nowMs = Date.now();
  const lastSafe = freshSafe(p.safe, nowMs);
  // 这一次要带的照片和一句话：点"报个平安"时才一起记下
  const [photo, setPhoto] = useState<string | null>(null);
  const [say, setSay] = useState('');
  const [photoNote, setPhotoNote] = useState('');
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoNote('正在处理照片…');
    const data = await shrinkPhoto(file);
    setPhoto(data);
    setPhotoNote(data ? '' : '这张照片处理不了，换一张试试。');
  };
  const reportSafe = () => { checkIn(Date.now(), { photo: photo ?? undefined, note: say }); setPhoto(null); setSay(''); SFX.chime(); haptic(); setJustNow(true); setTimeout(() => setJustNow(false), 2400); };
  const safeNote = !syncEnabled ? '下次把链接发给爸妈时会带上这个时间。'
    : !sharing ? '爸妈现在还看不到：先在下面把链接发给他们。'
    : p.sync?.failed ? '还没同步上，连上网后会自动重试。'
    : `爸妈打开链接就能看到这个时间，不会收到通知。${SAFE_TTL_DAYS} 天后自动消失。`;

  const finish = (r: ShareOutcome, today: string) => {
    if (r === 'cancelled') return;
    if (r === 'failed') { setNote('没能调起分享，也没能复制。换个浏览器再试一次。'); return; }
    update({ lastShared: today });
    SFX.chime();
    setNote(r === 'shared' ? '发出去了。' : '链接已复制，去微信粘贴给爸妈。');
  };
  const TEXT = { title: '我的留学路线', text: '这是我的留学路线，点开就能看到我现在走到哪一步。' };

  // 离线链接：内容直接装在链接里。没有服务器时用它；有服务器时作为连不上的备用
  const sendOffline = async () => {
    const today = todayLocal();
    finish(await shareLink({ ...TEXT, url: shareUrl(buildSnapshot(p, today), 'p') }), today);
  };
  // 同步链接：先把内容存到服务器，再把链接交给分享菜单
  const send = async () => {
    if (!syncEnabled) return sendOffline();
    const today = todayLocal();
    setBusy(true);
    setNote('');
    const r = await ensureShare(p, today);
    setBusy(false);
    if (!r.ok) { setNote('没连上服务器，链接还没发。可以再试一次，或者用下面的离线链接。'); return; }
    finish(await shareLink({ ...TEXT, url: syncUrl(r.token) }), today);
  };
  const stop = async () => {
    setBusy(true);
    const r = await stopShare(p);
    setBusy(false);
    setConfirming(false);
    setNote(r === 'ok' ? '链接已经失效，爸妈再点开会看到“已失效”。之后想分享，重新发一个就行。' : '没连上服务器，链接还没有失效。请再试一次。');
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

        <div className="card pad">
          <span className="card-title">报平安</span>
          {safeOn ? (
            <>
              {photo ? (
                <div className="safe-draft"><img src={photoSrc(photo)} alt="这次要带的照片" /><button className="mini-btn outline-mini pressable" onClick={() => setPhoto(null)}>不要这张</button></div>
              ) : (
                <label className="outline pressable file-btn">拍一张照片（可以不拍）<input type="file" accept="image/*" capture="user" onChange={pickPhoto} /></label>
              )}
              {photoNote && <span className="small muted" role="status">{photoNote}</span>}
              <div className="opts wrap" role="group" aria-label="带一句话（可以不选）">
                {SAY.map((x) => <button key={x} aria-pressed={say === x} className={'pressable' + (say === x ? ' is-on' : '')} onClick={() => setSay(say === x ? '' : x)}>{x}</button>)}
              </div>
              <button className="primary pressable" onClick={reportSafe}>{justNow ? '记下了' : '报个平安'}</button>
              <span className="small"><b>{lastSafe ? `上次：${fmtWhen(lastSafe, nowMs)}${p.safePhoto ? ' · 带了照片' : ''}${p.safeNote ? ` · “${p.safeNote}”` : ''}` : p.safe ? `上次是 ${SAFE_TTL_DAYS} 天以前，爸妈那边已经不显示了` : '还没有报过'}</b></span>
              <span className="small muted">{safeNote}</span>
              <span className="small muted">照片里自带的拍摄地点会被去掉；但画面里能看出你在哪的话，爸妈也看得到。照片和时间一样 {SAFE_TTL_DAYS} 天后消失，让链接失效时一起删掉。</span>
              {!p.share.all && <button className="text-btn left pressable" onClick={() => setShare({ items: { ...p.share.items, safety: false } })}>关闭报平安</button>}
            </>
          ) : (
            <>
              <span className="small">打开之后，你点一下，爸妈打开链接就能看到你最近一次报平安的时间，还可以带一张照片和一句话。不会给他们发通知。</span>
              <button className="outline pressable" onClick={() => setShare({ items: { ...p.share.items, safety: true } })}>打开报平安</button>
            </>
          )}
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
          <button className="primary pressable" disabled={busy} onClick={send}>{busy ? '稍等…' : sharing ? '再发一次链接' : '把链接发给爸妈'}</button>
          {note && <span className="small" role="status">{note}</span>}
          {!note && sharing && <span className="small muted">{p.sync?.failed ? '最近一次改动还没同步上，连上网后会自动重试。' : `正在分享 · 内容会自动更新${p.sync?.pushedAt ? ` · 上次同步 ${fmtShortCN(p.sync.pushedAt)}` : ''}`}</span>}
          {!note && !sharing && p.lastShared && <span className="small muted">上次发送：{fmtShortCN(p.lastShared)}</span>}
        </div>

        {sharing && (
          <div className="card pad">
            <span className="card-title">不想分享了</span>
            {confirming ? (
              <>
                <span className="small">失效之后，爸妈手里的链接就打不开了，服务器上的内容也会清掉。</span>
                <div className="two-btn"><button className="outline pressable danger-btn" disabled={busy} onClick={stop}>确定失效</button><button className="outline pressable" disabled={busy} onClick={() => setConfirming(false)}>先不</button></div>
              </>
            ) : (
              <button className="text-btn left pressable" onClick={() => setConfirming(true)}>让这个链接失效</button>
            )}
          </div>
        )}

        <div className="card pad">
          <span className="card-title">发之前要知道</span>
          {syncEnabled ? (
            <>
              <span className="small">爸妈看到的只有你在分享设置里打开的内容。你改了设置或有了新进展，他们再打开时就是新的，不用重发。</span>
              <span className="small">拿到链接的人都能打开，所以只发给爸妈。你可以随时让链接失效。</span>
              <span className="small">服务器上只存爸妈能看到的那一份，不存你的名字、邮箱和手机号。</span>
              <button className="text-btn left pressable" onClick={sendOffline}>连不上服务器时：发一个离线链接</button>
            </>
          ) : (
            <>
              <span className="small">链接里装的是你现在选择分享的内容。之后有变化，要再发一次。</span>
              <span className="small">拿到链接的人都能看到，发出去也收不回来，所以只发给爸妈。</span>
              <span className="small">这是没有账号时的办法。以后有了登录，会换成自动同步，也可以随时收回。</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
