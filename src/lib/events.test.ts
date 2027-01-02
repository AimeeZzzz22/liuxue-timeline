import { describe, expect, it } from 'vitest';
import { fromCloud, sameProfile, toCloud } from './account';
import { addDays } from './dates';
import { EVENTS, activeEvents, addEvent, askFrom, askLater, didOf, dueRows, lineOf, eventList, factsOf, fmtDay, markStep, nextRow, planRows, refill, relationOf, removeEvent, unmarkStep, type Answers, type EventId } from './events';
import { stateOf } from './progress';
import { buildSnapshot, toWire } from './snapshot';
import { DEMO, type Profile } from './store';
import { upgrade } from './upgrade';

// 大四：2027 年 5 月 15 日毕业的 UIUC 本科生，今天是 2026 年 12 月 30 日
const T = '2026-12-30';
const kid: Profile = { ...DEMO, demo: false, programEnd: '2027-05-15', current: 3, i20Issued: undefined, doneWhen: {}, checked: {}, stamps: [], path: { level: 'ug', after: 'work' } };
// 上班以后：OPT 从 2027 年 3 月 1 日开始，4 月 5 日起有工作；今天是 6 月 1 日
const W = '2027-06-01';
const work: Profile = { ...kid, programEnd: '2027-02-20', current: 6, docs: { eadStart: '2027-03-01', eadEnd: '2028-02-29' }, jobs: [{ start: '2027-03-29' }] };

const add = (p: Profile, id: EventId, a: Answers, today: string): Profile => ({ ...p, ...addEvent(p, id, a, today) });
const mark = (p: Profile, id: EventId, key: string, on: string, today = on, extra: Answers = {}): Profile => ({ ...p, ...markStep(p, id, key, on, today, extra) });
const out = (p: Profile, id: EventId, a: Answers, today: string) => EVENTS[id].outcome({ p: { ...p, ...factsOf(id, { p, today }, a) }, today }, a);
const dates = (p: Profile, today: string) => Object.fromEntries(planRows(p, today).map((r) => [r.key, r.date]));
const keys = (p: Profile, id: EventId, a: Answers, today: string) => EVENTS[id].questions({ p, today }, a).map((q) => q.key);
const SPR = { when: 'spr27', go: '2027-03-13', back: '2027-03-21' };

