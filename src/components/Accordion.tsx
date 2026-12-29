import type { ReactNode } from 'react';

/** 可以展开的一条。同一时间只展开一条，由外面决定是哪条 */
export function Fold({ open, onToggle, head, children }: { open: boolean; onToggle: () => void; head: ReactNode; children: ReactNode }) {
  return (
    <div className={'card fold' + (open ? ' is-open' : '')}>
      <button className="fold-head pressable" aria-expanded={open} onClick={onToggle}>
        <span className="fold-title">{head}</span>
        <svg className="fold-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div className="fold-body" aria-hidden={!open}><div><div className="fold-inner">{children}</div></div></div>
    </div>
  );
}
