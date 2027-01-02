// “最近有什么事”：点一件发生的事，答一两句，就排好要做的事和日子；几件事合成一张计划，撞上了会错开。
// 全部是纯函数，不碰界面和存储。用到的规则都是知识库里核对过的（content/guides.ts），
// 日子的算法和 apply.ts（往回推）、tools.ts（失业天数、旅行签字）共用，不另写一套。
import { schoolById } from '../content/schools';
import { TAX_YEARS } from '../content/tax';
import { APP_STEPS, makePlan, type AppKind, type StepKey, type Steps } from './apply';
import { addDays, addMonths, daysBetween, fmtCN, fmtShortCN, toUTC, todayLocal } from './dates';
import { applySteps, headOf, needsOf, parseKey, setStatus, whereOf } from './grad';
import { FILED_TODO, moveTo } from './progress';
import type { Route } from '../nav';
import type { Profile } from './store';
import { taxInfo, taxYear } from './tax';
import { onOpt, unemployment, unemploymentLimit, type Job } from './tools';

export type EventId = 'grad' | 'trip' | 'intern' | 'study' | 'move' | 'change' | 'lost' | 'stem' | 'apply' | 'tax';
export type Answers = Record<string, string>;

export interface SavedEvent {
  a: Answers;
  /** 哪天放进计划的 */
  on: string;
  /** 每一步是哪天办完的。OPT 和 STEM 申请那几步记在 app.steps，不记在这里 */
  done?: Record<string, string>;
  /** 来问过、说“还没”的：下次哪天再问 */
  later?: Record<string, string>;
  /** 放进计划之前的工作记录：从计划里拿掉时还原 */
  jobs?: Job[];
}

export interface Opt { label: string; value: string; /** 选了这个，顺便记下的几样 */ set?: Answers; /** 选了这个就直接去那一页，不用再看一页结果 */ to?: Route }
export interface DateField { key: string; label: string; min?: string; max?: string; /** 以前填过的，先放进去 */ init?: string }
export interface Question {
  key: string;
  q: string;
  hint?: string;
  opts: Opt[];
  /** 还能自己选日子。只有一栏时，答案就是那个日期；两栏时答案记成 dates，日子记在各自的 key 里 */
  dates?: DateField[];
  datesLabel?: string;
  /** 这两栏是证件上的日子：填完直接记进证件，以后不再问 */
  toDocs?: boolean;
  /** 不想答“是不是”，也可以直接把证件上的日子填进来，以后快到期会提醒 */
  fact?: { field: 'passport' | 'visa' | 'travelSig'; label: string; past?: boolean };
  /** 毕业日期不对的话，去哪改 */
  fixEnd?: boolean;
  /** 选项很短、又多：排成三列 */
  grid?: boolean;
}

export interface Check { key: string; name: string; state: 'ok' | 'bad' | 'unk' | 'later'; text: string }

export interface Step {
  key: string;
  /** 哪天：用来排序、进日历、到日子来问 */
  date?: string;
  /** 没有日子的，写在日子那一栏里的字 */
  tag?: string;
  title: string;
  note?: string;
  /** 最后期限，或者有风险 */
  hot?: boolean;
  /** 到日子问的那一句。没有的只是告诉你 */
  ask?: string;
  yes?: string;
  no?: string;
  /** 最早从哪天开始问；不填就是 date 那天 */
  from?: string;
  /** 说“还没”之后，隔几天再问 */
  again?: number;
  /** 现在就能办，日子只是写“今天”，不是最后期限：按 again 隔几天问，不会天天问 */
  now?: boolean;
  /** 点“是”以后还要知道是哪天：这句是那时问的 */
  when?: string;
  /** 点“是”以后要多填一样东西：卡上的日子、新工作的日子、录没录；fill 是回去补上没看的证件。
   *  late 是截止日过了还没记的：点“没交”就不再问；go 是决定去这所学校：接着排换 I-20 的几步 */
  kind?: 'card' | 'job' | 'start' | 'fill' | 'result' | 'late' | 'go';
  /** 办完了：哪天。空字符串是办完了但不知道哪天 */
  done?: string;
}

export interface Pack { key: string; title: string; note: string }

export interface Outcome {
  warn?: boolean;
  head: string;
  sub: string;
  checks?: Check[];
  steps: Step[];
  pack?: Pack[];
  /** 只是告诉你，不能放进计划 */
  info?: boolean;
  /** 只是告诉你，但要记下来：以后不再问 */
  noted?: boolean;
  /** 放进计划以后，马上接着去哪一页；不填就是“放进我的计划”，回到上一页 */
  then?: { label: string; to: Route };
  /** 换成另一条路：去别的事，或者换一个回答 */
  go?: { label: string; event?: EventId; answers?: Answers; grad?: boolean };
  /** 回答之后其实是另一件事（换工作，但新的还没找到） */
  saveAs?: EventId;
  /** 本来排在哪天，因为和回国撞上，挪到了哪天 */
  clash?: { from: string; to: string };
  /** 这一步办完，这件事就算办完；不填就是每一步都办完 */
  finish?: string;
}

export interface Ctx { p: Profile; today: string }
interface Def {
  title: string;
  hint: string;
  /** 计划里标在旁边的两三个字 */
  tag: string;
  /** 怎么办的详细说明在哪一站 */
  station: number;
  /** 什么都没填过的人，最多要答几句 */
  most: number;
  questions: (c: Ctx, a: Answers) => Question[];
  outcome: (c: Ctx, a: Answers, s?: SavedEvent) => Outcome;
}

export const later = (a: string, b: string): string => (toUTC(a) >= toUTC(b) ? a : b);
export const sooner = (a: string, b: string): string => (toUTC(a) <= toUTC(b) ? a : b);
const isU = (p: Profile): boolean => p.school === 'uiuc';
/** 离今天不到十个月的不写年份，不会看错；再远就写上 */
export function fmtDay(d: string, today: string): string { return Math.abs(daysBetween(today, d)) < 300 ? fmtShortCN(d) : fmtCN(d); }
const WEEK = (iso: string): number => new Date(toUTC(iso)).getUTCDay();
/** 从今天起（含今天）的下一个星期几；0 是周日 */
const nextDow = (today: string, dow: number): string => addDays(today, (dow - WEEK(today) + 7) % 7);
const day = (label: string, value: string): Opt => ({ label, value });
export const recentDays = (today: string): Opt[] => [day('今天', today), day('昨天', addDays(today, -1))];

// ---------- 申请走到哪一步（OPT、STEM 延期共用） ----------

const APP_KEYS = APP_STEPS.map((s) => s.key) as StepKey[];
export function appSteps(p: Profile, kind: AppKind): Steps {
  const s: Steps = (p.app?.kind ?? 'opt') === kind ? { ...(p.app?.steps as Steps | undefined) } : {};
  // 新 I-20 的签发日，在“申请 OPT”那一站也能填
  if (kind === 'opt' && !s.i20 && p.i20Issued) s.i20 = p.i20Issued;
  return s;
}
/** 后面的步骤办完了，前面的自然也办完了，只是不知道是哪天 */
export function doneOf(s: Steps, key: StepKey): string | undefined {
  if (s[key]) return s[key];
  return APP_KEYS.slice(APP_KEYS.indexOf(key) + 1).some((k) => s[k] && k !== 'receipt') ? '' : undefined;
}

/** 首页的小路线上一次跳过去的：办过，但不知道是哪天。5 是申请 OPT，7 是延期 */
const skipped = (p: Profile, id: 5 | 7, key: StepKey): string | undefined => (p.small?.[`${id}.${key}`] !== undefined ? '' : undefined);

/** “向学校要新 I-20”办了没有：首页勾过那条待办的也算，只是不知道是哪天 */
const askedOn = (p: Profile, s: Steps): string | undefined => doneOf(s, 'asked') ?? (p.checked['5-0'] ? '' : undefined);

/** 已经办完的一步：知道是哪天就写那天，不知道的写“办完了” */
const past = (x: Step, on: string | undefined): Step => (on ? { ...x, date: on } : { ...x, tag: '办完了' });

// ---------- 工作记录 ----------

export const jobsOf = (p: Profile): Job[] => (p.jobs ?? []).filter((j) => j.start);
export const openJob = (jobs: Job[]): Job | undefined => jobs.find((j) => !j.end);
const lastEnd = (jobs: Job[]): string | undefined => jobs.map((j) => j.end).filter((x): x is string => !!x).sort().pop();
const workingOn = (jobs: Job[], d: string): boolean => jobs.some((j) => toUTC(j.start) <= toUTC(d) && (!j.end || toUTC(d) <= toUTC(j.end)));
/** 出门那天手上没有工作，新的也还没定。没填过 OPT 开始日期、也没记过工作的，不下结论 */
export function idleOn(p: Profile, d: string, today: string): boolean {
  const start = p.docs?.eadStart, jobs = jobsOf(p);
  if (!onOpt(p) || !start || toUTC(start) > toUTC(d) || (!jobs.length && !p.events?.lost)) return false;
  return !workingOn(jobs, d) && !jobs.some((j) => toUTC(j.start) > toUTC(today));
}

/** 卡上的两个日子没填过时，先问这一句 */
const eadQuestion = (p: Profile, hint: string): Question => ({
  key: 'ead', q: 'EAD 卡上的\n两个日子是？', hint, toDocs: true,
  // 还在读的人点到上班以后的事：没有卡，不能把他卡在这一题
  opts: onOpt(p) ? [] : [day('还没有这张卡', 'no')], datesLabel: '填卡上的日子',
  dates: [{ key: 'eadStart', label: '开始日期 Valid From' }, { key: 'eadEnd', label: '到期日期 Card Expires' }]
});
/** 还没有工卡：上班以后的几件事都还轮不到 */
const noCard: Outcome = {
  warn: true, info: true, head: '有了工卡，\n再来办这件', sub: '还没有 EAD 卡，就还不能上班，也不会数失业天数。',
  steps: [{ key: 'opt', tag: '先办', title: '申请 OPT', note: '毕业前 90 天到毕业后 60 天内递交' }], go: { label: '去排“我要毕业了”', event: 'grad' }
};
const needEad = (p: Profile, a: Answers): boolean => a.ead !== undefined || !p.docs?.eadStart || !p.docs?.eadEnd;

/** 放进计划之前的工作记录：改回答时要从这里重新算，不能在改过的上面再改一遍 */
export const baseJobs = (p: Profile, today: string): Job[] => {
  const s = p.events?.change?.jobs ?? p.events?.lost?.jobs;
  return (s ?? jobsOf(p)).filter((j) => j.start && toUTC(j.start) <= toUTC(today));
};

