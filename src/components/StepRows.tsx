// 一条条的步骤：左边是日子，中间是做什么，右边能打勾。
import { useLayoutEffect, useRef } from 'react';
import { daysBetween, fmtShortCN, toUTC, todayLocal } from '../lib/dates';
import { perkOf } from '../lib/doit';
import type { Answers, EventId, Row, Step } from '../lib/events';
import type { Place } from '../lib/move';
import { REDUCED, mix, spring } from '../lib/motion';
import { markRow, unmarkRow } from '../lib/plan';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';
import { AskSheet, asksMore, needsMore } from './AskCard';
import { Chevron } from './Icons';
import { usePress } from './Motion';
import { Phrases } from './Phrases';
import { useSheet } from './Sheet';

/** 日子那一栏怎么写。离今天十个月以上的写上年份，分两行 */
export function dayText(x: Step, today: string): string {
  if (!x.date) return x.tag ?? '';
  const far = Math.abs(daysBetween(today, x.date)) >= 300, text = (far ? `${x.date.slice(0, 4)} 年\n` : '') + fmtShortCN(x.date);
  if (x.done !== undefined || toUTC(x.date) > toUTC(today)) return text;
  if (x.date === today) return '今天';
  // 过了的：最后期限写明已过；自己定的日子顺到今天；只是告诉你的原样写
  return x.hot ? `${text}\n已过` : x.ask ? '今天' : text;
}

/** go：这一步有现成的邮件、表或清单，整行能点开；perk 写里面备好了什么 */
function StepText({ x, today, tag, hold, perk, go }: { x: Step; today: string; tag?: string; hold?: boolean; perk?: string; go?: () => void }) {
  const late = !!x.date && toUTC(x.date) <= toUTC(today), Box = perk && go ? 'button' : 'div';
  return (
    <Box className={'ev-row' + (perk && go ? ' pressable' : '')} onClick={perk ? go : undefined}>
      <span className={'d' + ((x.hot || (late && x.ask)) && x.done === undefined ? ' is-hot' : '')}>{dayText(x, today)}</span>
      <span className="t"><b><span className="s"><Phrases text={x.title} /></span></b>{x.note && <small><Phrases text={x.note} /></small>}{(tag || perk) && <span className="ev-tags">{tag && <em>{tag}{hold ? '，先放着' : ''}</em>}{perk && <em className="is-perk">{perk}<Chevron /></em>}</span>}</span>
    </Box>
  );
}

/** 还没放进计划的：只看 */
export function StepList({ steps, id, a }: { steps: Step[]; /** 哪件事，和刚才答的几句：能先点开看现成的邮件 */ id: EventId; a: Answers }) {
  const today = todayLocal(), p = useProfile(), nav = useNav();
  return <div className="card ev-steps">{steps.map((x) => <div key={x.key} className="ev-step"><StepText x={x} today={today} perk={perkOf(id, x.key, p, a, today)} go={() => nav.push({ name: 'do', id, key: x.key, a })} /></div>)}</div>;
}

function Tick({ on, label, onTap }: { on: boolean; label: string; onTap: () => void }) {
  const ring = useRef<SVGSVGElement>(null), { release, ...press } = usePress(ring);
  return (
    <button className={'ev-tick' + (on ? ' is-on' : '')} role="checkbox" aria-checked={on} aria-label={label} {...press} onClick={() => { release(); onTap(); }}>
      <svg ref={ring} width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="12.5" strokeWidth="2.4" /><path pathLength="1" d="M8.500 14.500l3.800 3.800 7.400-8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

/** 放进计划的：能打勾。ev 是这一页说的是哪件事：没有日子的几行自己不知道 */
export function RowList({ rows, tags, place, ev }: { rows: (Row | (Step & { id?: undefined }))[]; tags?: boolean; place: Place; ev?: EventId }) {
  const today = todayLocal(), sheet = useSheet(), nav = useNav(), p = useProfile();
  const tick = (r: Row) => {
    if (r.done !== undefined) unmarkRow(r, place);
    else if (r.kind === 'fill') nav.push({ name: 'event', id: r.id, fill: true });
    else if (asksMore(r)) nav.push({ name: 'event', id: 'study' });
    else if (needsMore(r)) sheet.open(<AskSheet row={r} place={place} />, undefined, { short: true });
    else markRow(r, today, undefined, place);
  };
  // 打了勾，后面的日子会跟着变：留下的几行滑到新位置，新的一行淡进来
  const box = useRef<HTMLDivElement>(null), tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const els = [...(box.current?.children ?? [])] as HTMLElement[], was = tops.current;
    tops.current = new Map(els.map((e) => [e.dataset.k ?? '', e.offsetTop]));
    if (!was.size || REDUCED) return;
    els.forEach((e) => {
      const old = was.get(e.dataset.k ?? '');
      if (old === undefined) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
      else if (old !== e.offsetTop) { const dy = old - e.offsetTop; spring(e, (q) => ({ transform: `translateY(${mix(dy, 0, q)}px)` }), { stiffness: 260, damping: 27 }); }
    });
  });
  return (
    <div className="card ev-steps" ref={box}>
      {rows.map((x) => {
        const r = x.id ? (x as Row) : null, on = x.done !== undefined, of = r?.id ?? ev;
        return (
          <div key={(x.id ?? '') + x.key} data-k={(x.id ?? '') + x.key} className={'ev-step' + (on ? ' is-done' : '') + (r?.hold ? ' is-hold' : '')}>
            <StepText x={x} today={today} tag={tags ? r?.tagName : undefined} hold={r?.hold} perk={of && !on ? perkOf(of, x.key, p, undefined, today) : undefined} go={of && (() => nav.push({ name: 'do', id: of, key: x.key }))} />
            {r && x.ask && <Tick on={on} label={x.title} onTap={() => tick(r)} />}
          </div>
        );
      })}
    </div>
  );
}
