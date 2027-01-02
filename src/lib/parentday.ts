// 爸妈那几页共用的：孩子那边现在几点、今天上不上课、爸妈自己这边和那边差几个小时。
import { useEffect, useState } from 'react';
import { helpCtx, type HelpCtx } from '../content/help';
import { schoolById, type School } from '../content/schools';
import { daysBetween, fmtShortCN, todayLocal, toUTC } from './dates';
import { isShared, useIsPreview, useViewProfile } from './store';
import { CHINA, gapHours, nowAt, type Day, type Place, type There } from './there';

/** 还在学校里读书的几步：入学、在读、实习、申请 OPT，和接着读下一个学位 */
export const studying = (step: number): boolean => (step >= 2 && step <= 5) || step === 9;

const inBreak = (s: School, d: string) => (s.breaks ?? []).find((b) => b.go && d >= b.go && d <= b.back);
/** 这天学校上不上课。校历没收进来的学期，按大概的月份算 */
export function inClass(s: School, d: string): boolean {
  if (inBreak(s, d)) return false;
  const ts = Object.values(s.terms ?? {}), last = ts.map((t) => t.end).sort().pop();
  if (ts.some((t) => d >= t.start && d <= t.end)) return true;
  if (last && d <= last) return false;
  const md = d.slice(5);
  return (md >= '01-20' && md <= '05-10') || (md >= '08-25' && md <= '12-15');
}
/** 学校这几天：放假、快开学。正常上课的时候不说 */
export function schoolLine(s: School, d: string): string | null {
  const b = inBreak(s, d);
  if (b) return `学校在放${b.name}，${fmtShortCN(b.back)}结束。`;
  if (inClass(s, d)) return null;
  const next = (s.termStarts ?? []).filter((x) => x > d).sort()[0], n = next ? daysBetween(d, next) : 0;
  return next && n <= 60 ? `学校在放假，${n === 1 ? '明天' : `还有 ${n} 天`}开学。` : null;
}
/** 那边的这一天，白天在做什么 */
export function dayOf(step: number, s: School, d: string): Day {
  const w = new Date(toUTC(d)).getUTCDay();
  if (w === 0 || w === 6) return 'off';
  return studying(step) ? (inClass(s, d) ? 'class' : 'off') : 'work';
}

export interface ParentNow {
  school: School;
  place?: Place;
  /** 那边现在 */
  there?: There;
  day: Day;
  /** 爸妈这边比那边早几个小时，和“爸妈这边”怎么称呼 */
  gap: number;
  here: '国内' | '您这边';
  ctx: HelpCtx;
}
/** 一分钟走一次，切回来时马上走一次 */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const f = (): void => setNow(Date.now());
    const t = setInterval(f, 10000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, []);
  return now;
}
export function useParentNow(): ParentNow {
  const p = useViewProfile(), preview = useIsPreview(), now = useNow(), school = schoolById(p.school), place = school.place;
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone || CHINA;
  // 孩子自己看预览时人多半在美国，按爸妈在国内算
  const zone = preview ? CHINA : mine, there = place && nowAt(place.tz, now), gap = place ? gapHours(place.tz, now, zone) : 0;
  const today = todayLocal(new Date(now));
  return {
    school, place, there, gap, day: there ? dayOf(p.current, school, there.day) : 'off',
    here: place && gapHours(place.tz, now, CHINA) !== gap ? '您这边' : '国内',
    ctx: helpCtx({ current: p.current, school, today, end: isShared(p, 'deadlines') ? p.programEnd : undefined, there, off: !inClass(school, there?.day ?? today) })
  };
}
