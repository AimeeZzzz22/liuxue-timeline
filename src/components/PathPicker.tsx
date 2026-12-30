// 选路线：一条线往下长，到路口分叉。选一个，它滑到中线上变成一站；没选的退到两边的雾里（点它可以换）。
// 正在选的路口和刚选完的那一站是大的，更早的缩小。
import { useLayoutEffect, useRef, useState } from 'react';
import { pathRows, pickPath, type PathAnswers } from '../lib/path';
import { haptic } from '../lib/sound';

const r1 = (n: number) => Math.round(n * 10) / 10;

export function PathPicker({ value, onChange }: { value: PathAnswers; onChange: (a: PathAnswers) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(342);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth || 342);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = pathRows(value);
  let last = -1;
  rows.forEach((r, i) => { if (value[r.key]) last = i; });
  const MID = W / 2;

  return (
    <div className="pp" ref={box}>
      <i className="pp-dot" aria-hidden="true" />
      {rows.map((r, ri) => {
        const n = r.opts.length, chosen = value[r.key], big = !chosen || ri === last;
        // 两个选项的路口：没选之前按钮宽一些；选了之后和三个选项的一样宽，雾里的那个才不会压到选中的
        const cw = big ? (n === 2 && !chosen ? Math.min(150, (W - 24) / 2) : (W - 16) / 3) : Math.min(92, (W - 16) / 3);
        const H = big ? 46 : 22;
        let side = 0;
        const items = r.opts.map((o, i) => {
          const cx = n === 3 ? [cw / 2, MID, W - cw / 2][i] : i === 0 ? cw / 2 : W - cw / 2;
          const picked = chosen === o.id, fog = !!chosen && !picked;
          let target = cx;
          if (picked) target = MID;
          else if (fog && n === 3) { target = side === 0 ? cw / 2 : W - cw / 2; side++; }
          const dx = target - MID;
          return { o, picked, fog, tx: r1(target - cx), len: picked ? H : r1(Math.hypot(dx, H)), ang: picked ? 90 : r1((Math.atan2(H, dx) * 180) / Math.PI) };
        });
        return (
          <div className={'pp-row' + (big ? ' is-big' : '')} key={r.key}>
            <i className="pp-stem" aria-hidden="true" />
            <span className="pp-q">{r.q}</span>
            <div className="pp-fan" aria-hidden="true">
              {items.map((x) => <i key={x.o.id} className={'pp-line' + (x.picked ? ' is-on' : x.fog ? ' is-fog' : '')} style={{ width: x.len, transform: `rotate(${x.ang}deg)` }} />)}
            </div>
            <div className="pp-opts" role="radiogroup" aria-label={r.q}>
              {items.map((x) => (
                <button
                  key={x.o.id} role="radio" aria-checked={x.picked}
                  aria-label={x.o.label + (x.fog ? '，没选，点一下换成这个' : '')}
                  className={'pp-opt' + (x.picked ? ' is-on' : x.fog ? ' is-fog' : '')}
                  style={{ width: r1(cw), transform: `translateX(${x.tx}px) scale(${x.fog ? 0.8 : 1})` }}
                  onClick={() => { haptic(); onChange(pickPath(value, r.key, x.o.id)); }}
                >
                  <b>{x.o.label}</b><small>{x.o.hint}</small>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
