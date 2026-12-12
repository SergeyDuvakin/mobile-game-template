import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  return errors;
}

const body = (page: Page) => page.locator('body');
const state = (page: Page) => page.evaluate(() => window.__GAME__!.state());

test('полный цикл: title → play → gameover → «Заново» → play → gameover', async ({ page }, info) => {
  const errors = trackErrors(page);
  await page.goto('./?e2e=1&seed=42');
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await expect(body(page)).toHaveAttribute('data-atlas', 'loaded');
  await page.screenshot({ path: 'test-results/screens/' + info.project.name + '-1-title.png' });

  await page.locator('#btn-play').click();
  await expect(body(page)).toHaveAttribute('data-mode', 'play');

  // настоящий ввод: тап по центру канваса = прыжок, удержание справа = бег
  const box = (await page.locator('#game').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(async () => (await state(page)).heroY).toBeLessThan(288);
  const x0 = (await state(page)).heroX;
  await page.evaluate(() => window.__GAME__!.hold('right', true));
  await expect.poll(async () => (await state(page)).heroX).toBeGreaterThan(x0 + 10);
  await page.evaluate(() => window.__GAME__!.hold('right', false));
  await page.screenshot({ path: 'test-results/screens/' + info.project.name + '-2-play.png' });

  await page.evaluate(() => window.__GAME__!.kill());
  await expect(body(page)).toHaveAttribute('data-mode', 'gameover');
  await expect(page.locator('#screen-gameover')).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/' + info.project.name + '-3-gameover.png' });

  await page.locator('#btn-restart').click(); // кнопка активируется через restartDelayTicks
  await expect(body(page)).toHaveAttribute('data-mode', 'play');
  const s = await state(page);
  expect(s.score).toBe(0);
  expect(s.lives).toBe(3);

  await page.evaluate(() => window.__GAME__!.kill());
  await expect(body(page)).toHaveAttribute('data-mode', 'gameover');
  expect(errors).toEqual([]);
});

test('без читов: игра реально проигрывается (x8 скорость, герой стоит)', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./?e2e=1&seed=7&speed=8');
  await page.locator('#btn-play').click();
  await expect(body(page)).toHaveAttribute('data-mode', 'play');
  await expect(body(page)).toHaveAttribute('data-mode', 'gameover', { timeout: 45_000 });
  expect(errors).toEqual([]);
});

test('бот-проходилка ?bot=1 играет сама: «прошёл → Заново → прошёл»', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./?e2e=1&bot=1&seed=3&speed=8&level=8');
  await expect(body(page)).toHaveAttribute('data-mode', 'play');
  await expect(body(page)).toHaveAttribute('data-mode', 'gameover', { timeout: 45_000 });
  await expect(body(page)).toHaveAttribute('data-mode', 'play', { timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('канвас пиксель-чёткий, целый масштаб и влезает в экран', async ({ page }) => {
  await page.goto('./?e2e=1');
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    const r = c.getBoundingClientRect();
    return { w: c.width, h: c.height, cssW: r.width, cssH: r.height, smooth: c.getContext('2d')!.imageSmoothingEnabled, vw: innerWidth, vh: innerHeight };
  });
  expect(info.smooth).toBe(false);
  expect(info.w % 180).toBe(0);
  expect(info.h % 320).toBe(0);
  expect(info.cssW).toBeLessThanOrEqual(info.vw);
  expect(info.cssH).toBeLessThanOrEqual(info.vh);
  expect(info.cssH).toBeGreaterThan(info.vh * 0.5);
});

test('панель тюнинга только по ?debug=1', async ({ page }) => {
  await page.goto('./');
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await expect(page.locator('.lil-gui')).toHaveCount(0);
  const hasApi = await page.evaluate(() => Boolean(window.__GAME__));
  expect(hasApi).toBe(false);

  await page.goto('./?debug=1');
  await expect(page.locator('.lil-gui').first()).toBeVisible();
  await expect(page.getByText('📋 Copy JSON')).toBeVisible();
});

test('mute сохраняется между перезапусками', async ({ page }) => {
  await page.goto('./?e2e=1');
  await expect(page.locator('#btn-mute')).toHaveText('🔊');
  await page.locator('#btn-mute').click();
  await expect(page.locator('#btn-mute')).toHaveText('🔇');
  await page.reload();
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await expect(page.locator('#btn-mute')).toHaveText('🔇');
});
