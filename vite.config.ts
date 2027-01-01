import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base 用相对路径，这样放在 GitHub Pages 的子目录或任何域名下都能直接打开。
export default defineConfig({
  base: './',
  // 出错时、“隐私和使用说明”最下面都写着是哪一版，问起来对得上
  define: { __BUILD__: JSON.stringify((process.env.GITHUB_SHA ?? 'dev').slice(0, 7)) },
  // 爸妈的手机可能比较旧：代码往旧里转一点，iOS 14 也认得，不然整页是空白。样式不转，和原来一样
  build: { target: ['es2020', 'safari14', 'chrome87'], cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.png'],
      manifest: {
        name: '留学路线 SeaSync',
        short_name: '留学路线',
        description: '孩子和爸妈共用的一条留学时间线',
        lang: 'zh-CN',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F2F5F4',
        theme_color: '#F2F5F4',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      // motion.html 是独立的动效对比页，不能被当成 app 的页面拦截
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'], navigateFallbackDenylist: [/motion\d*\.html/, /home-drafts\.html/] }
    })
  ]
});