/** 回答里带出来的事实：工作的起止、申请办到哪一步。预览和放进计划时都用它 */
export function factsOf(id: EventId, { p, today }: Ctx, a: Answers): Partial<Profile> {
  if (id === 'grad' && a.at && a.at !== 'none') {
    const s = appSteps(p, 'opt');
    if (a.at === 'i20' && a.i20On) s.i20 = a.i20On;
    if (a.at === 'filed' && a.filedOn) s.filed = a.filedOn;
    return { app: { kind: 'opt', steps: s }, checked: { ...p.checked, '5-0': true, ...(s.filed ? { [FILED_TODO]: true } : {}) }, ...(s.i20 ? { i20Issued: s.i20 } : {}) };
  }
  if (id === 'change' || id === 'lost') {
    const base = baseJobs(p, today), open = openJob(base) ?? (a.job ? { start: a.job } : undefined);
    const out = base.filter((j) => j.end);
    if (open) out.push(a.last ? { ...open, end: a.last } : open);
    if (id === 'lost' && a.span === 'dates' && a.from && a.to) out.push({ start: a.from, end: a.to });
    if (id === 'change' && a.start && a.start !== 'none') out.push({ start: a.start });
    return { jobs: out };
  }
  return {};
}

// ---------- 我要毕业了 ----------

function wantStart(p: Profile, a: Answers): string {
  return a.want === 'now' ? addDays(p.programEnd, 1) : !a.want || a.want === 'none' ? addDays(p.programEnd, 60) : a.want;
}

/** 最早哪天能递交：窗口开了，而且新 I-20 来得及到手（学校最多 10 个工作日，按两周算） */
function soonestFile(p: Profile, s: Steps, today: string): string {
  const open = addDays(p.programEnd, -90);
  return later(open, s.i20 ? today : s.asked ? later(today, addDays(s.asked, 14)) : addDays(today, 14));
}

const grad: Def = {
  title: '我要毕业了', hint: 'OPT 哪天能交、最晚哪天', tag: '毕业', station: 5, most: 3,
  questions({ p, today }, a) {
    const s = appSteps(p, 'opt'), out: Question[] = [];
    const blank = !s.asked && !s.i20 && !s.filed && !p.checked[FILED_TODO];
    // 已经到了能办的时候、又什么都没记过：先问办到哪了，已经办了一半的人不用从头来
    if (a.at !== undefined || (blank && toUTC(today) >= toUTC(addDays(p.programEnd, -120)))) out.push({
      key: 'at', q: 'OPT 办到\n哪一步了？', hint: `按 ${fmtCN(p.programEnd)}毕业算。`, fixEnd: true,
      opts: [...(p.checked['5-0'] ? [] : [day('还没开始', 'none')]), day('申请了新 I-20，在等', 'asked'), day('新 I-20 到了', 'i20'), day('I-765 已经交了', 'filed')]
    });
    if (a.at === 'i20') out.push({ key: 'i20On', q: '新 I-20 是\n哪天签发的？', hint: '看 I-20 第 1 页的 Date Issued。从这天起，30 天内 USCIS 要收到申请。', opts: recentDays(today), dates: [{ key: 'i20On', label: '签发日期', max: today }] });
    if (a.at === 'filed') out.push({ key: 'filedOn', q: 'I-765 是\n哪天交的？', hint: '用来算等了多久。记不清，大概的也行。', opts: recentDays(today), dates: [{ key: 'filedOn', label: '递交日期', max: today }] });
    // 交了的在等结果，新 I-20 到手的只看那 30 天：都不用再问想哪天上班
    if (a.at === 'filed' || a.at === 'i20' || s.filed || s.i20 || p.checked[FILED_TODO]) return out;
    out.push({
      key: 'want', q: '想什么时候\n开始上班？', hint: a.at !== undefined ? '毕业后上班，要先有 OPT。' : `按 ${fmtCN(p.programEnd)}毕业算。毕业后上班，要先有 OPT。`, fixEnd: a.at === undefined,
      opts: [day('毕业就上', 'now'), day('还没找到工作', 'none')],
      dates: [{ key: 'want', label: '想哪天上班', min: addDays(p.programEnd, 1) }], datesLabel: '过一阵再上，选个日子'
    });
    // 平均最长 120 天，赶不上的才问加不加急
    if (a.want && a.want !== 'none' && toUTC(addDays(soonestFile(p, s, today), 120)) > toUTC(wantStart(p, a))) out.push({
      key: 'premium', q: '按平均时间算，\n会赶不上。\n要加急吗？', hint: '加急另加 1,780 美元，30 个工作日内出结果。现在选了，之后也能改。',
      opts: [day('加急', 'yes'), day('不加急，晚点上班也行', 'no')]
    });
    return out;
  },
  outcome({ p, today }, a) {
    const s = appSteps(p, 'opt'), end = p.programEnd, u = isU(p);
    const E = addDays(end, -90), L = addDays(end, 60), start = wantStart(p, a), fast = a.premium === 'yes';
    const last: Step = { key: 'latest', date: L, title: '最晚递交日', note: a.want === 'none' ? '过了就不能再申请。OPT 的开始日期，最晚也只能选这天' : '过了就不能再申请', hot: true };
    const graduation: Step = { key: 'end', date: end, title: '毕业' };
    const work: Step[] = a.want && a.want !== 'none' ? [{ key: 'work', date: start, title: '想上班的日子', note: 'EAD 卡到手、也到了卡上的开始日期，才能开始' }] : [];
    const asked: Step = { key: 'asked', title: u ? '向学校要带 OPT 的新 I-20' : '向学校申请带 OPT 的新 I-20', note: u ? '在 iSTART 申请，缴 100 美元，最多 10 个工作日' : '找国际学生办公室，留够学校处理的时间', ask: '新 I-20 的申请交了吗？', yes: '交了', when: '哪天交的？', done: askedOn(p, s) };
    const i20: Step = { key: 'i20', title: '拿到新 I-20', note: '到手后核对、签字', ask: '新 I-20 到了吗？', yes: '到了', when: '哪天签发的？（第 1 页的 Date Issued）', done: doneOf(s, 'i20') };
    const filed: Step = { key: 'filed', title: '递交 I-765', ask: 'I-765 交了吗？', yes: '交了', when: '哪天交的？', done: doneOf(s, 'filed') };

    // 勾过“已递交”，但没记是哪天
    if (!s.filed && p.checked[FILED_TODO] && doneOf(s, 'filed') === undefined) return {
      head: '递交了，\n补上是哪天', sub: '补上以后，这里会算等了多久，到时候来问你批了没有。', finish: 'card',
      steps: [{ ...filed, date: today, from: today, ask: 'I-765 是哪天交的？', yes: '补上日期', note: '你已经勾过这一条' }, graduation]
    };

    if (doneOf(s, 'filed') !== undefined) {
      const f = s.filed ?? today, waited = Math.max(0, daysBetween(f, today)), ok = doneOf(s, 'approved') ?? skipped(p, 5, 'approved');
      const steps: Step[] = [
        past(asked, s.asked), past(i20, s.i20), past(filed, s.filed),
        { key: 'receipt', date: addDays(f, 21), title: '收到收据', note: '递交后两三周，USCIS 会发 Notice of Action', ask: 'USCIS 的收据收到了吗？', yes: '收到了', again: 7, done: doneOf(s, 'receipt') ?? skipped(p, 5, 'receipt') },
        ...(ok === undefined ? [{ key: 'bio', tag: '收到通知后', title: '去拍照、按指纹', note: '第一次申请的人，多半都会收到这张通知' }] : []),
        { key: 'approved', date: addDays(f, fast ? 45 : 120), from: addDays(f, fast ? 30 : 90), title: '批准', note: fast ? '加急，30 个工作日内出结果' : '按平均最长 120 天算，最近常常更久', ask: 'OPT 批了吗？', yes: '批了', when: '哪天批的？', again: fast ? 7 : 14, done: ok },
        { key: 'card', date: s.approved ? addDays(s.approved, 10) : undefined, tag: s.approved ? undefined : '批准后', title: '收到 EAD 卡', note: '寄到申请里填的美国地址', ask: 'EAD 卡到了吗？', yes: '到了', again: 7, kind: 'card', done: doneOf(s, 'card') },
        graduation
      ];
      if (s.card) return { head: 'OPT 办好了', sub: '到了卡上的开始日期，就能上班。开始工作 10 天内报告雇主。', steps, finish: 'card' };
      if (ok !== undefined) return { head: '批了，\n等卡寄到', sub: '拿到卡、也到了卡上的开始日期，才能上班。', steps, finish: 'card' };
      return {
        head: waited > 0 ? `已经等了 ${waited} 天` : '交上去了，\n接下来是等', finish: 'card', steps,
        sub: waited > 120 ? '超过学校说的平均时间了。最近普遍偏慢，不等于出了问题。可以用收据上的号码在 USCIS 网站查。' : fast ? '加急的，30 个工作日内出结果。' : '学校写的平均是 90 到 120 天，最近常常更久。'
      };
    }

    if (toUTC(today) > toUTC(L)) return { warn: true, info: true, head: '递交的时间\n已经过了', sub: `最晚是 ${fmtCN(L)}。还没交的话，马上联系学校。`, steps: [last] };

    // 还没递交：往回推一个日子，再按手上的情况收紧
    const soon = soonestFile(p, s, today), limit = s.i20 ? sooner(addDays(s.i20, 30), L) : L;
    let file = sooner(later(makePlan(end, start, fast, today).items.find((x) => x.key === 'file')!.date, soon), limit);
    // 递交时人必须在美国：和回国撞上就挪开，能提前就提前
    let clash: Outcome['clash'];
    const t = p.events?.trip?.a;
    if (t?.go && t.back && !p.events?.trip?.done?.back && toUTC(file) >= toUTC(t.go) && toUTC(file) <= toUTC(t.back)) {
      const before = addDays(t.go, -1), after = addDays(t.back, 1);
      const to = toUTC(before) >= toUTC(soon) ? before : toUTC(after) <= toUTC(limit) ? after : file;
      if (to !== file) { clash = { from: file, to }; file = to; }
    }
    const askOn = later(today, addDays(file, -14));
    const steps: Step[] = [
      asked.done !== undefined ? past(asked, s.asked) : { ...asked, date: askOn },
      ...(asked.done === undefined ? [] : [s.i20 ? past(i20, s.i20) : { ...i20, date: later(today, addDays(s.asked ?? today, 14)), from: s.asked ? addDays(s.asked, 7) : today }]),
      { ...filed, date: file, hot: !!s.i20, note: clash ? `原定 ${fmtDay(clash.from, today)}，那天你不在美国，挪到了这天` : s.i20 ? `最晚 ${fmtDay(limit, today)}：新 I-20 签发后 30 天内，USCIS 要收到` : file === E ? '这是最早能交的一天。网上交，470 美元' : '网上交，470 美元' },
      graduation, ...work, last
    ];
    const base = { steps, clash, finish: 'card' };
    if (s.i20) {
      const left = daysBetween(today, limit);
      if (left < 0) return { ...base, warn: true, head: '过了 30 天，\n先联系学校', sub: '新 I-20 签发后 30 天内 USCIS 要收到申请。过了多半要请学校重新出 I-20。' };
      if (toUTC(limit) < toUTC(E)) return { ...base, warn: true, head: '新 I-20\n出早了', sub: `最早 ${fmtDay(E, today)}才能递交，可 30 天到那时已经过了。先问学校要不要重新出。` };
      return { ...base, warn: left <= 10, head: `${fmtDay(limit, today)}之前，\n一定要递交`, sub: `从新 I-20 签发那天算 30 天，还有 ${left} 天。` };
    }
    if (asked.done !== undefined) return { ...base, head: '等新 I-20', sub: u ? '学校最多 10 个工作日。到了，来这里点一下。' : '到了，来这里点一下。' };
    if (!a.want || a.want === 'none') return { ...base, head: '没工作，\n也能先申请', sub: '申请 OPT 不需要 offer。开始日期可以选晚一点。' };
    const gap = daysBetween(L, start);
    if (gap > 90) return { ...base, warn: true, head: '上班的日子\n太晚了', sub: `OPT 最晚要从 ${fmtDay(L, today)}开始。到你上班，中间 ${gap} 天都算失业，超过 90 天的上限。` };
    if (toUTC(addDays(file, fast ? 45 : 120)) > toUTC(start)) return { ...base, warn: true, head: `有点赶，\n${fmtDay(file, today)}就交`, sub: fast ? `就算加急，也可能要到 ${fmtDay(addDays(file, 45), today)}才批。入职日期先别定死。` : `按平均最长 120 天算，${fmtDay(addDays(file, 120), today)}才批。入职日期先别定死。` };
    return { ...base, head: `来得及，\n${fmtDay(file, today)}前递交`, sub: (fast ? '按加急 30 个工作日往回算。' : '按学校写的平均最长 120 天往回算。最近常常更久，能早就早。') + (gap > 0 ? `OPT 最晚 ${fmtDay(L, today)}开始，之后到上班的 ${gap} 天算失业。` : '') };
  }
};

