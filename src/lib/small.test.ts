import { describe, expect, it } from 'vitest';
import { SMALL } from '../content/small';
import { MILESTONES } from '../content/milestones';
import { STATIONS } from '../content/stations';
import { fromCloud, toCloud } from './account';
import { dueRows, markStep, planRows } from './events';
import { stateOf, visibleStations } from './progress';
import { backSmall, canBack, canJump, doSmall, jumpSmall, missSmall, sameStep, smallAsk, smallCount, smallRoute, startIntern } from './small';
import { DEMO, type Profile } from './store';

const T = '2026-12-31';
/** 2027 年 5 月毕业的 UIUC 本科生 */
const kid: Profile = { ...DEMO, demo: false, programEnd: '2027-05-15', stem: true, current: 5, i20Issued: undefined, doneWhen: {}, checked: {}, small: undefined, stamps: [], path: { level: 'ug', after: 'work' } };
const at = (p: Profile, today = T) => { const r = smallRoute(p, today); return r.steps[r.at]; };
const names = (p: Profile, today = T, id?: number) => smallRoute(p, today, id).steps.map((x) => (x.done === undefined ? x.now : x.did));
const run = (p: Profile, key: string, on = T, today = T, extra = {}): Profile => ({ ...p, ...doSmall(p, key, on, today, extra).patch });

describe('每一站都有小路线', () => {
  it('9 站都有步骤，名字不重复，第一步就是现在要做的', () => {
    for (const s of STATIONS) {
      const r = smallRoute({ ...kid, current: s.id, path: { level: 'ug', after: s.id === 9 ? 'study' : 'work' } }, T);
      expect(r.steps.length).toBeGreaterThanOrEqual(3);
      expect(new Set(r.steps.map((x) => x.key)).size).toBe(r.steps.length);
      if (s.id !== 3) expect(r.at).toBe(0);
      for (const x of r.steps) { expect(x.now.length).toBeGreaterThan(1); expect(x.did).toMatch(/了|UIUC|学校/); }
    }
  });
  it('每个好消息都接得上爸妈那边的卡片；每一站原来能盖的章都还盖得到', () => {
    for (const [id, xs] of Object.entries(SMALL)) for (const x of xs) if (x.seal) expect(MILESTONES[Number(id)].map((m) => m.key), `${id}.${x.key}`).toContain(x.seal);
    for (const [id, ms] of Object.entries(MILESTONES)) {
      // 报税那个章是从“报 2026 年的税”里盖的
      const have = id === '3' ? ['semester', 'tax'] : SMALL[Number(id)].map((x) => x.seal);
      for (const m of ms) expect(have, `${id}.${m.key}`).toContain(m.key);
    }
  });
  it('以前首页那三条待办勾过的，算办过', () => {
    expect(at({ ...kid, checked: { '5-0': true } }).key).toBe('i20');
    expect(at({ ...kid, checked: { '5-0': true, '5-1': true } }).key).toBe('receipt');
    expect(at({ ...kid, current: 1, checked: { '1-1': true } }).key).toBe('visa');
  });
  it('没收录的学校，说明里不出现 UIUC 的系统', () => {
    for (const s of STATIONS) for (const x of smallRoute({ ...kid, school: 'other', current: s.id, path: { level: 'ug', after: s.id === 9 ? 'study' : 'work' } }, T).steps) expect(x.note + x.did).not.toMatch(/iSTART|ISSS|UIUC/);
  });
});

