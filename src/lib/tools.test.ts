import { describe, expect, it } from 'vitest';
import { GUIDES } from '../content/guides';
import { TERMS } from '../content/glossary';
import { STATIONS } from '../content/stations';
import { appView, makePlan } from './apply';
import { addMonths, fmtSpan } from './dates';
import { buildIndex, norm, search, splitMarks } from './search';
import { fmtWhen, freshSafe } from './safe';
import { buildSnapshot, decodeSnapshot, encodeSnapshot, fromWire, snapshotToProfile, toWire } from './snapshot';
import { DEMO, type Profile } from './store';
import { docAlerts, docInfos, travelSigUntil, tripChecks, unemployment, unemploymentLimit } from './tools';

const base: Profile = { ...DEMO, demo: false };

describe('日期：加月份', () => {
  it('普通情况', () => expect(addMonths('2026-05-12', 6)).toBe('2026-11-12'));
  it('跨年', () => expect(addMonths('2026-09-30', 12)).toBe('2027-09-30'));
  it('目标月份没有这一天时取月底', () => expect(addMonths('2026-08-31', 6)).toBe('2027-02-28'));
  it('闰年的 2 月 29 日加 12 个月', () => expect(addMonths('2028-02-29', 12)).toBe('2029-02-28'));
  it('说法', () => {
    expect(fmtSpan(23)).toBe('还有 23 天');
    expect(fmtSpan(0)).toBe('今天');
    expect(fmtSpan(-5)).toBe('已过 5 天');
    expect(fmtSpan(120)).toBe('还有 4 个月');
    expect(fmtSpan(365)).toBe('还有 1 年');
    expect(fmtSpan(800)).toBe('还有 2 年');
  });
});

describe('证件有效期', () => {
  it('旅行签字：在读 12 个月，OPT 期间 6 个月', () => {
    expect(travelSigUntil('2026-05-12', false)).toBe('2027-05-12');
    expect(travelSigUntil('2026-05-12', true)).toBe('2026-11-12');
  });
  it('没填的时候全是"还没填"，不提醒', () => {
    const list = docInfos(base, '2026-12-29');
    expect(list.filter((x) => x.key !== 'i20').every((x) => x.state === 'empty')).toBe(true);
    expect(docAlerts(base, '2026-12-29')).toEqual([]);
  });
  it('护照不足 6 个月算快到期；签证过期给出"不影响境内身份"的说明', () => {
    const p = { ...base, docs: { passport: '2027-04-01', visa: '2026-06-01', travelSig: '2026-03-01' } };
    const list = docInfos(p, '2026-12-29');
    expect(list.find((x) => x.key === 'passport')!.state).toBe('soon');
    const visa = list.find((x) => x.key === 'visa')!;
    expect(visa.state).toBe('expired');
    expect(visa.note).toContain('不影响你在美国境内的身份');
    expect(list.find((x) => x.key === 'travelSig')!.until).toBe('2027-03-01');
    // 没有出境计划时，过期的签证不在主屏提醒；填了回程日期才提醒
    expect(docAlerts(p, '2026-12-29').map((x) => x.key)).toEqual(['passport']);
    expect(docAlerts({ ...p, trip: { back: '2027-01-10' } }, '2026-12-29').map((x) => x.key)).toEqual(['passport', 'visa']);
    expect(docAlerts({ ...p, trip: { back: '2026-11-01' } }, '2026-12-29').map((x) => x.key)).toEqual(['passport']);
  });
  it('到了 OPT 这一站：旅行签字按 6 个月算，并且出现 EAD、不再出现 I-20', () => {
    const p = { ...base, current: 6, docs: { travelSig: '2026-03-01', eadEnd: '2027-02-01' } };
    const list = docInfos(p, '2026-12-29');
    expect(list.find((x) => x.key === 'travelSig')!.state).toBe('expired');
    expect(list.find((x) => x.key === 'ead')!.state).toBe('soon');
    expect(list.some((x) => x.key === 'i20')).toBe(false);
  });
});