// ---------- 我要回国一趟 ----------

type Mode = 'study' | 'pending' | 'opt';
function modeOf(p: Profile): Mode {
  const s = appSteps(p, 'opt');
  return onOpt(p) ? 'opt' : doneOf(s, 'filed') !== undefined && !s.card ? 'pending' : 'study';
}
/** 旅行签字管几个月：在读 12 个月；OPT 期间，或者回来时已经毕业的，6 个月 */
const sigMonths = (p: Profile, back: string): number => (onOpt(p) || toUTC(back) > toUTC(p.programEnd) ? 6 : 12);

const trip: Def = {
  title: '我要回国一趟', hint: '证件够不够，现在能不能订票', tag: '回国', station: 3, most: 4,
  questions({ p, today }, a) {
    const six = a.back ? sigMonths(p, a.back) === 6 : false;
    const breaks = onOpt(p) ? [] : (schoolById(p.school).breaks ?? []).filter((b) => toUTC(b.back) > toUTC(addDays(today, 4)) && toUTC(b.back) <= toUTC(p.programEnd));
    const out: Question[] = [{
      key: 'when', q: breaks.length ? '什么时候走？' : '哪天走，\n哪天回美国？', hint: breaks.length ? '假期按学校的校历算。' : '大概的就行，之后能改。',
      opts: breaks.map((b) => ({ label: b.name, value: b.id, set: { go: b.go ? later(b.go, today) : addDays(today, 2), back: b.back } })),
      dates: [{ key: 'go', label: '哪天走', min: today }, { key: 'back', label: '哪天回美国', min: a.go ?? today, init: p.trip?.back && toUTC(p.trip.back) > toUTC(today) ? p.trip.back : undefined }], datesLabel: '别的日子'
    }];
    if (!a.when || !a.back || ended(p, a.back)) return out;
    // 回头来补没看的证件时，顺便把卡上的日子也问了
    if (a.fill && onOpt(p) && needEad(p, a)) out.push(eadQuestion(p, '回来那天，卡要还在有效期内。'));
    const d = p.docs ?? {}, yn = (key: string, q: string, hint: string, fact: Question['fact']): Question => ({ key, q, hint, fact, opts: [day('是', 'ok'), day('不是', 'bad'), day('现在看不到', 'unk')] });
    if (!d.passport || a.pass === 'date') out.push(yn('pass', `护照到期日，\n在 ${fmtCN(addMonths(a.back, 6))}\n之后吗？`, '回来那天之后，护照一般还要有 6 个月有效期。', { field: 'passport', label: '直接填到期日，以后快到期提醒我' }));
    if (!d.visa || a.visa === 'date') out.push(yn('visa', `签证到期日，\n在 ${fmtCN(a.back)}\n之后吗？`, '看护照里的签证页。人在美国时过期没关系，回来时要用。', { field: 'visa', label: '直接填到期日，以后提醒我' }));
    const from = addMonths(a.back, six ? -6 : -12);
    if ((!d.travelSig || a.sig === 'date') && toUTC(from) <= toUTC(today)) out.push(yn('sig', `I-20 的旅行签字，\n是 ${fmtCN(from)}\n以后签的吗？`, `在 I-20 第 2 页。${six ? 'OPT 期间，签一次只管 6 个月。' : '在读期间，签一次管 12 个月。'}`, { field: 'travelSig', label: '直接填签字的日期，以后提醒我', past: true }));
    return out;
  },
  outcome({ p, today }, a, s) {
    const u = isU(p), go = a.go ?? today, back = a.back ?? today, mode = modeOf(p), d = p.docs ?? {};
    if (ended(p, back)) {
      const spring = (schoolById(p.school).breaks ?? []).find((b) => b.go && toUTC(b.go) > toUTC(today) && toUTC(b.back) <= toUTC(p.programEnd));
      const why: Step[] = [
        { key: 'why', tag: '为什么', title: '毕业后的 60 天是宽限期', note: '这期间出境，不能再用现在的身份回来', hot: true },
        { key: 'why2', tag: '还有', title: 'OPT 审批时出境，也有风险', note: '卡和补材料的通知，只寄到美国' }
      ];
      if (p.path?.after === 'study') return { warn: true, info: true, head: '先问学校，\n再订票', sub: `${fmtDay(p.programEnd, today)}毕业以后，要拿新项目的 I-20 才能回来。`, steps: [why[0], { key: 'new', tag: '要先有', title: '新项目的 I-20', note: '毕业后 60 天内、离开美国之前办好' }], go: { label: '去排“我想接着读书”', event: 'study' } };
      return {
        warn: true, info: true, head: '先别订票', sub: `${fmtDay(p.programEnd, today)}毕业以后出境，可能回不来。`,
        steps: [...why, ...(spring ? [{ key: 'alt', tag: '更稳的', title: `${spring.name}回`, note: `${fmtShortCN(spring.go!)}到 ${fmtShortCN(spring.back)}，还没毕业` }] : []), { key: 'alt2', tag: '或者', title: '等 EAD 卡到手、有工作了再回' }],
        go: spring ? { label: `改成${spring.name}回`, answers: { when: spring.id, go: spring.go!, back: spring.back } } : undefined
      };
    }

    const six = sigMonths(p, back) === 6, did = (k: string) => s?.done?.[k];
    const passFrom = addMonths(back, 6), sigFrom = addMonths(back, six ? -6 : -12);
    const read = (v: string | undefined, fact: boolean | undefined): Check['state'] => (fact !== undefined ? (fact ? 'ok' : 'bad') : v === 'ok' || v === 'bad' ? v : 'unk');
    const pass = read(a.pass, d.passport ? toUTC(d.passport) >= toUTC(passFrom) : undefined);
    const visa = read(a.visa, d.visa ? toUTC(d.visa) >= toUTC(back) : undefined);
    // 要到以后才能签的：现在签，回来那天已经过期了
    const sigLater = toUTC(sigFrom) > toUTC(today);
    const sig: Check['state'] = sigLater ? 'later' : read(a.sig, d.travelSig ? toUTC(d.travelSig) >= toUTC(sigFrom) : undefined);
    const checks: Check[] = [
      { key: 'pass', name: '护照', state: did('renew') !== undefined ? 'ok' : pass, text: did('renew') !== undefined ? '已经换了新的' : { ok: '回来之后还有 6 个月以上', bad: '回来之后不够 6 个月', unk: `到期日要在 ${fmtCN(passFrom)}之后`, later: '' }[pass] },
      { key: 'visa', name: '签证', state: visa, text: { ok: '回来那天还有效', bad: did('visa') !== undefined ? '回来那天过期，国内的面谈约好了' : '回来那天过期了，要在国内重新办', unk: `到期日要在 ${fmtCN(back)}之后`, later: '' }[visa] },
      { key: 'sig', name: '旅行签字', state: did('sig') !== undefined ? 'ok' : sig, text: did('sig') !== undefined ? '重签的申请交了，走之前确认拿到' : { ok: '回来那天还管用', bad: '回来那天过期了，走之前要重签', unk: `要是 ${fmtCN(sigFrom)}以后签的`, later: `${fmtDay(sigFrom, today)}以后再签。现在签，回来时就过期了` }[sig] }
    ];
    if (mode === 'opt') {
      const ok = d.eadEnd ? toUTC(d.eadEnd) >= toUTC(back) : undefined;
      checks.push({ key: 'ead', name: 'EAD 卡', state: ok === undefined ? 'unk' : ok ? 'ok' : 'bad', text: ok === undefined ? `到期日要在 ${fmtCN(back)}之后` : ok ? '回来那天还有效，随身带' : '回来那天已经到期，先问学校' });
    }

    const lead = addDays(go, -14), tight = toUTC(lead) < toUTC(today), stay = daysBetween(go, back);
    const unk = checks.filter((x) => x.state === 'unk'), bad = checks.filter((x) => x.state === 'bad' && !(x.key === 'visa' && did('visa') !== undefined));
    const re = u ? '在 iSTART 申请重签 I-20' : '请学校重新签 I-20', reNote = u ? '选 travel，最多 10 个工作日' : '留够学校处理的时间';
    const steps: Step[] = [];
    if (unk.length) steps.push({ key: 'see', date: today, title: `翻一下${unk.map((x) => x.name).join('、')}`, note: '对一对上面写的日子', ask: `${unk.map((x) => x.name).join('、')}看过了吗？`, yes: '看了，填一下', kind: 'fill' });
    if (pass === 'bad') steps.push({ key: 'renew', date: today, title: '先换护照', note: '在美国由领事馆办，换好再订票', hot: true, now: true, ask: '护照换好了吗？', yes: '换好了', again: 7, done: did('renew') });
    if (visa === 'bad') steps.push({ key: 'visa', date: today, title: '约国内的签证面谈', note: stay < 14 ? `在国内只有 ${stay} 天，可能来不及` : '要等多久没有保证，行程多留几天', hot: true, now: true, ask: '签证面谈约上了吗？', yes: '约上了', done: did('visa') });
    if (sig === 'bad' || sig === 'later') {
      const on = sigLater ? later(sigFrom, later(today, addDays(go, -30))) : later(today, lead);
      steps.push({ key: 'sig', date: on, title: re, note: !sigLater && tight ? '最多 10 个工作日，出发前可能赶不上' : reNote, hot: !sigLater, ask: '重签的申请交了吗？', yes: '交了', done: did('sig') });
    }
    const pack: Pack[] = [
      { key: 'passport', title: '护照', note: '连同里面的签证页' },
      { key: 'i20', title: '签过字的 I-20', note: '放随身行李，不要托运' },
      ...(mode === 'opt' ? [{ key: 'ead', title: 'EAD 卡', note: '随身带' }, { key: 'job', title: 'offer 信或在职证明', note: '学校强烈建议带' }] : []),
      { key: 'funds', title: '资金证明', note: '学校强烈建议带，和 I-20 上写的金额对得上' }
    ];
    steps.push(
      { key: 'pack', date: later(today, addDays(go, -2)), title: '东西带齐', note: mode === 'opt' ? '护照、I-20、EAD 卡、在职证明' : '护照、I-20、资金证明', ask: '东西都带齐了吗？', yes: '带齐了', again: 1, done: did('pack') },
      { key: 'back', date: back, title: a.when !== 'dates' && a.when ? '最晚这天回来' : '回美国', note: '回来后存一份新的 I-94', ask: '回到美国、存好新的 I-94 了吗？', yes: '存好了', done: did('back') }
    );
    const base = { checks, steps, pack, finish: 'back' };
    if (did('back') !== undefined) return { ...base, head: '回来了', sub: '这趟办完了。' };
    if (mode === 'opt' && idleOn(p, go, today)) return { ...base, warn: true, head: '先别订票', sub: '没有工作时出境，回来可能会遇到困难。等新工作定了再看。' };
    if (mode === 'pending') return { ...base, warn: true, head: 'OPT 在审批，\n先问学校', sub: '这时出境有风险：补材料的通知和 EAD 卡，只会寄到美国的地址。' };
    const name = bad.length === 1 ? { pass: '先换护照，再订票', visa: '签证要重办，\n先约面谈', sig: '先重签 I-20，再走', ead: 'EAD 不够用，\n先问学校' }[bad[0].key] ?? '' : '';
    const rest = unk.length ? `还有 ${unk.length} 样没看。` : bad.length >= 3 ? (tight ? '这次可能来不及，想想晚一点再走。' : '都办好再订票。') : '其他的都够用。';
    if (bad.length) return { ...base, warn: true, head: bad.length > 1 ? `先办 ${bad.length} 件事，\n再订票` : name, sub: rest };
    if (unk.length) return { ...base, warn: true, head: `还差 ${unk.length} 样没看`, sub: '看完再订票。' };
    return { ...base, head: '可以订票', sub: sig === 'later' && did('sig') === undefined ? `走之前要重签一次 I-20，${fmtDay(steps.find((x) => x.key === 'sig')!.date!, today)}来叫你。` : '几样证件都够用。' };
  }
};
/** 回来那天已经毕业，又没有 OPT：不能用现在的身份回来 */
function ended(p: Profile, back: string): boolean { return modeOf(p) === 'study' && toUTC(back) > toUTC(p.programEnd); }

