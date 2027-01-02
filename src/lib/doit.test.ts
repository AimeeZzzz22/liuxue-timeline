import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FILLS, PAGES, QUICK, SHELF, SMALL_DO, en, usFmt, type DoPage, type FillKey } from '../content/doit';
import { PROGRAMS } from '../content/programs';
import { addDays, daysBetween } from './dates';
import { HAN, article, blanksIn, cptUsed, ctxOf, doOf, keysIn, mailto, optPick, pageKey, parts, perkOf, plainOf, plainText, shelfOf, shift, sourcesOf, tidy, type DoId } from './doit';
import { EMPTY, clearDraft, dropDraft, fillDraft, flipTick, getDraft, readDraft, type Draft } from './draft';
import { EVENTS, addEvent, markStep, planRows, type Answers, type EventId } from './events';
import { buildIndex, search } from './search';
import { smallRoute } from './small';
import { DEMO, type Profile } from './store';

const T = '2027-01-02';
const kid: Profile = { ...DEMO, demo: false, current: 3, programEnd: '2027-05-16', checked: {}, stamps: [], docs: {}, jobs: [], app: undefined, events: undefined, grad: undefined, small: undefined, i20Issued: undefined, doneWhen: {} };
const work: Profile = { ...kid, current: 6, programEnd: '2026-05-16', docs: { eadStart: '2026-06-15', eadEnd: '2027-06-14', passport: '2031-02-01' }, jobs: [{ start: '2026-07-06' }] };
const stem: Profile = { ...work, events: { stem: { a: { major: 'ok', ev: 'ok' }, on: T } }, app: { kind: 'stem', steps: { major: '2027-01-02', i20: '2027-03-25', filed: '2027-04-02' } } };
const after: Profile = { ...work, docs: { eadStart: '2026-06-15', eadEnd: '2029-06-14' }, app: { kind: 'stem', steps: { i20: '2027-03-25', filed: '2027-04-02', approved: '2027-08-01', card: '2027-08-09' } } };
const people: [string, Profile][] = [['在读，本科，UIUC', kid], ['在读，研究生，UIUC', { ...kid, path: { level: 'ms', after: 'work' } as Profile['path'] }], ['在读，别的学校', { ...kid, school: 'other' }], ['不是 STEM', { ...kid, stem: false }], ['上班，UIUC', work], ['上班，别的学校', { ...work, school: 'other' }], ['延期已经交了', stem], ['延期已经开始', after]];
const FULL: Record<FillKey, string> = { me: 'Xiaoyu Lin', major: 'Computer Science', degree: "master's degree", school: 'Example State University', co: 'Example Labs, Inc.', role: 'Software Engineer', hr: 'Jamie', prof: 'Professor Smith', from: '2027-01-19', to: '2027-05-07', hours: '20', does: 'build internal web tools in Python', uses: 'data structures and databases', learn: 'designing large-scale data systems', boss: 'Taylor Reed', addr: '123 Example St Apt 4, Urbana, IL 61801', prog: 'Master of Computer Science', begin: 'Fall 2027', last: '2027-04-30', course: 'CS 225, Data Structures, in Fall 2025', optFrom: '2027-06-01', parents: 'Lin Jianguo and Wang Fang', vfrom: '2027-05-10', vto: '2027-05-25', why: 'attend my graduation ceremony and visit the campus', stay: 'with me at my apartment', credits: '9', reason: 'the workload is heavier than I expected', wrong: 'CPT end date 05/07/2027', right: 'CPT end date 05/14/2027', update: 'my fall grades are posted' };
const at = (p: Profile, id: DoId, key: string, k: FillKey, a?: Answers): string => ctxOf(p, T, id, key, a, EMPTY).at(k);
const filled = (p: Profile, id: DoId, key: string): Draft => ({ f: Object.fromEntries((Object.keys(FILLS) as FillKey[]).map((k) => [at(p, id, key, k), FULL[k]])), t: {} });
const all = Object.keys(PAGES).map((x) => x.split('.') as [DoId, string]);
const textsOf = (p: DoPage): string[] => p.items.flatMap((x) => [x.letter?.subject, x.letter?.text, x.copy, ...(x.rows ?? []).map((r) => r.a)]).filter((x): x is string => !!x);
const everyWord = (p: DoPage): string => JSON.stringify(p);

