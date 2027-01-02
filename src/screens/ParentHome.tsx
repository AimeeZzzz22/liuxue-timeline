// 父母版主屏。回答爸妈最常想的三件事，从上到下：
// 孩子那边怎么样：现在（几点、报平安、什么时候打电话合适）→ 这几天（天气）→ 这学期（学校接下来的日子）；
// 我能帮上什么：点一件，哪天办、怎么办都排好；孩子走到哪一步了。
// 和孩子版故意不一样：字大、一张卡只说一件事。每个按钮去的地方都不一样，同一句话只出现一次。
// 规则不变：用和孩子版一样的术语，旁边带解释；孩子没分享的内容直接不出现。
import { useEffect, useRef } from 'react';
import { Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { Sky, useWeather } from '../components/Sky';
import { CallCard, TermDays, WeatherCard, useDial } from '../components/There';
import { HELP, helpList, hotOf, type HelpId } from '../content/help';
import { milestone } from '../content/milestones';
import { stationById } from '../content/stations';
import { daysBetween, fmtShortCN } from '../lib/dates';
import { rise } from '../lib/motion';
import { schoolLine, studying, useParentNow } from '../lib/parentday';
import { parentStations } from '../lib/progress';
import { photoSrc } from '../lib/photo';
import { keptIds, rowsOf, todoLine, useTodo } from '../lib/ptodo';
import { fmtWhen, freshSafe } from '../lib/safe';
import { isShared, useIsPreview, useViewProfile } from '../lib/store';
import { callNow, dayWord, dialAt, dialHour, doing, hm, kidHour, partOf, weekOf } from '../lib/there';
import { hideToast, showToast } from '../lib/toast';
import { wxLine } from '../lib/weather';
import { useNav, type Route } from '../nav';

/** 一个月之内的好消息，放在首页；更早的在“整条路线”里，挂在它那一步下面 */
export const isFresh = (date: string, today: string): boolean => daysBetween(date, today) <= 30;

/** 右边的圆圈：能放进清单的是加号，放进去以后是勾；只是看一眼的是箭头 */
function Mark({ on }: { on: boolean }) {
  return <svg className={'ph-mark' + (on ? ' is-on' : '')} width="34" height="34" viewBox="0 0 34 34" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="17" cy="17" r="15.500" strokeWidth="2.400" />{on ? <path d="M10.500 17.500l4.600 4.600 8.800-9.600" strokeWidth="3.200" /> : <path d="M17 10.500v13M10.500 17h13" strokeWidth="2.800" />}</svg>;
}

/** sentAt：爸妈从链接打开时，孩子是哪天发的。pushed：这一屏是从好消息卡片点进来的，要有返回 */
export function ParentHome({ sentAt, pushed = false, live = false }: { sentAt?: string; pushed?: boolean; live?: boolean }) {
  const p = useViewProfile(), preview = useIsPreview(), nav = useNav();
  // 去别的页面时，把上一件事的提示收起来
  const go = (r: Route): void => { hideToast(); nav.push(r); };
  const { school, place, there, day, gap, here, ctx } = useParentNow();
  const { todo, skip } = useTodo();
  const wx = useWeather(place, there?.day);
  const list = parentStations(p), s = stationById(p.current), pos = list.findIndex((x) => x.id === s.id);
  // 报平安：孩子打开了这一项、而且是 3 天之内的，才显示；否则这一块直接不出现
  const now = Date.now(), safe = isShared(p, 'safety') ? freshSafe(p.safe, now) : null;
  // 只有告诉过他们的才算；孩子自己预览时也一样。一个月以前的不再算“新”消息，去“整条路线”里看
  const news = p.stamps.filter((x) => x.told && isFresh(x.date, ctx.today)).reverse().slice(0, 3);
  const kept = keptIds(todo, ctx), hot = hotOf(ctx, (id, tag) => kept.includes(id) || todo.skip.includes(tag)), bar = todoLine(todo, ctx);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (root.current) rise(root.current.querySelectorAll('.rise'), { start: 120, gap: 40 }); }, []);

  const hint = (id: HelpId): string => {
    if (!kept.includes(id)) return HELP[id].hint(ctx);
    const n = rowsOf(id, todo.items[id]!, ctx).find((r) => !r.done);
    return n ? `在您的清单里 · ${n.when}` : '在您的清单里 · 都办完了';
  };
  const away = p.current === 1 || !studying(p.current), who = away ? '学校' : '孩子';
  // 爸妈拖着圆点看别的钟点时，上面那片天跟着变。孩子还没去、或者爸妈就在同一个时区，没有这张卡
  const spot = there ? dialAt(kidHour(there.h, -gap), gap) : 0, dial = useDial(spot), calls = !!there && p.current !== 1 && gap !== 0;
  const mine = dialHour(Math.round((dial.pos ?? 0) * 2) / 2, gap), then = calls && dial.pos !== null ? kidHour(mine, gap) : null;
  // 学校接下来的日子：下面那件大事已经写着的，这里不再写一遍
  const days = ctx.term && studying(p.current) ? ctx.term.days.filter((d) => d.date >= (there?.day ?? ctx.today) && !(d.help && d.help === hot?.id)).slice(0, 3) : [], line = schoolLine(school, there?.day ?? ctx.today);
  const look: { route: Route; title: string; text: string }[] = [
    { route: { name: 'glossary', parent: true }, title: '这些词是什么意思', text: 'I-20、OPT、H-1B，一个一个说' },
    { route: { name: 'status', parent: true }, title: '孩子在美国是什么身份', text: '现在能做什么，毕业后有哪几条路' },
    { route: { name: 'rumors' }, title: '最近流传的说法', text: '看到文章拿不准，先来这里查' }
  ];

  // 离得最近的一件：平时放在“我能帮上什么”里；两个星期之内就要办的，挪到最上面，打开就看见
  const hotCard = hot && (
    <div className="ph-hot rise">
      <small>{hot.kick}</small>
      <h2>{hot.title}</h2>
      {hot.lines.map((x) => <span key={x}>{x}</span>)}
      <button className="p-btn pressable" onClick={() => go({ name: 'phelp', id: hot.id })}>{hot.go}</button>
      <button className="text-btn pressable" onClick={() => { const undo = skip(hot.tag); showToast({ title: '好，这一件不再提醒', undo }); }}>这件不用我管</button>
    </div>
  );

  return (
    <div className="screen parent phome">
      {preview ? <Header title="爸妈看到的样子" sub="预览 · 按你现在的分享设置" /> : pushed ? <Header title="孩子的留学路线" sub="孩子发给您的" /> : null}
      <div className={'scroll' + (preview || pushed ? ' has-bar' : '')} ref={root}>
        {place && there ? (
          <Sky place={place} at={then === null ? there : { h: kidHour(dialHour(dial.pos!, gap), gap), day: there.day }} className={'is-head' + (safe ? ' has-next' : '')}>
            <small>{then === null ? `${who}那边，现在` : `${here} ${hm(mine)}，${who}那边是`}</small>
            <b className="sky-clock">{hm(then ?? there.h)}</b>
            <span className="sky-day">{then === null ? <>{fmtShortCN(there.day)} {weekOf(there.day)}{wx.days[0] && ` · ${wxLine(wx.days[0])}`}</> : dayWord(mine, gap) + partOf(then)}</span>
            <b className="sky-say">{p.current === 1 ? `比${here}晚 ${gap} 个小时` : then === null ? callNow(there.h, day) : doing(then, day)}</b>
            {p.current === 1 && <span className="sky-more">孩子到了以后，在这里看那边几点。</span>}
          </Sky>
        ) : <header className={'p-head rise' + (preview || pushed ? '' : ' is-top')}><b>孩子的留学路线</b><span className="school-pill"><i />{school.short}</span></header>}

        {safe && (
          <div className="p-safe-card rise" role="status">
            {p.safePhoto && <img src={photoSrc(p.safePhoto)} alt="孩子报平安时拍的照片" />}
            <div className="p-safe"><i /><span>孩子报了平安</span><small>{fmtWhen(safe, now)}</small></div>
            {p.safeNote && <span className="p-say">“{p.safeNote}”</span>}
          </div>
        )}
        {news.map((n) => {
          const ms = milestone(n.station, n.key);
          return ms ? <button key={n.station + n.key + n.date} className="p-flag pressable rise" onClick={() => go({ name: 'card', station: n.station, key: n.key })}><span>好消息：{ms.parent.title}</span><small>{fmtShortCN(n.date)} · 点开看这是什么意思</small></button> : null;
        })}

        {hot?.soon && hotCard}
        {calls && (
          <CallCard dial={dial} now={spot} gap={gap} here={here} day={day} after={(
            <button className="ph-in pressable" onClick={() => go({ name: 'phelp', id: 'lost' })}><span><b>{HELP.lost.title}</b><small>{HELP.lost.hint(ctx)}</small></span><Chevron /></button>
          )} />
        )}
        {place && there && <WeatherCard city={place.city} today={there.day} wx={wx} />}
        {days.length > 0 && (
          <div className="ph-card rise">
            <h2>学校接下来的日子</h2>
            {line && <span className="ph-mut">{line}</span>}
            <TermDays days={days} today={there?.day ?? ctx.today} />
            <button className="p-more pressable" onClick={() => go({ name: 'pterm' })}>整个学期的 {ctx.term!.days.length} 个日子<Chevron /></button>
          </div>
        )}
        {place && !studying(p.current) && p.current !== 1 && <p className="footnote rise">上面说的是学校所在的城市。孩子毕业以后要是搬去了别的地方，时间和天气会不一样。</p>}

        <div className="ph-title rise"><h1>我能帮上什么？</h1><span>点一件，什么时候办、怎么办都排好。</span></div>
        {!hot?.soon && hotCard}
        <div className="ph-list rise">
          {helpList(ctx).filter((id) => id !== hot?.id && !(calls && id === 'lost')).map((id) => (
            <button key={id} className="pressable" onClick={() => go({ name: 'phelp', id })}>
              <span><b>{HELP[id].title}</b><small>{hint(id)}</small></span>
              {HELP[id].keep ? <Mark on={kept.includes(id)} /> : <Chevron />}
            </button>
          ))}
        </div>

        <button className="ph-step pressable rise" onClick={() => go({ name: 'pline' })}>
          <i aria-hidden="true">{pos + 1}</i>
          <span><b>孩子走到第 {pos + 1} 步：<span className="ph">{s.name}</span></b><small>一共 {list.length} 步，点开看整条路线</small></span>
          <Chevron />
        </button>

        <div className="ph-title is-small rise"><h2>随时能查</h2></div>
        <div className="ph-list rise">
          {look.map((x) => <button key={x.title} className="pressable" onClick={() => go(x.route)}><span><b>{x.title}</b><small>{x.text}</small></span><Chevron /></button>)}
        </div>

        {!preview && sentAt && <p className="footnote rise">{live ? `内容会自动更新，最近一次更新是 ${fmtShortCN(sentAt)}。` : `这是孩子在 ${fmtShortCN(sentAt)}发给您的。之后有变化，孩子会再发一次新的链接。`}</p>}
        <p className="footnote rise">您看到的内容由孩子决定。这里不会显示孩子的位置，也不会要求您转账或提供银行信息。</p>
        <button className="p-link pressable rise" onClick={() => go({ name: 'about', parent: true })}>隐私和使用说明</button>
      </div>
      {bar && (
        <div className="ph-bar"><button className="pressable" onClick={() => go({ name: 'ptodo' })}><span><small>{bar.left ? `您的清单，还有 ${bar.left} 样没办` : '您的清单'}</small><b>{bar.text}</b></span><Chevron /></button></div>
      )}
    </div>
  );
}
