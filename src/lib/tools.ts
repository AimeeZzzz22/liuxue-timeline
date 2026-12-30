// 三个工具背后的计算：证件有效期、OPT 失业天数、出入境前检查。
// 只用日期，不存证件号码和照片；这些内容只留在这台手机上，不会发给爸妈，也不会上传。
import { addDays, addMonths, daysBetween, toUTC } from './dates';
import type { Profile } from './store';

export type DocKey = 'passport' | 'visa' | 'travelSig' | 'ead' | 'i20';
export type DocState = 'empty' | 'ok' | 'soon' | 'expired';

export interface DocInfo {
  key: DocKey;
  name: string;
  state: DocState;
  /** 有效到哪天 */
  until?: string;
  daysLeft?: number;
  /** 这一条现在该注意什么 */
  note: string;
}

/** 是不是已经在 OPT 期间（旅行签字的有效期因此是 6 个月而不是 12 个月） */
export function onOpt(p: Profile): boolean {
  return p.current >= 6;
}

/** 旅行签字管到哪天：在读 12 个月，OPT 期间 6 个月 */
export function travelSigUntil(signed: string, opt: boolean): string {
  return addMonths(signed, opt ? 6 : 12);
}

function grade(until: string | undefined, today: string, soonDays: number): { state: DocState; daysLeft?: number } {
  if (!until) return { state: 'empty' };
  const daysLeft = daysBetween(today, until);
  return { state: daysLeft < 0 ? 'expired' : daysLeft <= soonDays ? 'soon' : 'ok', daysLeft };
}

export function docInfos(p: Profile, today: string): DocInfo[] {
  const d = p.docs ?? {};
  const opt = onOpt(p);
  const out: DocInfo[] = [];

  const passport = grade(d.passport, today, 180);
  out.push({
    key: 'passport', name: '护照', until: d.passport, ...passport,
    note: passport.state === 'empty' ? '填护照上的有效期至。'
      : passport.state === 'expired' ? '护照已过期，先去领事馆换发。'
      : passport.state === 'soon' ? '不到 6 个月了。再入境时一般要求护照在入境那天之后还有 6 个月有效期，尽早换发。'
      : '再入境时，护照一般要在入境那天之后还有 6 个月有效期。'
  });

  const visa = grade(d.visa, today, 60);
  out.push({
    key: 'visa', name: 'F-1 签证', until: d.visa, ...visa,
    note: visa.state === 'empty' ? '填签证页上的 Expiration Date。'
      : visa.state === 'expired' ? '签证过期不影响你在美国境内的身份。但下次出境后，要重新办签证才能回来。'
      : visa.state === 'soon' ? '快到期了。人在美国不受影响；之后出境的话，要重新办签证才能回来。'
      : '签证只管入境。人在美国、身份有效时，签证过期没有关系。'
  });

  const sigUntil = d.travelSig ? travelSigUntil(d.travelSig, opt) : undefined;
  const sig = grade(sigUntil, today, 30);
  out.push({
    key: 'travelSig', name: '旅行签字', until: sigUntil, ...sig,
    note: sig.state === 'empty' ? '填 I-20 第 2 页上最近一次签字的日期。'
      : sig.state === 'expired' ? '已经过了有效期。不出境不用管；出境前要请学校重新签。'
      : sig.state === 'soon' ? '快到期了。近期要出境的话，先请学校重新签。'
      : opt ? 'OPT 期间一次签字管 6 个月。' : '在读期间一次签字管 12 个月；开始 OPT 之后变成 6 个月。'
  });

  if (opt) {
    const ead = grade(d.eadEnd, today, 90);
    out.push({
      key: 'ead', name: 'EAD 工卡', until: d.eadEnd, ...ead,
      note: ead.state === 'empty' ? '填 EAD 卡上的结束日期。'
        : ead.state === 'expired' ? '已到期，不能再凭这张卡工作。到期后有 60 天宽限期。'
        : ead.state === 'soon' ? (p.stem ? '到期前 90 天内可以递交 STEM 延期，要在到期之前被 USCIS 收到。' : '快到期了。到期后不能继续工作，之后有 60 天宽限期。')
        : (p.stem ? '到期前 90 天起，可以递交 STEM 延期。' : '到期后不能继续工作，之后有 60 天宽限期。')
    });
  } else {
    const i20 = grade(p.programEnd, today, 90);
    out.push({
      key: 'i20', name: 'I-20 项目结束日期', until: p.programEnd, ...i20,
      note: i20.state === 'expired' ? '项目已结束。之后是 60 天宽限期；这期间出境，就不能用现在的身份回来。'
        : i20.state === 'soon' ? '最早可以在这一天之前 90 天递交 OPT。毕不了业的话，要在这一天之前申请延期。'
        : '这是在“我的”里填的日期。毕不了业要在这一天之前向学校申请延期。'
    });
  }
  return out;
}

