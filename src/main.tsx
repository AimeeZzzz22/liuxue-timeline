import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { fitScreen } from './lib/screen';
import './styles.css';

// 离线缓存：装到主屏幕后，没有网络也能打开；有新版本时自动更新。
registerSW({ immediate: true });

// 量一下屏幕边缘的实际情况（灵动岛、状态栏），再开始画
fitScreen();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
