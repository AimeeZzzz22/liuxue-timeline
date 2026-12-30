// 站点详情里的"怎么办"：一步步的做法、材料、费用和等待、常见的坑。四块可以分别展开。
import { useState } from 'react';
import { FEE_NOTE, GUIDES, GUIDES_VERIFIED_ON, hasFees } from '../content/guides';
import type { School } from '../content/schools';
import { isGrad } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { toggleTodo, type Profile } from '../lib/store';
import { Fold } from './Accordion';
import { Source, TodoRow } from './Parts';

type Part = 'steps' | 'docs' | 'costs' | 'pitfalls';

export const docKey = (id: number, i: number) => `doc-${id}-${i}`;

export function GuideBlock({ id, p, school, startOpen }: { id: number; p: Profile; school: School; startOpen: boolean }) {
  const g = GUIDES[id];
  const [open, setOpen] = useState<Part | null>(startOpen ? 'steps' : null);
  if (!g) return null;
  const flip = (x: Part) => setOpen(open === x ? null : x);
  const ready = g.docs.filter((_, i) => p.checked[docKey(id, i)]).length;
  const head = (title: string, count: string) => <><span>{title}</span><span className="fold-count">{count}</span></>;

  return (
    <section>
      <div className="section-head"><h2>怎么办</h2></div>
      <Fold open={open === 'steps'} onToggle={() => flip('steps')} head={head('一步步来', `${g.steps.length} 步`)}>
        <ol className="how stretch">
          {g.steps.map((s) => {
            const extra = (isGrad(p) && s.schoolGrad?.[school.id]) || s.school?.[school.id];
            return (
              <li key={s.t}>
                <b>{s.t}</b>
                {s.d && <span>{s.d}</span>}
                {extra && <span className="at-school">{school.short}：{extra}</span>}
              </li>
            );
          })}
        </ol>
      </Fold>

      {g.docs.length > 0 && (
        <Fold open={open === 'docs'} onToggle={() => flip('docs')} head={head('要准备的材料', `备好 ${ready} / ${g.docs.length}`)}>
          <div className="check-list stretch">
            {g.docs.map((t, i) => {
              const key = docKey(id, i), on = !!p.checked[key];
              return <TodoRow key={key} text={t} on={on} locked={false} chip={null} onToggle={() => { toggleTodo(key); if (on) SFX.untick(); else SFX.tick(); haptic(); }} />;
            })}
          </div>
        </Fold>
      )}

      {g.costs.length > 0 && (
        <Fold open={open === 'costs'} onToggle={() => flip('costs')} head={head('费用和等待', `${g.costs.length} 项`)}>
          <div className="kv-list stretch">{g.costs.map((c) => <div className="kv" key={c.k}><span>{c.k}</span><b>{c.v}</b></div>)}</div>
          {hasFees(g) && <span className="source-plain">{FEE_NOTE}，递交前再看一眼。</span>}
        </Fold>
      )}

      <Fold open={open === 'pitfalls'} onToggle={() => flip('pitfalls')} head={head('常见的坑', `${g.pitfalls.length} 条`)}>
        <ul className="dots-list stretch">{g.pitfalls.map((t) => <li key={t}>{t}</li>)}</ul>
      </Fold>

      <div className="sources">{g.sources.map((s) => <Source key={s.url} name={s.name} url={s.url} on={GUIDES_VERIFIED_ON} />)}</div>
    </section>
  );
}