describe('OPT 失业天数', () => {
  it('OPT 还没开始：0 天', () => {
    const u = unemployment('2027-02-01', '2028-01-31', [], '2026-12-29', 90);
    expect(u.phase).toBe('before');
    expect(u.used).toBe(0);
  });
  it('一直没工作：从开始日数到昨天', () => {
    const u = unemployment('2027-02-01', '2028-01-31', [], '2027-02-11', 90);
    expect(u.used).toBe(10);
    expect(u.left).toBe(80);
    expect(u.fullOn).toBe('2027-05-02');
  });
  it('有工作的日子不算；两段工作之间的空档算', () => {
    const jobs = [{ start: '2027-02-11', end: '2027-03-31' }, { start: '2027-04-11' }];
    const u = unemployment('2027-02-01', '2028-01-31', jobs, '2027-06-01', 90);
    expect(u.used).toBe(10 + 10);
    expect(u.employedToday).toBe(true);
    expect(u.fullOn).toBeUndefined();
  });
  it('开始日期没填完的那段工作不算数', () => {
    const u = unemployment('2027-02-01', undefined, [{ start: '' }], '2027-02-06', 90);
    expect(u.used).toBe(5);
  });
  it('超过上限', () => {
    const u = unemployment('2027-02-01', '2028-01-31', [], '2027-05-10', 90);
    expect(u.used).toBe(98);
    expect(u.left).toBe(-8);
    expect(u.fullOn).toBeUndefined();
  });
  it('EAD 到期之后不再增加', () => {
    const u = unemployment('2027-02-01', '2027-02-10', [], '2027-06-01', 90);
    expect(u.used).toBe(10);
    expect(u.phase).toBe('ended');
  });
  it('上限：普通 90 天；理工科走到延期那一站是 150 天', () => {
    expect(unemploymentLimit({ ...base, stem: true, current: 6 })).toBe(90);
    expect(unemploymentLimit({ ...base, stem: true, current: 7 })).toBe(150);
    expect(unemploymentLimit({ ...base, stem: false, current: 8 })).toBe(90);
  });
});

describe('出入境前检查', () => {
  const docs = { passport: '2027-10-01', visa: '2027-06-10', travelSig: '2026-09-01', eadEnd: '2027-12-31' };
  const state = (list: ReturnType<typeof tripChecks>, key: string) => list.find((x) => x.key === key)?.state;
  it('没填日期时都是"判断不了"，不会说没问题', () => {
    const list = tripChecks(base, 'study', '2027-01-10');
    expect(state(list, 'passport')).toBe('unknown');
    expect(state(list, 'visa')).toBe('unknown');
    expect(state(list, 'sig')).toBe('unknown');
  });
  it('在读：护照要多留 6 个月，签字管 12 个月', () => {
    const list = tripChecks({ ...base, docs }, 'study', '2027-01-10');
    expect(state(list, 'passport')).toBe('ok');
    expect(state(list, 'visa')).toBe('ok');
    expect(state(list, 'sig')).toBe('ok');
    expect(state(tripChecks({ ...base, docs }, 'study', '2027-05-01'), 'passport')).toBe('fix');
  });
  it('OPT 期间：同一个签字只管 6 个月，并且要看 EAD 和雇主证明', () => {
    const list = tripChecks({ ...base, current: 6, docs }, 'opt', '2027-03-15');
    expect(state(list, 'sig')).toBe('fix');
    expect(state(list, 'ead')).toBe('ok');
    expect(state(list, 'job')).toBe('todo');
  });
  it('在读但回来那天已过项目结束日期：提醒宽限期', () => {
    expect(state(tripChecks({ ...base, docs }, 'study', '2027-01-10'), 'ended')).toBe('fix');
    expect(state(tripChecks({ ...base, programEnd: '2027-05-15', docs }, 'study', '2027-01-10'), 'ended')).toBeUndefined();
  });
  it('OPT 审批中：有风险提示', () => {
    expect(state(tripChecks({ ...base, docs }, 'pending', '2027-01-10'), 'pending')).toBe('info');
  });
});

