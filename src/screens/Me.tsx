import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtCN } from '../lib/dates';
import { Switch } from '../components/Switch';
import { SFX, setSoundOn } from '../lib/sound';
import { resetToDemo, update, useProfile } from '../lib/store';
import { Chevron } from '../components/Icons';
import { useNav } from '../nav';

export function Me() {
  const p = useProfile();
  const nav = useNav();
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
            <div className="kv"><span>STEM 专业</span><b>{p.stem ? '是' : '不是'}</b></div>
            <div className="kv"><span>现在这一站</span><b>{stationById(p.current).name}</b></div>
          </div>
        )}

        <button className="primary pressable" onClick={() => nav.push({ name: 'setup' })}>{p.demo ? '填我自己的信息' : '修改'}</button>
        {!p.demo && <button className="text-btn pressable" onClick={resetToDemo}>换回示例数据</button>}

        <div className="card list">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'remind' })}>
            <span><b>提醒</b><small>接下来哪天会提醒你，加到手机日历</small></span><Chevron />
          </button>
        </div>

        <div className="card rows">
          <button className="kv pressable" role="switch" aria-checked={p.sound} onClick={() => { const on = !p.sound; update({ sound: on }); setSoundOn(on); if (on) SFX.tick(); }}>
            <span className="ink two"><b>声音</b><small>勾选、盖章时很轻的提示音；手机静音时不响</small></span>
            <Switch on={p.sound} />
          </button>
        </div>

        <p className="footnote">你填的内容保存在这台手机上。只有你在“家人”里选择分享的那几项会发给爸妈；“工具”里填的证件日期和工作日期不会发给任何人。</p>
      </div>
    </div>
  );
}
