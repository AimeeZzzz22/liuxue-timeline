// “申请 OPT”那一站的说明页上，“把截止日加到手机日历”用的两个日子。计划里的日子在 plan.ts。
import { fmtCN, i765Deadline, optWindow } from './dates';
import type { CalEvent } from './ics';
import type { Profile } from './store';

/** 加到手机日历的事件：日历会在事件日期之前自己提醒 */
export function calendarEvents(p: Profile): CalEvent[] {
  if (p.current !== 5) return [];
  const latest = optWindow(p.programEnd).latest;
  const events: CalEvent[] = [{ uid: 'opt-latest', date: latest, title: 'OPT 最晚递交日', note: `I-765 最晚要在 ${fmtCN(latest)} 递交（项目结束后 60 天内）。以 USCIS 和学校的要求为准。`, remindDaysBefore: [30, 7] }];
  if (p.i20Issued) {
    const d = i765Deadline(p.i20Issued);
    events.push({ uid: 'i765-30d', date: d, title: 'I-765 的 30 天期限', note: `新 I-20 签发后 30 天内要递交 I-765，也就是 ${fmtCN(d)} 之前。`, remindDaysBefore: [10, 3] });
  }
  return events;
}
