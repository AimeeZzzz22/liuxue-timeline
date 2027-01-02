// 每一站里的小路线：走到第几步、每一步写什么、办完一步要改哪些资料。全部是纯函数，不碰界面和存储。
// 办 OPT、延期、实习、升学这几站，和“最近有什么事”里的计划是同一份记录：在哪边点都一样，到日子也会来问。
// 每一步的文字在 content/small.ts，这里把日子算进去。
import { FINISH, SMALL, type SmallText } from '../content/small';
import { schoolById } from '../content/schools';
import { type Station } from '../content/stations';
import type { AppKind, StepKey } from './apply';
import { addDays, daysBetween, fmtShortCN, toUTC } from './dates';
import { EVENTS, activeEvents, addEvent, appSteps, baseJobs, doneOf, fmtDay, jobsOf, later, markStep, openJob, removeEvent, sooner, unmarkStep, type Answers, type EventId, type Step } from './events';
import { STUDY_STATION, isGrad, moveTo, visibleStations } from './progress';
import type { Profile } from './store';
import { onOpt } from './tools';
import type { Route } from '../nav';

/** 点了以后还要多问一句：签发日、哪天、卡上的日子、哪天开始实习、去哪读 */
export type More = 'issue' | 'day' | 'card' | 'begin' | 'where';
export interface SmallLink { label: string; to?: Route; /** 找到实习了：换到 CPT 那一站 */ intern?: boolean }

export interface SmallStep {
  key: string;
  now: string;
  did: string;
  yes: string;
  note: string;
  /** 右边那几个字：办完的写哪天，还没到的写大概什么时候 */
  when: string;
  /** 等别人的，或者还不急的：按钮不抢眼 */
  wait?: boolean;
  /** 最后期限快到了，或者已经过了 */
  hot?: boolean;
  /** 现在还不到时候：只有说明，没有按钮 */
  off?: boolean;
  /** 不能直接跳到这一步 */
  lock?: boolean;
  /** 不是在这里记的（日子自己过去了、别的工具里填的）：不能在这里退回 */
  fixed?: boolean;
  /** 办完了：哪天。空字符串是办完了，但不知道哪天 */
  done?: string;
  seal?: string;
  more?: More;
  /** 计划里对应的那一步 */
  ev?: { id: EventId; key: string };
  /** 另一种结果：没抽中 */
  no?: string;
  links?: SmallLink[];
  /** 到了哪天，首页最上面来问一句 */
  ask?: { on: string; q: string; no: string; again: number };
}

export interface SmallRoute {
  id: number;
  steps: SmallStep[];
  /** 现在是第几步，从 0 数起。等于 steps.length 就是都走完了 */
  at: number;
  next: { id?: number; name: string; last?: boolean };
}

// ---------- 读：现在走到哪 ----------

const uiuc = (p: Profile): boolean => p.school === 'uiuc';
const mark = (p: Profile, id: number, key: string): string | undefined => p.small?.[`${id}.${key}`];
const textOf = (p: Profile, x: SmallText): string => (uiuc(p) ? (isGrad(p) ? x.grad : undefined) ?? x.uiuc ?? x.note : x.note);
/** 以前首页那三条待办勾过的，算办过 */
const ticked = (p: Profile, id: number, x: SmallText): string | undefined => (x.old !== undefined && p.checked[`${id}-${x.old}`] ? '' : undefined);

function base(p: Profile, id: number, keys?: string[]): SmallStep[] {
  const xs = keys ? keys.map((k) => SMALL[id].find((x) => x.key === k)!) : SMALL[id] ?? [];
  return xs.map((x) => ({ key: x.key, now: x.now, did: x.did, yes: x.yes, note: textOf(p, x), when: x.w ?? '', wait: x.wait, seal: x.seal, done: mark(p, id, x.key) ?? ticked(p, id, x) }));
}

/** 办完的那天怎么写。快一年的只写年月，写“5 月 16 日”会看成就是今年 */
const dayText = (d: string, today: string): string => (d === today ? '今天' : Math.abs(daysBetween(d, today)) < 300 ? fmtShortCN(d) : `${Number(d.slice(0, 4))} 年 ${Number(d.slice(5, 7))} 月`);

/** 下一大站。实习是岔路：找到了才走，平时直接往毕业以后的那一站 */
export function nextBig(p: Profile, id: number): SmallRoute['next'] {
  const list = visibleStations(p), i = list.findIndex((s) => s.id === id);
  const s = i < 0 ? undefined : list.slice(i + 1).find((x) => !(id === 3 && x.id === 4));
  return s ? { id: s.id, name: s.name } : { name: FINISH[id]?.name ?? '这条路走完了', last: true };
}

