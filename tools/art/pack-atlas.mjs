#!/usr/bin/env node
/**
 * Сборщик атласа: PNG-кадры из папки → atlas.png + atlas.json + manifest.json.
 * Без нативных зависимостей (только pngjs). Никакого base64 в JS.
 *
 *   node tools/art/pack-atlas.mjs [--in tools/art/frames] [--out public/assets] [--name atlas] [--padding 1] [--strict]
 *
 * - Имена кадров = путь файла без .png (подпапки через "_"): hero/run_0.png → hero_run_0
 * - Анимации собираются автоматически по суффиксу _N: hero_run_0, hero_run_1 → animations.hero_run
 * - Проверка палитры: каждый непрозрачный пиксель должен быть из palette.hex, альфа только 0 или 255.
 *   По умолчанию — предупреждение, с --strict — ошибка (для CI).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def;
};
const inDir = path.resolve(root, opt('in', 'tools/art/frames'));
const outDir = path.resolve(root, opt('out', 'public/assets'));
const atlasName = opt('name', 'atlas');
const padding = Number(opt('padding', '1'));
const strict = args.includes('--strict');
const palettePath = path.resolve(root, opt('palette', 'tools/art/palette.hex'));

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.toLowerCase().endsWith('.png') ? [p] : [];
  });
}

if (!fs.existsSync(inDir)) {
  console.error('[pack] нет папки ' + inDir + ' (сначала npm run art:placeholders или экспорт из Aseprite)');
  process.exit(1);
}
const palette = new Set(
  fs.readFileSync(palettePath, 'utf8').split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => /^[0-9a-f]{6}$/.test(l)),
);
const sprites = walk(inDir)
  .map((file) => {
    const name = path.relative(inDir, file).replace(/\.png$/i, '').split(path.sep).join('_');
    return { name, png: PNG.sync.read(fs.readFileSync(file)) };
  })
  .sort((a, b) => b.png.height - a.png.height || a.name.localeCompare(b.name));
if (sprites.length === 0) {
  console.error('[pack] в ' + inDir + ' нет PNG');
  process.exit(1);
}

// Проверка палитры и пиксельной сетки
const offenders = [];
for (const s of sprites) {
  const bad = new Set();
  const d = s.png.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 0) continue;
    if (a !== 255) bad.add('alpha=' + a);
    const hex = [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    if (!palette.has(hex)) bad.add('#' + hex);
  }
  if (bad.size) offenders.push(s.name + ': ' + [...bad].slice(0, 6).join(', ') + (bad.size > 6 ? ' …' : ''));
}
if (offenders.length) {
  const msg = '[pack] пиксели вне палитры/полупрозрачные:\n  ' + offenders.join('\n  ');
  if (strict) {
    console.error(msg);
    process.exit(1);
  }
  console.warn(msg);
}

// Shelf-упаковка
const pow2 = (n) => 2 ** Math.ceil(Math.log2(Math.max(1, n)));
const area = sprites.reduce((a, s) => a + (s.png.width + padding * 2) * (s.png.height + padding * 2), 0);
const maxW = Math.max(...sprites.map((s) => s.png.width + padding * 2));
const width = Math.max(64, pow2(Math.max(maxW, Math.ceil(Math.sqrt(area) * 1.15))));
let x = 0;
let y = 0;
let shelfH = 0;
const frames = {};
for (const s of sprites) {
  const w = s.png.width + padding * 2;
  const h = s.png.height + padding * 2;
  if (x + w > width) {
    x = 0;
    y += shelfH;
    shelfH = 0;
  }
  frames[s.name] = { x: x + padding, y: y + padding, w: s.png.width, h: s.png.height };
  x += w;
  shelfH = Math.max(shelfH, h);
}
const height = pow2(y + shelfH);
const atlas = new PNG({ width, height });
atlas.data.fill(0);
for (const s of sprites) {
  const f = frames[s.name];
  PNG.bitblt(s.png, atlas, 0, 0, f.w, f.h, f.x, f.y);
}

// Анимации по суффиксу _N
const animations = {};
for (const name of Object.keys(frames).sort()) {
  const m = /^(.*)_(\d+)$/.exec(name);
  if (!m) continue;
  (animations[m[1]] ??= []).push({ i: Number(m[2]), name });
}
for (const k of Object.keys(animations)) animations[k] = animations[k].sort((a, b) => a.i - b.i).map((e) => e.name);

const sortedFrames = Object.fromEntries(Object.keys(frames).sort().map((k) => [k, frames[k]]));
const pngBuf = PNG.sync.write(atlas);
const data = {
  frames: sortedFrames,
  animations,
  meta: { image: atlasName + '.png', size: { w: width, h: height }, padding, palette: path.relative(root, palettePath).split(path.sep).join('/'), generatedBy: 'tools/art/pack-atlas.mjs' },
};
const json = JSON.stringify(data, null, 2) + '\n';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, atlasName + '.png'), pngBuf);
fs.writeFileSync(path.join(outDir, atlasName + '.json'), json);

const manifestPath = path.join(outDir, 'manifest.json');
let manifest = { version: '', atlases: [] };
if (fs.existsSync(manifestPath)) manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.atlases = manifest.atlases.filter((a) => a.name !== atlasName);
manifest.atlases.push({ name: atlasName, image: atlasName + '.png', data: atlasName + '.json' });
manifest.atlases.sort((a, b) => a.name.localeCompare(b.name));
const hash = crypto.createHash('sha1');
for (const a of manifest.atlases) {
  for (const f of [a.image, a.data]) {
    const p = path.join(outDir, f);
    if (fs.existsSync(p)) hash.update(fs.readFileSync(p));
  }
}
manifest.version = hash.digest('hex').slice(0, 10);
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log('[pack] ' + sprites.length + ' кадров → ' + path.relative(root, outDir) + '/' + atlasName + '.png (' + width + '×' + height + '), анимаций: ' + Object.keys(animations).length + ', manifest v' + manifest.version);
