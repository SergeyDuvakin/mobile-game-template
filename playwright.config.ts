import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173/';
const external = Boolean(process.env.BASE_URL);
// Локально можно гонять на системном Chrome: PW_CHANNEL=chrome npm run test:e2e
const channel = process.env.PW_CHANNEL;

const mobile = {
  ...devices['iPhone 11'],
  // iPhone-профиль по умолчанию тянет WebKit; два Chromium-проекта оставляем как были
  defaultBrowserType: 'chromium' as const,
  ...(channel ? { channel } : {}),
};

const webkitMobile = {
  ...devices['iPhone 13'],
  defaultBrowserType: 'webkit' as const,
};

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'iphone11-414x896', use: { ...mobile, viewport: { width: 414, height: 896 }, deviceScaleFactor: 2 } },
    { name: 'iphone-390x844', use: { ...mobile, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } },
    { name: 'iphone13-webkit-390x844', use: { ...webkitMobile, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } },
  ],
  ...(external
    ? {}
    : {
        webServer: {
          command: 'npm run build && npm run preview',
          url: 'http://127.0.0.1:4173/',
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }),
});