export function smallRoute(p: Profile, today: string, id: number = p.current): SmallRoute {
  const xs = id === 3 ? termSteps(p, today) : id === 4 ? cptSteps(p, today) : id === 5 || id === 7 ? appRoute(p, id, today) : id === 6 ? workSteps(p, today) : id === 8 ? h1bSteps(p, today) : id === STUDY_STATION ? studySteps(p, today) : base(p, id);
  // 后面的办完了，前面的自然也办完了
  let last = -1;
  xs.forEach((x, i) => { if (x.done !== undefined) last = i; });
  const steps = xs.map((x, i) => {
    if (i > last) return x;
    const done = x.done ?? '';
    return { ...x, done, when: done ? dayText(done, today) : x.fixed ? x.when : '' };
  });
  return { id, steps, at: last + 1, next: nextBig(p, id) };
}

/** 走完了几小步、一共几小步：分享给爸妈的就是这两个数 */
export function smallCount(p: Profile, today: string): [number, number] {
  const r = smallRoute(p, today);
  return [r.at, r.steps.length];
}

// ---------- 第 3 站：一个学期一个学期 ----------

/** f2026 是 2026 年秋季，s2027 是 2027 年春季 */
type TermKey = string;
const yearOf = (k: TermKey): number => Number(k.slice(1));
/** 哪一学年：2026 年秋和 2027 年春都是 2026 */
const ayOf = (k: TermKey): number => (k[0] === 'f' ? yearOf(k) : yearOf(k) - 1);
const nextTerm = (k: TermKey): TermKey => (k[0] === 'f' ? `s${yearOf(k) + 1}` : `f${yearOf(k)}`);
const order = (k: TermKey): number => yearOf(k) * 2 + (k[0] === 'f' ? 1 : 0);

/** 学校的校历收进来了，就用准的日子；没有的按一般的月份，界面上也只说到月 */
function termDates(p: Profile, k: TermKey): { start: string; end: string; exact: boolean } {
  const t = schoolById(p.school).terms?.[k], y = yearOf(k);
  if (t) return { ...t, exact: true };
  return k[0] === 'f' ? { start: `${y}-08-24`, end: `${y}-12-17`, exact: false } : { start: `${y}-01-19`, end: `${y}-05-13`, exact: false };
}

/** 毕业那天落在哪个学期。8 月中之前毕业的，算春季那一届 */
function lastTerm(end: string): TermKey {
  const y = Number(end.slice(0, 4)), md = end.slice(5);
  return md <= '01-20' ? `f${y - 1}` : md <= '08-20' ? `s${y}` : `f${y}`;
}

const GRADES = ['大一', '大二', '大三', '大四', '大五', '大六'];

interface Terms { keys: TermKey[]; cur: TermKey; last: TermKey; start: number; ug: boolean }
/** 从哪学期读到哪学期、现在是哪学期。考完了还没点“读完了”的，还停在这学期；下学期开学了就自己往前走 */
function termsOf(p: Profile, today: string): Terms {
  const last = lastTerm(p.programEnd), endAy = ayOf(last), ug = !isGrad(p);
  const over = (k: TermKey): boolean => mark(p, 3, k) !== undefined || toUTC(today) >= toUTC(termDates(p, nextTerm(k)).start);
  let cur: TermKey = `f${endAy - 8}`;
  while (order(cur) < order(last) && over(cur)) cur = nextTerm(cur);
  // 报到是哪个月记过、而且说得通的，按它算；没有的话，本科按四年往回推，硕士博士只从这一学年写起
  const on = p.doneWhen[2] ?? p.doneWhen[1], ay = on ? Number(on.slice(0, 4)) - (Number(on.slice(5, 7)) >= 6 ? 0 : 1) : undefined;
  const good = ay !== undefined && ay <= ayOf(cur) && endAy - ay >= (ug ? 2 : 0) && endAy - ay <= 6;
  const start = good ? ay! : ug ? endAy - 3 : ayOf(cur);
  if (ayOf(cur) < start) cur = `f${start}`;
  const keys: TermKey[] = [];
  for (let k: TermKey = `f${start}`; order(k) <= order(last); k = nextTerm(k)) keys.push(k);
  return { keys, cur, last, start, ug };
}

/** 一个学期叫什么：本科写大几，硕士博士读几年不一定，写哪年哪学期 */
const termName = (t: Terms, k: TermKey): string => (t.ug ? `${GRADES[ayOf(k) - t.start] ?? '大六'}${k[0] === 'f' ? '上学期' : '下学期'}` : `${yearOf(k)} 年${k[0] === 'f' ? '秋季' : '春季'}学期`);

function termSteps(p: Profile, today: string): SmallStep[] {
  const t = termsOf(p, today), ay = ayOf(t.cur), out: SmallStep[] = [], cr = creditsOf(p);
  for (let y = t.start; y <= ayOf(t.last); y++) {
    const ks = t.keys.filter((k) => ayOf(k) === y);
    if (y === ay || ks.length === 1) { ks.forEach((k) => out.push(termStep(p, t, k, today))); continue; }
    // 不是现在这一学年的，一年写一行
    const past = y < ay, name = t.ug ? GRADES[y - t.start] ?? '大六' : `${y}–${String(y + 1).slice(2)} 学年`;
    out.push({ key: `y${y}`, now: name, did: `${name}读完了`, yes: '', note: `每学期都要读满${cr}。`, when: past ? `${y + 1} 年 5 月` : t.ug ? `${y}–${String(y + 1).slice(2)} 学年` : '', done: past ? '' : undefined, fixed: past, lock: true });
  }
  return out;
}

