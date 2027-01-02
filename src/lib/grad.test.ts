// 读研的申请：项目库里的每一条站得住，选了以后日子、要准备的、来问的时候都对，录取了能接上换 I-20
import { describe, expect, it } from 'vitest';
import sql from '../../supabase/migrations/0006_calendar.sql?raw';
import { FIELDS, PROGRAMS, SURE_ID, UIUC_SURE, programById } from '../content/programs';
import { addDays, toUTC } from './dates';
import { EVENTS, activeEvents, askFrom, askLater, didOf, dueRows, eventList, lineOf, markStep, nextRow, planRows, relationOf, removeEvent, routeOf, unmarkStep, type Answers } from './events';
import { addBlank, addProgram, applySteps, dropItems, firstOn, hasSure, headOf, insightOf, isBlank, lettersOf, mineOf, needsOf, patchItem, seenDates, setStatus, tagsOf, whereOf } from './grad';
import { buildICS } from './ics';
import { calendarOf, calendarState, leftInCalendar } from './plan';
import { buildIndex, search } from './search';
import { buildSnapshot, toWire } from './snapshot';
import { DEMO, type Profile } from './store';
import { upgrade } from './upgrade';

const T = '2026-12-31';
const kid: Profile = { ...DEMO, demo: false, programEnd: '2027-05-15', current: 3, i20Issued: undefined, doneWhen: {}, checked: {}, stamps: [], path: { level: 'ug', after: 'study', next: 'ms' } };
/** 按顺序选几个；编号从 1 开始 */
const pick = (p: Profile, ids: string[], today = T): Profile => ids.reduce((q, id, i) => ({ ...q, ...addProgram(q, id + '-f27', i + 1, today) }), p);
const mark = (p: Profile, key: string, on: string, extra: Answers = {}): Profile => ({ ...p, ...markStep(p, 'apply', key, on, on, extra) });
const rows = (p: Profile, today = T) => planRows(p, today).filter((r) => r.id === 'apply');
const need = (p: Profile, key: string, today = T) => needsOf(p, today).find((x) => x.key === key);

