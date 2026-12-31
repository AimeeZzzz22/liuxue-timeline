// 屏幕边缘：刘海 / 灵动岛、底部横条。
// iPhone 上"加到主屏幕"的 app，不同系统版本对页面该从哪里开始、有多高，说法不一致（WebKit 有几个还没修的问题），
// 所以这里不只相信 CSS 给的数，而是量一下实际情况：
//   页面已经顶到屏幕最上面，系统却说"顶上不用留空" → 自己留出状态栏的高度，内容才不会被灵动岛挡住。
const isIOS = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = (): boolean => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

const FOG_EXTRA = 24;

function envTop(): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const n = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return n;
}

export interface ScreenInfo { ios: boolean; standalone: boolean; screenH: number; innerH: number; viewH: number; envTop: number; usedTop: number; landscape: boolean }

export function measure(): ScreenInfo {
  const landscape = window.innerWidth > window.innerHeight;
  const top = envTop();
  const screenH = landscape ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
  const innerH = window.innerHeight;
  let used = top;
  // 竖着、装在主屏幕上、页面和屏幕一样高（也就是盖到了状态栏下面），系统却没给顶部留空：按带灵动岛的状态栏高度留
  if (isIOS() && standalone() && !landscape && top < 20 && innerH >= screenH - 2) used = screenH >= 812 ? 54 : 20;
  // 新版 iOS 会在主屏幕 app 的最上面画一层自己的模糊渐变，比状态栏还往下多出一截（实测截图里到 90pt 左右才散完），
  // 标题正好落在里面会发虚。这层是系统画的，去不掉，所以竖屏时把内容再往下让 FOG_EXTRA。
  if (isIOS() && standalone() && !landscape) used += FOG_EXTRA;
  return { ios: isIOS(), standalone: standalone(), screenH, innerH, viewH: Math.round(window.visualViewport?.height ?? innerH), envTop: top, usedTop: used, landscape };
}

export function fitScreen(): void {
  const apply = () => {
    const m = measure();
    const el = document.documentElement.style;
    if (m.usedTop !== m.envTop) el.setProperty('--safe-top', m.usedTop + 'px'); else el.removeProperty('--safe-top');
  };
  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', () => setTimeout(apply, 300));
}

/** 给"关于"页最下面那行小字用：出问题时截个图，就知道这台手机上的实际情况 */
export function screenLine(): string {
  const m = measure();
  return `${m.ios ? 'iOS' : '其他'} · ${m.standalone ? '主屏幕' : '浏览器'} · 屏 ${m.screenH} 页 ${m.innerH} 视 ${m.viewH} · 顶 ${m.envTop}/${m.usedTop}`;
}