/** 读满多少学分。前面接“读满”“注册满” */
const creditsOf = (p: Profile): string => (uiuc(p) ? (isGrad(p) ? ' 8 学分' : ' 12 学分') : '全日制的学分');
const month = (d: string): string => `${Number(d.slice(5, 7))} 月`;

function termStep(p: Profile, t: Terms, k: TermKey, today: string): SmallStep {
  const d = termDates(p, k), name = termName(t, k), cr = creditsOf(p), n = (x: string): number => daysBetween(today, x);
  const own = mark(p, 3, k), late = order(k) < order(t.cur), passed = late || own !== undefined;
  const x: SmallStep = {
    key: k, now: name, did: `${name}读完了`, yes: '读完了', seal: 'semester', lock: true, note: `要读满${cr}。`,
    when: passed ? (d.exact ? dayText(d.end, today) : `${n(d.end) < -300 ? `${d.end.slice(0, 4)} 年 ` : ''}${month(d.end)}`) : `${month(d.start)}到 ${month(d.end)}`,
    done: own ?? (late ? '' : undefined), fixed: passed && own === undefined
  };
  if (passed || k !== t.cur) return x;
  const opens = `${d.exact ? fmtShortCN(d.start) : month(d.start)}开学，先注册满${cr}。`, links = lifeLinks(p, today);
  if (k === t.last) return { ...x, ...leaving(p, today, n(d.start) > 0 ? opens : ''), links };
  const next = termName(t, nextTerm(k)).replace(/^(?=\d)/, ' '), b = (schoolById(p.school).breaks ?? []).find((y) => y.go && n(y.go) > 0 && n(y.go) <= 120 && toUTC(y.go) <= toUTC(d.end));
  const trip = b ? `${b.name}要出境的话，先看一眼旅行签字。` : '';
  if (n(d.start) > 0) return { ...x, note: opens + trip, off: true, links };
  if (n(d.end) > 14) return { ...x, note: `要读满${cr}。想退课，先问学校，批了再退。${trip}`, off: true, links };
  return { ...x, note: n(d.end) >= 0 ? `快考完了。考完点一下，走到${next}。` : `${d.exact ? `${fmtShortCN(d.end)}考完了` : '这学期该读完了'}。点一下，走到${next}。`, links };
}

/** 最后一个学期：不用等读完才往前走。OPT 毕业前 90 天就能交，等到读完就晚了 */
function leaving(p: Profile, today: string, opens: string): Partial<SmallStep> {
  const day = (d: string): string => fmtDay(d, today), E = addDays(p.programEnd, -90), L = addDays(p.programEnd, 60);
  if (p.path?.after === 'study') {
    const won = (p.grad ?? []).some((x) => x.status === 'admit') || ['stay', 'move'].includes(p.events?.study?.a.where ?? '');
    return { key: 'go', yes: '录取了', seal: undefined, wait: !won, note: won ? '录取了，可以开始办换 I-20 的手续了。' : `${opens}拿到下一个学位的录取，点一下，接着办换 I-20 的手续。`, more: undefined };
  }
  const from = optFrom(p, today), open = toUTC(from) <= toUTC(today), over = toUTC(L) < toUTC(today);
  const note = over ? `OPT 最晚 ${day(L)}递交，已经过了。还没交的话，马上联系学校。`
    : open ? `可以去办 OPT 了，不用等到读完。${toUTC(E) > toUTC(today) ? `${day(E)}起能交` : '现在就能交'}，最晚 ${day(L)}。`
    : `${opens}OPT 最早 ${day(E)}能交，${day(from)}左右来叫你。`;
  return { key: 'go', yes: '开始办 OPT 了', seal: undefined, wait: !open, hot: over, note, ask: p.events?.grad ? undefined : { on: from, q: '可以去办 OPT 了，开始了吗？', no: '还没', again: 7 } };
}

/** 哪天去向学校要 OPT 的新 I-20：按想上班的日子排过的，用排好的；没排过的，能交之前两周。太早了 30 天会先过完 */
function optFrom(p: Profile, today: string): string {
  const s = p.events?.grad, x = s?.a.want && s.a.want !== 'none' ? EVENTS.grad.outcome({ p, today }, s.a, s).steps.find((y) => y.key === 'asked' && y.done === undefined)?.date : undefined;
  return x ?? addDays(p.programEnd, -104);
}

/** 在读的时候随时会发生的几件事：点了就去办 */
function lifeLinks(p: Profile, today: string): SmallLink[] {
  return [...(toUTC(today) < toUTC(p.programEnd) ? [{ label: '找到实习了', intern: true }] : []), { label: '要回国', to: { name: 'event', id: 'trip' } }, { label: '搬家了', to: { name: 'event', id: 'move' } }];
}

// ---------- 第 4 站：CPT 实习 ----------

