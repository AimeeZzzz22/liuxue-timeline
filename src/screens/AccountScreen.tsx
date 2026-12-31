// 账号：登录、注册、退出、删除。登录是可选的，不登录时 app 和以前一样。
import { useState } from 'react';
import { Header } from '../components/Parts';
import { stationById } from '../content/stations';
import { todayLocal } from '../lib/dates';
import { smallCount } from '../lib/small';
import { MIN_PASSWORD, nameOk, accountEnabled, deleteAccount, looksLikeEmail, resolveConflict, signIn, signOut, signUp, useAccount, type Account } from '../lib/account';
import { useProfile, type Profile } from '../lib/store';
import { useNav } from '../nav';

/** 一句话说清一份资料大概是什么样，两份不一样时拿来比 */
export function brief(p: Profile): string {
  const [done, all] = smallCount(p, todayLocal());
  return `走到“${stationById(p.current).name}”，这一站走完 ${done} / ${all} 步 · ${p.stamps.length} 个章`;
}

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function statusText(a: Account, demo: boolean): string {
  if (a.conflict) return '等你选留哪一份';
  if (a.status === 'saving') return '正在存…';
  if (a.status === 'offline') return '暂时连不上，联网后会自动再存';
  if (a.status === 'busy') return '今天存的次数太多了，明天会自动再存';
  if (demo) return '还没有内容，出票以后会自动存';
  return '已经存到账号里';
}

export function ConflictCard() {
  const a = useAccount();
  const p = useProfile();
  const [busy, setBusy] = useState(false);
  if (!a.conflict) return null;
  const pick = async (keep: 'cloud' | 'phone') => { setBusy(true); await resolveConflict(keep); setBusy(false); };
  return (
    <div className="card pad acct-conflict" role="alert">
      <span className="card-title">账号里的和这台手机上的不一样</span>
      <span>两边都有内容，只能留一份。没选之前，两边都不会被改。</span>
      <div className="acct-side"><b>账号里的</b><small>{brief(a.conflict.data)}{when(a.conflict.at) && ` · ${when(a.conflict.at)} 存的`}</small></div>
      <div className="acct-side"><b>这台手机上的</b><small>{brief(p)}</small></div>
      <div className="two-btn">
        <button className="outline pressable" disabled={busy} onClick={() => void pick('cloud')}>用账号里的</button>
        <button className="outline pressable" disabled={busy} onClick={() => void pick('phone')}>用手机上的</button>
      </div>
      <span className="small muted">没选的那一份会被盖掉，找不回来。</span>
    </div>
  );
}

function SignedOut({ expired, lastEmail, start }: { expired: boolean; lastEmail?: string; start?: 'in' | 'up' }) {
  const [mode, setMode] = useState<'in' | 'up'>(expired ? 'in' : start ?? 'up');
  const [email, setEmail] = useState(lastEmail ?? '');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [show, setShow] = useState(false);
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // 现在不能找回密码，所以注册时要输两次，免得手滑打错就再也进不去
  const mismatch = mode === 'up' && again.length > 0 && again !== password;
  const ready = looksLikeEmail(email) && (mode === 'up' ? nameOk(name) && agree && password.length >= MIN_PASSWORD && again === password : password.length >= 1);
  const go = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setErr('');
    const r = await (mode === 'up' ? signUp(email, password, name) : signIn(email, password));
    setBusy(false);
    if (!r.ok) setErr(r.msg);
    else { setPassword(''); setAgain(''); }
  };
  return (
    <>
      {expired && <div className="alert"><span><b>登录过期了</b><small>请重新登录。这台手机上的内容都还在。</small></span></div>}
      <div className="card pad">
        <span className="card-title">登录是可选的</span>
        <ul className="plain-list">
          <li>登录后，你填的内容会存一份到账号里。换手机、重装之后，登录就能找回。</li>
          <li>账号里的内容只有你自己能看。爸妈能看到的，仍然只是你在“家人”里分享的那几项。</li>
          <li>不登录也可以一直用，内容只留在这台手机上。</li>
        </ul>
      </div>

      <form className="acct-form" onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <h2 className="acct-title">{mode === 'up' ? '注册新账号' : '登录'}</h2>
        {mode === 'up' && (
          <>
            <span className="label">用户名（2 到 20 个字，不用真名）</span>
            <input type="text" name="nickname" value={name} maxLength={20} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="比如 小米、Aimee" aria-label="用户名" autoComplete="nickname" autoCapitalize="off" spellCheck={false} />
          </>
        )}
        <span className="label">邮箱</span>
        <input type="email" name="email" value={email} maxLength={120} onChange={(e) => { setEmail(e.target.value); setErr(''); }} placeholder="you@example.com" aria-label="邮箱" inputMode="email" autoComplete="username" autoCapitalize="off" spellCheck={false} />
        <span className="label acct-label">密码{mode === 'up' && `（至少 ${MIN_PASSWORD} 位）`}<button type="button" className="acct-show" onClick={() => setShow(!show)}>{show ? '隐藏' : '显示'}</button></span>
        <input type={show ? 'text' : 'password'} name="password" value={password} maxLength={72} onChange={(e) => { setPassword(e.target.value); setErr(''); }} aria-label="密码" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        {mode === 'up' && (
          <>
            <span className="label">再输一次密码</span>
            <input type={show ? 'text' : 'password'} name="password-again" value={again} maxLength={72} onChange={(e) => { setAgain(e.target.value); setErr(''); }} aria-label="再输一次密码" autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-invalid={mismatch} />
            {mismatch && <span className="small danger-text" role="alert">两次输入的密码不一样。</span>}
          </>
        )}
        {mode === 'up' && (
          <div className="acct-agree">
            <button type="button" role="checkbox" aria-checked={agree} aria-label="我已阅读并同意隐私和使用说明" className={'acct-box pressable' + (agree ? ' is-on' : '')} onClick={() => setAgree(!agree)}>{agree ? '✓' : ''}</button>
            <span>我已阅读并同意 <button type="button" className="first-link" onClick={() => nav.push({ name: 'about' })}>隐私和使用说明</button></span>
          </div>
        )}
        {err && <div className="alert is-bad" role="alert"><span><b>{err}</b></span></div>}
        <button type="submit" className="primary pressable" disabled={!ready || busy}>{busy ? '请稍等…' : mode === 'up' ? '注册' : '登录'}</button>
        <button type="button" className="outline pressable acct-switch" onClick={() => { setMode(mode === 'up' ? 'in' : 'up'); setErr(''); }}>{mode === 'up' ? '已有账号？去登录' : '还没有账号？去注册'}</button>
      </form>
      {mode === 'up' && <p className="footnote">用户名只显示在“我的”里，登录用的是邮箱。我们不要你的真实姓名、手机号和证件号码。</p>}
      <p className="footnote">{mode === 'up' ? '注册不用验证邮箱，所以请确认邮箱没有打错。' : ''}现在还不能自助找回密码。手机问你要不要保存密码时，建议选保存。不要用和银行、学校账号相同的密码。</p>
    </>
  );
}

