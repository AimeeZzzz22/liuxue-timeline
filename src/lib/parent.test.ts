// 爸妈版：那边几点、天色、天气、这学期的日子、能帮上忙的七件事、清单
import { beforeEach, describe, expect, it } from 'vitest';
import { HELP, helpCtx, helpList, hotOf, officeOpen, type HelpAnswers, type HelpCtx, type HelpId } from '../content/help';
import { schoolById } from '../content/schools';
import { TERMS, termOf } from '../content/term';
import { addDays, daysBetween } from './dates';
import { dayOf, inClass, schoolLine } from './parentday';
import { keptIds, outOf, readTodo, rowsOf, todoLine, type Kept, type Todo } from './ptodo';
import { BANDS, bandSay, callNow, callThen, callWindow, dayWord, dialAt, dialFrom, dialHour, doing, gapHours, hm, kidHour, moodOf, nowAt, sayHour, skyAt, sunOf } from './there';
import { fromToday, getForecast, givenUp, kindOf, lastForecast, parseForecast, wxLine, wxSay, type WxDay } from './weather';

const UIUC = schoolById('uiuc'), HERE = UIUC.place!, at = (s: string): number => Date.parse(s);

describe('那边几点', () => {
  it('芝加哥时间，冬天差 14 小时，夏天差 13 小时', () => {
    expect(nowAt(HERE.tz, at('2027-01-02T02:30:00Z'))).toEqual({ h: 20.5, day: '2027-01-01' });
    expect(nowAt(HERE.tz, at('2027-01-01T06:00:00Z'))).toEqual({ h: 0, day: '2027-01-01' });
    expect(gapHours(HERE.tz, at('2027-01-01T12:00:00Z'))).toBe(14);
    expect(gapHours(HERE.tz, at('2027-07-01T12:00:00Z'))).toBe(13);
    expect(gapHours(HERE.tz, at('2027-07-01T12:00:00Z'), HERE.tz)).toBe(0);
    expect(gapHours(HERE.tz, at('2027-01-01T12:00:00Z'), 'Europe/London')).toBe(6);
  });
  it('换夏令时的前后一小时也对', () => {
    expect(gapHours(HERE.tz, at('2027-03-14T07:59:00Z'))).toBe(14);
    expect(gapHours(HERE.tz, at('2027-03-14T08:01:00Z'))).toBe(13);
  });
  // 国家气象局和海军天文台都能查到：厄巴纳 12 月 31 日日出 7:14，日落 16:37
  it('日出日落，差两分钟以内', () => {
    const w = sunOf(HERE, '2026-12-31'), s = sunOf(HERE, '2027-06-21');
    expect(Math.abs(w.up - (7 + 14 / 60)) * 60).toBeLessThan(2.5);
    expect(Math.abs(w.down - (16 + 37 / 60)) * 60).toBeLessThan(2.5);
    expect(s.up).toBeGreaterThan(5.2); expect(s.up).toBeLessThan(5.5);
    expect(s.down).toBeGreaterThan(20.2); expect(s.down).toBeLessThan(20.6);
  });
  it('字怎么写', () => {
    expect(hm(7.05)).toBe('07:03'); expect(hm(0)).toBe('00:00'); expect(hm(23.999)).toBe('00:00');
    expect(sayHour(32)).toBe('上午 8 点'); expect(sayHour(37)).toBe('下午 1 点'); expect(sayHour(12)).toBe('中午 12 点'); expect(sayHour(8.5)).toBe('上午 8 点半');
    expect(callWindow(14)).toBe('国内上午 8 点到下午 1 点'); expect(callWindow(13)).toBe('国内清早 7 点到中午 12 点');
    expect([7.9, 8, 17.9, 18, 22.9, 23].map(moodOf)).toEqual(['sleep', 'busy', 'busy', 'free', 'free', 'sleep']);
    expect(callNow(19, 'class')).toBe('现在打电话正合适'); expect(callNow(10, 'class')).toContain('上课'); expect(callNow(10, 'work')).toContain('上班'); expect(callNow(10, 'off')).not.toContain('课');
    expect(doing(3, 'class')).toBe('多半在睡觉。');
  });
  // 国内、欧洲、美国西岸、差半个小时的印度：画出来的三段，和“这一刻合不合适”说的是同一件事
  it.each([14, 13, 6, 5, -2, 11.5])('拖动条：差 %s 小时，三段正好一圈，每半小时都对得上', (gap) => {
    expect(BANDS.reduce((n, b) => n + b.h, 0)).toBe(24);
    let x = 0;
    for (const b of BANDS) for (const end = x + b.h; x < end; x += 0.5) expect(moodOf(kidHour(dialHour(x, gap), gap)), `${x}`).toBe(b.mood);
    for (let m = 0; m < 24; m += 0.5) expect(dialHour(dialAt(m, gap), gap)).toBe(m);
    expect(kidHour(dialFrom(gap), gap)).toBe(18);
  });
  it('拖动条上的字', () => {
    expect(bandSay(8, 5)).toBe('8–13 点'); expect(bandSay(22, 10)).toBe('22–8 点'); expect(bandSay(5.5, 5)).toBe('05:30 起');
    expect(dayWord(10, 14)).toBe('前一天'); expect(dayWord(18, 14)).toBe('同一天'); expect(dayWord(23, -2)).toBe('后一天');
    expect(callThen(4, 'class')).toBe('他在睡觉，等等再打'); expect(callThen(23.5, 'class')).toContain('早一点打'); expect(callThen(20, 'off')).toBe('合适，打吧'); expect(callThen(10, 'class')).toContain('上课'); expect(callThen(10, 'off')).not.toContain('课');
    // 不上课的上午：天上写“可能还没起”，卡片里就不能说“可能在外面”
    for (const h of [8, 9.5, 10.5]) { expect(doing(h, 'off')).toContain('还没起'); expect(callThen(h, 'off')).toContain('还没起'); expect(callNow(h, 'off')).toContain('还没起'); } expect(callThen(11, 'off')).toBe('也行，他可能在外面');
  });
});

