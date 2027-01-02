// 孩子那边几点了、天亮没亮、适不适合打电话。只按学校所在的城市算，不知道、也不显示孩子的位置。
import { fromUTC, toUTC } from './dates';

export interface Place { city: string; tz: string; lat: number; lon: number; /** 气象局的格子，比如 ILX/97,72 */ wx?: string }
/** h：几点，22.5 是晚上 10 点半；day：那边是哪一天 */
export interface There { h: number; day: string }
export const CHINA = 'Asia/Shanghai';

export function nowAt(tz: string, at: number): There {
  const p: Record<string, number> = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date(at))) p[x.type] = Number(x.value);
  // 有的浏览器把半夜 0 点写成 24 点
  return { h: (p.hour % 24) + p.minute / 60, day: fromUTC(Date.UTC(p.year, p.month - 1, p.day)) };
}
/** 比标准时间快多少分钟 */
function offset(tz: string, at: number): number {
  const x = nowAt(tz, at);
  return Math.round((toUTC(x.day) + x.h * 3600000 - Math.floor(at / 60000) * 60000) / 60000);
}
/** 国内比那边早几个小时：冬天 14，夏天 13 */
export const gapHours = (tz: string, at: number, here: string = CHINA): number => (offset(here, at) - offset(tz, at)) / 60;

/** 那一天的日出和日落，几点。用的是美国海洋和大气管理局公开的近似公式，差一两分钟 */
export function sunOf({ lat, lon, tz }: Place, day: string): { up: number; down: number } {
  const year = Number(day.slice(0, 4)), n = Math.round((toUTC(day) - Date.UTC(year, 0, 1)) / 86400000), g = (2 * Math.PI * n) / 365, rad = Math.PI / 180;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  const off = offset(tz, toUTC(day) + 18 * 3600000), at = (k: number) => (720 - 4 * (lon + k * ha) - eq + off) / 60;
  return { up: at(1), down: at(-1) };
}

export const hm = (h: number): string => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const partOf = (h: number): string => (h < 5 ? '凌晨' : h < 8 ? '清早' : h < 12 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : h < 23 ? '晚上' : '深夜');
/** “上午 8 点”“下午 1 点半” */
export const sayHour = (h: number): string => { const x = ((h % 24) + 24) % 24, n = Math.floor(x); return `${partOf(x)} ${n > 12 ? n - 12 : n} 点${x % 1 >= 0.5 ? '半' : ''}`; };
export const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export const weekOf = (day: string): string => WEEK[new Date(toUTC(day)).getUTCDay()];

/** 睡觉、白天忙着、晚上有空 */
export type Mood = 'sleep' | 'busy' | 'free';
export const moodOf = (h: number): Mood => (h < 8 || h >= 23 ? 'sleep' : h >= 18 ? 'free' : 'busy');
/** 白天在做什么：上课、上班，还是没有安排 */
export type Day = 'class' | 'work' | 'off';
export function doing(h: number, d: Day): string {
  if (h < 8) return '多半在睡觉。';
  if (h < 11) return d === 'class' ? '上午，多半有课。' : d === 'work' ? '上午，多半在上班。' : '上午没有课，可能还没起。';
  if (h < 18) return d === 'class' ? '下午，可能在上课或者自习。' : d === 'work' ? '白天，多半在上班。' : '白天，不上课。';
  return h < 23 ? '晚上，最容易聊上。' : '快睡了。';
}
/** 现在打电话合不合适，一句话 */
export const callNow = (h: number, d: Day): string => ({ sleep: h >= 23 ? '快睡了，明天再打' : '多半在睡觉，先别打', busy: d === 'off' ? (h < 11 ? '他可能还没起，先发条消息' : '可以打，他可能在外面') : d === 'work' ? '多半在上班，先发条消息' : '多半在上课，先发条消息', free: '现在打电话正合适' })[moodOf(h)];
/** “什么时候打电话合适？”的回答：国内几点到几点，对着那边晚上 6 点到 11 点 */
export const callWindow = (gap: number, here = '国内'): string => `${here}${sayHour(18 + gap)}到${sayHour(23 + gap)}`;

