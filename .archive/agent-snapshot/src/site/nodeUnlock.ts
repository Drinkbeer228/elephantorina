import type { SiteCourse } from '../content-model/siteData';
import type { Progress } from './store';
import { unlockedLessons } from './logic';

const REVIEW_PREFIX = 'review:';
const REVIEW_MIN = 3;

export const SPROUT_TRAIL_MS = 240;
export const SPROUT_NODE_DELAY_MS = 210;
export const SPROUT_STAGGER_MS = 70;
export const SPROUT_NODE_DURATION_MS = 220;

export interface NodeSproutPlan {
  id: string;
  cascadeIndex: number;
  trailDelayMs: number;
  nodeDelayMs: number;
}

/** Deterministic dust particle vectors (8–12px spread) at the base of a sprouting node. */
export const SPROUT_DUST_PARTICLES = [
  { id: 'left', dx: -10, dy: 4, scale: 0.62 },
  { id: 'right', dx: 11, dy: 3, scale: 0.56 },
  { id: 'bottom', dx: -3, dy: 9, scale: 0.5 },
] as const;

function doneExercisesInUnit(unit: SiteCourse['units'][number], p: Progress): number {
  return unit.lessons.reduce((sum, l) => sum + (p.lessons[l.id]?.done ? l.exercises.length : 0), 0);
}

/**
 * Returns the ordered list of node IDs (lessons + unit reviews) that are currently unlocked
 * in `course` for the given progress snapshot.
 */
export function getUnlockedNodeIds(course: SiteCourse, p: Progress): string[] {
  const openLessons = unlockedLessons(course, (id) => !!p.lessons[id]?.done).open;
  const out: string[] = [];
  for (const u of course.units) {
    const hasReview = u.lessons.reduce((sum, l) => sum + l.exercises.length, 0) >= REVIEW_MIN;
    for (const l of u.lessons) {
      if (openLessons.has(l.id)) out.push(l.id);
    }
    if (hasReview) {
      const reviewId = `${REVIEW_PREFIX}${u.id}`;
      const done = !!p.lessons[reviewId]?.done;
      if (done || doneExercisesInUnit(u, p) >= REVIEW_MIN) {
        out.push(reviewId);
      }
    }
  }
  return out;
}

/**
 * Computes which node IDs transitioned from locked -> unlocked between `prev` and `next` progress
 * in path order. Returns empty array if no new lesson was completed or nothing newly unlocked.
 */
export function computeNewlyUnlockedNodeIds(
  course: SiteCourse,
  prev: Progress,
  next: Progress,
): string[] {
  const prevUnlocked = new Set(getUnlockedNodeIds(course, prev));
  const nextUnlocked = getUnlockedNodeIds(course, next);
  return nextUnlocked.filter((id) => !prevUnlocked.has(id) && !next.lessons[id]?.done);
}

/**
 * Builds deterministic cascade timing for a list of newly unlocked node IDs.
 * Under `reducedMotion`, returns an empty map so nodes appear instantaneously.
 */
export function buildSproutSchedule(
  ids: readonly string[],
  reducedMotion = false,
): Map<string, NodeSproutPlan> {
  const map = new Map<string, NodeSproutPlan>();
  if (reducedMotion || ids.length === 0) return map;
  ids.forEach((id, cascadeIndex) => {
    const trailDelayMs = cascadeIndex * SPROUT_STAGGER_MS;
    map.set(id, {
      id,
      cascadeIndex,
      trailDelayMs,
      nodeDelayMs: trailDelayMs + SPROUT_NODE_DELAY_MS,
    });
  });
  return map;
}

/** Total duration (ms) until the entire sprout cascade finishes, including dust settle buffer. */
export function sproutCascadeDurationMs(count: number): number {
  if (count <= 0) return 0;
  return (count - 1) * SPROUT_STAGGER_MS + SPROUT_NODE_DELAY_MS + SPROUT_NODE_DURATION_MS + 180;
}

/**
 * Session-only (in-memory) queue of newly unlocked node IDs per course slug.
 * Intentionally never persisted to storage so page loads / refreshes are always static.
 */
const pendingUnlocksByCourse = new Map<string, string[]>();

export function enqueueUnlockedNodes(courseSlug: string, nodeIds: readonly string[]): void {
  if (!courseSlug || nodeIds.length === 0) return;
  const existing = pendingUnlocksByCourse.get(courseSlug) ?? [];
  const merged = [...existing];
  for (const id of nodeIds) {
    if (!merged.includes(id)) merged.push(id);
  }
  pendingUnlocksByCourse.set(courseSlug, merged);
}

export function consumePendingUnlocks(courseSlug: string): string[] {
  const ids = pendingUnlocksByCourse.get(courseSlug);
  if (!ids || ids.length === 0) return [];
  pendingUnlocksByCourse.delete(courseSlug);
  return ids;
}

export function clearPendingUnlocks(): void {
  pendingUnlocksByCourse.clear();
}
