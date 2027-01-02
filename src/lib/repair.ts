// 手机里存的资料，一项一项检查：坏掉的那一项拿掉，别的都留着。
// 平时不跑。只有资料读不出来、或者画面画不出来的时候才用它，免得检查得太严，反而把好的丢了。
import { MILESTONES } from '../content/milestones';
import { SCHOOLS } from '../content/schools';
import { STATIONS } from '../content/stations';
import { fromUTC, todayLocal, toUTC } from './dates';
import { STUDY_STATION, inferCurrent } from './progress';
import type { Profile } from './store';

type Obj = Record<string, unknown>;
type Ok = (v: unknown, k: string) => boolean;

const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const isText = (x: unknown): x is string => typeof x === 'string';
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
/** 真的有这一天：2027-02-30 不算 */
export const isDay = (x: unknown): x is string => {
  if (!isText(x) || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const t = toUTC(x);
  return Number.isFinite(t) && fromUTC(t) === x;
};
/** 空着的、没填的都行，填了就得是日子 */
const dayOrNone: Ok = (v) => v === undefined || v === null || v === '' || isDay(v);

export const EVENT_IDS = ['grad', 'trip', 'intern', 'study', 'move', 'change', 'lost', 'stem', 'apply', 'tax'];
export const GRAD_STATUS = ['todo', 'sent', 'interview', 'wait', 'admit', 'reject', 'miss'];
const LEVELS = ['ug', 'ms', 'phd'], AFTERS = ['work', 'study', 'unsure'], NEXTS = ['ms', 'phd'];

const isJob = (x: unknown): boolean => isObj(x) && isDay(x.start) && dayOrNone(x.end, 'end');
const textMap = (x: unknown): boolean => x === undefined || (isObj(x) && Object.values(x).every((v) => v === undefined || v === null || isText(v)));
const isEvent = (x: unknown): boolean => isObj(x) && isObj(x.a) && textMap(x.a) && isDay(x.on) && textMap(x.done) && textMap(x.later) && (x.jobs === undefined || (Array.isArray(x.jobs) && x.jobs.every(isJob)));
const isGrad = (x: unknown): boolean => isObj(x) && typeof x.id === 'number' && isText(x.school) && isText(x.program) && GRAD_STATUS.includes(String(x.status))
  && (x.pid === undefined || isText(x.pid)) && dayOrNone(x.due, '') && dayOrNone(x.sent, '') && dayOrNone(x.res, '');
const isStamp = (x: unknown): boolean => isObj(x) && typeof x.station === 'number' && isText(x.key) && isDay(x.date) && !!MILESTONES[x.station]?.some((m) => m.key === x.key);
const isPath = (x: unknown): boolean => isObj(x) && LEVELS.includes(String(x.level)) && AFTERS.includes(String(x.after)) && (x.next === undefined || NEXTS.includes(String(x.next)));

/** lost 是拿掉了哪几样，说给人听的 */
export interface Fixed { profile: Partial<Profile>; lost: string[] }

/** 连毕业日期都读不出来的，没法接着用，返回 null */
export function repair(raw: unknown, today: string = todayLocal()): Fixed | null {
  if (!isObj(raw) || !isDay(raw.programEnd)) return null;
  const out: Obj = { ...raw }, lost: string[] = [];
  const gone = (name: string): void => { if (!lost.includes(name)) lost.push(name); };
  const one = (k: string, name: string, ok: (v: unknown) => boolean): void => { if (out[k] !== undefined && !ok(out[k])) { delete out[k]; gone(name); } };
  /** 一串“键：值”，坏一个只去掉一个 */
  const map = (k: string, name: string, ok: Ok): void => {
    if (out[k] === undefined) return;
    if (!isObj(out[k])) { delete out[k]; gone(name); return; }
    const all = Object.entries(out[k] as Obj), good = all.filter(([a, v]) => ok(v, a));
    if (good.length !== all.length) { out[k] = Object.fromEntries(good); gone(name); }
  };
  const list = (k: string, name: string, ok: (v: unknown) => boolean): void => {
    if (out[k] === undefined) return;
    const all = out[k];
    if (!Array.isArray(all)) { delete out[k]; gone(name); return; }
    const good = all.filter(ok);
    if (good.length !== all.length) { out[k] = good; gone(name); }
  };

  one('path', '毕业后的打算', isPath);
  one('stem', '专业是不是 STEM', isBool);
  if (!isText(out.school) || !SCHOOLS[out.school]) { out.school = 'other'; gone('学校'); }
  if (!STATIONS.some((s) => s.id === out.current)) {
    const at = inferCurrent(raw.programEnd, today), study = isObj(out.path) && out.path.after === 'study';
    out.current = study && at >= 5 ? STUDY_STATION : at;
    gone('走到哪一站');
  }
  one('i20Issued', 'I-20 签发的日期', isDay);
  map('doneWhen', '走过的站是哪个月', (v) => isText(v) && /^\d{4}-\d{2}$/.test(v));
  map('took', '跳过了哪几站', isBool);
  map('checked', '勾过的材料', isBool);
  map('small', '小路线上的记录', isText);
  map('nag', '小路线上的记录', isText);
  list('stamps', '盖过的章', isStamp);
  one('share', '分享设置', (v) => isObj(v) && isBool(v.all) && isObj(v.items) && Object.values(v.items).every(isBool));
  one('sync', '发给爸妈的链接', (v) => isObj(v) && isText(v.owner) && (v.token === undefined || isText(v.token)));
  one('lastShared', '上一次发给爸妈是哪天', isDay);
  map('docs', '证件的日期', dayOrNone);
  list('jobs', '工作的日期', isJob);
  one('trip', '回国的日期', (v) => isObj(v) && dayOrNone(v.back, '') && (v.packed === undefined || isObj(v.packed)));
  one('app', 'OPT 申请的日期', (v) => isObj(v) && (v.kind === 'opt' || v.kind === 'stem') && isObj(v.steps) && Object.values(v.steps).every((d) => dayOrNone(d, '')));
  one('plan', '倒推的计划', (v) => isObj(v) && dayOrNone(v.start, ''));
  map('events', '我的计划里的一件事', (v, k) => EVENT_IDS.includes(k) && isEvent(v));
  one('calendar', '放进手机日历的记录', isText);
  list('grad', '读研的申请里的一所学校', isGrad);
  one('safe', '报平安', (v) => typeof v === 'number' && Number.isFinite(v));
  one('safePhoto', '报平安', isText);
  one('safeNote', '报平安', isText);
  for (const k of ['sound', 'demo', 'peek', 'askStem']) one(k, '几个开关', isBool);
  return { profile: out as Partial<Profile>, lost };
}

/** 还是打不开时，人自己选的：只留路线，别的都拿掉 */
export function onlyRoute(p: Partial<Profile>): Partial<Profile> {
  const { school, programEnd, stem, current, path, took, doneWhen, stamps, share, sync, lastShared, sound, demo } = p;
  return { school, programEnd, stem, current, path, took, doneWhen, stamps, share, sync, lastShared, sound, demo };
}