// ---------- 我找到实习了 ----------

const intern: Def = {
  title: '我找到实习了', hint: '开工之前要先办什么', tag: '实习', station: 4, most: 1,
  questions({ p, today }, _a) {
    const term = (schoolById(p.school).termStarts ?? []).find((x) => toUTC(x) > toUTC(today));
    return [{
      key: 'start', q: '哪天开始上班？', hint: '毕业之前和之后，办的东西不一样。',
      opts: [...(term ? [day(`${fmtShortCN(term)}，开学就开始`, term)] : []), day('还没定', 'tbd')],
      dates: [{ key: 'start', label: '开始那天', min: today }], datesLabel: '选个日子'
    }];
  },
  outcome({ p, today }, a, s) {
    const u = isU(p), start = a.start && a.start !== 'tbd' ? a.start : undefined, did = (k: string) => s?.done?.[k];
    if (start && toUTC(start) > toUTC(p.programEnd)) return {
      warn: true, info: true, head: '那要用 OPT，\n不是 CPT', sub: 'CPT 只能用在毕业之前。',
      steps: [{ key: 'ok', tag: '放心', title: '实习也算就业', note: '每周至少 20 小时、和专业相关就行' }], go: { label: '去排“我要毕业了”', event: 'grad' }
    };
    const by = start ? later(today, addDays(start, -14)) : undefined, tight = !!start && toUTC(addDays(start, -14)) < toUTC(today);
    const steps: Step[] = [
      { key: 'letter', date: today, now: true, title: '让公司把 offer 信写全', note: '地址、起止日期、每周几小时，一样不能少', ask: 'offer 信写全了吗？', yes: '写全了', again: 2, done: did('letter') ?? (['adv', 'cpt', 'i20'].some((k) => did(k) !== undefined) ? '' : undefined) },
      { key: 'adv', date: today, now: true, title: '找学业导师谈', note: '实习要和专业直接相关', ask: '和学业导师谈过了吗？', yes: '谈过了', again: 2, done: did('adv') },
      { key: 'cpt', date: by, tag: by ? undefined : '开工前两周', title: u ? '在 iSTART 交 CPT 申请' : '向学校交 CPT 申请', note: u ? '附上 offer。大约 10 个工作日' : '附上 offer，留够学校处理的时间', hot: tight, ask: 'CPT 申请交了吗？', yes: '交了', done: did('cpt') },
      { key: 'i20', date: start, from: start ? later(today, addDays(start, -4)) : undefined, tag: start ? undefined : '开工前', title: '新 I-20 到手，才能上班', note: '早一天也不行', hot: true, ask: '带 CPT 的新 I-20 到了吗？', yes: '到了', again: 1, done: did('i20') },
      { key: 'day1', date: start, tag: start ? undefined : '第一天', title: '第一天上班，带三样证件', note: '护照、I-94、带 CPT 的 I-20', ask: '开始上班了吗？', yes: '开始了', again: 2, done: did('day1') ?? p.small?.['4.work'] },
      ...(u ? [{ key: 'year', tag: '前提', title: '读满秋、春两个学期', note: '没读满一学年的，先问 ISSS' }] : [{ key: 'year', tag: '前提', title: '先读满一学年' }]),
      { key: 'h20', tag: '学期中', title: '每周最多 20 小时', note: '和校内打工加在一起算' },
      { key: 'full', tag: '全职的', title: '累计别满 12 个月', note: '满了，毕业后就不能再申请 OPT' }
    ];
    if (tight && did('cpt') === undefined) return { warn: true, head: '有点赶，\n今天就去办', sub: `学校大约要 10 个工作日，${fmtDay(start!, today)}可能赶不上。`, steps, finish: 'day1' };
    return { head: '先拿 I-20，\n再开工', sub: start ? '学校处理大约 10 个工作日。' : '日子定了，回来改一下，这里就会倒推。', steps, finish: 'day1' };
  }
};

// ---------- 我想接着读书 ----------

const study: Def = {
  title: '我想接着读书', hint: '学校、截止日、身份怎么接上', tag: '读书', station: 9, most: 2,
  questions({ p }, a) {
    const out: Question[] = [];
    if (onOpt(p) && needEad(p, a)) out.push(eadQuestion(p, 'OPT 结束以后，要在 60 天内接上。'));
    out.push({ key: 'where', q: '去哪读？', hint: '留在本校和换学校，办的东西不一样。', opts: [day(isU(p) ? '留在 UIUC' : '留在本校', 'stay'), day('换学校', 'move'), { ...day('还没录取，先选学校', 'none'), to: { name: 'grad' } }] });
    return out;
  },
  outcome({ p, today }, a, s) {
    const u = isU(p), opt = onOpt(p), end = opt ? p.docs?.eadEnd ?? p.programEnd : p.programEnd, L = addDays(end, 60), did = (k: string) => s?.done?.[k];
    if (a.where === 'none' || !a.where) return { info: true, head: '先选学校，\n录取了再办身份', sub: '选好想申请的，截止日和要准备的材料就排好了。', steps: [{ key: 'L', date: L, title: '最晚办好新 I-20', note: `${opt ? 'OPT 结束' : '毕业'}后 60 天以内` }], go: { label: '去选学校', grad: true } };
    const stop: Step[] = opt ? [{ key: 'stop', tag: '换过去前', title: '先停止工作', note: '等开学的时候，失业天数也在数', hot: true }] : [];
    const open: Step = { key: 'open', date: addMonths(end, 5), title: '新项目最晚这之前开学', note: '中间不能超过 5 个月' };
    const from = later(today, addDays(end, -45));
    if (a.where === 'stay') return {
      head: `${fmtDay(L, today)}之前，\n办好新 I-20`, sub: `就是${opt ? ' OPT 结束' : '毕业'}后 60 天以内。`, finish: 'new',
      steps: [
        { key: 'admit', tag: '录取后', title: '马上申请新项目的 I-20', note: u ? (p.path?.level === 'ms' || p.path?.level === 'phd' ? '在 iSTART 交 Change of Graduate Program' : '先问 ISSS 用哪张表') : '找国际学生办公室' }, ...stop,
        { key: 'new', date: L, from, title: '最晚办好新项目的 I-20', note: '过了，学生记录就会关闭', hot: true, ask: '新项目的 I-20 办好了吗？', yes: '办好了', again: 14, done: did('new') }, open
      ]
    };
    return {
      head: '离开美国之前，\n先把记录转过去', sub: `${opt ? 'OPT 结束' : '毕业'}后 60 天以内要办好。`, finish: 'out',
      steps: [
        { key: 'admit', tag: '录取后', title: u ? '在 iSTART 交 Transfer Out' : '请现在的学校把记录转过去', note: '附录取信和新学校的 SEVIS 学校代码' }, ...stop,
        { key: 'out', date: L, from, title: '最晚办好转出', note: '而且要在离开美国之前', hot: true, ask: '转出办好了吗？', yes: '办好了', again: 14, done: did('out') }, open,
        { key: 'report', tag: '开学后', title: '15 天内向新学校报到' }
      ]
    };
  }
};

