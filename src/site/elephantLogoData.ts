/**
 * Чистый кодовый источник правды для векторного логотипа ELEPHANTORINA:
 * - пиксельная матрица головы слона (50×42) и палитра,
 * - горизонтальное объединение смежных пикселей одного цвета в `<rect>`,
 * - векторные контуры букв `ELEPHANTORINA` с тёплой кремовой обводкой и тенью.
 * Без растровых изображений и base64.
 */

export const ELEPHANT_PALETTE = {
  // Терракотовые и персиковые оттенки (от света к тени)
  H: '#F7B083',
  L: '#EA9264',
  M: '#E4845A',
  T: '#D26C50',
  R: '#C5634A',
  D: '#B35744',
  S: '#964B3B',
  B: '#7A3E34',
  // Тёплые охристые акценты на ушах
  G: '#E6A858',
  O: '#B57C4C',
  // Приглушённые оливково-зелёные и хвойные тона ушей и хобота
  a: '#A8A072',
  l: '#909E73',
  m: '#83956F',
  g: '#55785F',
  f: '#405D4C',
  // Кремовые бивни
  i: '#F9EED3',
  c: '#F3E1BB',
  t: '#D7BE96',
  k: '#C4A985',
  // Глаза
  E: '#1E1F20',
} as const;

export type ElephantColorKey = keyof typeof ELEPHANT_PALETTE;

export const ELEPHANT_GRID_COLS = 50;
export const ELEPHANT_GRID_ROWS = 42;

/**
 * Редактируемая пиксельная сетка головы слона (50 столбцов × 42 строки).
 * Символ `.` обозначает прозрачную ячейку; остальные символы берутся из `ELEPHANT_PALETTE`.
 */
export const ELEPHANT_GRID: readonly string[] = [
  '.........TTTTT......................TTTTT.........',
  '.......TRHHHHHRTRR...RRRRRRRD...RRRRHHHHHTR.......',
  '......THHLLMLLHHHHSDRHHHHHHHHRDDHHHHMLLLLHHR......',
  '.....RHLLMMLLLLLRLDHHLLLLLLLLHHDLRLMLLMTMLLHR.....',
  '....THMMDDSBMLRDMDLLLMHHHHHHMLLLDLDRLMBSDRLMHT....',
  '...RHLTRRRRDSRLMRLLRDHHHHHHHHDRLLRMMDSDRRRRTLHR...',
  '...GMTMLMRRDDBSLSLTRDHLLMLLLHDRTLSLSBDDRRTMLTMG...',
  '..TGLLLLTTTTDDBMSMTDHLLLLLLLLHDTTSMBDDMTTRLLLMGT..',
  '.RGRmlaTMMMTLSDBSTDHHMLRTTTLLHHDRSBSSMTMMTRmmmRGT.',
  'RGOmllRLMLLLMTBBDTHHLMMHHHHTMLHHRDBBTMLLMMLRmllOGR',
  'TmmlLLLLGMLMLTDBDHHHLLHHHHHLLLHHHDBDRLMLMGLLLLmmOT',
  'OmllTTLMGGMLMLDBLTDLHLLLHHHLLLMDTHBDLMMLGGMLTTmmlO',
  '.mlTTlmGGMLMMMRBLSLSLLLHHHHHLLDMSLBRMMMLMGGmlTTlm.',
  '.glTmmGGmMLLMMTBLSESTLMMMTTMLTSESLBRMLLLMmGGllTlg.',
  '..gllGGmgGMMMRRBTTBETMHHHHHHMREBTTBDRMMMGgmGGllg..',
  '..gllGlgaGLTRTRDBMRRTLTTTTTTLTRRMBRTTRRMGaglGmlg..',
  '...gllggGGmlTTTRfDLSMRLHHHHLRMSLDfRTTTmlGGggllg...',
  '...flggGGGmmTTTgfDDSMLRTMMTRMMSDRfgTTTllGGGgglg...',
  '....ffgGGgllTTTgfDBHMRHHHHHLRLHBDfgTTTmmgGGgff....',
  '.......mlglaTTgggBDHMLMDRRDMLMHSBfggTTalglm.......',
  '........gglllgggffHLMDMHHHHMDMLHffggglllgg........',
  '.........glllgggfSHLRMLLHHHMMDLHSfggglllg.........',
  '.........fgllgggfSHMDMMDDDDMMDMHSfgggllgf.........',
  '...........flmgf.SBTDTDHHLHDRDTBS.fgglg...........',
  '............fff..ktBDRLLLLLLRDBtk..fff............',
  '.................ickBTMDDDDMTBkcc.................',
  '................kiik.DDLLLLDD.kiik................',
  '................iit..SMMMMMMS..kii................',
  '...............iick..SMDDDDMS..kcii...............',
  '..............iick...BRMLLMDB...kcii..............',
  '............iiick.....ORRTRO.....kciii............',
  '.............kkk......OlmmlO......kkt.............',
  '......................ORMMTm......................',
  '......................glgglf......................',
  '......................gmllmf......................',
  '......................ggggmff.....................',
  '......................fmllgfgg....................',
  '......................fggfgffg....................',
  '......................fgmmgffg....................',
  '.......................fggmfgf....................',
  '.......................fggggf.....................',
  '........................ffff......................',
];

