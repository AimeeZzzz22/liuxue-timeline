// 证件有效期和 OPT 失业天数的计算。“我要回国一趟”“我现在没工作”这些事（events.ts）也用它。
// 只用日期，不存证件号码和照片；这些内容不会发给爸妈；不登录时只留在这台手机上。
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
export function onOpt(p: Pick<Profile, 'current'>): boolean {
  return p.current >= 6 && p.current <= 8;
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
 * 签证和旅行签字只在出境时才用得上，所以只有计划了回国、还没回来时才提醒，免得平白吓人。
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
  return p.stem && p.current >= 7 && onOpt(p) ? 150 : 90;
}
