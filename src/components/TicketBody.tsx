// 票面和票根上印的字。首页那张、刚出好的那张，都是这一份，样子不会不一样。
import { Arrow } from './Icons';
import { RollNumber } from './Motion';
import { stationById } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { appSteps } from '../lib/events';
import { countdownFor, hasFiled, stateOf, visibleStations } from '../lib/progress';
import { smallRoute } from '../lib/small';
import type { Profile } from '../lib/store';

export function TicketBody({ p, today, intro = false }: { p: Profile; today: string; intro?: boolean }) {
  const list = visibleStations(p), s = stationById(p.current), pos = list.findIndex((x) => x.id === s.id), cd = countdownFor(p, s.id, today);
  const sr = smallRoute(p, today), over = sr.at === sr.steps.length && !!sr.next.last;
  // 交了 I-765 以后，票上写的是等到哪了。5 是申请 OPT，7 是延期
  const filed = s.id === 5 ? hasFiled(p) : s.id === 7 && p.app?.kind === 'stem' && !!p.app.steps.filed, app = filed ? appSteps(p, s.id === 5 ? 'opt' : 'stem') : {};
  const passed = filed && sr.steps.some((x) => x.key === 'approved' && x.done !== undefined);
  return (
    <>
      <span className="ticket-top">
        <span className="ticket-row">
          <span className="ticket-kicker">当前办理 · 第 {pos + 1} 站，共 {list.length} 站</span>
          <span className="chip chip-primary">{over ? '走完了' : '办理中'}</span>
        </span>
        <span className="ticket-route">
          <span><small>从</small><b>{s.from}</b></span>
          <Arrow />
          <span className="right"><small>到</small><b>{s.to}</b></span>
        </span>
        <span className="ticket-goal">{s.goal}</span>
        <span className="ticket-dashes" aria-hidden="true">{list.map((x) => <i key={x.id} className={'is-' + stateOf(p, x.id)} />)}</span>
      </span>
      <span className="ticket-stub">
        {cd ? (
          <span className="count-row">
            <b className={'big' + (cd.overdue ? ' danger' : '')}><RollNumber value={Math.abs(cd.daysLeft)} intro={intro} stagger={90} /></b>
            <span><b>{cd.overdue ? '天前已截止' : '天后截止'}</b><small>最晚 {fmtShortCN(cd.date)}递交</small></span>
          </span>
        ) : over ? (
          <span className="wide"><small>一路走完了</small><b className="stub-text">{sr.steps[sr.steps.length - 1].did}</b></span>
        ) : filed ? (
          <span className="wide"><small>{passed ? '已批准' : '已递交'}</small><b className="stub-text">{passed ? `${app.approved ? `${fmtShortCN(app.approved)}批准` : '批准了'}，等 EAD 卡寄到` : app.filed ? `${fmtShortCN(app.filed)}递交，在等审批` : '在等审批'}</b></span>
        ) : (
          <span className="wide"><small>要注意的时间</small><b className="stub-text">{s.deadline}</b></span>
        )}
      </span>
    </>
  );
}
