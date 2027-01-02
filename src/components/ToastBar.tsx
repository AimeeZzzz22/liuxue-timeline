import { useEffect, useLayoutEffect, useRef } from 'react';
import { hideToast, useToast, type Toast } from '../lib/toast';
import { Phrases } from './Phrases';

/** 放在哪：推进来的页面没有底部导航，可以贴着底；底下有按钮的，放在按钮上面；放在上面时，带底部导航的几页没有标题栏，可以更靠上 */
function put(bar: HTMLElement, place: Toast['place']): void {
  const page = [...document.querySelectorAll('.layer-push:not(.is-leaving)')].pop(), foot = page?.querySelector(':scope > .screen > .footer');
  bar.style.bottom = place !== 'bottom' || !page ? '' : foot ? `${Math.round(foot.getBoundingClientRect().height) + 4}px` : 'calc(14px + var(--safe-bottom))';
  bar.style.top = place === 'top' && !page ? 'calc(8px + var(--safe-top))' : '';
}

export function ToastBar() {
  const t = useToast(), bar = useRef<HTMLDivElement>(null);
  // 记完一笔马上回到上一页的：等那一页换上来，再按它底下的按钮有多高放一次，不然会盖住按钮
  useLayoutEffect(() => {
    if (!t || !bar.current) return;
    put(bar.current, t.place);
    const again = setTimeout(() => { if (bar.current) put(bar.current, t.place); }, 60);
    return () => clearTimeout(again);
  }, [t]);
  // 收起的时候还要留着原来的字，不然会先变空再滑下去
  const last = useRef<Toast | null>(null);
  if (t) last.current = t;
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(hideToast, t.ms);
    return () => clearTimeout(timer);
  }, [t]);
  const m = t ?? last.current;
  return (
    <div ref={bar} className={'toast is-' + (m?.place ?? 'bottom') + (t ? ' is-on' : '')} role="status" aria-hidden={!t}>
      {m && (
        <>
          <div className="toast-row"><b>{m.title}</b>{m.undo && <button className="pressable" tabIndex={t ? 0 : -1} onClick={() => { m.undo?.(); hideToast(); }}>撤销</button>}</div>
          {m.note && (
            <div className="toast-row is-note">
              <span>{m.note.split('\n').map((x) => <span key={x} className="line"><Phrases text={x} /></span>)}</span>
              {m.action && <button className="pressable" tabIndex={t ? 0 : -1} onClick={() => { m.action?.run(); hideToast(); }}>{m.action.label}</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
