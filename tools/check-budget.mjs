#!/usr/bin/env node
/**
 * Bundle Budget Gate: dist/ целиком и gzip JS.
 * Лимиты — потолок шаблона для мобильной HTML5-игры на iPhone 11.
 *   npm run build && npm run check:budget
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DIST_MAX_BYTES = 2 * 1024 * 1024;
const JS_GZIP_MAX_BYTES = 150 * 1024;
/** Lazy-чанк lil-gui: имя файла, основной бандл эти строки не использует как маркер. */
const isDebugChunk = (file) => path.basename(file).includes('lil-gui');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('[budget] нет dist/index.html — сначала npm run build');
  process.exit(1);
}

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });

const files = walk(dist);
const total = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
const jsFiles = files.filter((file) => file.endsWith('.js'));

let gzipJs = 0;
let gzipDebug = 0;
const rows = [];
for (const file of jsFiles) {
  const raw = fs.readFileSync(file);
  const gz = zlib.gzipSync(raw, { level: 9 }).length;
  const debug = isDebugChunk(file);
  if (debug) gzipDebug += gz;
  else gzipJs += gz;
  rows.push({ file: path.relative(dist, file), raw: raw.length, gzip: gz, debug });
}

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log('[budget] dist total: ' + kb(total) + ' / лимит ' + kb(DIST_MAX_BYTES));
console.log('[budget] gzip JS (без lazy debug): ' + kb(gzipJs) + ' / лимит ' + kb(JS_GZIP_MAX_BYTES));
if (gzipDebug) console.log('[budget] gzip lazy debug chunk (lil-gui): ' + kb(gzipDebug) + ' — в лимит JS не входит');
for (const row of rows) {
  console.log('  ' + row.file + '  raw ' + kb(row.raw) + '  gzip ' + kb(row.gzip) + (row.debug ? '  [debug]' : ''));
}

let failed = false;
if (total > DIST_MAX_BYTES) {
  console.error('[budget] FAIL: dist/ весит ' + kb(total) + ', потолок ' + kb(DIST_MAX_BYTES) + '. Ужмите ассеты или код.');
  failed = true;
}
if (gzipJs > JS_GZIP_MAX_BYTES) {
  console.error('[budget] FAIL: gzip JS ' + kb(gzipJs) + ', потолок ' + kb(JS_GZIP_MAX_BYTES) + ' (lazy debug исключён).');
  failed = true;
}
if (failed) process.exit(1);
console.log('[budget] OK');