describe('第 5 站 申请 OPT：和“我要毕业了”是同一份记录', () => {
  it('办第一步就放进计划：之后到日子会来问', () => {
    const p = run(kid, 'asked');
    expect(p.app?.steps.asked).toBe(T);
    expect(at(p).key).toBe('i20');
    expect(at(p).note).toContain('1 月 7 日左右来问你');
    const due = dueRows(planRows(p, '2027-01-07'), '2027-01-07');
    expect(due.map((r) => r.key)).toEqual(['i20']);
    // 上面问的就是小路线现在这一步
    expect(sameStep(due[0], at(p, '2027-01-07'))).toBe(true);
  });
  it('一路办到底：每一步的日子都记下来，最后换到第 6 站', () => {
    let p = run(kid, 'asked', '2027-02-01', '2027-02-01');
    p = run(p, 'i20', '2027-02-10', '2027-02-12');
    expect(p.i20Issued).toBe('2027-02-10');
    expect(at(p, '2027-02-12')).toMatchObject({ key: 'filed', when: '最晚 3 月 12 日', hot: false });
    expect(at(p, '2027-02-12').note).toContain('最早 2 月 14 日能交');
    p = run(p, 'filed', '2027-02-15', '2027-02-15');
    expect(p.checked['5-1']).toBe(true);
    expect(at(p, '2027-02-16').note).toBe('一般两三周。3 月 8 日左右来问你，现在不用做什么。');
    p = run(p, 'receipt', '2027-03-08', '2027-03-08');
    expect(at(p, '2027-03-09').note).toContain('5 月 16 日起来问你');
    p = run(p, 'approved', '2027-06-01', '2027-06-01');
    const d = doSmall(p, 'card', '2027-06-10', '2027-06-10', { eadStart: '2027-06-15', eadEnd: '2028-06-14' });
    expect(d).toMatchObject({ to: 6, skipped: [], good: { station: 5, key: 'ead' } });
    p = { ...p, ...d.patch };
    expect(p.current).toBe(6);
    expect(p.docs).toMatchObject({ eadStart: '2027-06-15', eadEnd: '2028-06-14' });
    expect(p.doneWhen[5]).toBe('2027-06');
    expect(p.stamps.map((x) => x.key)).toEqual(['filed', 'approved', 'ead']);
    expect(smallRoute(p, '2027-06-10').at).toBe(0);
  });
  it('还早：说清楚什么时候去要，按钮不抢眼', () => {
    expect(at(kid)).toMatchObject({ key: 'asked', wait: true });
    expect(at(kid).note).toContain('别太早，1 月 31 日左右去要正好');
    expect(at(kid, '2027-02-01').note).not.toContain('别太早');
  });
  it('过了日子：直说，不装作还来得及', () => {
    expect(at(kid, '2027-08-01')).toMatchObject({ hot: true });
    expect(at(kid, '2027-08-01').note).toContain('已经过了');
    const late = { ...kid, app: { kind: 'opt' as const, steps: { asked: '2027-02-15', i20: '2027-02-20' } } };
    expect(at(late, '2027-04-01').note).toContain('已经过了 30 天');
    // 新 I-20 出早了：30 天在能交之前就过完
    expect(at({ ...late, app: { kind: 'opt', steps: { asked: '2027-01-01', i20: '2027-01-05' } } }, '2027-01-06').note).toContain('要不要重新出');
  });
  it('一次跳过几步：前面的算办过，哪天交的之后来问', () => {
    const p = { ...kid, ...jumpSmall(kid, 'approved', '2027-04-01') };
    expect(at(p, '2027-04-01').key).toBe('approved');
    expect(smallRoute(p, '2027-04-01').steps.slice(0, 4).map((x) => x.done)).toEqual(['', '', '', '']);
    const due = dueRows(planRows(p, '2027-04-02'), '2027-04-02');
    expect(due[0]).toMatchObject({ key: 'filed', ask: 'I-765 是哪天交的？' });
    // 补上日期以后，不会再回头问收据
    const q = { ...p, ...markStep(p, 'grad', 'filed', '2027-03-01', '2027-04-02') };
    expect(at(q, '2027-04-02').key).toBe('approved');
    expect(dueRows(planRows(q, '2027-04-02'), '2027-04-02')).toEqual([]);
  });
  it('示例：第三步是交 I-765，前两步都写着哪天', () => {
    const r = smallRoute(DEMO, T);
    expect(at(DEMO).now).toBe('交 I-765');
    expect(r.steps.slice(0, 2).map((x) => x.when)).toEqual(['12 月 9 日', '12 月 21 日']);
  });
  it('退回去：这一步和后面的都收回，前面的不动', () => {
    let p = run(kid, 'asked', '2027-02-01', '2027-02-01');
    p = run(p, 'i20', '2027-02-10', '2027-02-12');
    p = run(p, 'filed', '2027-02-15', '2027-02-15');
    const back = { ...p, ...backSmall(p, 'i20', '2027-02-16') };
    expect(at(back, '2027-02-16').key).toBe('i20');
    expect(back.app?.steps).toEqual({ asked: '2027-02-01' });
    expect(back.i20Issued).toBeUndefined();
    expect(back.checked['5-1']).toBe(false);
    expect(back.stamps).toEqual([]);
    // 告诉过爸妈的章不收
    const told = { ...p, stamps: p.stamps.map((x) => ({ ...x, told: true })) };
    expect({ ...told, ...backSmall(told, 'i20', '2027-02-16') }.stamps.length).toBe(1);
    // 跳过去的也退得回来
    const j = { ...kid, ...jumpSmall(kid, 'approved', '2027-04-01') };
    expect(at({ ...j, ...backSmall(j, 'asked', '2027-04-01') }, '2027-04-01').key).toBe('asked');
  });
  it('从计划里拿掉以后，办过的还在，也还退得回去', () => {
    const p = { ...run(kid, 'asked'), events: {} };
    expect(at(p).key).toBe('i20');
    expect(at(p).note).not.toContain('来问你');
    expect(at({ ...p, ...backSmall(p, 'asked', T) }).key).toBe('asked');
  });
});

