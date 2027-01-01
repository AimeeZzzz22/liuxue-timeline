// 在哪里打开的，教哪几步
import { describe, expect, it } from 'vitest';
import { howTo, whereOf, type Env } from './install';

const e = (ua: string, more: Partial<Env> = {}): Env => ({ ua, standalone: false, touch: 5, lang: 'zh-CN', ...more });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const UA = {
  safari27: `${IPHONE} Version/27.2 Mobile/15E148 Safari/604.1`, safari18: `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, chromeIos: `${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
  wxIos: `${IPHONE} Mobile/15E148 MicroMessenger/8.0.60(0x18003c2f) NetType/WIFI Language/zh_CN`, wxDroid: 'Mozilla/5.0 (Linux; Android 15; 2211133C Build/x; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36 MicroMessenger/8.0.60 WeChat/arm64',
  wxPc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 MicroMessenger/7.0.20 WindowsWechat', groupme: `${IPHONE} Mobile/15E148`, qq: `${IPHONE} Mobile/15E148 QQ/9.1.0 Safari/604.1`,
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15', droid: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36',
  droidWv: 'Mozilla/5.0 (Linux; Android 15; SM-S921U; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0 Mobile Safari/537.36', mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36'
};

describe('在哪里打开的', () => {
  it.each([['safari27', 'ios'], ['safari18', 'ios'], ['chromeIos', 'ios'], ['wxIos', 'wechat'], ['wxDroid', 'wechat'], ['groupme', 'inapp'], ['qq', 'inapp'], ['droid', 'android'], ['droidWv', 'inapp']] as const)('%s', (k, w) => expect(whereOf(e(UA[k]))).toBe(w));
  it('iPad 说自己是 Mac，靠能不能摸来分', () => { expect(whereOf(e(UA.ipad))).toBe('ios'); expect(whereOf(e(UA.ipad, { touch: 0 }))).toBe('desktop'); });
  it('电脑、电脑上的微信：不教', () => { expect(whereOf(e(UA.mac, { touch: 0 }))).toBe('desktop'); expect(whereOf(e(UA.wxPc, { touch: 0 }))).toBe('desktop'); });
  it('从图标打开的，不管是什么手机都不教', () => { for (const k of Object.values(UA)) expect(whereOf(e(k, { standalone: true }))).toBe('app'); });
});

describe('教哪几步', () => {
  const t = (x: Env) => howTo(x).map((s) => s.t + (s.d ?? '')).join('|');
  it('新的 Safari 先点 ···，老的直接点共享', () => { expect(t(e(UA.safari27))).toContain('点底下的 ···，再点“共享”'); expect(t(e(UA.safari18))).toContain('点底下中间的“共享”图标'); expect(t(e(UA.safari18))).not.toContain('···'); });
  it('手机是英文的，写英文按钮', () => { const x = t(e(UA.safari27, { lang: 'en-US' })); expect(x).toContain('“Share”'); expect(x).toContain('“Add to Home Screen”'); expect(x).toContain('“Add”'); expect(x).not.toContain('共享'); });
  it('iPad 在右上角，Chrome 在地址栏旁边', () => { expect(t(e(UA.ipad))).toContain('右上角的“共享”'); expect(t(e(UA.chromeIos))).toContain('地址栏旁边'); });
  it('微信里：带上票以后，换到浏览器、搬过来', () => { expect(howTo(e(UA.wxIos)).map((s) => s.icon)).toEqual(['dots', 'carry']); });
  it('步数：浏览器里三步，微信和别的 app 里两步', () => { for (const k of Object.values(UA)) { const w = whereOf(e(k)); expect(howTo(e(k)).length).toBe(w === 'wechat' || w === 'inapp' ? 2 : 3); } });
});
