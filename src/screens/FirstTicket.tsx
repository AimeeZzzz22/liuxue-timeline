// 第一次打开看到的：先选出自己的路线（一个一个路口选），再在空票上填学校和毕业日期，点"出票"。
import { accountEnabled, useAccount } from '../lib/account';
import { useNav } from '../nav';
import { useEffect, useRef, useState } from 'react';
import { DateInput } from '../components/Calendar';
import { Arrow } from '../components/Icons';
import { MoveIn, useMoveIn } from '../components/Install';
import { PathPicker } from '../components/PathPicker';
import { SCHOOLS } from '../content/schools';
import { STATIONS } from '../content/stations';
import { MOVED, cameByIcon } from '../lib/carry';
import { todayLocal } from '../lib/dates';
import { envNow, issued, useInstall } from '../lib/install';
import { rise } from '../lib/motion';
import { pathChain, pathDone, pathFromTo, type PathAnswers } from '../lib/path';
import { STUDY_STATION, inferCurrent, moveTo, visibleStations } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { DEMO, update } from '../lib/store';

export function FirstTicket() {
  const acct = useAccount();
  const nav = useNav();
  const signed = !!acct.email && !acct.expired;
  // 很可能是带着票过来的：iPhone 上第一次从图标打开，或者刚从微信换到浏览器
  const { where } = useInstall(), apple = /iPhone|iPad|iPod|Macintosh/.test(envNow().ua), [fromWx] = useState(() => location.hash === MOVED && where !== 'wechat');
  const came = (where === 'app' && apple && !cameByIcon()) || fromWx, { move, why } = useMoveIn();
  // 换了手机的人要能从第一屏直接登录，把以前的内容取回来
  const note = signed
    ? <span className="first-note">已登录 {acct.email}。出票后会自动存到你的账号里。</span>
    : <span className="first-note">{where === 'wechat' ? '想以后点图标就能打开：点右上角 ···，用浏览器打开再出票。' : '不注册也能用，你填的内容只存在这台手机上。'}{(where === 'ios' || where === 'android') && !came && <><br />在微信里出过票： <button className="first-link" onClick={() => void move()}>搬过来</button>{why && <><br /><span role="alert">{why}</span></>}</>}{accountEnabled && <><br />想换手机也能找回： <button className="first-link" onClick={() => nav.push({ name: 'account', start: 'up' })}>注册账号</button> · <button className="first-link" onClick={() => nav.push({ name: 'account', start: 'in' })}>已有账号，登录</button></>}</span>;
  const [step, setStep] = useState<'path' | 'ticket'>('path');
  const [path, setPath] = useState<PathAnswers>({});
  const [school, setSchool] = useState('uiuc');
  const [end, setEnd] = useState('');
  // 现在走到哪一站：按毕业日期猜一个，不对当场改
  const [picked, setPicked] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const done = pathDone(path);
  const chain = pathChain(path);
  const [from, to] = pathFromTo(path);

  useEffect(() => {
    if (!root.current) return;
    rise(root.current.querySelectorAll('.rise'), { start: 120, gap: 70 });
    root.current.scrollTop = 0;
  }, [step]);
  // 每选一个路口，新长出来的部分滚进视野（只滚这一页自己的滚动区）
  useEffect(() => {
    const el = root.current;
    if (step !== 'path' || !el || !path.level) return;
    const t = setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }), 260);
    return () => clearTimeout(t);
  }, [path, step]);
  // 填了毕业日期，下面多出“现在走到”那一栏：也滚进视野
  const dated = !!end;
  useEffect(() => {
    const el = root.current;
    if (step !== 'ticket' || !dated || !el) return;
    const t = setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }), 120);
    return () => clearTimeout(t);
  }, [dated, step]);
  // 学校的颜色跟着选的走，票面当场变色
  useEffect(() => {
    if (step !== 'ticket') return;
    const t = (SCHOOLS[school] ?? SCHOOLS.other).theme, el = document.documentElement.style;
    el.setProperty('--primary', t.primary); el.setProperty('--accent', t.accent); el.setProperty('--soft', t.soft);
    // 离开这一屏时交还给 app 自己设颜色（先清掉，回到默认；出票后 app 会按选的学校重新设）
    return () => { el.removeProperty('--primary'); el.removeProperty('--accent'); el.removeProperty('--soft'); };
  }, [school, step]);

  // STEM 选“不确定”的：先按 STEM 排，出票后首页再问一次。“还没想好”的先不问，等改路线时选了“工作”再问，首页不堆两张卡
  const stem = path.stem !== 'no';
  const mine = path.level && path.after ? { level: path.level, after: path.after, next: path.next } : undefined;
  const stops = visibleStations({ path: mine, stem });
  const guess = end ? inferCurrent(end, todayLocal()) : 3;
  // 继续读书的：到了毕业前后，就是“毕业后升学”这一站
  const guessed = path.after === 'study' && guess >= 5 ? STUDY_STATION : guess;
  const at = picked !== null && stops.some((s) => s.id === picked) ? picked : guessed;

  const issue = () => {
    if (!end || !done || !mine) return;
    SFX.chime();
    haptic();
    // 在浏览器或微信里出的票：先停一屏，教他放到主屏幕
    issued();
    const blank = { ...DEMO, path: mine, stem, current: stops[0].id, took: undefined, checked: {}, small: undefined, stamps: [], doneWhen: {} };
    update({
      school, programEnd: end, stem, askStem: path.stem === 'unsure', path: mine,
      // 从第一站换到现在这一站：路过的 CPT、STEM 延期不知道走没走过，先算跳过，不替他说“已完成”
      ...moveTo(blank, at).patch,
      demo: false, peek: false, checked: {}, i20Issued: undefined, doneWhen: {}, stamps: [],
      // 看示例时点过的几件事，是按示例的毕业日期算的，不能带过来；在示例里走过的几小步、填过的卡和工作也一样
      small: undefined, nag: undefined, docs: undefined, jobs: undefined, events: undefined, app: undefined, plan: undefined, trip: undefined, calendar: undefined
    });
  };

  if (step === 'path') return (
    <div className="screen first">
      <div className="scroll" ref={root}>
        <div className="first-lead rise">
          <span className="brand"><b>留学路线</b> SeaSync<i>测试版</i></span>
          <h1>先选出你的路线</h1>
          <span>每个路口选一个。没选的会退到雾里，想换就点它。</span>
        </div>
        {came && !path.level && <MoveIn />}
        <div className="rise"><PathPicker value={path} onChange={setPath} /></div>
        {done && (
          <div className="card pad pp-result">
            <span className="card-title">你的路线</span>
            <span className="pp-chain">{chain.map((t, i) => <span key={i}><b>{t}</b>{i < chain.length - 1 && <i aria-hidden="true">→</i>}</span>)}</span>
          </div>
        )}
      </div>
      <div className="footer">
        <button className="primary pressable" disabled={!done} onClick={() => setStep('ticket')}>{done ? '下一步：填学校和毕业日期' : '选完再往下'}</button>
        <button className="text-btn pressable" onClick={() => update({ peek: true })}>先看看示例</button>
        {note}
      </div>
    </div>
  );

  return (
    <div className="screen first">
      <div className="scroll" ref={root}>
        <div className="first-lead rise">
          <span className="brand"><b>留学路线</b> SeaSync<i>测试版</i></span>
          <h1>再填两项<br />就出票</h1>
          <span>签证、实习、毕业前后的手续，每一步什么时候办、怎么办，都印在这张票上；爸妈也能看懂你走到了哪一步。</span>
        </div>

        <div className="lift rise"><div className="ticket is-blank has-path">
          <span className="ticket-top">
            <span className="ticket-row"><span className="ticket-kicker">SeaSync</span><span className="ticket-kicker">还没出票</span></span>
            <span className="ticket-route"><span><small>从</small><b>{from}</b></span><Arrow /><span className="right"><small>到</small><b>{to}</b></span></span>
            <span className="ticket-dashes" aria-hidden="true">{STATIONS.slice(0, path.after === 'study' ? 5 : path.stem === 'no' ? 7 : 8).map((x) => <i key={x.id} />)}</span>
          </span>
          <div className="ticket-stub col first-fields">
            <span className="label">学校</span>
            <div className="seg two" role="radiogroup" aria-label="学校">
              {[['uiuc', 'UIUC'], ['other', '其他学校']].map(([id, name]) => <button key={id} role="radio" aria-checked={school === id} className={'pressable' + (school === id ? ' is-on' : '')} onClick={() => setSchool(id)}>{name}</button>)}
            </div>
            <span className="label">哪天毕业</span>
            <DateInput label="哪天毕业" value={end || undefined} onChange={(v) => setEnd(v ?? '')} />
            <span className="hint">就是 I-20 第一页上的 Program End Date。记不清先填大概的，之后能改。</span>
            {end && (
              <div className="first-at">
                <span className="label">现在走到</span>
                <select value={at} onChange={(e) => setPicked(Number(e.target.value))} aria-label="现在走到哪一站">
                  {stops.map((s, i) => <option key={s.id} value={s.id}>第 {i + 1} 站 · {s.name}</option>)}
                </select>
                <span className="hint">按毕业日期猜的，不对就点它改。</span>
              </div>
            )}
          </div>
        </div></div>
      </div>
      <div className="footer">
        <button className="primary pressable" disabled={!end} onClick={issue}>出票</button>
        <button className="text-btn pressable" onClick={() => setStep('path')}>回去改路线</button>
        {note}
      </div>
    </div>
  );
}