describe('隐私：工具里填的东西不会发给爸妈', () => {
  it('完全同步时，发出去的内容里也没有证件日期和工作日期', () => {
    const p: Profile = { ...base, share: { all: true, items: {} }, docs: { passport: '2031-08-20', visa: '2028-06-10', travelSig: '2026-05-12', eadStart: '2027-02-01', eadEnd: '2028-01-31' }, jobs: [{ start: '2027-03-01' }], trip: { back: '2027-01-10' } };
    const wire = JSON.stringify(toWire(buildSnapshot(p, '2026-12-29')));
    for (const secret of ['2031-08-20', '2028-06-10', '2026-05-12', '2027-02-01', '2028-01-31', '2027-03-01', '2027-01-10']) expect(wire).not.toContain(secret);
  });
});

describe('知识库：每一站的"怎么办"', () => {
  it('8 站都有，步骤和常见的坑不为空', () => {
    for (const s of STATIONS) {
      const g = GUIDES[s.id];
      expect(g, s.name).toBeTruthy();
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      expect(g.pitfalls.length).toBeGreaterThanOrEqual(2);
      expect(g.sources.length).toBeGreaterThanOrEqual(1);
    }
  });
  it('来源都是 https 的官方域名', () => {
    const allowed = ['studyinthestates.dhs.gov', 'isss.illinois.edu', 'www.uscis.gov', 'egov.uscis.gov', 'www.govinfo.gov', 'ice.gov', 'i94.cbp.dhs.gov', 'content.govdelivery.com'];
    for (const g of Object.values(GUIDES)) for (const s of g.sources) {
      const u = new URL(s.url);
      expect(u.protocol).toBe('https:');
      expect(allowed, s.url).toContain(u.hostname);
    }
  });
  it('名词不重复，两种解释都有', () => {
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
    for (const t of TERMS) { expect(t.kid.length).toBeGreaterThan(8); expect(t.parent.length).toBeGreaterThan(8); }
  });
});

describe('搜索', () => {
  const index = buildIndex('uiuc');
  it('忽略大小写、空格和连字符', () => {
    expect(norm('I-765')).toBe('i765');
    expect(search('i765', index).length).toBeGreaterThan(0);
    expect(search('I 765', index).length).toBeGreaterThan(0);
  });
  it('能搜到步骤、名词、工具和学校的要求', () => {
    const kinds = (q: string) => new Set(search(q, index).map((h) => h.kind));
    expect(kinds('旅行签字').has('名词')).toBe(true);
    expect(kinds('失业').has('工具')).toBe(true);
    expect(kinds('iSTART').has('怎么办')).toBe(true);
    expect(kinds('加急').has('费用')).toBe(true);
    expect(search('旅行签字', index)[0].kind).toBe('名词');
  });
  it('多个词要同时命中；搜不到就是空', () => {
    expect(search('OPT 照片', index).every((h) => norm(h.title + h.text + (h.keys ?? '')).includes('照片'))).toBe(true);
    expect(search('火星移民', index)).toEqual([]);
    expect(search('   ', index)).toEqual([]);
  });
  it('没收录的学校搜不到 UIUC 的做法', () => {
    const other = buildIndex('other');
    expect(search('iSTART', other).filter((h) => h.kind === '怎么办' || h.kind === '学校要求')).toEqual([]);
  });
  it('标出命中的部分', () => {
    expect(splitMarks('递交 I-765 并缴费', 'i-765')).toEqual([{ s: '递交 ', hit: false }, { s: 'I-765', hit: true }, { s: ' 并缴费', hit: false }]);
  });
});

