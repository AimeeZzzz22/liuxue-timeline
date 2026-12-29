// 提醒：从用户的日期算出接下来该提醒什么。目前只有申请 OPT 这一站有能算出具体日期的截止日。
import { addDays, daysBetween, fmtCN, i765Deadline, optWindow } from './dates';
import type { CalEvent } from './ics';
import type { Profile } from './store';

export interface Reminder { date: string; title: string; sub: string; past: boolean }

export function upcomingReminders(p: Profile, today: string): Reminder[] {
  if (p.current !== 5) return [];
  const out: Reminder[] = [];
  const latest = optWindow(p.programEnd).latest;
  const add = (date: string, title: string, sub: string) => out.push({ date, title, sub, past: daysBetween(today, date) < 0 });
  if (p.i20Issued && !p.checked['5-1']) {
    const d = i765Deadline(p.i20Issued);
    add(addDays(d, -10), '递交 I-765 的期限快到了', `新 I-20 签发后第 20 天，还剩 10 天`);
    add(addDays(d, -3), '递交 I-765 只剩 3 天', `最后期限是 ${fmtCN(d)}`);
  }
  add(addDays(latest, -30), '距 OPT 最晚递交还有 30 天', `最晚递交日是 ${fmtCN(latest)}`);
  add(addDays(latest, -7), '距 OPT 最晚递交还有 7 天', '已经递交的话可以忽略');
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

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
