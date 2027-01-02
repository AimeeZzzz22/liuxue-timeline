// 抄到官方的表上、签字、寄出去。办完了：一个大勾，要不要告诉爸妈，明年再来提醒。
import { useEffect, useRef, useState } from 'react';
import { OtherDay } from '../components/DatePick';
import { Check, Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { useSheet } from '../components/Sheet';
import { CELLS, FORM_PDF, MAIL_TO } from '../content/tax';
import { copy } from '../lib/carry';
import { fmtShortCN, todayLocal } from '../lib/dates';
import { addEvent, markStep, unmarkStep } from '../lib/events';
import { REDUCED, spring } from '../lib/motion';
import { sealPlan } from '../lib/small';
import { SFX, haptic } from '../lib/sound';
import { getProfile, update, useProfile } from '../lib/store';
import { asText, daysIn, valueOf } from '../lib/tax';
import { openTell } from '../lib/tell';
import { showToast } from '../lib/toast';
import { useNav } from '../nav';
import { useTaxCtx } from './Form8843';

function CopyBtn({ text, label, big = false }: { text: string; label: string; big?: boolean }) {
  const [ok, setOk] = useState(false), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  return <button className={(big ? 'outline' : 'mini-btn outline-mini') + ' pressable'} onClick={() => { void copy(text); SFX.tick(); setOk(true); clearTimeout(t.current); t.current = window.setTimeout(() => setOk(false), 2200); }}>{ok ? '已复制' : label}</button>;
}

export function FormSend() {
  const c = useTaxCtx(), p = useProfile(), sheet = useSheet(), today = todayLocal(), sent = p.events?.tax?.done?.sent, [all, setAll] = useState(false);
  // 走到这一页，表就算填好了
  useEffect(() => { const q = getProfile(); if (q.events?.tax && q.events.tax.done?.form === undefined) update(markStep(q, 'tax', 'form', todayLocal(), todayLocal())); }, []);
  const mark = (on: string): void => {
    const q = getProfile(), base = q.events?.tax ? {} : addEvent(q, 'tax', { inc: 'no', y0: String(c.y0) }, today), r = { ...q, ...base }, step = markStep(r, 'tax', 'sent', on, today), seal = sealPlan({ ...r, ...step }, 'tax', 'sent', on);
    update({ ...base, ...step, ...seal.patch });
    SFX.chime();
    haptic(2);
  };
  if (sent !== undefined) return <Done year={c.year} on={sent} />;
  return (
    <div className="screen">
      <Header title="寄出去" sub={`最晚 ${fmtShortCN(`${c.year + 1}-06-15`)}`} />
      <div className="scroll">
        <div className="tx-head"><h1>{'抄到官方的表上，\n签字，寄出去'}</h1></div>
        <ol className="tx-steps">
          <li><b>打开国税局的空表</b><span>用电脑填最方便。先看一眼最上面，写的是不是 {c.year}。</span><a className="mini-btn pressable" href={FORM_PDF} target="_blank" rel="noopener noreferrer">打开 8843（PDF）</a></li>
          <li>
            <b>照着抄</b><span>每一格都按表上的编号排好了。在电脑上填的话，复制全部，发给自己。</span>
            <CopyBtn text={asText(c)} label="复制全部" />
            <button className="tx-all pressable" aria-expanded={all} onClick={() => setAll(!all)}>{all ? '收起来' : '在这里一格一格看'}<Chevron /></button>
            {all && (
              <div className="tx-copy">
                {CELLS.filter((x) => !x.hand).flatMap((x) => (x.key === 'name' ? [['名', c.f.first], ['姓', c.f.last]] : x.key === 'addr' ? [['国内地址', c.f.home], ['美国地址', c.f.us]] : x.key === 'days' ? [c.year, c.year - 1, c.year - 2].map((y) => [`4a\n${y}`, String(daysIn(y, c.f, c.y0))]) : [[x.no, valueOf(x.key, c)]])).map(([n, v]) => <div key={n}><i>{n}</i><b>{v || '空着'}</b>{v && <CopyBtn text={v} label="复制" />}</div>)}
              </div>
            )}
          </li>
          <li><b>打印第 1、2 页，手写三样</b><span>护照号（3b）、第 2 页最下面的签名、写当天的日期。有 SSN 的，写在右上角那一格。学校图书馆一般能打印。</span></li>
          <li><b>信封上写这个地址</b><span>左上角写你自己在美国的地址。</span><div className="tx-mail">{MAIL_TO}</div><CopyBtn text={MAIL_TO} label="复制地址" /></li>
          <li className="is-hot"><b>去邮局寄</b><span>要一张能查物流的回执。国税局收到了不会告诉你，回执拍张照留好。</span></li>
        </ol>
      </div>
      <div className="footer">
        <button className="primary pressable" onClick={() => mark(today)}>寄出去了</button>
        <button className="text-btn pressable" onClick={() => sheet.open(<div className="ask-sheet"><OtherDay label="" startOpen field={{ key: 'd', label: '哪天寄的？', max: today, min: `${c.year + 1}-01-01` }} onPick={(d) => { sheet.close(); mark(d); }} /></div>, undefined, { short: true })}>前几天就寄了</button>
      </div>
    </div>
  );
}

function Done({ year, on }: { year: number; on: string }) {
  const nav = useNav(), p = useProfile(), ok = useRef<HTMLSpanElement>(null), told = [...p.stamps].reverse().find((x) => x.station === 3 && x.key === 'tax')?.told;
  useEffect(() => { if (ok.current && !REDUCED) spring(ok.current, (q) => ({ transform: `scale(${q})` }), { stiffness: 330, damping: 15, delay: 120 }); }, []);
  const undo = (): void => {
    const q = getProfile();
    update({ ...unmarkStep(q, 'tax', 'sent'), stamps: q.stamps.filter((x) => !(x.station === 3 && x.key === 'tax' && x.date === on && !x.told)) });
    SFX.untick();
    haptic();
    showToast({ title: '改回没寄' });
  };
  return (
    <div className="screen">
      <Header title={`报 ${year} 年的税`} sub={`${fmtShortCN(on)}寄的`} />
      <div className="scroll">
        <div className="tx-done"><span ref={ok} aria-hidden="true"><Check size={52} /></span><h1>{`${year} 年的税，\n办完了`}</h1><p>表和邮局的回执放在一起，留三年。</p></div>
        <div className="card list">
          {!p.demo && <button className="nav-row pressable" onClick={() => openTell(3, 'tax')}><span><b>{told ? '已经告诉爸妈了' : '告诉爸妈'}</b><small>他们只看到“孩子把今年的税报完了”，看不到表</small></span><Chevron /></button>}
          <button className="nav-row pressable" onClick={() => nav.push({ name: 'f8843' })}><span><b>看一眼填了什么</b><small>名字、学校、地址都记着，明年只要改天数</small></span><Chevron /></button>
        </div>
        <p className="footnote">明年一月，这件事会再出现在“工具”最上面。</p>
      </div>
      <div className="footer"><button className="primary pressable" onClick={nav.back}>好</button><button className="text-btn pressable" onClick={undo}>点错了，还没寄</button></div>
    </div>
  );
}
