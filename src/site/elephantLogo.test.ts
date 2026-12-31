import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

function readPngDimensions(relPath: string): { width: number; height: number } {
  const buf = readFileSync(resolve(process.cwd(), relPath));
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${relPath}: неверная сигнатура PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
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

test('сгенерированные SVG и PWA PNG-иконки в public/ валидны и синхронизированы', () => {
  const logoSvg = readFileSync(resolve(process.cwd(), 'public/logo.svg'), 'utf8');
  const iconSvg = readFileSync(resolve(process.cwd(), 'public/logo-icon.svg'), 'utf8');
  const faviconSvg = readFileSync(resolve(process.cwd(), 'public/favicon.svg'), 'utf8');

  assert.equal(logoSvg, renderFullLogoSvg('Elephantorina'));
  assert.equal(iconSvg, renderIconLogoSvg({ title: 'Elephantorina' }));
  assert.match(faviconSvg, /shape-rendering="crispEdges"/);

  assert.deepEqual(readPngDimensions('public/apple-touch-icon.png'), { width: 180, height: 180 });
  assert.deepEqual(readPngDimensions('public/icon-192.png'), { width: 192, height: 192 });
  assert.deepEqual(readPngDimensions('public/icon-512.png'), { width: 512, height: 512 });
  assert.deepEqual(readPngDimensions('public/icon-maskable-512.png'), { width: 512, height: 512 });

  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8'));
  assert.ok(manifest.icons.some((i: { src: string }) => i.src === 'logo-icon.svg'));
  assert.ok(manifest.icons.some((i: { src: string; purpose?: string }) => i.src === 'icon-maskable-512.png' && i.purpose === 'maskable'));
});
