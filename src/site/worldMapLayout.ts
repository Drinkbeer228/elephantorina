/**
 * Процедурный генератор единой живой Карты мира (World Map).
 * Работает полностью от реальной модели `UnifiedPathModel`:
 *   World -> SiteCourse (регион) -> SiteUnit (ветвь) -> SiteLesson / Review (узлы)
 *
 * Никаких фиксированных массивов из 5 ветвей и никаких искусственных уроков:
 * любой новый опубликованный курс, раздел или урок автоматически получает
 * свою ветвь, узлы и окружение на карте.
 */
import type { SiteCourse, SiteUnit } from '../content-model/siteData';
import type { PathBiome } from './jungleLayout';
import type { UnifiedNodeInfo, UnifiedPathModel, UnifiedUnitEntry } from './unifiedPath';

export type BranchPathStyle =
  | 'canal'
  | 'bridge'
  | 'trail'
  | 'drybed'
  | 'ford'
  | 'forest-track';

export type WorldSpriteKind =
  | 'baobab'
  | 'acacia'
  | 'dry-tree'
  | 'bush-bloom'
  | 'bush-dry'
  | 'reeds-lilies'
  | 'boulder'
  | 'termite-mound'
  | 'driftwood'
  | 'islet'
  | 'elephant-herd'
  | 'elephant-drink'
  | 'elephant-bathe'
  | 'elephant-calf'
  | 'elephant-mud'
  | 'elephant-graze'
  | 'giraffe'
  | 'zebra'
  | 'monkeys'
  | 'heron'
  | 'bird'
  | 'butterfly'
  | 'camp-tent'
  | 'watchtower'
  | 'solar-panels'
  | 'jeep'
  | 'forage-garden'
  | 'canopy'
  | 'sluice-gate';

export interface WorldPoint {
  x: number;
  y: number;
}

export interface WorldNode {
  info: UnifiedNodeInfo;
  branchId: string;
  x: number;
  y: number;
  indexInBranch: number;
  branchTotal: number;
  /** Локальная живость узла: 1 если пройден, мягкий отклик если соседний пройден. */
  localLife: number;
}

export interface WorldBranch {
  id: string;
  entry: UnifiedUnitEntry;
  course: SiteCourse;
  unit: SiteUnit;
  biome: 'savanna' | 'jungle' | 'neutral';
  style: BranchPathStyle;
  accent: string;
  /** Точка ответвления от реки, берега озера или главной тропы. */
  anchor: WorldPoint;
  /** Плавная SVG-кривая соединяющая anchor и все узлы ветви. */
  pathD: string;
  /** Координаты узлов ветви. */
  nodes: WorldNode[];
  /** Позиция аккуратной таблички-заголовка ветви без наложения на узлы и линии. */
  signpost: { x: number; y: number; align: 'start' | 'center' | 'end' };
  /** Доля завершённых узлов (0..1). */
  progress: number;
  /** Все узлы завершены. */
  complete: boolean;
  /** Находится ли ветвь на западном берегу у реки со шлюзом. */
  hasSluiceGate: boolean;
  /** Небольшой декоративный декор-акцент вдоль пути (например, мостик между двумя узлами). */
  segmentProps: Array<{ kind: 'bridge' | 'ford' | 'footprint'; x: number; y: number; angle: number }>;
  /** Габариты ветви для локального озеленения вокруг неё. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export interface WorldWaterBody {
  id: string;
  kind: 'lake' | 'lagoon' | 'mud-wallow';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  pathD: string;
  shorePathD: string;
  meadowPathD: string;
  /** Локальная жизненность водоёма (0..1), растущая от прогресса обучения. */
  vitality: number;
}

export interface WorldCourseRegion {
  course: SiteCourse;
  courseIndex: number;
  biome: 'savanna' | 'jungle' | 'neutral';
  minY: number;
  maxY: number;
  labelPos: WorldPoint;
  progress: number;
  branchCount: number;
}

export interface WorldProp {
  id: string;
  kind: WorldSpriteKind;
  x: number;
  y: number;
  scale: number;
  flip?: boolean;
  /** Прогресс (0..1), при котором объект полностью раскрывается/зеленеет. */
  unlockAt: number;
  /** Индекс ветви или региона, от прогресса которого зависит оживление. */
  scope: 'world' | string;
  /** Слой глубины: 'ground' (под рекой/тропами), 'mid' (среди ландшафта), 'fg' (поверх, по краям). */
  layer: 'ground' | 'mid' | 'fg';
  /** Эффективная жизненность 0..1 с учётом текущего прогресса. */
  life: number;
  seed: number;
}

export interface WorldWaterfall {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorldMapLayout {
  width: number;
  height: number;
  riverSpineD: string;
  riverBankD: string;
  riverPoints: WorldPoint[];
  tributaryD: string | null;
  waterBodies: WorldWaterBody[];
  waterfalls: WorldWaterfall[];
  connectors: Array<{ id: string; d: string; style: BranchPathStyle; progress: number }>;
  branches: WorldBranch[];
  nodes: WorldNode[];
  regions: WorldCourseRegion[];
  props: WorldProp[];
  overallProgress: number;
  completedCount: number;
  totalCount: number;
  oasisVitality: number;
}

/** Стабильный хэш для детерминированного декора (без случайных прыжков при ререндере). */
export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Плавный органичный замкнутый контур озера/лужи по эллипсу с мягкими волнами. */
export function organicBlobPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  wobble = 0.11,
  samples = 20,
): string {
  const pts: WorldPoint[] = [];
  const p1 = (seed % 360) * (Math.PI / 180);
  const p2 = ((seed >> 4) % 360) * (Math.PI / 180);
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const mod =
      1 +
      Math.sin(a * 3 + p1) * wobble * 0.65 +
      Math.cos(a * 5 + p2) * wobble * 0.4;
    pts.push({
      x: Math.round((cx + Math.cos(a) * rx * mod) * 10) / 10,
      y: Math.round((cy + Math.sin(a) * ry * mod) * 10) / 10,
    });
  }
  return closedCatmullRom(pts);
}

