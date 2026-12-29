import { fmtMD } from '../lib/dates';

/** 章。ghost 是还没盖上去的预览（灰色虚影）；fresh 是刚盖上去，会播一次落章动画 */
export function Seal({ text, date, size = 150, ghost = false, fresh = false }: { text: string; date: string; size?: number; ghost?: boolean; fresh?: boolean }) {
  const long = text.length > 5;
  return (
    <svg className={'seal' + (ghost ? ' is-ghost' : '') + (fresh ? ' is-fresh' : '')} width={size} height={size} viewBox="0 0 150 150" role="img" aria-label={`章：${text}`}>
      <g transform="rotate(-9 75 75)" fill="none" stroke="currentColor">
        <circle cx="75" cy="75" r="70" strokeWidth="5" />
        <circle cx="75" cy="75" r="61" strokeWidth="1.5" />
        <text x="75" y="48" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="3" fill="currentColor" stroke="none">留学路线</text>
        <text x="75" y="84" textAnchor="middle" fontSize={long ? 19 : 24} fontWeight="900" fill="currentColor" stroke="none">{text}</text>
        <text x="75" y="108" textAnchor="middle" fontSize="12" fontWeight="600" fill="currentColor" stroke="none" style={{ fontFamily: 'var(--mono)' }}>{date.slice(0, 4)}.{fmtMD(date)}</text>
      </g>
    </svg>
  );
}