function cptSteps(p: Profile, today: string): SmallStep[] {
  const s = p.events?.intern, S = s?.a.start && s.a.start !== 'tbd' ? s.a.start : undefined, day = (d: string): string => fmtDay(d, today);
  return base(p, 4).map((x): SmallStep => {
    if (x.key === 'offer') return { ...x, done: x.done ?? (s ? '' : undefined), more: 'begin' };
    if (x.key === 'work') {
      const early = !!S && toUTC(S) > toUTC(today);
      return { ...x, off: early, note: `${early ? `${day(S!)}开始。` : ''}${x.note}`, when: S ? day(S) : x.when };
    }
    const y: SmallStep = { ...x, done: s?.done?.[x.key] ?? x.done, ev: { id: 'intern', key: x.key } };
    if (x.key !== 'cpt' || !S) return y;
    const by = addDays(S, -14), late = toUTC(by) <= toUTC(today);
    return { ...y, hot: late, when: late ? '尽快' : `${day(by)}前`, note: `${late ? `${day(S)}上班，有点赶，今天就去交。` : `${day(S)}上班，最晚 ${day(by)}交。`}${x.note}` };
  });
}

// ---------- 第 5 站申请 OPT、第 7 站延期：和“我要毕业了”“我想延期 OPT”是同一份记录 ----------

const APP: Record<5 | 7, { kind: AppKind; ev: EventId; a: Answers }> = { 5: { kind: 'opt', ev: 'grad', a: {} }, 7: { kind: 'stem', ev: 'stem', a: { ev: 'ok' } } };

function appRoute(p: Profile, id: 5 | 7, today: string): SmallStep[] {
  const { kind, ev } = APP[id], opt = id === 5, s = appSteps(p, kind), sv = p.events?.[ev], fast = opt && sv?.a.premium === 'yes';
  const day = (d: string): string => fmtDay(d, today), passed = (d: string): boolean => toUTC(d) <= toUTC(today), left = (d: string): number => daysBetween(today, d);
  // D：毕业那天，或者现在这张卡到期那天。没填过就不写日子
  const D = opt ? p.programEnd : p.docs?.eadEnd, E = D && addDays(D, -90), L = D && (opt ? addDays(D, 60) : D);
  const limit = s.i20 ? (L ? sooner(addDays(s.i20, opt ? 30 : 60), L) : addDays(s.i20, 60)) : undefined;
  // 放进计划的才会到日子来问，没放进去就不能这么说
  const soon = (from: string | undefined, d: number, tail = '左右'): string => (from && sv && !passed(addDays(from, d)) ? `${day(addDays(from, d))}${tail}来问你` : '');
  const gone = L && toUTC(L) < toUTC(today);
  return base(p, id).map((x): SmallStep => {
    if (x.key === 'i983') return x;
    const k = x.key as StepKey, got = doneOf(s, k), y: SmallStep = { ...x, done: got || (x.done ?? got), ev: { id: ev, key: k }, more: k === 'i20' ? 'issue' : k === 'filed' ? 'day' : k === 'card' ? 'card' : undefined };
    if (gone && (k === 'asked' || k === 'filed' || k === 'i20')) return { ...y, hot: true, note: `${opt ? `最晚 ${day(L)}递交` : `EAD ${day(L)}到期`}，已经过了。还没交的话，马上联系学校。` };
    if (k === 'asked') {
      const from = opt ? optFrom(p, today) : E && addDays(E, -21);
      return from && !passed(from) ? { ...y, wait: true, note: opt ? `别太早，${day(from)}左右去要正好：新 I-20 签发以后，30 天内就要交 I-765。` : `还早，${day(from)}左右去要正好。${x.note}` } : y;
    }
    if (k === 'i20') { const t = soon(s.asked, 7); return t ? { ...y, note: `${x.note}${t}。` } : y; }
    if (k === 'filed') {
      const open = E && !passed(E) ? `最早 ${day(E)}能交。` : '';
      if (!limit) return { ...y, note: open + x.note };
      if (left(limit) < 0) return { ...y, hot: true, note: `新 I-20 签发已经过了 ${opt ? 30 : 60} 天。先联系学校，多半要重新出一份。` };
      if (E && toUTC(limit) < toUTC(E)) return { ...y, hot: true, note: `最早 ${day(E)}才能交，可 ${opt ? 30 : 60} 天到那时已经过了。先问学校要不要重新出 I-20。` };
      return { ...y, hot: left(limit) <= 7, when: `最晚 ${day(limit)}`, note: open + (opt ? `网上交，470 美元。新 I-20 签发后 30 天内要到，最晚 ${day(limit)}。` : `拿到新 I-20 后 60 天内，而且要在 EAD 到期之前，最晚 ${day(limit)}。`) };
    }
    const waited = s.filed ? Math.max(0, daysBetween(s.filed, today)) : 0;
    if (k === 'receipt') { const t = soon(s.filed, 21); return { ...y, note: waited >= 21 ? `已经 ${waited} 天了，一般两三周就到。查一下邮箱和 USCIS 账号。` : t ? `一般两三周。${t}，现在不用做什么。` : x.note }; }
    if (k === 'approved') {
      const t = soon(s.filed, fast ? 30 : 90, '起'), lead = fast ? '加急的，30 个工作日内出结果。' : x.note;
      return { ...y, note: waited >= (fast ? 45 : 90) ? `已经等了 ${waited} 天。最近普遍偏慢，不等于出了问题，可以用收据上的号码在 USCIS 网站查。${opt ? '' : x.note}` : t ? `${lead}${t}。` : lead };
    }
    const t = soon(s.approved, 10);
    return t ? { ...y, note: `${x.note}${t}。` } : y;
  });
}

