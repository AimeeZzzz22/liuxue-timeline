// 放到主屏幕：刚出好票的那一屏、首页顶上那一条、从“我的”点开的面板，还有在新的地方把票搬过来。
import { useEffect, useRef, useState } from 'react';
import { signedIn } from '../lib/account';
import { copyTicket, pasteTicket } from '../lib/carry';
import { todayLocal } from '../lib/dates';
import { askInstall, canTeach, envNow, hush, installNow, issued, kept, useInstall, type Install } from '../lib/install';
import { rise, sweep } from '../lib/motion';
import { SFX, haptic } from '../lib/sound';
import { useProfile } from '../lib/store';
import { showToast } from '../lib/toast';
import { HowTo } from './HowTo';
import { Phrases } from './Phrases';
import { useSheet } from './Sheet';
import { TicketBody } from './TicketBody';

/** 换到浏览器之前，微信里要先把票带上 */
const away = (i: Install): boolean => i.where === 'wechat' || i.where === 'inapp';
const lead = (i: Install): string => (away(i) ? `${i.where === 'wechat' ? '微信里' : '这里'}放不了主屏幕，要换到浏览器。票能一起带过去。` : '放到主屏幕，下次点图标就能打开。票会跟过去。');

/** 把票复制走：点了没有，成没成 */
function useCopy(): { said: '' | 'ok' | 'bad'; go: () => void } {
  const [said, setSaid] = useState<'' | 'ok' | 'bad'>('');
  const go = async (): Promise<void> => { const ok = await copyTicket(signedIn()); setSaid(ok ? 'ok' : 'bad'); if (ok) { SFX.tick(); haptic(); } };
  return { said, go: () => void go() };
}

/** 点了“带上这张票”以后才出现的那两步：升上来，滚到看得见的地方 */
function NextSteps() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    rise([el], { start: 0, gap: 0 });
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  return <div className="card pad" ref={ref}><HowTo /></div>;
}

/** 按钮只有在真的能替他做点什么的时候才有：复制票，或者弹出安卓的安装框 */
function Act({ i, copy, onDone }: { i: Install; copy: ReturnType<typeof useCopy>; onDone: () => void }) {
  if (away(i)) return (
    <>
      <button className={(copy.said === 'ok' ? 'outline' : 'primary') + ' pressable'} onClick={copy.go}>{copy.said === 'ok' ? '票带上了' : '带上这张票'}</button>
      {copy.said === 'bad' && <span className="first-note" role="alert">这里不让复制。到浏览器里重新出一次票也行，很快。</span>}
    </>
  );
  if (i.canAsk) return <button className="primary pressable" onClick={async () => { if (await askInstall()) { haptic(); onDone(); } }}>放到主屏幕</button>;
  return null;
}

/** 票刚出好：先看一眼这张票，再教他收好。只在手机浏览器和微信里有，从图标打开的直接进首页 */
export function Keep() {
  const p = useProfile(), i = useInstall(), copy = useCopy(), today = todayLocal(), root = useRef<HTMLDivElement>(null), ticket = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    rise(root.current.querySelectorAll('.rise'), { start: 80, gap: 90 });
    const t = setTimeout(() => ticket.current && sweep(ticket.current), 640);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="screen first keep">
      <div className="scroll" ref={root}>
        <div className="first-lead rise"><h1>票出好了</h1><span><Phrases text={lead(i)} /></span></div>
        <div className="lift rise"><div className="ticket" ref={ticket}><TicketBody p={p} today={today} /></div></div>
        {away(i) ? copy.said === 'ok' && <NextSteps /> : !i.canAsk && <div className="card pad rise"><HowTo /></div>}
      </div>
      <div className="footer">
        <Act i={i} copy={copy} onDone={kept} />
        <button className={(away(i) || i.canAsk ? 'text-btn' : 'outline') + ' pressable'} onClick={kept}>先进去看看</button>
      </div>
    </div>
  );
}

function InstallSheet() {
  const i = useInstall(), sheet = useSheet(), copy = useCopy();
  return (
    <div className="jump keep-sheet">
      <div><h2>放到主屏幕</h2><p><Phrases text={lead(i)} /></p></div>
      {away(i) ? copy.said === 'ok' && <NextSteps /> : !i.canAsk && <div className="card pad"><HowTo /></div>}
      <Act i={i} copy={copy} onDone={sheet.close} />
      {/* 票一般会自己跟着图标过去。万一没有，还能复制过去 */}
      {i.where === 'ios' && (
        <span className="first-note">{copy.said === 'ok' ? '票带上了。打开图标，点“搬过来”。' : copy.said === 'bad' ? '没复制成。再点一次试试。' : '图标打开是空的？'}{copy.said !== 'ok' && <> <button className="first-link" onClick={copy.go}>带上这张票</button></>}</span>
      )}
    </div>
  );
}

export function useInstallSheet(): () => void {
  const sheet = useSheet();
  return () => sheet.open(<InstallSheet />, undefined, { short: true });
}

/** 首页顶上那一条。只在浏览器里有，点了 × 就不再出现，“我的”里还找得到 */
export function InstallBar() {
  const i = useInstall(), open = useInstallSheet();
  if (!canTeach(i) || i.hushed) return null;
  return (
    <div className="peek keep-bar rise">
      <button className="pressable" onClick={open}><span>现在是在{i.where === 'wechat' ? '微信' : '浏览器'}里</span><b>放到主屏幕 ›</b></button>
      <button className="x pressable" aria-label="不用了" onClick={hush}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </div>
  );
}

/** 换了地方：把刚才那张票搬过来 */
export function useMoveIn(): { move: () => Promise<void>; why: string } {
  const [why, setWhy] = useState('');
  const move = async (): Promise<void> => {
    const { r, signed } = await pasteTicket(), paste = /^zh/i.test(envNow().lang) ? '粘贴' : 'Paste';
    if (r === 'ok') {
      haptic();
      if (installNow().where === 'app') welcome(signed); else issued();
    } else setWhy(r === 'denied' ? `没拿到。再点一次，手机问要不要“${paste}”时，点一下它。` : installNow().where === 'app' ? '没找到那张票。回到浏览器里，在“我的”里点“放到主屏幕”，再点“带上这张票”。' : '没找到那张票。回到微信里点“带上这张票”，再来这里点一次。');
  };
  return { move, why };
}

/** 票到了新的地方，说一声 */
export function welcome(signed: boolean): void {
  showToast({ title: '票跟过来了', note: signed ? '账号要在这里再登录一次，“我的”里能登。' : undefined, place: 'top' });
}

/** 第一屏最上面：很可能是带着票过来的人才有 */
export function MoveIn() {
  const { move, why } = useMoveIn();
  return (
    <div className="soft-card move-in rise">
      <span><b>刚才在{installNow().where === 'app' ? '浏览器' : '微信'}里出过票？</b><small>点一下，把它搬到这里，不用重新选。</small></span>
      <button className="primary pressable" onClick={() => void move()}>搬过来</button>
      {why && <small role="alert"><Phrases text={why} /></small>}
    </div>
  );
}
