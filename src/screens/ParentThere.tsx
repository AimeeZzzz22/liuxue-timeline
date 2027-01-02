// 爸妈版：孩子那边。几点、什么时候打电话合适、这几天的天气、这学期学校的日子。都是按学校所在的城市说的。
import { useState } from 'react';
import { Header, Source } from '../components/Parts';
import { Sky, WxIcon, useWeather } from '../components/Sky';
import type { TermDay } from '../content/term';
import { addDays, fmtShortCN, todayLocal } from '../lib/dates';
import { schoolLine, studying, useParentNow } from '../lib/parentday';
import { useIsPreview, useViewProfile } from '../lib/store';
import { callNow, callWindow, doing, hm, moodOf, partOf, weekOf, type Mood } from '../lib/there';
import { WX_NAME } from '../lib/weather';

/** 一天 48 个半小时，连在一起的同一种合成一段 */
function bands(gap: number): { mood: Mood; n: number; from: number }[] {
  const out: { mood: Mood; n: number; from: number }[] = [];
  for (let i = 0; i < 48; i++) {
    const mood = moodOf((((i / 2 - gap) % 24) + 24) % 24), last = out[out.length - 1];
    if (last && last.mood === mood) last.n++; else out.push({ mood, n: 1, from: i / 2 });
  }
  return out;
}

export function ParentThere() {
  const p = useViewProfile(), preview = useIsPreview(), { school, place, there, day, gap, here, ctx } = useParentNow();
  const wx = useWeather(place, there?.day);
  // 拖到了爸妈这边的几点（半小时一格）；没拖过就是现在
  const [pick, setPick] = useState<number | null>(null);
  if (!place || !there) return null;
  const kid = studying(p.current) ? '孩子' : '学校', mineNow = (((there.h + gap) % 24) + 24) % 24;
  const moved = pick !== null, at = moved ? { h: (((pick / 2 - gap) % 24) + 24) % 24, day: there.day } : there;
  const before = moved && pick / 2 - gap < 0, mood = moodOf(at.h);
  const verdict = moved ? { sleep: at.h >= 23 ? '这时候他快睡了，早一点打' : '这时候他在睡觉，等等再打', free: '合适，打吧', busy: day === 'off' ? '也行，他可能在外面' : day === 'work' ? '他多半在上班，先发消息' : '他多半在上课，先发消息' }[mood] : `${callWindow(gap, here)}。`;
  const name: Record<Mood, string> = { sleep: '在睡觉', free: '最合适', busy: day === 'off' ? '白天' : day === 'work' ? '上班' : '上课' };
  const sub = gap === 0 ? '和您这边一样的时间' : `比${here}晚 ${gap} 个小时`, line = studying(p.current) ? schoolLine(school, there.day) : null;
  return (
    <div className="screen parent">
      <Header title={`${kid}那边`} sub={(preview ? '爸妈版预览 · ' : '') + `${place.city} · ${sub}`} />
      <div className="scroll">
        <Sky place={place} at={at} className="is-card">
          <small>{moved ? `${here} ${hm(pick / 2)}，${kid}那边是` : `${kid}那边，现在`}</small>
          <b className="sky-clock">{hm(at.h)}</b>
          <span className="sky-day">{moved ? `${before ? '前一天' : '同一天'}${partOf(at.h)}` : `${fmtShortCN(there.day)} ${weekOf(there.day)}，${partOf(there.h)}`}</span>
          {p.current !== 1 && <span className="sky-say"><b>{moved ? doing(at.h, day) : callNow(there.h, day)}</b></span>}
        </Sky>

        {gap !== 0 && (
          <div className="ph-card">
            <h2>什么时候打电话合适？</h2>
            <span className="ph-mut">拖一下圆点，看{kid}那边几点。下面写的是{here}的钟点。</span>
            <div className="ph-rng">
              <div aria-hidden="true">{bands(gap).map((b, i) => <i key={i} className={'is-' + b.mood} style={{ width: `${(b.n / 48) * 100}%` }} />)}</div>
              <input type="range" min={0} max={47} step={1} value={pick ?? Math.round(mineNow * 2) % 48} onChange={(e) => setPick(Number(e.target.value))} aria-label={`${here}几点`} aria-valuetext={`${here} ${hm((pick ?? Math.round(mineNow * 2)) / 2)}，那边 ${hm(at.h)}`} />
            </div>
            <div className="ph-rng-n" aria-hidden="true">{bands(gap).map((b, i) => <span key={i} style={{ width: `${(b.n / 48) * 100}%` }}>{b.n > 7 && <>{name[b.mood]}<small>{b.from}–{b.from + b.n / 2} 点</small></>}</span>)}</div>
            <div className="ph-verdict"><b>{verdict}</b>{moved && <button className="mini-btn pressable" onClick={() => setPick(null)}>回到现在</button>}</div>
          </div>
        )}

        {wx.length > 0 && (
          <div className="ph-card">
            <h2>{place.city}这几天</h2>
            <div className="ph-wx">{wx.map((d) => <div key={d.date}><small>{d.date === there.day ? '今天' : d.date === addDays(there.day, 1) ? '明天' : weekOf(d.date)}</small><WxIcon wx={d.wx} /><b>{d.hi !== undefined ? `${d.hi}°` : '–'}</b><small>{d.lo !== undefined ? `${d.lo}°` : '–'}</small><small>{WX_NAME[d.wx]}</small></div>)}</div>
            <span className="ph-mut">上面是最高温度，下面是最低。来自美国国家气象局。</span>
          </div>
        )}

        {ctx.term && studying(p.current) && <Days days={ctx.term.days} today={todayLocal()} line={line} name={ctx.term.name} source={ctx.term.source} on={ctx.term.on} />}
        {!studying(p.current) && p.current !== 1 && <p className="footnote">这里说的是学校所在的城市。孩子毕业以后要是搬去了别的地方，时间和天气会不一样。</p>}
      </div>
    </div>
  );
}

/** 先放接下来的 4 个，点一下看整个学期。每个日子点开，说的是和爸妈有什么关系 */
function Days({ days, today, line, name, source, on }: { days: TermDay[]; today: string; line: string | null; name: string; source: { name: string; url: string }; on: string }) {
  const [all, setAll] = useState(false), [open, setOpen] = useState(''), next = days.filter((d) => d.date >= today), list = all ? days : next.slice(0, 4);
  return (
    <div className="ph-card">
      <h2>{all ? name : '学校接下来的日子'}</h2>
      <span className="ph-mut">{line}点一个日子，看和您有什么关系。</span>
      <div className="ph-days">
        {list.map((d) => (
          <div key={d.date + d.name} className={(open === d.date ? 'is-open' : '') + (d.date < today ? ' is-past' : '')}>
            <button aria-expanded={open === d.date} onClick={() => setOpen(open === d.date ? '' : d.date)}><span className="d">{fmtShortCN(d.date)}</span><b>{d.name}</b><svg className="fold-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
            <div className="fold-body" aria-hidden={open !== d.date}><div><p>{d.why}</p></div></div>
          </div>
        ))}
      </div>
      {(all || days.length > list.length) && <button className="p-more pressable" onClick={() => setAll(!all)}>{all ? '只看接下来的' : `整个学期的 ${days.length} 个日子`}</button>}
      <div className="sources"><Source name={source.name} url={source.url} on={on} /></div>
    </div>
  );
}
