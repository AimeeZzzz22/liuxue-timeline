// 学校那边的天：按那边的钟点变颜色，太阳、月亮走到哪也是按当天的日出日落算的。
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { skyAt, sunOf, type Place, type There } from '../lib/there';
import { fromToday, getForecast, type Wx, type WxDay } from '../lib/weather';

export function Sky({ place, at, className = '', onClick, label, children }: { place: Place; at: There; className?: string; onClick?: () => void; label?: string; children: ReactNode }) {
  const sun = useMemo(() => sunOf(place, at.day), [place, at.day]), k = skyAt(at.h, sun);
  const inner = (
    <>
      <i className={'sky-disc' + (k.day ? ' is-sun' : '')} aria-hidden="true" style={{ left: `${74 + 15 * k.t}%`, top: `calc(${Math.round(92 - 46 * Math.sin(Math.PI * k.t))}px + var(--sky-top, 0px))` }} />
      {children}
    </>
  );
  const props = { className: `sky ${className}`, style: { background: k.bg, color: k.dark ? '#FFFFFF' : '#13294B' } };
  return onClick ? <button {...props} onClick={onClick} aria-label={label}>{inner}</button> : <div {...props}>{inner}</div>;
}

/** 那边从今天起的几天。还没取到、取不到，都是空的 */
export function useWeather(place: Place | undefined, today: string | undefined): WxDay[] {
  const [days, setDays] = useState<WxDay[]>([]);
  const wx = place?.wx;
  useEffect(() => {
    if (!wx || !today) return;
    let on = true;
    void getForecast(wx).then((f) => { if (on) setDays(f ? fromToday(f, today) : []); });
    return () => { on = false; };
  }, [wx, today]);
  return days;
}

const CLOUD = 'M10 22a6 6 0 0 1 .5-12 8 8 0 0 1 15 1.5A5.3 5.3 0 0 1 25 22z';
export function WxIcon({ wx }: { wx: Wx }) {
  return (
    <svg aria-hidden="true" width="34" height="30" viewBox="0 0 34 30" fill="none" strokeLinecap="round">
      {wx === 'sun' && <circle cx="17" cy="15" r="9" fill="#FF8A3D" />}
      {wx === 'part' && <circle cx="24" cy="9" r="7" fill="#FF8A3D" />}
      {wx !== 'sun' && <path d={CLOUD} fill={wx === 'storm' ? '#6E8299' : '#9DB0C4'} />}
      {(wx === 'rain' || wx === 'storm') && <path d="M12 24.5l-1.400 3.800M18 24.5l-1.400 3.800M24 24.5l-1.400 3.800" stroke="#3F6FA8" strokeWidth="2" />}
      {wx === 'snow' && <path d="M11 26.500h.01M17 28h.01M23 26.500h.01" stroke="#5E87B8" strokeWidth="3.400" />}
      {wx === 'fog' && <path d="M8 25.500h18M12 28.500h12" stroke="#7D90A5" strokeWidth="2" />}
    </svg>
  );
}
