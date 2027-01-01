import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { Guard } from './components/Guard';
import { signedIn } from './lib/account';
import { keepIconFresh, takeFromIcon } from './lib/carry';
import { installNow } from './lib/install';
import { isParentLink } from './lib/parent';
import { fitScreen } from './lib/screen';
import './styles.css';

// 离线缓存：装到主屏幕后，没有网络也能打开；有新版本时自动更新。
registerSW({ immediate: true });

// 从主屏幕的图标第一次打开：票跟着图标过来了，先放好再画界面
takeFromIcon();
if (isParentLink()) {
  // 爸妈打开的是孩子发来的链接。不拿掉安装说明的话，他们放到主屏幕的图标点开是“出票”那一屏，不是孩子的进度
  document.querySelector('link[rel="manifest"]')?.remove();
} else if (installNow().where === 'ios') keepIconFresh(signedIn);

// 量一下屏幕边缘的实际情况（灵动岛、状态栏），再开始画
fitScreen();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>
);