// ---------- 第 6 站：OPT 第一年 ----------

function workSteps(p: Profile, today: string): SmallStep[] {
  const lost = activeEvents(p, today).some((x) => x.id === 'lost' && !x.over), ch = p.events?.change;
  const jobs = jobsOf(p), day = (d: string): string => fmtDay(d, today), D = p.docs?.eadEnd, on = p.docs?.eadStart;
  const began = jobs.map((j) => j.start).filter((d) => toUTC(d) <= toUTC(today)).sort()[0], ahead = openJob(jobs)?.start, y = Number(today.slice(0, 4)) + (today.slice(5) > '03-31' ? 1 : 0);
  return base(p, 6, ['offer', 'start', 'report', p.stem ? 'ext' : 'h1b']).map((x): SmallStep => {
    // 现在没工作：从头找起，之前那份走过的几步不算
    if (lost && x.key !== 'ext' && x.key !== 'h1b') return { ...x, done: undefined, more: x.key === 'start' ? 'day' : undefined };
    if (x.key === 'offer') return { ...x, done: x.done ?? (jobs.length ? '' : undefined), fixed: x.done === undefined && jobs.length > 0 };
    if (x.key === 'start') {
      const note = ahead && toUTC(ahead) > toUTC(today) ? `${day(ahead)}第一天。${x.note}` : on && toUTC(on) > toUTC(today) ? `卡上的开始日期是 ${day(on)}，从那天起才能上班。` : x.note;
      return { ...x, done: x.done ?? began, fixed: x.done === undefined && !!began, note, more: 'day', when: ahead && toUTC(ahead) > toUTC(today) ? day(ahead) : x.when };
    }
    if (x.key === 'report') {
      const from = ch?.a.start || mark(p, 6, 'start') || began, by = from ? addDays(from, 10) : undefined, late = !!by && toUTC(by) < toUTC(today), fresh = !!by && daysBetween(by, today) < 60;
      return { ...x, done: ch ? ch.done?.report : x.done, ev: ch ? { id: 'change', key: 'report' } : undefined, hot: late && fresh, note: by && fresh ? `${late ? `最晚是 ${day(by)}，已经过了，今天就去报。` : `最晚 ${day(by)}。`}${x.note}` : x.note };
    }
    if (x.key === 'ext') return D ? { ...x, when: `${day(addDays(D, -90))}起`, note: `EAD ${day(D)}到期，${day(addDays(D, -90))}起能交延期。先问公司加没加入 E-Verify。`, wait: daysBetween(today, D) > 150, ask: { on: addDays(D, -120), q: 'EAD 快到期了，和公司谈好延期了吗？', no: '还没', again: 7 } } : x;
    return { ...x, ask: { on: `${y}-01-10`, q: '3 月要登记 H-1B 抽签，公司答应帮你抽了吗？', no: '还没', again: 7 } };
  });
}

// ---------- 第 8 站：H-1B ----------

function h1bSteps(p: Profile, today: string): SmallStep[] {
  const reg = mark(p, 8, 'reg'), miss = mark(p, 8, 'miss'), Y = Number(today.slice(0, 4)), D = p.docs?.eadEnd;
  // 登记在 3 月：今年的过了，等的就是明年的。没抽中之后，等的也是明年的
  const missed = miss ? Number(miss.slice(0, 4)) + 1 : 0, y = Math.max(missed, reg ? Number(reg.slice(0, 4)) : Y + (today.slice(5) > (reg === undefined ? '03-31' : '06-30') ? 1 : 0));
  const chance = !D ? 'EAD 还没到期的话，明年 3 月可以再登记。' : toUTC(D) >= toUTC(`${y}-03-01`) ? 'EAD 到期之前，还赶得上下一次登记。' : `EAD ${fmtDay(D, today)}到期，赶不上下一次登记。早点想别的路，比如接着读书。`;
  return base(p, 8).map((x): SmallStep => {
    if (x.key === 'ask') return { ...x, done: x.done ?? mark(p, 6, 'h1b') };
    if (x.key === 'reg') return { ...x, when: y > Y ? `${y} 年 3 月` : x.when, note: miss !== undefined && reg === undefined ? `上一次没抽中。${chance}` : x.note, ask: { on: `${y}-03-20`, q: '公司帮你登记 H-1B 抽签了吗？', no: '还没', again: 4 } };
    if (x.key === 'sel') return { ...x, no: '没抽中', when: y > Y ? `${y} 年 3 月底` : x.when, ask: { on: `${y}-04-01`, q: 'H-1B 抽签有结果了吗？', no: '还没出', again: 5 } };
    return x;
  });
}