describe('我要毕业了', () => {
  it('还没找到工作：按最晚的开始日期往回推 120 天', () => {
    const p = add(kid, 'grad', { want: 'none' }, T);
    expect(dates(p, T)).toEqual({ asked: '2027-03-02', filed: '2027-03-16', end: '2027-05-15', latest: '2027-07-14' });
    expect(out(kid, 'grad', { want: 'none' }, T).head).toBe('没工作，\n也能先申请');
  });
  it('毕业就上：赶不上，问一句加不加急；不加急就按最早那天交', () => {
    expect(keys(kid, 'grad', { want: 'now' }, T)).toEqual(['want', 'premium']);
    const o = out(kid, 'grad', { want: 'now', premium: 'no' }, T);
    expect(o.warn).toBe(true);
    expect(o.head).toBe('有点赶，\n2 月 14 日就交');
    expect(o.sub).toContain('6 月 14 日才批');
    const fast = out(kid, 'grad', { want: 'now', premium: 'yes' }, T);
    expect(fast.warn).toBeFalsy();
    expect(fast.head).toBe('来得及，\n4 月 1 日前递交');
  });
  it('7 月 1 日再上：来得及，不问加急', () => {
    expect(keys(kid, 'grad', { want: '2027-07-01' }, T)).toEqual(['want']);
    expect(out(kid, 'grad', { want: '2027-07-01' }, T).head).toBe('来得及，\n3 月 3 日前递交');
  });
  it('上班日子晚得离谱：中间都算失业，直接说行不通', () => {
    const o = out(kid, 'grad', { want: '2027-11-01' }, T);
    expect(o.warn).toBe(true);
    expect(o.sub).toContain('110 天');
  });
  it('离毕业不到四个月才问“办到哪一步了”；办了一半的从中间接上', () => {
    expect(keys(kid, 'grad', {}, T)).toEqual(['want']);
    expect(keys(kid, 'grad', {}, '2027-02-20')).toEqual(['at', 'want']);
    expect(keys(kid, 'grad', { at: 'i20' }, '2027-02-20')).toEqual(['at', 'i20On']);
    const p = add(kid, 'grad', { at: 'i20', i20On: '2027-02-18' }, '2027-02-20');
    expect(p.i20Issued).toBe('2027-02-18');
    expect(p.current).toBe(5); // 路线自己走到“申请 OPT”
    const o = activeEvents(p, '2027-02-20')[0].out;
    expect(o.head).toBe('3 月 20 日之前，\n一定要递交');
    expect(o.steps.find((x) => x.key === 'asked')!.done).toBe(''); // 办完了，但不知道是哪天
  });
  it('新 I-20 的 30 天和毕业后 60 天，取更早的那个', () => {
    const p = add({ ...kid, programEnd: '2027-01-20' }, 'grad', { at: 'i20', i20On: '2027-03-10' }, '2027-03-11');
    expect(activeEvents(p, '2027-03-11')[0].out.head).toBe('3 月 21 日之前，\n一定要递交');
  });
  it('过了最晚递交日：只告诉你去联系学校，不能放进计划', () => {
    const o = out(kid, 'grad', { want: 'none' }, '2027-07-20');
    expect(o.info).toBe(true);
    expect(o.head).toContain('已经过了');
  });
  it('从头走到底：每点一下，后面的日子跟着变，路线自己往前走', () => {
    let p = add(kid, 'grad', { want: 'none' }, T);
    // 刚放进去的当天不来问
    expect(dueRows(planRows(p, T), T)).toEqual([]);
    expect(dueRows(planRows(p, '2027-03-02'), '2027-03-02').map((r) => r.key)).toEqual(['asked']);
    p = mark(p, 'grad', 'asked', '2027-03-02');
    expect(p.checked['5-0']).toBe(true);
    expect(p.current).toBe(5);
    p = mark(p, 'grad', 'i20', '2027-03-10');
    expect(p.i20Issued).toBe('2027-03-10');
    expect(planRows(p, '2027-03-10').find((r) => r.key === 'filed')!.note).toContain('4 月 9 日');
    p = mark(p, 'grad', 'filed', '2027-03-15');
    expect(p.checked['5-1']).toBe(true); // 首页那条待办一起打勾，票不再倒数
    const o = activeEvents(p, '2027-04-07')[0].out;
    expect(o.head).toBe('已经等了 23 天');
    expect(dueRows(planRows(p, '2027-04-07'), '2027-04-07').map((r) => r.key)).toEqual(['receipt']);
    p = mark(p, 'grad', 'receipt', '2027-04-07');
    expect(dueRows(planRows(p, '2027-06-12'), '2027-06-12')).toEqual([]);
    expect(dueRows(planRows(p, '2027-06-13'), '2027-06-13').map((r) => r.key)).toEqual(['approved']); // 第 90 天来问
    p = mark(p, 'grad', 'approved', '2027-06-20');
    p = mark(p, 'grad', 'card', '2027-06-30', '2027-06-30', { eadStart: '2027-07-14', eadEnd: '2028-07-13' });
    expect(p.docs).toMatchObject({ eadStart: '2027-07-14', eadEnd: '2028-07-13' });
    expect(p.current).toBe(6);
    expect(activeEvents(p, '2027-06-30')[0].over).toBe('2027-06-30');
    expect(activeEvents(p, '2027-07-01')).toEqual([]); // 第二天起不再出现
  });
  it('首页勾过“申请新 I-20”的：算办完了，不当成今天办的，也不再问“还没开始”', () => {
    const ticked = { ...kid, checked: { '5-0': true } };
    expect(activeEvents(add(ticked, 'grad', { want: 'none' }, T), T)[0].out.steps.find((x) => x.key === 'asked')).toMatchObject({ done: '', tag: '办完了' });
    expect(out(ticked, 'grad', { want: 'none' }, T).head).toBe('等新 I-20');
    expect(EVENTS.grad.questions({ p: ticked, today: '2027-02-20' }, {})[0].opts.map((o) => o.value)).toEqual(['asked', 'i20', 'filed']);
    const p = add(kid, 'grad', { at: 'asked', want: 'none' }, '2027-02-20');
    expect(p.app!.steps.asked).toBeUndefined();
    expect(planRows(p, '2027-02-20').map((r) => r.key)).not.toContain('asked');
  });
  it('只在首页勾过“已递交”、没写哪天：来补一个日期', () => {
    const p = add({ ...kid, checked: { '5-1': true } }, 'grad', {}, T);
    expect(activeEvents(p, T)[0].out.head).toContain('补上是哪天');
    expect(activeEvents(mark(p, 'grad', 'filed', '2026-12-20', T), T)[0].out.head).toBe('已经等了 10 天');
  });
});