function SignedIn({ a }: { a: Account }) {
  const p = useProfile();
  const nav = useNav();
  const [out, setOut] = useState(false);
  const [del, setDel] = useState<'idle' | 'ask' | 'busy' | 'offline'>('idle');
  const leave = async () => { setOut(true); await signOut(); setOut(false); };
  const remove = async () => {
    setDel('busy');
    const r = await deleteAccount();
    if (r === 'offline') setDel('offline');
    else nav.back();
  };
  return (
    <>
      <ConflictCard />
      <div className="card rows">
        {a.name && <div className="kv"><span>用户名</span><b className="acct-mail">{a.name}</b></div>}
        <div className="kv"><span>邮箱</span><b className="acct-mail">{a.email}</b></div>
        <div className="kv"><span>状态</span><b>{statusText(a, p.demo)}</b></div>
      </div>
      <p className="footnote">你在这个 app 里填的内容会自动存到账号里，只有你能看。在另一台手机上登录同一个账号，就能接着用。</p>

      <button className="outline pressable" disabled={out} onClick={() => void leave()}>{out ? '正在退出…' : '退出登录'}</button>
      <p className="footnote">退出后，这台手机上的内容还在，只是不再存到账号里。</p>

      <div className="card pad">
        <span className="card-title">删除账号</span>
        <span className="small">删掉账号和账号里存的那一份，找不回来。这台手机上的内容和发给爸妈的链接不受影响。</span>
        {del === 'offline' && <span className="small danger-text" role="alert">没连上服务器，账号还没有删。连上网后再试一次。</span>}
        {del === 'idle' || del === 'offline'
          ? <button className="outline pressable" onClick={() => setDel('ask')}>删除账号</button>
          : <div className="two-btn"><button className="outline pressable" disabled={del === 'busy'} onClick={() => setDel('idle')}>先不删</button><button className="outline danger-btn pressable" disabled={del === 'busy'} onClick={() => void remove()}>{del === 'busy' ? '正在删除…' : '确定删除'}</button></div>}
      </div>
    </>
  );
}

export function AccountScreen({ start }: { start?: 'in' | 'up' }) {
  const a = useAccount();
  const signed = !!a.email && !a.expired;
  return (
    <div className="screen">
      <Header title="账号" sub={signed ? '已登录' : '可选 · 不登录也能用'} />
      <div className="scroll">
        {!accountEnabled
          ? <div className="card pad"><span>这个版本没有连服务器，不能登录。</span></div>
          : signed ? <SignedIn a={a} /> : <SignedOut expired={!!a.expired} lastEmail={a.email} start={start} />}
      </div>
    </div>
  );
}
