import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseUrlFlags } from '../../src/debug';
import { PALETTE } from '../../src/render/palette';
import { computeViewport } from '../../src/render/viewport';
import { defaultSave, parseSave, SAVE_VERSION, serializeSave } from '../../src/save';

describe('сохранения', () => {
  it('пусто/мусор → дефолт', () => {
    expect(parseSave(null)).toEqual(defaultSave());
    expect(parseSave('{oops')).toEqual(defaultSave());
    expect(parseSave('42')).toEqual(defaultSave());
  });
  it('миграция v1 → v2', () => {
    expect(parseSave(JSON.stringify({ highScore: 17, muted: true }))).toEqual({ v: SAVE_VERSION, best: 17, muted: true, plays: 0 });
  });
  it('круговой путь и защита от мусорных чисел', () => {
    const d = { ...defaultSave(), best: 9, plays: 3 };
    expect(parseSave(serializeSave(d))).toEqual(d);
    expect(parseSave(JSON.stringify({ v: 2, best: -5, plays: 'x' })).best).toBe(0);
  });
  it('сейв из будущей версии не ломает игру', () => {
    expect(parseSave(JSON.stringify({ v: 99, best: 5 }))).toEqual(defaultSave());
  });
});

describe('URL-флаги', () => {
  it('дефолты', () => {
    expect(parseUrlFlags('')).toEqual({ debug: false, grid: false, e2e: false, bot: false, level: 1, speed: 1, seed: null, platform: null });
  });
  it('парсит и клэмпит', () => {
    const f = parseUrlFlags('?debug=1&grid=1&e2e=1&bot=1&level=500&speed=100&seed=42&platform=yandex');
    expect(f).toEqual({ debug: true, grid: true, e2e: true, bot: true, level: 99, speed: 16, seed: 42, platform: 'yandex' });
  });
});

describe('вьюпорт', () => {
  it('целый масштаб в пикселях устройства (iPhone 11, dpr 2)', () => {
    const vp = computeViewport(414, 896 - 48 - 34, 2, 180, 320);
    expect(Number.isInteger(vp.scale)).toBe(true);
    expect(vp.scale).toBe(4);
    expect(vp.cssWidth).toBeLessThanOrEqual(414);
  });
  it('масштаб не меньше 1', () => {
    expect(computeViewport(50, 50, 1, 180, 320).scale).toBe(1);
  });
});

describe('палитра', () => {
  it('src/render/palette.ts совпадает с tools/art/palette.hex', () => {
    const hex = fs.readFileSync('tools/art/palette.hex', 'utf8').split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean);
    expect(Object.values(PALETTE).map((c) => c.slice(1).toLowerCase())).toEqual(hex);
  });
});