describe('我要回国一趟', () => {
  const yes = { ...SPR, pass: 'ok', visa: 'ok', sig: 'ok' };
  it('春假：三样证件用算好的日子来问，不用输日期', () => {
    const qs = EVENTS.trip.questions({ p: kid, today: T }, SPR);
    expect(qs.map((q) => q.key)).toEqual(['when', 'pass', 'visa', 'sig']);
    expect(qs[1].q).toContain('2027 年 9 月 21 日');
    expect(qs[2].q).toContain('2027 年 3 月 21 日');
    expect(qs[3].q).toContain('2026 年 3 月 21 日');
    expect(qs[0].opts.map((o) => o.label)).toEqual(['寒假，开学前回来', '春假']);
    expect(out(kid, 'trip', yes, T).head).toBe('可以订票');
  });
  it('证件日期填过的不再问，直接算', () => {
    const p = { ...kid, docs: { passport: '2027-09-20', visa: '2030-01-01', travelSig: '2026-09-01' } };
    expect(keys(p, 'trip', SPR, T)).toEqual(['when']);
    const o = out(p, 'trip', SPR, T);
    expect(o.checks!.map((c) => c.state)).toEqual(['bad', 'ok', 'ok']); // 差一天也算不够
    expect(o.head).toBe('先换护照，再订票');
  });
  it('签字过期：走之前两周去重签；签证过期：春假只有几天，说清楚可能来不及', () => {
    expect(out(kid, 'trip', { ...yes, sig: 'bad' }, T).steps.find((x) => x.key === 'sig')!.date).toBe('2027-02-27');
    expect(out(kid, 'trip', { ...yes, visa: 'bad' }, T).steps.find((x) => x.key === 'visa')!.note).toContain('只有 8 天');
    expect(out(kid, 'trip', { ...yes, pass: 'bad', visa: 'bad', sig: 'bad' }, T).sub).not.toContain('其他的都够用');
  });
  it('毕业以后才回来：先别订票，能一下改成春假', () => {
    const o = out(kid, 'trip', { when: 'dates', go: '2027-05-20', back: '2027-06-20' }, T);
    expect(o.info).toBe(true);
    expect(o.go).toMatchObject({ label: '改成春假回', answers: SPR });
    expect(keys(kid, 'trip', { when: 'dates', go: '2027-05-20', back: '2027-06-20' }, T)).toEqual(['when']);
    const study = { ...kid, path: { level: 'ug', after: 'study', next: 'ms' } } as Profile;
    expect(out(study, 'trip', { when: 'dates', go: '2027-05-20', back: '2027-06-20' }, T).go!.event).toBe('study');
  });
  it('OPT 期间签字只管 6 个月：圣诞节才走的，到时候再签，现在不问', () => {
    const a = { when: 'dates', go: '2027-12-18', back: '2028-01-02' };
    expect(keys(work, 'trip', a, W)).toEqual(['when', 'pass', 'visa']);
    const o = out(work, 'trip', { ...a, pass: 'ok', visa: 'ok' }, W);
    expect(o.head).toBe('可以订票');
    expect(o.checks!.find((c) => c.key === 'sig')!.state).toBe('later');
    expect(o.steps.find((x) => x.key === 'sig')!.date).toBe('2027-11-18');
    expect(o.checks!.find((c) => c.key === 'ead')!.state).toBe('ok');
  });
  it('没有工作时：证件都够也先别订；OPT 审批中：先问学校', () => {
    const idle = { ...work, jobs: [{ start: '2027-03-29', end: '2027-05-28' }] };
    expect(out(idle, 'trip', { when: 'dates', go: '2027-07-10', back: '2027-07-31', pass: 'ok', visa: 'ok', sig: 'ok' }, W).head).toBe('先别订票');
    const pend = { ...kid, current: 5, app: { kind: 'opt' as const, steps: { filed: '2027-02-20' } } };
    expect(out(pend, 'trip', yes, '2027-02-25').head).toContain('先问学校');
  });
  it('没看的证件：回头补上，只重新问那几样', () => {
    const p = add(kid, 'trip', { ...SPR, pass: 'ok', visa: 'unk', sig: 'unk' }, T);
    expect(activeEvents(p, T)[0].out.head).toBe('还差 2 样没看');
    expect(planRows(p, T).find((r) => r.key === 'see')!.kind).toBe('fill');
    const a = refill(p.events!.trip!.a);
    expect(EVENTS.trip.questions({ p, today: T }, a).filter((q) => a[q.key] === undefined).map((q) => q.key)).toEqual(['visa', 'sig']);
  });
  it('回来的日子记进行程，证件到期提醒跟着用；拿掉时清掉', () => {
    const p = add(kid, 'trip', yes, T);
    expect(p.trip!.back).toBe('2027-03-21');
    expect({ ...p, ...removeEvent(p, 'trip', T) }.trip!.back).toBeUndefined();
  });
});

