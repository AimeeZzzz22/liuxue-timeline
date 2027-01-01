// 只给测试用：把首页和几个工具要算的都算一遍，算不出来就会报错
import { dueRows, planRows } from './events';
import { headOf, mineOf } from './grad';
import { myTiles } from './mine';
import { countdownFor } from './progress';
import { smallAsk, smallRoute } from './small';
import type { Profile } from './store';
import { docAlerts } from './tools';

export function TicketLike(p: Profile, today: string): unknown {
  const rows = planRows(p, today);
  return [smallRoute(p, today), smallAsk(p, today), countdownFor(p, p.current, today), myTiles(p, today), docAlerts(p, today), rows, dueRows(rows, today), mineOf(p, today), p.grad?.length ? headOf(p, today) : null];
}
