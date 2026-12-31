// "工具"这一栏：平时会回来用的三样东西，加上搜索和名词表。
// 这里填的日期不会发给爸妈。不登录时只留在这台手机上；登录后会存一份到自己的账号里。
import { useWhere } from '../lib/account';
import { Chevron, Search } from '../components/Icons';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { useProfile } from '../lib/store';
import { defaultTripMode, docAlerts, docInfos, tripChecks, unemployment, unemploymentLimit } from '../lib/tools';
import { useNav, type Route } from '../nav';

export function Tools() {
  const where = useWhere();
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

  const steps = Object.values(p.app?.steps ?? {}).filter(Boolean).length;
  const grad = p.grad ?? [];
  const groups: { title: string; rows: { route: Route; title: string; line: { cls: string; text: string } }[] }[] = [
    { title: '办手续', rows: [
      { route: { name: 'apply' }, title: '申请进度', line: { cls: '', text: steps ? `走完 ${steps} 步，共 6 步` : 'OPT 或 STEM 延期的 I-765 走到哪一步' } },
      { route: { name: 'plan' }, title: '倒推计划', line: { cls: '', text: p.plan?.start ? `想 ${fmtShortCN(p.plan.start)} 入职，看每件事哪天做` : '想哪天上班，往回算每件事哪天做' } }
    ] },
    { title: '平时用', rows: [
      { route: { name: 'docs' }, title: '证件有效期', line: docLine },
      { route: { name: 'unemployed' }, title: 'OPT 失业天数', line: unLine },
      { route: { name: 'trip' }, title: '出入境前检查', line: tripLine }
    ] },
    { title: '接着读书', rows: [
      { route: { name: 'grad' }, title: '读研读博的申请', line: { cls: '', text: grad.length ? `记了 ${grad.length} 个项目` : '每个项目的截止日期和结果' } }
    ] },
    { title: '看懂', rows: [
      { route: { name: 'status' }, title: '身份说明', line: { cls: '', text: 'F-1 身份本身，和毕业后的几条路' } },
      { route: { name: 'glossary' }, title: '名词表', line: { cls: '', text: 'I-20、SEVIS、EAD 这些词是什么意思' } }
    ] }
  ];

  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head"><div><h1>工具</h1></div></header>

        <button className="search-btn pressable" onClick={() => nav.push({ name: 'search' })}><Search /><span>搜一搜：I-765、旅行签字、加急…</span></button>

        {groups.map((g) => (
          <section key={g.title}>
            <span className="label">{g.title}</span>
            <div className="card list">
              {g.rows.map((r) => (
                <button key={r.title} className="nav-row tool-row pressable" onClick={() => nav.push(r.route)}>
                  <span><b>{r.title}</b><small className={r.line.cls}>{r.line.text}</small></span><Chevron />
                </button>
              ))}
            </div>
          </section>
        ))}

        <p className="footnote">这里填的日期{where}。我们不需要、也不保存证件号码和照片。</p>
      </div>
    </div>
  );
}
