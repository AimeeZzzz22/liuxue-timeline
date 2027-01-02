// 工资里多扣了一笔：F-1 前五个日历年不用交的 7.65%。看有没有扣，扣了替你写好给 HR 的邮件。
import { useState } from 'react';
import { Header, Source } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { ResultHead } from '../components/Result';
import { FICA_SOURCE, TAX_ON } from '../content/tax';
import { copy } from '../lib/carry';
import { todayLocal } from '../lib/dates';
import { ficaOf, hrMail, parseUsd, taxForm, usd } from '../lib/tax';
import { SFX, haptic } from '../lib/sound';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

export function Fica() {
  const nav = useNav(), p = useProfile(), now = Number(todayLocal().slice(0, 4)), known = Number(p.events?.tax?.a.y0) || 0;
  const [y0, setY0] = useState(known), [year, setYear] = useState(0), [cut, setCut] = useState<'' | 'yes' | 'no'>(''), [w, setW] = useState(''), [ok, setOk] = useState(false);
  const tap = (f: () => void) => () => { f(); SFX.tick(); haptic(); };
  // 返回先退一题
  const back = (): void => { if (cut) setCut(''); else if (year) setYear(0); else if (y0 && !known) setY0(0); else nav.back(); };
  const q = !y0 ? { q: '哪一年，\n第一次拿 F-1 来美国？', hint: '按日历年算，12 月来的也算一年。以前拿过 J-1 的，从那一年算。', opts: [...Array.from({ length: 6 }, (_, i) => [String(now - i), () => setY0(now - i)] as const), ['更早', () => setY0(now - 6)] as const], grid: true }
    : !year ? { q: '哪一年的\n工资？', hint: '一年一年算。', opts: [[`${now} 年`, () => setYear(now)] as const, [`${now - 1} 年`, () => setYear(now - 1)] as const, [`${now - 2} 年`, () => setYear(now - 2)] as const], grid: false }
    : year - y0 < 5 && !cut ? { q: '工资单上，\n有没有这两行？', hint: 'Social Security（有的写 OASDI）和 Medicare（有的写 MED）。学校里打工、CPT、OPT 都要看。', opts: [['有，扣了', () => setCut('yes')] as const, ['没有', () => setCut('no')] as const], grid: false } : null;
  if (q) return (
    <div className="screen">
      <Header title="工资里多扣了一笔？" sub="F-1 前五年不用交的 7.65%" onBack={back} />
      <div className="scroll ev-in" key={q.q}><div className="ev-q"><h2>{q.q}</h2><p><Phrases text={q.hint} /></p></div></div>
      <div className={'footer ev-opts' + (q.grid ? ' is-grid' : '')}>{q.opts.map(([l, f]) => <button key={l} className="ev-opt pressable" onClick={tap(f)}>{l}</button>)}</div>
    </div>
  );
  const over = year - y0 >= 5, pay = parseUsd(w), f = taxForm(now - 1), mail = hrMail({ year, y0, wages: pay, name: `${f.first} ${f.last}`.trim() });
  return (
    <div className="screen">
      <Header title="工资里多扣了一笔？" sub={`${year} 年的工资`} onBack={back} />
      <div className="scroll ev-in" key="out">
        {over ? <ResultHead out={{ warn: true, head: '那一年，\n你可能本来就要交', sub: `只有前五个日历年不用交，${year} 年是第 ${year - y0 + 1} 年。先弄清自己算不算税务居民。在自己学校打工、同时在上课的，另有一条学生免税，问一下发工资的部门。` }} />
          : cut === 'no' ? <ResultHead out={{ head: '没扣，就对了', sub: '不用办。以后换了公司，第一张工资单再看一眼。' }} />
          : <ResultHead out={{ head: '可以要回来', sub: '来美国的前五个日历年，不用交这两样。先找公司，公司不退再找国税局。' }} />}
        {!over && cut === 'yes' && (
          <>
            <div className="card pad tx-pay">
              <label><span>{year} 年一共发了多少工资，税前，美元</span><input type="text" inputMode="decimal" maxLength={12} value={w} placeholder="比如 6000" autoComplete="off" onChange={(e) => { setW(e.target.value); setOk(false); }} /></label>
              <div><small>大约多扣了</small><b>{usd(ficaOf(pay))}</b></div>
              <span className="small muted">准数看 W-2：第 4 格加第 6 格。</span>
            </div>
            <section>
              <div className="section-head"><h2>先发这封邮件给 HR</h2></div>
              <div className="card pad"><div className="tx-letter" lang="en">{mail}</div><button className="primary pressable" onClick={() => { void copy(mail); SFX.tick(); setOk(true); }}>{ok ? '已复制' : '复制邮件'}</button></div>
            </section>
            <ol className="tx-steps">
              <li><b>公司退了，就办完了</b><span>再看一眼下一张工资单，还扣不扣。已经发了 W-2 的，要一张改过的。</span></li>
              <li><b>公司不退，自己找国税局要</b><span>请公司写一封说明，说他们不退。然后寄 Form 843 和 Form 8316，附上 W-2、签证页、I-94、I-20，有 EAD 的也附上。</span></li>
            </ol>
          </>
        )}
        <p className="footnote">这里填的不会存下来。按规则算的，不是税务意见。</p>
        <div className="sources"><Source name={FICA_SOURCE.name} url={FICA_SOURCE.url} on={TAX_ON} /></div>
      </div>
      {(over || cut === 'no') && <div className="footer"><button className="primary pressable" onClick={nav.back}>知道了</button></div>}
    </div>
  );
}