describe('报平安（被动版）', () => {
  const H = 3600000;
  const now = new Date(2026, 11, 29, 21, 30).getTime();
  const on: Profile = { ...base, share: { all: false, items: { safety: true } } };
  it('默认是关的：没打开时，报了平安也不会发出去', () => {
    expect(buildSnapshot({ ...base, safe: now - H }, '2026-12-29', undefined, now).safe).toBeUndefined();
    expect(JSON.stringify(toWire(buildSnapshot({ ...base, safe: now - H }, '2026-12-29', undefined, now)))).not.toContain('"p"');
  });
  it('打开之后带上时间；完全同步时也带', () => {
    expect(buildSnapshot({ ...on, safe: now - H }, '2026-12-29', undefined, now).safe).toBe(Math.floor((now - H) / 1000));
    expect(buildSnapshot({ ...base, share: { all: true, items: {} }, safe: now - H }, '2026-12-29', undefined, now).safe).toBeTruthy();
  });
  it('超过 3 天的不再发出去，也不再显示', () => {
    expect(buildSnapshot({ ...on, safe: now - 73 * H }, '2026-12-29', undefined, now).safe).toBeUndefined();
    expect(freshSafe(now - 71 * H, now)).toBe(now - 71 * H);
    expect(freshSafe(now - 73 * H, now)).toBeNull();
    expect(freshSafe(undefined, now)).toBeNull();
    expect(freshSafe(now + 48 * H, now)).toBeNull();
  });
  it('爸妈那边读回来是同一个时间；坏数据整条丢掉', () => {
    const real = Date.now() - H;
    const wire = toWire(buildSnapshot({ ...on, safe: real }, '2026-12-29'));
    const back = fromWire(JSON.parse(JSON.stringify(wire)))!;
    expect(back.safe).toBe(Math.floor(real / 1000));
    const prof = snapshotToProfile(back);
    expect(prof.safe).toBe(Math.floor(real / 1000) * 1000);
    expect(prof.share.items.safety).toBe(true);
    expect(fromWire({ ...wire, p: 'now' })).toBeNull();
    expect(fromWire({ ...wire, p: 12 })).toBeNull();
    expect(fromWire({ ...wire, p: Math.floor(Date.now() / 1000) + 10 * 86400 })).toBeNull();
    expect(snapshotToProfile(fromWire(toWire(buildSnapshot(base, '2026-12-29')))!).share.items.safety).toBe(false);
  });
  it('时间的说法', () => {
    expect(fmtWhen(now - 30000, now)).toBe('刚刚');
    expect(fmtWhen(now - 12 * 60000, now)).toBe('12 分钟前');
    expect(fmtWhen(new Date(2026, 11, 29, 8, 5).getTime(), now)).toBe('今天 08:05');
    expect(fmtWhen(new Date(2026, 11, 28, 23, 50).getTime(), now)).toBe('昨天 23:50');
    expect(fmtWhen(new Date(2026, 11, 27, 9, 0).getTime(), now)).toBe('12 月 27 日 09:00');
  });
});

describe('申请进度', () => {
  it('拿到新 I-20 还没递交：OPT 是 30 天，STEM 是 60 天', () => {
    expect(appView('opt', { asked: '2026-12-10', i20: '2026-12-21' }, '2026-12-29').fileBy).toBe('2027-01-20');
    expect(appView('stem', { i20: '2026-12-21' }, '2026-12-29').fileBy).toBe('2027-02-19');
    expect(appView('opt', { i20: '2026-11-01' }, '2026-12-29').notes[0].tone).toBe('bad');
  });
  it('递交之后数等了几天；超过 120 天提醒', () => {
    const v = appView('opt', { i20: '2026-12-21', filed: '2026-12-24' }, '2026-12-29');
    expect(v.waited).toBe(5);
    expect(v.done).toBe(2);
    expect(appView('opt', { filed: '2026-08-01', receipt: '2026-08-15' }, '2026-12-29').notes.some((n) => n.text.includes('超过学校说的平均时间'))).toBe(true);
    expect(appView('opt', { filed: '2026-08-01', receipt: '2026-08-15', approved: '2026-10-01' }, '2026-12-29').waited).toBeUndefined();
  });
  it('日期顺序不对会提醒', () => {
    expect(appView('opt', { i20: '2026-12-21', filed: '2026-12-01' }, '2026-12-29').notes[0].text).toContain('比前一步还早');
  });
});

