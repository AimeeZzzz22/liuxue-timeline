// 报税：日子、天数、8843 表、多扣的一笔、放进计划以后的样子
import { beforeEach, describe, expect, it } from 'vitest';
import { CELLS, TAX_SOURCES, TAX_YEARS } from '../content/tax';
import { MILESTONES } from '../content/milestones';
import { schoolById } from '../content/schools';
import { addDays } from './dates';
import { EVENTS, activeEvents, addEvent, dueRows, eventList, markStep, planRows, removeEvent, titleOf, type Answers } from './events';
import { calendarOf } from './plan';
import { repair } from './repair';
import { buildIndex, search } from './search';
import { sealPlan } from './small';
import { buildSnapshot } from './snapshot';
import type { Profile } from './store';
import { BLANK, asText, asksArrived, clearForm, daysIn, ficaOf, forYear, hrMail, lastEntry, left, needs, parseUsd, readForm, taxForm, taxHot, taxInfo, taxYear, tidy, usDate, usd, valueOf, yearLen, type TaxCtx, type TaxForm } from './tax';

const T = '2027-01-02';
const kid: Profile = { school: 'uiuc', programEnd: '2027-05-15', stem: true, current: 3, doneWhen: {}, checked: {}, share: { all: true, items: {} }, stamps: [], sound: false, demo: false } as Profile;
const form = (o: Partial<TaxForm> = {}): TaxForm => ({ ...BLANK, year: 2026, ...o });
const ctx = (o: Partial<TaxForm> = {}, y0 = 2023, school = 'uiuc'): TaxCtx => ({ f: form(o), year: 2026, y0, school: schoolById(school) });

