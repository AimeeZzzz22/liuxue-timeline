// 父母版：某一站的说明。内容全部来自知识库，不含孩子的任何个人进度（进度只在主屏的票上，由孩子决定是否分享）。
import { Header } from '../components/Parts';
import { QAList } from '../components/QAList';
import { termsFor } from '../content/glossary';
import { QUESTIONS } from '../content/questions';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { countdownFor, doneCount, stateOf, parentStations } from '../lib/progress';
import { smallCount } from '../lib/small';
import { isShared, useIsPreview, useViewProfile } from '../lib/store';
import { useNav } from '../nav';

const STATE_LABEL = { done: '孩子已经走完', now: '孩子现在在这一步', next: '还没到', skip: '不在孩子的路线上' } as const;

export function ParentStation({ id }: { id: number }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const nav = useNav();
  const s = stationById(id);
  const list = parentStations(p);
  const pos = list.findIndex((x) => x.id === id);
  const st = stateOf(p, id);
  const school = schoolById(p.school);
  const note = school.parentNotes[id];
  const terms = termsFor(id);
  const qs = QUESTIONS[id] ?? [];
  // 孩子分享了"截止日期和进度"时，在孩子现在这一步的说明里显示；没分享就没有这一块
  const mine = st === 'now' && isShared(p, 'deadlines');
  const cd = mine ? countdownFor(p, id, todayLocal()) : null;
  // 走完了几小步。以前发出去的链接里没有这两个数，还按三条待办说
  const prog = mine ? p.prog ?? (preview ? smallCount(p, todayLocal()) : undefined) : undefined;

  return (
    <div className="screen parent">
      <Header title={s.name} sub={(preview ? '爸妈版预览 · ' : '') + `第 ${pos + 1} 步，共 ${list.length} 步 · ${STATE_LABEL[st]}`} />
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

        {mine && (
          <div className="card pad explain">
            <span className="soft-title">孩子这一步的时间和进度</span>
            {cd && <span>{cd.overdue ? `最晚递交日是 ${fmtShortCN(cd.date)}，已经过了 ${Math.abs(cd.daysLeft)} 天。` : `最晚 ${fmtShortCN(cd.date)}递交，还有 ${cd.daysLeft} 天。`}</span>}
            <span>{prog ? (prog[0] >= prog[1] ? `这一步分 ${prog[1]} 小步，孩子都走完了。` : `这一步分 ${prog[1]} 小步，孩子已经走完 ${prog[0]} 步。`) : `这一步要做的 ${s.todos.length} 件事，孩子已经做完 ${doneCount(p, s)} 件。`}</span>
          </div>
        )}

        {note && <div className="soft-card"><span>{note}</span></div>}

        <div className="card pad">
          <span className="card-title">这一步孩子一般要做的事</span>
          <ul className="plain-list">{s.todos.map((t) => <li key={t}>{t}</li>)}</ul>
          <span className="small muted">这是每个留学生都要走的步骤，不是孩子的个人进度。</span>
        </div>

        {terms.length > 0 && (
          <section>
            <div className="section-head"><h2>这一步会听到的词</h2></div>
            <div className="term-chips">{terms.map((t) => <button key={t.id} className="pressable" onClick={() => nav.push({ name: 'glossary', parent: true, focus: t.id })}>{t.term} · {t.cn}</button>)}</div>
          </section>
        )}

        {qs.length > 0 && (
          <section>
            <div className="section-head"><h2>这一步，家长常问的</h2></div>
            <QAList qs={qs} />
          </section>
        )}
        <p className="footnote">这里的内容是整理好的说明，不是法律意见。</p>
      </div>
    </div>
  );
}