describe('两件事撞上', () => {
  it('春假回国那几天正好要递交 I-765：挪到走之前', () => {
    const p = add(add(kid, 'grad', { want: 'none' }, T), 'trip', { ...SPR, pass: 'ok', visa: 'ok', sig: 'ok' }, T);
    expect(dates(p, T)).toMatchObject({ asked: '2027-02-26', filed: '2027-03-12' });
    expect(relationOf(p, T)).toMatchObject({ key: 'clash', text: expect.stringContaining('原定 3 月 16 日') });
    // 回来以后就不用再错开
    const back = mark(p, 'trip', 'back', '2027-03-21');
    expect(relationOf(back, '2027-03-22')).toBeNull();
  });
  it('走之前来不及的，挪到回来之后；再晚也不超过期限', () => {
    const p = add(add(kid, 'grad', { want: 'now', premium: 'no' }, '2027-03-05'), 'trip', { ...SPR, pass: 'ok', visa: 'ok', sig: 'ok' }, '2027-03-05');
    expect(dates(p, '2027-03-05').filed).toBe('2027-03-22');
  });
  it('走的时候已经递交了：提醒 OPT 在审批', () => {
    const p = add(add(kid, 'grad', { want: 'now', premium: 'no' }, T), 'trip', { ...SPR, pass: 'ok', visa: 'ok', sig: 'ok' }, T);
    expect(relationOf(p, T)!.key).toBe('pending-trip');
  });
  it('没工作又要回国：回国那几行先放着，也不来问', () => {
    const p = add(add(work, 'trip', { when: 'dates', go: '2027-07-10', back: '2027-07-31', pass: 'ok', visa: 'ok', sig: 'ok' }, W), 'lost', { last: W }, W);
    const rows = planRows(p, W);
    expect(rows.filter((r) => r.id === 'trip').every((r) => r.hold)).toBe(true);
    expect(relationOf(p, W)!.key).toBe('lost-trip');
    expect(dueRows(planRows(p, '2027-07-09'), '2027-07-09').some((r) => r.id === 'trip')).toBe(false);
  });
  it('看的是出门那天有没有工作：最后一天就是今天的也算没有；新工作定了就不拦', () => {
    const go = { when: 'dates', go: '2027-07-10', back: '2027-07-31', pass: 'ok', visa: 'ok', sig: 'ok' };
    const last = add(work, 'lost', { last: W }, W);
    expect(out(last, 'trip', go, W).head).toBe('先别订票');
    expect(out(add(last, 'change', { last: W, start: '2027-06-21' }, W), 'trip', go, W).head).toBe('可以订票');
    // 走的时候还在上班，回来才离职的，不拦
    expect(out(add(work, 'lost', { last: '2027-06-20' }, W), 'trip', { ...go, go: '2027-06-10', back: '2027-06-18' }, W).head).toBe('可以订票');
  });
});