// ---------- 拖动条：爸妈这边的一圈 24 小时 ----------
/** 从“最合适”的那一刻开始绕一圈，正好三段：那边晚上有空 5 小时、睡觉 9 小时、白天 10 小时。从半夜开始画的话，白天会断成两截，有一截窄得写不下字 */
export const BANDS: readonly { mood: Mood; h: number }[] = [{ mood: 'free', h: 5 }, { mood: 'sleep', h: 9 }, { mood: 'busy', h: 10 }];
const wrap = (h: number): number => ((h % 24) + 24) % 24;
/** 拖动条最左边，是爸妈这边的几点 */
export const dialFrom = (gap: number): number => wrap(18 + gap);
/** 爸妈这边几点的时候，那边是几点 */
export const kidHour = (mine: number, gap: number): number => wrap(mine - gap);
/** 离最左边第 x 个小时，是爸妈这边的几点；反过来也算一下 */
export const dialHour = (x: number, gap: number): number => wrap(dialFrom(gap) + x);
export const dialAt = (mine: number, gap: number): number => wrap(mine - dialFrom(gap));
/** 和爸妈这边比，那边是前一天还是同一天 */
export const dayWord = (mine: number, gap: number): string => (mine - gap < 0 ? '前一天' : mine - gap >= 24 ? '后一天' : '同一天');
/** 每一段底下写的钟点：“8–13 点”。差半个小时的时区写不下，就只写从几点开始 */
export const bandSay = (from: number, h: number): string => (from % 1 ? `${hm(from)} 起` : `${from}–${wrap(from + h)} 点`);
/** 拖到那一刻，打电话合不合适 */
export const callThen = (h: number, d: Day): string => ({ sleep: h >= 23 ? '他快睡了，早一点打' : '他在睡觉，等等再打', free: '合适，打吧', busy: d === 'off' ? (h < 11 ? '他可能还没起，先发消息' : '也行，他可能在外面') : d === 'work' ? '他多半在上班，先发消息' : '他多半在上课，先发消息' })[moodOf(h)];

// ---------- 天色 ----------
type Rgb = [number, number, number];
const rgb = (s: string): Rgb => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as Rgb;
/** 从半夜到半夜，按“离日出、日落多远”排；中间的时候两种颜色慢慢过渡。天亮和天黑那一刻直接换过去：慢慢换的话，有一刻钟上面的字看不清 */
function skyStops(up: number, down: number): [number, string, string][] {
  const dawn = up - 0.1, dusk = down - 0.3;
  return [[0, '0B1730', '16294A'], [up - 2.2, '14264A', '2B4270'], [dawn, '3A4C80', '9A6668'], [dawn, '86AEDD', 'F5DCC3'], [up + 1.8, '9CC6F2', 'E2EFFC'], [down - 2.1, '94C1F0', 'E6F1FC'], [dusk, '8FB0DE', 'F7D3AA'], [dusk, '43568C', 'A8604A'], [down + 1.6, '1F3159', '4B5684'], [down + 3.4, '12223F', '22365E'], [24, '0B1730', '16294A']];
}
/** dark：天黑着，字用白的 */
export function skyAt(h: number, sun: { up: number; down: number }): { bg: string; dark: boolean; day: boolean; /** 太阳或月亮走到哪了，0 到 1 */ t: number } {
  const s = skyStops(sun.up, sun.down).filter((x, i, a) => i === 0 || i === a.length - 1 || (x[0] > 0 && x[0] < 24));
  let i = 0;
  while (i < s.length - 2 && h >= s[i + 1][0]) i++;
  const a = s[i], b = s[i + 1], p = (h - a[0]) / (b[0] - a[0] || 1), c = (k: 1 | 2): string => { const x = rgb(a[k]), y = rgb(b[k]); return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * p)).join(',')})`; };
  const day = h >= sun.up && h < sun.down, night = 24 - sun.down + sun.up;
  return { bg: `linear-gradient(180deg, ${c(1)}, ${c(2)})`, dark: h < sun.up - 0.1 || h >= sun.down - 0.3, day, t: day ? (h - sun.up) / (sun.down - sun.up) : ((h - sun.down + 24) % 24) / night };
}