describe('倒推计划', () => {
  const get = (p: ReturnType<typeof makePlan>, key: string) => p.items.find((x) => x.key === key)!.date;
  it('没填入职日期：给出整个窗口', () => {
    const p = makePlan('2027-05-15', undefined, false, '2026-12-29');
    expect(get(p, 'earliest')).toBe('2027-02-14');
    expect(get(p, 'latest')).toBe('2027-07-14');
    expect(p.optStart).toBe('2027-05-16');
  });
  it('正常情况：入职日往回 120 天递交，再往回两周找学校', () => {
    const p = makePlan('2027-05-15', '2027-07-01', false, '2026-12-29');
    expect(p.optStart).toBe('2027-07-01');
    expect(get(p, 'file')).toBe('2027-03-03');
    expect(get(p, 'ask')).toBe('2027-02-17');
    expect(p.warns).toEqual([]);
  });
  it('入职太早，平均时间来不及：从最早那天递交，并建议加急', () => {
    const p = makePlan('2027-05-15', '2027-05-20', false, '2026-12-29');
    expect(get(p, 'file')).toBe('2027-02-14');
    expect(p.warns.some((w) => w.text.includes('加急'))).toBe(true);
    expect(makePlan('2027-05-15', '2027-05-20', true, '2026-12-29').warns).toEqual([]);
  });
  it('入职晚于毕业后 60 天：开始日期只能选到第 60 天，中间算失业', () => {
    const p = makePlan('2027-05-15', '2027-08-13', false, '2026-12-29');
    expect(p.optStart).toBe('2027-07-14');
    expect(p.warns[0].text).toContain('30 天会算作失业天数');
    expect(makePlan('2027-05-15', '2027-11-01', false, '2026-12-29').warns[0].tone).toBe('bad');
  });
  it('入职早于毕业：提醒要用 CPT', () => {
    expect(makePlan('2027-05-15', '2027-04-01', false, '2026-12-29').warns[0].text).toContain('CPT');
  });
});

describe('报平安带照片和一句话', () => {
  const H = 3600000;
  const now = Date.now();
  const on: Profile = { ...base, share: { all: false, items: { safety: true } }, safe: now - H, safePhoto: 'QUJDREVG', safeNote: '到家了' };
  it('打开了报平安才带；没打开时照片和那句话都不发', () => {
    const w = toWire(buildSnapshot(on, '2026-12-29', undefined, now));
    expect(w.i).toBe('QUJDREVG');
    expect(w.n).toBe('到家了');
    const off = JSON.stringify(toWire(buildSnapshot({ ...on, share: { all: false, items: {} } }, '2026-12-29', undefined, now)));
    expect(off).not.toContain('QUJDREVG');
    expect(off).not.toContain('到家了');
  });
  it('过了 3 天，照片和那句话跟着时间一起不再发', () => {
    const w = toWire(buildSnapshot({ ...on, safe: now - 80 * H }, '2026-12-29', undefined, now));
    expect(w.p).toBeUndefined();
    expect(w.i).toBeUndefined();
    expect(w.n).toBeUndefined();
  });
  it('爸妈那边读回来；不是照片格式的内容整条丢掉', () => {
    const w = toWire(buildSnapshot(on, '2026-12-29', undefined, now));
    const prof = snapshotToProfile(fromWire(JSON.parse(JSON.stringify(w)))!);
    expect(prof.safePhoto).toBe('QUJDREVG');
    expect(prof.safeNote).toBe('到家了');
    expect(fromWire({ ...w, i: '<img src=x onerror=alert(1)>' })).toBeNull();
    expect(fromWire({ ...w, i: 'javascript:alert(1)' })).toBeNull();
    expect(fromWire({ ...w, n: 'x'.repeat(41) })).toBeNull();
    expect(fromWire({ ...w, n: 5 })).toBeNull();
  });
  it('离线链接里不带照片，但时间和那句话还在', () => {
    const back = decodeSnapshot(encodeSnapshot(buildSnapshot(on, '2026-12-29', undefined, now)))!;
    expect(back.safePhoto).toBeUndefined();
    expect(back.safeNote).toBe('到家了');
    expect(back.safe).toBeTruthy();
  });
});

