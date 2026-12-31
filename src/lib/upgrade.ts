// 旧工具里填过的东西，接到“最近有什么事”里，不用重填。手机上的和账号里取回来的，都从这里过一遍。
import type { SavedEvent } from './events';
import { toUTC } from './dates';
import { firstOn } from './grad';
import type { Profile } from './store';

export function upgrade(p: Profile): Profile {
  if (p.demo) return p;
  const q = p.events !== undefined ? p : tools(p);
  // 以前手动记过的学校：截止日接进计划，到日子也来问
  return q.grad?.length && !q.events?.apply ? { ...q, events: { ...q.events, apply: { a: {}, on: firstOn(q.grad) } } } : q;
}

function tools(p: Profile): Profile {
  const steps = (p.app?.steps ?? {}) as Record<string, string | undefined>, dates = Object.values(steps).filter((x): x is string => !!x).sort();
  const events: Profile['events'] = {};
  // on 只用旧数据里有的日子来定，这样两台手机各自升级，得到的是同一份，不会被当成“两边不一样”
  const on = dates[0] ?? '2026-12-30';
  if (p.app?.kind === 'stem') {
    if (dates.length && !steps.card) events.stem = { a: { ev: 'ok' }, on };
  } else if (p.current <= 5 && !steps.card && (p.plan?.start || dates.length)) {
    const want = !p.plan?.start ? 'none' : toUTC(p.plan.start) <= toUTC(p.programEnd) ? 'now' : p.plan.start;
    const a: SavedEvent['a'] = { want };
    if (p.plan?.start) a.premium = p.plan.premium ? 'yes' : 'no';
    events.grad = { a, on };
  }
  // 没有旧东西要接的，原样不动
  return Object.keys(events).length ? { ...p, events } : p;
}