describe('该报哪一年、什么时候提醒', () => {
  it('一月到六月放在最上面；报过了、不用报、还没去美国的不放', () => {
    expect(taxYear(T)).toBe(2026); expect(taxInfo(T)?.no).toBe('2027-06-15');
    expect(taxHot(kid, '2027-01-01')).toBe(true); expect(taxHot(kid, '2027-06-15')).toBe(true); expect(taxHot(kid, '2027-06-16')).toBe(false); expect(taxHot({ ...kid, current: 1 }, T)).toBe(false);
    // 先放着：三十天里不放在上面
    expect(taxHot({ ...kid, nag: { 'tax.hot': '2027-02-01' } }, '2027-01-31')).toBe(false); expect(taxHot({ ...kid, nag: { 'tax.hot': '2027-02-01' } }, '2027-02-01')).toBe(true);
    for (const a of [{ had: '1' }, { inc: 'no', y0: '2027' }, { inc: 'no', y0: '2023' }] as Answers[]) expect(taxHot({ ...kid, ...addEvent(kid, 'tax', a, T) }, T)).toBe(false);
  });
  it('没核对过的年份，整件事不出现', () => {
    expect(taxInfo('2029-01-02')).toBeUndefined(); expect(taxHot(kid, '2029-01-02')).toBe(false); expect(eventList(kid, 'study', '2029-01-02')).not.toContain('tax');
    expect(EVENTS.tax.outcome({ p: kid, today: '2029-01-02' }, { inc: 'no', y0: '2027' }).info).toBe(true);
  });
  it('每个日子都说得通：W-2 最早，没有收入的比有收入的晚', () => {
    for (const t of Object.values(TAX_YEARS)) { expect([t.w2, t.soft, t.s1042, t.yes, t.no]).toEqual([t.w2, t.soft, t.s1042, t.yes, t.no].sort()); for (const d of [t.w2, t.soft, t.s1042, t.yes, t.no]) { expect(d.startsWith(String(t.year + 1))).toBe(true); expect(addDays(addDays(d, 1), -1)).toBe(d); } }
    for (const s of TAX_SOURCES) expect(s.url).toMatch(/^https:\/\/(www\.irs\.gov|isss\.illinois\.edu)\//);
  });
});

describe('在美国待了几天', () => {
  it('没离开过就是整年；闰年 366', () => { expect(daysIn(2026, form(), 2023)).toBe(365); expect(daysIn(2024, form(), 2023)).toBe(366); expect(yearLen(2024)).toBe(366); });
  it('离开和回来那两天都算在美国', () => {
    // 5 月 20 日走，8 月 14 日回：在外面的是 5/21 到 8/13，85 天
    expect(daysIn(2026, form({ trips: [{ out: '2026-05-20', back: '2026-08-14' }] }), 2023)).toBe(365 - 85);
    expect(daysIn(2026, form({ trips: [{ out: '2026-05-20', back: '2026-05-21' }] }), 2023)).toBe(365);
    expect(daysIn(2026, form({ trips: [{ out: '2026-05-20', back: '2026-05-22' }] }), 2023)).toBe(364);
  });
  it('跨年的寒假，两年各算各的', () => {
    const f = form({ trips: [{ out: '2025-12-18', back: '2026-01-10' }] });
    expect(daysIn(2025, f, 2023)).toBe(365 - 13); expect(daysIn(2026, f, 2023)).toBe(365 - 9);
    expect(daysIn(2026, form({ trips: [{ out: '2026-12-18', back: '2027-01-15' }] }), 2023)).toBe(365 - 13);
  });
  it('第一年从入境那天算起；还没来的年份是 0', () => {
    const f = form({ arrived: '2025-08-15' });
    expect(daysIn(2024, f, 2025)).toBe(0); expect(daysIn(2025, f, 2025)).toBe(139); expect(daysIn(2026, f, 2025)).toBe(365);
    expect(daysIn(2026, form({ arrived: '2026-12-31' }), 2026)).toBe(1); expect(daysIn(2026, form({ arrived: '2026-08-15', trips: [{ out: '2026-12-20', back: '2027-01-12' }] }), 2026)).toBe(139 - 11);
  });
  it('一天一天数，结果一样', () => {
    const f = form({ arrived: '2024-08-10', trips: [{ out: '2024-12-15', back: '2025-01-09' }, { out: '2025-05-12', back: '2025-08-20' }, { out: '2026-03-14', back: '2026-03-22' }] });
    for (const y of [2024, 2025, 2026]) { let n = 0; for (let d = `${y}-01-01`; d <= `${y}-12-31`; d = addDays(d, 1)) if (d >= f.arrived && !f.trips.some((t) => d > t.out && d < t.back)) n++; expect(daysIn(y, f, 2024)).toBe(n); }
  });
  it('倒着的、叠在一起的去掉，按先后排好', () => {
    expect(tidy([{ out: '2026-07-01', back: '2026-08-01' }, { out: '2026-01-05', back: '2026-01-01' }, { out: '2026-03-01', back: '2026-03-09' }, { out: '2026-07-20', back: '2026-08-20' }])).toEqual([{ out: '2026-03-01', back: '2026-03-09' }, { out: '2026-07-01', back: '2026-08-01' }]);
  });
});

describe('8843 表', () => {
  it('要自己填的：早就来的多问一格入境的日子；填了出入境就能算出来；没收录的学校多两格', () => {
    expect(needs(ctx({}, 2022))).toEqual(['name', 'addr', 'days', 'entry']); expect(needs(ctx({ trips: [{ out: '2026-05-20', back: '2026-08-14' }] }, 2022))).toEqual(['name', 'addr', 'days']);
    expect(needs(ctx({}, 2025))).toEqual(['name', 'addr', 'days']); expect(needs(ctx({}, 2025, 'other'))).toEqual(['name', 'addr', 'days', 'school', 'adv']);
    expect(left(ctx({ ok: ['name', 'addr'] }, 2025))).toEqual(['days']);
    expect([2026, 2025, 2024, 2023, 2022].map((y) => asksArrived(2026, y))).toEqual([true, true, true, false, false]);
  });
  it('最近一次入境：到那年年底为止，最后一次回来；没离开过就是第一次来', () => {
    expect(lastEntry(form({ arrived: '2025-08-15' }), 2026, 2025)).toBe('2025-08-15'); expect(lastEntry(form({ arrived: '2025-08-15', trips: [{ out: '2026-05-20', back: '2026-08-14' }, { out: '2026-12-18', back: '2027-01-10' }] }), 2026, 2025)).toBe('2026-08-14'); expect(lastEntry(form(), 2026, 2022)).toBe('');
  });
  it('每一格写什么', () => {
    const c = ctx({ first: 'Xiaoyu', last: 'Lin', home: 'A', us: 'B', arrived: '2025-08-15', trips: [{ out: '2026-05-20', back: '2026-08-14' }], ok: ['name', 'addr', 'days'] }, 2025), v = Object.fromEntries(CELLS.map((x) => [x.key, valueOf(x.key, c)]));
    expect(v.name).toBe('Xiaoyu Lin'); expect(v.entry).toBe('F-1, 08/14/2026'); expect(v.days).toBe('280 / 139 / 0'); expect(v.excl).toBe('280'); expect(v.held).toBe('2025 F'); expect(v.five).toBe('No'); expect(v.green).toBe('No'); expect(v.school).toContain('217-333-1303'); expect(v.adv).toContain('International Student and Scholar Services');
    expect(valueOf('held', ctx({}, 2022))).toBe('2022 F, 2023 F, 2024 F, 2025 F'); expect(valueOf('held', ctx({}, 2026))).toBe(''); expect(valueOf('school', ctx({}, 2025, 'other'))).toBe(''); expect(valueOf('entry', { ...c, f: { ...c.f, entry: '2025-08-15' } })).toBe('F-1, 08/15/2025'); expect(usDate('')).toBe('');
  });
  it('整张表写成一段字：每个编号都在，不写护照号', () => {
    const s = asText(ctx({ first: 'Xiaoyu', last: 'Lin', home: 'A St', us: 'B St', arrived: '2025-08-15', ok: ['name', 'addr', 'days'] }, 2025));
    for (const x of ['First name: Xiaoyu', 'Last name: Lin', 'Address in country of residence: A St', '1a  F-1, 08/15/2025', '4a  2026: 365   2025: 139   2024: 0', '4b  365', '9  University', '12  No', '手写：3b 护照号']) expect(s).toContain(x);
    expect(s).not.toMatch(/undefined|null/);
  });
  it('明年再用：名字、国内地址留着，天数要重新看', () => {
    const f = form({ first: 'X', ok: ['name', 'addr', 'days', 'entry'], entry: '2026-08-14' }), n = forYear(f, 2027);
    expect(n.year).toBe(2027); expect(n.first).toBe('X'); expect(n.ok).toEqual(['name']); expect(n.entry).toBe(''); expect(forYear(f, 2026)).toBe(f);
  });
  it('存坏了也读得出来', () => {
    expect(readForm(null)).toBe(BLANK); expect(readForm('{oops')).toBe(BLANK); expect(readForm('{"year":"x"}')).toBe(BLANK);
    const r = readForm(JSON.stringify({ year: 2026, first: 5, last: 'Lin', arrived: 'soon', trips: [{ out: '2026-05-20', back: '2026-08-14' }, { out: 'x' }, 7], ok: ['name', 'hack'], home: 'a'.repeat(900) }));
    expect(r.first).toBe(''); expect(r.last).toBe('Lin'); expect(r.arrived).toBe(''); expect(r.trips).toHaveLength(1); expect(r.ok).toEqual(['name']); expect(r.home).toHaveLength(200); expect(r.status).toBe('F-1');
  });
  it('删掉以后能放回来', () => {
    const box = new Map<string, string>([['liuxue-timeline/tax-form/v1', JSON.stringify(form({ first: 'Xiaoyu', ok: ['name'] }))]]);
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } } });
    clearForm()(); const had = taxForm(2026).first, back = clearForm();
    expect(box.has('liuxue-timeline/tax-form/v1')).toBe(false); expect(taxForm(2026).first).toBe(''); back(); expect(taxForm(2026).first).toBe(had);
  });
});