/**
 * 值得在主屏提醒的事。护照和 EAD 快到期总是提醒；
 * 签证和旅行签字只在出境时才用得上，所以只有在"出入境前检查"里填了还没到的回程日期时才提醒，免得平白吓人。
 */
export function docAlerts(p: Profile, today: string): DocInfo[] {
  const back = p.trip?.back;
  const travelling = !!back && daysBetween(today, back) >= 0;
  return docInfos(p, today).filter((x) => (x.state === 'soon' || x.state === 'expired') && (x.key === 'passport' || x.key === 'ead' || (travelling && (x.key === 'visa' || x.key === 'travelSig'))));
}

export interface Job { start: string; end?: string }

export interface Unemployment {
  /** OPT 还没开始 / 正在计 / 已结束 */
  phase: 'before' | 'running' | 'ended';
  used: number;
  limit: number;
  left: number;
  /** 今天有没有工作 */
  employedToday: boolean;
  /** 从今天起一直没有工作的话，哪天满额。有工作、已超过或 OPT 已结束时没有 */
  fullOn?: string;
}

/**
 * 失业天数：从 OPT 开始日算到昨天（今天还没过完，不算），不在任何一段工作里的日子都算。
 * 两段工作之间的空档这里全部计入，是偏保守的算法；官方的计数以 SEVIS 为准。
 */
export function unemployment(optStart: string, optEnd: string | undefined, jobs: Job[], today: string, limit: number): Unemployment {
  const startMs = toUTC(optStart);
  const endMs = optEnd ? toUTC(optEnd) : Infinity;
  const todayMs = toUTC(today);
  const DAY = 86400000;
  const covered = (ms: number) => jobs.some((j) => j.start && toUTC(j.start) <= ms && (!j.end || ms <= toUTC(j.end)));
  let used = 0;
  // 最多三年多一点，一天一天数就够快了
  for (let ms = startMs; ms < todayMs && ms <= endMs; ms += DAY) if (!covered(ms)) used++;
  const phase = todayMs < startMs ? 'before' : todayMs > endMs ? 'ended' : 'running';
  const employedToday = covered(todayMs);
  const left = limit - used;
  const res: Unemployment = { phase, used, limit, left, employedToday };
  if (phase === 'running' && !employedToday && left >= 0) {
    const full = addDays(today, left);
    if (toUTC(full) <= endMs) res.fullOn = full;
  }
  return res;
}

export function unemploymentLimit(p: Profile): number {
  return p.stem && p.current >= 7 ? 150 : 90;
}

export type TripMode = 'study' | 'pending' | 'opt';
export type CheckState = 'ok' | 'fix' | 'unknown' | 'info' | 'todo';

export interface TripCheck {
  key: string;
  title: string;
  state: CheckState;
  detail: string;
}

export function defaultTripMode(p: Profile): TripMode {
  return p.current >= 6 ? 'opt' : p.current === 5 ? 'pending' : 'study';
}