describe('照着办：每一页，每一种人', () => {
  for (const [who, p] of people) it(who, () => {
    for (const [id, key] of all) for (const d of [EMPTY, filled(p, id, key)]) {
      const c = ctxOf(p, T, id, key, undefined, d), page = doOf(id, key, c), at = `${id}.${key}`;
      if (!page) { expect(at, at).toBe('trip.pack'); continue; }
      const raw = everyWord(page);
      expect(raw, at).not.toMatch(/undefined|NaN|null|\[object/);
      // 名字、开头、每一条都有字；每一条里至少有一样能照着做的
      expect(page.name.length * page.perk.length * page.h.length, at).toBeGreaterThan(0);
      expect(page.name.length, `${at} 名字太长`).toBeLessThanOrEqual(22);
      expect(page.items.length, at).toBeGreaterThan(1);
      expect(new Set(page.items.map((x) => x.key)).size, at).toBe(page.items.length);
      for (const t of textsOf(page)) {
        // 每个空都认得；填完以后没有剩下的大括号
        for (const m of t.matchAll(/\{\{(\w+)/g)) expect(FILLS[m[1] as FillKey], `${at} ${m[1]}`).toBeTruthy();
        const out = plainOf(t, c);
        expect(out, at).not.toMatch(/[{}]|\.\.|,,| \.| ,|  \S/);
        if (d !== EMPTY) expect(out, at).not.toMatch(/\[[A-Za-z]/);
      }
      // 信是给美国人看的：没填的时候也没有一个中文字
      for (const x of page.items) if (x.letter) expect(plainOf(`${x.letter.subject ?? ''}\n${x.letter.text}`, c), at).not.toMatch(HAN);
      for (const x of page.items) for (const l of x.links ?? []) expect(l.url, at).toMatch(/^https:\/\//);
      for (const x of page.items) { const k = x.ticks?.map((t) => t.key); if (k) expect(new Set(k).size, at).toBe(k.length); }
      for (const s of page.from) expect(s.url, at).toMatch(/^https:\/\//);
      // 给人看的中文里没有破折号，也不说 iSTART 给别的学校的人
      expect(raw, at).not.toMatch(/——|—/);
      if (p.school === 'other') { expect(raw.replace(/"from":.*$/, ''), at).not.toMatch(/iSTART|ISSS|UIUC|illinois/i); expect(sourcesOf(page, p).filter((s) => !s.any).map((s) => s.url).join(), at).not.toMatch(/isss/); }
    }
  });

  it('旁边那几个字里说的“几格、几样、几步”，和里面真的有几个对得上', () => {
    const N = '零一二三四五六七八九十', num = (s: string): number => (s.length === 1 ? N.indexOf(s) : s[0] === '十' ? 10 + N.indexOf(s[1]) : NaN);
    for (const [who, p] of people) for (const [id, key] of all) {
      const page = doOf(id, key, ctxOf(p, T, id, key, undefined, EMPTY));
      const m = page?.perk.match(/^([一二三四五六七八九十]+)(格|样|步)/);
      if (!page || !m) continue;
      const have = m[2] === '格' ? page.items.flatMap((x) => x.rows ?? []).length : m[2] === '样' ? page.items.find((x) => x.ticks)!.ticks!.length : page.items.length;
      expect(have, `${who} ${id}.${key}：${page.perk}`).toBe(num(m[1]));
    }
    // 标题里说的几样也一样
    for (const [id, key] of [['intern', 'day1'], ['grad', 'card'], ['intern', 'letter']] as [DoId, string][]) {
      const page = doOf(id, key, ctxOf(kid, T, id, key, undefined, EMPTY))!, m = page.h.match(/([一二三四五六七八九])样/)!;
      expect(page.items.find((x) => x.ticks)!.ticks!.length, `${id}.${key}`).toBe(num(m[1]));
    }
  });
  it('工具页上先露出来的四份，都打得开', () => {
    for (const [g, p] of [['study', kid], ['work', work], ['study', { ...kid, school: 'other' }]] as const) for (const [id, key] of QUICK[g]) expect(doOf(id, key, ctxOf(p, T, id, key, undefined, EMPTY)), `${id}.${key}`).toBeTruthy();
    expect(shelfOf(kid, T, EMPTY).flatMap((x) => x.xs).length).toBeGreaterThan(24);
    for (const g of shelfOf(kid, T, EMPTY)) for (const x of g.xs) expect(x.page.items.some((i) => i.letter || i.rows || i.copy || i.ticks || i.links), `${x.id}.${x.key}`).toBe(true);
  });
  it('每件事里的每一步，都有“照着办”的那一页', () => {
    const cases: [EventId, Answers, Profile][] = [
      ['intern', { start: '2027-02-08' }, kid], ['intern', { start: 'tbd' }, kid], ['grad', { want: 'now' }, kid], ['grad', { want: 'none' }, kid], ['grad', {}, { ...kid, app: { kind: 'opt', steps: { filed: '2026-12-20' } } }],
      ['trip', { when: 'dates', go: '2027-02-10', back: '2027-03-01', pass: 'bad', visa: 'bad', sig: 'bad' }, { ...work, docs: { eadStart: '2026-06-15', eadEnd: '2027-06-14' } }], ['trip', { when: 'dates', go: '2027-02-10', back: '2027-03-01', pass: 'unk', visa: 'unk', sig: 'unk' }, kid],
      ['move', { day: T }, { ...kid, app: { kind: 'opt', steps: { filed: '2026-12-20' } } }], ['move', { day: T }, { ...kid, school: 'other' }],
      ['change', { last: '2027-01-08', start: '2027-01-15' }, work], ['change', { last: '2027-01-08', start: 'none' }, work], ['lost', { last: '2026-12-20' }, work], ['lost', { ever: 'no' }, { ...work, jobs: [] }],
      ['stem', { major: 'ok', ev: 'ok' }, work], ['stem', { major: 'unk' }, work], ['stem', { major: 'ok', ev: 'unk' }, work], ['stem', { major: 'ok', ev: 'ok' }, stem],
      ['study', { where: 'stay' }, kid], ['study', { where: 'move' }, kid], ['study', { where: 'stay' }, work], ['study', { where: 'move' }, work]
    ];
    const no = new Set<string>();
    for (const [id, a, p0] of cases) {
      const p = { ...p0, ...addEvent(p0, id, a, T) }, rows = planRows(p, T).filter((r) => r.ask && r.done === undefined);
      expect(rows.length, id).toBeGreaterThan(0);
      for (const r of rows) if (!perkOf(r.id, r.key, p, undefined, T)) no.add(`${r.id}.${r.key}`);
    }
    // 在读的人回国带什么，那一页上已经有一张能勾的清单
    expect([...no]).toEqual(['trip.pack']);
  });
  it('“现成的”那一页和首页的“怎么办”，指向的都有', () => {
    for (const g of SHELF) for (const [id, key] of g.ids) expect(PAGES[`${id}.${key}`], `${id}.${key}`).toBeTruthy();
    for (const [at, [id, key]] of Object.entries(SMALL_DO)) {
      expect(PAGES[`${id}.${key}`], at).toBeTruthy();
      const [st, k] = at.split('.');
      const p = { ...(Number(st) >= 6 && Number(st) <= 8 ? work : kid), current: Number(st), path: st === '9' ? ({ level: 'ug', after: 'study', next: 'ms' } as Profile['path']) : kid.path, events: st === '9' && k !== 'new' ? { study: { a: { where: 'move' }, on: T } } : undefined };
      expect(smallRoute(p, T).steps.map((x) => x.key), at).toContain(k);
    }
  });
  it('没收录的学校：UIUC 的页面不出现；UIUC 的人看到 ISSS 的', () => {
    const a = doOf('intern', 'cpt', ctxOf({ ...kid, school: 'other' }, T, 'intern', 'cpt', undefined, EMPTY))!, b = doOf('intern', 'cpt', ctxOf(kid, T, 'intern', 'cpt', undefined, EMPTY))!;
    expect(a.items[0].letter).toBeTruthy();
    expect(b.items[0].links?.[0].url).toContain('sunapsis.illinois.edu');
  });
});

describe('信里的空', () => {
  const c0 = ctxOf(kid, T, 'intern', 'adv', undefined, EMPTY);
  it('没填的写成方括号，填了的换进去；前面的 a 和 an 跟着变', () => {
    expect(plainOf('I work as {{role|a}} at {{co}}.', c0)).toBe('I work as a [job title] at [company name].');
    const c = (role: string) => ctxOf(kid, T, 'intern', 'adv', undefined, { f: { 'i.role': role, 'i.co': 'Example Labs, Inc.' }, t: {} });
    expect(plainOf('I work as {{role|a}} at {{co}}.', c('Engineer'))).toBe('I work as an Engineer at Example Labs, Inc.');
    for (const [x, y] of [['Software Engineer', 'a'], ['UX Designer', 'a'], ['UI/UX Designer', 'a'], ['University Liaison', 'a'], ['User Researcher', 'a'], ['Underwriting Analyst', 'an'], ['HR Intern', 'an'], ['SDE Intern', 'an'], ['IT Analyst', 'an'], ['QA Engineer', 'a'], ['Operations Intern', 'an'], ['One-Year Fellow', 'a']]) expect(article(x) + x).toBe(`${y} ${x}`);
  });
  it('存之前收拾一下：不带句号，开头不大写，去掉重复的开头；缩写和人名不动', () => {
    expect(tidy('does', 'I will Build internal web tools in Python.')).toBe('build internal web tools in Python');
    expect(tidy('does', 'to write tests')).toBe('write tests');
    expect(tidy('reason', 'Because The workload is heavy.')).toBe('the workload is heavy');
    expect(tidy('reason', 'I was sick')).toBe('I was sick');
    expect(tidy('learn', 'SQL tuning.')).toBe('SQL tuning');
    expect(tidy('uses', 'Python, databases.')).toBe('Python, databases');
    expect(tidy('co', 'Example Labs, Inc.')).toBe('Example Labs, Inc.');
  });
  it('日子：信里写 January 19, 2027，表上写 01/19/2027；地址换行变成逗号', () => {
    const c = ctxOf(kid, T, 'intern', 'cpt', { start: '2027-01-19' }, { f: { 'm.addr': '123 Example St\nUrbana, IL 61801' }, t: {} });
    expect(plainOf('{{from}} {{from|us}}', c)).toBe('January 19, 2027 01/19/2027');
    expect(en('2027-06-01')).toBe('June 1, 2027');
    expect(usFmt('2027-06-01')).toBe('06/01/2027');
    const m = ctxOf(kid, T, 'move', 'addr', undefined, { f: { 'm.addr': '123 Example St\nUrbana, IL 61801' }, t: {} });
    expect(plainOf('{{addr}}', m)).toBe('123 Example St, Urbana, IL 61801');
  });
  it('答过的、别处填过的不再问：开始那天、学校、学位', () => {
    const p = { ...kid, ...addEvent(kid, 'intern', { start: '2027-02-08' }, T) }, c = ctxOf(p, T, 'intern', 'letter', undefined, EMPTY);
    expect(c.v('from')).toBe('2027-02-08');
    expect(c.v('school')).toBe('University of Illinois Urbana-Champaign');
    expect(c.v('degree')).toBe("bachelor's degree");
    expect(blanksIn(c, '{{from}} {{to}} {{school}} {{co}}')).toEqual(['co', 'to']);
    expect(ctxOf({ ...kid, school: 'other' }, T, 'intern', 'letter', undefined, EMPTY).v('school')).toBe('');
  });
  it('同一家公司只填一次；实习和上班是两家；名字和专业到处通用', () => {
    expect(at(kid, 'intern', 'letter', 'co')).toBe(at(kid, 'intern', 'day1', 'co'));
    expect(at(work, 'change', 'report', 'co')).toBe(at(work, 'stem', 'ev', 'co'));
    expect(at(work, 'study', 'stop', 'co')).toBe(at(work, 'trip', 'pack', 'co'));
    expect(at(work, 'x', 'invite', 'co')).toBe(at(work, 'trip', 'pack', 'co'));
    expect(at(kid, 'intern', 'letter', 'co')).not.toBe(at(kid, 'change', 'report', 'co'));
    expect(at(kid, 'apply', 'l', 'me')).toBe(at(work, 'x', 'invite', 'me'));
    // 导师和推荐人不是同一个人
    expect(at(kid, 'apply', 'l', 'prof')).not.toBe(at(kid, 'intern', 'adv', 'prof'));
  });
  it('换了工作：旧公司和新公司分开记，不会把旧公司的名字写进新的报告里', () => {
    const was = at(work, 'trip', 'pack', 'co'), a = { last: '2027-01-08', start: '2027-01-15' }, p = { ...work, ...addEvent(work, 'change', a, T) };
    for (const [q, x] of [[p, undefined], [work, a]] as const) {
      expect(at(q, 'change', 'report0', 'co', x)).toBe(was);
      expect(at(q, 'change', 'report', 'co', x)).not.toBe(was);
      expect(at(q, 'change', 'start', 'co', x)).toBe(at(q, 'change', 'report', 'co', x));
      expect(ctxOf(q, T, 'change', 'report0', x, EMPTY).v('last')).toBe('2027-01-08');
      expect(ctxOf(q, T, 'change', 'report', x, EMPTY).v('from')).toBe('2027-01-15');
    }
    // 换完以后，到处都是新公司；再离开的时候，说的也是新公司
    expect(at(p, 'trip', 'pack', 'co')).toBe(at(p, 'change', 'report', 'co'));
    const q = { ...p, ...markStep(p, 'change', 'report0', T, T) };
    expect(at(q, 'change', 'report0', 'co')).toBe(at(p, 'change', 'report', 'co'));
  });
  it('没工作了：报告里写的是旧公司，找到的是下一份', () => {
    const was = at(work, 'trip', 'pack', 'co'), p = { ...work, ...addEvent(work, 'lost', { last: '2026-12-20' }, T) };
    expect(at(p, 'lost', 'report', 'co')).toBe(was);
    expect(ctxOf(p, T, 'lost', 'report', undefined, EMPTY).v('last')).toBe('2026-12-20');
    expect(at(p, 'lost', 'found', 'co')).not.toBe(was);
    const q = { ...p, ...markStep(p, 'lost', 'found', T, T, { start: '2027-01-11' }) };
    expect(at(q, 'change', 'report', 'co')).toBe(at(p, 'lost', 'found', 'co'));
  });
  it('计划里有的日子以计划为准：以前在信里填过别的，也不会一个地方一个日子', () => {
    const p = { ...kid, ...addEvent(kid, 'intern', { start: '2027-02-08' }, T) }, old: Draft = { f: { 'i.from': '2027-01-25' }, t: {} }, v = (q: Profile, a?: Answers) => ctxOf(q, T, 'intern', 'letter', a, old).v('from');
    expect(v(p)).toBe('2027-02-08');
    expect(v(kid)).toBe('2027-01-25');
    // 还在看结果、没放进计划的：在信里改了就用改的
    expect(v(kid, { start: '2027-02-08' })).toBe('2027-01-25');
    // 实习开始了以后，信里可以自己改
    expect(v({ ...p, ...markStep(p, 'intern', 'day1', T, T) })).toBe('2027-01-25');
    const q = { ...work, ...addEvent(work, 'change', { last: '2027-01-08', start: '2027-01-15' }, T) }, d: Draft = { f: { 'w0.last': '2026-12-01', 'w1.from': '2026-12-02' }, t: {} };
    expect(ctxOf(q, T, 'change', 'report0', undefined, d).v('last')).toBe('2027-01-08');
    expect(ctxOf(q, T, 'change', 'report', undefined, d).v('from')).toBe('2027-01-15');
  });
  it('先问人，再问日子，最后问要写一句话的', () => {
    const page = doOf('intern', 'adv', c0)!, l = page.items[0].letter!;
    expect(blanksIn(c0, l.subject, l.text)).toEqual(['co', 'role', 'prof', 'from', 'to', 'hours', 'major', 'does', 'uses', 'me']);
    expect(keysIn(l.text)[0]).toBe('prof');
  });
  it('拆开再拼回去，一个字不少', () => {
    const t = 'Dear {{prof}},\n\nHello {{co}}!';
    expect(parts(t, c0).map((x) => ('text' in x ? x.text : `{{${x.k}}}`)).join('')).toBe(t);
  });
  it('中文输入法打出来的全角符号换成半角；有汉字的认得出来', () => {
    expect(plainText('Ｐｙｔｈｏｎ，ＳＱＬ　and R。')).toBe('Python, SQL and R.');
    expect(HAN.test('软件工程师')).toBe(true);
    expect(HAN.test('Software Engineer – Level 2 (Café)')).toBe(false);
  });
  it('用邮件打开：换行、& 和 # 都不会断', () => {
    const u = mailto('isss@illinois.edu', 'A & B #1', 'Hi,\n\n50% done?');
    expect(u).toBe('mailto:isss@illinois.edu?subject=A%20%26%20B%20%231&body=Hi%2C%0D%0A%0D%0A50%25%20done%3F');
  });
});

describe('会变的日子和数', () => {
  it('OPT 从哪天开始：毕业第二天到第 60 天；选了上班的日子，中间几天算失业', () => {
    const o = optPick(kid, '2027-06-01', '2027-06-14');
    expect([o.lo, o.hi]).toEqual(['2027-05-17', '2027-07-15']);
    expect(daysBetween(kid.programEnd, o.hi)).toBe(60);
    expect(o.end).toBe('2028-05-31');
    expect(o.gap).toBe(13);
    expect(o.stemFrom).toBe('2028-03-02');
    expect(optPick(kid, '').from).toBe(o.lo);
    expect(optPick(kid, '2028-01-01').from).toBe(o.hi);
    expect(optPick({ ...kid, stem: false }, '2027-06-01').stemFrom).toBeUndefined();
    expect(optPick(kid, '2027-06-20', '2027-06-14').gap).toBeUndefined();
  });
  it('没说想哪天上班的，不替他选；说了的，给一个不超过 60 天的', () => {
    const v = (want?: string) => ctxOf(kid, T, 'grad', 'asked', want ? { want } : undefined, EMPTY).v('optFrom');
    expect(v()).toBe('');
    expect(v('now')).toBe('2027-05-17');
    expect(v('none')).toBe('2027-07-15');
    expect(v('2027-06-14')).toBe('2027-06-14');
    expect(v('2027-09-01')).toBe('2027-07-15');
  });
  it('全职 CPT 用掉几个月：兼职不算；整月按月算，零头按天', () => {
    expect(cptUsed('2027-05-17', '2027-08-16', '40')).toMatchObject({ full: true, months: 3, days: 0 });
    expect(cptUsed('2027-05-17', '2027-08-20', '40')).toMatchObject({ months: 3, days: 4 });
    expect(cptUsed('2027-01-19', '2027-05-07', '20')).toMatchObject({ full: false });
    expect(cptUsed('2027-01-19', '2027-05-07', '20.5')).toMatchObject({ full: true });
    expect(cptUsed('2027-05-17', '2027-05-10', '40')).toBeNull();
    expect(cptUsed('2027-05-17', '', '40')).toBeNull();
    expect(shift('2027-01-31', 1)).toBe('2027-02-28');
  });
  it('新 I-20 之后最晚哪天：OPT 30 天，不晚于毕业后 60 天；延期 60 天，不晚于卡到期', () => {
    const g = (i20: string) => ctxOf({ ...kid, app: { kind: 'opt', steps: { i20 } } }, T, 'grad', 'filed', undefined, EMPTY).limit;
    expect(g('2027-03-09')).toBe('2027-04-08');
    expect(g('2027-07-01')).toBe('2027-07-15');
    const s = (i20: string) => ctxOf({ ...work, app: { kind: 'stem', steps: { i20 } } }, T, 'stem', 'filed', undefined, EMPTY).limit;
    expect(s('2027-03-20')).toBe('2027-05-19');
    expect(s('2027-05-20')).toBe('2027-06-14');
    expect(ctxOf(kid, T, 'grad', 'filed', undefined, EMPTY).limit).toBeUndefined();
  });
  it('搬家、报告、转学的期限写的是日子，不让他自己算', () => {
    const m = everyWord(doOf('move', 'addr', ctxOf(kid, T, 'move', 'addr', { day: '2027-01-02' }, EMPTY))!);
    expect(m).toContain('最晚 1 月 12 日');
    const s = doOf('study', 'new', ctxOf(kid, T, 'study', 'new', { where: 'same' }, EMPTY))!;
    expect(s.sub).toContain('7 月 15 日');
  });
  it('延期以后报告的四个日子，从延期开始那天算', () => {
    const rows = doOf('stem', 'card', ctxOf(after, T, 'stem', 'card', undefined, EMPTY))!.items.find((x) => x.key === 'rep')!.rows!;
    expect(rows.map((r) => r.a)).toEqual(['2027 年 12 月 15 日', '2028 年 6 月 15 日', '2028 年 12 月 15 日', '2029 年 6 月 15 日']);
  });
  it('工作许可怎么说：在读的写哪个月毕业，上班的写卡到哪天；已经延期的不说还能延期；不替他说“不用担保”', () => {
    const say = (p: Profile) => plainOf(doOf('x', 'say', ctxOf(p, T, 'x', 'say', undefined, EMPTY))!.items.find((x) => x.key === 'say')!.letter!.text, ctxOf(p, T, 'x', 'say', undefined, EMPTY));
    expect(say(kid)).toContain('will graduate in May 2027');
    expect(say(kid)).toContain('24-month STEM extension');
    expect(say({ ...kid, stem: false })).not.toContain('STEM');
    expect(say(work)).toContain('until June 14, 2027');
    expect(say(after)).not.toContain('also qualifies');
    expect(say({ ...kid, programEnd: '2026-12-18' })).toContain('I graduated from');
    for (const p of [kid, work, after]) expect(say(p)).toContain('I would need H-1B sponsorship');
  });
});

describe('推荐信里的学校和截止日', () => {
  const p = { ...kid, ...{ grad: [{ id: 1, school: 'Example State', program: 'MS Statistics', due: '2027-02-01', status: 'todo' }, { id: 2, school: 'Sample University', program: 'MCS', due: '2027-01-15', status: 'todo' }] }, events: { apply: { a: {}, on: T } } } as Profile;
  it('按截止日排好，写在信里；已经交了的不写', () => {
    const c = ctxOf(p, T, 'apply', 'l3', undefined, EMPTY), t = plainOf(doOf('apply', 'l3', c)!.items[0].letter!.text, c);
    expect(t.indexOf('Sample University, MCS: January 15, 2027')).toBeGreaterThan(0);
    expect(t.indexOf('Sample University')).toBeLessThan(t.indexOf('Example State, MS Statistics: February 1, 2027'));
    expect(pageKey('apply', 'l3')).toBe('l');
    const sent = { ...p, grad: p.grad!.map((x) => (x.id === 2 ? { ...x, sent: T, status: 'sent' } : x)) };
    expect(plainOf(doOf('apply', 'l', ctxOf(sent, T, 'apply', 'l', undefined, EMPTY))!.items[0].letter!.text, c)).not.toContain('Sample University');
  });
  it('自己加的学校写的是中文名：不往英文信里放，留一个看得见的空，并且说一声', () => {
    const q = { ...p, grad: [{ id: 1, school: '某某大学', program: '统计', due: '2027-02-01', status: 'todo' }] } as Profile, c = ctxOf(q, T, 'apply', 'l', undefined, EMPTY), page = doOf('apply', 'l', c)!, out = plainOf(page.items[0].letter!.text, c);
    expect(out).not.toMatch(HAN);
    expect(out).toContain('- [school and program, in English]: February 1, 2027');
    expect(page.items[0].d).toContain('有 1 个学校你写的是中文名');
    expect(page.sub).toContain('某某大学');
  });
  it('问招生办、回复录取：只有一个对得上的，项目名直接填好；有好几个的自己选；中文名不往英文信里放', () => {
    const g = (...xs: [string, string, string?][]): Profile => ({ ...p, grad: xs.map(([status, program, pid], i) => ({ id: i + 1, school: 'X', program, status, ...(pid ? { pid } : {}) })) }) as Profile;
    const prog = (q: Profile, key: string) => ctxOf(q, T, 'apply', key, undefined, EMPTY).v('prog');
    expect(prog(g(['admit', 'MS Statistics'], ['sent', 'MCS']), 'reply')).toBe('MS Statistics');
    expect(prog(g(['admit', 'MS Statistics'], ['sent', 'MCS']), 'ask')).toBe('MCS');
    expect(prog(g(['admit', 'A'], ['admit', 'B']), 'reply')).toBe('');
    expect(prog(g(['admit', '统计硕士']), 'reply')).toBe('');
    const lib = PROGRAMS[0];
    expect(prog(g(['wait', '', lib.id]), 'ask')).toBe(lib.full);
  });
  it('还没选学校的，也能先写信', () => {
    const c = ctxOf(kid, T, 'apply', 'l', undefined, EMPTY), page = doOf('apply', 'l', c)!;
    expect(plainOf(page.items[0].letter!.text, c)).not.toMatch(/deadlines:|undefined/);
  });
});

describe('填过的东西存在哪', () => {
  const box = new Map<string, string>();
  beforeEach(() => { box.clear(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) } }); clearDraft(); });
  afterEach(() => { clearDraft(); });
  it('填、改、清空；勾和取消；全删掉还能放回来', () => {
    fillDraft('i.co', ' Example Labs ');
    expect(getDraft().f['i.co']).toBe('Example Labs');
    fillDraft('i.co', '');
    expect('i.co' in getDraft().f).toBe(false);
    expect(flipTick('intern.letter.have.co')).toBe(true);
    expect(flipTick('intern.letter.have.co')).toBe(false);
    fillDraft('me.me', 'Xiaoyu Lin');
    const undo = clearDraft();
    expect(getDraft()).toEqual(EMPTY);
    expect(box.size).toBe(0);
    undo();
    expect(getDraft().f['me.me']).toBe('Xiaoyu Lin');
  });
  it('第二次实习：公司那几样重新填，勾过的收掉；别的不动；撤销能放回来', () => {
    fillDraft('i.co', 'Old Company'); fillDraft('w0.co', 'Example Labs'); flipTick('intern.letter.have.co'); flipTick('trip.visa.docs.pass');
    const undo = dropDraft('intern');
    expect(getDraft()).toEqual({ f: { 'w0.co': 'Example Labs' }, t: { 'trip.visa.docs.pass': true } });
    undo();
    expect(getDraft().f['i.co']).toBe('Old Company');
    dropDraft('trip');
    expect(getDraft().t).toEqual({ 'intern.letter.have.co': true });
  });
  it('存坏了的只丢坏的那几项', () => {
    expect(readDraft('{')).toEqual(EMPTY);
    expect(readDraft(null)).toEqual(EMPTY);
    expect(readDraft('[1]')).toEqual(EMPTY);
    expect(readDraft(JSON.stringify({ f: { a: 'x', b: 3, c: null }, t: { y: true, z: 'no' } }))).toEqual({ f: { a: 'x' }, t: { y: true } });
    expect(readDraft(JSON.stringify({ f: { a: 'x'.repeat(9999) }, t: [] })).f.a.length).toBe(600);
  });
});

describe('接到别的地方', () => {
  it('实习：多了“把 offer 信写全”和“第一天”；已经在办后面的，不回头问', () => {
    const p = { ...kid, ...addEvent(kid, 'intern', { start: '2027-02-08' }, T) }, keys = (q: Profile) => planRows(q, T).filter((r) => r.id === 'intern' && r.done === undefined).map((r) => r.key);
    expect(keys(p)).toEqual(['letter', 'adv', 'cpt', 'i20', 'day1']);
    expect(keys({ ...p, ...markStep(p, 'intern', 'cpt', T, T) })).not.toContain('letter');
    const q = { ...p, ...markStep(p, 'intern', 'day1', '2027-02-08', '2027-02-08') };
    expect(planRows(q, '2027-02-09').filter((r) => r.id === 'intern' && r.done === undefined)).toEqual([]);
  });
  it('OPT 交了以后，多一行“去拍照、按指纹”；批准了就没有了', () => {
    const p = { ...kid, ...addEvent(kid, 'grad', { want: 'now' }, T), app: { kind: 'opt' as const, steps: { i20: '2027-03-09', filed: '2027-03-15' } } };
    const keys = (q: Profile, t: string) => EVENTS.grad.outcome({ p: q, today: t }, { want: 'now' }).steps.map((x) => x.key);
    expect(keys(p, '2027-03-20')).toContain('bio');
    expect(keys({ ...p, app: { kind: 'opt', steps: { ...p.app.steps, approved: '2027-05-20' } } }, '2027-05-21')).not.toContain('bio');
    expect(perkOf('grad', 'bio', p)).toBeTruthy();
  });
  it('搜得到：推荐信、邀请函、在职证明、拍照、暗号、I-983 怎么填', () => {
    const ix = buildIndex('uiuc', kid);
    for (const [q, id] of [['推荐信', 'do-apply-l'], ['邀请信', 'do-x-invite'], ['在职证明', 'do-trip-pack'], ['按指纹', 'do-grad-receipt'], ['I-983', 'do-stem-asked'], ['担保', 'do-x-say'], ['退课', 'do-x-drop'], ['英文邮件', 'tool-shelf']] as const) {
      const hits = search(q, id === 'do-trip-pack' ? buildIndex('uiuc', work) : ix).map((h) => h.id);
      expect(hits.slice(0, 8), q).toContain(id);
    }
    expect(search('在职证明', ix).map((h) => h.id)).not.toContain('do-trip-pack');
  });
  it('每件事都有名字能显示', () => { for (const [id] of all) if (id !== 'x') expect(EVENTS[id as EventId].title).toBeTruthy(); });
  it('日子的加减和别处一致', () => { expect(addDays(T, 10)).toBe('2027-01-12'); });
});
