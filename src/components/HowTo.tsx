// 放到主屏幕的几步。左边画的就是要去点的那个图标，照着找。
import type { ReactNode } from 'react';
import { howTo, envNow, type Glyph, type Where } from '../lib/install';
import { Phrases } from './Phrases';

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const dot = { fill: 'currentColor', stroke: 'none' } as const;
const GLYPH: Record<Glyph, ReactNode> = {
  dots: <g {...dot}><circle cx="5" cy="12" r="2.100" /><circle cx="12" cy="12" r="2.100" /><circle cx="19" cy="12" r="2.100" /></g>,
  menu: <g {...dot}><circle cx="12" cy="5" r="2.100" /><circle cx="12" cy="12" r="2.100" /><circle cx="12" cy="19" r="2.100" /></g>,
  share: <g {...line}><path d="M8.500 10H7a2 2 0 0 0-2 2v6.500a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12a2 2 0 0 0-2-2h-1.500" /><path d="M12 14.500V3.500M8.500 6.800L12 3.300l3.500 3.500" /></g>,
  plus: <g {...line}><rect x="4" y="4" width="16" height="16" rx="4.500" /><path d="M12 8.500v7M8.500 12h7" /></g>,
  ok: <g {...line}><path d="M5 12.500l4.700 4.700L19 7.500" /></g>,
  out: <g {...line}><path d="M13.500 4.500H19.500V10.500M19 5l-8 8" /><path d="M10 6H7a2.500 2.500 0 0 0-2.500 2.500V17A2.500 2.500 0 0 0 7 19.500h8.500A2.500 2.500 0 0 0 18 17v-3" /></g>,
  carry: <g {...line}><rect x="8.500" y="8.500" width="11" height="11" rx="2.800" /><path d="M5.500 15.200A1.800 1.800 0 0 1 4.500 13.500V7A2.500 2.500 0 0 1 7 4.500h6.500a1.800 1.800 0 0 1 1.700 1" /></g>
};

export function HowTo({ where }: { where?: Where }) {
  return (
    <ol className="howto">
      {howTo(envNow(), where).map((s) => (
        <li key={s.t}>
          <span className="key" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24">{GLYPH[s.icon]}</svg></span>
          <span className="say-it"><b><Phrases text={s.t} /></b>{s.d && <small><Phrases text={s.d} /></small>}</span>
        </li>
      ))}
    </ol>
  );
}