export interface PixelRectRun {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

/**
 * Преобразует символьную сетку в оптимизированный список горизонтальных `<rect>`,
 * объединяя соседние пиксели одного цвета без потери точности сетки.
 */
export function buildElephantPixelRuns(
  grid: readonly string[] = ELEPHANT_GRID,
  palette: Readonly<Record<string, string>> = ELEPHANT_PALETTE,
): PixelRectRun[] {
  const runs: PixelRectRun[] = [];
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y]!;
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      if (ch === '.') {
        x++;
        continue;
      }
      const fill = palette[ch];
      if (!fill) {
        throw new Error(`Неизвестный символ цвета "${ch}" в строке ${y}, столбце ${x}`);
      }
      let end = x + 1;
      while (end < row.length && row[end] === ch) {
        end++;
      }
      runs.push({ x, y, w: end - x, h: 1, fill });
      x = end;
    }
  }
  return runs;
}

export const ELEPHANT_PIXEL_RUNS: readonly PixelRectRun[] = buildElephantPixelRuns();

export const WORDMARK_COLORS = {
  fillTop: '#DC7555',
  fillBottom: '#CD6346',
  outline: '#F8E6C6',
  shadow: '#7B3A29',
} as const;

export interface WordmarkGlyph {
  width: number;
  d: string;
}

/**
 * Чистые векторные глифы заглавных букв для логотипа ELEPHANTORINA
 * (высота прописных 46 ед., пропорции и плотность выверены по референсу).
 */
export const WORDMARK_GLYPHS: Readonly<Record<string, WordmarkGlyph>> = {
  E: {
    width: 24,
    d: 'M 0 0 H 24 V 8.2 H 8.6 V 18.8 H 21.8 V 27 H 8.6 V 37.8 H 24 V 46 H 0 Z',
  },
  L: {
    width: 23,
    d: 'M 0 0 H 8.6 V 37.8 H 23 V 46 H 0 Z',
  },
  P: {
    width: 27,
    d: 'M 0 0 H 15.6 C 22.8 0 27 4.4 27 12.6 C 27 20.8 22.8 25.4 15.6 25.4 H 8.6 V 46 H 0 Z M 8.6 7.8 V 17.6 H 14.8 C 17.8 17.6 19.2 15.8 19.2 12.7 C 19.2 9.6 17.8 7.8 14.8 7.8 Z',
  },
  H: {
    width: 28,
    d: 'M 0 0 H 8.6 V 18.8 H 19.4 V 0 H 28 V 46 H 19.4 V 27 H 8.6 V 46 H 0 Z',
  },
  A: {
    width: 30,
    d: 'M 10.6 0 H 19.4 L 30 46 H 21.2 L 19.2 36.2 H 10.8 L 8.8 46 H 0 Z M 15 11.4 L 12.2 28.6 H 17.8 Z',
  },
  N: {
    width: 29,
    d: 'M 0 0 H 8.6 L 20.4 28.8 V 0 H 29 V 46 H 20.4 L 8.6 16.8 V 46 H 0 Z',
  },
  T: {
    width: 27,
    d: 'M 0 0 H 27 V 8.2 H 17.8 V 46 H 9.2 V 8.2 H 0 Z',
  },
  O: {
    width: 30,
    d: 'M 15 0 C 24.4 0 30 7.2 30 23 C 30 38.8 24.4 46 15 46 C 5.6 46 0 38.8 0 23 C 0 7.2 5.6 0 15 0 Z M 15 7.8 C 10.6 7.8 8.6 12.4 8.6 23 C 8.6 33.6 10.6 38.2 15 38.2 C 19.4 38.2 21.4 33.6 21.4 23 C 21.4 12.4 19.4 7.8 15 7.8 Z',
  },
  R: {
    width: 28,
    d: 'M 0 0 H 15.8 C 22.8 0 27.2 4.3 27.2 12.2 C 27.2 18.1 24.4 22.1 19.6 23.7 L 28 46 H 19 L 11.8 25.2 H 8.6 V 46 H 0 Z M 8.6 7.8 V 17.6 H 15 C 18 17.6 19.4 15.8 19.4 12.7 C 19.4 9.6 18 7.8 15 7.8 Z',
  },
  I: {
    width: 9,
    d: 'M 0.2 0 H 8.8 V 46 H 0.2 Z',
  },
};

const WORDMARK_KERNING: Readonly<Record<string, number>> = {
  AT: -1.8,
  TO: -1.2,
  NT: -0.6,
  NA: -1.2,
  PA: -1.0,
  LA: -1.0,
  RI: 0.4,
  IN: 0.4,
};

export interface PositionedGlyph {
  char: string;
  x: number;
  d: string;
}