describe('换工作、没工作', () => {
  it('没工作了：用掉的、剩下的、哪天满，和失业天数工具是同一个算法', () => {
    const p = add(work, 'lost', { last: W }, W); // 3 月 1 日到 28 日没有工作，用了 28 天
    const o = activeEvents(p, W)[0].out;
    expect(o.head).toBe('还有 62 天，\n到 8 月 3 日');
    expect(o.sub).toContain('用了 28 天');
    expect(dates(p, W)).toMatchObject({ report: '2027-06-11', found: '2027-06-15', d30: '2027-07-04', full: '2027-08-03' });
    expect(p.jobs).toEqual([{ start: '2027-03-29', end: W }]);
  });
  it('从来没有过工作：从 OPT 开始那天数起', () => {
    const p = add({ ...work, jobs: [] }, 'lost', { ever: 'no' }, W);
    expect(activeEvents(p, W)[0].out.head).toBe('已经超过\n2 天了'); // 3 月 1 日到 5 月 31 日是 92 天
    expect(activeEvents(add({ ...work, jobs: [] }, 'lost', { ever: 'no' }, '2027-05-20'), '2027-05-20')[0].out.sub).toContain('用了 80 天');
  });
  it('找到了：自动变成“换工作”，接着提醒报告新公司', () => {
    let p = add(work, 'lost', { last: '2027-05-28' }, W);
    p = mark(p, 'lost', 'found', '2027-06-15', '2027-06-15', { start: '2027-06-21' });
    expect(p.events!.lost).toBeUndefined();
    expect(p.jobs).toEqual([{ start: '2027-03-29', end: '2027-05-28' }, { start: '2027-06-21' }]);
    expect(dates(p, '2027-06-15')).toMatchObject({ report0: '2027-06-07', start: '2027-06-21', report: '2027-07-01' });
    p = mark(p, 'change', 'report', '2027-06-25');
    expect(activeEvents(p, '2027-06-26')).toEqual([]);
  });
  it('旧工作结束已经报告过的，找到新工作以后不再问一遍', () => {
    let p = add(work, 'lost', { last: '2027-05-28' }, W);
    p = mark(p, 'lost', 'report', '2027-06-03');
    p = mark(p, 'lost', 'found', '2027-06-15', '2027-06-15', { start: '2027-06-21' });
    expect(planRows(p, '2027-06-15').find((r) => r.key === 'report0')!.done).toBe('2027-06-03');
    expect(dueRows(planRows(p, '2027-06-21'), '2027-06-21').map((r) => r.key)).toEqual(['start', 'report']);
  });
  it('换工作：周末也算；空得短的，旧工作结束和新公司一起报，按旧工作最后一天起 10 天算', () => {
    const p = add(work, 'change', { last: '2027-06-04', start: '2027-06-07' }, W);
    const o = activeEvents(p, W)[0].out;
    expect(o.head).toBe('中间空 2 天，\n至少还剩 60 天');
    expect(dates(p, W)).toEqual({ last: '2027-06-04', start: '2027-06-07', report: '2027-06-14' });
  });
  it('新的还没找到：其实是“没工作”；之后又找到，只留一件', () => {
    const p = add(work, 'change', { last: '2027-06-04', start: 'none' }, W);
    expect(Object.keys(p.events!)).toEqual(['lost']);
    expect(activeEvents(p, W)[0].out.head).toBe('还有 62 天，\n到 8 月 6 日');
    const q = add(p, 'change', { last: '2027-06-04', start: '2027-06-14' }, '2027-06-03');
    expect(Object.keys(q.events!)).toEqual(['change']);
    expect(q.jobs).toEqual([{ start: '2027-03-29', end: '2027-06-04' }, { start: '2027-06-14' }]);
  });
  it('从计划里拿掉：工作记录还原；重新放一次也不会重复', () => {
    const p = add(work, 'change', { last: '2027-06-04', start: '2027-06-07' }, W);
    expect({ ...p, ...removeEvent(p, 'change', W) }.jobs).toEqual(work.jobs);
    expect(add(p, 'change', { last: '2027-06-11', start: '2027-06-14' }, W).jobs).toEqual([{ start: '2027-03-29', end: '2027-06-11' }, { start: '2027-06-14' }]);
  });
  it('开始的日子改了：工作记录和报告的日子一起改', () => {
    let p = add(work, 'change', { last: '2027-06-04', start: '2027-06-07' }, W);
    p = mark(p, 'change', 'start', '2027-06-07', '2027-06-07', { start: '2027-06-28' });
    expect(p.jobs![1].start).toBe('2027-06-28');
    expect(dates(p, '2027-06-07')).toMatchObject({ report0: '2027-06-14', report: '2027-07-08' });
  });
  it('还没有工卡的人点进来：不卡在卡上的日子那一题，告诉他先申请 OPT', () => {
    for (const id of ['change', 'lost', 'stem'] as EventId[]) {
      const q = EVENTS[id].questions({ p: kid, today: T }, {})[0];
      expect([q.key, q.opts.map((o) => o.value)]).toEqual(['ead', ['no']]);
      expect(keys(kid, id, { ead: 'no' }, T)).toEqual(['ead']);
      expect(out(kid, id, { ead: 'no' }, T)).toMatchObject({ info: true, go: { event: 'grad' } });
    }
    // 已经上班的人一定有卡，不给这个选项
    expect(EVENTS.lost.questions({ p: { ...work, docs: {} }, today: W }, {})[0].opts).toEqual([]);
  });
  it('卡上的日子没填过：先问；填过的不问', () => {
    expect(keys({ ...kid, current: 6, jobs: undefined }, 'change', {}, W)).toEqual(['ead', 'job', 'last']);
    expect(keys(work, 'change', {}, W)).toEqual(['last']);
    expect(keys({ ...work, jobs: [] }, 'lost', { ever: 'yes' }, W)).toEqual(['ever', 'span']);
  });
  it('OPT 期间快到期的，先到的那个日子说了算', () => {
    const p = add({ ...work, docs: { eadStart: '2027-03-01', eadEnd: '2027-07-01' } }, 'lost', { last: W }, W);
    expect(dates(p, W)).toMatchObject({ ead: '2027-07-01' });
    expect(dates(p, W).full).toBeUndefined();
  });
});