// ---------- 我搬家了 ----------

const move: Def = {
  title: '我搬家了', hint: '10 天内要改地址', tag: '搬家', station: 3, most: 1,
  questions({ today }) {
    const sat = nextDow(today, 6), sun = addDays(sat, -6);
    return [{ key: 'day', q: '哪天搬的？', hint: '还没搬的，选打算搬的那天。', opts: [day('今天', today), ...(sun !== today ? [day(`上周末，${fmtShortCN(sun)}`, sun)] : []), ...(sat !== today ? [day(`这周末，${fmtShortCN(sat)}`, sat)] : [])], dates: [{ key: 'day', label: '搬家那天' }], datesLabel: '别的日子' }];
  },
  outcome({ p, today }, a, s) {
    const u = isU(p), d0 = a.day ?? today, by = addDays(d0, 10), did = (k: string) => s?.done?.[k], late = toUTC(by) < toUTC(today);
    const st = appSteps(p, 'opt'), pending = modeOf(p) === 'pending' || (p.app?.kind === 'stem' && !!p.app.steps.filed && !p.app.steps.card);
    const steps: Step[] = [
      { key: 'addr', date: by, from: later(d0, today), title: u ? '最晚这天，在 iSTART 改地址' : '最晚这天，告诉学校新地址', note: late ? '已经过了 10 天，今天就去改' : '搬家后 10 天以内', hot: true, ask: u ? 'iSTART 里的地址改了吗？' : '学校那边的地址改了吗？', yes: '改了', again: 2, done: did('addr') }
    ];
    if (pending) steps.unshift({ key: 'uscis', date: d0, from: later(d0, today), title: '去 USCIS 网站改地址', note: '不改的话，EAD 卡会寄到旧地址', hot: true, ask: 'USCIS 那边的地址改了吗？', yes: '改了', again: 1, done: did('uscis') });
    else if (p.events?.grad && !st.filed) steps.push({ key: 'opt', tag: '注意', title: '申请 OPT 时，填新地址', note: 'EAD 卡会寄到申请里写的地址' });
    return { warn: late && did('addr') === undefined, head: pending ? '两个地方\n要改地址' : '只要改\n一个地方', sub: late ? '10 天已经过了，尽快补上。' : '搬家后 10 天以内。', steps };
  }
};

// ---------- 我要换工作、我现在没工作 ----------

/** first：第一份工作，没有“旧的” */
const report = (p: Profile, first: boolean): { title: string; ask: string } => {
  const x = first ? '公司' : '新公司';
  return isU(p) ? { title: `在 iSTART 报告${x}`, ask: `${x}在 iSTART 报告了吗？` } : { title: `向学校报告${x}`, ask: `${x}报告给学校了吗？` };
};

function lostOutcome({ p, today }: Ctx, s?: SavedEvent): Outcome {
  const u = isU(p), d = p.docs ?? {}, lim = unemploymentLimit(p), jobs = jobsOf(p), start = d.eadStart ?? today, last = lastEnd(jobs), did = (k: string) => s?.done?.[k];
  const from = last && toUTC(addDays(last, 1)) > toUTC(today) ? addDays(last, 1) : today;
  const x = unemployment(start, d.eadEnd, jobs, from, lim);
  const nextAsk = s?.later?.found ?? addDays(s?.on ?? today, 14);
  const found: Step = { key: 'found', date: later(nextAsk, today), title: '来问你找得怎么样', note: '之后每两周问一次', ask: '找到工作了吗？', yes: '找到了', no: '还在找', again: 14, kind: 'job' };
  const stay: Step = { key: 'stay', tag: '这期间', title: '先别出境', note: '没有工作时出境，回来可能会遇到困难', hot: true };
  if (x.phase === 'before') return { head: 'OPT 还没开始，\n先不数天数', sub: `${fmtDay(start, today)}起，没有工作的日子才算。`, steps: [{ key: 'begin', date: start, title: `开始数失业天数，上限 ${lim} 天` }, found], finish: 'found' };
  if (x.left < 0) return { warn: true, head: `已经超过\n${-x.left} 天了`, sub: '今天就联系学校的国际学生办公室。', steps: [{ key: 'call', date: today, title: '联系国际学生办公室', hot: true, ask: '联系过学校了吗？', yes: '联系了', again: 1, done: did('call') }, found], finish: 'found' };
  const full = addDays(from, x.left), eadFirst = !!d.eadEnd && toUTC(d.eadEnd) < toUTC(full);
  const steps: Step[] = [];
  if (last && (daysBetween(last, today) <= 45 || did('report') !== undefined)) {
    const by = addDays(last, 10), late = toUTC(by) < toUTC(today);
    steps.push({ key: 'report', date: by, from: later(last, today), title: u ? '最晚这天更新 iSTART' : '最晚这天告诉学校', note: late ? '已经过了 10 天，今天就更新' : '写上现在没有工作，10 天以内', hot: true, ask: u ? 'iSTART 更新了吗？' : '告诉学校了吗？', yes: '更新了', again: 2, done: did('report') });
  }
  steps.push(found);
  if (eadFirst) steps.push({ key: 'ead', date: d.eadEnd, title: 'EAD 到期', note: '之后有 60 天宽限期', hot: true });
  else {
    if (daysBetween(today, full) > 30) steps.push({ key: 'd30', date: addDays(full, -30), title: '只剩 30 天，想想别的路', note: '接着读书，或者安排离开' });
    steps.push({ key: 'full', date: full, title: `满 ${lim} 天`, note: '超过了，学生记录会被系统自动终止', hot: true });
  }
  return { warn: true, head: `还有 ${x.left} 天，\n到 ${fmtDay(full, today)}`, sub: `已经用了 ${x.used} 天。找到每周至少 20 小时、专业相关的工作，就停止计数。`, steps: [...steps, stay], finish: 'found' };
}

const lost: Def = {
  title: '我现在没工作', hint: '还能待多久，先做什么', tag: '没工作', station: 6, most: 3,
  questions({ p, today }, a) {
    const out: Question[] = [];
    if (needEad(p, a)) out.push(eadQuestion(p, '失业天数，从卡上的开始日期数起。'));
    if (a.ead === 'no') return out;
    const base = baseJobs(p, today), fri = nextDow(today, 5);
    if (openJob(base)) out.push({ key: 'last', q: '最后一天\n是哪天？', hint: '从第二天开始，每天都算失业天数。', opts: [day('今天', today), ...(fri !== today ? [day(`上周五，${fmtShortCN(addDays(fri, -7))}`, addDays(fri, -7)), day(`这周五，${fmtShortCN(fri)}`, fri)] : [])], dates: [{ key: 'last', label: '最后一天' }], datesLabel: '别的日子' });
    else if (!base.length) {
      out.push({ key: 'ever', q: 'OPT 开始以来，\n有过工作吗？', hint: '每周至少 20 小时、和专业相关的才算。', opts: [day('还没有过', 'no'), day('有过，后来没了', 'yes')] });
      if (a.ever === 'yes') out.push({ key: 'span', q: '从哪天\n做到哪天？', hint: '有好几段的，之后可以再加。', opts: [], dates: [{ key: 'from', label: '第一天' }, { key: 'to', label: '最后一天', min: a.from }] });
    }
    return out;
  },
  outcome: (c, a, s) => (a.ead === 'no' ? noCard : lostOutcome(c, s))
};

const change: Def = {
  title: '我要换工作', hint: '中间能空几天，什么时候报告', tag: '换工作', station: 6, most: 4,
  questions({ p, today }, a) {
    const out: Question[] = [], fri = nextDow(today, 5), base = baseJobs(p, today);
    if (needEad(p, a)) out.push(eadQuestion(p, '失业天数，从卡上的开始日期数起。'));
    if (a.ead === 'no') return out;
    if (!openJob(base) || a.job !== undefined) out.push({ key: 'job', q: '现在这份工作，\n哪天开始的？', hint: '用来算之前空过几天。', opts: p.docs?.eadStart ? [day('OPT 第一天就开始了', p.docs.eadStart)] : [], dates: [{ key: 'job', label: '开始那天', max: today }], datesLabel: '别的日子' });
    out.push({ key: 'last', q: '现在这份，\n做到哪天？', opts: [day('今天', today), ...(fri !== today ? [day(`这周五，${fmtShortCN(fri)}`, fri)] : [])], dates: [{ key: 'last', label: '最后一天' }], datesLabel: '别的日子' });
    if (a.last) {
      const mon = nextDow(addDays(a.last, 1), 1);
      out.push({ key: 'start', q: '新的哪天开始？', hint: '还没定也没关系。', opts: [day(`下个周一，${fmtShortCN(mon)}`, mon), day('还没找到', 'none')], dates: [{ key: 'start', label: '第一天', min: addDays(a.last, 1) }], datesLabel: '别的日子' });
    }
    return out;
  },
  outcome(c, a, s) {
    if (a.ead === 'no') return noCard;
    const { p, today } = c, did = (k: string) => s?.done?.[k], first = !a.last, r = report(p, first);
    if (!a.start || a.start === 'none') return { ...lostOutcome(c, s), saveAs: 'lost' };
    const jobs = jobsOf(p), d = p.docs ?? {}, last = a.last || undefined, start = a.start, gap = last ? Math.max(0, daysBetween(last, start) - 1) : 0;
    const x = unemployment(d.eadStart ?? start, d.eadEnd, jobs, start, unemploymentLimit(p));
    const why = '不报告，系统会当作你没有工作', both = !!last && gap < 10;
    const steps: Step[] = [
      ...(last ? [{ key: 'last', date: last, title: '旧工作最后一天' }] : []),
      // 旧工作结束也要 10 天内更新：空得久的，等不到新工作开始再一起报
      ...(last && !both ? [{ key: 'report0', date: addDays(last, 10), from: later(last, today), title: '报告旧工作结束', note: isU(p) ? '在 iSTART 更新，10 天以内' : '告诉学校，10 天以内', hot: true, ask: isU(p) ? '旧工作结束，在 iSTART 报告了吗？' : '旧工作结束，报告学校了吗？', yes: '报告了', again: 2, done: did('report0') }] : []),
      { key: 'start', date: start, title: first ? '第一天上班' : '新工作第一天', note: '每周至少 20 小时、和专业相关', ask: first ? '开始上班了吗？' : '新工作开始了吗？', yes: '开始了', no: '日子改了', kind: 'start', done: did('start') },
      { key: 'report', date: both ? addDays(last!, 10) : addDays(start, 10), from: later(start, today), title: r.title, note: why, hot: true, ask: r.ask, yes: '报告了', again: 2, done: did('report') }
    ];
    if (did('report') !== undefined) return first ? { head: '报告好了', sub: '之后换工作、没工作了，也要在 10 天内更新。', steps, finish: 'report' } : { head: '换好了', sub: '新公司也报告了。', steps, finish: 'report' };
    if (x.left < 0) return { warn: true, head: `中间空 ${gap} 天，\n会超过上限`, sub: `到新工作开始那天，已经超过 ${-x.left} 天。先问学校，能不能早一点开始。`, steps, finish: 'report' };
    if (first) return { warn: x.left <= 10, head: `上班后 10 天内，\n报告公司`, sub: `失业天数已经用了 ${x.used} 天，还剩 ${x.left} 天。有工作就不再累计。`, steps, finish: 'report' };
    return { warn: x.left <= 10, head: gap > 0 ? `中间空 ${gap} 天，\n至少还剩 ${x.left} 天` : `中间没有空档，\n还剩 ${x.left} 天`, sub: gap > 0 ? '周末也算进去了，这是最保守的算法。' : '失业天数不会再多。', steps, finish: 'report' };
  }
};