// 天上的字什么时候都要看得清：从半夜到半夜，每 5 分钟一次，上下两头的底色和字的对比度都不低于 4.5
describe('天色', () => {
  const lum = (c: number[]): number => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a: number[], b: number[]): number => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  it.each(['2026-12-31', '2027-03-20', '2027-06-21', '2027-11-20'])('%s 这天，什么时刻字都看得清', (d) => {
    const sun = sunOf(HERE, d);
    for (let h = 0; h < 24; h += 1 / 12) {
      const k = skyAt(h, sun), cs = [...k.bg.matchAll(/rgb\((\d+),(\d+),(\d+)\)/g)].map((m) => m.slice(1).map(Number)), fg = k.dark ? [255, 255, 255] : [19, 41, 75];
      expect(cs.length).toBe(2);
      for (const c of cs) expect(ratio(c, fg), `${d} ${hm(h)} ${k.bg}`).toBeGreaterThanOrEqual(4.5);
      expect(k.t).toBeGreaterThanOrEqual(0); expect(k.t).toBeLessThanOrEqual(1);
    }
  });
});

describe('天气', () => {
  const per = (t: string, day: boolean, f: number, text: string, c: number | null = 0) => ({ startTime: t, isDaytime: day, temperature: f, temperatureUnit: 'F', shortForecast: text, probabilityOfPrecipitation: { value: c } });
  const json = (periods: unknown) => ({ properties: { periods } });
  it('英文短句归成七种；下雨不到三成的不算下雨', () => {
    expect(['Sunny', 'Clear', 'Mostly Sunny', 'Partly Cloudy', 'Cloudy', 'Mostly Cloudy'].map((s) => kindOf(s, 0))).toEqual(['sun', 'sun', 'part', 'part', 'cloud', 'cloud']);
    expect(kindOf('Rain Likely', 70)).toBe('rain'); expect(kindOf('Slight Chance Rain Showers', 20)).toBe('cloud'); expect(kindOf('Chance Light Snow', 45)).toBe('snow'); expect(kindOf('Showers And Thunderstorms', 80)).toBe('storm'); expect(kindOf('Patchy Fog', 0)).toBe('fog');
  });
  it('白天和夜里合成一天，华氏换成摄氏；晚上打开时今天只有最低', () => {
    const f = parseForecast(json([per('2027-01-01T18:00:00-06:00', false, 30, 'Cloudy'), per('2027-01-02T06:00:00-06:00', true, 50, 'Sunny'), per('2027-01-02T18:00:00-06:00', false, 32, 'Clear')]), 1)!;
    expect(f.days).toEqual([{ date: '2027-01-01', hi: undefined, lo: -1, wx: 'cloud' }, { date: '2027-01-02', hi: 10, lo: 0, wx: 'sun' }]);
    expect(wxLine(f.days[0])).toBe('阴，最低 -1°'); expect(wxLine(f.days[1])).toBe('晴，最高 10°');
    expect(fromToday(f, '2027-01-02').map((d) => d.date)).toEqual(['2027-01-02']);
  });
  it('半夜那一小段不盖掉当天夜里的', () => {
    const f = parseForecast(json([per('2027-01-02T00:00:00-06:00', false, 20, 'Cloudy'), per('2027-01-02T06:00:00-06:00', true, 50, 'Sunny'), per('2027-01-02T18:00:00-06:00', false, 32, 'Clear')]), 1)!;
    expect(f.days).toEqual([{ date: '2027-01-02', hi: 10, lo: 0, wx: 'sun' }]);
  });
  it('不像样的，就当没取到', () => {
    for (const x of [null, 'ok', {}, json('x'), json([]), json([{}]), json([per('xx', true, 50, 'Sunny')]), json([{ ...per('2027-01-02T06:00:00-06:00', true, 50, 'Sunny'), temperature: 'hot' }]), json([per('2027-01-02T06:00:00-06:00', true, 999, 'Sunny')])]) expect(parseForecast(x, 1)).toBeNull();
  });
  it('一小时内不重复取；取不到时半天之内的旧的还能用；地址里没有任何人的信息', async () => {
    const box = new Map<string, string>();
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } } });
    let n = 0, on = true; const urls: string[] = [], was = globalThis.fetch;
    globalThis.fetch = (async (u: string, o: RequestInit) => { n++; urls.push(u); expect(o.referrerPolicy).toBe('no-referrer'); expect(o.credentials).toBe('omit'); if (!on) throw new Error('off'); return new Response(JSON.stringify(json([per('2027-01-02T06:00:00-06:00', true, 50, 'Sunny')]))); }) as typeof fetch;
    const t = at('2027-01-02T12:00:00Z'), H = 3600000;
    expect((await getForecast('ILX/97,72', t))?.days.length).toBe(1); await getForecast('ILX/97,72', t + H / 2); expect(n).toBe(1);
    on = false; expect((await getForecast('ILX/97,72', t + 5 * H))?.days.length).toBe(1); expect(n).toBe(2);
    expect(await getForecast('ILX/97,72', t + 13 * H)).toBeNull();
    expect(new Set(urls)).toEqual(new Set(['https://api.weather.gov/gridpoints/ILX/97,72/forecast?units=si']));
    // 半天之内取过的，一打开就能先放上；取到了，就不算“连着取不到”
    expect(lastForecast('ILX/97,72', t + 11 * H)?.days.length).toBe(1); expect(lastForecast('ILX/97,72', t + 13 * H)).toBeNull();
    expect(givenUp('ILX/97,72')).toBe(true); on = true; await getForecast('ILX/97,72', t + 14 * H); expect(givenUp('ILX/97,72')).toBe(false);
    on = false; await getForecast('ILX/97,72', t + 40 * H); expect(givenUp('ILX/97,72')).toBe(false); await getForecast('ILX/97,72', t + 41 * H); expect(givenUp('ILX/97,72')).toBe(true);
    globalThis.fetch = was;
  });
  it('这几天的天气，说成一句话', () => {
    const d = (i: number, wx: WxDay['wx'], hi?: number, lo?: number): WxDay => ({ date: addDays('2027-01-02', i), wx, hi, lo }), say = (...xs: WxDay[]): string => wxSay(xs, '2027-01-02');
    expect(say(d(0, 'sun', 6, -2), d(1, 'cloud', 8, 4), d(2, 'rain', 11, 4), d(3, 'cloud', 12, 4))).toBe('周一有雨。');
    expect(say(d(0, 'sun', 6, -2), d(1, 'cloud', 8, 4), d(2, 'part', 11, 4))).toBe('这几天没有雨雪。'); expect(say(d(0, 'sun', 28, 18), d(1, 'sun', 30, 19))).toBe('这几天没有雨。');
    expect(say(d(0, 'rain', 8, 2), d(1, 'storm', 8, 2), d(2, 'sun', 9, 2), d(3, 'snow', 0, -6))).toBe('今天、明天有雨，周二下雪、降温。');
    expect(say(d(0, 'snow', 2, -4), d(1, 'sun', 3, -12))).toBe('今天下雪，明天特别冷。'); expect(say(d(0, 'sun', 34, 22), d(1, 'sun', 36, 24))).toBe('这几天没有雨，明天特别热。');
    expect(say(...[0, 1, 2, 3, 4].map((i) => d(i, 'rain', 10, 6)))).toBe('这几天多半有雨。');
    // 晚上打开，今天只有最低
    expect(say(d(0, 'cloud', undefined, 1), d(1, 'sun', 9, 2))).toBe('这几天没有雨雪。');
  });
});