import { pathChain, pathDone, pathFromTo, pathRows, pickPath } from './path';
import { applyPath, countdownFor, hasFiled, todoChip, visibleStations } from './progress';

describe('选路线', () => {
  it('一个一个路口出现；博士没有“继续读书”', () => {
    expect(pathRows({}).map((r) => r.key)).toEqual(['level']);
    expect(pathRows({ level: 'ug' }).map((r) => r.key)).toEqual(['level', 'after']);
    expect(pathRows({ level: 'ug', after: 'work' }).map((r) => r.key)).toEqual(['level', 'after', 'stem']);
    expect(pathRows({ level: 'ms', after: 'study' })[2].opts.map((o) => o.id)).toEqual(['phd', 'ms']);
    expect(pathRows({ level: 'phd' })[1].opts.map((o) => o.id)).toEqual(['work', 'unsure']);
  });
  it('改前面的路口，后面选过的作废；再点一次是取消', () => {
    const a = { level: 'ug', after: 'work', stem: 'yes' } as const;
    expect(pickPath(a, 'after', 'study')).toEqual({ level: 'ug', after: 'study' });
    expect(pickPath(a, 'level', 'ms')).toEqual({ level: 'ms' });
    expect(pickPath(a, 'stem', 'yes')).toEqual({ level: 'ug', after: 'work' });
  });
  it('选完才算完成；路线和票面上的字', () => {
    expect(pathDone({ level: 'ug', after: 'work' })).toBe(false);
    expect(pathDone({ level: 'ug', after: 'unsure' })).toBe(true);
    expect(pathChain({ level: 'ug', after: 'work', stem: 'yes' })).toEqual(['本科', 'OPT 工作', 'STEM 延期', '工作签证或回国']);
    expect(pathChain({ level: 'ms', after: 'study', next: 'ms' })).toEqual(['硕士', '第二个硕士', '毕业时再选']);
    expect(pathFromTo({ level: 'ms', after: 'study', next: 'phd' })).toEqual(['硕士', '博士']);
    expect(pathFromTo({ level: 'phd', after: 'work', stem: 'no' })).toEqual(['博士', 'OPT']);
  });
  it('继续读书的路线带到爸妈那边；乱写的值不接受', () => {
    const p = { ...DEMO, demo: false, path: { level: 'ms', after: 'study', next: 'phd' } } as const;
    const wire = toWire(buildSnapshot(p, '2026-12-30'));
    expect(wire.w).toBe(1);
    expect(visibleStations(snapshotToProfile(fromWire(wire)!)).map((s) => s.id)).toEqual([1, 2, 3, 4, 9]);
    expect(fromWire({ ...wire, w: 'x' })).toBeNull();
    expect(toWire(buildSnapshot(DEMO, '2026-12-30')).w).toBeUndefined();
  });
  it('继续读书的路线上没有工作那几站；老用户不受影响', () => {
    expect(visibleStations({ ...DEMO, path: { level: 'ug', after: 'study', next: 'ms' } }).map((s) => s.id)).toEqual([1, 2, 3, 4, 9]);
    expect(visibleStations(DEMO).length).toBe(8);
    expect(visibleStations({ ...DEMO, stem: false, path: { level: 'ms', after: 'work' } }).length).toBe(7);
  });
});

