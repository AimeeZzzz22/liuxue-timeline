// 爸妈版：一件能帮上忙的事。答一两句，哪天办、怎么办、怎么跟孩子说都排好；有日子的能放进自己的清单。
import { useEffect, useRef, useState } from 'react';
import { Copy } from '../components/Copy';
import { Header, Source } from '../components/Parts';
import { words } from '../components/Phrases';
import { HELP, HELP_ON, type Call, type HelpAnswers, type HelpId, type HelpOut } from '../content/help';
import { fmtShortCN } from '../lib/dates';
import { useParentNow } from '../lib/parentday';
import { keptIds, useTodo } from '../lib/ptodo';
import { SFX, haptic } from '../lib/sound';
import { useIsPreview } from '../lib/store';
import { showToast } from '../lib/toast';
import { useBelow, useNav } from '../nav';

const Phone = () => <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6.500 3.500h3l1.600 4.200-2 1.600a11.500 11.500 0 0 0 5.600 5.600l1.600-2 4.200 1.600v3a2 2 0 0 1-2.200 2A16.800 16.800 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z" /></svg>;

/** 讲规则的几件，最下面说一声。联系不上、有人来要钱，是急事，不放 */
const LAW = '按官方页面整理的，不是法律意见。拿不准，请孩子问学校的国际学生办公室。';
const NOTE: Partial<Record<HelpId, string>> = { go: LAW, visit: LAW, grade: LAW, home: LAW, fee: '按学校官网整理的，以学校发给孩子的账单为准。' };

export function ParentHelp({ id }: { id: HelpId }) {
  const nav = useNav(), below = useBelow(), preview = useIsPreview(), { ctx } = useParentNow(), { todo, keep, drop } = useTodo();
  const def = HELP[id], mine = keptIds(todo, ctx).includes(id) ? todo.items[id] : undefined;
  const [a, setA] = useState<HelpAnswers>(mine?.a ?? {}), [trail, setTrail] = useState<string[]>([]);
  // 先答，再看结果；已经在清单里的，直接看结果
  const qs = def.ask(ctx, a), i = qs.findIndex((x) => a[x.key] === undefined), q = i < 0 ? undefined : qs[i], sub = preview ? '爸妈版预览' : '';
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [i]);
  const back = (): void => {
    const last = trail[trail.length - 1];
    if (!last) { nav.back(); return; }
    const rest = { ...a };
    delete rest[last];
    setA(rest);
    setTrail(trail.slice(0, -1));
  };
  if (q) return (
    <div className="screen parent">
      <Header title={def.title} sub={[sub, qs.length > 1 ? `第 ${i + 1} 句，共 ${qs.length} 句` : '答一句就好'].filter(Boolean).join(' · ')} onBack={back} />
      <div className="scroll" ref={box}><div className="ph-q ev-in" key={q.key}>
        <h1>{q.q}</h1>
        {q.hint && <span className="ph-mut">{q.hint}</span>}
        {q.opts.map(([label, v]) => <button key={v} className="ph-opt pressable" onClick={() => { setA({ ...a, [q.key]: v }); setTrail([...trail, q.key]); SFX.tick(); haptic(); }}>{label}</button>)}
      </div></div>
    </div>
  );
  const out = def.out(ctx, a);
  const same = mine && Object.keys(a).every((k) => mine.a[k] === a[k]);
  const add = (): void => { const undo = keep(id, a, ctx); SFX.tick(); haptic(); nav.back(); if (mine) showToast({ title: '清单里的改好了', undo }); };
  const again = (): void => { setA({}); setTrail([]); };
  return (
    <div className="screen parent">
      <Header title={def.title} sub={[sub, same ? '在您的清单里' : def.keep ? '排好了' : ''].filter(Boolean).join(' · ')} onBack={back} />
      <div className="scroll" ref={box}><div className="ph-out ev-in" key="out">
        <h1>{out.head}</h1>
        {out.sub && <span className="ph-mut">{out.sub}</span>}
        {out.calls ? <><Steps out={out} /><Calls calls={out.calls} /></> : <Steps out={out} />}
        {out.english && <English {...out.english} />}
        {out.tip && <div className="ph-tip">{out.tip}</div>}
        <div className="sources">{out.from && <span className="source-plain">{out.from}</span>}{out.links?.map((x) => <Source key={x.url} name={x.name} url={x.url} on={HELP_ON} />)}</div>
        {NOTE[id] && <p className="footnote">{NOTE[id]}</p>}
      </div></div>
      {def.keep && (
        <div className="footer">
          {same ? (
            <>
              <button className="primary big-btn pressable" onClick={() => (below === 'ptodo' ? nav.back() : nav.push({ name: 'ptodo' }))}>看我的清单</button>
              <div className="ev-foot-btns"><button className="text-btn pressable" onClick={again}>重新选</button><button className="text-btn pressable" onClick={() => { const undo = drop(id); nav.back(); showToast({ title: `删掉了：${def.title}`, undo }); }}>从清单里删掉</button></div>
            </>
          ) : <button className="primary big-btn pressable" onClick={add}>{mine ? '换成这个' : '放进我的清单'}</button>}
        </div>
      )}
    </div>
  );
}

function Steps({ out }: { out: HelpOut }) {
  return (
    <ol className={'ph-steps' + (out.calls ? ' is-few' : '')}>
      {out.steps.map((x) => (
        <li key={x.key} className={x.hot ? 'is-hot' : ''}>
          {(x.when ?? x.date) && <small>{x.when ?? fmtShortCN(x.date!)}</small>}
          <b>{words(x.title)}</b>
          {x.note && <span>{words(x.note)}</span>}
          {x.say && <div className="ph-say"><span>“{words(x.say)}”</span><Copy text={x.say} /></div>}
          {x.call && <a className="mini-btn pressable" href={`tel:${x.call.tel}`}>{x.call.label}</a>}
        </li>
      ))}
    </ol>
  );
}

function Calls({ calls }: { calls: Call[] }) {
  return <div className="ph-calls">{calls.map((c, i) => <a key={c.tel} className={'pressable' + (i ? '' : ' is-first')} href={`tel:${c.tel}`}><span><b>{c.name}</b><em>{c.show}</em><small>{c.note}</small></span><i><Phone /></i></a>)}</div>;
}

/** 不会说英语的，照着念；手机能朗读的话，可以先听一遍 */
function English({ text, cn }: { text: string; cn: string }) {
  const can = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined', [on, setOn] = useState(false);
  useEffect(() => () => { if (can) speechSynthesis.cancel(); }, [can]);
  const say = (): void => {
    speechSynthesis.cancel();
    if (on) { setOn(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.8;
    u.onend = u.onerror = () => setOn(false);
    setOn(true);
    speechSynthesis.speak(u);
  };
  return (
    <div className="ph-card">
      <h2>不会说英语，照着念</h2>
      <div className="ph-say" lang="en"><span>{text}</span></div>
      <span className="ph-mut">{cn}</span>
      {can && <button className="mini-btn pressable" onClick={say}>{on ? '停' : '听一遍'}</button>}
    </div>
  );
}
