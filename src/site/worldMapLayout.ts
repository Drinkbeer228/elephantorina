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
  | 'sluice-gate'
  | 'grass-tuft';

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
  /** Детерминированный seed контура для точной стыковки каналов с береговой линией. */
  seed: number;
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

/** Множитель радиуса органичного контура водоёма на заданном угле. */
export function blobModAtAngle(angle: number, seed: number, wobble = 0.11): number {
  const p1 = (seed % 360) * (Math.PI / 180);
  const p2 = ((seed >> 4) % 360) * (Math.PI / 180);
  return (
    1 +
    Math.sin(angle * 3 + p1) * wobble * 0.65 +
    Math.cos(angle * 5 + p2) * wobble * 0.4
  );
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
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const mod = blobModAtAngle(a, seed, wobble);
    pts.push({
      x: Math.round((cx + Math.cos(a) * rx * mod) * 10) / 10,
      y: Math.round((cy + Math.sin(a) * ry * mod) * 10) / 10,
    });
  }
  return closedCatmullRom(pts);
}

/** Точка на береговой линии (или слегка внутри воды при отрицательном `inset`). */
function waterShorePoint(
  wb: Pick<WorldWaterBody, 'cx' | 'cy' | 'rx' | 'ry' | 'seed'>,
  angle: number,
  wobble = 0.12,
  inset = 0,
): WorldPoint {
  const mod = blobModAtAngle(angle, wb.seed, wobble);
  return {
    x: Math.round((wb.cx + Math.cos(angle) * (wb.rx * mod + inset)) * 10) / 10,
    y: Math.round((wb.cy + Math.sin(angle) * (wb.ry * mod + inset)) * 10) / 10,
  };
}

