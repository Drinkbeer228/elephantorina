import type { CastSide, NodeCastSlot } from './pathCast';
import { resolveRegistryBiome, type CourseRegistryFile } from '../content-model/courseRegistry';

export type PathBiome = 'jungle' | 'savanna';

export const JUNGLE_COURSE_SLUG = 'veterinary';
export const SAVANNA_COURSE_SLUG = 'slonovedenie';

export function biomeForCourse(slug: string | undefined, registry?: CourseRegistryFile): PathBiome | null {
  const fromReg = resolveRegistryBiome(registry, slug);
  if (fromReg) return fromReg;
  if (slug === JUNGLE_COURSE_SLUG) return 'jungle';
  if (slug === SAVANNA_COURSE_SLUG) return 'savanna';
  return null;
}

/** Диапазоны юнитов → биом внутри одного курса (биомы по этапам). */
export interface BiomeSegment { fromUnit: number; biome: PathBiome; }
export interface ResolvedBiomeSegment { fromUnit: number; toUnit: number; biome: PathBiome; }

export const COURSE_BIOME_PLANS: Record<string, readonly BiomeSegment[]> = {
  // Пусто намеренно: каждый курс — единый биом (задаётся в content/course-registry.json, по умолчанию savanna).
  // Сюда добавлять курсы, которым впоследствии понадобится смена биомов ВНУТРИ курса.
};

/** Разрешает план в сегменты по юнитам. Дырки и хвост — fallback-биом
 *  курса (по умолчанию саванна): ни один курс не рождается без сцены. */
export function resolveBiomePlan(slug: string, unitCount: number, fallbackBiome?: PathBiome): ResolvedBiomeSegment[] {
  if (unitCount <= 0) return [];
  const fallback = fallbackBiome ?? biomeForCourse(slug) ?? 'savanna';
  const plan = COURSE_BIOME_PLANS[slug];
  if (!plan || plan.length === 0) return [{ fromUnit: 0, toUnit: unitCount - 1, biome: fallback }];
  const sorted = [...plan].sort((a, b) => a.fromUnit - b.fromUnit);
  const segs: ResolvedBiomeSegment[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i]!;
    const from = Math.max(0, Math.min(unitCount - 1, curr.fromUnit));
    const nextFrom = i + 1 < sorted.length ? Math.max(0, Math.min(unitCount, sorted[i + 1]!.fromUnit)) : unitCount;
    const to = Math.max(from, nextFrom - 1);
    if (from <= to && from < unitCount) {
      segs.push({ fromUnit: from, toUnit: to, biome: curr.biome });
    }
  }

  if (segs.length > 0 && segs[0]!.fromUnit > 0) {
    segs.unshift({ fromUnit: 0, toUnit: segs[0]!.fromUnit - 1, biome: fallback });
  } else if (segs.length === 0) {
    return [{ fromUnit: 0, toUnit: unitCount - 1, biome: fallback }];
  }

  const lastSeg = segs[segs.length - 1]!;
  if (lastSeg.toUnit < unitCount - 1) {
    segs.push({ fromUnit: lastSeg.toUnit + 1, toUnit: unitCount - 1, biome: fallback });
  }

  return segs.filter((x) => x.toUnit >= x.fromUnit);
}

/**
 * Alternates jungle-biome levels cleanly between Left Bank and Right Bank clearings
 * so every node rests on a natural riverside terrace while leaving a clear
 * channel for the winding river and adjacent elephant companions.
 */
const MODULE_1_BANK_OFFSETS: readonly number[] = [
  46,  // 0: Right Bank clearing
  62,  // 1: Right Bank bend
  -48, // 2: Left Bank — crossing
  -58, // 3: Left Bank clearing
  -46, // 4: Left Bank clearing
  -60, // 5: Left Bank inner clearing
  48,  // 6: Right Bank — crossing
  56,  // 7: Right Bank clearing
  40,  // 8: Right Bank clearing
  48,  // 9: Right Bank clearing
  -52, // 10: Left Bank — crossing
  -58, // 11: Left Bank clearing
  46,  // 12: Right Bank — crossing
  54,  // 13: Right Bank clearing
  38,  // 14: Right Bank final clearing
];

export function module1WaveOffset(globalIndex: number): number {
  const safe = Math.max(0, Math.trunc(globalIndex));
  return MODULE_1_BANK_OFFSETS[safe % MODULE_1_BANK_OFFSETS.length]!;
}

/**
 * Module 2 («Слоноведение» — Саванна и пески): alternates nodes cleanly between
 * Right and Left dry sand banks.
 */
const SAVANNA_WAVE_PATTERN: readonly number[] = [
  48,  // 0: Right Bank
  58,  // 1: Right Bank clearing
  48,  // 2: Right Bank chest
  -50, // 3: Left Bank
  -58, // 4: Left Bank
  -46, // 5: Left Bank review
  46,  // 6: Right Bank
  56,  // 7: Right Bank
  -48, // 8: Left Bank
  -56, // 9: Left Bank
  48,  // 10: Right Bank
  -46, // 11: Left Bank
];

export function savannaWaveOffset(globalIndex: number): number {
  const safe = Math.max(0, Math.trunc(globalIndex));
  if (safe < SAVANNA_WAVE_PATTERN.length) {
    return SAVANNA_WAVE_PATTERN[safe]!;
  }
  const tail = [48, 56, -50, -58, -46, 46, 56, 48, -48, -56] as const;
  return tail[(safe - SAVANNA_WAVE_PATTERN.length) % tail.length]!;
}

/** Keeps desktop node labels on the dry bank side opposite the river and cast. */
export function module1TagOnRight(offset: number, cast: NodeCastSlot | undefined): boolean {
  if (cast) return cast.side === 'left';
  return offset >= 0;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface RiverCrossing {
  x: number;
  y: number;
  angleDeg: number;
  done: boolean;
  fromBank: CastSide;
  toBank: CastSide;
}

export interface JungleUnitBand {
  id: string;
  yStart: number;
  yEnd: number;
  color: string;
  /** Необязательный владелец раздела (курс) для контракта границ чанков. */
  courseSlug?: string;
  /** Необязательный собственный биом раздела. */
  biome?: PathBiome;
}
