import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtCN } from '../lib/dates';
import { resetToDemo, useProfile } from '../lib/store';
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

        <p className="footnote">你填的内容现在只保存在这台手机上，不会上传。登录和分享给爸妈在下一批加入。</p>
      </div>
    </div>
  );
}
