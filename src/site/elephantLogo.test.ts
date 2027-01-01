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
import {
  renderCompactFullLogoSvg,
  renderCompactIconLogoSvg,
} from '../../scripts/generate-brand-assets';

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

function verifySvgHeadGridMatchesSource(svg: string, label: string): void {
  const headMatch = /<g transform="translate\(\d+,\d+\) scale\(\d+\)" shape-rendering="crispEdges">([\s\S]*?)<\/g>/.exec(svg);
  assert.ok(headMatch, `${label}: отсутствует группа головы с crispEdges`);
  const hexToKey = new Map<string, string>(
    Object.entries(ELEPHANT_PALETTE).map(([k, hex]) => [hex.toUpperCase(), k]),
  );
  const grid: string[][] = Array.from({ length: ELEPHANT_GRID_ROWS }, () =>
    Array.from({ length: ELEPHANT_GRID_COLS }, () => '.'),
  );
  const pathRe = /<path fill="(#[0-9A-Fa-f]{6})" d="([^"]+)"\/>/g;
  let pathCount = 0;
  let m: RegExpExecArray | null;
  while ((m = pathRe.exec(headMatch[1]!))) {
    pathCount++;
    const ch = hexToKey.get(m[1]!.toUpperCase());
    assert.ok(ch, `${label}: неизвестный цвет ${m[1]}`);
    const rectRe = /M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g;
    let rm: RegExpExecArray | null;
    while ((rm = rectRe.exec(m[2]!))) {
      const x = Number(rm[1]);
      const y = Number(rm[2]);
      const w = Number(rm[3]);
      const h = Number(rm[4]);
      assert.equal(Number(rm[5]), w, `${label}: несимметричное закрытие h-${rm[5]} при w=${w}`);
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          assert.equal(grid[y + dy]?.[x + dx], '.', `${label}: перекрытие пикселя (${x + dx},${y + dy})`);
          grid[y + dy]![x + dx] = ch;
        }
      }
    }
  }
  assert.ok(pathCount > 0 && pathCount <= Object.keys(ELEPHANT_PALETTE).length, `${label}: неожидаемое число <path>: ${pathCount}`);
  assert.deepEqual(
    grid.map((row) => row.join('')),
    ELEPHANT_GRID,
    `${label}: попиксельное покрытие SVG должно совпадать с ELEPHANT_GRID 1-в-1`,
  );
}

test('сгенерированные SVG и PWA PNG-иконки в public/ валидны, крупно заполнены и синхронизированы', () => {
  const logoSvg = readFileSync(resolve(process.cwd(), 'public/logo.svg'), 'utf8');
  const iconSvg = readFileSync(resolve(process.cwd(), 'public/logo-icon.svg'), 'utf8');
  const faviconSvg = readFileSync(resolve(process.cwd(), 'public/favicon.svg'), 'utf8');

  assert.equal(logoSvg, renderCompactFullLogoSvg('Elephantorina'));
  assert.equal(iconSvg, renderCompactIconLogoSvg({ title: 'Elephantorina' }));
  assert.equal(
    faviconSvg,
    renderCompactIconLogoSvg({ title: 'Elephantorina', background: '#F5EFE2', cornerRadius: 42 }),
  );
  assert.ok(Buffer.byteLength(logoSvg, 'utf8') < Buffer.byteLength(renderFullLogoSvg('Elephantorina'), 'utf8') / 3);
  assert.ok(Buffer.byteLength(iconSvg, 'utf8') < Buffer.byteLength(renderIconLogoSvg({ title: 'Elephantorina' }), 'utf8') / 4);
  verifySvgHeadGridMatchesSource(logoSvg, 'public/logo.svg');
  verifySvgHeadGridMatchesSource(iconSvg, 'public/logo-icon.svg');
  verifySvgHeadGridMatchesSource(faviconSvg, 'public/favicon.svg');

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
