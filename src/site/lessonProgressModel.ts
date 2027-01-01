export type LessonProgressBiome = 'savanna' | 'jungle';

/**
 * Maps a course slug to its field-journal progress bar biome.
 * Unknown or missing slugs default to the calm bamboo (jungle) theme.
 */
export function resolveLessonProgressBiome(courseSlug?: string | null): LessonProgressBiome {
  if (courseSlug === 'slonovedenie') return 'savanna';
  if (courseSlug === 'veterinary') return 'jungle';
  return 'jungle';
}

/**
 * Returns a clamped progress ratio in [0, 1].
 * Handles total <= 0 and non-finite inputs safely.
 */
export function computeProgressFraction(current: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(current)) {
    return 0;
  }
  const ratio = current / total;
  if (ratio <= 0) return 0;
  if (ratio >= 1) return 1;
  return ratio;
}

/**
 * Returns an integer progress percentage in [0, 100].
 */
export function computeProgressPercent(current: number, total: number): number {
  return Math.round(computeProgressFraction(current, total) * 100);
}

/**
 * Computes how many bamboo nodes/segments are active for a given fraction.
 */
export function countActiveBambooNodes(fraction: number, nodeStops: readonly number[]): number {
  const clamped = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  let count = 0;
  for (const stop of nodeStops) {
    if (clamped >= stop) count += 1;
  }
  return count;
}

/**
 * Normalizes ARIA progress attributes for safe rendering when total is 0.
 */
export function normalizeProgressAriaValues(
  current: number,
  total: number,
): { valueNow: number; valueMax: number } {
  const valueMax = Number.isFinite(total) && total > 0 ? total : 0;
  if (valueMax === 0 || !Number.isFinite(current)) {
    return { valueNow: 0, valueMax };
  }
  const valueNow = Math.min(valueMax, Math.max(0, current));
  return { valueNow, valueMax };
}