describe('第 3 站 在读：一个学期一个学期', () => {
  const s3 = { ...kid, current: 3 };
  it('本科：别的学年一年一行，这一学年分上下学期', () => {
    expect(names(s3)).toEqual(['大一读完了', '大二读完了', '大三读完了', '大四上学期', '大四下学期']);
    expect(smallRoute(s3, T).steps.map((x) => x.when).slice(0, 3)).toEqual(['2024 年 5 月', '2025 年 5 月', '2026 年 5 月']);
    expect(at(s3)).toMatchObject({ key: 'f2026', yes: '读完了' });
    expect(at(s3).note).toBe('12 月 17 日考完了。点一下，走到大四下学期。');
    expect(smallRoute(s3, T).next).toEqual({ id: 5, name: '申请 OPT' });
  });
  it('大一的看得到后面几年', () => {
    expect(names({ ...s3, programEnd: '2030-05-15' })).toEqual(['大一上学期', '大一下学期', '大二', '大三', '大四']);
  });
  it('点“读完了”：走到下学期，写上哪天开学；不点的，开学了自己往前走', () => {
    const p = run(s3, 'f2026');
    expect(at(p)).toMatchObject({ now: '大四下学期', yes: '开始办 OPT 了', wait: true });
    expect(at(p).note).toBe('1 月 19 日开学，先注册满 12 学分。OPT 最早 2 月 14 日能交，1 月 31 日左右来叫你。');
    expect(p.stamps).toEqual([{ station: 3, key: 'semester', date: T }]);
    expect(at(s3, '2027-01-18').key).toBe('f2026');
    expect(at(s3, '2027-01-19').now).toBe('大四下学期');
    // 自己走过去的，不能退回去；点过的可以
    const r = smallRoute(s3, '2027-01-20');
    expect(canBack(r, 3)).toBe(false);
    const q = smallRoute(p, T);
    expect(canBack(q, 3)).toBe(true);
    expect(canBack(q, 2)).toBe(false);
    expect(at({ ...p, ...backSmall(p, 'f2026', T) }).key).toBe('f2026');
  });
  it('最后一个学期不等读完：到了能办 OPT 的时候来问，点了换到第 5 站', () => {
    const p = run(s3, 'f2026');
    expect(smallAsk(p, '2027-01-30')).toBeNull();
    expect(smallAsk(p, '2027-01-31')?.ask?.q).toBe('可以去办 OPT 了，开始了吗？');
    expect(smallAsk({ ...p, nag: { '3.go': '2027-02-07' } }, '2027-02-06')).toBeNull();
    expect(at(p, '2027-02-01')).toMatchObject({ wait: false });
    expect(at(p, '2027-02-01').note).toBe('可以去办 OPT 了，不用等到读完。2 月 14 日起能交，最晚 7 月 14 日。');
    const d = doSmall(p, 'go', '2027-02-01', '2027-02-01');
    expect(d).toMatchObject({ to: 5 });
    expect(d.skipped.map((x) => x.id)).toEqual([4]);
    const q = { ...p, ...d.patch };
    expect(stateOf(q, 4)).toBe('skip');
    expect(at(q, '2027-02-01').key).toBe('asked');
    // 已经在“我要毕业了”里排过的，由计划来问，不问两遍
    expect(smallAsk({ ...p, events: { grad: { a: { want: 'now' }, on: T } } }, '2027-02-01')).toBeNull();
  });
  it('学期中间：只说要注意什么，没有按钮', () => {
    expect(at({ ...s3, programEnd: '2028-05-13' }, '2027-02-20')).toMatchObject({ now: '大三下学期', off: true });
    expect(at({ ...s3, programEnd: '2028-05-13' }, '2027-02-20').note).toBe('要读满 12 学分。想退课，先问学校，批了再退。春假要出境的话，先看一眼旅行签字。');
    // 考试前两周起可以点；没有校历的学年只说到月
    expect(at({ ...s3, programEnd: '2028-05-13' }, '2027-05-05')).toMatchObject({ note: '快考完了。考完点一下，走到大四上学期。' });
    expect(at({ ...s3, programEnd: '2029-05-13' }, '2028-01-05').note).toContain('这学期该读完了');
    expect(at({ ...run({ ...s3, programEnd: '2029-05-13' }, 'f2027', '2028-01-05', '2028-01-05') }, '2028-01-05').note).toContain('1 月开学，先注册满 12 学分');
  });
  it('12 月毕业的、硕士、没收录的学校', () => {
    expect(names({ ...s3, programEnd: '2026-12-17' }, '2026-11-01')).toEqual(['大一读完了', '大二读完了', '大三读完了', '大四上学期']);
    const ms = { ...s3, path: { level: 'ms' as const, after: 'work' as const } };
    expect(names({ ...ms, programEnd: '2027-12-17' })).toEqual(['2026 年秋季学期', '2027 年春季学期', '2027 年秋季学期']);
    expect(at({ ...ms, programEnd: '2028-05-13' }, '2027-02-01').note).toContain('8 学分');
    expect(at({ ...s3, school: 'other' }).note).toBe('这学期该读完了。点一下，走到大四下学期。');
    // 记过哪个月报到的，按它算；乱记的不信
    expect(names({ ...s3, doneWhen: { 2: '2024-08' } })[0]).toBe('大一读完了');
    expect(names({ ...s3, doneWhen: { 2: '2024-08' } }).length).toBe(4);
    expect(names({ ...s3, doneWhen: { 2: '2026-12' } }).length).toBe(5);
  });
  it('两个学期各盖一个章；没告诉过爸妈的，换成新的那次', () => {
    const p = { ...s3, programEnd: '2028-05-13', stamps: [{ station: 3, key: 'semester', date: '2026-05-10' }] };
    expect(run(p, 'f2026').stamps).toEqual([{ station: 3, key: 'semester', date: T }]);
    const told = { ...p, stamps: [{ station: 3, key: 'semester', date: '2026-05-10', told: true }] };
    expect(run(told, 'f2026').stamps.length).toBe(2);
  });
});

