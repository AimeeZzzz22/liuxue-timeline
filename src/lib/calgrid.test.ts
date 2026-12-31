import { describe, expect, it } from 'vitest';
import { YEARS, addYM, clampYM, dayOk, monthGrid, monthOk, startMonth, yearOk, yearPage } from './calgrid';
import { toUTC } from './dates';

const T = '2026-12-31';
const real = (ym: string) => monthGrid(ym).filter(Boolean) as string[];

describe('一个月的格子', () => {
  it('每个月的天数都对，闰年 2 月 29 天', () => {
    expect(real('2027-02').length).toBe(28);
    expect(real('2028-02').length).toBe(29);
    expect(real('2026-12').length).toBe(31);
    expect(real('2027-04').at(-1)).toBe('2027-04-30');
  });
  it('每一天都在自己那个星期几的下面（周日在最左）', () => {
    for (let ym = '2020-01'; ym <= '2040-12'; ym = addYM(ym, 1)) monthGrid(ym).forEach((d, i) => { if (d) expect(new Date(toUTC(d)).getUTCDay()).toBe(i % 7); });
    // 手机日历上能对的几天
    expect(monthGrid('2027-01').indexOf('2027-01-01')).toBe(5);
    expect(monthGrid('2027-05').indexOf('2027-05-15')).toBe(20);
  });
  it('哪个月都摆得下，不会丢掉月底的几天', () => {
    for (let ym = '2020-01'; ym <= '2040-12'; ym = addYM(ym, 1)) { const [y, m] = ym.split('-').map(Number); expect(real(ym).length).toBe(new Date(Date.UTC(y, m, 0)).getUTCDate()); }
  });
});

describe('翻月、翻年', () => {
  it('跨年', () => {
    expect(addYM('2026-12', 1)).toBe('2027-01');
    expect(addYM('2027-01', -1)).toBe('2026-12');
    expect(addYM('2027-05', 24)).toBe('2029-05');
    expect(addYM('2027-05', -17)).toBe('2025-12');
  });
  it('只能选过去的：后面的月份和年份点不了', () => {
    const r = { max: T };
    expect(monthOk('2027-01', r)).toBe(false);
    expect(monthOk('2026-12', r)).toBe(true);
    expect(yearOk(2027, r)).toBe(false);
    expect(dayOk('2026-12-31', r)).toBe(true);
    expect(dayOk('2027-01-01', r)).toBe(false);
  });
  it('换到边上的那一年，原来的月份选不了，就停在最近的一个月', () => {
    expect(clampYM('2027-02', { min: '2027-03-15' })).toBe('2027-03');
    expect(clampYM('2026-12', { max: '2026-04-02' })).toBe('2026-04');
    expect(clampYM('2030-07', { min: '2027-03-15' })).toBe('2030-07');
  });
});

describe('打开时停在哪', () => {
  it('选过的那天优先，其次建议的，再其次今天', () => {
    expect(startMonth({}, T, '2031-02-01', '2027-05-01')).toBe('2031-02');
    expect(startMonth({}, T, undefined, '2027-05-01')).toBe('2027-05');
    expect(startMonth({}, T)).toBe('2026-12');
  });
  it('今天不在能选的范围里，停在最近的一头', () => {
    expect(startMonth({ min: '2027-03-01' }, T)).toBe('2027-03');
    expect(startMonth({ max: '2025-06-30' }, T)).toBe('2025-06');
  });
});

describe('年份列哪几个', () => {
  const page = (r: object, focus = 2026) => { const f = yearPage(r, T, focus); return [f, f + YEARS - 1]; };
  it('没有限制：去年到十年以后，护照的到期年份一页里就有', () => expect(page({})).toEqual([2025, 2036]));
  it('只能选过去的：今年排在最后', () => expect(page({ max: T })).toEqual([2015, 2026]));
  it('有最早日期的：从那一年排起', () => expect(page({ min: '2027-03-01' }, 2027)).toEqual([2027, 2038]));
  it('要看的那一年不在第一页，就翻到有它的那一页', () => {
    expect(page({}, 2022)).toEqual([2013, 2024]);
    expect(page({}, 2040)).toEqual([2037, 2048]);
  });
});