// ---------- 我想延期 OPT ----------

const stem: Def = {
  title: '我想延期 OPT', hint: '理工科可以再加 24 个月', tag: '延期', station: 7, most: 3,
  questions({ p }, a) {
    const s = appSteps(p, 'stem'), out: Question[] = [];
    if (!p.docs?.eadEnd || a.ead !== undefined) out.push(eadQuestion(p, '到期前 90 天起，可以递交延期。'));
    if (a.ead === 'no') return out;
    if (s.filed) return out;
    if (p.askStem || !p.stem || a.major !== undefined) out.push({ key: 'major', q: '专业在\nSTEM 名单里吗？', hint: 'I-20 第一页印着专业的 CIP 代码，拿它去对名单。', opts: [day('在', 'ok'), day('不在', 'bad'), day('不确定', 'unk')] });
    if (a.major === undefined || a.major === 'ok') out.push({ key: 'ev', q: '公司加入\nE-Verify 了吗？', hint: '问一下公司的 HR。', opts: [day('加入了', 'ok'), day('没有', 'bad'), day('不知道', 'unk')] });
    return out;
  },
  outcome({ p, today }, a, sv) {
    if (a.ead === 'no') return noCard;
    const s = appSteps(p, 'stem'), u = isU(p), D = p.docs?.eadEnd ?? today, E = addDays(D, -90), did = (k: string) => sv?.done?.[k];
    if (a.major === 'bad') return { warn: true, info: true, head: '这条走不了，\n还有两条', sub: '不在 STEM 名单里，不能延期。', steps: [{ key: 'h1b', tag: '3 月前后', title: '请公司登记 H-1B', note: '要抽签。下一次的日期 USCIS 还没有公布' }, { key: 'study', tag: '或者', title: '接着读书', note: '读完可以再有 12 个月 OPT，前提是更高的学位' }], go: { label: '去排“我想接着读书”', event: 'study' } };
    if (a.major === 'unk' && did('major') === undefined) return { warn: true, head: '先弄清一件事', sub: '弄清了，后面的日子就能排。', finish: 'card', steps: [{ key: 'major', date: today, title: '查专业在不在名单里', note: '拿 I-20 第一页的 CIP 代码，去对 STEM 名单', ask: '专业在 STEM 名单里吗？', yes: '查了，填一下', kind: 'fill' }, { key: 'E', date: E, title: '最早能递交的日子' }] };
    if (a.ev && a.ev !== 'ok' && !s.filed) return { warn: true, head: a.ev === 'bad' ? '先和公司谈\nE-Verify' : '先问一句 HR', sub: '公司不加入，就不能申请。', finish: 'card', steps: [{ key: 'ev', date: today, title: '问 HR 一句', note: '公司加入 E-Verify 了吗？没有的话，愿不愿意加入', ask: 'HR 怎么说？', yes: '问了，填一下', again: 3, kind: 'fill' }, { key: 'E', date: E, title: '最早能递交的日子', note: '在那之前谈好就来得及' }, { key: 'D', date: D, title: 'EAD 到期', note: '最晚要在这天之前递交', hot: true }] };

    const asked: Step = { key: 'asked', title: '和公司填 I-983，要新 I-20', note: u ? '在 iSTART 交 OPT STEM I-20 申请' : '找国际学生办公室', ask: 'STEM 的新 I-20 申请交了吗？', yes: '交了', when: '哪天交的？', done: doneOf(s, 'asked') };
    const i20: Step = { key: 'i20', title: '拿到新 I-20', note: '60 天内要递交', ask: '新 I-20 到了吗？', yes: '到了', when: '哪天签发的？（第 1 页的 Date Issued）', done: doneOf(s, 'i20') };
    const filed: Step = { key: 'filed', title: '递交 I-765', ask: '延期的 I-765 交了吗？', yes: '交了', when: '哪天交的？', done: doneOf(s, 'filed') };
    const ends: Step = { key: 'D', date: D, title: '现在的 EAD 到期', note: '交了延期的，可以继续上班最多 180 天', hot: doneOf(s, 'filed') === undefined };
    if (!s.filed && filed.done === undefined && skipped(p, 7, 'filed') !== undefined) return {
      head: '递交了，\n补上是哪天', sub: '补上以后，这里会算等了多久，到时候来问你批了没有。', finish: 'card',
      steps: [{ ...filed, date: today, from: today, ask: '延期的 I-765 是哪天交的？', yes: '补上日期', note: '你已经记过这一步' }, ends]
    };
    if (s.filed) {
      const waited = Math.max(0, daysBetween(s.filed, today)), ok = doneOf(s, 'approved') ?? skipped(p, 7, 'approved');
      const steps: Step[] = [
        past(asked, s.asked), past(i20, s.i20), past(filed, s.filed),
        { key: 'approved', date: addDays(s.filed, 120), from: addDays(s.filed, 90), title: '批准', note: '按平均最长 120 天算，最近常常更久', ask: 'STEM 延期批了吗？', yes: '批了', when: '哪天批的？', again: 14, done: ok },
        { key: 'card', date: s.approved ? addDays(s.approved, 10) : undefined, tag: s.approved ? undefined : '批准后', title: '收到新的 EAD 卡', ask: '新的 EAD 卡到了吗？', yes: '到了', again: 7, kind: 'card', done: doneOf(s, 'card') }, ends
      ];
      if (s.card) return { head: '延期办好了', sub: '之后每 6 个月向学校报告一次。', steps, finish: 'card' };
      return { head: ok !== undefined ? '批了，\n等卡寄到' : waited > 0 ? `已经等了 ${waited} 天` : '交上去了，\n接下来是等', sub: '在 EAD 到期前交的，可以继续上班最多 180 天，或者到出结果为止。', steps, finish: 'card' };
    }
    if (toUTC(today) > toUTC(D)) return { warn: true, info: true, head: '现在的 EAD\n已经到期了', sub: '延期要在到期之前递交。还没交的话，马上联系学校。', steps: [ends] };
    const soon = s.i20 ? today : s.asked ? later(today, addDays(s.asked, 14)) : addDays(today, 14), limit = s.i20 ? sooner(addDays(s.i20, 60), D) : D, file = sooner(later(E, soon), limit), askOn = later(today, addDays(E, -21));
    const steps: Step[] = [
      asked.done !== undefined ? past(asked, s.asked) : { ...asked, date: askOn },
      ...(asked.done === undefined ? [] : [s.i20 ? past(i20, s.i20) : { ...i20, date: later(today, addDays(s.asked ?? today, 14)), from: s.asked ? addDays(s.asked, 7) : today }]),
      { ...filed, date: file, hot: !!s.i20, note: s.i20 ? `最晚 ${fmtDay(limit, today)}：新 I-20 签发后 60 天内，而且在 EAD 到期之前` : file === E ? '最早这天能交：EAD 到期前 90 天' : '越早越好' },
      { ...ends, title: 'USCIS 最晚这天前要收到' }
    ];
    const open = toUTC(today) >= toUTC(E);
    return { warn: daysBetween(today, D) <= 30, head: open ? `现在就能交，\n最晚 ${fmtDay(limit, today)}` : `${fmtDay(E, today)}起，\n可以递交`, sub: open ? '新 I-20 到手就递交，别拖到最后。' : asked.done === undefined && daysBetween(today, askOn) > 0 ? `现在不用做什么，${fmtDay(askOn, today)}来叫你。` : '先把 I-983 和新 I-20 备好。', steps, finish: 'card' };
  }
};

// ---------- 读研的申请：选学校在自己的那一页（screens/Grad.tsx），这里只管把日子排进计划 ----------

const apply: Def = {
  title: '读研的申请', hint: '选学校，截止日和材料就排好', tag: '申请', station: 9, most: 0,
  questions: () => [],
  outcome: ({ p, today }, _a, s) => ({ ...headOf(p, today), checks: needsOf(p, today), steps: applySteps(p, today, s) })
};

// ---------- 报税 ----------

