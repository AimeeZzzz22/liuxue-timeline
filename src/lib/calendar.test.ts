// “放进手机日历”：放过以后日子变了怎么办；还有服务器那边的格式检查，和 app 实际生成的文件对得上
import { describe, expect, it } from 'vitest';
import sql from '../../supabase/migrations/0006_calendar.sql?raw';
import { addEvent, planRows, type Answers, type EventId } from './events';
import { buildICS } from './ics';
import { calendarOf, calendarState } from './plan';
import { calendarEvents } from './reminders';
import { DEMO, type Profile } from './store';
import { docInfos } from './tools';

const T = '2026-12-30';
const kid: Profile = { ...DEMO, programEnd: '2027-05-15', current: 3, checked: {}, i20Issued: undefined, docs: undefined, stamps: [], demo: false };
const add = (p: Profile, id: EventId, a: Answers, today = T): Profile => ({ ...p, ...addEvent(p, id, a, today) });
/** 放进日历时记下的那一串 */
const saved = (p: Profile, today = T): string => planRows(p, today).filter((r) => r.done === undefined && !r.hold && !r.over && r.date! > today).map((r) => `${r.id}.${r.key}:${r.date}`).join('|');

describe('放过以后日子变了', () => {
  const p = add(kid, 'grad', { want: 'none' });
  const state = (q: Profile, today = T) => calendarState(q, planRows(q, today), today);
  it('没放过、放过没变、什么都没有', () => {
    expect(state(kid).kind).toBe('none');
    expect(state(p)).toMatchObject({ kind: 'new', moved: [] });
    expect(state(p).rows.length).toBeGreaterThan(2);
    expect(state({ ...p, calendar: saved(p) }).kind).toBe('same');
  });
  it('撞上春假挪了日子：只放变了的和新多的，并说出旧的是哪天', () => {
    const q = add({ ...p, calendar: saved(p) }, 'trip', { when: 'spr27', go: '2027-03-13', back: '2027-03-21', pass: 'ok', visa: 'ok', sig: 'ok' });
    const s = state(q);
    expect(s.kind).toBe('changed');
    expect(s.moved).toContainEqual({ title: '递交 I-765', was: '2027-03-16', now: '2027-03-12' });
    expect(s.rows.some((r) => r.id === 'trip')).toBe(true);
    // 毕业那天没变，不再放一次
    expect(s.rows.some((r) => r.date === '2027-05-15')).toBe(false);
  });
  it('只是多了一件事：没有旧的要删', () => {
    const q = add({ ...p, calendar: saved(p) }, 'move', { day: T });
    expect(state(q)).toMatchObject({ kind: 'changed', moved: [] });
  });
  it('旧的日子已经过去的，不提醒去删', () => {
    const q = { ...p, calendar: saved(p) }, later = '2027-04-01';
    expect(state(q, later).moved.every((m) => m.was > later)).toBe(true);
  });
  it('编号里带日期：日子变了就是新的一条，没变的还是同一条', () => {
    const uid = (date: string) => buildICS([{ uid: 'ev-grad-filed', date, title: 't', note: '', remindDaysBefore: [0] }], T).match(/UID:(.*)/)![1];
    expect(uid('2027-03-16')).toBe('ev-grad-filed-20270316@liuxue-timeline');
    expect(uid('2027-03-16')).toBe(uid('2027-03-16'));
    expect(uid('2027-03-16')).not.toBe(uid('2027-03-12'));
  });
});

describe('服务器收的格式，和 app 生成的对得上', () => {
  const rule = new RegExp(sql.match(/where line !~ '(\^.*\$)'/)![1]), max = Number(sql.match(/not between 100 and (\d+)/)![1]);
  const ok = (ics: string) => ics.split('\r\n').every((l) => rule.test(l)) && /^BEGIN:VCALENDAR\r\n/.test(ics) && /\r\nEND:VCALENDAR\r\n$/.test(ics) && !/:\/\/|www\./i.test(ics) && !/[\x00-\x1f\x7f-\x9f]/.test(ics.replaceAll('\r\n', ''));
  const size = (ics: string) => new TextEncoder().encode(ics).length;
  const work: Profile = { ...kid, programEnd: '2026-12-18', current: 6, docs: { eadStart: '2027-01-10', eadEnd: '2028-01-09', passport: '2030-01-01', visa: '2028-01-01', travelSig: '2026-08-01' } };
  const trip: Answers = { when: 'dates', go: '2027-08-10', back: '2027-08-30', pass: 'ok', visa: 'bad', sig: 'bad' };
  const files: [string, string][] = [];
  const plan = (name: string, p: Profile, today: string) => files.push([name, buildICS(calendarOf(calendarState(p, planRows(p, today), today).rows, today), today)]);
  plan('在读，能点的全点了', ([['grad', { want: 'now', premium: 'no' }], ['trip', trip], ['intern', { start: '2027-02-01' }], ['study', { where: 'move' }], ['move', { day: T }]] as [EventId, Answers][]).reduce((q, [id, a]) => add(q, id, a), kid), T);
  plan('上班以后，能点的全点了', ([['change', { last: '2027-06-10', start: '2027-07-05' }], ['trip', trip], ['stem', { ev: 'ok' }], ['move', { day: '2027-06-01' }]] as [EventId, Answers][]).reduce((q, [id, a]) => add(q, id, a, '2027-06-01'), work), '2027-06-01');
  plan('没工作', add(work, 'lost', { ever: 'yes', from: '2027-01-15', last: '2027-05-28' }, '2027-06-01'), '2027-06-01');
  files.push(['证件到期日', buildICS(docInfos(work, T).filter((x) => x.until).map((x) => ({ uid: 'doc-' + x.key, date: x.until!, title: `${x.name}到期`, note: x.note, remindDaysBefore: [90, 30] })), T)]);
  files.push(['OPT 截止日', buildICS(calendarEvents(DEMO), T)]);

  it.each(files)('%s', (_name, ics) => {
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBeGreaterThan(0);
    expect(ics.split('\r\n').filter((l) => !rule.test(l))).toEqual([]);
    expect(ok(ics)).toBe(true);
    // 离上限留一倍的余地
    expect(size(ics)).toBeLessThan(max / 2);
    expect(size(ics)).toBeGreaterThan(100);
  });
  it('别人想塞进来的，都不收', () => {
    const good = files[0][1], put = (line: string) => good.replace('TRANSP:TRANSPARENT', line);
    expect(ok(good)).toBe(true);
    for (const bad of ['URL:https://example.com', 'DESCRIPTION:点这里领奖 http://example.com', 'SUMMARY:www.example.com', 'ATTACH:abc', 'ORGANIZER:mailto:a@b.c', 'SUMMARY:' + 'x'.repeat(121), 'ACTION:EMAIL', 'RRULE:FREQ=DAILY']) expect(ok(put(bad)), bad).toBe(false);
    expect(ok(good.replace('；', '；\nATTACH:abc').replace('，', '，\nATTACH:abc'))).toBe(false);
    expect(sql).toContain("replace(p_body, chr(13) || chr(10), '') ~ '[[:cntrl:]]'");
    expect(ok('<html>' + good)).toBe(false);
    expect(ok(good + 'BEGIN:VCALENDAR')).toBe(false);
  });
  it('数据库的正则里，重复次数最多只能写 255', () => { expect([...rule.source.matchAll(/\{\d+,(\d+)\}/g)].every((m) => Number(m[1]) <= 255)).toBe(true); });
});
