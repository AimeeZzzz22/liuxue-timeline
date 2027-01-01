// 带着票走：装进图标、复制粘贴，两边要一模一样；别人的、坏的不认
import { describe, expect, it } from 'vitest';
import { iconUrl, manifestFor, packTicket, unpackTicket } from './carry';
import { DEMO, type Profile } from './store';

const P: Profile = { ...DEMO, demo: false, small: { '3.f2026': '2026-12-17' }, i20Issued: undefined, checked: {}, doneWhen: {}, programEnd: '2028-05-13', current: 3, path: { level: 'ug', after: 'work' }, docs: { passport: '2030-03-01' }, safeNote: '都好，别担心', grad: [{ id: 1, school: '华盛顿大学', program: 'MS', due: '2027-01-15', status: 'todo' }] };

describe('打包和取出来', () => {
  it('原样回来，中文也在', () => {
    const got = unpackTicket(packTicket(P))!;
    expect(got.signed).toBe(false);
    expect(got.profile).toMatchObject(JSON.parse(JSON.stringify(P)));
  });
  it('照片不带，别的都在；登录过的带个记号', () => {
    const got = unpackTicket(packTicket({ ...P, safePhoto: 'x'.repeat(90000), peek: true }, true))!;
    expect(got.profile.safePhoto).toBeUndefined();
    expect(got.profile.peek).toBeUndefined();
    expect(got.signed).toBe(true);
    expect(got.profile.docs).toEqual(P.docs);
  });
  it('混在一段话里也找得到', () => { expect(unpackTicket(`别发给别人。\n${packTicket(P)}\n谢谢`)?.profile.programEnd).toBe('2028-05-13'); });
  it('不是我们的、截断的、改坏的：不认', () => {
    const s = packTicket(P);
    for (const x of ['', 'hello', 'https://example.com', 'LXLX1.', 'LXLX1.abc', s.slice(0, s.length - 40)]) expect(unpackTicket(x)).toBeNull();
  });
  it('搬过来的一定是自己的票，不会变成示例', () => { expect(unpackTicket(packTicket({ ...P, demo: true }))!.profile.demo).toBe(false); });
});

describe('图标里的安装说明', () => {
  const base = 'https://example.github.io/liuxue-timeline/', m = JSON.parse(manifestFor(base, packTicket(P))) as Record<string, unknown> & { icons: { src: string }[] };
  it('点开的网址带着票，而且在 # 后面：不会发给服务器', () => {
    const u = new URL(String(m.start_url));
    expect(u.origin + u.pathname).toBe(base);
    expect(u.search).toBe('');
    expect(u.hash.startsWith('#/t/LXLX1.')).toBe(true);
    expect(unpackTicket(u.hash)!.profile.programEnd).toBe('2028-05-13');
    expect(iconUrl(base, 'LXLX1.x')).toBe(base + '#/t/LXLX1.x');
  });
  it('网址都是写全的：写成短的，iPhone 会当成无效', () => { for (const x of [m.start_url, m.scope, m.id, ...m.icons.map((i) => i.src)]) expect(String(x).startsWith('https://')).toBe(true); });
  it('一张平常的票不长', () => { expect(packTicket(P).length).toBeLessThan(2500); });
});