const tax: Def = {
  title: '报税', hint: '没有收入也要寄一张表', tag: '报税', station: 3, most: 2,
  questions: ({ today }) => {
    const y = taxYear(today);
    return [
      { key: 'inc', q: `${y} 年，\n在美国有收入吗？`, hint: '爸妈给的生活费、只减免学费的奖学金，都不算。', opts: [day('没有', 'no'), day('有：工资、助教、发到手里的奖学金、股票', 'yes')] },
      { key: 'y0', q: '哪一年，\n第一次拿 F-1 来美国？', hint: '按日历年算，12 月来的也算一年。以前拿过 J-1 的，从那一年算。', grid: true, opts: [...Array.from({ length: 5 }, (_, i) => day(String(y - i), String(y - i))), day('更早', String(y - 5)), day('今年才来', String(y + 1))] }
    ];
  },
  outcome({ p, today }, a, s) {
    const y = Number(a.year) || taxYear(today), t = TAX_YEARS[y], y0 = Number(a.y0), u = isU(p), did = (k: string) => s?.done?.[k];
    if (!t) return { info: true, head: '新一年的日子，\n还没核对好', sub: '国税局的表每年一月更新。着急的话，先问学校的国际学生办公室。', steps: [] };
    if (a.had) return { info: true, noted: true, head: '报过了', sub: '明年一月再来提醒你。', steps: [] };
    if (y0 > y) return { info: true, noted: true, head: `${y} 年的，\n不用你报`, sub: `${y} 年一天都没在美国，就没有要报的。明年一月再来提醒你。`, steps: [] };
    const fed: Step = { key: 'fed', date: t.yes, from: addDays(t.yes, -21), title: '寄出联邦税', note: '1040-NR，8843 和它放在一起', hot: true, ask: '联邦税寄出去了吗？', yes: '寄了', when: '哪天寄的？', again: 7, done: did('fed') };
    if (y0 <= y - 5) return {
      warn: true, head: did('fed') !== undefined ? `${y} 年的税，\n办完了` : '你可能已经\n算税务居民了', sub: `F-1 的前五个日历年不按居民算，${y} 年你已经过了。这种情况因人而异，我们不往下替你填，免得填错。`, finish: 'fed',
      steps: [
        { key: 'check', date: t.soft, title: '先确认一次身份', note: u ? '学校二月中发的 GLACIER Tax Prep，会先判断你算不算居民' : '问国际学生办公室：学校有没有报税软件，能判断你算不算居民', ask: '身份确认了吗？', yes: '确认了', again: 7, done: did('check') },
        { ...fed, title: '按确认的身份报税', note: '算居民，和美国人一样用 1040；不算，用 1040-NR 加 8843', ask: '税报了吗？', yes: '报了', when: '哪天报的？' }
      ]
    };
    if (a.inc === 'yes') return {
      head: did('fed') !== undefined && did('state') !== undefined ? `${y} 年的税，\n办完了` : `${fmtDay(t.yes, today)}之前，\n联邦和州都要报`, sub: '8843 也要交，和联邦税放在一起，报税软件会一起填好。',
      checks: [{ key: 'turbo', name: '别用 TurboTax', state: 'bad', text: '它填的是美国居民的表，填错了要改' }],
      steps: [
        { key: 'w2', date: t.w2, title: '收 W-2', note: '没收到先找公司要。二月底还没有，打国税局 800-829-1040', ask: 'W-2 收到了吗？', yes: '收到了', again: 5, done: did('w2') },
        { key: 'soft', date: t.soft, title: u ? '等学校的邮件，用 GLACIER 填' : '问学校有没有报税软件', note: u ? '免费的，1040-NR 和 8843 都用它填。名额有限，收到就用' : '很多学校免费给国际学生用，比如 GLACIER、Sprintax', ask: '报税软件能用了吗？', yes: '能用了', again: 7, done: did('soft') },
        { key: 's1042', date: t.s1042, title: '收 1042-S', note: '有奖学金、或者用了税收协定的人才有，别的人不用等' },
        fed,
        { key: 'state', date: t.yes, from: addDays(t.yes, -21), title: u ? '报伊利诺伊州的税' : '看要不要报州税', note: u ? '在伊利诺伊州赚了钱的要报，日子和联邦一样' : '看你在哪个州赚的钱，有的州不收', hot: true, ask: '州税办好了吗？', yes: '办好了', when: '哪天办好的？', again: 7, done: did('state') }
      ]
    };
    const filled = did('form') !== undefined, sent = did('sent') !== undefined;
    return {
      head: sent ? `${y} 年的税，\n办完了` : filled ? '填好了，\n打印出来寄走' : '你只要寄一张表，\n叫 8843', sub: sent ? '表和邮局的回执放在一起，留三年。' : `没有收入也要寄，不用交钱。最晚 ${fmtDay(t.no, today)}。`, finish: 'sent', then: { label: '开始填 8843', to: { name: 'f8843' } },
      steps: [
        { key: 'form', date: s?.on ?? today, now: true, title: '填 8843', note: '大约 5 分钟，大半替你填好了', ask: '8843 填好了吗？', yes: '填好了', again: 3, done: did('form') ?? did('sent') },
        { key: 'print', tag: '填完以后', title: '打印，签字', note: '第 1、2 页。护照号、签名和日期自己手写' },
        { key: 'sent', date: t.no, from: filled ? addDays(did('form') || today, 3) : addDays(t.no, -45), title: '去邮局寄出去', note: '有的学校让学生 4 月 15 日前就寄，早寄没有坏处', hot: true, ask: '8843 寄出去了吗？', yes: '寄了', when: '哪天寄的？', again: 7, done: did('sent') }
      ]
    };
  }
};

export const EVENTS: Record<EventId, Def> = { grad, trip, intern, study, move, change, lost, stem, apply, tax };
/** 第一份工作：借的是“换工作”那一套，名字不能叫“换工作” */
const firstJob = (id: EventId, s: SavedEvent | undefined): boolean => id === 'change' && !!s && !s.a.last;
export const titleOf = (id: EventId, p: Profile, today: string = todayLocal()): string => (firstJob(id, p.events?.[id]) ? '我开始上班了' : id === 'tax' ? `报 ${p.events?.tax?.a.year ?? taxYear(today)} 年的税` : EVENTS[id].title);
/** 点这件事去哪一页 */
export const routeOf = (id: EventId): Route => (id === 'apply' ? { name: 'grad' } : { name: 'event', id });

// ---------- 列表里先放哪几件 ----------

export type Group = 'study' | 'work';
export const groupOf = (p: Profile): Group => (onOpt(p) ? 'work' : 'study');
export function eventList(p: Profile, g: Group, today: string): EventId[] {
  // 报税每个人都有，日子核对过的年份才放；还没去美国的不放
  return [...mainList(p, g, today), ...(taxInfo(today) && p.current !== 1 ? ['tax' as const] : [])];
}
function mainList(p: Profile, g: Group, today: string): EventId[] {
  if (g === 'work') return p.stem || p.askStem || p.events?.stem ? ['change', 'lost', 'trip', 'stem', 'move'] : ['change', 'lost', 'trip', 'study', 'move'];
  if (p.path?.after === 'study') return ['study', 'trip', 'intern', 'move', 'grad'];
  // 离毕业不到一年的，毕业排第一；还早的，先放平时会遇到的
  return daysBetween(today, p.programEnd) <= 365 ? ['grad', 'trip', 'intern', 'study', 'move'] : ['trip', 'intern', 'move', 'grad', 'study'];
}

// ---------- 正在办的几件事 ----------

export interface Active { id: EventId; saved: SavedEvent; out: Outcome; /** 办完了：哪天 */ over?: string }

export const runEvent = (id: EventId, c: Ctx, s: SavedEvent): Outcome => EVENTS[id].outcome(c, s.a, s);

function overOn(out: Outcome): string | undefined {
  const asks = out.steps.filter((x) => x.ask);
  if (out.finish) return asks.find((x) => x.key === out.finish)?.done || undefined;
  return asks.length > 0 && asks.every((x) => x.done !== undefined) ? asks.map((x) => x.done!).sort().pop() || undefined : undefined;
}

const ORDER: EventId[] = ['grad', 'stem', 'change', 'lost', 'trip', 'intern', 'tax', 'apply', 'study', 'move'];
/** 办完的那天还留着，看得见打的勾；第二天起不再出现 */
export function activeEvents(p: Profile, today: string): Active[] {
  const out: Active[] = [];
  for (const id of ORDER) {
    const saved = p.events?.[id];
    if (!saved) continue;
    const r = runEvent(id, { p, today }, saved), over = overOn(r);
    // 选的学校都有结果了、或者一个日子都没填；报税说过“不用报”“报过了”：没有什么要办的
    if ((id === 'apply' || id === 'tax') && !r.steps.length) continue;
    if (over && toUTC(over) < toUTC(today)) continue;
    out.push({ id, saved, out: r, over });
  }
  return out;
}

export interface Row extends Step { id: EventId; tagName: string; /** 先放着：等另一件事 */ hold?: boolean; saved: SavedEvent; over?: string }

export function planRows(p: Profile, today: string): Row[] {
  const act = activeEvents(p, today);
  // 出门那天没有工作、新的也还没定：回国的事先放着
  const go = p.events?.trip?.a.go, waiting = !!go && idleOn(p, go, today);
  const rows = act.flatMap((e) => e.out.steps.filter((x) => x.date).map((x): Row => ({ ...x, id: e.id, tagName: firstJob(e.id, e.saved) ? '上班' : EVENTS[e.id].tag, hold: e.id === 'trip' && waiting, saved: e.saved, over: e.over })));
  return rows.map((r, i) => ({ r, i })).sort((x, y) => toUTC(x.r.date!) - toUTC(y.r.date!) || x.i - y.i).map((x) => x.r);
}

/** 哪天开始来问：到了日子；刚放进计划的当天不问；说过“还没”的，等到约好的那天 */
export function askFrom(r: Row): string {
  const base = r.from && toUTC(r.from) < toUTC(r.date!) ? r.from : r.date!;
  // 刚记下录取的，当场就问去不去
  const first = r.kind === 'go' ? base : later(base, addDays(r.saved.on, 1));
  const wait = r.saved.later?.[r.key];
  return wait ? later(first, wait) : first;
}
const open = (r: Row): boolean => !!r.ask && r.done === undefined && !r.hold && !r.over;
/** 今天该问的，最急的在前 */
export const dueRows = (rows: Row[], today: string): Row[] => rows.filter((r) => open(r) && toUTC(askFrom(r)) <= toUTC(today));
/** 接下来最近的一件 */
export function nextRow(rows: Row[], today: string): Row | undefined {
  const xs = rows.filter(open);
  return xs.find((r) => toUTC(r.date!) <= toUTC(today)) ?? xs[0];
}

/** 一行说清楚下一步：哪天、做什么 */
export function lineOf(r: Row, today: string): string {
  if (toUTC(r.date!) > toUTC(today)) return `${fmtDay(r.date!, today)}，${r.title}`;
  if (r.kind === 'job') return r.ask ?? r.title;
  return toUTC(askFrom(r)) <= toUTC(today) ? `到日子了：${r.title}` : `现在就能做：${r.title}`;
}
/** 办完以后怎么说这一步：“新 I-20 到了吗？”办完就是“新 I-20 到了” */
export const didOf = (r: Row): string => (r.ask?.endsWith('了吗？') ? r.ask.slice(0, -2) : r.title);

// ---------- 几件事之间的关系 ----------

