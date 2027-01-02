// 学校那边的天：按那边的钟点变颜色，太阳、月亮走到哪也是按当天的日出日落算的。
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { skyAt, sunOf, type Place, type There } from '../lib/there';
import { fromToday, getForecast, givenUp, lastForecast, type Forecast, type Wx, type WxDay } from '../lib/weather';

export function Sky({ place, at, className = '', children }: { place: Place; at: There; className?: string; children: ReactNode }) {
  const sun = useMemo(() => sunOf(place, at.day), [place, at.day]), k = skyAt(at.h, sun);
  return (
    <div className={`sky ${className}`} style={{ background: k.bg, color: k.dark ? '#FFFFFF' : '#13294B' }}>
      <i className={'sky-disc' + (k.day ? ' is-sun' : '')} aria-hidden="true" style={{ left: `${74 + 15 * k.t}%`, top: `calc(${Math.round(92 - 46 * Math.sin(Math.PI * k.t))}px + var(--sky-top, 0px))` }} />
      {children}
    </div>
  );
}

/** wait：第一次，正在取；fail：这次没取到；off：这里没有天气，或者连着两次都没取到，不给它留位置 */
export interface WxNow { days: WxDay[]; state: 'ok' | 'wait' | 'fail' | 'off' }
/** 那边从今天起的几天。上次取到的先放上，再悄悄换成新的：不会先空着、取到了才冒出来把下面的顶下去 */
export function useWeather(place: Place | undefined, today: string | undefined): WxNow {
  const wx = place?.wx;
  const [s, setS] = useState<{ f: Forecast | null; state: WxNow['state'] }>(() => { const f = wx ? lastForecast(wx) : null; return { f, state: f ? 'ok' : !wx || givenUp(wx) ? 'off' : 'wait' }; });
  useEffect(() => {
    if (!wx || !today) return;
    let on = true;
    void getForecast(wx).then((f) => { if (on) setS((o) => (f ? { f, state: 'ok' } : o.f || o.state === 'off' ? o : { f: null, state: 'fail' })); });
    return () => { on = false; };
  }, [wx, today]);
  const days = s.f && today ? fromToday(s.f, today) : [];
  return { days, state: s.state === 'ok' && !days.length ? 'off' : s.state };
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