describe('延期、实习、读书、搬家', () => {
  it('延期：EAD 到期前 90 天起能交，之前三周备材料', () => {
    const p = add(work, 'stem', { ev: 'ok' }, W);
    expect(activeEvents(p, W)[0].out.head).toBe('12 月 1 日起，\n可以递交');
    expect(dates(p, W)).toEqual({ asked: '2027-11-10', filed: '2027-12-01', D: '2028-02-29' });
    let q = mark(p, 'stem', 'asked', '2027-11-10');
    expect(q.current).toBe(7);
    expect(q.app!.kind).toBe('stem');
    q = mark(q, 'stem', 'i20', '2027-11-22');
    expect(planRows(q, '2027-11-22').find((r) => r.key === 'filed')!.note).toContain('1 月 21 日');
    q = mark(q, 'stem', 'card', '2028-03-20', '2028-03-20', { eadEnd: '2030-02-28' });
    expect(q.docs).toEqual({ eadStart: '2027-03-01', eadEnd: '2030-02-28' }); // 开始日期不动，失业天数接着数
  });
  it('开始办延期，毕业那件就收起来：不会因为换了一种申请，又从头问一遍 OPT', () => {
    let p = add({ ...work, app: { kind: 'opt', steps: { filed: '2027-01-05', approved: '2027-02-20' } } }, 'grad', { want: 'none' }, W);
    expect(activeEvents(p, W).map((x) => x.id)).toEqual(['grad']);
    p = add(p, 'stem', { ev: 'ok' }, W);
    expect(activeEvents(p, W).map((x) => x.id)).toEqual(['stem']);
  });
  it('延期：公司没加入 E-Verify、专业不在名单里', () => {
    expect(out(work, 'stem', { ev: 'bad' }, W).head).toContain('E-Verify');
    expect(keys({ ...work, stem: false }, 'stem', {}, W)).toEqual(['major', 'ev']);
    expect(out({ ...work, stem: false }, 'stem', { major: 'bad' }, W)).toMatchObject({ info: true, go: { event: 'study' } });
  });
  it('实习：开工前两周交申请；毕业以后的要用 OPT', () => {
    expect(out(kid, 'intern', { start: '2027-01-19' }, T).steps.find((x) => x.key === 'cpt')!.date).toBe('2027-01-05');
    expect(out(kid, 'intern', { start: '2027-01-05' }, T).warn).toBe(true);
    expect(out(kid, 'intern', { start: '2027-06-01' }, T)).toMatchObject({ info: true, go: { event: 'grad' } });
    const p = mark(add(kid, 'intern', { start: '2027-01-19' }, T), 'intern', 'cpt', '2027-01-04');
    expect(p.current).toBe(4);
    expect(stateOf({ ...p, current: 5 }, 4)).toBe('done');
  });
  it('读书：毕业后 60 天内接上，5 个月内开学', () => {
    const p = add(kid, 'study', { where: 'move' }, T);
    expect(dates(p, T)).toEqual({ out: '2027-07-14', open: '2027-10-15' });
    expect(out(kid, 'study', { where: 'none' }, T)).toMatchObject({ info: true, go: { grad: true } });
  });
  it('搬家：10 天内改；OPT 在审批的，USCIS 那边也要改，两个都改完才算办完', () => {
    const p = add(kid, 'move', { day: '2026-12-27' }, T);
    expect(dates(p, T)).toEqual({ addr: '2027-01-06' });
    const pend = add({ ...kid, current: 5, app: { kind: 'opt', steps: { filed: '2027-03-15' } } }, 'move', { day: '2027-04-01' }, '2027-04-01');
    expect(planRows(pend, '2027-04-01').map((r) => r.key)).toEqual(['uscis', 'addr']);
    const half = mark(pend, 'move', 'addr', '2027-04-02');
    expect(activeEvents(half, '2027-04-03').length).toBe(1);
    expect(activeEvents(mark(half, 'move', 'uscis', '2027-04-03'), '2027-04-04')).toEqual([]);
  });
});

