// 爸妈版：自己的清单。放进来的每一件事一张卡片，办完一样点一下圆圈。整张往左滑能删。
import { Chevron } from '../components/Icons';
import { Header } from '../components/Parts';
import { Swipe, SwipeHint } from '../components/Swipe';
import { HELP, type HelpId } from '../content/help';
import { useParentNow } from '../lib/parentday';
import { keptIds, rowsOf, todoLine, useTodo } from '../lib/ptodo';
import { SFX, haptic } from '../lib/sound';
import { useIsPreview } from '../lib/store';
import { showToast } from '../lib/toast';
import { useNav } from '../nav';

export function ParentTodo() {
  const nav = useNav(), preview = useIsPreview(), { ctx } = useParentNow(), { todo, drop, flip } = useTodo();
  const ids = keptIds(todo, ctx), left = todoLine(todo, ctx)?.left ?? 0;
  const gone = (id: HelpId): void => { const undo = drop(id); showToast({ title: `删掉了：${HELP[id].title}`, undo }); };
  return (
    <div className="screen parent">
      <Header title="您的清单" sub={(preview ? '爸妈版预览 · ' : '') + (!ids.length ? '还没有放东西' : left ? `还有 ${left} 样没办` : '都办完了')} />
      <div className="scroll ph-todo">
        {ids.length > 0 && <SwipeHint text="往左滑，能删掉一件事。" />}
        {ids.map((id, n) => (
          <Swipe key={id} name={HELP[id].title} gap={14} peek={n === 0} onDelete={() => gone(id)}>
            <div className="ph-group">
              <button className="ph-group-h pressable" onClick={() => nav.push({ name: 'phelp', id })}><span><b>{HELP[id].title}</b><small>怎么办，点开看</small></span><Chevron /></button>
              {rowsOf(id, todo.items[id]!, ctx).map((r) => r.info ? (
                <div key={r.key} className={'ph-row is-info' + (r.done ? ' is-done' : '')}><i aria-hidden="true" /><span><small>{r.when}</small><b>{r.title}</b></span></div>
              ) : (
                <button key={r.key} className={'ph-row pressable' + (r.done ? ' is-done' : '')} role="checkbox" aria-checked={r.done} onClick={() => { if (flip(id, r.key)) SFX.tick(); else SFX.untick(); haptic(); }}>
                  <svg width="32" height="32" viewBox="0 0 34 34" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="17" cy="17" r="15.500" strokeWidth="2.600" /><path pathLength="1" d="M10.500 17.500l4.600 4.600 8.800-9.600" strokeWidth="3.200" /></svg>
                  <span><small className={r.late ? 'is-late' : ''}>{r.when}{r.late && '，已经过了'}</small><b>{r.title}</b></span>
                </button>
              ))}
              <button className="text-btn pressable" onClick={() => gone(id)}>不办了，删掉这件事</button>
            </div>
          </Swipe>
        ))}
        {!ids.length && <div className="ph-empty"><b>清单里还没有东西</b><span>在首页点一件事，比如“要交学费了”，答完以后点“放进我的清单”。</span><button className="p-btn pressable" onClick={nav.back}>回首页</button></div>}
        <p className="footnote">{preview ? '爸妈的清单只存在他们自己的手机上，你看不到。在预览里点的，不会留下来。' : '清单只存在您这台手机上，孩子看不到。办完一样，点一下圆圈。'}</p>
      </div>
    </div>
  );
}
