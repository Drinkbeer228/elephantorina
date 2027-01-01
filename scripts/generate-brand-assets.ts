/**
 * Генератор фирменных SVG и PWA PNG-иконок из единого кодового источника `src/site/elephantLogoData.ts`.
 * Без внешних зависимостей: растровые PNG собираются напрямую из пиксельной матрицы (nearest-neighbor + zlib).
 *
 * Запуск: `npx tsx scripts/generate-brand-assets.ts`
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import {
  buildElephantPixelRuns,
  ELEPHANT_GRID,
  ELEPHANT_GRID_COLS,
  ELEPHANT_GRID_ROWS,
  ELEPHANT_PALETTE,
  ELEPHANT_WORDMARK,
  LOGO_FULL_GEOMETRY,
  LOGO_ICON_GEOMETRY,
  WORDMARK_COLORS,
  type PixelRectRun,
} from '../src/site/elephantLogoData';

const JOURNAL_BG_HEX = '#F5EFE2';

/**
 * Объединяет соседние одноцветные пиксели: сначала горизонтально (run-length merging по строкам),
 * затем вертикально для совпадающих по `(x, w, fill)` сегментов — без изменения геометрии или цвета.
 */
export function mergeElephantPixelRuns(
  runs: readonly PixelRectRun[] = buildElephantPixelRuns(),
): PixelRectRun[] {
  // 1. Горизонтальное слияние (на случай передачи сырых 1×1-ячеек)
  const byRow = [...runs].sort((a, b) => a.y - b.y || a.x - b.x || a.fill.localeCompare(b.fill));
  const hMerged: PixelRectRun[] = [];
  for (const r of byRow) {
    const prev = hMerged[hMerged.length - 1];
    if (prev && prev.y === r.y && prev.h === r.h && prev.fill === r.fill && prev.x + prev.w === r.x) {
      prev.w += r.w;
    } else {
      hMerged.push({ ...r });
    }
  }
  // 2. Вертикальное слияние совпадающих по (x, w, fill) отрезков
  hMerged.sort((a, b) => a.fill.localeCompare(b.fill) || a.x - b.x || a.w - b.w || a.y - b.y);
  const merged: PixelRectRun[] = [];
  for (const r of hMerged) {
    const prev = merged[merged.length - 1];
    if (prev && prev.fill === r.fill && prev.x === r.x && prev.w === r.w && prev.y + prev.h === r.y) {
      prev.h += r.h;
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

/** Группирует объединённые прямоугольники по цвету в компактные `<path>` (по одному на цвет палитры). */
function renderCompactHeadPaths(runs: readonly PixelRectRun[]): string {
  const paletteOrder = Object.values(ELEPHANT_PALETTE);
  const groups = new Map<string, PixelRectRun[]>();
  for (const r of runs) {
    const list = groups.get(r.fill);
    if (list) list.push(r);
    else groups.set(r.fill, [r]);
  }
  const orderedColors = [
    ...paletteOrder.filter((hex) => groups.has(hex)),
    ...[...groups.keys()].filter((hex) => !(paletteOrder as readonly string[]).includes(hex)),
  ];
  return orderedColors
    .map((fill) => {
      const list = groups.get(fill)!;
      list.sort((a, b) => a.y - b.y || a.x - b.x);
      const d = list.map((r) => `M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}z`).join('');
      return `<path fill="${fill}" d="${d}"/>`;
    })
    .join('\n');
}

/** Компактный автономный SVG полной версии логотипа (`public/logo.svg`) с попиксельной точностью. */
export function renderCompactFullLogoSvg(title = 'Elephantorina'): string {
  const { viewBoxWidth, viewBoxHeight, cellSize, headX, headY, wordmarkX, wordmarkY, wordmarkScale } =
    LOGO_FULL_GEOMETRY;
  const headPaths = renderCompactHeadPaths(mergeElephantPixelRuns());
  const glyphPaths = ELEPHANT_WORDMARK.glyphs
    .map((g) => `<path transform="translate(${g.x},0)" d="${g.d}" fill-rule="evenodd"/>`)
    .join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxWidth} ${viewBoxHeight}" width="${viewBoxWidth}" height="${viewBoxHeight}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    `<defs><linearGradient id="el-wordmark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${WORDMARK_COLORS.fillTop}"/><stop offset="100%" stop-color="${WORDMARK_COLORS.fillBottom}"/></linearGradient></defs>`,
    `<g transform="translate(${headX},${headY}) scale(${cellSize})" shape-rendering="crispEdges">`,
    headPaths,
    `</g>`,
    `<g transform="translate(${wordmarkX},${wordmarkY}) scale(${wordmarkScale})">`,
    `<g transform="translate(2.6,3.8)" fill="${WORDMARK_COLORS.shadow}" stroke="${WORDMARK_COLORS.shadow}" stroke-width="10.2" stroke-linejoin="round" stroke-linecap="round">${glyphPaths}</g>`,
    `<g fill="${WORDMARK_COLORS.outline}" stroke="${WORDMARK_COLORS.outline}" stroke-width="8.6" stroke-linejoin="round" stroke-linecap="round">${glyphPaths}</g>`,
    `<g fill="url(#el-wordmark-fill)">${glyphPaths}</g>`,
    `</g>`,
    `</svg>`,
    '',
  ].join('\n');
}

/** Компактный автономный квадратный SVG головы слона (`public/logo-icon.svg` и `public/favicon.svg`). */
export function renderCompactIconLogoSvg(opts: {
  title?: string;
  background?: string | null;
  cornerRadius?: number;
} = {}): string {
  const { title = 'Elephantorina', background = null, cornerRadius = 0 } = opts;
  const { viewBoxSize, cellSize, headX, headY } = LOGO_ICON_GEOMETRY;
  const headPaths = renderCompactHeadPaths(mergeElephantPixelRuns());
  const bgLine = background
    ? `<rect width="${viewBoxSize}" height="${viewBoxSize}"${cornerRadius > 0 ? ` rx="${cornerRadius}"` : ''} fill="${background}"/>`
    : null;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="${viewBoxSize}" height="${viewBoxSize}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    ...(bgLine ? [bgLine] : []),
    `<g transform="translate(${headX},${headY}) scale(${cellSize})" shape-rendering="crispEdges">`,
    headPaths,
    `</g>`,
    `</svg>`,
    '',
  ].join('\n');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Рендерит пиксельную голову слона в квадратный RGBA PNG без сглаживания (crisp pixel art).
 * `targetWidthRatio` задаёт целевую долю ширины кадра (например, ~0.83–0.88 для обычных иконок
 * и ~0.68 для maskable-иконки с сохранением safe-zone под круглую/сквиркл-маску).
 * Если целое кратное ячейки попадает рядом с целевым масштабом, используется строго равномерная
 * сетка `cellPx × cellPx`; иначе — чёткое nearest-neighbor масштабирование без размытия.
 */
export function renderElephantIconPng(
  size: number,
  targetWidthRatio = 0.86,
  bgHex = JOURNAL_BG_HEX,
): Buffer {
  const [bgR, bgG, bgB] = parseHexRgb(bgHex);
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);

  // Заливаем тёплым фоном полевого журнала
  for (let y = 0; y < size; y++) {
    const rowOff = y * (stride + 1);
    raw[rowOff] = 0; // filter = None
    for (let x = 0; x < size; x++) {
      const p = rowOff + 1 + x * 4;
      raw[p] = bgR;
      raw[p + 1] = bgG;
      raw[p + 2] = bgB;
      raw[p + 3] = 255;
    }
  }

  const targetW = Math.round(size * targetWidthRatio);
  const intCell = Math.max(1, Math.floor(targetW / ELEPHANT_GRID_COLS));
  const intW = intCell * ELEPHANT_GRID_COLS;
  // Используем строго целую ячейку, если она покрывает >= 94% целевой ширины; иначе nearest-neighbor.
  const useIntegerCell = intW / size >= targetWidthRatio - 0.04;
  const drawW = useIntegerCell ? intW : targetW;
  const drawH = useIntegerCell
    ? intCell * ELEPHANT_GRID_ROWS
    : Math.round((drawW * ELEPHANT_GRID_ROWS) / ELEPHANT_GRID_COLS);
  const offsetX = Math.floor((size - drawW) / 2);
  const offsetY = Math.floor((size - drawH) / 2);

  const rgbCache = new Map<string, [number, number, number]>();
  for (const [k, hex] of Object.entries(ELEPHANT_PALETTE)) {
    rgbCache.set(k, parseHexRgb(hex));
  }

  for (let dy = 0; dy < drawH; dy++) {
    const py = offsetY + dy;
    if (py < 0 || py >= size) continue;
    const gy = Math.min(ELEPHANT_GRID_ROWS - 1, Math.floor((dy * ELEPHANT_GRID_ROWS) / drawH));
    const row = ELEPHANT_GRID[gy]!;
    const rowOff = py * (stride + 1) + 1;

    for (let dx = 0; dx < drawW; dx++) {
      const px = offsetX + dx;
      if (px < 0 || px >= size) continue;
      const gx = Math.min(ELEPHANT_GRID_COLS - 1, Math.floor((dx * ELEPHANT_GRID_COLS) / drawW));
      const ch = row[gx]!;
      if (ch === '.') continue;
      const rgb = rgbCache.get(ch);
      if (!rgb) continue;
      const p = rowOff + px * 4;
      raw[p] = rgb[0];
      raw[p + 1] = rgb[1];
      raw[p + 2] = rgb[2];
      raw[p + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function writeAsset(relPath: string, data: string | Buffer) {
  const abs = resolve(process.cwd(), relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, data);
  const bytes = typeof data === 'string' ? Buffer.byteLength(data, 'utf8') : data.length;
  console.log(`brand: ${relPath} (${bytes} B)`);
}

export function generateBrandSvgAssets() {
  writeAsset('public/logo.svg', renderCompactFullLogoSvg('Elephantorina'));
  writeAsset('public/logo-icon.svg', renderCompactIconLogoSvg({ title: 'Elephantorina' }));
  writeAsset(
    'public/favicon.svg',
    renderCompactIconLogoSvg({ title: 'Elephantorina', background: JOURNAL_BG_HEX, cornerRadius: 42 }),
  );
}

export function generateBrandAssets() {
  generateBrandSvgAssets();
  // Обычные иконки: ~83–88% по ширине с сохранением пропорций и чётких пикселей
  writeAsset('public/apple-touch-icon.png', renderElephantIconPng(180, 0.84));
  writeAsset('public/icon-192.png', renderElephantIconPng(192, 0.86));
  writeAsset('public/icon-512.png', renderElephantIconPng(512, 0.88));
  // Maskable: ~68.4% (ровно 7px на ячейку = 350×294), целиком внутри 80% safe-zone Android/iOS
  writeAsset('public/icon-maskable-512.png', renderElephantIconPng(512, 0.7));
}

const isMain = process.argv[1] && resolve(process.argv[1]).endsWith('generate-brand-assets.ts');
if (isMain) {
  if (process.argv.includes('--svg-only')) {
    generateBrandSvgAssets();
  } else {
    generateBrandAssets();
  }
}
