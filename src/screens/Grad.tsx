// 工具：读研读博的申请。面向已经在美国读书、想接着读的人：记每个项目的截止日期和状态。
import { useWhere } from '../lib/account';
import { useState } from 'react';
import { DateRow } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { STATUS_VERIFIED_ON } from '../content/status';
import { daysBetween, fmtShortCN, todayLocal, toUTC } from '../lib/dates';
import { update, useProfile } from '../lib/store';

const STATUS: [string, string][] = [['todo', '准备中'], ['sent', '已递交'], ['interview', '面试'], ['admit', '录取'], ['wait', '候补'], ['reject', '没录']];
const LABEL = Object.fromEntries(STATUS);
const CHIP: Record<string, string> = { todo: 'st-empty', sent: 'chip-soft', interview: 'st-soon', admit: 'st-ok', wait: 'st-soon', reject: 'st-empty' };

export function Grad() {
  const where = useWhere();
  const p = useProfile();
  const today = todayLocal();
  const list = p.grad ?? [];
  const [open, setOpen] = useState<number | null>(null);
  const save = (next: typeof list) => update({ grad: next });
  const patch = (id: number, v: Partial<(typeof list)[number]>) => save(list.map((x) => (x.id === id ? { ...x, ...v } : x)));
  const add = () => { const id = Date.now(); save([...list, { id, school: '', program: '', status: 'todo' }]); setOpen(id); };
  // 还没递交的按截止日期排在前面，其余按填的顺序
  const sorted = [...list].sort((a, b) => Number(a.status !== 'todo') - Number(b.status !== 'todo') || (a.due && b.due ? toUTC(a.due) - toUTC(b.due) : a.due ? -1 : b.due ? 1 : a.id - b.id));
  const count = (s: string) => list.filter((x) => x.status === s).length;

  return (
    <div className="screen">
      <Header title="读研读博的申请" sub="每个项目的截止日期和结果" />
      <div className="scroll">
        {list.length > 0 && <div className="tally"><span className="chip st-empty">准备中 {count('todo')}</span><span className="chip chip-soft">已递交 {count('sent') + count('interview') + count('wait')}</span><span className="chip st-ok">录取 {count('admit')}</span></div>}

        {sorted.map((x) => {
          const left = x.due ? daysBetween(today, x.due) : null;
          const isOpen = open === x.id;
          return (
            <div key={x.id} className="card pad grad">
              <button className="grad-head pressable" onClick={() => setOpen(isOpen ? null : x.id)} aria-expanded={isOpen}>
                <span><b>{x.school || '还没写学校'}</b><small>{x.program || '还没写项目'}{x.due ? ` · ${fmtShortCN(x.due)}截止` : ''}{x.status === 'todo' && left !== null ? (left < 0 ? ' · 已过' : ` · 还有 ${left} 天`) : ''}</small></span>
                <span className={'chip ' + CHIP[x.status]}>{LABEL[x.status]}</span>
              </button>
              {isOpen && (
                <>
                  <input type="text" value={x.school} maxLength={40} placeholder="学校，比如 UIUC" aria-label="学校" onChange={(e) => patch(x.id, { school: e.target.value })} />
                  <input type="text" value={x.program} maxLength={40} placeholder="项目，比如 MCS" aria-label="项目" onChange={(e) => patch(x.id, { program: e.target.value })} />
                  <DateRow label="申请截止日期" value={x.due} onChange={(v) => patch(x.id, { due: v })} />
                  <div className="opts wrap" role="radiogroup" aria-label="状态">{STATUS.map(([k, v]) => <button key={k} role="radio" aria-checked={x.status === k} className={'pressable' + (x.status === k ? ' is-on' : '')} onClick={() => patch(x.id, { status: k })}>{v}</button>)}</div>
                  <button className="text-btn left pressable danger-text" onClick={() => { save(list.filter((y) => y.id !== x.id)); setOpen(null); }}>删掉这一个</button>
                </>
              )}
            </div>
          );
        })}

        {list.length === 0 && <div className="card pad"><span className="card-title">还没有记任何项目</span><span>想在美国接着读研或读博的话，把要申请的项目一个个加进来，截止日期最近的会排在最前面。</span></div>}
        <button className="outline pressable" onClick={add}>加一个项目</button>

        <div className="soft-card">
          <span className="soft-title">接着读书，对身份意味着什么</span>
          <span>换到更高的学位层级要办新的 I-20，新项目要在 5 个月内开学。开始新项目时，没用完的 OPT 会自动终止；读完之后，可以再有 12 个月 OPT。换学校的话，由现在的学校把 SEVIS 记录转过去。</span>
          <Source name="USCIS 政策手册 · Practical Training" url="https://uscis.gov/node/92821" on={STATUS_VERIFIED_ON} />
        </div>
        <p className="footnote">这里的内容{where}。各学校的申请要求以学校官网为准。</p>
      </div>
    </div>
  );
}