describe('第 4 站 实习', () => {
  it('在读的时候点“找到实习了”：换到 CPT，第一步算办好，日子排进计划', () => {
    const d = startIntern({ ...kid, current: 3 }, '2027-01-19', T), p = { ...kid, current: 3, ...d.patch };
    expect(d).toMatchObject({ to: 4, good: { station: 4, key: 'offer' } });
    expect(p.current).toBe(4);
    expect(names(p)[0]).toBe('拿到 offer 了');
    expect(at(p).key).toBe('adv');
    expect(p.events?.intern?.a.start).toBe('2027-01-19');
    const q = run(p, 'adv');
    expect(at(q).note).toContain('1 月 19 日上班，最晚 1 月 5 日交');
    expect(planRows(q, T).filter((r) => r.id === 'intern' && r.done === undefined && r.ask).map((r) => r.key)).toEqual(['cpt', 'i20', 'day1']);
  });
  it('在计划里办的，小路线上也算；开工前不能点“结束了”；结束了去办 OPT', () => {
    let p: Profile = { ...kid, current: 3, ...startIntern({ ...kid, current: 3 }, '2027-01-19', T).patch };
    p = { ...p, ...markStep(p, 'intern', 'cpt', T, T) };
    expect(at(p).key).toBe('i20');
    p = run(p, 'i20', '2027-01-10', '2027-01-10');
    expect(at(p, '2027-01-10')).toMatchObject({ key: 'work', off: true });
    expect(at(p, '2027-01-20').off).toBe(false);
    const d = doSmall(p, 'work', '2027-05-01', '2027-05-01');
    expect(d.to).toBe(5);
    expect(stateOf({ ...p, ...d.patch }, 4)).toBe('done');
  });
  it('第二次实习：从头再来，不会一进去就全办完了', () => {
    const old = { ...kid, current: 3, small: { '4.offer': '2026-05-01', '4.adv': '2026-05-01', '4.cpt': '2026-05-02', '4.i20': '2026-05-12', '4.work': '2026-08-10' }, checked: { '4-0': true } };
    expect(at({ ...old, ...startIntern(old, 'tbd', T).patch }).key).toBe('adv');
  });
});

