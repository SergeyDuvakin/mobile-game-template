import { expect, test, type Page } from '@playwright/test';
import { MIN_HIT_TARGET_PX } from '../../src/uiTokens';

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

/** FNV-1a по пикселям игрового канваса — детерминированный visual baseline без OS-шрифтов. */
async function canvasPixelHash(page: Page): Promise<string> {
  return page.evaluate(() => {
    const canvas = document.querySelector('#game');
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('нет #game');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('нет 2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) {
      hash ^= data[i]!;
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  });
}

/** Ждём два одинаковых кадра подряд: WebKit может отдать канвас до первой отрисовки. */
async function stableCanvasHash(page: Page): Promise<string> {
  let prev = '';
  for (let i = 0; i < 30; i++) {
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const hash = await canvasPixelHash(page);
    if (hash === prev && hash !== '0') return hash;
    prev = hash;
  }
  throw new Error('pixel-hash канваса не стабилизировался');
}

async function waitMode(page: Page, mode: string, timeout: number): Promise<void> {
  // speed=8 сжимает gameover до ~60 мс — редкий poll Playwright может проскочить окно
  await page.waitForFunction((m) => document.body.dataset.mode === m, mode, { timeout, polling: 16 });
}

async function assertHitTargets(page: Page): Promise<void> {
  const vw = await page.evaluate(() => window.innerWidth);
  const buttons = page.locator('button, [role="button"]');
  const count = await buttons.count();
  for (let i = 0; i < count; i++) {
    const btn = buttons.nth(i);
    if (!(await btn.isVisible())) continue;
    const box = await btn.boundingBox();
    expect(box, 'видимая кнопка должна иметь bounding box').toBeTruthy();
    expect(box!.width).toBeGreaterThanOrEqual(MIN_HIT_TARGET_PX);
    expect(box!.height).toBeGreaterThanOrEqual(MIN_HIT_TARGET_PX);
    expect(box!.x).toBeGreaterThanOrEqual(-0.5);
    expect(box!.x + box!.width).toBeLessThanOrEqual(vw + 0.5);
  }
}

test('полный цикл: title → play → gameover → «Заново» → play → gameover', async ({ page }, info) => {
  const errors = trackErrors(page);
  await page.goto('./?e2e=1&seed=42');
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await expect(body(page)).toHaveAttribute('data-atlas', 'loaded');
  await assertHitTargets(page);
  await page.screenshot({ path: 'test-results/screens/' + info.project.name + '-1-title.png' });

  await page.locator('#btn-play').click();
  await expect(body(page)).toHaveAttribute('data-mode', 'play');
  await assertHitTargets(page);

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
  await expect(page.locator('#btn-restart')).toBeEnabled();
  await assertHitTargets(page);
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
  await waitMode(page, 'gameover', 45_000);
  await waitMode(page, 'play', 10_000);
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
  await expect(page.getByText('📋 Copy Bug / State')).toBeVisible();
});

test('хит-таргеты кнопок ≥ 44px и не вылезают за ширину экрана', async ({ page }) => {
  await page.goto('./?e2e=1&seed=42');
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await assertHitTargets(page);
  await page.locator('#btn-play').click();
  await expect(body(page)).toHaveAttribute('data-mode', 'play');
  await assertHitTargets(page);
  await page.evaluate(() => window.__GAME__!.kill());
  await expect(body(page)).toHaveAttribute('data-mode', 'gameover');
  await expect(page.locator('#btn-restart')).toBeEnabled();
  await assertHitTargets(page);
});

test('visual baseline: канвас title при seed=42 даёт стабильный pixel-hash', async ({ page }) => {
  await page.goto('./?e2e=1&seed=42');
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await expect(body(page)).toHaveAttribute('data-atlas', 'loaded');
  const first = await stableCanvasHash(page);
  await page.reload();
  await expect(body(page)).toHaveAttribute('data-mode', 'title');
  await expect(body(page)).toHaveAttribute('data-atlas', 'loaded');
  const second = await stableCanvasHash(page);
  expect(first).toBe(second);
  expect(first.length).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/screens/visual-title-seed42.png' });
});

test('?grid=1 рисует debug-оверлей, не перехватывая тапы', async ({ page }) => {
  await page.goto('./?e2e=1&grid=1&seed=42');
  await expect(page.locator('#debug-overlay')).toHaveCount(1);
  const pe = await page.locator('#debug-overlay').evaluate((el) => getComputedStyle(el).pointerEvents);
  expect(pe).toBe('none');
  await page.locator('#btn-play').click();
  await expect(body(page)).toHaveAttribute('data-mode', 'play');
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
