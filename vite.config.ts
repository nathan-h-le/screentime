import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages phục vụ app ở /screentime/. Đổi BASE=/ nếu host ở tên miền riêng (Firebase Hosting, Cloudflare).
const base = process.env.BASE ?? '/screentime/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], navigateFallbackDenylist: [/^\/__/] },
      manifest: {
        name: 'ScreenTime — thời gian sử dụng',
        short_name: 'ScreenTime',
        description: 'Lưu và xem lịch sử thời gian dùng từng app trên iPhone.',
        lang: 'vi',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        background_color: '#eef3fd',
        theme_color: '#eef3fd',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
