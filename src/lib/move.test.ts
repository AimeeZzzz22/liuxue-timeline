import { describe, expect, it } from 'vitest';
import { fromCloud, sameProfile, toCloud } from './account';
import { moveTo, parentStations, stateOf, visibleStations } from './progress';
import { buildSnapshot, decodeSnapshot, encodeSnapshot, fromWire, snapshotToProfile, toWire } from './snapshot';
import { DEMO, type Profile } from './store';

const kid: Profile = { ...DEMO, demo: false, programEnd: '2027-05-15', current: 3, i20Issued: undefined, doneWhen: {}, checked: {}, stamps: [], path: { level: 'ug', after: 'work' } };
const go = (p: Profile, id: number): Profile => ({ ...p, ...moveTo(p, id).patch });
const states = (p: Profile) => visibleStations(p).map((s) => stateOf(p, s.id));

describe('换站', () => {
  it('到下一站：只动现在这一站，别的都不碰', () => {
    const p = { ...kid, checked: { '3-0': true } };
    const m = moveTo(p, 4);
    expect(m).toEqual({ patch: { current: 4, took: undefined }, skipped: [] });
    expect(go(p, 4).checked).toEqual({ '3-0': true });
  });
  it('跨过 CPT：没有办过的痕迹，先算跳过，不说“已完成”', () => {
    const m = moveTo(kid, 5);
    expect(m.skipped.map((s) => s.name)).toEqual(['CPT 实习']);
    expect(states(go(kid, 5))).toEqual(['done', 'done', 'done', 'skip', 'now', 'next', 'next', 'next']);
  });
  it('站在 CPT 上再往前：勾过待办或盖过章的算走过，什么都没动过的算跳过', () => {
    const at4 = go(kid, 4);
    expect(stateOf(go(at4, 5), 4)).toBe('skip');
    expect(stateOf(go({ ...at4, checked: { '4-0': true } }, 5), 4)).toBe('done');
    expect(stateOf(go({ ...at4, stamps: [{ station: 4, key: 'offer', date: '2026-12-30' }] }, 5), 4)).toBe('done');
    // 勾了又取消的不算
    expect(stateOf(go({ ...at4, checked: { '4-0': false } }, 5), 4)).toBe('skip');
  });
  it('在“我找到实习了”里办过 CPT、或者勾过材料的，也算走过', () => {
    const intern = (done: Record<string, string>) => ({ ...kid, current: 4, events: { intern: { a: { start: 'tbd' }, on: '2026-12-30', done } } });
    expect(moveTo(intern({ cpt: '2027-01-02' }), 5).skipped).toEqual([]);
    expect(moveTo(intern({ adv: '2027-01-02' }), 5).skipped.map((s) => s.id)).toEqual([4]);
    expect(moveTo({ ...kid, current: 4, checked: { 'doc-4-0': true } }, 5).skipped).toEqual([]);
  });
  it('一次跨到最后：CPT 和 STEM 延期都先算跳过，别的站算走过', () => {
    const m = moveTo(kid, 8);
    expect(m.skipped.map((s) => s.id)).toEqual([4, 7]);
    expect(states(go(kid, 8))).toEqual(['done', 'done', 'done', 'skip', 'done', 'done', 'skip', 'now']);
  });
  it('专业不是 STEM 的路线上没有第 7 站，也就不会记它', () => {
    expect(moveTo({ ...kid, stem: false }, 8).patch.took).toEqual({ 4: false });
  });
  it('往回退：后面的站又变成还没到；再往前走，之前说过的还算数，也不再提示一遍', () => {
    const p = go(go(kid, 5), 3);
    expect(states(p).slice(2, 5)).toEqual(['now', 'next', 'next']);
    expect(moveTo(p, 5).skipped).toEqual([]);
    expect(stateOf(go(p, 5), 4)).toBe('skip');
    const did = { ...go(kid, 5), took: { 4: true } };
    expect(stateOf(go(go(did, 2), 6), 4)).toBe('done');
  });
  it('回到跳过的那一站：它就是现在这一站，记录清掉', () => {
    const p = go(go(kid, 5), 4);
    expect(p.took).toBeUndefined();
    expect(stateOf(p, 4)).toBe('now');
  });
  it('老用户没有记录：和以前一样，走过去的都算已完成', () => {
    expect(states({ ...kid, current: 5 })[3]).toBe('done');
  });
});

describe('跳过的站在爸妈那边', () => {
  it('不出现，步数也跟着少；没跳过时什么都不多发', () => {
    const p = go(kid, 5);
    const wire = toWire(buildSnapshot(p, '2026-12-30'));
    expect(wire.k).toEqual([4]);
    const seen = parentStations(snapshotToProfile(fromWire(JSON.parse(JSON.stringify(wire)))!));
    expect(seen.map((s) => s.id)).toEqual([1, 2, 3, 5, 6, 7, 8]);
    expect(toWire(buildSnapshot(kid, '2026-12-30')).k).toBeUndefined();
    expect(parentStations(snapshotToProfile(buildSnapshot(kid, '2026-12-30'))).length).toBe(8);
  });
  it('离线链接里也一样；孩子自己预览时也一样', () => {
    const p = go(kid, 5);
    expect(parentStations(snapshotToProfile(decodeSnapshot(encodeSnapshot(buildSnapshot(p, '2026-12-30')))!)).length).toBe(7);
    expect(parentStations(p).length).toBe(7);
    // 退回去以后，CPT 又是“还没到”，爸妈那边也重新出现
    expect(parentStations(go(p, 3)).length).toBe(8);
  });
  it('乱写的值整条不要', () => {
    const wire = toWire(buildSnapshot(go(kid, 5), '2026-12-30'));
    for (const k of ['4', [99], [4.5], ['4'], Array(20).fill(4), { 4: false }]) expect(fromWire({ ...wire, k })).toBeNull();
  });
});

describe('跳过的站存进账号', () => {
  it('存上去再取回来还是一样；格式不对的只丢这一项', () => {
    const p = go(kid, 5);
    const back = fromCloud(JSON.parse(JSON.stringify(toCloud(p))))!;
    expect(back.took).toEqual({ 4: false });
    expect(sameProfile(p, back)).toBe(true);
    expect(sameProfile(p, { ...p, took: { 4: true } })).toBe(false);
    expect(fromCloud({ ...toCloud(p), took: 'x' })).toMatchObject({ current: 5, took: undefined });
    // 以前存的那一份没有这一项，不能因此算“不一样”
    expect(sameProfile(kid, fromCloud(JSON.parse(JSON.stringify(toCloud(kid))))!)).toBe(true);
  });
});
