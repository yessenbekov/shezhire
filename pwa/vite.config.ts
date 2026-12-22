import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const icon = (src: string, sizes: string, purpose: 'any' | 'maskable' = 'any') => ({ src, sizes, type: 'image/png', purpose });

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    VitePWA({
      // The user decides when to reload: a new version shows a toast instead of replacing the page mid-work.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'boot.js'],
      manifest: {
        id: '/',
        name: 'Шежіре',
        short_name: 'Шежіре',
        description: 'Ат тегінің кітабы. Книга родословных лошадей.',
        lang: 'kk',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B1113',
        theme_color: '#0B1113',
        categories: ['productivity', 'utilities'],
        icons: [
          icon('/icons/icon-192.png', '192x192'),
          icon('/icons/icon-512.png', '512x512'),
          icon('/icons/maskable-512.png', '512x512', 'maskable'),
        ],
        shortcuts: [
          { name: 'Жылқы қосу / Добавить лошадь', short_name: 'Добавить', url: '/horse/new', icons: [icon('/icons/icon-192.png', '192x192')] },
          { name: 'Іздеу / Поиск', short_name: 'Поиск', url: '/search', icons: [icon('/icons/icon-192.png', '192x192')] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Horse photos never change at the same URL, so serve them from the cache first.
            urlPattern: ({ url }) => url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/public/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'horse-photos',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: { target: 'es2022', sourcemap: false },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
