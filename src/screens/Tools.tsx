// "工具"这一栏：平时会回来用的三样东西，加上搜索和名词表。
// 这里填的日期只留在这台手机上，不会发给爸妈。
import { Chevron, Search } from '../components/Icons';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { useProfile } from '../lib/store';
import { defaultTripMode, docAlerts, docInfos, tripChecks, unemployment, unemploymentLimit } from '../lib/tools';
import { useNav } from '../nav';

export function Tools() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();

  const docs = docInfos(p, today).filter((x) => x.key !== 'i20');
  const alerts = docAlerts(p, today);
  const bad = alerts.filter((x) => x.state === 'expired'), soon = alerts.filter((x) => x.state === 'soon'), filled = docs.filter((x) => x.state !== 'empty');
  const docLine = bad.length ? { cls: 'is-bad', text: `${bad.map((x) => x.name).join('、')}已过期` }
    : soon.length ? { cls: 'is-warn', text: `${soon.map((x) => x.name).join('、')}快到期了` }
    : filled.length ? { cls: '', text: `填了 ${filled.length} 项，没有要马上处理的` }
    : { cls: '', text: '护照、签证、旅行签字哪天到期' };

  const start = p.docs?.eadStart;
  const un = start ? unemployment(start, p.docs?.eadEnd, p.jobs ?? [], today, unemploymentLimit(p)) : null;
  const unLine = !un ? { cls: '', text: p.current >= 6 ? '填上 OPT 开始日期和工作起止日期' : '拿到 EAD 之后用得上' }
    : un.left < 0 ? { cls: 'is-bad', text: `已经超过 ${un.limit} 天` }
    : { cls: un.left <= 30 ? 'is-warn' : '', text: `已用 ${un.used} 天，还剩 ${un.left} 天` };

  const back = p.trip?.back;
  const checks = tripChecks(p, p.trip?.mode ?? defaultTripMode(p), back);
  const fix = checks.filter((x) => x.state === 'fix').length;
  const tripLine = !back ? { cls: '', text: '回国或出境之前，对一遍证件够不够' }
    : fix ? { cls: 'is-bad', text: `${fmtShortCN(back)} 回美国 · ${fix} 项要处理` }
    : { cls: '', text: `${fmtShortCN(back)} 回美国 · 目前没有要处理的` };

  const rows = [
    { name: 'docs' as const, title: '证件有效期', line: docLine },
    { name: 'unemployed' as const, title: 'OPT 失业天数', line: unLine },
    { name: 'trip' as const, title: '出入境前检查', line: tripLine }
  ];

  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head"><div><h1>工具</h1></div></header>

        <button className="search-btn pressable" onClick={() => nav.push({ name: 'search' })}><Search /><span>搜一搜：I-765、旅行签字、加急…</span></button>

        <div className="card list">
          {rows.map((r) => (
            <button key={r.name} className="nav-row tool-row pressable" onClick={() => nav.push({ name: r.name })}>
              <span><b>{r.title}</b><small className={r.line.cls}>{r.line.text}</small></span><Chevron />
            </button>
          ))}
        </div>

        <div className="card list">
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'glossary' })}>
            <span><b>名词表</b><small>I-20、SEVIS、EAD 这些词是什么意思</small></span><Chevron />
          </button>
        </div>

        <p className="footnote">这里填的日期只保存在这台手机上，不会发给爸妈，也不会上传。我们不需要、也不保存证件号码和照片。</p>
      </div>
    </div>
  );
}