describe('第 6、7、8 站 上班以后', () => {
  const s6: Profile = { ...kid, current: 6, docs: { eadStart: '2027-06-15', eadEnd: '2028-06-14' } }, D = '2027-07-01';
  it('开始上班：工作记下来，失业天数停；10 天内来问报告了没有', () => {
    let p = run(s6, 'offer', D, D);
    p = run(p, 'start', '2027-07-01', D);
    expect(p.jobs).toEqual([{ start: '2027-07-01' }]);
    expect(at(p, D)).toMatchObject({ key: 'report' });
    expect(at(p, D).note).toContain('最晚 7 月 11 日');
    const due = dueRows(planRows(p, '2027-07-02'), '2027-07-02');
    expect(due.map((r) => [r.key, r.tagName])).toEqual([['report', '上班']]);
    expect(sameStep(due[0], at(p, '2027-07-02'))).toBe(true);
    // 在上面答的，第二天小路线也还记得
    const q = { ...p, ...markStep(p, 'change', 'report', '2027-07-02', '2027-07-02') };
    expect(at(q, '2027-07-05').key).toBe('ext');
    const r = run(p, 'report', '2027-07-02', '2027-07-02');
    expect(at(r, '2027-07-05').key).toBe('ext');
    expect(at(r, '2027-07-05')).toMatchObject({ wait: true, when: '3 月 16 日起' });
    expect(smallAsk(r, '2028-02-14')).toBeNull();
    expect(smallAsk(r, '2028-02-15')?.key).toBe('ext');
  });
  it('退回去：记的那份工作也收回', () => {
    const p = run(run(s6, 'offer', D, D), 'start', '2027-07-01', D), back = { ...p, ...backSmall(p, 'start', D) };
    expect(back.jobs).toEqual([]);
    expect(back.events?.change).toBeUndefined();
    expect(at(back, D).key).toBe('start');
  });
  it('没工作了：从找工作重新开始；失业天数那边填过工作的，不用再点一遍', () => {
    const p = { ...s6, jobs: [{ start: '2027-07-01', end: '2027-09-01' }], events: { lost: { a: {}, on: '2027-09-01' } } };
    expect(at(p, '2027-09-05').key).toBe('offer');
    expect(at({ ...s6, jobs: [{ start: '2027-07-01' }] }, '2027-08-01').key).toBe('report');
  });
  it('不是 STEM 的：第四步是问公司，答应了直接到第 8 站，那边第一步算办好', () => {
    const p = { ...s6, stem: false }, r = smallRoute(p, D);
    expect(r.steps[3].key).toBe('h1b');
    const q: Profile = { ...p, small: { '6.offer': '', '6.start': '', '6.report': '' } }, d = doSmall(q, 'h1b', D, D);
    expect(d.to).toBe(8);
    expect(at({ ...q, ...d.patch }, D).key).toBe('reg');
  });
  it('延期：六步，办完到第 8 站', () => {
    let p: Profile = { ...s6, current: 7 };
    const day = '2028-03-20';
    for (const k of ['i983', 'asked', 'i20', 'filed', 'approved']) p = run(p, k, day, day);
    expect(p.app).toMatchObject({ kind: 'stem', steps: { asked: day, i20: day, filed: day, approved: day } });
    const d = doSmall(p, 'card', day, day, { eadEnd: '2030-06-14' });
    expect(d.to).toBe(8);
    expect({ ...p, ...d.patch }.docs?.eadEnd).toBe('2030-06-14');
    // 跳过去的，之后来问哪天交的
    const j = { ...s6, current: 7, ...jumpSmall({ ...s6, current: 7 }, 'approved', day) };
    expect(dueRows(planRows(j, '2028-03-21'), '2028-03-21')[0]).toMatchObject({ id: 'stem', key: 'filed' });
  });
  it('H-1B：3 月来问登记，4 月来问结果；没抽中等明年，公司答应过的还算数', () => {
    let p: Profile = { ...s6, current: 8, small: { '8.ask': '2027-11-01' } };
    expect(at(p, '2028-01-10').key).toBe('reg');
    expect(smallAsk(p, '2028-03-19')).toBeNull();
    expect(smallAsk(p, '2028-03-20')?.key).toBe('reg');
    p = run(p, 'reg', '2028-03-20', '2028-03-20');
    expect(at(p, '2028-03-21')).toMatchObject({ key: 'sel', no: '没抽中' });
    expect(smallAsk(p, '2028-04-01')?.key).toBe('sel');
    const m = { ...p, ...missSmall(p, '2028-04-01') };
    expect(at(m, '2028-04-02').key).toBe('reg');
    expect(at(m, '2028-04-02').note).toBe('上一次没抽中。EAD 6 月 14 日到期，赶不上下一次登记。早点想别的路，比如接着读书。');
    expect(at({ ...m, docs: { eadEnd: '2030-06-14' } }, '2028-04-02')).toMatchObject({ when: '2029 年 3 月', note: '上一次没抽中。EAD 到期之前，还赶得上下一次登记。' });
    p = run(p, 'sel', '2028-04-01', '2028-04-01');
    const d = doSmall(p, 'appr', '2028-08-01', '2028-08-01');
    expect([d.end, d.to]).toEqual([true, undefined]);
    expect(smallRoute({ ...p, ...d.patch }, '2028-08-01')).toMatchObject({ at: 4, next: { name: '工作签证到手', last: true } });
  });
});

