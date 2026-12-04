import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * CSP для продакшен-сборки. GitHub Pages не даёт задать заголовки, поэтому политика идёт через <meta>.
 * frame-ancestors в <meta> не работает и намеренно не задаётся: Telegram Web открывает Mini App в iframe.
 * В dev-режиме политика не ставится: HMR Vite использует WebSocket и встроенные скрипты.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Разрешён один файл SDK, а не весь telegram.org: путь в CSP сравнивается без строки запроса.
  "script-src 'self' https://telegram.org/js/telegram-web-app.js",
  "style-src 'self'",
  // blob: нужен Phaser: картинки он грузит через XHR и показывает из Blob URL.
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cspMetaPlugin(): Plugin {
  return {
    name: 'ayaz-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  // Относительные пути: сборка работает и в подпапке GitHub Pages, и внутри Telegram.
  base: './',
  plugins: [cspMetaPlugin()],
  build: {
    target: 'es2022',
    // Phaser целиком весит около 1.2 МБ до сжатия, это ожидаемо для игры.
    chunkSizeWarningLimit: 1600,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: [
        'src/core/**',
        'src/sim/**',
        'src/sling/**',
        'src/art/photoLayout.ts',
        'src/config/**',
        'src/locales/**',
      ],
      // services — три строки хранения ссылки, проверяется в браузере.
      exclude: ['**/*.test.ts', 'src/core/services.ts'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
