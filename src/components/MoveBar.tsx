// 换站之后，底下弹出的一条：说清楚到了哪一站，能撤销。点错了不要紧，所以换站之前不用再问一遍。
import { useEffect, useRef } from 'react';
import { hideMoveNote, setTook, useMoveNote, type MoveNote } from '../lib/move';

export function MoveBar() {
  const n = useMoveNote();
  // 收起的时候还要留着原来的字，不然会先变空再滑下去
  const last = useRef<MoveNote | null>(null);
  if (n) last.current = n;
  useEffect(() => {
    if (!n) return;
    const t = setTimeout(hideMoveNote, n.skipped.length ? 10000 : 6500);
    return () => clearTimeout(t);
  }, [n]);
  const m = n ?? last.current;
  const one = m?.skipped.length === 1 ? m.skipped[0] : null;
  return (
    <div className={'movebar is-' + (m?.place ?? 'bottom') + (n ? ' is-on' : '')} role="status" aria-hidden={!n}>
      {m && (
        <>
          <div className="movebar-row"><b>{m.title}</b><button className="pressable" tabIndex={n ? 0 : -1} onClick={m.undo}>撤销</button></div>
          {m.skipped.length > 0 && (
            <div className="movebar-row is-note">
              <span>路过的{m.skipped.map((s) => `“${s.name}”`).join('、')}先算跳过。{one ? '' : '走过的话，点那一站改。'}</span>
              {one && <button className="pressable" tabIndex={n ? 0 : -1} onClick={() => { setTook(one.id, true); hideMoveNote(); }}>其实走过</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
