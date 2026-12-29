import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages sirve el repo en /KimiGo/; en local, en /.
const base = process.env.BASE_PATH ?? '/';

import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'KimiGo 君語 — tu propia academia de japonés',
        short_name: 'KimiGo',
        description: 'Aprende japonés y kanji grado a grado, como en la escuela japonesa.',
        lang: 'es',
        theme_color: '#F7F5F0',
        background_color: '#F7F5F0',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // la app y los datos ligeros se precachean; el diccionario y los kanji por curso se cachean al usarse
        globPatterns: [
          '**/*.{js,css,html,svg,png,woff2}',
          // todos los datos ligeros (< 1 MB) para que la app funcione sin conexión; los kanji por curso
          // y el motor japonés se cachean al primer uso
          'data/*.json',
          'data/themes/*.json',
          // los kanji por curso van al precache (con su versión): antes se cacheaban «para siempre»
          // al primer uso y el móvil seguía con datos viejos tras actualizar la app
          'data/kanji/*.json',
        ],
        globIgnores: ['vendor/**'],
        // versiones anteriores publicadas aparte para comparar (p. ej. /v060/): no las sirve esta app
        navigateFallbackDenylist: [/\/v\d{3}\//],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.includes('/vendor/kantoro-engine/'),
            handler: 'CacheFirst',
            options: { cacheName: 'kimigo-heavy', expiration: { maxEntries: 60 } },
          },
        ],
      },
    }),
  ],
  build: { target: 'es2022', sourcemap: true },
});
