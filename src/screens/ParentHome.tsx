// 父母版主屏：一条线。
// 和孩子版故意不一样：爸妈不擅长在很多块信息之间来回看，所以整屏只有一条从上读到下的线——
// 走完的几步、现在这一步（在线上展开，说明和好消息都写在里面）、后面的几步。不用登机牌。
// 规则不变：用和孩子版一样的术语，旁边带解释；孩子没分享的内容直接不出现。
import { useEffect, useRef } from 'react';
import { Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { milestone } from '../content/milestones';
import { schoolById } from '../content/schools';
import { stationById } from '../content/stations';
import { fmtShortCN } from '../lib/dates';
import { rise } from '../lib/motion';
import { stateOf, parentStations } from '../lib/progress';
import { photoSrc } from '../lib/photo';
import { fmtWhen, freshSafe } from '../lib/safe';
import { isShared, useIsPreview, useViewProfile } from '../lib/store';
import { useNav } from '../nav';

/** sentAt：爸妈从链接打开时，孩子是哪天发的。pushed：这一屏是从好消息卡片点进来的，要有返回 */
export function ParentHome({ sentAt, pushed = false, live = false }: { sentAt?: string; pushed?: boolean; live?: boolean }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const nav = useNav();
  const school = schoolById(p.school);
  const list = parentStations(p);
  const s = stationById(p.current);
  const schoolNote = school.parentNotes[s.id];
  // 报平安：孩子打开了这一项、而且是 3 天之内的，才显示；否则这一行直接不出现
  const now = Date.now();
  const safe = isShared(p, 'safety') ? freshSafe(p.safe, now) : null;
  // 只有告诉过他们的才算；孩子自己预览时也一样
  const news = p.stamps.filter((x) => x.told).reverse().slice(0, 3);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 160, gap: 40 }); }, []);

  return (
    <div className="screen parent pline-screen">
      {preview ? <Header title="爸妈看到的样子" sub="预览 · 按你现在的分享设置" /> : pushed ? <Header title="整条路线" sub="孩子发给您的" /> : <div className="top-pad" />}
      <div className="scroll" ref={root}>
        <header className="p-head rise"><b>孩子的留学路线</b><span className="school-pill"><i />{school.short}</span></header>

        {safe && (p.safePhoto || p.safeNote) ? (
          <div className="p-safe-card rise" role="status">
            {p.safePhoto && <img src={photoSrc(p.safePhoto)} alt="孩子报平安时拍的照片" />}
            <div className="p-safe"><i /><span>孩子报了平安 · {fmtWhen(safe, now)}</span></div>
            {p.safeNote && <span className="p-say">“{p.safeNote}”</span>}
          </div>
        ) : safe ? (
          <div className="p-safe rise" role="status"><i /><span>孩子报了平安 · {fmtWhen(safe, now)}</span></div>
        ) : null}

        <div className="p-line">
          {list.map((x, i) => {
            const st = stateOf(p, x.id);
            if (st !== 'now') return (
              <button key={x.id} className={'p-st pressable rise' + (st === 'done' ? ' is-done' : '')} data-n={st === 'done' ? '✓' : i + 1} onClick={() => nav.push({ name: 'pstation', id: x.id })}>
                <span>{x.name}</span><small>{x.parent.alias}{st === 'done' ? ' · 已走完' : ` · ${x.when}`}</small>
              </button>
            );
            return (
              <div key={x.id} className="p-st is-now rise" data-n={i + 1}>
                <div className="p-now">
                  <small className="kicker">第 {i + 1} 步，共 {list.length} 步</small>
                  <h2>孩子现在在这一步：<br />{x.name}</h2>
                  {news.map((n) => {
                    const ms = milestone(n.station, n.key);
                    return ms ? <button key={n.station + n.key + n.date} className="p-flag pressable" onClick={() => nav.push({ name: 'card', station: n.station, key: n.key })}><span>好消息：{ms.parent.title}</span><small>{fmtShortCN(n.date)} · 点开看这是什么意思</small></button> : null;
                  })}
                  <small>这是什么</small>
                  <span>{x.parent.what}</span>
                  <small>这样正常吗</small>
                  <span>{x.parent.normal}</span>
                  <small>我能做什么</small>
                  <span>{x.parent.help}</span>
                  {schoolNote && <span className="p-school">{schoolNote}</span>}
                  <button className="p-more pressable" onClick={() => nav.push({ name: 'pstation', id: x.id })}>这一步的详细说明<Chevron /></button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-btns rise">
          <button className="p-btn pressable" onClick={() => nav.push({ name: 'ask' })}>我还想问</button>
          <button className="p-btn is-ghost pressable" onClick={() => nav.push({ name: 'glossary', parent: true })}>这些词是什么意思</button>
          <button className="p-btn is-ghost pressable" onClick={() => nav.push({ name: 'status', parent: true })}>孩子在美国是什么身份</button>
          <button className="p-link pressable" onClick={() => nav.push({ name: 'rumors' })}>看到文章拿不准？最近流传的说法</button>
        </div>

        {!preview && sentAt && <p className="footnote rise">{live ? `内容会自动更新，最近一次更新是 ${fmtShortCN(sentAt)}。` : `这是孩子在 ${fmtShortCN(sentAt)} 发给您的。之后有变化，孩子会再发一次新的链接。`}</p>}
        <p className="footnote rise">您看到的内容由孩子决定。这里不会显示孩子的位置，也不会要求您转账或提供银行信息。</p>
        <button className="p-link pressable rise" onClick={() => nav.push({ name: 'about', parent: true })}>隐私和使用说明</button>
      </div>
    </div>
  );
}