// ---------- 第 9 站：接着读书 ----------

function studySteps(p: Profile, today: string): SmallStep[] {
  const s = p.events?.study, w = s?.a.where, where = w === 'stay' || w === 'move' ? w : undefined, grad = p.grad ?? [], won = grad.find((x) => x.status === 'admit');
  const L = addDays(onOpt(p) && p.docs?.eadEnd ? p.docs.eadEnd : p.programEnd, 60), late = toUTC(L) < toUTC(today), day = (d: string): string => fmtDay(d, today);
  return base(p, 9, where === 'move' ? ['admit', 'where', 'out', 'newi20', 'report'] : ['admit', 'where', 'new', 'begin']).map((x): SmallStep => {
    if (x.key === 'admit') {
      const here = won ? won.res ?? '' : where ? '' : undefined;
      return { ...x, done: x.done ?? here, fixed: x.done === undefined && here !== undefined, note: grad.length ? '申请的学校都排着，到日子会来问你有没有结果。' : x.note, links: [{ label: grad.length ? '看申请的学校' : '去选学校', to: { name: 'grad' } }] };
    }
    if (x.key === 'where') return { ...x, done: where ? s!.on : undefined, did: where === 'stay' ? `留在${uiuc(p) ? ' UIUC' : '本校'}` : where === 'move' ? '换到新学校' : x.did, more: 'where' };
    // 还没定去哪所，后面怎么走也定不了
    const lock = !where;
    if (x.key === 'new' || x.key === 'out') return { ...x, lock, now: where ? x.now : '办新的 I-20', done: s?.done?.[x.key] ?? x.done, ev: { id: 'study', key: x.key }, hot: late, note: `${late ? `最晚是 ${day(L)}，已经过了。马上联系学校。` : `最晚 ${day(L)}${x.key === 'out' ? '，而且要在离开美国之前' : ''}。`}${x.note}` };
    return { ...x, lock };
  });
}

// ---------- 到日子来问的那一句：计划里没有的几步，由小路线来问 ----------

export function smallAsk(p: Profile, today: string): SmallStep | null {
  const r = smallRoute(p, today), x = r.steps[r.at];
  if (!x?.ask) return null;
  const wait = p.nag?.[`${r.id}.${x.key}`];
  return toUTC(wait ? later(x.ask.on, wait) : x.ask.on) <= toUTC(today) ? x : null;
}

// ---------- 写：办完一步、退回去、一次跳过几步 ----------

export interface SmallDone {
  patch: Partial<Profile>;
  /** 办完怎么说 */
  did: string;
  /** 走到了哪一大站 */
  to?: number;
  /** 路过、先算跳过的大站 */
  skipped: Station[];
  /** 是好消息，还没告诉过爸妈 */
  good?: { station: number; key: string };
  /** 最后一站的最后一步也办完了 */
  end?: boolean;
}

/** 一笔一笔往上加，最后合成一份要改的 */
class Draft {
  patch: Partial<Profile> = {};
  constructor(public p: Profile) {}
  put(x: Partial<Profile>): void { this.p = { ...this.p, ...x }; this.patch = { ...this.patch, ...x }; }
  note(id: number, key: string, on: string): void { this.put({ small: { ...this.p.small, [`${id}.${key}`]: on } }); }
  drop(keys: string[]): void { const small = { ...this.p.small }; keys.forEach((k) => delete small[k]); this.put({ small }); }
  /** 还没放进计划的，办第一步时放进去：之后到日子才会来问 */
  plan(id: EventId, a: Answers, today: string): void { if (!this.p.events?.[id]) this.put({ events: { ...this.p.events, [id]: { a, on: today } } }); }
}

/** 前面没点的：办过，但不知道是哪天 */
function noteUnknown(d: Draft, id: number, key: string): void {
  if (id === 5 && (key === 'asked' || key === 'filed')) d.put({ checked: { ...d.p.checked, [key === 'asked' ? '5-0' : '5-1']: true } });
  d.note(id, key, '');
}

function write(d: Draft, id: number, key: string, on: string, today: string, extra: Answers): void {
  if (id === 5 || (id === 7 && key !== 'i983')) {
    const { ev, a } = APP[id as 5 | 7];
    d.plan(ev, a, today);
    d.put(markStep(d.p, ev, key, on, today, extra));
    // 以前一次跳过去、记成“不知道哪天”的，现在有日子了
    if (d.p.small?.[`${id}.${key}`] !== undefined) d.drop([`${id}.${key}`]);
    return;
  }
  if (id === 4 && key === 'offer') d.put(addEvent(d.p, 'intern', { start: extra.start || 'tbd' }, today));
  else if (id === 4 && key !== 'work') { d.plan('intern', { start: 'tbd' }, today); d.put(markStep(d.p, 'intern', key, on, today)); }
  else if (id === 6 && key === 'start') startJob(d, on, today);
  else if (id === 6 && key === 'report' && d.p.events?.change) d.put(markStep(d.p, 'change', 'report', on, today));
  else if (id === 9 && key === 'where') { d.put(addEvent(d.p, 'study', { where: extra.where }, today)); return; }
  else if (id === 9 && (key === 'new' || key === 'out')) d.put(markStep(d.p, 'study', key, on, today));
  d.note(id, key, on);
}