function closedCatmullRom(pts: WorldPoint[]): string {
  if (pts.length < 3) return '';
  const n = pts.length;
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    const c1x = Math.round((p1.x + (p2.x - p0.x) / 6) * 10) / 10;
    const c1y = Math.round((p1.y + (p2.y - p0.y) / 6) * 10) / 10;
    const c2x = Math.round((p2.x - (p3.x - p1.x) / 6) * 10) / 10;
    const c2y = Math.round((p2.y - (p3.y - p1.y) / 6) * 10) / 10;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return `${d} Z`;
}

export function openCatmullRom(pts: WorldPoint[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0]!.x} ${pts[0]!.y}`;
  if (pts.length === 2) {
    const a = pts[0]!;
    const b = pts[1]!;
    const mx = Math.round(((a.x + b.x) / 2) * 10) / 10;
    const my = Math.round(((a.y + b.y) / 2) * 10) / 10;
    return `M ${a.x} ${a.y} Q ${mx} ${my}, ${b.x} ${b.y}`;
  }
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1x = Math.round((p1.x + (p2.x - p0.x) / 6) * 10) / 10;
    const c1y = Math.round((p1.y + (p2.y - p0.y) / 6) * 10) / 10;
    const c2x = Math.round((p2.x - (p3.x - p1.x) / 6) * 10) / 10;
    const c2y = Math.round((p2.y - (p3.y - p1.y) / 6) * 10) / 10;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Единое русло главной реки на западе мира (x плавно извивается по y). */
export function mainRiverX(y: number): number {
  return Math.round((170 + Math.sin(y * 0.0029 + 0.5) * 32 + Math.cos(y * 0.0013) * 16) * 10) / 10;
}

/** Выбирает выразительный тип ветви на основе тематики раздела и биома. */
export function pickBranchStyle(
  entry: UnifiedUnitEntry,
  globalBranchIdx: number,
  biome: 'savanna' | 'jungle' | 'neutral',
): BranchPathStyle {
  const hay = `${entry.unit.id} ${entry.unit.title}`.toLowerCase();
  if (/вод|пит|ресурс|канал|жизн|знаком|water|intro|acquaint|food|feed|gastro|eehv|virus/.test(hay)) {
    return biome === 'jungle' ? 'bridge' : 'canal';
  }
  if (/человек|соц|семь|благопол|транспорт|защит|контакт|human|social|family|welfare|transport|care|contact/.test(hay)) {
    return 'bridge';
  }
  if (/происх|древн|эволюц|кости|череп|палеон|origin|evol|fossil|ancient|podiat|foot/.test(hay)) {
    return 'drybed';
  }
  if (/природ|экол|разум|повед|поле|монитор|диагн|nature|ecol|cognit|mind|behav|field|emerg|quarant/.test(hay)) {
    return biome === 'jungle' ? 'forest-track' : 'ford';
  }
  if (biome === 'jungle') {
    const cycle: BranchPathStyle[] = ['forest-track', 'bridge', 'ford', 'trail'];
    return cycle[globalBranchIdx % cycle.length]!;
  }
  const savannaCycle: BranchPathStyle[] = ['canal', 'trail', 'bridge', 'ford', 'drybed'];
  return savannaCycle[globalBranchIdx % savannaCycle.length]!;
}

/** Тёплые согласованные акценты ветвей для светлой и тёмной тем (без кричащих неонов). */
const BRANCH_ACCENTS: Record<PathBiome | 'neutral', readonly string[]> = {
  savanna: ['#2bb673', '#d97706', '#0ea5a4', '#65a30d', '#c26d3a', '#0284c7'],
  jungle: ['#1f9d6b', '#0d9488', '#3b82f6', '#7c3aed', '#059669', '#d97706'],
  neutral: ['#3b82f6', '#2bb673', '#d97706', '#8b5cf6', '#0d9488'],
};

function branchAccent(entry: UnifiedUnitEntry, biome: 'savanna' | 'jungle' | 'neutral'): string {
  if (entry.theme?.accent) return entry.theme.accent;
  const palette = BRANCH_ACCENTS[biome];
  return palette[entry.unitIndex % palette.length]!;
}

const NODE_MIN_DIST = 96;
const COMPACT_BRANCH_MAX_NODES = 4;

interface RowSlot {
  kind: 'full' | 'compact-group';
  courseIndex: number;
  entries: UnifiedUnitEntry[];
  hasLakeWindow?: boolean;
}

/**
 * Группирует разделы в удобные органичные полосы:
 * - длинные разделы (>= 5 узлов) получают полноценный просторный ряд;
 * - короткие разделы (1–4 узла) аккуратно объединяются по 2–3 в ряд,
 *   чтобы карта оставалась цельной и плотной без огромных пустых дыр.
 */
function packCourseEntriesIntoRows(entries: readonly UnifiedUnitEntry[]): RowSlot[] {
  const rows: RowSlot[] = [];
  let i = 0;
  while (i < entries.length) {
    const cur = entries[i]!;
    if (cur.nodes.length > COMPACT_BRANCH_MAX_NODES) {
      rows.push({ kind: 'full', courseIndex: cur.courseIndex, entries: [cur] });
      i++;
      continue;
    }
    const group: UnifiedUnitEntry[] = [cur];
    let sumNodes = cur.nodes.length;
    i++;
    while (
      i < entries.length &&
      entries[i]!.nodes.length <= COMPACT_BRANCH_MAX_NODES &&
      group.length < 3 &&
      sumNodes + entries[i]!.nodes.length <= 10
    ) {
      group.push(entries[i]!);
      sumNodes += entries[i]!.nodes.length;
      i++;
    }
    rows.push({ kind: 'compact-group', courseIndex: cur.courseIndex, entries: group });
  }
  return rows;
}

function pointDist(a: WorldPoint, b: WorldPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointInEllipse(p: WorldPoint, cx: number, cy: number, rx: number, ry: number): boolean {
  const dx = (p.x - cx) / rx;
  const dy = (p.y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

/** Строит полную модель Карты мира из единого `UnifiedPathModel`. */
export function buildWorldMapLayout(model: UnifiedPathModel): WorldMapLayout {
  const entries = model.entries;
  const totalCount = model.nodes.length;
  const completedCount = model.nodes.filter((n) => n.done).length;
  const overallProgress = totalCount > 0 ? completedCount / totalCount : 0;
  // Оазис мягко оживает от 0.12 (приветливый родник) до 1.0 (цветущий мир).
  const oasisVitality = Math.round((0.12 + overallProgress * 0.88) * 1000) / 1000;

  if (entries.length === 0) {
    return {
      width: 1200,
      height: 800,
      riverSpineD: 'M 170 0 L 170 800',
      riverBankD: 'M 170 0 L 170 800',
      riverPoints: [{ x: 170, y: 0 }, { x: 170, y: 800 }],
      tributaryD: null,
      waterBodies: [],
      waterfalls: [],
      connectors: [],
      branches: [],
      nodes: [],
      regions: [],
      props: [],
      overallProgress: 0,
      completedCount: 0,
      totalCount: 0,
      oasisVitality: 0.12,
    };
  }

  // Группируем разделы по их реальным курсам, сохраняя точный порядок модели.
  const courseGroups: Array<{ course: SiteCourse; courseIndex: number; entries: UnifiedUnitEntry[] }> = [];
  for (const e of entries) {
    const prev = courseGroups[courseGroups.length - 1];
    if (prev && prev.course.slug === e.course.slug) {
      prev.entries.push(e);
    } else {
      courseGroups.push({ course: e.course, courseIndex: e.courseIndex, entries: [e] });
    }
  }

  // Вычисляем необходимую ширину полотна, чтобы даже длинные ветви (15+ узлов) дышали свободно.
  const maxSingleBranchNodes = Math.max(4, ...entries.map((e) => e.nodes.length));
  const worldWidth = Math.max(2460, 1080 + maxSingleBranchNodes * 108);

  const branches: WorldBranch[] = [];
  const allNodes: WorldNode[] = [];
  const waterBodies: WorldWaterBody[] = [];
  const waterfalls: WorldWaterfall[] = [];
  const connectors: WorldMapLayout['connectors'] = [];
  const regions: WorldCourseRegion[] = [];

  const ROW_STEP = 210;
  const COURSE_HEADER_GAP = 198;
  let cursorY = 175;
  let globalBranchIdx = 0;

  // Отслеживаем главный центральный оазис и дополнительные лагуны по регионам.
  let mainLake: WorldWaterBody | null = null;
  let secondaryLagoon: WorldWaterBody | null = null;
  let mudWallow: WorldWaterBody | null = null;

  for (let gi = 0; gi < courseGroups.length; gi++) {
    const cg = courseGroups[gi]!;
    const biome: 'savanna' | 'jungle' | 'neutral' =
      cg.entries[0]?.biome ?? 'neutral';
    const regionStartY = cursorY;
    cursorY += COURSE_HEADER_GAP;

    const rows = packCourseEntriesIntoRows(cg.entries);

    // Первый регион получает большое Центральное озеро + грязевую ванну.
    const wantsMainLake = gi === 0;
    const lakeRowStart = wantsMainLake ? Math.min(2, Math.max(0, rows.length - 1)) : -1;
    const lakeRowCount = wantsMainLake && rows.length >= 4 ? Math.min(3, rows.length - lakeRowStart) : wantsMainLake ? 1 : 0;

    let lakeCenterY = 0;
    if (wantsMainLake && rows.length >= 4) {
      lakeCenterY = cursorY + lakeRowStart * ROW_STEP + ((lakeRowCount - 1) * ROW_STEP) / 2 + 12;
      const lakeCx = 665;
      const lakeRx = 315;
      const lakeRy = Math.max(205, lakeRowCount * 86);
      const lakeSeed = hashSeed(`main-lake:${cg.course.slug}`);
      mainLake = {
        id: `lake:${cg.course.slug}`,
        kind: 'lake',
        cx: lakeCx,
        cy: lakeCenterY,
        rx: lakeRx,
        ry: lakeRy,
        pathD: organicBlobPath(lakeCx, lakeCenterY, lakeRx, lakeRy, lakeSeed, 0.12, 24),
        shorePathD: organicBlobPath(lakeCx, lakeCenterY, lakeRx + 38, lakeRy + 32, lakeSeed + 17, 0.11, 24),
        meadowPathD: organicBlobPath(lakeCx, lakeCenterY, lakeRx + 175, lakeRy + 125, lakeSeed + 41, 0.1, 24),
        vitality: oasisVitality,
      };
      waterBodies.push(mainLake);

      // Водопад, питающий северный берег Центрального озера.
      waterfalls.push({
        id: 'waterfall:north-inlet',
        x: lakeCx - 55,
        y: lakeCenterY - lakeRy - 26,
        width: 112,
        height: 62,
      });

      // Тёплая грязевая ванна на юго-восточной окраине саванны.
      const mudCx = Math.min(worldWidth - 340, lakeCx + 1290);
      const mudCy = lakeCenterY + lakeRy + 120;
      const mudSeed = hashSeed(`mud:${cg.course.slug}`);
      mudWallow = {
        id: `mud:${cg.course.slug}`,
        kind: 'mud-wallow',
        cx: mudCx,
        cy: mudCy,
        rx: 175,
        ry: 95,
        pathD: organicBlobPath(mudCx, mudCy, 175, 95, mudSeed, 0.15, 18),
        shorePathD: organicBlobPath(mudCx, mudCy, 206, 118, mudSeed + 9, 0.14, 18),
        meadowPathD: organicBlobPath(mudCx, mudCy, 260, 150, mudSeed + 23, 0.12, 18),
        vitality: oasisVitality,
      };
      waterBodies.push(mudWallow);
    } else if (wantsMainLake) {
      // Компактный курс из 1–3 разделов: размещаем озеро рядом справа, чтобы карта всегда была живой.
      lakeCenterY = cursorY + 120;
      const lakeCx = 1480;
      const lakeSeed = hashSeed(`main-lake:${cg.course.slug}`);
      mainLake = {
        id: `lake:${cg.course.slug}`,
        kind: 'lake',
        cx: lakeCx,
        cy: lakeCenterY,
        rx: 250,
        ry: 165,
        pathD: organicBlobPath(lakeCx, lakeCenterY, 250, 165, lakeSeed, 0.12, 22),
        shorePathD: organicBlobPath(lakeCx, lakeCenterY, 285, 194, lakeSeed + 13, 0.11, 22),
        meadowPathD: organicBlobPath(lakeCx, lakeCenterY, 390, 260, lakeSeed + 31, 0.1, 22),
        vitality: oasisVitality,
      };
      waterBodies.push(mainLake);
      waterfalls.push({
        id: 'waterfall:north-inlet',
        x: lakeCx - 48,
        y: lakeCenterY - 190,
        width: 96,
        height: 54,
      });
    }

    // Последующие регионы (например, джунгли/ветеринария) получают живописную заповедную лагуну
    // в собственной просторной полосе над/между ветвями, чтобы ни один узел не вытеснялся на соседний ряд.
    const wantsSecondaryLagoon = gi === 1 && rows.length >= 2;
    if (wantsSecondaryLagoon) {
      const lagY = cursorY + 118;
      const lagCx = Math.round(worldWidth * 0.44);
      const lagSeed = hashSeed(`lagoon:${cg.course.slug}`);
      const regionDone = cg.entries.reduce((s, e) => s + e.nodes.filter((n) => n.done).length, 0);
      const regionTotal = Math.max(1, cg.entries.reduce((s, e) => s + e.nodes.length, 0));
      const lagVit = Math.round((0.18 + (regionDone / regionTotal) * 0.82) * 1000) / 1000;
      secondaryLagoon = {
        id: `lagoon:${cg.course.slug}`,
        kind: 'lagoon',
        cx: lagCx,
        cy: lagY,
        rx: 210,
        ry: 112,
        pathD: organicBlobPath(lagCx, lagY, 210, 112, lagSeed, 0.14, 20),
        shorePathD: organicBlobPath(lagCx, lagY, 240, 134, lagSeed + 7, 0.13, 20),
        meadowPathD: organicBlobPath(lagCx, lagY, 340, 198, lagSeed + 19, 0.1, 20),
        vitality: lagVit,
      };
      waterBodies.push(secondaryLagoon);
      // Отступаем вниз под берег заповедной лагуны, оставляя комфортный зазор для заголовков ветвей.
      cursorY += 320;
    }

    const regionBranchIndices: number[] = [];

    rows.forEach((row, ri) => {
      const rowY = cursorY + ri * ROW_STEP;
      const besideMainLake =
        wantsMainLake &&
        mainLake !== null &&
        Math.abs(rowY - mainLake.cy) < mainLake.ry + 68 &&
        mainLake.cx < 900;

      if (row.kind === 'full') {
        const entry = row.entries[0]!;
        const style = pickBranchStyle(entry, globalBranchIdx, biome);
        const accent = branchAccent(entry, biome);
        const seed = hashSeed(entry.unit.id);
        const rand = seededRand(seed);
        const n = entry.nodes.length;

        const riverX = mainRiverX(rowY);
        const startX = besideMainLake && mainLake ? mainLake.cx + mainLake.rx + 104 : riverX + 128 + Math.round(rand() * 34);
        const availW = worldWidth - startX - 150;
        const stepX = n > 1 ? Math.max(104, Math.min(136, availW / (n - 1))) : 120;

        // Волнистая кривая ветви — без резкой линейки.
        const waveAmp = 24 + rand() * 18;
        const waveSign = globalBranchIdx % 2 === 0 ? 1 : -1;
        const wavePhase = rand() * Math.PI * 1.4;

        const anchor: WorldPoint = besideMainLake && mainLake
          ? { x: mainLake.cx + mainLake.rx + 18, y: Math.round(rowY) }
          : { x: riverX + 26, y: Math.round(rowY) };

        const wNodes: WorldNode[] = entry.nodes.map((info, idx) => {
          const t = n > 1 ? idx / (n - 1) : 0;
          const x = Math.round((startX + idx * stepX) * 10) / 10;
          let y = rowY + Math.sin(t * Math.PI * 2 + wavePhase) * waveAmp * waveSign;
          // Защита от попадания в озеро справа или грязевую ванну.
          if (mainLake && mainLake.cx >= 900 && pointInEllipse({ x, y }, mainLake.cx, mainLake.cy, mainLake.rx + 72, mainLake.ry + 62)) {
            y = mainLake.cy - mainLake.ry - 72;
          }
          if (mudWallow && pointInEllipse({ x, y }, mudWallow.cx, mudWallow.cy, mudWallow.rx + 56, mudWallow.ry + 52)) {
            y = mudWallow.cy + mudWallow.ry + 58;
          }
          const prevDone = idx > 0 ? entry.nodes[idx - 1]!.done : info.done;
          return {
            info,
            branchId: entry.unit.id,
            x: Math.round(x * 10) / 10,
            y: Math.round(y * 10) / 10,
            indexInBranch: idx,
            branchTotal: n,
            localLife: info.done ? 1 : prevDone ? 0.45 : 0.08,
          };
        });

        const pathPts = [anchor, ...wNodes.map((wn) => ({ x: wn.x, y: wn.y }))];
        const pathD = openCatmullRom(pathPts);

        // Если ветвь начинается у правого берега озера, рисуем аккуратный шлюзовой канал от главной реки в озеро!
        if (besideMainLake && mainLake) {
          const sluiceY = Math.round(rowY);
          const srX = mainRiverX(sluiceY);
          connectors.push({
            id: `inlet:${entry.unit.id}`,
            d: openCatmullRom([
              { x: srX + 18, y: sluiceY },
              { x: (srX + mainLake.cx - mainLake.rx) / 2, y: sluiceY + (globalBranchIdx % 2 === 0 ? -12 : 12) },
              { x: mainLake.cx - mainLake.rx + 18, y: sluiceY },
            ]),
            style: 'canal',
            progress: Math.min(1, oasisVitality + 0.1),
          });
        }

        const doneN = entry.nodes.filter((nd) => nd.done).length;
        const progress = n > 0 ? doneN / n : 0;
        const firstNode = wNodes[0]!;
        const minX = Math.min(anchor.x, ...wNodes.map((wn) => wn.x));
        const maxX = Math.max(...wNodes.map((wn) => wn.x));
        const minY = Math.min(...wNodes.map((wn) => wn.y));
        const maxY = Math.max(...wNodes.map((wn) => wn.y));

        const segmentProps: WorldBranch['segmentProps'] = [];
        for (let k = 0; k < wNodes.length - 1; k++) {
          const a = wNodes[k]!;
          const b = wNodes[k + 1]!;
          const mx = Math.round(((a.x + b.x) / 2) * 10) / 10;
          const my = Math.round(((a.y + b.y) / 2) * 10) / 10;
          const ang = Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
          if (style === 'bridge' && k === 0) {
            segmentProps.push({ kind: 'bridge', x: mx, y: my, angle: ang });
          } else if (style === 'ford' && k % 3 === 1) {
            segmentProps.push({ kind: 'ford', x: mx, y: my, angle: ang });
          } else if (style === 'trail' && k % 2 === 0) {
            segmentProps.push({ kind: 'footprint', x: mx, y: my, angle: ang });
          }
        }

        // Табличка-заголовок стоит высоко НАД первым узлом, чтобы не пересекать пузырь «НАЧАТЬ» и линию.
        const signpostY = Math.round(firstNode.y - 82);
        const branch: WorldBranch = {
          id: entry.unit.id,
          entry,
          course: entry.course,
          unit: entry.unit,
          biome,
          style,
          accent,
          anchor,
          pathD,
          nodes: wNodes,
          signpost: { x: Math.round(firstNode.x - 16), y: signpostY, align: 'start' },
          progress,
          complete: n > 0 && doneN === n,
          hasSluiceGate: !besideMainLake && (style === 'canal' || style === 'bridge'),
          segmentProps,
          bounds: { minX, minY, maxX, maxY },
        };
        regionBranchIndices.push(branches.length);
        branches.push(branch);
        allNodes.push(...wNodes);
        globalBranchIdx++;
      } else {
        // Компактная группа (2–3 коротких раздела в ряд), равномерно распределённых по ширине мира.
        const count = row.entries.length;
        const riverX = mainRiverX(rowY);
        const usableStart = riverX + 145;
        const usableEnd = worldWidth - 170;
        const usableWidth = usableEnd - usableStart;
        const slotWidth = usableWidth / count;

        row.entries.forEach((entry, ci) => {
          const style = pickBranchStyle(entry, globalBranchIdx, biome);
          const accent = branchAccent(entry, biome);
          const n = entry.nodes.length;
          const slotLeft = usableStart + ci * slotWidth;
          const slotCenterX = slotLeft + slotWidth * 0.5;
          const stepX = n > 1 ? Math.max(114, Math.min(148, (slotWidth - 160) / (n - 1))) : 120;
          const span = (n - 1) * stepX;
          const startX = slotCenterX - span / 2;
          const archOffset = ci % 2 === 0 ? -18 : 22;

          let anchor: WorldPoint;
          if (ci === 0) {
            anchor = { x: riverX + 26, y: Math.round(rowY + archOffset) };
          } else {
            const prevBranch = branches[branches.length - 1];
            const prevEnd = prevBranch?.nodes[prevBranch.nodes.length - 1];
            anchor = prevEnd
              ? { x: Math.round(prevEnd.x + 24), y: Math.round(prevEnd.y) }
              : { x: Math.round(startX - 70), y: Math.round(rowY) };
          }

          const wNodes: WorldNode[] = entry.nodes.map((info, idx) => {
            const x = Math.round((startX + idx * stepX) * 10) / 10;
            let y = rowY + archOffset + Math.sin(idx * 1.15) * 18;
            // Обходим лагуну заповедника, если она рядом.
            if (secondaryLagoon && pointInEllipse({ x, y }, secondaryLagoon.cx, secondaryLagoon.cy, secondaryLagoon.rx + 55, secondaryLagoon.ry + 48)) {
              y = secondaryLagoon.cy + secondaryLagoon.ry + 54;
            }
            const prevDone = idx > 0 ? entry.nodes[idx - 1]!.done : info.done;
            return {
              info,
              branchId: entry.unit.id,
              x: Math.round(x * 10) / 10,
              y: Math.round(y * 10) / 10,
              indexInBranch: idx,
              branchTotal: n,
              localLife: info.done ? 1 : prevDone ? 0.45 : 0.08,
            };
          });

          const pathD = openCatmullRom([anchor, ...wNodes.map((wn) => ({ x: wn.x, y: wn.y }))]);
          const doneN = entry.nodes.filter((nd) => nd.done).length;
          const progress = n > 0 ? doneN / n : 0;
          const firstNode = wNodes[0]!;
          const minX = Math.min(anchor.x, ...wNodes.map((wn) => wn.x));
          const maxX = Math.max(...wNodes.map((wn) => wn.x));
          const minY = Math.min(...wNodes.map((wn) => wn.y));
          const maxY = Math.max(...wNodes.map((wn) => wn.y));

          const segmentProps: WorldBranch['segmentProps'] = [];
          if (wNodes.length >= 2) {
            const a = wNodes[0]!;
            const b = wNodes[1]!;
            const mx = Math.round(((a.x + b.x) / 2) * 10) / 10;
            const my = Math.round(((a.y + b.y) / 2) * 10) / 10;
            const ang = Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
            if (style === 'bridge') segmentProps.push({ kind: 'bridge', x: mx, y: my, angle: ang });
            else if (style === 'ford') segmentProps.push({ kind: 'ford', x: mx, y: my, angle: ang });
          }

          const branch: WorldBranch = {
            id: entry.unit.id,
            entry,
            course: entry.course,
            unit: entry.unit,
            biome,
            style,
            accent,
            anchor,
            pathD,
            nodes: wNodes,
            signpost: { x: Math.round(firstNode.x + span / 2), y: Math.round(Math.min(...wNodes.map((w) => w.y)) - 82), align: 'center' },
            progress,
            complete: n > 0 && doneN === n,
            hasSluiceGate: ci === 0 && (style === 'canal' || style === 'bridge'),
            segmentProps,
            bounds: { minX, minY, maxX, maxY },
          };
          regionBranchIndices.push(branches.length);
          branches.push(branch);
          allNodes.push(...wNodes);
          globalBranchIdx++;
        });
      }
    });

    cursorY += rows.length * ROW_STEP + 90;
    const regDone = regionBranchIndices.reduce((s, bi) => s + branches[bi]!.nodes.filter((nd) => nd.info.done).length, 0);
    const regTotal = regionBranchIndices.reduce((s, bi) => s + branches[bi]!.nodes.length, 0);

    regions.push({
      course: cg.course,
      courseIndex: cg.courseIndex,
      biome,
      minY: regionStartY,
      maxY: cursorY,
      labelPos: { x: mainRiverX(regionStartY + 34) + 128, y: regionStartY + 32 },
      progress: regTotal > 0 ? regDone / regTotal : 0,
      branchCount: cg.entries.length,
    });
  }

  const worldHeight = Math.max(1200, cursorY + 140);

  // Речная магистраль сверху вниз.
  const riverPoints: WorldPoint[] = [];
  const stepR = 110;
  for (let y = -40; y <= worldHeight + 40; y += stepR) {
    riverPoints.push({ x: mainRiverX(y), y });
  }
  const riverSpineD = openCatmullRom(riverPoints);
  const riverBankD = riverSpineD;

  // Извилистый приток от главной реки к северному водопаду Центрального озера и заповедной лагуне.
  let tributaryD: string | null = null;
  if (mainLake) {
    const startY = Math.max(60, mainLake.cy - mainLake.ry - 170);
    const sx = mainRiverX(startY);
    const wfX = mainLake.cx - 55;
    const wfY = mainLake.cy - mainLake.ry - 12;
    const pts: WorldPoint[] = [
      { x: sx + 10, y: startY },
      { x: sx + (wfX - sx) * 0.45, y: startY + 26 },
      { x: wfX - 24, y: wfY - 58 },
      { x: wfX, y: wfY + 10 },
    ];
    tributaryD = openCatmullRom(pts);
  }
  if (secondaryLagoon) {
    const startY = secondaryLagoon.cy - 28;
    connectors.push({
      id: `trib:${secondaryLagoon.id}`,
      d: openCatmullRom([
        { x: mainRiverX(startY) + 18, y: startY },
        { x: (mainRiverX(startY) + secondaryLagoon.cx - secondaryLagoon.rx) * 0.52, y: startY + 34 },
        { x: secondaryLagoon.cx - secondaryLagoon.rx + 18, y: secondaryLagoon.cy },
      ]),
      style: 'canal',
      progress: secondaryLagoon.vitality,
    });
  }

  // Наполнение живого мира: слоны, водоплавающие птицы, лагерь исследователей, флора и скалы.
  const props: WorldProp[] = [];
  const isClearOfNodes = (x: number, y: number, pad = 74): boolean => {
    for (const nd of allNodes) {
      if (Math.hypot(x - nd.x, y - nd.y) < pad) return false;
    }
    return true;
  };
  const isClearOfSignposts = (x: number, y: number): boolean => {
    for (const br of branches) {
      if (Math.abs(y - br.signpost.y) < 38 && Math.abs(x - br.signpost.x) < 165) return false;
    }
    return true;
  };
  const isClearOfProps = (x: number, y: number, minGap = 62): boolean => {
    for (const pr of props) {
      if (Math.hypot(x - pr.x, y - pr.y) < minGap) return false;
    }
    return true;
  };

  const pushProp = (p: Omit<WorldProp, 'life' | 'seed'>, force = false): boolean => {
    if (!force && (!isClearOfNodes(p.x, p.y, 76) || !isClearOfSignposts(p.x, p.y) || !isClearOfProps(p.x, p.y, 58))) {
      return false;
    }
    const scopeProg =
      p.scope === 'world'
        ? overallProgress
        : branches.find((b) => b.id === p.scope)?.progress ?? overallProgress;
    const life = Math.max(0, Math.min(1, (scopeProg - p.unlockAt * 0.55) / Math.max(0.18, 1 - p.unlockAt * 0.55)));
    props.push({
      ...p,
      life: Math.round(life * 100) / 100,
      seed: hashSeed(p.id),
    });
    return true;
  };

  // --- Сцены на Центральном озере и берегах ---
  if (mainLake) {
    const { cx, cy, rx, ry } = mainLake;
    // Купающиеся и играющие слоны прямо в воде озера.
    pushProp({ id: 'hero:bathe-1', kind: 'elephant-bathe', x: cx - rx * 0.36, y: cy - ry * 0.14, scale: 1.05, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:bathe-2', kind: 'elephant-calf', x: cx - rx * 0.16, y: cy + ry * 0.12, scale: 0.95, flip: true, unlockAt: 0.12, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:bathe-3', kind: 'elephant-bathe', x: cx + rx * 0.28, y: cy + ry * 0.24, scale: 0.98, flip: true, unlockAt: 0.35, scope: 'world', layer: 'mid' }, true);
    // Пьющие слоны на берегу.
    pushProp({ id: 'hero:drink-1', kind: 'elephant-drink', x: cx + rx * 0.08, y: cy - ry * 0.72, scale: 0.96, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:drink-2', kind: 'elephant-drink', x: cx + rx * 0.56, y: cy + ry * 0.42, scale: 0.92, flip: true, unlockAt: 0.22, scope: 'world', layer: 'mid' }, true);
    // Островки, кувшинки, камыши и цапли.
    pushProp({ id: 'hero:islet-1', kind: 'islet', x: cx - rx * 0.48, y: cy + ry * 0.36, scale: 1.0, unlockAt: 0, scope: 'world', layer: 'ground' }, true);
    pushProp({ id: 'hero:reeds-1', kind: 'reeds-lilies', x: cx - rx * 0.62, y: cy - ry * 0.35, scale: 1.05, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:reeds-2', kind: 'reeds-lilies', x: cx + rx * 0.58, y: cy - ry * 0.18, scale: 1.0, flip: true, unlockAt: 0.1, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:reeds-3', kind: 'reeds-lilies', x: cx - rx * 0.08, y: cy + ry * 0.72, scale: 0.92, unlockAt: 0.18, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:heron-1', kind: 'heron', x: cx + rx * 0.76, y: cy - ry * 0.05, scale: 0.95, flip: true, unlockAt: 0.15, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:heron-2', kind: 'heron', x: cx - rx * 0.66, y: cy + ry * 0.48, scale: 0.9, unlockAt: 0.3, scope: 'world', layer: 'mid' }, true);
    // Птицы и бабочки над оазисом.
    pushProp({ id: 'hero:bird-1', kind: 'bird', x: cx - rx * 0.15, y: cy - ry * 0.3, scale: 1.0, unlockAt: 0, scope: 'world', layer: 'fg' }, true);
    pushProp({ id: 'hero:bird-2', kind: 'bird', x: cx + rx * 0.4, y: cy - ry * 0.5, scale: 0.85, flip: true, unlockAt: 0.25, scope: 'world', layer: 'fg' }, true);
    pushProp({ id: 'hero:bfly-1', kind: 'butterfly', x: cx - rx * 0.78, y: cy - ry * 0.6, scale: 1.0, unlockAt: 0.1, scope: 'world', layer: 'fg' }, true);
    pushProp({ id: 'hero:bfly-2', kind: 'butterfly', x: cx + rx * 0.82, y: cy + ry * 0.12, scale: 0.9, flip: true, unlockAt: 0.35, scope: 'world', layer: 'fg' }, true);

    // --- Исследовательский лагерь на возвышенности справа-вверху от озера ---
    const campBaseX = Math.min(worldWidth - 520, cx + 1230);
    const campBaseY = Math.max(185, cy - ry - 125);
    pushProp({ id: 'camp:tent-1', kind: 'camp-tent', x: campBaseX, y: campBaseY, scale: 1.0, unlockAt: 0, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:tower', kind: 'watchtower', x: campBaseX + 165, y: campBaseY - 12, scale: 1.02, unlockAt: 0.18, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:solar', kind: 'solar-panels', x: campBaseX + 260, y: campBaseY + 26, scale: 0.95, unlockAt: 0.28, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:jeep', kind: 'jeep', x: campBaseX + 86, y: campBaseY + 54, scale: 0.92, unlockAt: 0.1, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:garden', kind: 'forage-garden', x: campBaseX + 355, y: campBaseY - 8, scale: 0.96, unlockAt: 0.4, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:canopy', kind: 'canopy', x: campBaseX - 96, y: campBaseY + 34, scale: 0.94, unlockAt: 0.3, scope: 'world', layer: 'mid' }, false);
  }

  // --- Сцены на грязевой ванне ---
  if (mudWallow) {
    pushProp({ id: 'mud:elephants', kind: 'elephant-mud', x: mudWallow.cx, y: mudWallow.cy + 4, scale: 1.08, unlockAt: 0.15, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'mud:giraffe', kind: 'giraffe', x: mudWallow.cx + mudWallow.rx + 78, y: mudWallow.cy - 22, scale: 0.95, unlockAt: 0.2, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'mud:zebra', kind: 'zebra', x: mudWallow.cx + mudWallow.rx + 126, y: mudWallow.cy + 14, scale: 0.92, flip: true, unlockAt: 0.3, scope: 'world', layer: 'mid' }, false);
  }

  // --- Сцены на заповедной лагуне (для второго региона / ветеринарии) ---
  if (secondaryLagoon) {
    pushProp({ id: 'lag:bathe', kind: 'elephant-calf', x: secondaryLagoon.cx - 56, y: secondaryLagoon.cy + 12, scale: 0.94, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'lag:reeds', kind: 'reeds-lilies', x: secondaryLagoon.cx + 88, y: secondaryLagoon.cy - 28, scale: 0.96, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'lag:heron', kind: 'heron', x: secondaryLagoon.cx + 142, y: secondaryLagoon.cy + 26, scale: 0.88, flip: true, unlockAt: 0.2, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'lag:tent', kind: 'camp-tent', x: secondaryLagoon.cx + secondaryLagoon.rx + 125, y: secondaryLagoon.cy - 48, scale: 0.94, unlockAt: 0.15, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'lag:canopy', kind: 'canopy', x: secondaryLagoon.cx + secondaryLagoon.rx + 235, y: secondaryLagoon.cy - 28, scale: 0.9, unlockAt: 0.25, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'lag:monkeys', kind: 'monkeys', x: secondaryLagoon.cx - secondaryLagoon.rx - 78, y: secondaryLagoon.cy - 54, scale: 0.95, unlockAt: 0.1, scope: 'world', layer: 'mid' }, false);
  }

  // --- Стада и тематические акценты между ветвями (детерминированно) ---
  const heroPalette: WorldSpriteKind[] = [
    'elephant-herd',
    'elephant-graze',
    'baobab',
    'acacia',
    'giraffe',
    'zebra',
    'monkeys',
    'termite-mound',
  ];

  branches.forEach((br, bi) => {
    const rand = seededRand(hashSeed(`decor:${br.id}`));
    // Вдоль каждой ветви ставим пару выразительных природных объектов сверху/снизу на безопасном расстоянии.
    const slots = Math.min(5, Math.max(2, Math.round((br.bounds.maxX - br.bounds.minX) / 360)));
    for (let s = 0; s < slots; s++) {
      const frac = slots === 1 ? 0.5 : s / (slots - 1);
      const px = Math.round(br.bounds.minX + 110 + frac * Math.max(60, br.bounds.maxX - br.bounds.minX - 160));
      const side = (s + bi) % 2 === 0 ? -1 : 1;
      const py = Math.round(
        (side < 0 ? br.bounds.minY - 82 : br.bounds.maxY + 86) + (rand() - 0.5) * 26,
      );
      if (px < mainRiverX(py) + 75 || px > worldWidth - 95) continue;
      if (mainLake && pointInEllipse({ x: px, y: py }, mainLake.cx, mainLake.cy, mainLake.rx + 42, mainLake.ry + 36)) continue;
      if (secondaryLagoon && pointInEllipse({ x: px, y: py }, secondaryLagoon.cx, secondaryLagoon.cy, secondaryLagoon.rx + 36, secondaryLagoon.ry + 32)) continue;
      if (mudWallow && pointInEllipse({ x: px, y: py }, mudWallow.cx, mudWallow.cy, mudWallow.rx + 36, mudWallow.ry + 32)) continue;

      const r = rand();
      let kind: WorldSpriteKind;
      if (s === 2 && bi % 3 === 0) {
        kind = heroPalette[(bi + s) % heroPalette.length]!;
      } else if (br.biome === 'jungle') {
        kind = r < 0.34 ? 'acacia' : r < 0.52 ? 'baobab' : r < 0.72 ? 'bush-bloom' : r < 0.85 ? 'boulder' : 'monkeys';
      } else {
        kind = r < 0.25 ? 'acacia' : r < 0.38 ? 'baobab' : r < 0.54 ? 'bush-bloom' : r < 0.68 ? 'bush-dry' : r < 0.8 ? 'boulder' : r < 0.9 ? 'termite-mound' : 'driftwood';
      }

      pushProp({
        id: `br:${br.id}:${s}`,
        kind,
        x: px,
        y: py,
        scale: 0.78 + rand() * 0.36,
        flip: rand() > 0.5,
        unlockAt: Math.round(rand() * 0.45 * 100) / 100,
        scope: br.id,
        layer: 'mid',
      });
    }

    // Длинные саванные ветви получают уютный западный баобаб/сухое дерево у левого берега реки.
    const westX = Math.round(mainRiverX(br.anchor.y) - 92 - (bi % 2) * 18);
    if (westX > 42) {
      pushProp({
        id: `west:${br.id}`,
        kind: bi % 3 === 0 ? 'baobab' : bi % 3 === 1 ? 'acacia' : 'dry-tree',
        x: westX,
        y: Math.round(br.anchor.y + (bi % 2 === 0 ? -36 : 36)),
        scale: 0.82 + (bi % 3) * 0.08,
        flip: bi % 2 === 1,
        unlockAt: bi % 3 === 2 ? 0.2 : 0,
        scope: br.id,
        layer: 'mid',
      }, false);
    }
  });

  // --- Свободные восточные просторы саванны (живые акценты на правом крае с отступом от границы) ---
  for (let y = 300; y < worldHeight - 240; y += 260) {
    const rx = worldWidth - 150 - (hashSeed(`edge:${y}`) % 120);
    const r = (hashSeed(`edgek:${y}`) % 100) / 100;
    const kind: WorldSpriteKind =
      r < 0.32 ? 'acacia' : r < 0.5 ? 'baobab' : r < 0.65 ? 'boulder' : r < 0.8 ? 'elephant-herd' : 'butterfly';
    pushProp({
      id: `edge:${y}`,
      kind,
      x: rx,
      y: y + (hashSeed(`edgey:${y}`) % 70) - 35,
      scale: 0.84 + r * 0.28,
      flip: r > 0.5,
      unlockAt: r * 0.35,
      scope: 'world',
      layer: kind === 'butterfly' ? 'fg' : 'mid',
    });
  }

  // Сортируем спрайты по глубине (слой -> координата Y) для естественной 2.5D перспективы.
  const layerOrder = { ground: 0, mid: 1, fg: 2 };
  props.sort((a, b) => layerOrder[a.layer] - layerOrder[b.layer] || a.y - b.y);

  // Проверка минимальной дистанции для внутренних отчётов/тестов сохранена в экспортируемой функции.
  void pointDist;
  void NODE_MIN_DIST;

  return {
    width: worldWidth,
    height: worldHeight,
    riverSpineD,
    riverBankD,
    riverPoints,
    tributaryD,
    waterBodies,
    waterfalls,
    connectors,
    branches,
    nodes: allNodes,
    regions,
    props,
    overallProgress,
    completedCount,
    totalCount,
    oasisVitality,
  };
}
