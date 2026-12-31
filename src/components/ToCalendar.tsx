// “放进手机日历”。
// iPhone 只有从一个真的网址打开日历文件，才会弹出“全部添加”；网页自己生成的文件不行，系统的分享菜单里也没有“日历”。
// 所以 iPhone 上先把这几个日子传到服务器，换回一个网址再打开，最多 10 分钟就删。连不上时，退回到不经过服务器的三步。
// 安卓和电脑一直是直接下载，不经过服务器。
import { useState } from 'react';
import { todayLocal } from '../lib/dates';
import { buildICS, isApple, saveICS, type CalEvent } from '../lib/ics';
import { calendarLink } from '../lib/sync';
import { showToast } from '../lib/toast';
import { Phrases } from './Phrases';
import { useSheet } from './Sheet';

/** 只有一个日子时，iPhone 上写的是“添加”，不是“全部添加” */
const addWord = (n: number) => (n === 1 ? '点“添加”（Add）' : '点“全部添加”（Add All）');

function AppleSteps({ name, n, offline, onGo }: { name: string; n: number; offline: boolean; onGo: () => void }) {
  const sheet = useSheet();
  const steps = ['在弹出的菜单里，选“存储到‘文件’”（Save to Files）。', `打开手机上的“文件”（Files），点一下刚存的“${name}”。`, `${addWord(n)}。`];
  return (
    <div className="ask-sheet">
      <span className="kicker">{offline ? '现在连不上服务器，用这个办法也行' : '不经过服务器的办法'}</span>
      <b className="ask-q">分三步放进日历</b>
      <ol className="cal-steps">{steps.map((x) => <li key={x}><span><Phrases text={x} /></span></li>)}</ol>
      <button className="primary pressable" onClick={() => { onGo(); sheet.close(); }}>打开菜单</button>
    </div>
  );
}

/** 放在按钮下面：iPhone 上会发生什么、日子会经过哪里。别的手机不经过服务器，不用写 */
export function CalendarNote({ n, more }: { n: number; more?: string }) {
  const text = (isApple() ? `会打开一页，${addWord(n)}，加完点左上角关掉。日子要经过我们的服务器，最多 10 分钟就删掉。` : '') + (more ?? '');
  return text ? <p className="footnote"><Phrases text={text} /></p> : null;
}

export function useToCalendar() {
  const sheet = useSheet(), [busy, setBusy] = useState(false);
  const put = async (events: CalEvent[], name: string, onSaved?: () => void): Promise<void> => {
    if (busy) return;
    const ics = buildICS(events, todayLocal()), save = () => void saveICS(ics, name + '.ics').then((ok) => { if (ok) onSaved?.(); });
    if (!isApple()) { save(); return; }
    const steps = (offline: boolean) => sheet.open(<AppleSteps name={name} n={events.length} offline={offline} onGo={save} />, undefined, { short: true });
    setBusy(true);
    const url = await calendarLink(ics);
    setBusy(false);
    if (!url) { steps(true); return; }
    onSaved?.();
    showToast({ title: '正在打开日历', note: '没有弹出日历的话，换一种办法。', action: { label: '换一种办法', run: () => steps(false) } });
    location.href = url;
  };
  return { put, busy };
}