/** 开始上班：工作记下来，失业天数才停；报告雇主那一步排进计划，10 天内会来问 */
function startJob(d: Draft, on: string, today: string): void {
  if (d.p.events?.lost) { d.put(markStep(d.p, 'lost', 'found', today, today, { start: on })); return; }
  const before = baseJobs(d.p, today), jobs = jobsOf(d.p), open = openJob(jobs);
  const next = open ? jobs.map((j) => (j === open ? { ...j, start: on } : j)) : [...jobs, { start: on }];
  d.put({ jobs: next, events: { ...d.p.events, change: { a: { last: '', start: on }, on: addDays(today, -1), jobs: before, done: { start: on } } } });
}

/** 盖一个章。每学期都有的那个，新的一学期再盖一次 */
function stamp(d: Draft, station: number, key: string, on: string): boolean {
  const xs = d.p.stamps, mine = xs.filter((x) => x.station === station && x.key === key), last = mine[mine.length - 1];
  // 每学期、每年都有的，可以一次次盖
  if (last && key !== 'semester' && key !== 'tax') return !last.told;
  if (last && !last.told) d.put({ stamps: [...xs.filter((x) => x !== last), { station, key, date: on }] });
  else d.put({ stamps: [...xs, { station, key, date: on }] });
  return true;
}

/** 走到下一大站：记下这一站是哪个月走完的 */
function arrive(d: Draft, from: number, to: number, today: string): Station[] {
  const { patch, skipped } = d.p.current === to ? { patch: {}, skipped: [] } : moveTo(d.p, to);
  d.put({ ...patch, doneWhen: { ...d.p.doneWhen, [from]: today.slice(0, 7) } });
  return skipped;
}

/** 办完一步。on 是哪天办的；extra 是多问的那一句（卡上的日子、哪天开始实习、去哪读） */
export function doSmall(p: Profile, key: string, on: string, today: string, extra: Answers = {}): SmallDone {
  const r = smallRoute(p, today), i = r.steps.findIndex((x) => x.key === key), x = r.steps[i], d = new Draft(p);
  if (!x) return { patch: {}, did: '', skipped: [] };
  r.steps.slice(0, i).filter((y) => y.done === undefined).forEach((y) => noteUnknown(d, r.id, y.key));
  // 在读的最后一个学期：不是“读完了”，是开始办下一件事了
  if (r.id === 3 && key === 'go') { if (r.next.id === STUDY_STATION && !p.grad?.some((g) => g.status === 'admit') && !p.events?.study) d.note(9, 'admit', on); }
  else write(d, r.id, key, on, today, extra);
  const good = x.seal && stamp(d, r.id, x.seal, on || today) ? { station: r.id, key: x.seal } : r.id === 3 && key === 'go' && d.p.small?.['9.admit'] === on && stamp(d, 9, 'admitted', on || today) ? { station: 9, key: 'admitted' } : undefined;
  if (i < r.steps.length - 1) return { patch: d.patch, did: x.did, skipped: [], good };
  if (r.next.id === undefined) return { patch: d.patch, did: x.did, skipped: [], good, end: true };
  const skipped = arrive(d, r.id, r.next.id, today);
  return { patch: d.patch, did: x.did, to: r.next.id, skipped, good };
}

/** 找到实习了：换到 CPT 那一站，第一步就算办好了。以前实习过一次的，从头再来 */
export function startIntern(p: Profile, start: string, today: string): SmallDone {
  const d = new Draft(p);
  d.drop(Object.keys(p.small ?? {}).filter((k) => k.startsWith('4.')));
  d.put({ checked: Object.fromEntries(Object.entries(p.checked).filter(([k]) => !/^4-\d/.test(k))) });
  d.put(addEvent(d.p, 'intern', { start: start || 'tbd' }, today));
  d.note(4, 'offer', today);
  const good = stamp(d, 4, 'offer', today) ? { station: 4, key: 'offer' } : undefined;
  if (d.p.current !== 4) d.put(moveTo(d.p, 4).patch);
  return { patch: d.patch, did: '拿到 offer 了', to: 4, skipped: [], good };
}

/** 没抽中：公司答应过的还算数，回到等登记那一步，等明年的 */
export function missSmall(p: Profile, today: string): Partial<Profile> {
  const d = new Draft(p);
  d.drop(['8.reg', '8.sel']);
  d.note(8, 'miss', today);
  d.put({ checked: { ...d.p.checked, '8-1': false }, stamps: d.p.stamps.filter((x) => x.told || !(x.station === 8 && x.key === 'registered')) });
  return d.patch;
}