export interface WordmarkLayout {
  text: string;
  width: number;
  height: number;
  glyphs: PositionedGlyph[];
}

export function buildWordmarkLayout(text = 'ELEPHANTORINA', letterSpacing = 6.2): WordmarkLayout {
  const glyphs: PositionedGlyph[] = [];
  let cursor = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const glyph = WORDMARK_GLYPHS[ch];
    if (!glyph) {
      throw new Error(`Нет векторного глифа для символа "${ch}"`);
    }
    if (i > 0) {
      const pair = text[i - 1]! + ch;
      cursor += letterSpacing + (WORDMARK_KERNING[pair] ?? 0);
    }
    glyphs.push({ char: ch, x: Number(cursor.toFixed(2)), d: glyph.d });
    cursor += glyph.width;
  }
  return {
    text,
    width: Number(cursor.toFixed(2)),
    height: 46,
    glyphs,
  };
}

export const ELEPHANT_WORDMARK = buildWordmarkLayout('ELEPHANTORINA');

/** Геометрия полной горизонтальной версии и квадратной иконки. */
export const LOGO_FULL_GEOMETRY = {
  viewBoxWidth: 688,
  viewBoxHeight: 226,
  cellSize: 5,
  headX: 10,
  headY: 8,
  wordmarkX: 282,
  wordmarkY: 89,
  wordmarkScale: 0.94,
} as const;

export const LOGO_ICON_GEOMETRY = {
  viewBoxSize: 280,
  cellSize: 5,
  headX: 15,
  headY: 35,
} as const;

/** Генерирует автономный SVG полной версии (для `public/logo.svg` и README). */
export function renderFullLogoSvg(title = 'Elephantorina'): string {
  const { viewBoxWidth, viewBoxHeight, cellSize, headX, headY, wordmarkX, wordmarkY, wordmarkScale } =
    LOGO_FULL_GEOMETRY;
  const rects = ELEPHANT_PIXEL_RUNS.map(
    (r) => `    <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.fill}" />`,
  ).join('\n');

  const glyphPaths = (extraAttrs: string) =>
    ELEPHANT_WORDMARK.glyphs
      .map((g) => `      <path transform="translate(${g.x},0)" d="${g.d}" fill-rule="evenodd"${extraAttrs} />`)
      .join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxWidth} ${viewBoxHeight}" width="${viewBoxWidth}" height="${viewBoxHeight}" role="img" aria-label="${title}">`,
    `  <title>${title}</title>`,
    `  <defs>`,
    `    <linearGradient id="el-wordmark-fill" x1="0" y1="0" x2="0" y2="1">`,
    `      <stop offset="0%" stop-color="${WORDMARK_COLORS.fillTop}" />`,
    `      <stop offset="100%" stop-color="${WORDMARK_COLORS.fillBottom}" />`,
    `    </linearGradient>`,
    `  </defs>`,
    `  <g transform="translate(${headX},${headY}) scale(${cellSize})" shape-rendering="crispEdges">`,
    rects,
    `  </g>`,
    `  <g transform="translate(${wordmarkX},${wordmarkY}) scale(${wordmarkScale})">`,
    `    <g transform="translate(2.6,3.8)" fill="${WORDMARK_COLORS.shadow}" stroke="${WORDMARK_COLORS.shadow}" stroke-width="10.2" stroke-linejoin="round" stroke-linecap="round">`,
    glyphPaths(''),
    `    </g>`,
    `    <g fill="${WORDMARK_COLORS.outline}" stroke="${WORDMARK_COLORS.outline}" stroke-width="8.6" stroke-linejoin="round" stroke-linecap="round">`,
    glyphPaths(''),
    `    </g>`,
    `    <g fill="url(#el-wordmark-fill)">`,
    glyphPaths(''),
    `    </g>`,
    `  </g>`,
    `</svg>`,
    '',
  ].join('\n');
}

/** Генерирует автономный квадратный SVG только с головой слона (для `logo-icon.svg` и `favicon.svg`). */
export function renderIconLogoSvg(opts: {
  title?: string;
  background?: string | null;
  cornerRadius?: number;
} = {}): string {
  const { title = 'Elephantorina', background = null, cornerRadius = 0 } = opts;
  const { viewBoxSize, cellSize, headX, headY } = LOGO_ICON_GEOMETRY;
  const rects = ELEPHANT_PIXEL_RUNS.map(
    (r) => `    <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.fill}" />`,
  ).join('\n');
  const bgLine = background
    ? `  <rect width="${viewBoxSize}" height="${viewBoxSize}"${cornerRadius > 0 ? ` rx="${cornerRadius}"` : ''} fill="${background}" />`
    : null;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="${viewBoxSize}" height="${viewBoxSize}" role="img" aria-label="${title}">`,
    `  <title>${title}</title>`,
    ...(bgLine ? [bgLine] : []),
    `  <g transform="translate(${headX},${headY}) scale(${cellSize})" shape-rendering="crispEdges">`,
    rects,
    `  </g>`,
    `</svg>`,
    '',
  ].join('\n');
}