describe('学校这几天', () => {
  it('放假、上课、春假、暑假', () => {
    expect(inClass(UIUC, '2027-01-02')).toBe(false); expect(inClass(UIUC, '2027-01-19')).toBe(true); expect(inClass(UIUC, '2027-03-15')).toBe(false); expect(inClass(UIUC, '2027-06-20')).toBe(false); expect(inClass(UIUC, '2027-10-10')).toBe(true);
    expect(schoolLine(UIUC, '2027-01-02')).toBe('学校在放假，还有 17 天开学。'); expect(schoolLine(UIUC, '2027-01-18')).toBe('学校在放假，明天开学。'); expect(schoolLine(UIUC, '2027-03-15')).toBe('学校在放春假，3 月 21 日结束。'); expect(schoolLine(UIUC, '2027-02-02')).toBeNull(); expect(schoolLine(UIUC, '2027-06-20')).toBeNull();
    expect(dayOf(3, UIUC, '2027-01-25')).toBe('class'); expect(dayOf(3, UIUC, '2027-01-24')).toBe('off'); expect(dayOf(3, UIUC, '2027-01-04')).toBe('off'); expect(dayOf(6, UIUC, '2027-01-04')).toBe('work'); expect(dayOf(6, UIUC, '2027-01-03')).toBe('off');
  });
  it('每组日子都按先后排，日子都是真的，学费那几天互相对得上', () => {
    for (const ts of Object.values(TERMS)) for (const t of ts) {
      const ds = t.days.map((d) => d.date);
      expect([...ds].sort()).toEqual(ds);
      for (const d of ds) expect(addDays(addDays(d, 1), -1)).toBe(d);
      expect(ds).toEqual(expect.arrayContaining([t.fee.bill, t.fee.due, t.fee.wire]));
      // 到期前至少 10 个工作日
      let n = 0; for (let d = t.fee.wire; d < t.fee.due; d = addDays(d, 1)) { const w = new Date(d + 'T00:00:00Z').getUTCDay(); if (w > 0 && w < 6) n++; }
      expect(n).toBeGreaterThanOrEqual(10);
      expect(t.source.url).toMatch(/^https:\/\//);
    }
    expect(termOf('uiuc', '2027-05-21')?.id).toBe('s2027'); expect(termOf('uiuc', '2027-05-22')).toBeUndefined(); expect(termOf('other', '2027-01-01')).toBeUndefined();
  });
});

const ctx = (o: Partial<{ current: number; today: string; end: string; school: string; h: number; off: boolean }> = {}): HelpCtx => helpCtx({ current: o.current ?? 3, school: schoolById(o.school ?? 'uiuc'), today: o.today ?? '2027-01-02', end: o.end, there: o.school === 'other' ? undefined : { h: o.h ?? 20, day: o.today ?? '2027-01-02' }, off: o.off });
/** 每一种回答 */
function paths(id: HelpId, c: HelpCtx): HelpAnswers[] {
  const out: HelpAnswers[] = [], go = (a: HelpAnswers): void => { const q = HELP[id].ask(c, a).find((x) => a[x.key] === undefined); if (!q) { out.push(a); return; } for (const [, v] of q.opts) go({ ...a, [q.key]: v }); };
  go({});
  return out;
}

describe('我能帮上什么', () => {
  it('每一步、每一天、每一种回答都说得通：不空、不重复、日子按先后、没有“undefined”', () => {
    for (const school of ['uiuc', 'other']) for (let step = 1; step <= 9; step++) for (const today of ['2027-01-02', '2027-01-18', '2027-01-19', '2027-02-12', '2027-02-13', '2027-02-28', '2027-03-01', '2027-05-10', '2027-05-16', '2027-09-01']) for (const end of [undefined, '2027-05-15']) {
      const c = ctx({ current: step, today, school, end }), ids = helpList(c);
      expect(ids).toContain('scam');
      for (const id of ids) for (const a of paths(id, c)) {
        const o = HELP[id].out(c, a), all = JSON.stringify(o), ds = o.steps.flatMap((s) => (s.date ? [s.date] : []));
        expect(all, `${id} ${step} ${today}`).not.toMatch(/undefined|NaN|null/);
        expect(o.steps.length).toBeGreaterThan(0);
        expect(new Set(o.steps.map((s) => s.key)).size).toBe(o.steps.length);
        expect([...ds].sort(), `${id} ${JSON.stringify(a)} ${today}`).toEqual(ds);
        expect(o.head.length).toBeGreaterThan(3);
        expect(HELP[id].keep ? ds.length > 0 : ds.length === 0).toBe(true);
        for (const l of o.links ?? []) expect(l.url).toMatch(/^https:\/\/([a-z.]+\.)?illinois\.edu\//);
        if (school === 'other') expect(all).not.toMatch(/illinois|UIUC|217-/);
      }
    }
  });
  it('在哪一步看到哪几件', () => {
    expect(helpList(ctx({ current: 1 }))).toEqual(['go', 'scam']);
    expect(helpList(ctx({ current: 3 }))).toEqual(['fee', 'visit', 'lost', 'scam', 'grade', 'home']);
    expect(helpList(ctx({ current: 6 }))).toEqual(['visit', 'lost', 'scam', 'home']);
    expect(helpList(ctx({ current: 3, school: 'other' }))).toEqual(['visit', 'lost', 'scam', 'grade', 'home']);
    // 申请 OPT 那一步：不知道哪天毕业，不说学费；知道、而且这学期还在读，才说
    expect(helpList(ctx({ current: 5 }))).not.toContain('fee'); expect(helpList(ctx({ current: 5, end: '2027-05-15' }))).toContain('fee');
  });
  it('学费：从国内汇，最晚 2 月 12 日；过了这天换成别的办法；到期以后不再出现', () => {
    const o = HELP.fee.out(ctx(), { how: 'cn' });
    expect(o.head).toContain('2 月 12 日之前'); expect(o.sub).toContain('10 个工作日'); expect(o.sub).toContain('春节');
    expect(o.steps.find((s) => s.key === 'fx')!.when).toBe('1 月底前');
    expect(HELP.fee.out(ctx({ today: '2027-02-08' }), { how: 'cn' }).steps.find((s) => s.key === 'fx')!.when).toBe('现在就办');
    expect(HELP.fee.out(ctx({ today: '2027-02-08' }), { how: 'cn' }).sub).not.toContain('春节');
    const late = HELP.fee.out(ctx({ today: '2027-02-13' }), { how: 'cn' });
    expect(late.head).toContain('来不及'); expect(late.sub).toContain('15 天');
    expect(HELP.fee.show(ctx({ today: '2027-02-28' }))).toBe(true); expect(HELP.fee.show(ctx({ today: '2027-03-01' }))).toBe(false);
  });
  it('分期：1 月 19 日之前能分 5 个月，之后还能登记', () => {
    expect(HELP.fee.out(ctx({ today: '2027-01-19' }), { how: 'split' }).head).toContain('分 5 个月'); expect(HELP.fee.out(ctx({ today: '2027-01-20' }), { how: 'split' }).head).toContain('最晚 2 月 28 日');
  });
  it('去看孩子：毕业典礼只在还没开过、孩子还在读的时候问', () => {
    expect(HELP.visit.ask(ctx(), {}).map((q) => q.key)).toEqual(['why', 'visa']); expect(HELP.visit.ask(ctx({ today: '2027-05-15' }), {}).map((q) => q.key)).toEqual(['visa']); expect(HELP.visit.ask(ctx({ current: 7 }), {}).map((q) => q.key)).toEqual(['visa']);
    expect(JSON.stringify(HELP.visit.out(ctx({ current: 7 }), { visa: 'no' }))).toContain('EAD');
    // 离典礼不到一个月、还没有签证，说实话
    expect(HELP.visit.out(ctx({ today: '2027-05-01' }), { why: 'grad', visa: 'no' }).head).toContain('多半赶不上'); expect(HELP.visit.out(ctx({ today: '2027-05-01' }), { why: 'grad', visa: 'yes' }).steps.some((s) => s.key === 'day')).toBe(true);
  });
  it('联系不上：学校上班时先打关怀中心，下班先打值班院长；放假的那天算下班', () => {
    const first = (today: string, h: number): string => HELP.lost.out(ctx({ today, h }), { long: 'two' }).calls![0].show;
    expect(first('2027-01-25', 10)).toContain('0050'); expect(first('2027-01-25', 20)).toContain('4129'); expect(first('2027-01-24', 10)).toContain('4129'); expect(first('2027-01-18', 10)).toContain('4129');
    expect(officeOpen({ day: '2027-01-25', h: 8.5 })).toBe(true); expect(officeOpen({ day: '2027-01-25', h: 17 })).toBe(false);
    // 校警紧跟在后面；上班时不再写一遍关怀中心
    expect(HELP.lost.out(ctx({ today: '2027-01-25', h: 10 }), { long: 'long' }).calls!.map((c) => c.tel)).toEqual(['+12173330050', '+12173331216', '12308']);
    // 毕业以后、没收录的学校，不给 UIUC 的电话
    for (const c of [ctx({ current: 6 }), ctx({ school: 'other' })]) { const o = HELP.lost.out(c, { long: 'two' }); expect(o.calls!.map((x) => x.tel)).toEqual(['12308']); expect(o.english!.text).toContain('welfare check'); }
    expect(HELP.lost.out(ctx(), { long: 'day' }).calls).toBeUndefined();
  });
  it('回国：工作以后旅行签字只管半年', () => {
    expect(JSON.stringify(HELP.home.out(ctx({ current: 6 }), {}))).toContain('管半年'); expect(JSON.stringify(HELP.home.out(ctx({ current: 3 }), {}))).toContain('管一年'); expect(HELP.home.out(ctx({ current: 5 }), {}).steps[0].key).toBe('opt');
  });
  it('离得最近的一件：先学费，再毕业典礼；毕业日期没分享，就不提典礼', () => {
    const no = () => false;
    expect(hotOf(ctx(), no)?.id).toBe('fee'); expect(hotOf(ctx(), no)?.lines.join()).toContain('还有 41 天'); expect(hotOf(ctx({ today: '2027-02-12' }), no)?.lines[1]).toBe('就是今天。'); expect(hotOf(ctx({ today: '2027-02-20' }), no)?.lines[0]).toContain('来不及');
    const skip = (id: HelpId) => id === 'fee';
    expect(hotOf(ctx(), skip)).toBeNull(); expect(hotOf(ctx({ end: '2027-05-15' }), skip)?.id).toBe('visit'); expect(hotOf(ctx({ end: '2028-05-13' }), skip)).toBeNull();
    // 两个星期之内就要办的，挪到首页最上面
    expect(['2027-01-28', '2027-01-29', '2027-02-12', '2027-02-13', '2027-02-28'].map((d) => { const h = hotOf(ctx({ today: d }), no)!; return [h.soon, h.kick]; })).toEqual([[false, '离得最近的一件'], [true, '这几天就要办'], [true, '这几天就要办'], [true, '快到期了'], [true, '快到期了']]);
    expect(hotOf(ctx({ school: 'other' }), no)).toBeNull(); expect(hotOf(ctx({ current: 6 }), no)).toBeNull();
  });
});

describe('爸妈的清单', () => {
  const k = (o: Partial<Kept> = {}): Kept => ({ a: { how: 'cn' }, on: '2027-01-02', step: 3, done: {}, ...o }), t = (items: Todo['items']): Todo => ({ items, skip: [] });
  beforeEach(() => undefined);
  it('日子从放进来那天算，之后不跟着今天跑', () => {
    const a = rowsOf('fee', k(), ctx()), b = rowsOf('fee', k(), ctx({ today: '2027-02-01' }));
    expect(b.map((r) => [r.key, r.date])).toEqual(a.map((r) => [r.key, r.date])); expect(a.map((r) => r.key)).toEqual(['payer', 'bill', 'fx', 'wire', 'due']);
    expect(b.find((r) => r.key === 'bill')!.done).toBe(true); expect(b.find((r) => r.key === 'payer')!.done).toBe(false);
  });
  it('过了最晚的日子还没勾，标出来；勾了就不标', () => {
    expect(rowsOf('fee', k(), ctx({ today: '2027-02-13' })).find((r) => r.key === 'wire')!.late).toBe(true); expect(rowsOf('fee', k({ done: { wire: true } }), ctx({ today: '2027-02-13' })).find((r) => r.key === 'wire')!.late).toBe(false);
  });
  it('底下那一条：还有几样，最近的是哪一样', () => {
    expect(todoLine(t({}), ctx())).toBeNull();
    expect(todoLine(t({ fee: k() }), ctx())).toEqual({ left: 3, text: '让孩子把您加成“授权付款人”' });
    expect(todoLine(t({ fee: k({ done: { payer: true } }) }), ctx())).toEqual({ left: 2, text: '1 月底前：准备好外汇' });
    expect(todoLine(t({ fee: k({ done: { payer: true, fx: true, wire: true } }) }), ctx())).toEqual({ left: 0, text: '1 月 11 日：学费账单出来' });
    expect(todoLine(t({ fee: k({ done: { payer: true, fx: true, wire: true } }) }), ctx({ today: '2027-03-02' }))).toEqual({ left: 0, text: '都办完了' });
  });
  it('过期的自己拿掉；孩子后来走到别的步，放进来的还在', () => {
    expect(keptIds(t({ fee: k() }), ctx({ today: '2027-03-14' }))).toEqual(['fee']); expect(keptIds(t({ fee: k() }), ctx({ today: '2027-03-15' }))).toEqual([]);
    expect(keptIds(t({ fee: k() }), ctx({ current: 6 }))).toEqual(['fee']);
    expect(keptIds(t({ visit: k({ a: { why: 'grad', visa: 'no' } }) }), ctx({ today: '2027-05-22' }))).toEqual(['visit']); expect(keptIds(t({ visit: k({ a: { why: 'grad', visa: 'no' } }) }), ctx({ today: '2027-05-23' }))).toEqual([]);
  });
  it('几件事按最近的日子排', () => { expect(keptIds(t({ visit: k({ a: { why: 'see', visa: 'yes' } }), fee: k({ done: { payer: true } }) }), ctx())).toEqual(['visit', 'fee']); });
  it('存坏了：坏的那件丢掉，别的留着', () => {
    expect(readTodo(null)).toEqual({ items: {}, skip: [] }); expect(readTodo('{oops')).toEqual({ items: {}, skip: [] }); expect(readTodo('[1]')).toEqual({ items: {}, skip: [] });
    const r = readTodo(JSON.stringify({ items: { fee: k({ done: { payer: true } }), visit: { a: 3 }, hack: k(), lost: { ...k(), on: 'soon' } }, skip: ['fee.s2027', 5] }));
    expect(Object.keys(r.items)).toEqual(['fee']); expect(r.items.fee!.done).toEqual({ payer: true }); expect(r.skip).toEqual(['fee.s2027']);
  });
  it('学校没收录那个学期时不出错', () => { expect(outOf('fee', k({ on: '2028-01-02' }), ctx({ today: '2028-01-02' }))).toBeNull(); expect(daysBetween('2027-01-02', '2027-02-12')).toBe(41); });
});
