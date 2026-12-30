// 两个工具背后的计算：申请进度（OPT / STEM 延期的 I-765 走到哪一步）和倒推计划（想哪天入职，往回算每件事最晚哪天做）。
// 用到的数字都来自知识库里核对过的规则：毕业前 90 天到毕业后 60 天、新 I-20 后 30 天（STEM 是 60 天）、
// 学校出件最多 10 个工作日、学校给的平均审批时间 90 到 120 天（最近实际常常更久）、加急 30 个工作日。算出来的都是估算。
import { addDays, daysBetween, fmtCN, toUTC } from './dates';

export type AppKind = 'opt' | 'stem';
export const APP_STEPS = [
  { key: 'asked', label: '向学校申请新 I-20' },
  { key: 'i20', label: '拿到新 I-20' },
  { key: 'filed', label: '递交 I-765' },
  { key: 'receipt', label: '收到收据（Notice of Action）' },
  { key: 'approved', label: '批准' },
  { key: 'card', label: '收到 EAD 卡' }
] as const;
export type StepKey = (typeof APP_STEPS)[number]['key'];
export type Steps = Partial<Record<StepKey, string>>;
export interface Note { tone: 'info' | 'warn' | 'bad'; text: string }
export interface AppView { done: number; waited?: number; fileBy?: string; notes: Note[] }

export function appView(kind: AppKind, steps: Steps, today: string): AppView {
  const notes: Note[] = [];
  const done = APP_STEPS.filter((s) => steps[s.key]).length;
  const out: AppView = { done, notes };

  const dates = APP_STEPS.map((s) => steps[s.key]).filter(Boolean) as string[];
  if (dates.some((d, i) => i > 0 && toUTC(d) < toUTC(dates[i - 1]))) notes.push({ tone: 'warn', text: '有一步的日期比前一步还早，检查一下是不是填错了。' });

  if (steps.i20 && !steps.filed) {
    const limit = kind === 'opt' ? 30 : 60;
    const fileBy = addDays(steps.i20, limit);
    const left = daysBetween(today, fileBy);
    out.fileBy = fileBy;
    notes.push(left < 0
      ? { tone: 'bad', text: `新 I-20 签发后 ${limit} 天内 USCIS 要收到申请，最晚是 ${fmtCN(fileBy)}，已经过了 ${-left} 天。马上联系学校，可能要重新出 I-20。` }
      : { tone: left <= 7 ? 'warn' : 'info', text: `新 I-20 签发后 ${limit} 天内 USCIS 要收到申请：最晚 ${fmtCN(fileBy)}，还有 ${left} 天。` });
  }
  if (steps.filed && !steps.approved) {
    const waited = Math.max(0, daysBetween(steps.filed, today));
    out.waited = waited;
    notes.push({ tone: 'info', text: `递交后已经等了 ${waited} 天。学校页面写的平均是 90 到 120 天，最近常常更久，要好几个月。` });
    if (waited > 120) notes.push({ tone: 'warn', text: '已经超过学校说的平均时间。最近审批普遍偏慢，这不等于出了问题。可以在 USCIS 网站用收据上的号码查进度，或者问学校；加急也可以这时候再加。' });
    if (!steps.receipt && waited > 21) notes.push({ tone: 'warn', text: '递交后两三周一般会收到收据。还没收到的话，查一下邮箱和 USCIS 账号。' });
    if (kind === 'stem') notes.push({ tone: 'info', text: '只要是在现有 EAD 到期之前递交的，等审批期间可以继续工作最多 180 天。' });
  }
  if (steps.approved && !steps.card) notes.push({ tone: 'info', text: '批准之后，卡会寄到申请里填的美国地址。这期间搬家，要先去 USCIS 改地址。' });
  if (steps.card) notes.push({ tone: 'info', text: kind === 'opt' ? '卡到了。到了卡上的开始日期才能上班；开始工作后 10 天内报告雇主。把卡上的日期填进“证件有效期”，失业天数和到期提醒就能用了。' : '卡到了。之后每 6 个月向学校报告一次；把新卡的结束日期更新到“证件有效期”里。' });
  return out;
}

export interface PlanItem { date: string; title: string; note?: string; past: boolean; key: string }
export interface Plan { items: PlanItem[]; warns: Note[]; optStart: string }

/** start：想哪天开始上班；不填时只给出窗口 */
export function makePlan(programEnd: string, start: string | undefined, premium: boolean, today: string): Plan {
  const earliest = addDays(programEnd, -90), latest = addDays(programEnd, 60), firstStart = addDays(programEnd, 1);
  const warns: Note[] = [];
  let optStart = start ?? firstStart;
  if (start && toUTC(start) <= toUTC(programEnd)) {
    optStart = firstStart;
    warns.push({ tone: 'warn', text: `毕业后的 OPT 最早从毕业第二天（${fmtCN(firstStart)}）开始。毕业之前想上班，要用 CPT。` });
  } else if (start && toUTC(start) > toUTC(latest)) {
    optStart = latest;
    const gap = daysBetween(latest, start);
    warns.push({ tone: gap > 90 ? 'bad' : 'warn', text: `OPT 的开始日期最晚只能选 ${fmtCN(latest)}。从那天到你入职，中间的 ${gap} 天会算作失业天数${gap > 90 ? '，已经超过 90 天的上限，这样行不通' : '（上限 90 天）'}。` });
  }
  const proc = premium ? 45 : 120;
  let fileBy = addDays(optStart, -proc);
  if (toUTC(fileBy) < toUTC(earliest)) {
    fileBy = earliest;
    if (!premium && start) warns.push({ tone: 'warn', text: '按平均最长 120 天算，就算最早那天递交，也可能赶不上你想入职的日子。可以考虑加急：另加 1,780 美元，30 个工作日内出结果。' });
  }
  if (toUTC(fileBy) > toUTC(latest)) fileBy = latest;
  const askBy = addDays(fileBy, -14);
  const raw: Omit<PlanItem, 'past'>[] = [
    { key: 'ask', date: askBy, title: '向学校申请带 OPT 推荐的新 I-20', note: '学校出件最多 10 个工作日，所以提前两周。也别太早：新 I-20 出来后 30 天内必须递交。' },
    { key: 'earliest', date: earliest, title: '最早可以递交 I-765', note: '毕业前 90 天' },
    { key: 'file', date: fileBy, title: '建议在这天之前递交 I-765', note: premium ? '按加急 30 个工作日（约 6 周）算' : '按学校给的平均最长 120 天算。最近常常更久，能再早就再早' },
    { key: 'end', date: programEnd, title: '毕业（项目结束日期）' },
    { key: 'start', date: optStart, title: 'OPT 开始日期', note: '可以选毕业第二天到毕业后第 60 天之间的任意一天；USCIS 会按实际情况定' },
    { key: 'latest', date: latest, title: '最晚递交日', note: '毕业后第 60 天，过了就不能再申请' }
  ];
  if (start && start !== optStart) raw.push({ key: 'work', date: start, title: '你想入职的日子' });
  const items = raw.map((x) => ({ ...x, past: toUTC(x.date) < toUTC(today) })).sort((a, b) => toUTC(a.date) - toUTC(b.date));
  if (toUTC(askBy) < toUTC(today) && toUTC(latest) >= toUTC(today)) warns.push({ tone: 'warn', text: '按这个计划，向学校申请 I-20 的日子已经过了。现在就去申请，其余日期会相应变紧。' });
  if (toUTC(latest) < toUTC(today)) warns.push({ tone: 'bad', text: '最晚递交日已经过了。如果还没递交，马上联系学校。' });
  return { items, warns, optStart };
}
