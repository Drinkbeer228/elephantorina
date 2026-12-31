import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import {
  buildElephantPixelRuns,
  buildWordmarkLayout,
  ELEPHANT_GRID,
  ELEPHANT_GRID_COLS,
  ELEPHANT_GRID_ROWS,
  ELEPHANT_PALETTE,
  ELEPHANT_PIXEL_RUNS,
  renderFullLogoSvg,
  renderIconLogoSvg,
} from './elephantLogoData';

function inspectPngIcon(relPath: string): { width: number; height: number; fillWidthRatio: number } {
  const buf = readFileSync(resolve(process.cwd(), relPath));
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${relPath}: неверная сигнатура PNG`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);

  let off = 8;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (type === 'IDAT') idat.push(buf.subarray(off + 8, off + 8 + len));
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  // Фоновый цвет — верхний левый угол (#F5EFE2)
  const bgR = raw[1]!;
  const bgG = raw[2]!;
  const bgB = raw[3]!;
  let minX = width;
  let maxX = -1;
  for (let y = 0; y < height; y++) {
    const rowOff = y * (stride + 1) + 1;
    for (let x = 0; x < width; x++) {
      const p = rowOff + x * 4;
      if (raw[p] !== bgR || raw[p + 1] !== bgG || raw[p + 2] !== bgB) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  const fillWidthRatio = maxX >= minX ? (maxX - minX + 1) / width : 0;
  return { width, height, fillWidthRatio };
}

test('пиксельная сетка ELEPHANT_GRID имеет ровно 50×42 и использует только символы палитры', () => {
  assert.equal(ELEPHANT_GRID.length, ELEPHANT_GRID_ROWS);
  let nonEmpty = 0;
  for (let y = 0; y < ELEPHANT_GRID.length; y++) {
    const row = ELEPHANT_GRID[y]!;
    assert.equal(row.length, ELEPHANT_GRID_COLS, `строка ${y} имеет ширину ${row.length}`);
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.') continue;
      assert.ok(ch in ELEPHANT_PALETTE, `неизвестный символ "${ch}" в (${x},${y})`);
      nonEmpty++;
    }
  }
  const coveredCells = ELEPHANT_PIXEL_RUNS.reduce((sum, r) => sum + r.w * r.h, 0);
  assert.equal(coveredCells, nonEmpty, 'объединённые прямоугольники должны точно покрывать сетку');
  assert.ok(ELEPHANT_PIXEL_RUNS.length < nonEmpty, 'горизонтальное объединение должно сокращать число <rect>');
});

test('buildElephantPixelRuns объединяет смежные одинаковые пиксели и отвергает неизвестный цвет', () => {
  assert.deepEqual(buildElephantPixelRuns(['..TT.HH'], { T: '#111111', H: '#222222' }), [
    { x: 2, y: 0, w: 2, h: 1, fill: '#111111' },
    { x: 5, y: 0, w: 2, h: 1, fill: '#222222' },
  ]);
  assert.throws(() => buildElephantPixelRuns(['?'], { T: '#111111' }), /Неизвестный символ/);
});

test('buildWordmarkLayout раскладывает все 13 букв ELEPHANTORINA по возрастанию X', () => {
  const layout = buildWordmarkLayout('ELEPHANTORINA');
  assert.equal(layout.glyphs.length, 13);
  assert.equal(layout.glyphs.map((g) => g.char).join(''), 'ELEPHANTORINA');
  for (let i = 1; i < layout.glyphs.length; i++) {
    assert.ok(layout.glyphs[i]!.x > layout.glyphs[i - 1]!.x, 'буквы должны идти строго слева направо');
  }
});

test('SVG-генераторы используют crispEdges и не содержат растровых <img> или base64', () => {
  const full = renderFullLogoSvg('Elephantorina');
  const icon = renderIconLogoSvg({ title: 'Elephantorina' });
  for (const svg of [full, icon]) {
    assert.match(svg, /shape-rendering="crispEdges"/);
    assert.doesNotMatch(svg, /data:image|base64|<image\b/i);
  }
  assert.match(full, /<path\b/);
  assert.doesNotMatch(icon, /<path\b/);
});

test('сгенерированные SVG и PWA PNG-иконки в public/ валидны, крупно заполнены и синхронизированы', () => {
  const logoSvg = readFileSync(resolve(process.cwd(), 'public/logo.svg'), 'utf8');
  const iconSvg = readFileSync(resolve(process.cwd(), 'public/logo-icon.svg'), 'utf8');
  const faviconSvg = readFileSync(resolve(process.cwd(), 'public/favicon.svg'), 'utf8');

  assert.equal(logoSvg, renderFullLogoSvg('Elephantorina'));
  assert.equal(iconSvg, renderIconLogoSvg({ title: 'Elephantorina' }));
  assert.match(faviconSvg, /shape-rendering="crispEdges"/);

  const apple = inspectPngIcon('public/apple-touch-icon.png');
  const i192 = inspectPngIcon('public/icon-192.png');
  const i512 = inspectPngIcon('public/icon-512.png');
  const mask512 = inspectPngIcon('public/icon-maskable-512.png');

  assert.deepEqual({ w: apple.width, h: apple.height }, { w: 180, h: 180 });
  assert.deepEqual({ w: i192.width, h: i192.height }, { w: 192, h: 192 });
  assert.deepEqual({ w: i512.width, h: i512.height }, { w: 512, h: 512 });
  assert.deepEqual({ w: mask512.width, h: mask512.height }, { w: 512, h: 512 });

  // Обычные иконки занимают ~80–89% ширины кадра
  assert.ok(apple.fillWidthRatio >= 0.8 && apple.fillWidthRatio <= 0.9, `apple fill=${apple.fillWidthRatio}`);
  assert.ok(i192.fillWidthRatio >= 0.8 && i192.fillWidthRatio <= 0.9, `192 fill=${i192.fillWidthRatio}`);
  assert.ok(i512.fillWidthRatio >= 0.8 && i512.fillWidthRatio <= 0.9, `512 fill=${i512.fillWidthRatio}`);
  // Maskable-иконка оставляет safe-zone (~65–72% ширины)
  assert.ok(mask512.fillWidthRatio >= 0.65 && mask512.fillWidthRatio <= 0.72, `maskable fill=${mask512.fillWidthRatio}`);

  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8'));
  assert.ok(manifest.icons.some((i: { src: string }) => i.src === 'logo-icon.svg'));
  assert.ok(manifest.icons.some((i: { src: string; sizes?: string }) => i.src === 'icon-192.png' && i.sizes === '192x192'));
  assert.ok(manifest.icons.some((i: { src: string; sizes?: string; purpose?: string }) => i.src === 'icon-512.png' && i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i: { src: string; purpose?: string }) => i.src === 'icon-maskable-512.png' && i.purpose === 'maskable'));
});
