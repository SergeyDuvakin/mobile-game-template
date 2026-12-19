/**
 * Отладка и тест-хуки.
 * - ?debug=1 — живая панель тюнинга (lil-gui грузится лениво, обычным игрокам не мешает)
 * - ?grid=1 — debug-оверлей (сетка, хитбоксы, FPS)
 * - ?e2e=1 — window.__GAME__ для Playwright
 * - ?level=N ?speed=X ?seed=N ?bot=1 ?platform=telegram|yandex|web
 */
import type { GameConfig } from './config';

export interface UrlFlags {
  debug: boolean;
  grid: boolean;
  e2e: boolean;
  bot: boolean;
  level: number;
  speed: number;
  seed: number | null;
  platform: 'telegram' | 'yandex' | 'web' | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function parseUrlFlags(search: string): UrlFlags {
  const p = new URLSearchParams(search);
  const on = (k: string) => p.get(k) === '1' || p.get(k) === 'true';
  const level = Number(p.get('level'));
  const speed = Number(p.get('speed'));
  const seedRaw = p.get('seed');
  const seed = seedRaw !== null && seedRaw !== '' && Number.isFinite(Number(seedRaw)) ? Math.floor(Number(seedRaw)) >>> 0 : null;
  const plat = p.get('platform');
  return {
    debug: on('debug'),
    grid: on('grid'),
    e2e: on('e2e'),
    bot: on('bot'),
    level: Number.isFinite(level) && level >= 1 ? clamp(Math.floor(level), 1, 99) : 1,
    speed: Number.isFinite(speed) && speed > 0 ? clamp(speed, 0.1, 16) : 1,
    seed,
    platform: plat === 'telegram' || plat === 'yandex' || plat === 'web' ? plat : null,
  };
}

/** API для Playwright и ручной отладки из консоли Safari. */
export interface GameDebugApi {
  version: string;
  state(): { mode: string; tick: number; score: number; lives: number; level: number; items: number; heroX: number; heroY: number };
  press(a: 'jump' | 'start'): void;
  hold(a: 'left' | 'right', on: boolean): void;
  setBot(on: boolean): void;
  kill(): void;
  config: GameConfig;
}

declare global {
  interface Window {
    __GAME__?: GameDebugApi;
  }
}

export function exposeGameApi(api: GameDebugApi): void {
  window.__GAME__ = api;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

type Folder = { add(obj: object, key: string, min?: number, max?: number, step?: number): { name(n: string): unknown }; addFolder(title: string): Folder; close(): unknown };

function addControls(folder: Folder, obj: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'number') {
      const max = value === 0 ? 1 : Math.abs(value) * 3;
      const step = Number.isInteger(value) && Math.abs(value) >= 1 ? 1 : 0.01;
      folder.add(obj, key, value < 0 ? -max : 0, max, step);
    } else if (typeof value === 'boolean') {
      folder.add(obj, key);
    } else if (value && typeof value === 'object') {
      addControls(folder.addFolder(key), value as Record<string, unknown>);
    }
  }
}

export interface DebugPanelHooks {
  copyBugReport(): string;
  gridOn: boolean;
  setGrid(on: boolean): void;
}

/** Живая панель тюнинга: крутите числа на телефоне → «Copy JSON» → отдайте агенту в src/config.ts */
export async function mountDebugPanel(cfg: GameConfig, defaults: GameConfig, hooks?: DebugPanelHooks): Promise<void> {
  const { default: GUI } = await import('lil-gui');
  const gui = new GUI({ title: 'Тюнинг (?debug=1)', width: 260 });
  addControls(gui as unknown as Folder, cfg as unknown as Record<string, unknown>);
  for (const f of gui.folders) f.close();
  const flash = (ok: boolean) => {
    gui.title(ok ? 'Скопировано ✓' : 'Не скопировалось ✗');
    setTimeout(() => gui.title('Тюнинг (?debug=1)'), 1500);
  };
  const actions = {
    copyJson: async () => {
      flash(await copyText(JSON.stringify(cfg, null, 2)));
    },
    copyBug: async () => {
      const payload = hooks?.copyBugReport() ?? JSON.stringify({ config: cfg });
      flash(await copyText(payload));
    },
    reset: () => {
      const fresh = JSON.parse(JSON.stringify(defaults)) as Record<string, Record<string, unknown>>;
      const target = cfg as unknown as Record<string, Record<string, unknown>>;
      for (const k of Object.keys(fresh)) Object.assign(target[k] ?? {}, fresh[k]);
      gui.controllersRecursive().forEach((c) => c.updateDisplay());
    },
  };
  gui.add(actions, 'copyJson').name('📋 Copy JSON');
  gui.add(actions, 'copyBug').name('📋 Copy Bug / State');
  gui.add(actions, 'reset').name('↺ Сбросить');
  if (hooks) {
    const grid = { on: hooks.gridOn };
    gui.add(grid, 'on').name('Сетка / хитбоксы').onChange((v: boolean) => hooks.setGrid(v));
  }
}
