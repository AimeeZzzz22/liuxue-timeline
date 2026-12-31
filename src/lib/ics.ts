// 生成日历文件（.ics）：把日子加进手机自带的日历，由日历来提醒。
export interface CalEvent { uid: string; date: string; title: string; note: string; /** 提前几天提醒，都在早上 9 点；0 是当天 */ remindDaysBefore: number[] }

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const compact = (iso: string) => iso.replace(/-/g, '');
/** 全天事件从零点算起。写成“提前 1 天”会在半夜响，所以换算成那天早上 9 点 */
export const trigger = (days: number): string => (days <= 0 ? 'PT9H' : `-PT${days * 24 - 9}H`);

function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/**
 * 编号（UID）里带上日期。苹果的日历不认“同一个编号、改了内容”：再放一次，点“全部添加”什么都不会发生。
 * 带上日期以后，日子变了就是新的一条，放得进去；没变的还是同一条，不会重复。旧的那条要自己删。
 */
export function buildICS(events: CalEvent[], stamp: string): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//liuxue-timeline//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}-${compact(e.date)}@liuxue-timeline`,
      `DTSTAMP:${compact(stamp)}T000000Z`,
      // 全天事件：结束日写第二天
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(e.date))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.note)}`,
      'TRANSP:TRANSPARENT'
    );
    for (const n of e.remindDaysBefore) {
      // 这一行规定要有，手机上显示的是上面的标题。写短一点：学校选得多的时候，整个文件不会超过服务器收的大小
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:留学路线', `TRIGGER:${trigger(n)}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** iPhone 和 iPad（新的 iPad 会说自己是 Mac，靠触屏认出来） */
export const isApple = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * 不经过服务器，把日历文件交给手机。自己取消了的返回 false。
 * 安卓和电脑直接下载，点开就是日历。iPhone 上只能走系统的分享菜单，而那里面没有“日历”，要先存成文件再点开，
 * 所以 iPhone 平时走 sync.ts 里的 calendarLink，连不上服务器时才用这里（见 components/ToCalendar.tsx）。
 */
export async function saveICS(ics: string, filename: string): Promise<boolean> {
  const file = new File([ics], filename, { type: 'text/calendar' });
  if (isApple() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
