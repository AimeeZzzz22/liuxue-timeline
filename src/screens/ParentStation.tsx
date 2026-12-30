// 父母版：某一站的说明。内容全部来自知识库，不含孩子的任何个人进度（进度只在主屏的票上，由孩子决定是否分享）。
import { Header } from '../components/Parts';
import { termsFor } from '../content/glossary';
import { QUESTIONS } from '../content/questions';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { stateOf, visibleStations } from '../lib/progress';
import { useIsPreview, useViewProfile } from '../lib/store';
import { useNav } from '../nav';
import { QAList } from './Ask';

const STATE_LABEL = { done: '孩子已经走完', now: '孩子现在在这一站', next: '还没到' } as const;

export function ParentStation({ id }: { id: number }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const nav = useNav();
  const s = stationById(id);
  const list = visibleStations(p);
  const pos = list.findIndex((x) => x.id === id);
  const st = stateOf(p, id);
  const school = schoolById(p.school);
  const note = school.parentNotes[id];
  const terms = termsFor(id);
  const qs = QUESTIONS[id] ?? [];

  return (
    <div className="screen parent">
      <Header title={s.name} sub={(preview ? '爸妈版预览 · ' : '') + `第 ${pos + 1} 站，共 ${list.length} 站 · ${STATE_LABEL[st]}`} />
      <div className="scroll">
        <div className="card pad explain">
          <span className="soft-title">这是什么</span>
          <span>{s.name}，也就是{s.parent.alias}。{s.parent.what}</span>
          <span className="soft-title">时间上要注意</span>
          <span>{s.when}：{s.deadline}。</span>
          <span className="soft-title">这样正常吗</span>
          <span>{s.parent.normal}</span>
          <span className="soft-title">我能做什么</span>
          <span>{s.parent.help}</span>
        </div>

        {note && <div className="soft-card"><span>{note}</span></div>}

        <div className="card pad">
          <span className="card-title">这一站孩子一般要做的事</span>
          <ul className="plain-list">{s.todos.map((t) => <li key={t}>{t}</li>)}</ul>
          <span className="small muted">这是每个留学生都要走的步骤，不是孩子的个人进度。</span>
        </div>

        {terms.length > 0 && (
          <section>
            <div className="section-head"><h2>这一站会听到的词</h2></div>
            <div className="term-chips">{terms.map((t) => <button key={t.id} className="pressable" onClick={() => nav.push({ name: 'glossary', parent: true, focus: t.id })}>{t.term} · {t.cn}</button>)}</div>
          </section>
        )}

        {qs.length > 0 && (
          <section>
            <div className="section-head"><h2>这一站，家长常问的</h2></div>
            <QAList qs={qs} first={-1} />
          </section>
        )}
        <p className="footnote">这里的内容是整理好的说明，不是法律意见。</p>
      </div>
    </div>
  );
}