describe('第 9 站 接着读书', () => {
  const s: Profile = { ...kid, path: { level: 'ug', after: 'study', next: 'ms' }, current: 3 };
  it('最后一个学期点“录取了”，换到第 9 站', () => {
    const p = run(s, 'f2026');
    expect(at(p)).toMatchObject({ yes: '录取了', wait: true });
    const d = doSmall(p, 'go', '2027-03-01', '2027-03-01');
    expect(d).toMatchObject({ to: 9, good: { station: 9, key: 'admitted' } });
    const q = { ...p, ...d.patch };
    expect(at(q, '2027-03-01')).toMatchObject({ key: 'where', more: 'where' });
    // 还没定去哪所，不能直接跳到后面
    expect(canJump(smallRoute(q, '2027-03-01'), 2)).toBe(false);
  });
  it('留在本校和换学校，走的不一样；换主意能退回来', () => {
    const p: Profile = { ...s, current: 9, small: { '9.admit': '2027-03-01' } }, on = '2027-03-10';
    const stay = run(p, 'where', on, on, { where: 'stay' }), move = run(p, 'where', on, on, { where: 'move' });
    expect(names(stay, on)).toEqual(['录取了', '留在 UIUC', '办新项目的 I-20', '新学期开学']);
    expect(names(move, on)).toEqual(['录取了', '换到新学校', '把记录转到新学校', '等新学校的 I-20', '去新学校报到']);
    expect(at(move, on).note).toContain('最晚 7 月 14 日');
    expect(at({ ...move, ...backSmall(move, 'where', on) }, on).key).toBe('where');
    const done = run(run(stay, 'new', on, on), 'begin', '2027-08-24', '2027-08-24');
    expect(smallRoute(done, '2027-08-24')).toMatchObject({ at: 4, next: { last: true } });
  });
  it('读研申请那边录取了的，第一步不用再点', () => {
    expect(at({ ...s, current: 9, grad: [{ id: 1, pid: 'uiuc-mcs-f27', school: 'UIUC', program: 'MCS', status: 'admit', res: '2027-03-01' }] }, '2027-03-05').key).toBe('where');
  });
});

describe('存、分享', () => {
  it('存进账号再取回来还在；格式不对的只丢这一项', () => {
    const p = run({ ...kid, current: 1 }, 'i20');
    expect(fromCloud(JSON.parse(JSON.stringify(toCloud(p))))!.small).toEqual({ '1.i20': T });
    expect(fromCloud({ ...toCloud(p), small: [1], nag: { x: 3 } })).toMatchObject({ current: 1, small: undefined, nag: undefined });
  });
  it('给爸妈的只有走完几小步，不说是哪一步', () => {
    expect(smallCount(run(kid, 'asked'), T)).toEqual([1, 6]);
  });
  it('跳过的站不受影响：没走过 CPT 的，路线上还是没有', () => {
    expect(visibleStations({ ...kid, path: { level: 'ug', after: 'study' } }).map((x) => x.id)).toEqual([1, 2, 3, 4, 9]);
  });
});
