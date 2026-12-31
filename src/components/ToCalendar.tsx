// “放进手机日历”。iPhone 要三步，先说清楚再打开系统菜单，不然弹出来一排图标，里面没有“日历”，不知道该点哪个。
import { todayLocal } from '../lib/dates';
import { buildICS, isApple, saveICS, type CalEvent } from '../lib/ics';
import { Phrases } from './Phrases';
import { useSheet } from './Sheet';

function AppleSteps({ name, onGo }: { name: string; onGo: () => void }) {
  const sheet = useSheet();
  const steps = ['在弹出的菜单里，选“存储到‘文件’”（Save to Files）。', `打开手机上的“文件”（Files），点一下刚存的“${name}”。`, '点“全部添加”（Add All）。'];
  return (
    <div className="ask-sheet">
      <b className="ask-q">iPhone 上要三步</b>
      <ol className="cal-steps">{steps.map((x) => <li key={x}><span><Phrases text={x} /></span></li>)}</ol>
      <button className="primary pressable" onClick={() => { onGo(); sheet.close(); }}>打开菜单</button>
    </div>
  );
}

export function useToCalendar() {
  const sheet = useSheet();
  return (events: CalEvent[], name: string, onSaved?: () => void) => {
    const go = () => void saveICS(buildICS(events, todayLocal()), name + '.ics').then((ok) => { if (ok) onSaved?.(); });
    if (isApple()) sheet.open(<AppleSteps name={name} onGo={go} />, undefined, { short: true }); else go();
  };
}
