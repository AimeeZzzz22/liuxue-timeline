// 选学校：点一下就加进来，截止日和要求都是填好的。第一次打开“读研读博的申请”先到这里；以后从那一页点“再加几个”进来。
import { useEffect, useRef, useState } from 'react';
import { Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { PROGRAMS, PROGRAMS_ON, SURE_ID, TERM, type Program } from '../content/programs';
import { daysBetween, fmtShortCN, toUTC, todayLocal } from '../lib/dates';
import { canSure, firstDay, insightOf, todoOf, tagsOf } from '../lib/grad';
import { newBlank, toggleProgram } from '../lib/plan';
import { useProfile } from '../lib/store';
import { useBelow, useNav } from '../nav';

const MAIN = ['cs', 'ds', 'eng'];
const CUTS: [string, string, (x: Program) => boolean][] = [
  ['all', '全部', () => true], ['cs', '计算机', (x) => x.fields.includes('cs')], ['ds', '数据和 AI', (x) => x.fields.includes('ds')],
  ['eng', '工程', (x) => x.fields.includes('eng')], ['etc', '其他', (x) => x.fields.some((f) => !MAIN.includes(f))]
];

/** 从别的页面打开的：选完回到计划那一页 */
export function GradPick({ focus }: { focus?: string }) {
  const nav = useNav(), below = useBelow();
  return <PickPage focus={focus} onDone={() => (below === 'grad' ? nav.back() : nav.push({ name: 'grad' }))} />;
}

export function PickPage({ onDone, focus }: { onDone: () => void; focus?: string }) {
  const p = useProfile(), today = todayLocal(), [cut, setCut] = useState('all'), root = useRef<HTMLDivElement>(null);
  const live = PROGRAMS.filter((x) => toUTC(x.due) >= toUTC(today)).sort((a, b) => toUTC(a.due) - toUTC(b.due));
  const show = live.filter(CUTS.find(([k]) => k === cut)![2]), sure = canSure(p);
  // 自己学校的放最前面：按日子排的话会落在最底下，看不到
  const own = p.school === 'uiuc' ? show.filter((x) => x.id.startsWith('uiuc-')) : [], rest = show.filter((x) => !own.includes(x));
  const n = (p.grad ?? []).length, todo = todoOf(p, today);

  useEffect(() => {
    if (!focus) return;
    const sc = root.current, el = sc?.querySelector(`[data-pg="${focus}"]`);
    if (sc && el) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 120;
  }, [focus]);

  return (
    <div className="screen">
      <Header title="想申请哪些？" sub={`${TERM}入学`} />
      <div className="scroll" ref={root}>
        <p className="pk-lead"><Phrases text="点一下就加进来，截止日和要求都填好了。" /></p>
        <div className="opts wrap pk-cuts" role="radiogroup" aria-label="方向">{CUTS.map(([k, label]) => <button key={k} role="radio" aria-checked={cut === k} className={'pressable' + (cut === k ? ' is-on' : '')} onClick={() => setCut(k)}>{label}</button>)}</div>
        {own.length > 0 && <><span className="label">你的学校</span><List xs={own} today={today} sure={sure} /></>}
        {own.length > 0 && rest.length > 0 && <span className="label">别的学校，先截止的在前面</span>}
        {rest.length > 0 && <List xs={rest} today={today} />}
        {show.length === 0 && <div className="card pad"><span>这个方向，现在没有还能申请的。</span></div>}
        <button className="outline pressable" onClick={() => { newBlank(); onDone(); }}>没有想要的？自己加一个</button>
        <p className="footnote"><Phrases text={`日子和要求都在各校官网上看过，核对于 ${fmtShortCN(PROGRAMS_ON)}。按人在美国的国际生算。现在只有硕士，学校还不多，会分批加。${PROGRAMS.length > live.length ? `已经截止的 ${PROGRAMS.length - live.length} 个没有列出来。` : ''}`} /></p>
      </div>
      {n > 0 && (
        <div className="ev-bar">
          <button className="pressable" onClick={onDone}>
            <span><small>选了 {n} 个{todo.length ? ` · 最早 ${fmtShortCN(firstDay(todo[0])!)}` : ''}</small><b><Phrases text={insightOf(p, today)} /></b></span>
            <Chevron />
          </button>
        </div>
      )}
    </div>
  );
}

function List({ xs, today, sure }: { xs: Program[]; today: string; sure?: boolean }) {
  const p = useProfile();
  return (
    <div className="card ev-list pk">
      {xs.map((x) => {
        const on = (p.grad ?? []).some((y) => y.pid === x.id), [, m, d] = x.due.split('-').map(Number), left = daysBetween(today, x.due);
        const early = x.early && toUTC(x.early.date) >= toUTC(today) ? x.early : undefined;
        return (
          <button key={x.id} data-pg={x.id} className={'pressable' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => toggleProgram(x.id, 'top')}>
            <span className="d"><small>{m} 月</small><b>{d}</b></span>
            <span className="t">
              <b>{x.school} <i>{x.name}</i></b>
              <small>{tagsOf(x)}</small>
              {sure && x.id === SURE_ID && <em className="is-good">有机会保证录取</em>}
              {early ? <em>最好 {fmtShortCN(early.date)}前交</em> : left <= 7 && <em>{left === 0 ? '今天截止' : `还有 ${left} 天`}</em>}
            </span>
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true"><circle cx="17" cy="17" r="15.500" strokeWidth="2.400" /><path className="plus" d="M17 10.500v13M10.500 17h13" strokeWidth="2.800" strokeLinecap="round" /><path className="tick" d="M10.500 17.500l4.600 4.600 8.800-9.600" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        );
      })}
    </div>
  );
}
