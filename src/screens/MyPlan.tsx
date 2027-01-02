// 我的计划：几件事合在一起，按日子排好。最上面是下一件；撞上了的会说明；能放进手机日历。
import { AskCard } from '../components/AskCard';
import { Header } from '../components/Parts';
import { Phrases } from '../components/Phrases';
import { RowList } from '../components/StepRows';
import { Swipe, SwipeHint } from '../components/Swipe';
import { Chevron } from '../components/Icons';
import { CalendarNote, useToCalendar } from '../components/ToCalendar';
import { todayLocal, toUTC } from '../lib/dates';
import { activeEvents, askFrom, dueRows, fmtDay, lineOf, nextRow, planRows, relationOf, routeOf, titleOf } from '../lib/events';
import { calendarOf, calendarState, savedToCalendar, takeOut } from '../lib/plan';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

export function MyPlan() {
  const p = useProfile(), nav = useNav(), today = todayLocal();
  const act = activeEvents(p, today), rows = planRows(p, today), due = dueRows(rows, today), nx = nextRow(rows, today), rel = relationOf(p, today), cal = calendarState(p, rows, today);
  const asks = rows.filter((r) => r.ask), left = asks.filter((r) => r.done === undefined).length;
  const { put, busy } = useToCalendar(), toCalendar = () => void put(calendarOf(cal.rows, today), '留学路线', () => savedToCalendar(rows));
  const now = !!nx && toUTC(nx.date!) <= toUTC(today);

  return (
    <div className="screen">
      <Header title="我的计划" sub={act.length ? `${act.length} 件事 · 办完 ${asks.length - left} 步，还有 ${left} 步` : '还没有要办的事'} />
      <div className="scroll">
        {due.length > 0
          ? <AskCard row={due[0]} more={due.length - 1} place="bottom" />
          : nx && (
            <div className="ev-next">
              <small>{now ? '现在就能做' : '下一件'}</small>
              <b>{now ? '今天' : fmtDay(nx.date!, today)}</b>
              <span><Phrases text={nx.title} /></span>
              {!now && toUTC(askFrom(nx)) < toUTC(nx.date!) && <span className="sub">{fmtDay(askFrom(nx), today)}起来问你</span>}
            </div>
          )}
        {act.length > 0 && !nx && !due.length && <div className="ev-next"><small>这几件</small><b>都办完了</b><span>有新的事，再来点一下。</span></div>}

        {rel && <div className={'ev-rel' + (rel.hot ? ' is-hot' : '')}><b>{rel.title}</b><span><Phrases text={rel.text} /></span></div>}

        {rows.length > 0 ? (
          <>
            <div className="section-head"><h2>按日子排好了</h2></div>
            <RowList rows={rows} tags place="bottom" />
          </>
        ) : (
          <div className="card pad"><span className="card-title">这里现在是空的</span><span>到“工具”里点一件最近的事，比如“我要毕业了”，答一两句，要做的事和日子就会排到这里。</span></div>
        )}

        {cal.kind === 'changed' && (
          <div className="alert"><span>
            <b>{cal.moved.length ? '有日子变了，手机日历里还是旧的' : `多了 ${cal.rows.length} 个日子，手机日历里还没有`}</b>
            {cal.moved.map((m) => <small key={m.title}><Phrases text={`${m.title}，从 ${fmtDay(m.was, today)}改到了 ${fmtDay(m.now, today)}。`} /></small>)}
            {cal.moved.length > 0 && <small><Phrases text={`放进去以后，日历里旧的那${cal.moved.length > 1 ? '几' : ''}条要自己删掉。`} /></small>}
          </span></div>
        )}
        {(cal.kind === 'new' || cal.kind === 'changed') && (
          <>
            <button className="outline pressable" disabled={busy} onClick={toCalendar}>{busy ? '正在准备…' : cal.kind === 'new' ? '把这些日子放进手机日历' : cal.moved.length ? '把变了的放进手机日历' : '把新的日子放进手机日历'}</button>
            <CalendarNote n={cal.rows.length} more={cal.kind === 'new' ? '到那天早上 9 点，手机日历会提醒你；最后期限还会提前 7 天和 1 天提醒。' : ''} />
          </>
        )}
        {cal.kind === 'same' && <p className="footnote">这些日子已经放进手机日历了。没放成的话，<button className="first-link" disabled={busy} onClick={toCalendar}>{busy ? '正在准备…' : '再放一次'}</button></p>}
        {act.length > 0 && (
          <section>
            <div className="section-head"><h2>正在办的事</h2></div>
            <div className="card ev-list is-plain">
              {act.map((x, i) => {
                const mine = rows.filter((r) => r.id === x.id), n = nextRow(mine, today);
                return (
                  <Swipe key={x.id} name={titleOf(x.id, p)} peek={i === 0} onDelete={() => takeOut(x.id)}>
                    <button className="pressable" onClick={() => nav.push(routeOf(x.id))}>
                      <span><b>{titleOf(x.id, p)}</b><small><Phrases text={x.over ? '办完了' : mine.length && mine.every((r) => r.hold) ? '先放着，等有工作再说' : n ? lineOf(n, today) : '都排好了'} /></small></span><Chevron />
                    </button>
                  </Swipe>
                );
              })}
            </div>
            <SwipeHint text="不办了？把它往左滑，就能删掉。" />
          </section>
        )}
      </div>
    </div>
  );
}