describe('到日子来问', () => {
  it('说“还没”：过几天再问；离期限近的第二天就问', () => {
    let p = add(kid, 'grad', { want: 'none' }, T);
    const r = dueRows(planRows(p, '2027-03-02'), '2027-03-02')[0];
    const l = askLater(p, r, '2027-03-02');
    expect(l.on).toBe('2027-03-05');
    p = { ...p, ...l.patch };
    expect(dueRows(planRows(p, '2027-03-04'), '2027-03-04')).toEqual([]);
    expect(dueRows(planRows(p, '2027-03-05'), '2027-03-05').length).toBe(1);
    const q = add(work, 'change', { last: '2027-06-04', start: '2027-06-07' }, W);
    const rep = planRows(q, '2027-06-10').find((x) => x.key === 'report')!;
    expect(askLater(q, rep, '2027-06-10').on).toBe('2027-06-11');
  });
  it('没有最后期限、只是“现在就能办”的：按说好的隔几天问，不会天天问', () => {
    const p = add(kid, 'trip', { ...SPR, pass: 'bad', visa: 'ok', sig: 'ok' }, T), r = planRows(p, '2027-01-02').find((x) => x.key === 'renew')!;
    expect(r).toMatchObject({ date: '2027-01-02', hot: true, now: true });
    expect(askLater(p, r, '2027-01-02').on).toBe('2027-01-09');
  });
  it('没赶上原来的日子：往后顺，不会停在过去', () => {
    const p = add(kid, 'grad', { want: 'none' }, T);
    const d = dates(p, '2027-03-25');
    expect(d.asked).toBe('2027-03-25');
    expect(d.filed).toBe('2027-04-08');
  });
  it('勾错了能收回，后面的也跟着收回', () => {
    let p = mark(mark(mark(add(kid, 'grad', { want: 'none' }, T), 'grad', 'asked', '2027-03-02'), 'grad', 'i20', '2027-03-10'), 'grad', 'filed', '2027-03-15');
    p = { ...p, ...unmarkStep(p, 'grad', 'i20') };
    expect(p.app!.steps).toEqual({ asked: '2027-03-02' });
    expect(p.i20Issued).toBeUndefined();
    expect(p.checked['5-1']).toBe(false);
  });
  it('最近的一件：今天能做的优先；没有要办的就没有', () => {
    const p = add(add(kid, 'grad', { want: 'none' }, T), 'intern', { start: '2027-01-19' }, T);
    expect(nextRow(planRows(p, T), T)!.key).toBe('letter');
    expect(nextRow([], T)).toBeUndefined();
    expect(askFrom(planRows(p, T).find((r) => r.key === 'adv')!)).toBe('2026-12-31');
  });
  it('一行说清下一步：没到日子写哪天做什么，到了写“到日子了”；办完换成“……了”', () => {
    const p = add(kid, 'grad', { want: 'none' }, T), r = planRows(p, T)[0];
    expect(lineOf(r, T)).toBe('3 月 2 日，向学校要带 OPT 的新 I-20');
    expect(lineOf(r, '2027-03-02')).toBe('到日子了：向学校要带 OPT 的新 I-20');
    expect(didOf(r)).toBe('新 I-20 的申请交了');
    // 今天刚放进计划、现在就能做的，不当成在催
    expect(lineOf(planRows(add(kid, 'intern', { start: 'tbd' }, T), T)[0], T)).toBe('现在就能做：让公司把 offer 信写全');
  });
  it('写日子：近的不写年份，远的写', () => {
    expect(fmtDay('2027-01-31', T)).toBe('1 月 31 日');
    expect(fmtDay('2029-02-14', T)).toBe('2029 年 2 月 14 日');
  });
});

describe('列表的顺序', () => {
  it('跟着阶段和路线变', () => {
    expect(eventList(kid, 'study', T)[0]).toBe('grad');
    expect(eventList({ ...kid, programEnd: '2030-05-15' }, 'study', T)[0]).toBe('trip');
    expect(eventList({ ...kid, path: { level: 'ug', after: 'study', next: 'ms' } }, 'study', T)[0]).toBe('study');
    expect(eventList(work, 'work', W)).toEqual(['change', 'lost', 'trip', 'stem', 'move', 'tax']);
    expect(eventList({ ...work, stem: false }, 'work', W)).not.toContain('stem');
  });
});

