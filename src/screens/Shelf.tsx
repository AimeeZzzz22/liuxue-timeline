// 现成的邮件和表格：不管有没有在办那件事，都能直接打开用。
import { Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { Phrases, words } from '../components/Phrases';
import { todayLocal } from '../lib/dates';
import { shelfOf } from '../lib/doit';
import { useDraft } from '../lib/draft';
import { useProfile } from '../lib/store';
import { onOpt } from '../lib/tools';
import { useNav } from '../nav';

export function Shelf() {
  const p = useProfile(), nav = useNav(), d = useDraft(), today = todayLocal(), work = onOpt(p);
  // 上班以后的人，先看到上班以后的
  const all = shelfOf(p, today, d), groups = work ? [...all].sort((a, b) => Number(!!b.work) - Number(!!a.work)) : all;
  return (
    <div className="screen">
      <Header title="现成的邮件和表格" sub="填几个空，就能发出去" />
      <div className="scroll">
        {groups.map((g) => (
          <section key={g.title}>
            <div className="section-head"><h2>{g.title}</h2></div>
            <div className="card list">{g.xs.map(({ id, key, page }) => <button key={id + key} className="nav-row pressable do-shelf" onClick={() => nav.push({ name: 'do', id, key })}><span><b>{words(page.name)}</b><small>{page.perk}</small></span><Chevron /></button>)}</div>
          </section>
        ))}
        <p className="footnote"><Phrases text="填过的名字、公司只在这台手机上，不上传。同一家公司的几封信，只填一次。" /></p>
      </div>
    </div>
  );
}
