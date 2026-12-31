import { describe, expect, it } from 'vitest';
import { authMessage, cleanName, nameOk, decide, fromCloud, looksLikeEmail, sameProfile, stable, toCloud } from './account';
import { DEMO, type Profile } from './store';

const own: Profile = { ...DEMO, demo: false, i20Issued: undefined, doneWhen: {}, checked: { '1-0': true }, programEnd: '2027-05-15', current: 3 };

describe('账号：两份资料怎么比', () => {
  it('键的顺序不一样也算一样', () => {
    expect(stable({ a: 1, b: { c: 2, d: [1, 2] } })).toBe(stable({ b: { d: [1, 2], c: 2 }, a: 1 }));
  });
  it('声音开关和“先看看示例”不算差别', () => {
    expect(sameProfile(own, { ...own, sound: !own.sound, peek: true })).toBe(true);
  });
  it('勾了一项待办就算不一样', () => {
    expect(sameProfile(own, { ...own, checked: { ...own.checked, '1-1': true } })).toBe(false);
  });
  it('存上去再取回来，还是同一份', () => {
    const back = fromCloud(JSON.parse(JSON.stringify(toCloud(own))));
    expect(back).not.toBeNull();
    expect(sameProfile(own, back!)).toBe(true);
  });
});

describe('账号：从账号里取回来的内容要先检查', () => {
  it('不是一份资料的东西不要', () => {
    expect(fromCloud(null)).toBeNull();
    expect(fromCloud([1])).toBeNull();
    expect(fromCloud({ school: 'uiuc' })).toBeNull();
    expect(fromCloud({ school: 'uiuc', programEnd: '2027-05-15', current: 3, stamps: 'x' })).toBeNull();
  });
  it('取回来的一定不是示例，也不会带上示例里的日期', () => {
    const p = fromCloud({ school: 'uiuc', programEnd: '2027-05-15', current: 3, demo: true })!;
    expect(p.demo).toBe(false);
    expect(p.i20Issued).toBeUndefined();
    expect(p.doneWhen).toEqual({});
  });
});

describe('账号：手机上一份、账号里一份，该怎么办', () => {
  const remote = { data: { ...own, current: 4 }, at: 't2' };
  it('账号里是空的：手机上有自己的内容就存上去，还是示例就什么都不做', () => {
    expect(decide(own, null, { dirty: false })).toBe('push');
    expect(decide(DEMO, null, { dirty: false })).toBe('none');
  });
  it('手机上还是示例：直接用账号里的', () => {
    expect(decide(DEMO, remote, { dirty: false })).toBe('adopt');
  });
  it('账号里的没变：手机上改过就存，没改过就不动', () => {
    expect(decide(own, remote, { at: 't2', dirty: true })).toBe('push');
    expect(decide(own, remote, { at: 't2', dirty: false })).toBe('synced');
  });
  it('账号里的在别的手机上改过，这台没改过：用账号里的', () => {
    expect(decide(own, remote, { at: 't1', dirty: false })).toBe('adopt');
  });
  it('两边都改过：请人来选，不自动盖掉任何一边', () => {
    expect(decide(own, remote, { at: 't1', dirty: true })).toBe('conflict');
  });
  it('这台手机第一次登录，两边都有内容而且不一样：请人来选', () => {
    expect(decide(own, remote, { dirty: false })).toBe('conflict');
  });
  it('两边内容其实一样：不用选', () => {
    expect(decide(own, { data: { ...own }, at: 't9' }, { dirty: true })).toBe('synced');
  });
});

describe('账号：登录注册的提示', () => {
  it('常见的几种情况有各自的说法', () => {
    expect(authMessage(400, { error_code: 'invalid_credentials' })).toContain('邮箱或密码不对');
    expect(authMessage(422, { error_code: 'user_already_exists' })).toContain('直接登录');
    expect(authMessage(422, { error_code: 'weak_password' })).toContain('至少 8 位');
    expect(authMessage(429, {})).toContain('过几分钟');
    expect(authMessage(400, { error_code: 'email_address_not_authorized' })).toContain('还没在服务器上打开');
    expect(authMessage(400, { error_code: 'email_not_confirmed' })).toContain('还没在服务器上打开');
    expect(authMessage(500, null)).toContain('稍后再试');
  });
  it('邮箱格式的粗检查', () => {
    expect(looksLikeEmail('a@b.co')).toBe(true);
    expect(looksLikeEmail('a@b')).toBe(false);
    expect(looksLikeEmail('a b@c.com')).toBe(false);
  });
  it('用户名：去掉两头空格，至少 2 个字，最多 20 个', () => {
    expect(nameOk(' a ')).toBe(false);
    expect(nameOk('小米')).toBe(true);
    expect(cleanName('  Aimee   Z  ')).toBe('Aimee Z');
    expect(cleanName('x'.repeat(40)).length).toBe(20);
  });
});
