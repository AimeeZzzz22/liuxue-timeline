// 资料坏了一处，只丢那一处；没坏的，一个字都不能动
import { describe, expect, it } from 'vitest';
import { EVENTS } from './events';
import { STATUS } from './grad';
import { EVENT_IDS, GRAD_STATUS, isDay, onlyRoute, repair } from './repair';
import { DEMO, usable, type Profile } from './store';
import { TicketLike } from './testkit';

const T = '2026-12-31';
const OWN: Profile = { ...DEMO, demo: false, small: undefined, i20Issued: undefined, checked: {}, doneWhen: {} };
// 一样不少：以后资料里新加一种内容，这里会编译不过，提醒你在 repair.ts 里也加上
const FULL: Required<Omit<Profile, 'prog'>> = {
  ...OWN, programEnd: '2027-05-15', current: 5, path: { level: 'ug', after: 'work' }, took: { 4: true, 7: false }, doneWhen: { 1: '2023-07' }, checked: { '5-0': true },
  i20Issued: '2026-12-21', small: { '5.asked': '', '6.offer': '2026-12-01' }, nag: { '3.go': '2027-02-10' },
  stamps: [{ station: 5, key: 'filed', date: '2026-12-22', told: true }], share: { all: false, items: { deadlines: true } }, sync: { owner: 'o', token: 't', pushed: '{}', pushedAt: T, failed: false },
  docs: { passport: '2030-03-01', eadStart: '2026-07-01' }, jobs: [{ start: '2026-08-01', end: '2026-10-01' }, { start: '2026-11-01' }], trip: { back: '2027-01-10', mode: 'study', packed: { i20: true } },
  app: { kind: 'opt', steps: { asked: '2026-12-09', i20: '2026-12-21' } }, plan: { start: '2027-06-01', premium: false }, calendar: 'grad.filed:2027-01-02',
  events: { grad: { a: { want: 'now' }, on: '2026-12-30', later: { filed: '2027-01-02' } }, change: { a: { start: '2026-11-01' }, on: '2026-11-01', done: { report: '2026-11-03' }, jobs: [{ start: '2026-08-01' }] } },
  grad: [{ id: 1, pid: 'uci-mcs-f27', school: 'UC Irvine', program: 'MCS 计算机', due: '2027-01-15', status: 'sent', sent: '2026-12-31' }, { id: 2, school: '', program: '', status: 'todo' }],
  safe: 1767200000000, safePhoto: 'data', safeNote: '都好', lastShared: T, askStem: false, peek: false
};

describe('没坏的不动', () => {
  it('什么都填了的一份，原样出来', () => {
    const r = repair(FULL, T)!;
    expect(r.lost).toEqual([]);
    expect(r.profile).toEqual(FULL);
  });
  it('刚出票的、示例的，也一样', () => {
    for (const p of [OWN, DEMO, { ...DEMO, peek: true }]) expect(repair(p, T)).toEqual({ profile: p, lost: [] });
  });
  it('认得的事和状态，和别的文件里写的是同一批', () => {
    expect([...EVENT_IDS].sort()).toEqual(Object.keys(EVENTS).sort());
    expect([...GRAD_STATUS].sort()).toEqual(STATUS.map(([k]) => k).sort());
  });
});

