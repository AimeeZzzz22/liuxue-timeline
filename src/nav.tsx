// 页面切换。新页面从右边滑进来，返回时滑出去，和手机 app 的习惯一致。
// 同时写进浏览器历史，这样安卓的返回键和 iOS 的边缘右滑都能用。
import type { HelpId } from './content/help';
import type { FillKey } from './content/doit';
import type { CellKey } from './content/tax';
import type { DoId } from './lib/doit';
import type { Answers, EventId } from './lib/events';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type Route = { name: 'route' } | { name: 'detail'; id: number } | { name: 'setup' } | { name: 'share' } | { name: 'parent' } | { name: 'card'; station: number; key: string } | { name: 'pterm' } | { name: 'phelp'; id: HelpId } | { name: 'ptodo' } | { name: 'pline' } | { name: 'f8843' } | { name: 'f8843cell'; key: CellKey; /** 填完接着填下一格 */ run?: boolean } | { name: 'f8843send' } | { name: 'fica' } | { name: 'rumors' } | { name: 'welcome' }
  | { name: 'search'; q?: string } | { name: 'glossary'; parent?: boolean; focus?: string } | { name: 'docs' } | { name: 'unemployed' } | { name: 'report'; place: string } | { name: 'pstation'; id: number }
  | { name: 'do'; id: DoId; key: string; /** 还没放进计划的，带着刚才答的几句 */ a?: Answers } | { name: 'blank'; id: DoId; key: string; /** 一个一个问的几个空 */ run: FillKey[]; /** 重新填一遍：不带上次填的 */ fresh?: boolean; a?: Answers } | { name: 'shelf' }
  | { name: 'about'; parent?: boolean } | { name: 'apply'; kind: 'opt' | 'stem' } | { name: 'path' } | { name: 'grad' } | { name: 'gradpick'; /** 搜索里点进来的：滚到这一个 */ focus?: string } | { name: 'myplan' } | { name: 'event'; id: EventId; /** 回来补没看的证件 */ fill?: boolean } | { name: 'status'; parent?: boolean } | { name: 'account'; start?: 'in' | 'up' };

interface Entry { key: number; route: Route; leaving: boolean }
interface Nav { push: (r: Route) => void; back: () => void }

const Ctx = createContext<Nav>({ push: () => {}, back: () => {} });
/** 不在页面里的东西（录取时盖在最上面的那张票）要翻页时用 */
export const navNow: { push: Nav['push'] } = { push: () => {} };
export const useNav = () => useContext(Ctx);

/** 自己所在的这一层，现在是不是被别的页面盖住了 */
const CoveredCtx = createContext(false);
export const useCovered = () => useContext(CoveredCtx);
/** 返回之后会看到哪一页。root 是带底部导航的那一层 */
const BelowCtx = createContext<Route['name'] | 'root'>('root');
export const useBelow = () => useContext(BelowCtx);

export function Navigator({ root, render }: { root: ReactNode; render: (r: Route) => ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([]);
  const seq = useRef(1);
  const animateNextPop = useRef(false);
  // 手势返回时系统已经播过动画了：这时下面那层要立刻回到原位，不能再滑一次，否则看起来就是"抖一下"
  const [instant, setInstant] = useState(false);

  useEffect(() => {
    // 刷新后页面栈是空的，把历史里的深度也归零
    history.replaceState({ depth: 0 }, '');
    const onPop = (e: PopStateEvent) => {
      const depth = (e.state && typeof e.state.depth === 'number' ? e.state.depth : 0) as number;
      const animate = animateNextPop.current;
      animateNextPop.current = false;
      setInstant(!animate);
      setStack((cur) => {
        const live = cur.filter((x) => !x.leaving);
        if (depth >= live.length) return cur;
        // 手势返回时系统自己有动画，这里直接移除，免得动两次
        if (!animate) return live.slice(0, depth);
        return live.map((x, i) => (i >= depth ? { ...x, leaving: true } : x));
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const push = useCallback((route: Route) => {
    setInstant(false);
    setStack((cur) => {
      const live = cur.filter((x) => !x.leaving);
      history.pushState({ depth: live.length + 1 }, '');
      return [...live, { key: seq.current++, route, leaving: false }];
    });
  }, []);

  const back = useCallback(() => {
    animateNextPop.current = true;
    setInstant(false);
    history.back();
  }, []);

  const removeLeaving = useCallback((key: number) => {
    setStack((cur) => cur.filter((x) => x.key !== key));
  }, []);

  useEffect(() => { navNow.push = push; return () => { navNow.push = () => {}; }; }, [push]);

  const covered = stack.some((x) => !x.leaving);

  return (
    <Ctx.Provider value={{ push, back }}>
      <div className={'layer layer-root' + (covered ? ' is-covered' : '') + (instant ? ' is-instant' : '')} aria-hidden={covered}><CoveredCtx.Provider value={covered}>{root}</CoveredCtx.Provider></div>
      {stack.map((e, i) => {
        const above = stack.slice(i + 1).some((x) => !x.leaving);
        return (
          <div
            key={e.key}
            className={'layer layer-push' + (e.leaving ? ' is-leaving' : '') + (above ? ' is-covered' : '') + (instant ? ' is-instant' : '')}
            aria-hidden={above}
            onAnimationEnd={(ev) => {
              if (e.leaving && ev.target === ev.currentTarget) removeLeaving(e.key);
            }}
          >
            <CoveredCtx.Provider value={above}><BelowCtx.Provider value={stack[i - 1]?.route.name ?? 'root'}>{render(e.route)}</BelowCtx.Provider></CoveredCtx.Provider>
          </div>
        );
      })}
    </Ctx.Provider>
  );
}
