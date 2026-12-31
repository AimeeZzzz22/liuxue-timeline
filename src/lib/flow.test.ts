// 那张图：每一行是什么状态、在哪天；往后看的时候，那两周里有几件事
import { describe, expect, it } from 'vitest';
import { COLORS, PROGRAMS } from '../content/programs';
import { addDays, daysBetween, toUTC } from './dates';
import { markStep } from './events';
import { countIn, flowOf } from './flow';
import { NEAR, addBlank, addProgram, headOf, patchItem, setStatus } from './grad';
import { DEMO, type Profile } from './store';

const T = '2026-12-31';
const kid: Profile = { ...DEMO, demo: false, programEnd: '2027-05-15', current: 3, i20Issued: undefined, doneWhen: {}, checked: {}, stamps: [], path: { level: 'ug', after: 'study', next: 'ms' } };
const pick = (ids: string[], today = T): Profile => ids.reduce((q, id, i) => ({ ...q, ...addProgram(q, id + '-f27', i + 1, today) }), kid);
const mark = (p: Profile, key: string, on: string): Profile => ({ ...p, ...markStep(p, 'apply', key, on, on) });

describe('图上的每一行', () => {
  it('还没交的：截止日、大概什么时候有结果；有优先日的按优先日，最后截止另外标', () => {
    const f = flowOf(pick(['umich-msi', 'uci-mcs', 'uiuc-mcs', 'nu-mlds']), T);
    expect(f.lanes.map((x) => [x.name, x.state, x.tag, x.flag, x.last, x.from, x.to])).toEqual([
      ['UMich', 'todo', '1 月 15 日截止', '2027-01-15', undefined, '2027-02-15', '2027-04-01'],
      ['UC Irvine', 'todo', '1 月 15 日截止', '2027-01-15', undefined, '2027-03-16', '2027-04-16'],
      ['UIUC', 'todo', '最好 3 月 15 日前交', '2027-03-15', '2027-05-01', '2027-05-31', '2027-06-30'],
      ['Northwestern', 'todo', '1 月 15 日截止', '2027-01-15', undefined, '2027-03-01', '2027-05-31']
    ]);
    // 没写到哪天为止的渐渐淡掉；学校没写的画斜线
    expect(f.lanes.map((x) => [!!x.fade, !!x.guess])).toEqual([[true, false], [false, true], [false, false], [false, false]]);
    expect(f.end).toBe('2027-06-30');
    expect(f.letters).toEqual({ n: 3, tag: '3 个要', at: T });
  });
  it('交了、到了日子、过了学校写的日子、有结果了', () => {
    const p = mark(pick(['nu-mlds']), 'p1', '2027-01-10'), at = (d: string, q = p) => flowOf(q, d).lanes[0];
    expect(at('2027-01-11')).toMatchObject({ state: 'wait', tag: '3 月到 5 月出结果', from: '2027-03-01' });
    expect(at('2027-01-11').flag).toBeUndefined();
    expect(at('2027-03-01').state).toBe('open');
    expect(at('2027-06-01')).toMatchObject({ state: 'open', tag: '过了学校写的日子' });
    expect(at('2027-03-05', { ...p, ...setStatus(p, 1, 'wait', '2027-03-02') }).tag).toBe('候补');
    expect(at('2027-03-05', { ...p, ...setStatus(p, 1, 'admit', '2027-03-02') })).toMatchObject({ state: 'won', tag: '3 月 2 日出的结果' });
    expect(at('2027-03-05', { ...p, ...setStatus(p, 1, 'reject', '2027-03-02') }).state).toBe('lost');
    expect(at('2027-01-20', pick(['nu-mlds']))).toMatchObject({ state: 'over', tag: '1 月 15 日截止了' });
    const u = mark(pick(['uci-mcs']), 'p1', '2027-01-10');
    expect(at('2027-01-11', u).tag).toBe('学校没写，3 月 16 日来问');
    expect(at('2027-03-20', u).tag).toBe('没看到学校写哪天');
  });
  it('推荐人找好了，那一行就没有了；还没填日子的不画', () => {
    expect(flowOf(mark(pick(['umich-msi']), 'l3', T), T).letters).toBeUndefined();
    const b = { ...kid, ...addBlank(kid, 5, T) };
    expect(flowOf(b, T).lanes).toEqual([]);
    expect(flowOf({ ...b, ...patchItem(b, 5, { school: 'Purdue', due: '2027-02-10' }) }, T).lanes[0]).toMatchObject({ name: 'Purdue', flag: '2027-02-10', from: '2027-04-11', guess: true });
  });
  it('学校都有颜色；图上放不下的用短名', () => {
    for (const x of PROGRAMS) expect(COLORS[x.school], x.school).toBeDefined();
    expect(flowOf(pick(['bu-cs', 'bu-stat']), T).lanes.map((x) => x.name)).toEqual(['BU CS', 'BU 统计']);
  });
});

describe('左边那两周', () => {
  it('今天这两周里有几件，和最上面那句话对得上', () => {
    let p = pick(['uiuc-mcs', 'uci-mcs', 'bu-cs', 'umich-msi', 'duke-ece', 'neu-cs']);
    for (let d = T; toUTC(d) <= toUTC('2027-07-20'); d = addDays(d, 1)) {
      const f = flowOf(p, d), h = headOf(p, d);
      // 有事的时候才有件数；说“没事”的时候一定是 0
      expect(h.count === 0, d + h.head).toBe(['这两周没事', '这两周没有要交的', '快有消息了', '都有结果了'].includes(h.head));
      if (!f.lanes.some((x) => x.state === 'over')) expect(countIn(f, d, 0), d).toBe(h.count);
      for (const x of f.lanes) {
        expect(JSON.stringify(x), d).not.toMatch(/undefined|null|NaN/);
        if (x.from) expect(daysBetween(x.from, x.to!), d + x.name).toBeGreaterThanOrEqual(0);
      }
      expect(daysBetween(d, f.end)).toBeGreaterThanOrEqual(60);
      // 到了截止日就当作交了
      for (const x of f.lanes) if (x.state === 'todo' && x.flag === d) p = mark(p, 'p' + x.id, d);
      if (f.letters && daysBetween(d, f.letters.at) === 0) p = mark(p, 'l' + f.letters.n, d);
    }
  });
  it('往后看：那两周里有几件', () => {
    const p = mark(pick(['umich-msi', 'nu-mlds', 'uiuc-mcs']), 'l3', T), f = flowOf(p, T);
    expect(countIn(f, T, 0)).toBe(2);
    // 1 月 20 日起两周：截止都过了，结果还没到
    expect(countIn(f, T, 20)).toBe(0);
    // 3 月 1 日起两周：UIUC 的优先日
    expect(countIn(f, T, 60)).toBe(1);
    const q = mark(mark(p, 'p1', '2027-01-10'), 'p2', '2027-01-10');
    expect(countIn(flowOf(q, '2027-01-11'), '2027-01-11', 60)).toBe(3);
    expect(NEAR).toBe(15);
  });
});
