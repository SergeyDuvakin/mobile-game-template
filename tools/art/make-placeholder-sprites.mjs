#!/usr/bin/env node
/**
 * ЗАГЛУШКИ-спрайты шаблона (герой, монетка, камень) + иконки PWA.
 * Пишет PNG-кадры в tools/art/frames/ — ровно так же, как туда ляжет экспорт из Aseprite/PixelLab.
 * В реальной игре этот скрипт удаляется/заменяется настоящим артом: кадры рисуются в редакторе, а не кодом.
 * Цвета берутся ТОЛЬКО из palette.hex (буква → индекс палитры).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const palette = fs.readFileSync(path.join(here, 'palette.hex'), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[0-9a-f]{6}$/i.test(l));
// буква → индекс в palette.hex
const KEY = { k: 0, p: 1, r: 2, o: 3, y: 4, g: 5, G: 6, t: 7, n: 8, b: 9, c: 10, C: 11, w: 12, s: 13, S: 14, d: 15 };

const HERO_TOP = [
  '....kkkk....',
  '..kkbbbbkk..',
  '.kbbbbbbbbk.',
  '.kbwkbbwkbk.',
  'kbbwkbbwkbbk',
  'kbbbbbbbbbbk',
  'kbbbbrrbbbbk',
  'kbbbbbbbbbbk',
  'kcbbbbbbbbck',
  '.kbbbbbbbbk.',
  '.knnbbbbnnk.',
  '..kknnnnkk..',
];
const BLINK = HERO_TOP.map((row, i) => (i === 3 ? '.kbbbbbbbbk.' : i === 4 ? 'kbbkkbbkkbbk' : row));
const LEGS = {
  stand: ['..kk....kk..', '..kk....kk..'],
  runA: ['.kk.....kk..', '.kk......kk.'],
  runB: ['...kk..kk...', '...kk..kk...'],
  tuck: ['...kk..kk...', '............'],
};
const COIN0 = ['..kkkk..', '.kyyyyk.', 'kyywyyyk', 'kyywyyyk', 'kyyyyyyk', 'kyyyyoyk', '.kyyook.', '..kkkk..'];
const COIN1 = ['...kk...', '..kyyk..', '..kwyk..', '..kwyk..', '..kyyk..', '..kyok..', '..kyok..', '...kk...'];
const COIN2 = ['...kk...', '...kk...', '...kk...', '...kk...', '...kk...', '...kk...', '...kk...', '...kk...'];
const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));
const ROCK = [
  '....kkkkk.....',
  '..kkSSSSSkk...',
  '.kSSsSSSSSSk..',
  '.kSsSSSSSSSSk.',
  'kSSSSSSdSSSSSk',
  'kSSSSSdSSSSSSk',
  'kSSSSSSSSSSSSk',
  'kSSdSSSSSSSdSk',
  'kSSSdSSSSSSSSk',
  'kSSSSSSSSSdSSk',
  '.kSSSSSSSSSSk.',
  '.kdSSSSSSSSdk.',
  '..kkddddddkk..',
  '....kkkkkk....',
];

const SPRITES = {
  hero_idle_0: [...HERO_TOP, ...LEGS.stand],
  hero_idle_1: [...BLINK, ...LEGS.stand],
  hero_run_0: [...HERO_TOP, ...LEGS.runA],
  hero_run_1: [...HERO_TOP, ...LEGS.runB],
  hero_jump: [...HERO_TOP, ...LEGS.tuck],
  coin_0: COIN0,
  coin_1: COIN1,
  coin_2: COIN2,
  coin_3: mirror(COIN1),
  rock_0: ROCK,
};

function rgb(hex) {
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function toPng(rows, name) {
  const w = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(name + ': строка ' + i + ' длины ' + r.length + ', ожидалось ' + w);
  });
  const png = new PNG({ width: w, height: rows.length });
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const i = (y * w + x) * 4;
      if (ch === '.') {
        png.data[i + 3] = 0;
        return;
      }
      const idx = KEY[ch];
      if (idx === undefined || !palette[idx]) throw new Error(name + ': неизвестный цвет ' + ch);
      const [r, g, b] = rgb(palette[idx]);
      png.data.set([r, g, b, 255], i);
    }),
  );
  return png;
}

function icon(size, rows) {
  const png = new PNG({ width: size, height: size });
  const [br, bg, bb] = rgb(palette[KEY.n]);
  for (let i = 0; i < size * size; i++) png.data.set([br, bg, bb, 255], i * 4);
  const sprite = toPng(rows, 'icon');
  const scale = Math.floor((size * 0.7) / Math.max(sprite.width, sprite.height));
  const ox = Math.floor((size - sprite.width * scale) / 2);
  const oy = Math.floor((size - sprite.height * scale) / 2);
  for (let y = 0; y < sprite.height * scale; y++)
    for (let x = 0; x < sprite.width * scale; x++) {
      const si = (Math.floor(y / scale) * sprite.width + Math.floor(x / scale)) * 4;
      if (sprite.data[si + 3] === 0) continue;
      const di = ((oy + y) * size + ox + x) * 4;
      png.data.set(sprite.data.subarray(si, si + 4), di);
    }
  return png;
}

const framesDir = path.join(here, 'frames');
fs.mkdirSync(framesDir, { recursive: true });
for (const [name, rows] of Object.entries(SPRITES)) fs.writeFileSync(path.join(framesDir, name + '.png'), PNG.sync.write(toPng(rows, name)));
const iconsDir = path.join(root, 'public/icons');
fs.mkdirSync(iconsDir, { recursive: true });
for (const size of [180, 192, 512]) fs.writeFileSync(path.join(iconsDir, 'icon-' + size + '.png'), PNG.sync.write(icon(size, SPRITES.hero_idle_0)));
console.log('[art] кадры: ' + Object.keys(SPRITES).length + ' → ' + path.relative(root, framesDir) + ', иконки → public/icons');