describe('坏一处，只丢那一处', () => {
  const bad: [string, Record<string, unknown>, string][] = [
    ['申请的步骤是空的', { app: { kind: 'opt', steps: null } }, 'OPT 申请的日期'], ['步骤里有个不是日子的', { app: { kind: 'opt', steps: { filed: 'abc' } } }, 'OPT 申请的日期'],
    ['工作不是一串', { jobs: 'x' }, '工作的日期'], ['工作里有个空的', { jobs: [null, { start: '2026-08-01' }] }, '工作的日期'],
    ['项目缺名字', { grad: [{ id: 1 }, FULL.grad![0]] }, '读研的申请里的一所学校'], ['一件事缺了里面', { events: { grad: {}, move: { a: {}, on: T } } }, '我的计划里的一件事'],
    ['章是空的', { stamps: [null, FULL.stamps[0]] }, '盖过的章'], ['没有这个章', { stamps: [{ station: 5, key: 'nope', date: T }] }, '盖过的章'],
    ['没有这一站', { current: 42 }, '走到哪一站'], ['证件日期乱写', { docs: { passport: 'x', visa: '2028-06-01' } }, '证件的日期'], ['2 月 30 日', { docs: { passport: '2027-02-30' } }, '证件的日期'],
    ['学校不认得', { school: 7 }, '学校'], ['分享设置少一半', { share: { all: false } }, '分享设置'], ['小路线里混进数字', { small: { '5.asked': 3, '5.i20': '2026-12-21' } }, '小路线上的记录']
  ];
  it.each(bad)('%s', (_n, patch, name) => {
    const r = repair({ ...FULL, ...patch }, T)!;
    expect(r.lost).toEqual([name]);
    // 修好的这一份，首页要用到的都算得出来
    expect(() => TicketLike(usable(r.profile), T)).not.toThrow();
    // 没坏的那几项原样
    const key = Object.keys(patch)[0];
    for (const k of Object.keys(FULL) as (keyof typeof FULL)[]) if (k !== key) expect(r.profile[k]).toEqual(FULL[k]);
  });
  it('每一种内容坏了都认得出来，而且只去掉它自己', () => {
    for (const k of Object.keys(FULL) as (keyof typeof FULL)[]) {
      if (k === 'programEnd') continue;
      const r = repair({ ...FULL, [k]: [[null]] }, T)!;
      expect([k, r.lost.length]).toEqual([k, 1]);
      for (const o of Object.keys(FULL) as (keyof typeof FULL)[]) if (o !== k) expect(r.profile[o]).toEqual(FULL[o]);
      expect(() => TicketLike(usable(r.profile), T)).not.toThrow();
    }
  });
  it('分享设置坏了：当作什么都没分享，不拿示例的设置来顶', () => {
    expect(usable(repair({ ...FULL, share: 'x' }, T)!.profile).share).toEqual({ all: false, items: {} });
  });
  it('一串里只去掉坏的那一个', () => {
    expect(repair({ ...FULL, grad: [{ id: 1 }, FULL.grad![0]] }, T)!.profile.grad).toEqual([FULL.grad![0]]);
    expect(Object.keys(repair({ ...FULL, events: { grad: {}, move: { a: {}, on: T } } }, T)!.profile.events!)).toEqual(['move']);
    expect(repair({ ...FULL, docs: { passport: 'x', visa: '2028-06-01' } }, T)!.profile.docs).toEqual({ visa: '2028-06-01' });
  });
  it('站不对的，按毕业日期猜一个在路线上的', () => {
    expect(repair({ ...FULL, current: 42 }, T)!.profile.current).toBe(3);
    expect(repair({ ...FULL, current: 42, programEnd: '2026-12-16' }, T)!.profile.current).toBe(5);
    expect(repair({ ...FULL, current: 0, programEnd: '2026-12-16', path: { level: 'ug', after: 'study', next: 'ms' } }, T)!.profile.current).toBe(9);
  });
});

describe('没法接着用的', () => {
  it('毕业日期没有、不是日子、整份不是资料：返回空的，不拿示例的日期来顶', () => {
    for (const x of [null, 'oops', [], {}, { ...FULL, programEnd: undefined }, { ...FULL, programEnd: 'abc' }, { ...FULL, programEnd: '2027-13-40' }]) expect(repair(x, T)).toBeNull();
  });
  it('只留路线：学校、站、章、发给爸妈的链接都在，工具里填的没了', () => {
    const p = onlyRoute(FULL);
    expect(p).toMatchObject({ school: 'uiuc', programEnd: '2027-05-15', current: 5, stamps: FULL.stamps, sync: FULL.sync });
    expect(Object.keys(p)).not.toEqual(expect.arrayContaining(['grad']));
    for (const k of ['docs', 'jobs', 'app', 'events', 'grad', 'small'] as const) expect(p[k]).toBeUndefined();
  });
});

it('认日子', () => { expect(['2027-02-28', '2028-02-29'].every(isDay)).toBe(true); expect(['2027-02-29', '2027-2-8', '', null, 5].some(isDay)).toBe(false); });
