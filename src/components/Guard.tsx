// 画面画不出来的时候。以前是整屏空白，现在：
//   先看是不是手机里存的资料坏了一项：是的话拿掉那一项，自己重新打开，人什么都不用做；
//   不是的话，给一页说明：重新打开、告诉我们；连着两次都打不开，才给“只留路线”。
import { Component, useState, type ReactNode } from 'react';
import { isParentLink } from '../lib/parent';
import { sendReport } from '../lib/report';
import { screenLine } from '../lib/screen';
import { mend } from '../lib/store';

const COUNT = 'liuxue-timeline/oops';
const times = (): number => { try { return Number(sessionStorage.getItem(COUNT) ?? 0); } catch { return 0; } };
const count = (n: number): void => { try { if (n) sessionStorage.setItem(COUNT, String(n)); else sessionStorage.removeItem(COUNT); } catch { /* 数不了就每次都当第一次 */ } };

/** 发给我们的那几行：错在哪、哪个版本、什么样的屏幕。不带任何填过的内容 */
export function crashNote(e: Error): string {
  const at = (e.stack ?? '').split('\n').filter((l) => /:\d+:\d+/.test(l)).slice(0, 4).map((l) => l.trim().replace(/https?:\/\/[^\s)]*\//g, '')).join(' | ');
  return `${e.name}: ${e.message}`.slice(0, 200) + `\n${at}`.slice(0, 260) + `\n${__BUILD__} · ${screenLine()}`;
}

export class Guard extends Component<{ children: ReactNode }, { err?: Error; show: boolean }> {
  override state: { err?: Error; show: boolean } = { show: false };
  private ok?: ReturnType<typeof setTimeout>;
  /** 一次打开只算一次：好几处同时出错，这里会被叫好几遍 */
  private seen = false;
  static getDerivedStateFromError(err: Error) { return { err }; }
  override componentDidMount() { this.ok = setTimeout(() => { if (!this.state.err) count(0); }, 6000); }
  override componentWillUnmount() { clearTimeout(this.ok); }
  override componentDidCatch() {
    clearTimeout(this.ok);
    if (this.seen) return;
    this.seen = true;
    if (!isParentLink() && mend()) { location.reload(); return; }
    count(times() + 1);
    this.setState({ show: true });
  }
  override render() {
    const { err, show } = this.state;
    return err ? (show ? <Oops err={err} /> : null) : this.props.children;
  }
}

function Oops({ err }: { err: Error }) {
  const parent = isParentLink(), again = times() > 1;
  const [sent, setSent] = useState<'' | 'busy' | 'ok' | 'bad'>(''), [sure, setSure] = useState(false);
  const tell = async () => { setSent('busy'); setSent((await sendReport(parent ? '出错了（爸妈那边）' : '出错了', crashNote(err), '')) === 'ok' ? 'ok' : 'bad'); };
  const onlyRoute = () => { if (!sure) { setSure(true); return; } mend('route'); count(0); location.reload(); };
  return (
    <div className="app"><div className="stack"><div className="bad-link oops" role="alert">
      <h1>{parent ? '这一页没打开' : '这一页出错了'}</h1>
      <span>{parent ? '再打开一次试试。一直不行的话，跟孩子说一声。' : '是我们的问题。你填过的都还在这台手机里。'}</span>
      <button className="primary pressable" onClick={() => location.reload()}>重新打开</button>
      <button className="outline pressable" disabled={sent === 'busy' || sent === 'ok'} onClick={() => void tell()}>{sent === 'ok' ? '发过来了，谢谢' : sent === 'busy' ? '正在发…' : '告诉我们'}</button>
      <small>{sent === 'bad' ? '没发出去，等有网了再点一次。' : '只会发出错在哪里、手机屏幕多大，不带你填的内容。'}</small>
      {again && !parent && (
        <div className="oops-last">
          <span>{sure ? '会拿掉工具里填的日期和计划。学校、路线、章、发给爸妈的链接都留着。' : '还是打不开？'}</span>
          <button className={(sure ? 'outline danger-btn' : 'text-btn left') + ' pressable'} onClick={onlyRoute}>{sure ? '拿掉，再打开' : '只留路线，再试一次'}</button>
        </div>
      )}
    </div></div></div>
  );
}