export interface Relation { key: string; hot?: boolean; short: string; title: string; text: string }
export function relationOf(p: Profile, today: string): Relation | null {
  const act = activeEvents(p, today).filter((x) => !x.over), get = (id: EventId) => act.find((x) => x.id === id);
  const g = get('grad'), t = get('trip'), filed = doneOf(appSteps(p, 'opt'), 'filed') !== undefined;
  if (t?.saved.a.go && idleOn(p, t.saved.a.go, today)) return { key: 'lost-trip', hot: true, short: '先别走，等有工作再订票', title: '先别走', text: '没有工作时出境，回来可能会遇到困难。回国的事先放着，等新工作定了再订票。' };
  if (g?.out.clash) return { key: 'clash', hot: true, short: '撞上了，已经帮你错开', title: '撞上了，已经帮你错开', text: `递交 I-765 时人要在美国。原定 ${fmtDay(g.out.clash.from, today)}你在国内，挪到了 ${fmtDay(g.out.clash.to, today)}。` };
  if (g && t?.saved.a.go) {
    const file = g.out.steps.find((x) => x.key === 'filed')?.date;
    if (filed || (file && toUTC(file) <= toUTC(t.saved.a.go))) return { key: 'pending-trip', hot: true, short: '回国那几天，OPT 在审批', title: '回国那几天，OPT 在审批', text: '补材料的通知和 EAD 卡，只寄到美国的地址。先问学校，走之前托人帮你看信箱。' };
  }
  if (get('lost') && get('stem')) return { key: 'lost-stem', hot: true, short: '延期要先有工作', title: '延期要先有工作', text: '要和公司一起填 I-983，公司还要加入 E-Verify。' };
  if (get('change') && get('stem')) return { key: 'change-stem', short: '换公司，延期的表要重填', title: '换公司，延期的表要重填', text: '新公司也要加入 E-Verify，I-983 跟着新公司重新填。延期已经在审批的，换之前先问学校。' };
  if (g && get('study')) return { key: 'grad-study', short: '两条路，最后只能走一条', title: '两条路，最后只能走一条', text: '开始读新项目，没用完的 OPT 就会终止。先都排着，拿到录取再定。' };
  if (g && get('apply')) return { key: 'grad-apply', short: '申请学校和 OPT，不冲突', title: '申请学校和 OPT，不冲突', text: '两边都可以先办。真的开始读新项目时，没用完的 OPT 才会终止。' };
  if (g && get('move') && !filed) return { key: 'grad-move', short: 'I-765 记得填新地址', title: 'I-765 记得填新地址', text: 'EAD 卡会寄到申请里写的地址。' };
  if (get('change') && t) return { key: 'change-trip', short: '出门带新公司的证明', title: '出门带新公司的证明', text: '回来时，用新公司的 offer 信或在职证明。' };
  if (g && get('intern')) return { key: 'grad-intern', short: '这两件不冲突', title: '这两件不冲突', text: '兼职 CPT 不影响毕业后的 OPT；全职的，累计别满 12 个月。' };
  return null;
}

// ---------- 放进计划、拿掉、办完一步 ----------

/** 到了哪一步，路线自己往前走 */
function advance(p: Profile, to: number): Partial<Profile> { return p.current < to ? moveTo(p, to).patch : {}; }

export function addEvent(p: Profile, id: EventId, a: Answers, today: string): Partial<Profile> {
  const facts = factsOf(id, { p, today }, a), q = { ...p, ...facts };
  const to = EVENTS[id].outcome({ p: q, today }, a).saveAs ?? id;
  const events = { ...p.events };
  const jobs = id === 'change' || id === 'lost' ? baseJobs(p, today) : undefined;
  // 换工作和没工作是同一条线上的事，只留一件
  if (to === 'change' || to === 'lost') { delete events.change; delete events.lost; }
  // 报税：记下报的是哪一年的，明年才知道要重新来一遍
  events[to] = { a: id === 'tax' ? { ...a, year: String(taxYear(today)) } : a, on: today, ...(jobs ? { jobs } : {}) };
  const patch: Partial<Profile> = { ...facts, events };
  if (id === 'trip') patch.trip = { ...p.trip, back: a.back, mode: modeOf(p), packed: p.trip?.back === a.back ? p.trip?.packed : {} };
  if (id === 'stem' && a.major && a.major !== 'unk') { patch.stem = a.major === 'ok'; patch.askStem = false; }
  if (id === 'stem') delete events.grad;
  if (id === 'grad' && facts.app) Object.assign(patch, advance({ ...p, ...patch }, 5));
  if (jobs && p.docs?.eadStart && toUTC(p.docs.eadStart) <= toUTC(today)) Object.assign(patch, advance({ ...p, ...patch }, 6));
  return patch;
}

export function removeEvent(p: Profile, id: EventId, today: string): Partial<Profile> {
  const events = { ...p.events }, was = events[id];
  delete events[id];
  const over = activeEvents(p, today).find((x) => x.id === id)?.over;
  // 读研的申请：选了的学校也一起删，不然列表里没有了，点进去还在
  return { events, ...(was?.jobs && !over ? { jobs: was.jobs } : {}), ...(id === 'trip' ? { trip: { ...p.trip, back: undefined } } : {}), ...(id === 'apply' ? { grad: [] } : {}) };
}

const isApp = (id: EventId, key: string): key is StepKey => (id === 'grad' || id === 'stem') && (APP_KEYS as string[]).includes(key);

/** 这一步办完了。on 是哪天办的；extra 是多填的东西（卡上的日子、新工作的日子） */
export function markStep(p: Profile, id: EventId, key: string, on: string, today: string, extra: Answers = {}): Partial<Profile> {
  const s = p.events?.[id];
  if (!s) return {};
  const put = (id2: EventId, v: SavedEvent) => ({ events: { ...p.events, [id2]: v } });
  if (id === 'apply') {
    const k = parseKey(key);
    if (k?.t === 'p') return setStatus(p, k.n, 'sent', on);
    if (k?.t === 'g') { const x = p.grad?.find((y) => y.id === k.n), where = x && whereOf(p, x); return where ? addEvent(p, 'study', { where }, today) : {}; }
    // 面试、候补还没完：过两周再来问
    if (k?.t === 'r') return { ...setStatus(p, k.n, extra.res ?? 'admit', on), ...(['wait', 'interview'].includes(extra.res) ? put(id, { ...s, later: { ...s.later, [key]: addDays(today, 14) } }) : {}) };
  }
  if (isApp(id, key)) {
    const kind: AppKind = id === 'grad' ? 'opt' : 'stem', steps: Steps = { ...appSteps(p, kind), [key]: on };
    const patch: Partial<Profile> = { app: { kind, steps } };
    if (kind === 'opt') {
      patch.checked = { ...p.checked, '5-0': true, ...(key === 'filed' ? { [FILED_TODO]: true } : {}) };
      if (key === 'i20') patch.i20Issued = on;
    }
    // 延期的新卡只换到期日：失业天数要从第一张卡的开始日期一直数下来
    if (key === 'card') patch.docs = { ...p.docs, ...(kind === 'opt' && extra.eadStart ? { eadStart: extra.eadStart } : {}), ...(extra.eadEnd ? { eadEnd: extra.eadEnd } : {}) };
    Object.assign(patch, advance({ ...p, ...patch }, kind === 'stem' ? (p.current === 6 ? 7 : p.current) : key === 'card' ? 6 : 5));
    return patch;
  }
  if (id === 'lost' && key === 'found' && extra.start) {
    const jobs = [...jobsOf(p), { start: extra.start }], events = { ...p.events };
    delete events.lost;
    events.change = { a: { last: lastEnd(jobsOf(p)) ?? '', start: extra.start }, on: addDays(today, -1), jobs: s.jobs, ...(s.done?.report !== undefined ? { done: { report0: s.done.report } } : {}) };
    return { jobs, events };
  }
  if (id === 'change' && key === 'start' && extra.start) {
    const jobs = jobsOf(p).map((j) => (!j.end && j.start === s.a.start ? { ...j, start: extra.start } : j));
    return { jobs, ...put(id, { ...s, a: { ...s.a, start: extra.start } }) };
  }
  if (id === 'intern' && key === 'cpt') return { ...put(id, { ...s, done: { ...s.done, [key]: on } }), ...advance(p, 4) };
  return put(id, { ...s, done: { ...s.done, [key]: on } });
}

/** 勾错了：这一步和它后面的都收回 */
export function unmarkStep(p: Profile, id: EventId, key: string): Partial<Profile> {
  const s = p.events?.[id];
  if (!s) return {};
  const k = id === 'apply' ? parseKey(key) : null;
  if (k?.t === 'p') return setStatus(p, k.n, 'todo', '');
  if (k?.t === 'r') return setStatus(p, k.n, 'sent', p.grad?.find((x) => x.id === k.n)?.sent ?? '');
  if (isApp(id, key)) {
    const kind: AppKind = id === 'grad' ? 'opt' : 'stem', steps = appSteps(p, kind);
    for (const k of APP_KEYS.slice(APP_KEYS.indexOf(key))) delete steps[k];
    return { app: { kind, steps }, ...(kind === 'opt' ? { checked: { ...p.checked, [FILED_TODO]: !!steps.filed, ...(key === 'asked' ? { '5-0': false } : {}) }, ...(steps.i20 ? {} : { i20Issued: undefined }) } : {}) };
  }
  const done = { ...s.done };
  delete done[key];
  return { events: { ...p.events, [id]: { ...s, done } } };
}

/** 计划里还在用的那个日子：实习和新工作哪天开始，旧工作做到哪天。已经办过的、没有的，是空的 */
export function planDay(s: SavedEvent, id: EventId, which: 'from' | 'last'): string | undefined {
  const iso = (x?: string): string | undefined => (x && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : undefined);
  if (which === 'from') return id === 'intern' ? (s.done?.day1 === undefined ? iso(s.a.start) : undefined) : id === 'change' ? (s.done?.start === undefined ? iso(s.a.start) : undefined) : undefined;
  return (id === 'change' && s.done?.report0 === undefined) || (id === 'lost' && s.done?.report === undefined) ? iso(s.a.last) : undefined;
}

/** 说“还没”：过几天再问。离最后期限近的，隔得短一点 */
export function askLater(p: Profile, r: Row, today: string): { patch: Partial<Profile>; on: string } {
  const gap = r.hot && !r.now && daysBetween(today, r.date!) <= 7 ? 1 : r.again ?? 3, on = addDays(today, gap);
  return { on, patch: { events: { ...p.events, [r.id]: { ...r.saved, later: { ...r.saved.later, [r.key]: on } } } } };
}

/** 证件看过了，要回去补上：把“现在看不到”的那几题重新问一遍 */
export function refill(a: Answers): Answers {
  return { ...Object.fromEntries(Object.entries(a).filter(([k, v]) => v !== 'unk' && v !== undefined && !(k === 'ev' && v !== 'ok'))), fill: '1' };
}
