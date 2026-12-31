import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, earlier, i765Deadline, optWindow, todayLocal } from './dates';

describe('日期计算', () => {
  it('OPT 窗口：结束日前 90 天到后 60 天', () => {
    expect(optWindow('2027-05-15')).toEqual({ earliest: '2027-02-14', latest: '2027-07-14' });
    expect(optWindow('2026-12-16')).toEqual({ earliest: '2026-09-17', latest: '2027-02-14' });
  });
  it('I-765 要在新 I-20 签发后 30 天内递交', () => {
    expect(i765Deadline('2026-12-21')).toBe('2027-01-20');
  });
  it('跨年、跨闰年都算对', () => {
    expect(addDays('2026-12-29', 3)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });
  it('还剩几天', () => {
    expect(daysBetween('2026-12-29', '2027-02-14')).toBe(47);
    expect(daysBetween('2026-12-29', '2027-01-20')).toBe(22);
    expect(daysBetween('2027-02-15', '2027-02-14')).toBe(-1);
  });
  it('取更早的截止日', () => {
    expect(earlier('2027-01-20', '2027-02-14')).toBe('2027-01-20');
  });
  it('今天按手机当地日期', () => {
    expect(todayLocal(new Date(2026, 11, 29, 23, 30))).toBe('2026-12-29');
  });
});

import { inferCurrent } from './progress';

describe('首次设置时猜当前站', () => {
  it('离 OPT 窗口还早：在读', () => {
    expect(inferCurrent('2027-12-18', '2026-12-29')).toBe(3);
  });
  it('在 OPT 窗口里：申请 OPT', () => {
    expect(inferCurrent('2027-03-01', '2026-12-29')).toBe(5);
    expect(inferCurrent('2026-12-16', '2026-12-29')).toBe(5);
  });
  it('窗口已经过了：OPT 第一年', () => {
    expect(inferCurrent('2026-05-16', '2026-12-29')).toBe(6);
  });
});

import { buildICS } from './ics';

describe('日历文件', () => {
  const ics = buildICS([{ uid: 'opt-latest', date: '2027-02-14', title: 'OPT 最晚递交日', note: '毕业后 60 天内; 以官网为准', remindDaysBefore: [30, 7] }], '2026-12-29');
  it('是全天事件，结束日是第二天', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20270214');
    expect(ics).toContain('DTEND;VALUE=DATE:20270215');
  });
  it('提前 30 天和 7 天各提醒一次', () => {
    // 提前 30 天、7 天，都在早上 9 点响，不是半夜
    expect(ics).toContain('TRIGGER:-PT711H');
    expect(ics).toContain('TRIGGER:-PT159H');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
  });
  it('特殊字符转义，行尾是 CRLF', () => {
    expect(ics).toContain('DESCRIPTION:毕业后 60 天内\\; 以官网为准');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('月底跨月', () => {
    expect(buildICS([{ uid: 'x', date: '2027-01-31', title: 't', note: '', remindDaysBefore: [] }], '2026-12-29')).toContain('DTEND;VALUE=DATE:20270201');
  });
});

import { calendarEvents } from './reminders';
import { DEMO } from './store';

describe('“申请 OPT”说明页上的加到日历', () => {
  it('两个日子：毕业后 60 天，和新 I-20 签发后 30 天', () => {
    expect(calendarEvents(DEMO).map((x) => x.date)).toEqual(['2027-02-14', '2027-01-20']);
    expect(calendarEvents({ ...DEMO, current: 6 })).toEqual([]);
  });
});

import { buildSnapshot, decodeSnapshot, encodeSnapshot, fromWire, randomId, readLink, shareUrl, snapshotToProfile, syncUrl, toWire } from './snapshot';

describe('分享链接', () => {
  const kid = { ...DEMO, stamps: [{ station: 5, key: 'filed', date: '2026-12-20', told: true }, { station: 5, key: 'approved', date: '2026-12-29' }] };
  it('装进去再读出来是一样的', () => {
    const snap = buildSnapshot(kid, '2026-12-29');
    expect(decodeSnapshot(encodeSnapshot(snap))).toEqual(snap);
  });
  it('只带点过"告诉爸妈"的章', () => {
    expect(buildSnapshot(kid, '2026-12-29').stamps.map((x) => x.key)).toEqual(['filed']);
    expect(buildSnapshot(kid, '2026-12-29', { station: 5, key: 'approved' }).stamps.map((x) => x.key)).toEqual(['filed', 'approved']);
  });
  it('没分享截止日期时，链接里没有日期和待办', () => {
    const snap = buildSnapshot({ ...kid, share: { all: false, items: {} } }, '2026-12-29');
    expect(snap.end).toBeUndefined();
    expect(snap.prog).toBeUndefined();
    expect(JSON.stringify(snap)).not.toContain('2026-12-16');
    const p = snapshotToProfile(snap);
    expect(p.share.items.deadlines).toBe(false);
    expect(p.checked).toEqual({});
  });
  it('分享了截止日期时，父母版看得到日期和走完了几小步，但不知道是哪一步、哪天办的', () => {
    const snap = buildSnapshot(kid, '2026-12-29'), p = snapshotToProfile(snap);
    expect(p.programEnd).toBe('2026-12-16');
    expect(p.prog).toEqual([2, 6]);
    expect(p.checked).toEqual({});
    expect(p.i20Issued).toBeUndefined();
    expect(JSON.stringify(snap)).not.toMatch(/2026-12-(09|21)|asked|i20/);
  });
  it('以前发出去的链接还读得出三条待办的进度；乱写的步数不认', () => {
    const w = toWire(buildSnapshot(kid, '2026-12-29')), old = { ...w, q: undefined, d: [0, 1] };
    expect(snapshotToProfile(fromWire(JSON.parse(JSON.stringify(old)))!)).toMatchObject({ checked: { '5-0': true, '5-1': true }, prog: undefined });
    for (const q of [[7, 6], [1], [1, 2, 3], ['1', 6], [-1, 6], [0, 0], [1, 99], 'x']) expect(fromWire({ ...w, q })).toBeNull();
  });
  it('链接能读回来', () => {
    const url = shareUrl(buildSnapshot(kid, '2026-12-29', { station: 5, key: 'approved' }), 'c', 'https://example.com/app/');
    const got = readLink(url.slice(url.indexOf('#')));
    expect(got?.type === 'offline' && got.kind).toBe('c');
    expect(got?.type === 'offline' && got.snap.focus).toEqual({ station: 5, key: 'approved' });
  });
  it('乱写的、被改过的链接一律不认', () => {
    const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    expect(readLink('#/p/not-base64!!')).toBeNull();
    expect(decodeSnapshot(enc({ v: 2, s: 'uiuc', c: 5, a: '2026-12-29', m: [] }))).toBeNull();
    expect(decodeSnapshot(enc({ v: 1, s: 'uiuc', c: 99, a: '2026-12-29', m: [] }))).toBeNull();
    expect(decodeSnapshot(enc({ v: 1, s: 'uiuc', c: 5, a: '<script>', m: [] }))).toBeNull();
    expect(decodeSnapshot(enc({ v: 1, s: 'uiuc', c: 5, a: '2026-12-29', m: [[5, 'no-such-stamp', '2026-12-29']] }))).toBeNull();
    expect(decodeSnapshot(enc({ v: 1, s: 'uiuc', c: 5, a: '2026-12-29', m: [], f: [5, 'approved'] }))).toBeNull();
    expect(decodeSnapshot(enc({ v: 1, s: 'evil<img>', c: 5, a: '2026-12-29', m: [] }))?.school).toBe('other');
    expect(readLink('#/c/' + enc({ v: 1, s: 'uiuc', c: 5, a: '2026-12-29', m: [] }))).toBeNull();
  });
});

describe('同步链接', () => {
  it('链接里只有随机字符，没有内容', () => {
    const token = randomId(24);
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const url = syncUrl(token, undefined, 'https://example.com/app/');
    expect(url).toBe(`https://example.com/app/#/s/${token}`);
    expect(readLink(url.slice(url.indexOf('#')))).toEqual({ type: 'sync', token });
  });
  it('可以指定直接打开哪张好消息卡片', () => {
    const token = randomId(24);
    const url = syncUrl(token, { station: 5, key: 'approved' }, 'https://example.com/');
    expect(readLink(url.slice(url.indexOf('#')))).toEqual({ type: 'sync', token, focus: { station: 5, key: 'approved' } });
    expect(readLink(`#/s/${token}/c/5.no-such`)).toBeNull();
    expect(readLink('#/s/short')).toBeNull();
  });
  it('每次生成的都不一样', () => {
    expect(new Set(Array.from({ length: 50 }, () => randomId(24))).size).toBe(50);
  });
  it('服务器传回来的内容也要过同样的检查', () => {
    const kid = { ...DEMO, stamps: [{ station: 5, key: 'filed', date: '2026-12-20', told: true }] };
    const snap = buildSnapshot(kid, '2026-12-29');
    expect(fromWire(toWire(snap))).toEqual(snap);
    expect(fromWire(null)).toBeNull();
    expect(fromWire([1, 2])).toBeNull();
    expect(fromWire({ ...toWire(snap), c: 42 })).toBeNull();
  });
});
