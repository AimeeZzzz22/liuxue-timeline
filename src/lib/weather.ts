// 学校那边的天气，直接从美国国家气象局取（免费、公开，不用钥匙）。发过去的只有“哪一格”，没有孩子和爸妈的任何信息。
// 取不到就当没有这一块，别的照常。
export type Wx = 'sun' | 'part' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog';
export interface WxDay { date: string; hi?: number; lo?: number; wx: Wx }
export interface Forecast { at: number; days: WxDay[] }
export const WX_NAME: Record<Wx, string> = { sun: '晴', part: '多云', cloud: '阴', rain: '有雨', storm: '雷雨', snow: '下雪', fog: '有雾' };

/** 气象局写的英文短句，归成七种。下雨的可能不到三成的，不算下雨 */
export function kindOf(text: string, chance: number): Wx {
  const s = text.toLowerCase(), wet = chance >= 30;
  if (/snow|flurr|sleet|wintry|ice|freezing/.test(s) && wet) return 'snow';
  if (/thunder/.test(s) && wet) return 'storm';
  if (/rain|shower|drizzle/.test(s) && wet) return 'rain';
  if (/fog|haze|mist/.test(s)) return 'fog';
  if (/partly|mostly (sunny|clear)/.test(s)) return 'part';
  if (/cloud|overcast|snow|rain|shower|drizzle|thunder|flurr|sleet|ice/.test(s)) return 'cloud';
  return 'sun';
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
/** 外面来的东西，一项一项看过再用；有一项不像样，就当没取到 */
export function parseForecast(json: unknown, at: number): Forecast | null {
  const ps = isObj(json) && isObj(json.properties) ? json.properties.periods : undefined;
  if (!Array.isArray(ps)) return null;
  const days = new Map<string, WxDay>();
  for (const p of ps.slice(0, 16)) {
    if (!isObj(p) || typeof p.startTime !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}/.test(p.startTime) || typeof p.temperature !== 'number' || typeof p.shortForecast !== 'string') return null;
    const date = p.startTime.slice(0, 10), t = Math.round(p.temperatureUnit === 'F' ? ((p.temperature - 32) * 5) / 9 : p.temperature);
    if (t < -70 || t > 60) return null;
    const c = isObj(p.probabilityOfPrecipitation) && typeof p.probabilityOfPrecipitation.value === 'number' ? p.probabilityOfPrecipitation.value : 0, wx = kindOf(p.shortForecast, c), d = days.get(date);
    // 一天分白天和夜里两段。半夜那一小段（0 点到 6 点）不算新的一天
    if (p.isDaytime) days.set(date, { date, hi: t, lo: d?.lo, wx });
    else if (Number(p.startTime.slice(11, 13)) >= 12 || !d) days.set(date, { date, hi: d?.hi, lo: t, wx: d?.wx ?? wx });
  }
  const xs = [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  return xs.length ? { at, days: xs } : null;
}

const HOUR = 3600000, keyOf = (wx: string): string => `liuxue-timeline/wx/${wx}`;
function saved(wx: string): Forecast | null {
  try { const x = JSON.parse(localStorage.getItem(keyOf(wx)) ?? 'null') as Forecast | null; return x && typeof x.at === 'number' && Array.isArray(x.days) ? x : null; } catch { return null; }
}
/** 一小时内取过的直接用；取不到时，半天之内的旧的也还能用 */
export async function getForecast(wx: string, now: number = Date.now()): Promise<Forecast | null> {
  const old = saved(wx);
  if (old && now - old.at < HOUR && now >= old.at) return old;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(`https://api.weather.gov/gridpoints/${wx}/forecast?units=si`, { signal: stop.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    const f = r.ok ? parseForecast(await r.json(), now) : null;
    if (f) { try { localStorage.setItem(keyOf(wx), JSON.stringify(f)); } catch { /* 记不住就下次再取 */ } return f; }
  } catch { /* 连不上、太慢，都当没取到 */ } finally { clearTimeout(t); }
  return old && now - old.at < 12 * HOUR && now >= old.at ? old : null;
}

/** 从今天起的几天；那边已经过去的日子不要 */
export const fromToday = (f: Forecast, today: string): WxDay[] => f.days.filter((d) => d.date >= today).slice(0, 5);
/** 一句话：“多云，最高 8°”。到了晚上，气象局只报今晚的，就说最低。光写“8°”会让人以为是现在的温度 */
export const wxLine = (d: WxDay): string => `${WX_NAME[d.wx]}，${d.hi !== undefined ? `最高 ${d.hi}°` : `最低 ${d.lo}°`}`;