describe('出票之后改路线', () => {
  const base = { ...DEMO, demo: false, programEnd: '2027-05-15', current: 5, checked: { '5-0': true }, path: { level: 'ug', after: 'work' } } as const;
  it('从工作改成继续读书：到“毕业后升学”，这一站的勾选清空', () => {
    const r = applyPath(base, { level: 'ug', after: 'study', next: 'ms' }, '2027-03-01');
    expect(r.current).toBe(9);
    expect(r.checked).toEqual({});
    expect(r.path).toEqual({ level: 'ug', after: 'study', next: 'ms' });
  });
  it('从继续读书改回工作：回到工作那条路上的一站', () => {
    const study = { ...base, current: 9, path: { level: 'ms', after: 'study', next: 'phd' } } as const;
    const r = applyPath(study, { level: 'ms', after: 'work', stem: 'no' }, '2027-03-01');
    expect(r.current).toBe(5);
    expect(r.stem).toBe(false);
    expect(visibleStations({ ...study, ...r }).length).toBe(7);
  });
  it('只改层次、站没变：勾选留着', () => {
    const r = applyPath(base, { level: 'ms', after: 'work', stem: 'yes' }, '2027-03-01');
    expect(r.current).toBe(5);
    expect(r.checked).toBeUndefined();
  });
});

import { myTiles, spanParts } from './mine';

describe('首页“我的情况”', () => {
  const base = { ...DEMO, demo: false, programEnd: '2027-05-15', docs: undefined, app: undefined, jobs: undefined, trip: undefined };
  it('永远是三块；没填的显示“还没填”', () => {
    const t = myTiles({ ...base, current: 3 }, '2026-12-30');
    expect(t.map((x) => x.key)).toEqual(['passport', 'travelSig', 'visa']);
    expect(t.every((x) => x.tone === 'empty' && x.value === '还没填')).toBe(true);
  });
  it('申请 OPT 这一站：递交后等了几天、护照、旅行签字', () => {
    const t = myTiles({ ...base, current: 5, app: { kind: 'opt', steps: { filed: '2026-12-07' } }, docs: { passport: '2027-06-02' } }, '2026-12-30');
    expect(t[0]).toMatchObject({ key: 'wait', value: '23', unit: '天', to: 'apply' });
    expect(t[1]).toMatchObject({ key: 'passport', value: '5', unit: '个月', tone: 'hot' });
    expect(t[2].tone).toBe('empty');
  });
  it('OPT 期间：失业天数排第一；快用完变橙色，超过变红', () => {
    const p = { ...base, current: 6, docs: { eadStart: '2026-10-01', eadEnd: '2027-09-30', passport: '2030-01-01' }, jobs: [] };
    const t = myTiles(p, '2026-12-30');
    expect(t.map((x) => x.key)).toEqual(['un', 'ead', 'passport']);
    expect(t[0]).toMatchObject({ value: '90', unit: '/ 90 天', tone: 'hot' });
    expect(myTiles(p, '2027-01-10')[0].tone).toBe('bad');
    expect(myTiles({ ...p, jobs: [{ start: '2026-10-05' }] }, '2026-12-30')[0]).toMatchObject({ value: '4', tone: 'ok', note: '现在有工作，不再累计' });
  });
  it('多少天怎么写', () => {
    expect(spanParts(9)).toEqual({ value: '9', unit: '天' });
    expect(spanParts(154)).toEqual({ value: '5', unit: '个月' });
    expect(spanParts(1200)).toEqual({ value: '3', unit: '年' });
  });
});

describe('递交之后，票不再倒数', () => {
  const base = { ...DEMO, demo: false, programEnd: '2027-05-15', current: 5, i20Issued: '2026-12-21', checked: {} };
  it('没递交：有截止日和“还剩几天”', () => {
    expect(countdownFor(base, 5, '2026-12-30')).not.toBeNull();
    expect(todoChip(base, 5, 1, '2026-12-30')).toBe('还剩 21 天');
  });
  it('勾了那条待办，或填了递交日期：都算已递交', () => {
    const ticked = { ...base, checked: { '5-1': true } };
    const filed = { ...base, app: { kind: 'opt' as const, steps: { filed: '2026-12-07' } } };
    for (const p of [ticked, filed]) {
      expect(hasFiled(p)).toBe(true);
      expect(countdownFor(p, 5, '2026-12-30')).toBeNull();
      expect(todoChip(p, 5, 1, '2026-12-30')).toBeNull();
    }
    expect(hasFiled({ ...base, app: { kind: 'stem' as const, steps: { filed: '2026-12-07' } } })).toBe(false);
  });
});