describe('项目库里的每一条', () => {
  it('编号不重复，日子对，来源是学校官网，核对过的日期都在', () => {
    expect(new Set(PROGRAMS.map((x) => x.id)).size).toBe(PROGRAMS.length);
    for (const x of PROGRAMS) {
      expect(x.id, x.id).toMatch(/^[a-z]+(-[a-z]+)+-f27$/);
      expect(x.due).toMatch(/^2027-\d{2}-\d{2}$/);
      if (x.early) expect(toUTC(x.early.date), x.id).toBeLessThan(toUTC(x.due));
      if (x.result) {
        const { text, from, to, roll } = x.result;
        expect(text.length, x.id).toBeGreaterThan(3);
        expect(!!(from || to || roll), x.id).toBe(true);
        if (to) expect(toUTC(to), x.id).toBeGreaterThan(toUTC(x.due));
        if (from && to) expect(toUTC(to), x.id).toBeGreaterThan(toUTC(from));
      }
      expect(x.sources.length, x.id).toBeGreaterThan(0);
      for (const s of x.sources) expect(s.url, x.id).toMatch(/^https:\/\/[a-z.]+\.edu\//);
      expect(x.on, x.id).toMatch(/^2026-12-\d{2}$/);
      for (const f of x.fields) expect(FIELDS.map(([k]) => k), x.id).toContain(f);
    }
  });
  it('没核到的不装作核到了', () => {
    expect(tagsOf(programById('duke-ece-f27')!)).toBe('推荐信和 GRE 看官网');
    expect(tagsOf(programById('usc-cs-f27')!)).toBe('推荐信看官网 · 不用 GRE');
    expect(tagsOf(programById('neu-cs-f27')!)).toBe('推荐信可交可不交 · GRE 可交可不交');
    expect(tagsOf(programById('uiuc-mcs-f27')!)).toBe('不用推荐信 · 不用 GRE');
    expect(tagsOf(programById('uci-mcs-f27')!)).toBe('3 封推荐信 · GRE 可交可不交');
  });
});

describe('选了学校', () => {
  it('日子排好：优先日、截止日，最早用推荐信的那天往前推四周', () => {
    const p = pick(kid, ['uiuc-mcs', 'uci-mcs']);
    expect(rows(p).map((r) => [r.date, r.title])).toEqual([
      [T, '找 3 位推荐人'], ['2027-01-15', 'UC Irvine 申请截止'], ['2027-03-15', 'UIUC 最好这天前交'], ['2027-05-01', 'UIUC 申请截止']
    ]);
    expect(rows(p)[1].note).toBe('交之前再看一眼官网');
    expect(rows(p)[3].note).toBe('美国中部时间晚上 11:59。交之前再看一眼官网');
    expect(headOf(p, T)).toEqual({ warn: true, head: '今天，去问 3 位推荐人', sub: '最早 1 月 15 日就要用。找同一批老师就行。', count: 2, act: { key: 'l3', label: '3 位推荐人，找好了' } });
    expect(insightOf(p, T)).toBe('3 封推荐信，今天就去问');
  });
  it('几个项目合起来说要准备什么', () => {
    const p = pick(kid, ['uiuc-mcs', 'uci-mcs', 'duke-ece']);
    expect(need(p, 'letters')).toMatchObject({ name: '3 封推荐信', state: 'bad', text: 'UC Irvine 要。Duke 要几封，看官网。' });
    expect(need(p, 'gre')).toMatchObject({ state: 'unk', text: 'UC Irvine、UIUC 不强制。Duke 要不要，看官网。' });
    expect(need(p, 'extra')!.text).toBe('UC Irvine：两篇文书（申请陈述、个人经历）。UIUC：相关的课程和工作经历（代替推荐信）。');
    const two = pick(kid, ['uci-mcs', 'uci-mds']);
    expect(need(two, 'letters')!.text).toBe('2 个都要，找同一批老师就行。');
    expect(need(two, 'gre')).toMatchObject({ name: '不用考 GRE', state: 'ok' });
    expect(need(two, 'english')!.text).toBe('UC Irvine MDS 写明，英语授课读完学位的可以不交。UC Irvine MCS 能不能免，看官网。');
    const one = pick(kid, ['uiuc-mcs']);
    expect(needsOf(one, T).map((x) => [x.name, x.state])).toEqual([['不用推荐信', 'ok'], ['不用考 GRE', 'ok'], ['托福或雅思', 'unk'], ['另外要准备', 'bad']]);
    expect(insightOf(one, T)).toBe('不用推荐信，也不用考 GRE');
    expect(headOf(one, T)).toEqual({ head: '这两周没事', sub: '下一件是交 UIUC，最好 3 月 15 日前，还有 74 天。不急，慢慢准备。', count: 0, free: true });
    // 一个半月以内就要交的，不能说没事
    expect(headOf(one, '2027-02-10')).toEqual({ head: '这两周没有要交的', sub: '最近的是 UIUC，最好 3 月 15 日前交，还有 33 天。材料可以先准备起来。', count: 0 });
    expect(need(pick(kid, ['bu-econ', 'uiuc-mcs']), 'gre')).toMatchObject({ name: '要考 GRE', state: 'bad', text: 'Boston University 要。' });
  });
  it('选得多的时候说几个，不把学校名全列出来', () => {
    const p = pick(kid, ['uci-mcs', 'uci-mds', 'nu-mlds', 'bu-ai', 'uiuc-mcs']);
    expect(needsOf(p, T).map((x) => x.text)).toEqual([
      '4 个要，找同一批老师就行。', '4 个不强制。Northwestern 要不要，看官网。', 'UC Irvine MDS 写明，英语授课读完学位的可以不交。另外 4 个能不能免，看官网。', '有 4 个还要单独准备几样，点开下面的项目看。'
    ]);
    expect(rows(p)[0].note).toBe('4 个项目要，最早 1 月 15 日用');
  });
  it('同一所学校选了两个，名字里带上项目', () => {
    expect(mineOf(pick(kid, ['uci-mcs', 'uci-mds', 'usc-cs']), T).map((m) => m.short)).toEqual(['UC Irvine MCS', 'UC Irvine MDS', 'USC']);
  });
  it('再点一次同一个不会加两遍；全拿掉以后，计划里也没有这件事', () => {
    const p = pick(pick(kid, ['uci-mcs']), ['uci-mcs']);
    expect(p.grad).toHaveLength(1);
    const q = { ...p, ...dropItems(p, () => true) };
    expect(q.grad).toEqual([]);
    expect(q.events).toEqual({});
    expect(planRows(q, T)).toEqual([]);
  });
  it('优先日过了，只剩最后的截止日', () => {
    const p = pick(kid, ['bu-cs']);
    expect(rows(p).map((r) => r.key)).toContain('e1');
    expect(rows(p, '2027-01-16').map((r) => r.key)).not.toContain('e1');
    expect(lettersOf(p, T)!.first).toBe('2027-01-15');
    expect(lettersOf(p, '2027-01-16')!.first).toBe('2027-03-15');
  });
  it('UIUC 的本科生才看得到“保证录取”', () => {
    expect(PROGRAMS.some((x) => x.id === SURE_ID)).toBe(true);
    expect(UIUC_SURE.items).toHaveLength(2);
    expect(hasSure(pick(kid, ['uiuc-mcs']))).toBe(true);
    expect(hasSure(pick({ ...kid, school: 'other' }, ['uiuc-mcs']))).toBe(false);
    expect(hasSure(pick({ ...kid, path: { level: 'ms', after: 'study' } }, ['uiuc-mcs']))).toBe(false);
    expect(hasSure(pick(kid, ['uci-mcs']))).toBe(false);
  });
});

describe('到日子来问', () => {
  const p = pick(kid, ['uci-mcs']);
  it('推荐人第二天就问，说“还没”隔两天再问，不会天天问', () => {
    expect(dueRows(rows(p), T)).toEqual([]);
    const r = dueRows(rows(p, '2027-01-01'), '2027-01-01')[0];
    expect(r.ask).toBe('3 位推荐人找好了吗？');
    expect(askLater(p, r, '2027-01-01').on).toBe('2027-01-03');
    const q = mark(p, 'l3', '2027-01-02');
    expect(q.events!.apply!.done).toEqual({ l3: '2027-01-02' });
    expect(need(q, 'letters')).toMatchObject({ name: '3 位推荐人找好了', state: 'ok' });
    expect(headOf(q, '2027-01-02')).toMatchObject({ head: '这两周要交 1 个', sub: 'UC Irvine，1 月 15 日截止，还有 13 天。', count: 1, act: { key: 'p1', label: 'UC Irvine 交了' } });
    expect(unmarkStep(q, 'apply', 'l3').events!.apply!.done).toEqual({});
  });
  it('后来选的要更多封，就再问一次；要得少的不用', () => {
    const two = mark(pick(kid, ['bu-cs']), 'l2', '2027-01-02');
    const more = { ...two, ...addProgram(two, 'uci-mcs-f27', 9, '2027-01-03') };
    expect(rows(more, '2027-01-03').find((r) => r.key === 'l3')!.done).toBeUndefined();
    const less = mark(p, 'l3', '2027-01-02'), q = { ...less, ...addProgram(less, 'bu-cs-f27', 9, '2027-01-03') };
    expect(rows(q, '2027-01-03').find((r) => r.key === 'l3')!.done).toBe('2027-01-02');
  });
  it('截止前三天开始问；优先日前也问，中间不打扰', () => {
    const at = (q: Profile, key: string, today: string) => askFrom(rows(q, today).find((r) => r.key === key)!);
    expect(at(p, 'p1', T)).toBe('2027-01-12');
    const bu = pick(kid, ['bu-cs']);
    expect(at(bu, 'p1', T)).toBe('2027-01-12');
    expect(at(bu, 'p1', '2027-01-20')).toBe('2027-03-12');
    const r = rows(p, '2027-01-13').find((x) => x.key === 'p1')!;
    expect(r.ask).toBe('UC Irvine 的申请交了吗？');
    expect(askLater(p, r, '2027-01-13').on).toBe('2027-01-14');
  });
  it('交了：当天还看得见打的勾，第二天只剩等结果；点错了能改回来', () => {
    const q = mark(p, 'p1', '2027-01-13');
    expect(q.grad![0]).toMatchObject({ status: 'sent', sent: '2027-01-13' });
    expect(rows(q, '2027-01-13').find((r) => r.key === 'p1')!.done).toBe('2027-01-13');
    expect(rows(q, '2027-01-14').map((r) => r.key)).toEqual(['r1']);
    expect(headOf(q, '2027-01-14')).toEqual({ head: '这两周没事', sub: '没看到学校写 UC Irvine 哪天出，61 天后来问你。先安心做别的。', count: 0, free: true });
    expect(unmarkStep(q, 'apply', 'p1').grad![0]).toMatchObject({ status: 'todo', sent: undefined });
    expect(didOf(rows(p, '2027-01-13').find((r) => r.key === 'p1')!)).toBe('UC Irvine 的申请交了');
  });
  it('过了截止日还没记：问一句截止前交了没有', () => {
    const r = rows(p, '2027-01-17').find((x) => x.key === 'p1')!;
    expect(r).toMatchObject({ ask: 'UC Irvine 的申请，截止前交了吗？', no: '没交', kind: 'late' });
    expect(dueRows(rows(p, '2027-01-17'), '2027-01-17').map((x) => x.key)).toContain('p1');
    expect(headOf(p, '2027-01-17')).toMatchObject({ warn: true, head: 'UC Irvine 截止了，交了吗？', count: 1 });
    const miss = { ...p, ...setStatus(p, 1, 'miss', '2027-01-17') };
    expect(rows(miss, '2027-01-17')).toEqual([]);
    expect(activeEvents(miss, '2027-01-17')).toEqual([]);
  });
  it('学校只写了最晚哪天的，放在那天，截止后一个月起来问；没写的，截止后两个月来问', () => {
    const q = mark(p, 'p1', '2027-01-10');
    expect(rows(q, '2027-01-11')[0]).toMatchObject({ key: 'r1', date: '2027-03-16' });
    expect(askFrom(rows(q, '2027-01-11')[0])).toBe('2027-03-16');
    const u = mark(pick(kid, ['uiuc-mcs']), 'p1', '2027-02-01');
    expect(rows(u, '2027-02-02')[0]).toMatchObject({ date: '2027-06-30', note: '学校写的：最晚 6 月 30 日出结果' });
    expect(askFrom(rows(u, '2027-02-02')[0])).toBe('2027-05-31');
    expect(rows(q, '2027-01-11')[0].note).toBe('没看到学校写哪天，先按截止后两个月来问你');
  });
  it('学校写了大概什么时候出的，那时候才来问；刚交上去的不马上问', () => {
    const at = (id: string, sent: string) => { const r = rows(mark(pick(kid, [id]), 'p1', sent), addDays(sent, 1))[0]; return [askFrom(r), r.again]; };
    expect(at('umich-msi', '2027-01-10')).toEqual(['2027-02-15', 14]);
    expect(at('umich-msi', '2027-02-10')).toEqual(['2027-02-24', 14]);
    expect(at('nu-mlds', '2027-01-10')).toEqual(['2027-03-01', 14]);
    expect(at('uchicago-ads', '2027-01-20')).toEqual(['2027-02-26', 14]);
    // 要等小半年的，隔四周问一次
    expect(at('usc-cs', '2027-01-14')).toEqual(['2027-01-28', 28]);
    // 滚动录取：交了以后一个月
    expect(at('bu-cs', '2027-01-10')).toEqual(['2027-02-09', 14]);
    expect(at('neu-cs', '2027-03-01')).toEqual(['2027-03-31', 14]);
    expect(at('bu-stat', '2027-01-10')).toEqual(['2027-03-16', 14]);
  });
  it('都交了以后：没事就说没事，说出最早哪所、什么时候；近了说快有消息，到了日子才说可以留意邮箱', () => {
    const q = mark(mark(pick(kid, ['uci-mcs', 'umich-msi', 'nu-mlds']), 'p1', '2027-01-10'), 'p2', '2027-01-10'), all = mark(q, 'p3', '2027-01-10');
    expect(headOf(all, '2027-01-11')).toEqual({ head: '这两周没事', sub: 'UMich 2 月中下旬起陆续出结果，35 天后来问你。先安心做别的。', count: 0, free: true });
    expect(headOf(all, '2027-01-30').head).toBe('这两周没事');
    expect(headOf(all, '2027-01-31')).toEqual({ head: '快有消息了', sub: 'UMich 2 月中下旬起陆续出结果，15 天后来问你。现在不用刷邮箱。', count: 0, free: true });
    expect(headOf(all, '2027-02-15')).toEqual({ head: '可以留意邮箱了', sub: 'UMich 到了学校写的出结果的日子。', count: 1, act: { key: 'r2', label: 'UMich 有消息了', soft: true } });
    expect(headOf(all, '2027-03-01')).toMatchObject({ sub: 'UMich、Northwestern 到了学校写的出结果的日子。', count: 2 });
    // 过了学校写的最后一天还没消息
    expect(headOf(all, '2027-06-02').sub).toBe('过了 Northwestern 写的日子，还没消息的话，可以写信问一句。');
    const no = { ...all, ...setStatus(all, 2, 'reject', '2027-02-20') };
    expect(headOf(no, '2027-02-21')).toMatchObject({ head: '快有消息了', sub: 'Northwestern 3 月到 5 月出结果，8 天后来问你。现在不用刷邮箱。' });
  });
  it('要交的和等结果的撞在一起：先说要交的，另外带一句；件数是合起来的', () => {
    const q = mark(pick(kid, ['uiuc-mcs', 'umich-msi']), 'p2', '2027-01-10');
    expect(headOf(q, '2027-03-05')).toMatchObject({ head: '这两周要交 1 个', count: 2, act: { key: 'p1' }, sub: 'UIUC，最好 3 月 15 日前交，还有 10 天。最晚 5 月 1 日。另外，UMich 可以留意邮箱了。' });
    const three = mark(pick(kid, ['uci-mcs', 'umich-msi', 'usc-cs']), 'l3', T);
    expect(headOf(three, T)).toMatchObject({ head: '这两周要交 3 个', count: 3, sub: 'UC Irvine、UMich、USC。最早 1 月 15 日，还有 15 天。' });
    expect(headOf(three, '2027-01-15').sub).toBe('UC Irvine、UMich、USC。最早 1 月 15 日，就是今天。');
  });
  it('以前手动记的，没写哪天交的：按哪天记下的算，等得到那一天', () => {
    const id = Date.UTC(2026, 11, 29, 15), old: Profile = { ...kid, grad: [{ id, school: 'CMU', program: '', status: 'sent' }], events: { apply: { a: {}, on: '2026-12-29' } } };
    expect(askFrom(rows(old, '2027-01-20')[0])).toBe('2027-02-27');
    expect(dueRows(rows(old, '2027-02-27'), '2027-02-27').map((r) => r.ask)).toEqual(['CMU 有结果了吗？']);
  });
  it('候补、面试：还在等，过两周再问；没录：这个就结束了', () => {
    const q = mark(p, 'p1', '2027-01-10'), w = mark(q, 'r1', '2027-03-20', { res: 'wait' });
    expect(w.grad![0].status).toBe('wait');
    expect(dueRows(rows(w, '2027-04-02'), '2027-04-02')).toEqual([]);
    expect(dueRows(rows(w, '2027-04-03'), '2027-04-03').map((r) => r.key)).toEqual(['r1']);
    const no = mark(q, 'r1', '2027-03-20', { res: 'reject' });
    expect(no.grad![0]).toMatchObject({ status: 'reject', res: '2027-03-20' });
    expect(activeEvents(no, '2027-03-20')[0].over).toBe('2027-03-20');
    expect(activeEvents(no, '2027-03-21')).toEqual([]);
    expect(unmarkStep(no, 'apply', 'r1').grad![0]).toMatchObject({ status: 'sent', sent: '2027-01-10', res: undefined });
  });
});

describe('录取了', () => {
  const sent = mark(pick(kid, ['uiuc-mcs', 'uci-mcs']), 'p2', '2027-01-10'), won = mark(sent, 'r2', '2027-03-20', { res: 'admit' });
  it('问去不去；说去，换 I-20 的几步接着排好', () => {
    const r = rows(won, '2027-03-20').find((x) => x.key === 'g2')!;
    expect(r).toMatchObject({ ask: '决定去 UC Irvine 了吗？', yes: '就去这个', no: '再等等', kind: 'go' });
    expect(headOf(won, '2027-03-20').head).toBe('UC Irvine 录取你了');
    // 说了“再等等”，最上面就回到这两周有没有事，不会一直停在这一句
    const hold = { ...won, ...askLater(won, r, '2027-03-20').patch };
    expect(headOf(hold, '2027-03-21')).toMatchObject({ head: '这两周没有要交的', count: 0 });
    expect(headOf(hold, '2027-03-21').sub).toMatch(/^录取了 1 个。最近的是 UIUC，5 月 1 日截止/);
    expect(headOf(hold, '2027-03-27').head).toBe('UC Irvine 录取你了');
    expect(askLater(won, r, '2027-03-20').on).toBe('2027-03-27');
    const go = mark(won, 'g2', '2027-03-20');
    expect(go.events!.study!.a).toEqual({ where: 'move' });
    expect(planRows(go, '2027-03-20').some((x) => x.id === 'study' && x.key === 'out')).toBe(true);
    // 决定了以后不再问；别的还没交的照样在
    expect(rows(go, '2027-03-21').map((x) => x.key)).toEqual(['p1']);
  });
  it('留在本校还是换学校：看得出来的直接接上，看不出来的去问', () => {
    const w = (school: string, x: { pid?: string; school: string }) => whereOf({ school }, { id: 1, program: '', status: 'admit', ...x });
    expect(w('uiuc', { pid: 'uiuc-mcs-f27', school: 'UIUC' })).toBe('stay');
    expect(w('uiuc', { pid: 'usc-cs-f27', school: 'USC' })).toBe('move');
    expect(w('uiuc', { school: 'University of Illinois Urbana-Champaign' })).toBe('stay');
    expect(w('uiuc', { school: 'Illinois Institute of Technology' })).toBe('move');
    expect(w('uiuc', { school: ' ' })).toBeUndefined();
    // 没收录的学校：可能就是库里的某一所，不猜
    expect(w('other', { pid: 'usc-cs-f27', school: 'USC' })).toBeUndefined();
    expect(markStep({ ...won, school: 'other' }, 'apply', 'g2', '2027-03-20', '2027-03-20')).toEqual({});
  });
});

describe('自己加的、以前记过的', () => {
  it('库里没有的学校，填了截止日一样会来问；不知道的要求不替它编', () => {
    let p: Profile = { ...kid, ...addBlank(kid, 5, T) };
    expect(isBlank(p.grad![0])).toBe(true);
    expect(rows(p)).toEqual([]);
    expect(headOf(p, T).head).toBe('补上截止日');
    p = { ...p, ...patchItem(p, 5, { school: 'Purdue', program: 'MS CS', due: '2027-02-10' }) };
    expect(rows(p).map((r) => [r.date, r.title])).toEqual([['2027-02-10', 'Purdue 申请截止']]);
    expect(needsOf(p, T)).toEqual([]);
    expect(insightOf(p, T)).toBe('看看要准备什么');
  });
  it('旧版本里手动记过的，接进计划；两台手机各自升级，得到的是同一份', () => {
    const id = Date.UTC(2026, 11, 29, 15), old: Profile = { ...kid, events: undefined, grad: [{ id, school: 'NYU', program: 'MS CS', due: '2027-02-15', status: 'todo' }, { id: id + 5, school: 'CMU', program: '', status: 'sent' }] };
    const p = upgrade(old);
    expect(p.events!.apply).toEqual({ a: {}, on: '2026-12-29' });
    expect(rows(p).map((r) => r.title)).toEqual(['NYU 申请截止', '看 CMU 有没有结果']);
    expect(upgrade(p)).toBe(p);
    expect(upgrade({ ...old, events: {} }).events!.apply!.on).toBe('2026-12-29');
    expect(upgrade({ ...kid, events: {} }).events).toEqual({});
    expect(firstOn([{ id: 3, school: '', program: '', status: 'todo' }])).toBe('2026-12-31');
  });
  it('项目库里的日子改了：计划跟着变，说出原来是哪天，看过就不再提', () => {
    const p = pick(kid, ['uci-mcs']), stale = { ...p, grad: [{ ...p.grad![0], due: '2026-12-15' }] };
    expect(mineOf(p, T)[0].was).toBeUndefined();
    expect(mineOf(stale, T)[0]).toMatchObject({ was: '2026-12-15', due: '2027-01-15' });
    expect(rows(stale).find((r) => r.key === 'p1')!.date).toBe('2027-01-15');
    expect(mineOf({ ...stale, ...seenDates(stale) }, T)[0].was).toBeUndefined();
  });
  it('以后项目从库里去掉了：用选的时候记下的名字和日子，不会变成空的', () => {
    const p: Profile = { ...kid, grad: [{ id: 1, pid: 'gone-x-f26', school: 'USC', program: '计算机 MS', due: '2027-01-15', status: 'todo' }], events: { apply: { a: {}, on: T } } };
    expect(rows(p)[0].title).toBe('USC 申请截止');
  });
});

describe('和别的地方接得上', () => {
  it('和 OPT 一起排：说清楚不冲突；列表里不多出一行问答', () => {
    const p = { ...pick(kid, ['uci-mcs']) }, q = { ...p, events: { ...p.events, grad: { a: { want: 'none' }, on: T } } };
    expect(relationOf(q, T)!.key).toBe('grad-apply');
    expect(eventList(kid, 'study', T)).not.toContain('apply');
    expect(routeOf('apply')).toEqual({ name: 'grad' });
    expect(routeOf('trip')).toEqual({ name: 'event', id: 'trip' });
    expect(lineOf(nextRow(rows(p), T)!, T)).toBe('现在就能做：找 3 位推荐人');
  });
  it('不会发给爸妈', () => {
    const p = pick({ ...kid, share: { all: true, items: {} } }, ['uci-mcs']);
    expect(JSON.stringify(toWire(buildSnapshot(p, T)))).not.toMatch(/Irvine|uci/);
  });
  it('搜得到学校和项目；已经截止的不出现', () => {
    const hits = search('irvine', buildIndex('uiuc'));
    expect(hits.some((h) => h.kind === '学校项目')).toBe(PROGRAMS.some((x) => x.school === 'UC Irvine' && x.due >= new Date().toISOString().slice(0, 10)));
    expect(search('推荐信', buildIndex('uiuc')).map((h) => h.id)).toContain('ev-apply');
  });
  it('全选了，日历文件服务器也收：格式对，不超过上限；自己写的名字里有网址也不要紧', () => {
    const rule = new RegExp(sql.match(/where line !~ '(\^.*\$)'/)![1]), max = Number(sql.match(/not between 100 and (\d+)/)![1]);
    let p = pick(kid, PROGRAMS.map((x) => x.id.replace(/-f27$/, '')));
    expect(p.grad).toHaveLength(PROGRAMS.length);
    p = { ...p, ...addBlank(p, 99, T) };
    p = { ...p, ...patchItem(p, 99, { school: 'https://www.purdue.edu/gradschool,admissions;', program: 'x'.repeat(40), due: '2027-02-10' }) };
    const cal = calendarOf(calendarState(p, planRows(p, T), T).rows, T), ics = buildICS(cal, T);
    expect(cal.length).toBeGreaterThan(PROGRAMS.length);
    expect(ics.split('\r\n').filter((l) => !rule.test(l))).toEqual([]);
    expect(ics).not.toMatch(/:\/\/|www\./i);
    expect(new TextEncoder().encode(ics).length).toBeLessThan(max);
    // 优先日和截止日都提前 7 天、1 天提醒
    expect(cal.filter((e) => e.uid.startsWith('ev-apply-e')).every((e) => e.remindDaysBefore.length === 3)).toBe(true);
  });
  it('从今天到明年暑假，每一天打开都算得出来，不会是空话', () => {
    let p = pick(kid, ['uiuc-mcs', 'uci-mcs', 'bu-cs', 'neu-cs', 'duke-ece']);
    for (let d = T; toUTC(d) <= toUTC('2027-08-01'); d = addDays(d, 1)) {
      const h = headOf(p, d);
      expect(h.head.trim().length, d).toBeGreaterThan(0);
      expect(h.head + h.sub, d).not.toMatch(/undefined|null|NaN/);
      for (const s of applySteps(p, d, p.events?.apply)) { expect(s.date, s.key).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect([s.title, s.note, s.ask].join(), d).not.toMatch(/undefined|null|NaN/); }
      for (const r of dueRows(rows(p, d), d)) if (r.kind === 'late') p = mark(p, r.key, d);
    }
    expect(EVENTS.apply.outcome({ p, today: '2027-08-01' }, {}).steps.length).toBeGreaterThan(0);
  });
});

describe('不申请了', () => {
  const ids = PROGRAMS.slice(0, 3).map((x) => x.id.replace('-f27', ''));
  it('整件事删掉：学校一个不留，计划和列表里都没有了，别的事不动', () => {
    const p = { ...pick(kid, ids), jobs: [{ start: '2026-06-01' }] }, q = { ...p, ...removeEvent(p, 'apply', T) };
    expect(p.grad).toHaveLength(3);
    expect(q.grad).toEqual([]);
    expect(activeEvents(q, T)).toEqual([]);
    expect(planRows(q, T)).toEqual([]);
    expect(q.jobs).toEqual(p.jobs);
  });
  it('一个一个删，删到最后一个，这件事也没有了', () => {
    let p = pick(kid, ids);
    for (const x of [...p.grad!]) p = { ...p, ...dropItems(p, (y) => y.id === x.id) };
    expect(p.grad).toEqual([]);
    expect(p.events?.apply).toBeUndefined();
  });
  it('放进过手机日历的，说清楚还剩几个要自己删；过了的不算，别的事的不算', () => {
    const p = { ...kid, calendar: 'apply.p1:2027-01-15|apply.r1:2027-03-01|apply.p2:2026-12-01|trip.go:2027-02-01' };
    expect(leftInCalendar(p, (id) => id === 'apply', T)).toBe('手机日历里还有它的 2 个日子，要去日历里自己删。');
    expect(leftInCalendar(p, (id, k) => id === 'apply' && k === 'p2', T)).toBeUndefined();
    expect(leftInCalendar(kid, () => true, T)).toBeUndefined();
  });
});