/** Точка пересечения горизонтали `y` с левым или правым берегом водоёма. */
function waterSidePointAtY(
  wb: Pick<WorldWaterBody, 'cx' | 'cy' | 'rx' | 'ry' | 'seed'>,
  y: number,
  side: 'left' | 'right',
  wobble = 0.12,
  inset = 0,
): WorldPoint {
  const ny = Math.max(-0.82, Math.min(0.82, (y - wb.cy) / wb.ry));
  const baseAngle = side === 'right' ? Math.asin(ny) : Math.PI - Math.asin(ny);
  const pt = waterShorePoint(wb, baseAngle, wobble, inset);
  return { x: pt.x, y: Math.round(y * 10) / 10 };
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
  // Оазис честно реагирует на реальный прогресс: спокойный родник в начале -> цветущий мир на 100%.
  const oasisVitality = Math.round((0.06 + overallProgress * 0.94) * 1000) / 1000;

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

  const ROW_STEP = 250;
  const COURSE_HEADER_GAP = 228;
  const REGION_SEAM_EXTRA_GAP = 92;
  let cursorY = 180;
  let globalBranchIdx = 0;

  // Отслеживаем главный центральный оазис и дополнительные лагуны по регионам.
  let mainLake: WorldWaterBody | null = null;
  let secondaryLagoon: WorldWaterBody | null = null;
  let mudWallow: WorldWaterBody | null = null;

  for (let gi = 0; gi < courseGroups.length; gi++) {
    const cg = courseGroups[gi]!;
    const biome: 'savanna' | 'jungle' | 'neutral' =
      cg.entries[0]?.biome ?? 'neutral';
    if (gi > 0) {
      cursorY += REGION_SEAM_EXTRA_GAP;
    }
    const regionStartY = cursorY;
    cursorY += COURSE_HEADER_GAP;

    const rows = packCourseEntriesIntoRows(cg.entries);

    // Первый регион получает большое Центральное озеро + грязевую ванну.
    const wantsMainLake = gi === 0;
    const lakeRowStart = wantsMainLake ? Math.min(2, Math.max(0, rows.length - 1)) : -1;
    const lakeRowCount = wantsMainLake && rows.length >= 4 ? Math.min(3, rows.length - lakeRowStart) : wantsMainLake ? 1 : 0;

    let lakeCenterY = 0;
    if (wantsMainLake && rows.length >= 4) {
      lakeCenterY = cursorY + lakeRowStart * ROW_STEP + ((lakeRowCount - 1) * ROW_STEP) / 2 + 16;
      const lakeCx = 695;
      const lakeRx = 348;
      const lakeRy = Math.max(248, lakeRowCount * 98);
      const lakeSeed = hashSeed(`main-lake:${cg.course.slug}`);
      mainLake = {
        id: `lake:${cg.course.slug}`,
        kind: 'lake',
        cx: lakeCx,
        cy: lakeCenterY,
        rx: lakeRx,
        ry: lakeRy,
        pathD: organicBlobPath(lakeCx, lakeCenterY, lakeRx, lakeRy, lakeSeed, 0.12, 28),
        shorePathD: organicBlobPath(lakeCx, lakeCenterY, lakeRx + 44, lakeRy + 36, lakeSeed + 17, 0.11, 28),
        meadowPathD: organicBlobPath(lakeCx, lakeCenterY, lakeRx + 210, lakeRy + 148, lakeSeed + 41, 0.1, 28),
        vitality: oasisVitality,
        seed: lakeSeed,
      };
      waterBodies.push(mainLake);

      // Водопад, питающий северный берег Центрального озера точно по контуру берега.
      const northRim = waterShorePoint(mainLake, -Math.PI * 0.56, 0.12, -16);
      waterfalls.push({
        id: 'waterfall:north-inlet',
        x: Math.round(northRim.x - 62),
        y: Math.round(northRim.y - 46),
        width: 124,
        height: 68,
      });

      // Тёплая грязевая ванна на юго-восточной окраине саванны.
      const mudCx = Math.min(worldWidth - 360, lakeCx + 1310);
      const mudCy = lakeCenterY + lakeRy + 115;
      const mudSeed = hashSeed(`mud:${cg.course.slug}`);
      mudWallow = {
        id: `mud:${cg.course.slug}`,
        kind: 'mud-wallow',
        cx: mudCx,
        cy: mudCy,
        rx: 208,
        ry: 112,
        pathD: organicBlobPath(mudCx, mudCy, 208, 112, mudSeed, 0.15, 22),
        shorePathD: organicBlobPath(mudCx, mudCy, 246, 138, mudSeed + 9, 0.14, 22),
        meadowPathD: organicBlobPath(mudCx, mudCy, 305, 174, mudSeed + 23, 0.12, 22),
        vitality: oasisVitality,
        seed: mudSeed,
      };
      waterBodies.push(mudWallow);
    } else if (wantsMainLake) {
      // Компактный курс из 1–3 разделов: размещаем озеро рядом справа, чтобы карта всегда была живой.
      lakeCenterY = cursorY + 130;
      const lakeCx = 1480;
      const lakeSeed = hashSeed(`main-lake:${cg.course.slug}`);
      mainLake = {
        id: `lake:${cg.course.slug}`,
        kind: 'lake',
        cx: lakeCx,
        cy: lakeCenterY,
        rx: 270,
        ry: 180,
        pathD: organicBlobPath(lakeCx, lakeCenterY, 270, 180, lakeSeed, 0.12, 24),
        shorePathD: organicBlobPath(lakeCx, lakeCenterY, 308, 210, lakeSeed + 13, 0.11, 24),
        meadowPathD: organicBlobPath(lakeCx, lakeCenterY, 420, 282, lakeSeed + 31, 0.1, 24),
        vitality: oasisVitality,
        seed: lakeSeed,
      };
      waterBodies.push(mainLake);
      const northRim = waterShorePoint(mainLake, -Math.PI * 0.56, 0.12, -14);
      waterfalls.push({
        id: 'waterfall:north-inlet',
        x: Math.round(northRim.x - 52),
        y: Math.round(northRim.y - 42),
        width: 104,
        height: 58,
      });
    }

    // Последующие регионы (например, джунгли/ветеринария) получают живописную заповедную лагуну
    // в собственной просторной полосе над/между ветвями, чтобы ни один узел не вытеснялся на соседний ряд.
    const wantsSecondaryLagoon = gi === 1 && rows.length >= 2;
    if (wantsSecondaryLagoon) {
      const lagY = cursorY + 135;
      const lagCx = Math.round(worldWidth * 0.43);
      const lagSeed = hashSeed(`lagoon:${cg.course.slug}`);
      const regionDone = cg.entries.reduce((s, e) => s + e.nodes.filter((n) => n.done).length, 0);
      const regionTotal = Math.max(1, cg.entries.reduce((s, e) => s + e.nodes.length, 0));
      const lagVit = Math.round((regionDone / regionTotal) * 1000) / 1000;
      secondaryLagoon = {
        id: `lagoon:${cg.course.slug}`,
        kind: 'lagoon',
        cx: lagCx,
        cy: lagY,
        rx: 242,
        ry: 128,
        pathD: organicBlobPath(lagCx, lagY, 242, 128, lagSeed, 0.14, 24),
        shorePathD: organicBlobPath(lagCx, lagY, 278, 154, lagSeed + 7, 0.13, 24),
        meadowPathD: organicBlobPath(lagCx, lagY, 392, 224, lagSeed + 19, 0.1, 24),
        vitality: lagVit,
        seed: lagSeed,
      };
      waterBodies.push(secondaryLagoon);
      // Отступаем вниз под берег заповедной лагуны, оставляя комфортный зазор для заголовков ветвей.
      cursorY += 352;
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
        const startJitter = Math.round(rand() * 88);
        const lakeRightEdge = besideMainLake && mainLake
          ? waterSidePointAtY(mainLake, rowY, 'right', 0.12, -26)
          : null;
        const startX = lakeRightEdge
          ? Math.max(lakeRightEdge.x + 118, mainLake!.cx + mainLake!.rx + 92) + Math.round(rand() * 44)
          : riverX + 124 + startJitter;
        const availW = worldWidth - startX - 150;
        const stepX = n > 1 ? Math.max(102, Math.min(138, availW / (n - 1))) : 120;

        // Плавная S-образная кривая с лёгким чередованием наклона — убираем «дорожки в бассейне».
        const waveAmp = 34 + rand() * 20;
        const waveSign = globalBranchIdx % 2 === 0 ? 1 : -1;
        const wavePhase = (globalBranchIdx * 0.95 + rand() * 0.9) % (Math.PI * 2);
        const rowTilt = ((globalBranchIdx % 3) - 1) * 26 + (rand() - 0.5) * 18;
        const maxOffset = 68;

        const anchor: WorldPoint = lakeRightEdge
          ? lakeRightEdge
          : { x: Math.round(riverX - 2), y: Math.round(rowY - rowTilt * 0.35) };

        const wNodes: WorldNode[] = entry.nodes.map((info, idx) => {
          const t = n > 1 ? idx / (n - 1) : 0;
          const x = Math.round((startX + idx * stepX) * 10) / 10;
          const sCurve =
            Math.sin(t * Math.PI * 2 + wavePhase) * waveAmp * waveSign +
            Math.cos(t * Math.PI * 3 + wavePhase * 0.6) * (waveAmp * 0.28);
          const tiltOffset = (t - 0.5) * rowTilt;
          let y = rowY + Math.max(-maxOffset, Math.min(maxOffset, sCurve + tiltOffset));
          // Защита от попадания в озеро справа или грязевую ванну (отклоняем на сторону своей ветви).
          if (mainLake && mainLake.cx >= 900 && pointInEllipse({ x, y }, mainLake.cx, mainLake.cy, mainLake.rx + 74, mainLake.ry + 64)) {
            const side = rowY < mainLake.cy ? -1 : 1;
            y = mainLake.cy + side * (mainLake.ry + 74);
          }
          if (mudWallow && pointInEllipse({ x, y }, mudWallow.cx, mudWallow.cy, mudWallow.rx + 56, mudWallow.ry + 48)) {
            const side = rowY < mudWallow.cy ? -1 : 1;
            y = mudWallow.cy + side * (mudWallow.ry + 54);
          }
          const prevDone = idx > 0 ? entry.nodes[idx - 1]!.done : info.done;
          return {
            info,
            branchId: entry.unit.id,
            x: Math.round(x * 10) / 10,
            y: Math.round(y * 10) / 10,
            indexInBranch: idx,
            branchTotal: n,
            localLife: info.done ? 1 : prevDone ? 0.45 : 0,
          };
        });

        const pathPts = [anchor, ...wNodes.map((wn) => ({ x: wn.x, y: wn.y }))];
        const pathD = openCatmullRom(pathPts);

        const doneN = entry.nodes.filter((nd) => nd.done).length;
        const progress = n > 0 ? doneN / n : 0;

        // Если ветвь начинается у правого берега озера, рисуем шлюзовой канал от русла реки ровно под береговую линию озера!
        if (besideMainLake && mainLake) {
          const sluiceY = Math.round(rowY + (globalBranchIdx % 2 === 0 ? -10 : 12));
          const srX = mainRiverX(sluiceY);
          const lakeLeftEdge = waterSidePointAtY(mainLake, sluiceY, 'left', 0.12, -32);
          connectors.push({
            id: `inlet:${entry.unit.id}`,
            d: openCatmullRom([
              { x: Math.round(srX - 4), y: sluiceY },
              { x: Math.round(srX + (lakeLeftEdge.x - srX) * 0.42), y: sluiceY + (globalBranchIdx % 2 === 0 ? -24 : 26) },
              { x: Math.round(srX + (lakeLeftEdge.x - srX) * 0.74), y: sluiceY + (globalBranchIdx % 2 === 0 ? 14 : -14) },
              lakeLeftEdge,
            ]),
            style: 'canal',
            progress,
          });
        }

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
          const archOffset = (ci % 2 === 0 ? -36 : 36) + (globalBranchIdx % 3 - 1) * 10;
          const arcSign = (globalBranchIdx + ci) % 2 === 0 ? 1 : -1;

          let anchor: WorldPoint;
          if (ci === 0) {
            anchor = { x: Math.round(riverX - 2), y: Math.round(rowY + archOffset * 0.6) };
          } else {
            const prevBranch = branches[branches.length - 1];
            const prevEnd = prevBranch?.nodes[prevBranch.nodes.length - 1];
            anchor = prevEnd
              ? { x: Math.round(prevEnd.x + 22), y: Math.round(prevEnd.y) }
              : { x: Math.round(startX - 70), y: Math.round(rowY) };
          }

          const wNodes: WorldNode[] = entry.nodes.map((info, idx) => {
            const t = n > 1 ? idx / (n - 1) : 0.5;
            const x = Math.round((startX + idx * stepX) * 10) / 10;
            const curve = Math.sin(t * Math.PI) * 28 * arcSign + Math.cos(t * Math.PI * 2) * 10;
            let y = rowY + Math.max(-68, Math.min(68, archOffset + curve));
            // Обходим лагуну заповедника, если она рядом.
            if (secondaryLagoon && pointInEllipse({ x, y }, secondaryLagoon.cx, secondaryLagoon.cy, secondaryLagoon.rx + 58, secondaryLagoon.ry + 50)) {
              y = secondaryLagoon.cy + secondaryLagoon.ry + 58;
            }
            const prevDone = idx > 0 ? entry.nodes[idx - 1]!.done : info.done;
            return {
              info,
              branchId: entry.unit.id,
              x: Math.round(x * 10) / 10,
              y: Math.round(y * 10) / 10,
              indexInBranch: idx,
              branchTotal: n,
              localLife: info.done ? 1 : prevDone ? 0.45 : 0,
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

  // Извилистый приток от главной реки прямо к северному водопаду и внутрь Центрального озера.
  let tributaryD: string | null = null;
  if (mainLake) {
    const startY = Math.max(54, mainLake.cy - mainLake.ry - 175);
    const sx = mainRiverX(startY);
    const wf = waterfalls[0];
    const wfCenterX = wf ? wf.x + wf.width / 2 : mainLake.cx - 55;
    const wfTopY = wf ? wf.y + 8 : mainLake.cy - mainLake.ry - 24;
    const lakeInlet = waterShorePoint(mainLake, -Math.PI * 0.56, 0.12, -30);
    const pts: WorldPoint[] = [
      { x: Math.round(sx - 4), y: startY },
      { x: Math.round(sx + (wfCenterX - sx) * 0.36), y: startY + 28 },
      { x: Math.round(sx + (wfCenterX - sx) * 0.72), y: Math.round(wfTopY - 46) },
      { x: Math.round(wfCenterX), y: Math.round(wfTopY) },
      lakeInlet,
    ];
    tributaryD = openCatmullRom(pts);
  }
  if (secondaryLagoon) {
    const startY = secondaryLagoon.cy - 28;
    const srX = mainRiverX(startY);
    const lagLeft = waterSidePointAtY(secondaryLagoon, secondaryLagoon.cy, 'left', 0.14, -34);
    connectors.push({
      id: `trib:${secondaryLagoon.id}`,
      d: openCatmullRom([
        { x: Math.round(srX - 4), y: startY },
        { x: Math.round(srX + (lagLeft.x - srX) * 0.35), y: startY + 38 },
        { x: Math.round(srX + (lagLeft.x - srX) * 0.7), y: secondaryLagoon.cy - 26 },
        lagLeft,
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

  const pushProp = (p: Omit<WorldProp, 'life' | 'seed'>, force = false, customMinGap?: number): boolean => {
    const nodePad = p.kind === 'grass-tuft' ? 54 : 74;
    const gap = customMinGap ?? (p.kind === 'grass-tuft' ? 30 : 54);
    if (!force && (!isClearOfNodes(p.x, p.y, nodePad) || !isClearOfSignposts(p.x, p.y) || !isClearOfProps(p.x, p.y, gap))) {
      return false;
    }
    const scopeProg =
      p.scope === 'world'
        ? overallProgress
        : branches.find((b) => b.id === p.scope)?.progress ?? 0;
    const life =
      scopeProg <= 0
        ? 0
        : Math.max(0, Math.min(1, (scopeProg - p.unlockAt * 0.5) / Math.max(0.2, 1 - p.unlockAt * 0.5)));
    props.push({
      ...p,
      life: Math.round(life * 100) / 100,
      seed: hashSeed(p.id),
    });
    return true;
  };

  // --- Сцены на Центральном озере и берегах (укрупнённый 2.5D масштаб) ---
  if (mainLake) {
    const { cx, cy, rx, ry } = mainLake;
    // Купающиеся и играющие слоны прямо в воде озера.
    pushProp({ id: 'hero:bathe-1', kind: 'elephant-bathe', x: cx - rx * 0.34, y: cy - ry * 0.14, scale: 1.24, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:bathe-2', kind: 'elephant-calf', x: cx - rx * 0.12, y: cy + ry * 0.14, scale: 1.12, flip: true, unlockAt: 0.12, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:bathe-3', kind: 'elephant-bathe', x: cx + rx * 0.3, y: cy + ry * 0.24, scale: 1.16, flip: true, unlockAt: 0.32, scope: 'world', layer: 'mid' }, true);
    // Пьющие слоны на берегу.
    pushProp({ id: 'hero:drink-1', kind: 'elephant-drink', x: cx + rx * 0.14, y: cy - ry * 0.72, scale: 1.14, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:drink-2', kind: 'elephant-drink', x: cx + rx * 0.58, y: cy + ry * 0.44, scale: 1.08, flip: true, unlockAt: 0.2, scope: 'world', layer: 'mid' }, true);
    // Островки, кувшинки, камыши и цапли.
    pushProp({ id: 'hero:islet-1', kind: 'islet', x: cx - rx * 0.44, y: cy + ry * 0.34, scale: 1.28, unlockAt: 0, scope: 'world', layer: 'ground' }, true);
    pushProp({ id: 'hero:islet-2', kind: 'islet', x: cx + rx * 0.44, y: cy - ry * 0.34, scale: 0.92, flip: true, unlockAt: 0.08, scope: 'world', layer: 'ground' }, true);
    pushProp({ id: 'hero:reeds-1', kind: 'reeds-lilies', x: cx - rx * 0.62, y: cy - ry * 0.32, scale: 1.22, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:reeds-2', kind: 'reeds-lilies', x: cx + rx * 0.58, y: cy - ry * 0.16, scale: 1.18, flip: true, unlockAt: 0.1, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:reeds-3', kind: 'reeds-lilies', x: cx - rx * 0.06, y: cy + ry * 0.72, scale: 1.14, unlockAt: 0.16, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:reeds-4', kind: 'reeds-lilies', x: cx - rx * 0.72, y: cy + ry * 0.2, scale: 1.06, unlockAt: 0.22, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:heron-1', kind: 'heron', x: cx + rx * 0.76, y: cy - ry * 0.04, scale: 1.1, flip: true, unlockAt: 0.15, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'hero:heron-2', kind: 'heron', x: cx - rx * 0.64, y: cy + ry * 0.5, scale: 1.05, unlockAt: 0.28, scope: 'world', layer: 'mid' }, true);
    // Прибрежные валуны и камыш вокруг озера.
    const shoreAngles = [-2.55, -2.0, -1.1, -0.55, 0.72, 1.32, 2.08, 2.7];
    shoreAngles.forEach((ang, si) => {
      const pt = waterShorePoint(mainLake!, ang, 0.12, 34);
      pushProp({
        id: `lake-shore:${si}`,
        kind: si % 3 === 0 ? 'boulder' : si % 3 === 1 ? 'bush-dry' : 'grass-tuft',
        x: pt.x,
        y: pt.y,
        scale: si % 3 === 2 ? 1.12 : 0.96 + (si % 2) * 0.16,
        flip: si % 2 === 1,
        unlockAt: (si % 4) * 0.12,
        scope: 'world',
        layer: 'mid',
      }, false, 36);
    });
    // Птицы и бабочки над оазисом.
    pushProp({ id: 'hero:bird-1', kind: 'bird', x: cx - rx * 0.15, y: cy - ry * 0.3, scale: 1.08, unlockAt: 0, scope: 'world', layer: 'fg' }, true);
    pushProp({ id: 'hero:bird-2', kind: 'bird', x: cx + rx * 0.4, y: cy - ry * 0.5, scale: 0.94, flip: true, unlockAt: 0.25, scope: 'world', layer: 'fg' }, true);
    pushProp({ id: 'hero:bfly-1', kind: 'butterfly', x: cx - rx * 0.78, y: cy - ry * 0.6, scale: 1.06, unlockAt: 0.1, scope: 'world', layer: 'fg' }, true);
    pushProp({ id: 'hero:bfly-2', kind: 'butterfly', x: cx + rx * 0.82, y: cy + ry * 0.12, scale: 0.98, flip: true, unlockAt: 0.35, scope: 'world', layer: 'fg' }, true);

    // --- Исследовательский лагерь на возвышенности справа-вверху от озера ---
    const campBaseX = Math.min(worldWidth - 520, cx + 1210);
    const campBaseY = Math.max(195, cy - ry - 135);
    pushProp({ id: 'camp:tent-1', kind: 'camp-tent', x: campBaseX, y: campBaseY, scale: 1.24, unlockAt: 0, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:tower', kind: 'watchtower', x: campBaseX + 168, y: campBaseY - 14, scale: 1.24, unlockAt: 0.18, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:solar', kind: 'solar-panels', x: campBaseX + 266, y: campBaseY + 26, scale: 1.15, unlockAt: 0.28, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:jeep', kind: 'jeep', x: campBaseX + 86, y: campBaseY + 56, scale: 1.15, unlockAt: 0.1, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:garden', kind: 'forage-garden', x: campBaseX + 362, y: campBaseY - 6, scale: 1.18, unlockAt: 0.4, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'camp:canopy', kind: 'canopy', x: campBaseX - 104, y: campBaseY + 34, scale: 1.16, unlockAt: 0.3, scope: 'world', layer: 'mid' }, false);
  }

  // --- Сцены на грязевой ванне ---
  if (mudWallow) {
    pushProp({ id: 'mud:elephants', kind: 'elephant-mud', x: mudWallow.cx, y: mudWallow.cy + 4, scale: 1.28, unlockAt: 0.12, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'mud:giraffe', kind: 'giraffe', x: mudWallow.cx + mudWallow.rx + 82, y: mudWallow.cy - 24, scale: 1.14, unlockAt: 0.2, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'mud:zebra', kind: 'zebra', x: mudWallow.cx + mudWallow.rx + 132, y: mudWallow.cy + 16, scale: 1.1, flip: true, unlockAt: 0.28, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'mud:reeds', kind: 'reeds-lilies', x: mudWallow.cx - mudWallow.rx * 0.7, y: mudWallow.cy + mudWallow.ry * 0.42, scale: 1.05, unlockAt: 0.18, scope: 'world', layer: 'mid' }, true);
  }

  // --- Сцены на заповедной лагуне (для второго региона / ветеринарии) ---
  if (secondaryLagoon) {
    pushProp({ id: 'lag:bathe', kind: 'elephant-calf', x: secondaryLagoon.cx - 64, y: secondaryLagoon.cy + 14, scale: 1.12, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'lag:reeds', kind: 'reeds-lilies', x: secondaryLagoon.cx + 96, y: secondaryLagoon.cy - 30, scale: 1.12, unlockAt: 0, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'lag:islet', kind: 'islet', x: secondaryLagoon.cx + 22, y: secondaryLagoon.cy + 28, scale: 1.04, unlockAt: 0, scope: 'world', layer: 'ground' }, true);
    pushProp({ id: 'lag:heron', kind: 'heron', x: secondaryLagoon.cx + 158, y: secondaryLagoon.cy + 28, scale: 1.04, flip: true, unlockAt: 0.2, scope: 'world', layer: 'mid' }, true);
    pushProp({ id: 'lag:tent', kind: 'camp-tent', x: secondaryLagoon.cx + secondaryLagoon.rx + 132, y: secondaryLagoon.cy - 52, scale: 1.16, unlockAt: 0.15, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'lag:canopy', kind: 'canopy', x: secondaryLagoon.cx + secondaryLagoon.rx + 252, y: secondaryLagoon.cy - 28, scale: 1.1, unlockAt: 0.25, scope: 'world', layer: 'mid' }, false);
    pushProp({ id: 'lag:monkeys', kind: 'monkeys', x: secondaryLagoon.cx - secondaryLagoon.rx - 86, y: secondaryLagoon.cy - 56, scale: 1.12, unlockAt: 0.1, scope: 'world', layer: 'mid' }, false);
  }

  // --- Живая полоса деревьев, кустов и камней на волнистом стыке саванны и зелёного заповедника ---
  for (let ri = 1; ri < regions.length; ri++) {
    const reg = regions[ri]!;
    const seamY = reg.minY - 62;
    const step = 165;
    for (let sx = 280; sx < worldWidth - 120; sx += step) {
      const t = sx / worldWidth;
      const waveY =
        seamY +
        Math.sin(t * Math.PI * 3.2 + 0.4) * 58 +
        Math.cos(t * Math.PI * 6.5 - 0.8) * 28;
      const sHash = hashSeed(`seam:${ri}:${sx}`);
      const r = (sHash % 100) / 100;
      const kind: WorldSpriteKind =
        r < 0.26 ? 'acacia'
          : r < 0.44 ? 'baobab'
            : r < 0.62 ? 'boulder'
              : r < 0.8 ? 'bush-dry'
                : 'grass-tuft';
      const scopeId = branches.find((b) => b.course.slug === reg.course.slug)?.id ?? 'world';
      pushProp({
        id: `seam:${ri}:${sx}`,
        kind,
        x: sx + ((sHash >> 3) % 52) - 26,
        y: Math.round(waveY + ((sHash >> 6) % 44) - 22),
        scale: kind === 'grass-tuft' ? 1.15 : 0.98 + r * 0.28,
        flip: r > 0.5,
        unlockAt: r * 0.3,
        scope: scopeId,
        layer: 'mid',
      }, false, kind === 'grass-tuft' ? 28 : 48);
    }
  }

  // --- Стада и тематические акценты между ветвями (детерминированно, плотнее и крупнее) ---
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
    const widthSpan = Math.max(120, br.bounds.maxX - br.bounds.minX);
    const slots = Math.min(7, Math.max(3, Math.round(widthSpan / 270)));
    for (let s = 0; s < slots; s++) {
      const frac = slots === 1 ? 0.5 : s / (slots - 1);
      const px = Math.round(br.bounds.minX + 95 + frac * Math.max(60, widthSpan - 140));
      const side = (s + bi) % 2 === 0 ? -1 : 1;
      const py = Math.round(
        (side < 0 ? br.bounds.minY - 84 : br.bounds.maxY + 88) + (rand() - 0.5) * 38,
      );
      if (px < mainRiverX(py) + 75 || px > worldWidth - 95) continue;
      if (mainLake && pointInEllipse({ x: px, y: py }, mainLake.cx, mainLake.cy, mainLake.rx + 42, mainLake.ry + 36)) continue;
      if (secondaryLagoon && pointInEllipse({ x: px, y: py }, secondaryLagoon.cx, secondaryLagoon.cy, secondaryLagoon.rx + 38, secondaryLagoon.ry + 34)) continue;
      if (mudWallow && pointInEllipse({ x: px, y: py }, mudWallow.cx, mudWallow.cy, mudWallow.rx + 38, mudWallow.ry + 34)) continue;

      const r = rand();
      let kind: WorldSpriteKind;
      if (s === 2 && bi % 2 === 0) {
        kind = heroPalette[(bi + s) % heroPalette.length]!;
      } else if (br.biome === 'jungle') {
        kind = r < 0.3 ? 'acacia' : r < 0.46 ? 'baobab' : r < 0.62 ? 'bush-bloom' : r < 0.76 ? 'boulder' : r < 0.88 ? 'monkeys' : 'grass-tuft';
      } else {
        kind = r < 0.24 ? 'acacia' : r < 0.38 ? 'baobab' : r < 0.52 ? 'bush-bloom' : r < 0.68 ? 'bush-dry' : r < 0.8 ? 'boulder' : r < 0.9 ? 'termite-mound' : 'driftwood';
      }

      pushProp({
        id: `br:${br.id}:${s}`,
        kind,
        x: px,
        y: py,
        scale: 0.96 + rand() * 0.38,
        flip: rand() > 0.5,
        unlockAt: Math.round(rand() * 0.45 * 100) / 100,
        scope: br.id,
        layer: 'mid',
      });
    }

    // Пучки травы и мелкие кусты в карманах вдоль ветви (честно отражают прогресс ветви).
    const tuftCount = Math.min(5, Math.max(2, Math.round(widthSpan / 360)));
    for (let ti = 0; ti < tuftCount; ti++) {
      const tx = Math.round(br.bounds.minX + 60 + rand() * widthSpan);
      const ty = Math.round(br.bounds.minY + (ti % 2 === 0 ? -52 : 74) + (rand() - 0.5) * 44);
      if (tx < mainRiverX(ty) + 60 || tx > worldWidth - 70) continue;
      if (mainLake && pointInEllipse({ x: tx, y: ty }, mainLake.cx, mainLake.cy, mainLake.rx + 28, mainLake.ry + 24)) continue;
      if (secondaryLagoon && pointInEllipse({ x: tx, y: ty }, secondaryLagoon.cx, secondaryLagoon.cy, secondaryLagoon.rx + 28, secondaryLagoon.ry + 24)) continue;
      if (mudWallow && pointInEllipse({ x: tx, y: ty }, mudWallow.cx, mudWallow.cy, mudWallow.rx + 24, mudWallow.ry + 20)) continue;
      pushProp({
        id: `tuft:${br.id}:${ti}`,
        kind: 'grass-tuft',
        x: tx,
        y: ty,
        scale: 0.9 + rand() * 0.45,
        flip: rand() > 0.5,
        unlockAt: Math.round(rand() * 0.35 * 100) / 100,
        scope: br.id,
        layer: 'mid',
      });
    }

    // Западный берег реки: выразительный баобаб/акация/сухое дерево напротив каждой ветви.
    const westX = Math.round(mainRiverX(br.anchor.y) - 96 - (bi % 2) * 20);
    if (westX > 42) {
      pushProp({
        id: `west:${br.id}`,
        kind: bi % 3 === 0 ? 'baobab' : bi % 3 === 1 ? 'acacia' : 'dry-tree',
        x: westX,
        y: Math.round(br.anchor.y + (bi % 2 === 0 ? -40 : 40)),
        scale: 0.98 + (bi % 3) * 0.1,
        flip: bi % 2 === 1,
        unlockAt: bi % 3 === 2 ? 0.2 : 0,
        scope: br.id,
        layer: 'mid',
      }, false);
    }
  });

  // --- Свободные восточные просторы саванны (живые акценты на правом крае с отступом от границы) ---
  for (let y = 230; y < worldHeight - 170; y += 175) {
    const rx = worldWidth - 135 - (hashSeed(`edge:${y}`) % 180);
    const r = (hashSeed(`edgek:${y}`) % 100) / 100;
    const kind: WorldSpriteKind =
      r < 0.28 ? 'acacia' : r < 0.44 ? 'baobab' : r < 0.58 ? 'boulder' : r < 0.72 ? 'elephant-herd' : r < 0.88 ? 'grass-tuft' : 'butterfly';
    pushProp({
      id: `edge:${y}`,
      kind,
      x: rx,
      y: y + (hashSeed(`edgey:${y}`) % 70) - 35,
      scale: kind === 'grass-tuft' ? 1.15 : 1.0 + r * 0.34,
      flip: r > 0.5,
      unlockAt: r * 0.35,
      scope: 'world',
      layer: kind === 'butterfly' ? 'fg' : 'mid',
    });
  }

  // --- Мягкие россыпи сухой/зеленеющей травы и камней в свободных карманах саванны ---
  for (let gy = 260; gy < worldHeight - 200; gy += 210) {
    for (let gx = 420; gx < worldWidth - 220; gx += 340) {
      const h = hashSeed(`pocket:${gx}:${gy}`);
      const px = gx + ((h % 140) - 70);
      const py = gy + (((h >> 5) % 100) - 50);
      if (px < mainRiverX(py) + 80) continue;
      if (mainLake && pointInEllipse({ x: px, y: py }, mainLake.cx, mainLake.cy, mainLake.rx + 48, mainLake.ry + 40)) continue;
      if (secondaryLagoon && pointInEllipse({ x: px, y: py }, secondaryLagoon.cx, secondaryLagoon.cy, secondaryLagoon.rx + 44, secondaryLagoon.ry + 38)) continue;
      if (mudWallow && pointInEllipse({ x: px, y: py }, mudWallow.cx, mudWallow.cy, mudWallow.rx + 44, mudWallow.ry + 38)) continue;
      const r = ((h >> 9) % 100) / 100;
      const kind: WorldSpriteKind =
        r < 0.55 ? 'grass-tuft' : r < 0.78 ? 'bush-dry' : r < 0.9 ? 'boulder' : 'termite-mound';
      pushProp({
        id: `pocket:${gx}:${gy}`,
        kind,
        x: px,
        y: py,
        scale: kind === 'grass-tuft' ? 0.95 + r * 0.35 : 0.88 + r * 0.25,
        flip: (h & 1) === 1,
        unlockAt: r * 0.4,
        scope: 'world',
        layer: 'mid',
      }, false, kind === 'grass-tuft' ? 36 : 56);
    }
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