/** back：打算哪天回到美国。state 为 todo 的是要自己带、自己确认的东西，界面上可以勾 */
export function tripChecks(p: Profile, mode: TripMode, back: string | undefined): TripCheck[] {
  const d = p.docs ?? {};
  const out: TripCheck[] = [];
  const need = '先填回美国的日期';
  const opt = mode === 'opt';

  if (!d.passport) out.push({ key: 'passport', title: '护照', state: 'unknown', detail: '在“证件有效期”里填上护照的有效期，这里就能帮你判断。' });
  else if (!back) out.push({ key: 'passport', title: '护照', state: 'unknown', detail: need + '。' });
  else {
    const ok = toUTC(d.passport) >= toUTC(addMonths(back, 6));
    out.push({ key: 'passport', title: '护照', state: ok ? 'ok' : 'fix', detail: ok ? '回来那天之后还有 6 个月以上有效期。' : '回来那天之后不足 6 个月有效期。出发前先换发护照；个别国家有豁免，以学校页面为准。' });
  }

  if (!d.visa) out.push({ key: 'visa', title: 'F-1 签证', state: 'unknown', detail: '在“证件有效期”里填上签证的到期日。' });
  else if (!back) out.push({ key: 'visa', title: 'F-1 签证', state: 'unknown', detail: need + '。' });
  else {
    const ok = toUTC(d.visa) >= toUTC(back);
    out.push({ key: 'visa', title: 'F-1 签证', state: ok ? 'ok' : 'fix', detail: ok ? '回来那天签证还有效。' : '回来那天签证已经过期，要在境外重新办。面谈一般要在居住国或国籍国预约，能不能办下来、要等多久都没有保证，行程要留余量。' });
  }

  if (!d.travelSig) out.push({ key: 'sig', title: '旅行签字', state: 'unknown', detail: '在“证件有效期”里填上 I-20 第 2 页最近一次签字的日期。' });
  else if (!back) out.push({ key: 'sig', title: '旅行签字', state: 'unknown', detail: need + '。' });
  else {
    const until = travelSigUntil(d.travelSig, opt);
    const ok = toUTC(until) >= toUTC(back);
    out.push({ key: 'sig', title: '旅行签字', state: ok ? 'ok' : 'fix', detail: ok ? `回来那天还在有效期内（${opt ? 'OPT 期间管 6 个月' : '在读期间管 12 个月'}）。` : `回来那天已经过了有效期（${opt ? 'OPT 期间只管 6 个月' : '在读期间管 12 个月'}）。出发前请学校重新签。` });
  }

  if (opt) {
    if (!d.eadEnd) out.push({ key: 'ead', title: 'EAD 工卡', state: 'unknown', detail: '在“证件有效期”里填上 EAD 的结束日期。' });
    else if (!back) out.push({ key: 'ead', title: 'EAD 工卡', state: 'unknown', detail: need + '。' });
    else {
      const ok = toUTC(d.eadEnd) >= toUTC(back);
      out.push({ key: 'ead', title: 'EAD 工卡', state: ok ? 'ok' : 'fix', detail: ok ? '回来那天 EAD 还有效。卡要随身带。' : '回来那天 EAD 已经到期。出发前先问学校。' });
    }
    out.push({ key: 'job', title: '雇主的 offer 信或在职证明', state: 'todo', detail: '学校强烈建议带上。没有工作时出境，回来可能会遇到困难。' });
  }

  if (mode === 'pending') {
    out.push({ key: 'pending', title: 'OPT 还在审批', state: 'info', detail: '这时候出境有风险：补材料通知和 EAD 卡只会寄到美国的地址，项目结束后再入境也可能被要求出示 EAD。出发前先问学校。' });
  }

  if (mode === 'study' && back && toUTC(back) > toUTC(p.programEnd)) {
    out.push({ key: 'ended', title: '回来那天已经过了项目结束日期', state: 'fix', detail: '项目结束后的 60 天宽限期里出境，就不能用现在的身份再入境。出发前先问学校。' });
  }

  out.push({ key: 'i20', title: '带上最新的 I-20', state: 'todo', detail: '带签过字的那一份，放随身行李，不要托运。' });
  out.push({ key: 'funds', title: '资金证明', state: 'todo', detail: '学校强烈建议带，和 I-20 上写的金额对得上。' });
  out.push({ key: 'i94', title: '回来后保存新的 I-94', state: 'todo', detail: '每次入境都会生成新的记录，在 CBP 的 I-94 网站查到后存一份。' });
  return out;
}
