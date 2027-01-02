// 8843 表：照着国税局那张表，一格一格排好。大半替你填好了，差哪几格一眼看得到。
import { useRef } from 'react';
import { Header } from '../components/Parts';
import { CELLS, type CellKey } from '../content/tax';
import { schoolById } from '../content/schools';
import { todayLocal } from '../lib/dates';
import { left, needs, taxYear, useTaxForm, valueOf, type TaxCtx } from '../lib/tax';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

/** 表上要用的几样：填过的东西、报哪一年、哪一年第一次来的 */
export function useTaxCtx(): TaxCtx & { save: ReturnType<typeof useTaxForm>['save'] } {
  const p = useProfile(), a = p.events?.tax?.a ?? {}, year = Number(a.year) || taxYear(todayLocal()), { f, save } = useTaxForm(year);
  return { f, save, year, y0: Number(a.y0) || year, school: schoolById(p.school) };
}

export function Form8843() {
  const nav = useNav(), c = useTaxCtx(), need = needs(c), todo = left(c), box = useRef<HTMLDivElement>(null);
  const go = (key: CellKey, run = false): void => nav.push({ name: 'f8843cell', key, run });
  return (
    <div className="screen">
      <Header title="填 8843" sub={todo.length ? `还差 ${todo.length} 格要你填` : '都填好了'} />
      <div className="scroll" ref={box}>
        <div className="tx-head"><h1>{todo.length === need.length ? '大半替你填好了，\n剩下几格你来' : todo.length ? `还差 ${todo.length} 格` : '都填好了'}</h1><span>每一格都能点开，看它在问什么。</span></div>
        <div className="tx-form">
          <div className="tx-form-h"><b>Form 8843</b><span>{c.year} 年<br />国税局的表</span></div>
          {CELLS.map((x) => {
            // 入境的日子、不计算的天数，是从 4a 算出来的：4a 没填之前先说清楚
            const open = todo.includes(x.key), v = valueOf(x.key, c), wait = !v && todo.includes('days') && (x.key === 'entry' || x.key === 'excl');
            return (
              <button key={x.key} className={'pressable' + (open ? ' is-todo' : x.hand || wait ? ' is-hand' : '')} onClick={() => go(x.key)}>
                <i>{x.no}</i><span><small lang="en">{x.en}</small><b>{open ? x.ask : wait ? '填了 4a 就有' : v || '空着'}</b></span>{open && <em>要你填</em>}
              </button>
            );
          })}
        </div>
        <p className="footnote">5 到 8 格是给老师的，14 到 18 格是给特殊情况的，都空着。按国税局的填表说明排的，不是税务意见。这里填的只存在这台手机上：登录了账号也不会上传，爸妈也看不到。</p>
      </div>
      <div className="footer">
        {todo.length ? <button className="primary pressable" onClick={() => go(todo[0], true)}>{todo.length === need.length ? '开始填' : '填下一格'}</button> : <button className="primary pressable" onClick={() => nav.push({ name: 'f8843send' })}>去打印、寄出</button>}
      </div>
    </div>
  );
}
