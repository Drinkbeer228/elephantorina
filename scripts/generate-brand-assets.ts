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
  ELEPHANT_GRID,
  ELEPHANT_GRID_COLS,
  ELEPHANT_GRID_ROWS,
  ELEPHANT_PALETTE,
  renderFullLogoSvg,
  renderIconLogoSvg,
} from '../src/site/elephantLogoData';

const JOURNAL_BG_HEX = '#F5EFE2';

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
 * `paddingRatio` задаёт долю отступа по краям (для `maskable` используется >= 0.14 для safe-zone).
 */
export function renderElephantIconPng(size: number, paddingRatio = 0.09, bgHex = JOURNAL_BG_HEX): Buffer {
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

  const maxDraw = size * (1 - paddingRatio * 2);
  const cellPx = Math.max(1, Math.floor(maxDraw / Math.max(ELEPHANT_GRID_COLS, ELEPHANT_GRID_ROWS)));
  const drawW = cellPx * ELEPHANT_GRID_COLS;
  const drawH = cellPx * ELEPHANT_GRID_ROWS;
  const offsetX = Math.floor((size - drawW) / 2);
  const offsetY = Math.floor((size - drawH) / 2);

  const rgbCache = new Map<string, [number, number, number]>();
  for (const [k, hex] of Object.entries(ELEPHANT_PALETTE)) {
    rgbCache.set(k, parseHexRgb(hex));
  }

  for (let gy = 0; gy < ELEPHANT_GRID_ROWS; gy++) {
    const row = ELEPHANT_GRID[gy]!;
    for (let gx = 0; gx < ELEPHANT_GRID_COLS; gx++) {
      const ch = row[gx]!;
      if (ch === '.') continue;
      const rgb = rgbCache.get(ch);
      if (!rgb) continue;
      const [r, g, b] = rgb;
      const startY = offsetY + gy * cellPx;
      const startX = offsetX + gx * cellPx;
      for (let dy = 0; dy < cellPx; dy++) {
        const py = startY + dy;
        if (py < 0 || py >= size) continue;
        const rowOff = py * (stride + 1) + 1;
        for (let dx = 0; dx < cellPx; dx++) {
          const px = startX + dx;
          if (px < 0 || px >= size) continue;
          const p = rowOff + px * 4;
          raw[p] = r;
          raw[p + 1] = g;
          raw[p + 2] = b;
          raw[p + 3] = 255;
        }
      }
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

export function generateBrandAssets() {
  writeAsset('public/logo.svg', renderFullLogoSvg('Elephantorina'));
  writeAsset('public/logo-icon.svg', renderIconLogoSvg({ title: 'Elephantorina' }));
  writeAsset(
    'public/favicon.svg',
    renderIconLogoSvg({ title: 'Elephantorina', background: JOURNAL_BG_HEX, cornerRadius: 48 }),
  );
  writeAsset('public/apple-touch-icon.png', renderElephantIconPng(180, 0.1));
  writeAsset('public/icon-192.png', renderElephantIconPng(192, 0.09));
  writeAsset('public/icon-512.png', renderElephantIconPng(512, 0.09));
  writeAsset('public/icon-maskable-512.png', renderElephantIconPng(512, 0.16));
}

const isMain = process.argv[1] && resolve(process.argv[1]).endsWith('generate-brand-assets.ts');
if (isMain) {
  generateBrandAssets();
}
