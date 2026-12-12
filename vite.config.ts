import { defineConfig } from 'vitest/config';

// base: './' — относительные пути: работает и на GitHub Pages в подпапке,
// и в Telegram Mini App, и в ZIP-архиве для Яндекс Игр.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: true,
    // 0 = никаких картинок, вшитых в JS как base64. Ассеты — отдельными файлами.
    assetsInlineLimit: 0,
  },
  server: { host: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
