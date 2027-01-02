import { pathChain } from '../lib/path';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtCN } from '../lib/dates';
import { Switch } from '../components/Switch';
import { SFX, setSoundOn } from '../lib/sound';
import { useState } from 'react';
import { stopShare } from '../lib/sharing';
import { update, useProfile, wipeAll } from '../lib/store';
import { clearDraft } from '../lib/draft';
import { clearForm } from '../lib/tax';
import { Chevron } from '../components/Icons';
import { useNav } from '../nav';
import { useInstallSheet } from '../components/Install';
import { accountEnabled, forget, useAccount } from '../lib/account';
import { canTeach, useInstall } from '../lib/install';
import { statusText } from './AccountScreen';

export function Me() {
  const p = useProfile();
  const nav = useNav();
  const acct = useAccount();
  const signed = !!acct.email && !acct.expired;
  const ins = useInstall(), teach = useInstallSheet();
  // 删除数据要点两次；删之前先让发给爸妈的链接失效，免得服务器上留着一份没人能管的内容
  const [del, setDel] = useState<'idle' | 'ask' | 'busy' | 'offline'>('idle');
  const wipe = async () => {
    setDel('busy');
    if ((await stopShare(p)) === 'offline') { setDel('offline'); return; }
    // 先在这台手机上退出账号，不然清空以后又会从账号里取回来
    forget();
    wipeAll();
    clearForm();
    clearDraft();
  };
  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head"><div><h1>我的</h1></div></header>

        {p.demo ? (
          <div className="card pad">
            <span className="card-title">现在显示的是示例数据</span>
            <span>一位 2026 年 12 月毕业的 UIUC 本科生，正在申请 OPT。</span>
          </div>
        ) : (
          <div className="card rows">
            <div className="kv"><span>学校</span><b>{schoolById(p.school).short}</b></div>
            <div className="kv"><span>项目结束日期</span><b>{fmtCN(p.programEnd)}</b></div>
            <button className="kv pressable" onClick={() => nav.push({ name: 'path' })}><span>路线</span><b>{p.path ? pathChain({ ...p.path, stem: p.stem ? 'yes' : 'no' }).slice(0, 2).join(' → ') : '还没选'} · 改</b></button>
            {p.path?.after !== 'study' && <div className="kv"><span>STEM 专业</span><b>{p.stem ? '是' : '不是'}</b></div>}
            <button className="kv pressable" onClick={() => nav.push({ name: 'route' })}><span>现在这一站</span><b>{stationById(p.current).name} · 换</b></button>
          </div>
        )}

        <button className="primary pressable" onClick={() => nav.push({ name: 'setup' })}>{p.demo ? '填我自己的信息' : '修改'}</button>

        {accountEnabled && (
          <div className="card list">
            <button className="nav-row pressable" onClick={() => nav.push({ name: 'account' })}>
              <span><b>账号</b><small>{signed ? `${acct.name ?? acct.email} · ${statusText(acct, p.demo)}` : acct.expired ? '登录过期了，点这里重新登录' : '没登录 · 登录后换手机也能找回'}</small></span><Chevron />
            </button>
          </div>
        )}

        {!p.demo && canTeach(ins) && (
          <div className="card list">
            <button className="nav-row pressable" onClick={teach}>
              <span><b>放到主屏幕</b><small>下次点图标就能打开，不用再找链接</small></span><Chevron />
            </button>
          </div>
        )}

        <div className="card list">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'myplan' })}>
            <span><b>我的计划</b><small>接下来哪天要办什么，能放进手机日历</small></span><Chevron />
          </button>
        </div>

        <div className="card rows">
          <button className="kv pressable" role="switch" aria-checked={p.sound} onClick={() => { const on = !p.sound; update({ sound: on }); setSoundOn(on); if (on) SFX.tick(); }}>
            <span className="ink two"><b>声音</b><small>勾选、盖章时很轻的提示音；手机静音时不响</small></span>
            <Switch on={p.sound} />
          </button>
        </div>

        <div className="card list">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'about' })}>
            <span><b>隐私和使用说明</b><small>存了什么、存在哪、怎么删</small></span><Chevron />
          </button>
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'report', place: '意见和建议' })}>
            <span><b>给我们提意见</b><small>哪里不好用、哪里不对，都可以说</small></span><Chevron />
          </button>
        </div>

        {!p.demo && (
          <div className="card pad">
            <span className="card-title">删除我的数据</span>
            <span className="small">会先让发给爸妈的链接失效，再清空这台手机上你填的全部内容。{signed ? '同时在这台手机上退出账号；账号里存的那一份不会删，要删请到“账号”里删。' : '删了找不回来。'}</span>
            {del === 'offline' && <span className="small danger-text" role="alert">没连上服务器，链接还没失效，所以先没有删。连上网后再试一次。</span>}
            {del === 'idle' || del === 'offline'
              ? <button className="outline pressable" onClick={() => setDel('ask')}>删除我的数据</button>
              : <div className="two-btn"><button className="outline pressable" disabled={del === 'busy'} onClick={() => setDel('idle')}>先不删</button><button className="outline danger-btn pressable" disabled={del === 'busy'} onClick={() => void wipe()}>{del === 'busy' ? '正在删除…' : '确定删除'}</button></div>}
          </div>
        )}

        <p className="footnote">你填的内容保存在这台手机上{signed ? '，并存了一份到你的账号里（只有你能看）' : ''}。只有你在“家人”里选择分享的那几项会发给爸妈；“工具”里填的证件日期和工作日期不会发给爸妈。</p>
      </div>
    </div>
  );
}