describe('放进计划以后', () => {
  const on = (a: Answers, today = T, p = kid): Profile => ({ ...p, ...addEvent(p, 'tax', a, today) });
  const rows = (p: Profile, today = T) => planRows(p, today).filter((r) => r.id === 'tax');
  it('没有收入：填表、寄出；记着是哪一年的', () => {
    const p = on({ inc: 'no', y0: '2023' });
    expect(p.events!.tax!.a.year).toBe('2026'); expect(titleOf('tax', p, T)).toBe('报 2026 年的税'); expect(rows(p).map((r) => [r.key, r.date])).toEqual([['form', T], ['sent', '2027-06-15']]);
    expect(activeEvents(p, T)[0].out.then?.to).toEqual({ name: 'f8843' });
    // 填好以后三天来问寄了没有
    const q = { ...p, ...markStep(p, 'tax', 'form', '2027-01-05', '2027-01-05') };
    expect(activeEvents(q, '2027-01-05')[0].out.head).toContain('寄走'); expect(dueRows(rows(q, '2027-01-07'), '2027-01-07')).toHaveLength(0); expect(dueRows(rows(q, '2027-01-08'), '2027-01-08').map((r) => r.key)).toEqual(['sent']);
    const z = { ...q, ...markStep(q, 'tax', 'sent', '2027-01-08', '2027-01-08') };
    expect(activeEvents(z, '2027-01-08')[0].over).toBe('2027-01-08'); expect(activeEvents(z, '2027-01-09')).toHaveLength(0); expect(taxHot(z, '2027-01-09')).toBe(false); expect(taxHot(z, '2028-01-05')).toBe(!!taxInfo('2028-01-05'));
  });
  it('直接点“寄了”，填表那一步也算办完', () => { const p = on({ inc: 'no', y0: '2023' }), z = { ...p, ...markStep(p, 'tax', 'sent', T, T) }; expect(rows(z).every((r) => r.done !== undefined)).toBe(true); });
  it('有收入：联邦和州都寄了才算完；学校不一样，说法不一样', () => {
    let p = on({ inc: 'yes', y0: '2023' });
    expect(rows(p).map((r) => r.key)).toEqual(['w2', 'soft', 's1042', 'fed', 'state']); expect(rows(p).find((r) => r.key === 'state')!.title).toContain('伊利诺伊'); expect(rows(on({ inc: 'yes', y0: '2023' }, T, { ...kid, school: 'other' })).map((r) => r.title).join()).not.toMatch(/伊利诺伊|GLACIER 填/);
    for (const k of ['w2', 'soft', 'fed']) p = { ...p, ...markStep(p, 'tax', k, '2027-04-01', '2027-04-01') };
    expect(activeEvents(p, '2027-04-01')[0].over).toBeUndefined(); p = { ...p, ...markStep(p, 'tax', 'state', '2027-04-02', '2027-04-02') }; expect(activeEvents(p, '2027-04-02')[0].over).toBe('2027-04-02');
  });
  it('超过五个日历年的，不往下替他填；今年才来的、报过了的，记下来就不再问', () => {
    expect(EVENTS.tax.outcome({ p: kid, today: T }, { inc: 'no', y0: '2021' }).head).toContain('税务居民'); expect(EVENTS.tax.outcome({ p: kid, today: T }, { inc: 'no', y0: '2022' }).head).toContain('8843');
    for (const a of [{ inc: 'no', y0: '2027' }, { had: '1' }] as Answers[]) { const o = EVENTS.tax.outcome({ p: kid, today: T }, a); expect(o.info && o.noted).toBe(true); expect(activeEvents(on(a), T)).toHaveLength(0); }
  });
  it('问的两句：年份从去年往回排', () => { const q = EVENTS.tax.questions({ p: kid, today: T }, {}); expect(q.map((x) => x.key)).toEqual(['inc', 'y0']); expect(q[1].opts.map((o) => o.label)).toEqual(['2026', '2025', '2024', '2023', '2022', '更早', '今年才来']); expect(q[1].opts.map((o) => o.value)).toEqual(['2026', '2025', '2024', '2023', '2022', '2021', '2027']); });
  it('报完盖章，能告诉爸妈；明年还能再盖一次；爸妈那边看不到别的', () => {
    const s = sealPlan(kid, 'tax', 'sent', '2027-01-08'); expect(s.good).toEqual({ station: 3, key: 'tax' });
    const p = { ...on({ inc: 'no', y0: '2023' }), stamps: [{ station: 3, key: 'tax', date: '2027-01-08', told: true }] }; expect(sealPlan(p, 'tax', 'fed', '2028-02-01').patch.stamps).toHaveLength(2);
    expect(MILESTONES[3].find((m) => m.key === 'tax')!.completes).toBeUndefined();
    const snap = JSON.stringify(buildSnapshot(p, T)); expect(snap).not.toMatch(/inc|y0|8843|events/); expect(snap).toContain('tax');
  });
  it('删掉：整件事不在了；存过的读得回来', () => {
    const p = on({ inc: 'no', y0: '2023' }); expect(removeEvent(p, 'tax', T).events!.tax).toBeUndefined(); expect(repair(JSON.parse(JSON.stringify(p)), T)!.profile.events!.tax).toEqual(p.events!.tax);
  });
  it('放进手机日历的字里没有名字和收入', () => { const xs = calendarOf(rows(on({ inc: 'yes', y0: '2023' })), T); expect(xs.length).toBe(5); expect(JSON.stringify(xs)).not.toMatch(/http|www\./); });
  it('搜得到', () => { const ix = buildIndex('uiuc'); for (const q of ['8843', '报税', 'W-2', 'FICA', '多扣']) expect(search(q, ix).slice(0, 4).map((h) => h.id).join(), q).toMatch(/ev-tax|tool-fica/); });
});

describe('工资里多扣的一笔', () => {
  beforeEach(() => undefined);
  it('7.65%；逗号和美元符号都认；乱写的当没写', () => { expect(ficaOf(6000)).toBe(459); expect(ficaOf(12345.67)).toBe(944.44); expect(usd(1234.5)).toBe('$1,234.50'); expect(usd(0)).toBe('$0.00'); expect(parseUsd('$6,000.00')).toBe(6000); expect(parseUsd('abc')).toBe(0); expect(parseUsd('')).toBe(0); });
  it('给 HR 的邮件：没填工资也读得通，没填名字留一个空', () => {
    expect(hrMail({ year: 2026, y0: 2023, wages: 6000, name: 'Xiaoyu Lin' })).toContain('about $459.00 (7.65% of $6,000.00) was withheld from my 2026 pay'); const m = hrMail({ year: 2026, y0: 2023, wages: 0, name: '' });
    expect(m).toContain('It looks like Social Security and Medicare tax was withheld'); expect(m).toContain('[Your name]'); expect(m).not.toMatch(/\$|undefined|NaN/);
  });
});