/** 一次跳过几步：走到 key 这一步，前面没点的都算办过 */
export function jumpSmall(p: Profile, key: string, today: string): Partial<Profile> {
  const r = smallRoute(p, today), i = r.steps.findIndex((x) => x.key === key), d = new Draft(p);
  if (r.id === 5 || r.id === 7) d.plan(APP[r.id].ev, APP[r.id].a, today);
  r.steps.slice(r.at, i).forEach((x) => noteUnknown(d, r.id, x.key));
  return d.patch;
}

/** 能不能退回到第 i 步。日子自己过去的、别的工具里填的，不在这里收回 */
export const canBack = (r: SmallRoute, i: number): boolean => i < r.at && r.steps.slice(i, r.at).every((x) => !x.fixed);
/** 能不能直接走到第 i 步 */
export const canJump = (r: SmallRoute, i: number): boolean => i > r.at && r.steps.slice(r.at, i + 1).every((x) => !x.lock);

/** 退回到 key 这一步：它和后面的都收回 */
export function backSmall(p: Profile, key: string, today: string): Partial<Profile> {
  const r = smallRoute(p, today), i = r.steps.findIndex((x) => x.key === key), gone = r.steps.slice(i).filter((x) => x.done !== undefined), id = r.id, d = new Draft(p);
  const has = (k: string): boolean => gone.some((x) => x.key === k);
  const old = gone.map((x) => SMALL[id]?.find((y) => y.key === x.key)?.old).filter((n): n is number => n !== undefined);
  if (old.length) d.put({ checked: { ...d.p.checked, ...Object.fromEntries(old.filter((n) => d.p.checked[`${id}-${n}`]).map((n) => [`${id}-${n}`, false])) } });
  const began = d.p.small?.['6.start'];
  d.drop(gone.map((x) => `${id}.${x.key}`));
  d.put({ stamps: d.p.stamps.filter((x) => x.told || x.station !== id || !gone.some((y) => y.seal === x.key)) });
  if (id === 5 || id === 7) {
    const first = gone.find((x) => x.key !== 'i983'), { ev, a } = APP[id];
    // 从计划里拿掉过的，那几步的日子也还在，照样收回
    if (first) d.put(unmarkStep({ ...d.p, events: { ...d.p.events, [ev]: d.p.events?.[ev] ?? { a, on: today } } }, ev, first.key));
  } else if (id === 4) {
    if (has('offer')) d.put(removeEvent(d.p, 'intern', today));
    else if (d.p.events?.intern) d.put(without(d.p, 'intern', gone.map((x) => x.key)));
  } else if (id === 6) {
    const ch = d.p.events?.change;
    if (has('start') && began && !ch?.a.last) { d.put({ jobs: jobsOf(d.p).filter((j) => j.start !== began) }); if (ch) { const events = { ...d.p.events }; delete events.change; d.put({ events }); } }
    else if (has('report') && ch) d.put(without(d.p, 'change', ['report']));
  } else if (id === 8) { if (has('ask')) d.drop(['6.h1b']); }
  else if (id === 9) {
    if (has('where')) d.put(removeEvent(d.p, 'study', today));
    else if (d.p.events?.study) d.put(without(d.p, 'study', gone.map((x) => x.key)));
  }
  return d.patch;
}

/** 计划里这几步的“办完了”收回 */
function without(p: Profile, id: EventId, keys: string[]): Partial<Profile> {
  const s = p.events![id]!, done = { ...s.done };
  keys.forEach((k) => delete done[k]);
  return { events: { ...p.events, [id]: { ...s, done } } };
}

/** 计划里办完一步，也盖上对应的章：在哪边点都一样 */
const SEALS: Partial<Record<EventId, { station: number; keys: Record<string, string> }>> = {
  grad: { station: 5, keys: { filed: 'filed', approved: 'approved', card: 'ead' } },
  stem: { station: 7, keys: { filed: 'filed', approved: 'approved' } },
  intern: { station: 4, keys: { i20: 'approved' } },
  study: { station: 9, keys: { new: 'newi20' } },
  tax: { station: 3, keys: { sent: 'tax', fed: 'tax' } }
};
export function sealPlan(p: Profile, id: EventId, key: string, on: string): { patch: Partial<Profile>; good?: { station: number; key: string } } {
  const m = SEALS[id], k = m?.keys[key];
  if (!m || !k) return { patch: {} };
  const d = new Draft(p);
  return { good: stamp(d, m.station, k, on) ? { station: m.station, key: k } : undefined, patch: d.patch };
}

/** 计划里的这一步，是不是小路线现在的这一步 */
export function sameStep(r: { id: EventId; key: string }, x: SmallStep | undefined): boolean {
  return !!x?.ev && x.ev.id === r.id && x.ev.key === r.key;
}

/** 给“多问一句”用的：计划里那一步的样子 */
export function rowText(x: SmallStep): Pick<Step, 'key' | 'title' | 'when' | 'kind'> {
  const when = x.more === 'issue' ? '哪天签发的？（第 1 页的 Date Issued）' : x.key === 'filed' ? '哪天交的？' : '哪天开始的？';
  return { key: x.key, title: x.now, when, kind: x.more === 'card' ? 'card' : undefined };
}