describe('旧工具里填过的不用重填', () => {
  it('倒推计划、申请进度接成“我要毕业了”；没有旧东西的原样不动', () => {
    const p = upgrade({ ...kid, plan: { start: '2027-07-01', premium: true }, app: { kind: 'opt', steps: { asked: '2027-02-10' } } });
    expect(p.events).toEqual({ grad: { a: { want: '2027-07-01', premium: 'yes' }, on: '2027-02-10' } });
    expect(upgrade(kid)).toBe(kid);
    expect(upgrade({ ...work, app: { kind: 'stem', steps: { filed: '2027-05-01' } } }).events!.stem).toBeTruthy();
    // 卡已经到了的，不再当成正在办
    expect(upgrade({ ...work, app: { kind: 'opt', steps: { card: '2027-02-28' } } }).events).toBeUndefined();
    // 已经用过新版、又把它拿掉的，不会自己冒回来
    const gone = { ...kid, plan: { start: '2027-07-01' }, events: {} };
    expect(upgrade(gone)).toBe(gone);
  });
  it('存进账号再取回来还是一样；不会发给爸妈', () => {
    const p = add(kid, 'grad', { want: 'none' }, T);
    const back = fromCloud(JSON.parse(JSON.stringify(toCloud(p))))!;
    expect(sameProfile(p, back)).toBe(true);
    const wire = JSON.stringify(toWire(buildSnapshot({ ...p, share: { all: true, items: {} } }, T)));
    expect(wire).not.toContain('want');
    expect(wire).not.toContain('grad');
  });
});

describe('每一件事都走一遍，不会算出空的东西', () => {
  // 读研的申请不是问答，在 grad.test.ts 里单独走
  const all = (Object.keys(EVENTS) as EventId[]).filter((x) => x !== 'apply');
  const people: [string, Profile, string][] = [['大四', kid, T], ['大一', { ...kid, programEnd: '2030-05-15' }, T], ['其他学校', { ...kid, school: 'other' }, T], ['继续读书', { ...kid, path: { level: 'ms', after: 'study', next: 'phd' } }, T], ['上班以后', work, W], ['OPT 刚开始、什么都没填', { ...kid, current: 6 }, W], ['上班以后、专业没确认过', { ...work, docs: {}, stem: false, askStem: true }, W], ['快毕业', kid, '2027-04-20'], ['毕业后', kid, '2027-06-20'], ['示例', { ...DEMO }, T]];
  it('把每个问题的每个选项都点一遍；最多答几句，和界面上写的一样，都不超过 4 句', () => {
    let n = 0;
    const most: Partial<Record<EventId, number>> = {};
    for (const [who, p0, today] of people) for (const id of all) {
      const walk = (a: Answers, p: Profile, depth: number): void => {
        const q = EVENTS[id].questions({ p, today }, a).find((x) => a[x.key] === undefined);
        if (depth > 5) throw new Error(`${who} ${id} 问得太多：${JSON.stringify(a)}`);
        if (!q) {
          const r = EVENTS[id].outcome({ p: { ...p, ...factsOf(id, { p, today }, a) }, today }, a);
          n++;
          most[id] = Math.max(most[id] ?? 0, depth);
          const text = JSON.stringify(r);
          expect(text, `${who} ${id} ${JSON.stringify(a)}`).not.toMatch(/undefined|NaN|null/);
          expect(r.head.length).toBeGreaterThan(1);
          expect(r.steps.every((x) => !!x.date !== !!x.tag), `${who} ${id} 每一步要么有日子，要么有字：${text}`).toBe(true);
          expect(new Set(r.steps.map((x) => x.key)).size).toBe(r.steps.length);
          if (!r.info) {
            const added = { ...p, ...addEvent(p, id, a, today) };
            const rows = planRows(added, today);
            expect(rows.length, `${who} ${id} 放进计划后要有东西`).toBeGreaterThan(0);
            for (const x of rows) expect(x.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            relationOf(added, today);
          }
          return;
        }
        for (const o of q.opts) walk({ ...a, [q.key]: o.value, ...o.set }, p, depth + 1);
        if (q.dates) {
          const two = q.dates.length === 2, d1 = q.dates[0].max ? today : addDays(today, 20), d2 = addDays(d1, 30);
          if (q.toDocs) walk({ ...a, [q.key]: 'dates' }, { ...p, docs: { ...p.docs, eadStart: addDays(today, -60), eadEnd: addDays(today, 300) } }, depth + 1);
          else if (two) walk({ ...a, [q.key]: 'dates', [q.dates[0].key]: id === 'lost' ? addDays(today, -50) : d1, [q.dates[1].key]: id === 'lost' ? addDays(today, -10) : d2 }, p, depth + 1);
          else walk({ ...a, [q.key]: d1 }, p, depth + 1);
        }
      };
      walk({}, p0, 0);
    }
    expect(n).toBeGreaterThan(400);
    expect(most).toEqual(Object.fromEntries(all.map((id) => [id, EVENTS[id].most])));
    expect(Math.max(...Object.values(most))).toBe(4);
  });
});
