// 生成日历文件（.ics）。没有服务器也能提醒：把日子加进手机自带的日历，由日历来提醒。
export interface CalEvent { uid: string; date: string; title: string; note: string; /** 提前几天提醒，都在早上 9 点；0 是当天 */ remindDaysBefore: number[] }

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const compact = (iso: string) => iso.replace(/-/g, '');
/** 全天事件从零点算起。写成“提前 1 天”会在半夜响，所以换算成那天早上 9 点 */
export const trigger = (days: number): string => (days <= 0 ? 'PT9H' : `-PT${days * 24 - 9}H`);

function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** seq：这一份的版本号，越新越大。同一件事改了日子再放一次，日历靠它认出是更新，不是另外一条 */
export function buildICS(events: CalEvent[], stamp: string, seq = Math.floor(Date.now() / 60000) - 29_400_000): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//liuxue-timeline//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}@liuxue-timeline`,
      `DTSTAMP:${compact(stamp)}T000000Z`,
      `SEQUENCE:${Math.max(0, seq)}`,
      // 全天事件：结束日写第二天
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(e.date))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.note)}`,
      'TRANSP:TRANSPARENT'
    );
    for (const n of e.remindDaysBefore) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${trigger(n)}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** iPhone 和 iPad（新的 iPad 会说自己是 Mac，靠触屏认出来） */
export const isApple = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * 把日历文件交给手机。自己取消了的返回 false。
 * iPhone 上从主屏幕打开的 app 不能直接下载文件，只能走系统的分享菜单，而那里面没有“日历”，要先存成文件再点开
 * （步骤写在 components/ToCalendar.tsx）。别的手机和电脑直接下载，点开就是日历。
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
