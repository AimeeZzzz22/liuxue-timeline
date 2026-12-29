import { forwardRef } from 'react';
import { fmtMD } from '../lib/dates';

/** 章：印泥的样子，边缘不整齐、局部没印上（滤镜定义在 index.html 里）。盖在票上时加 on-ticket，墨会叠印在底色上 */
export const Seal = forwardRef<SVGSVGElement, { text: string; date: string; size?: number; className?: string }>(function Seal({ text, date, size = 150, className = '' }, ref) {
  const long = text.length > 5;
  return (
    <svg ref={ref} className={'seal ' + className} width={size} height={size} viewBox="0 0 150 150" role="img" aria-label={`章：${text}`}>
      <g transform="rotate(-11 75 75)" fill="none" stroke="currentColor" filter="url(#ink)">
        <circle cx="75" cy="75" r="69" strokeWidth="5.5" />
        <circle cx="75" cy="75" r="60" strokeWidth="1.6" />
        <text x="75" y="49" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="3" fill="currentColor" stroke="none">留学路线</text>
        <text x="75" y="85" textAnchor="middle" fontSize={long ? 19 : 25} fontWeight="900" fill="currentColor" stroke="none">{text}</text>
        <text x="75" y="109" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor" stroke="none" style={{ fontFamily: 'var(--mono)' }}>{date.slice(0, 4)}.{fmtMD(date)}</text>
      </g>
    </svg>
  );
});
