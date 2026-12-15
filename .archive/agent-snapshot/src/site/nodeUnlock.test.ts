import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCourse } from '../content-model/siteData';
import { completeLesson, emptyProgress } from './store';
import {
  SPROUT_DUST_PARTICLES,
  SPROUT_NODE_DELAY_MS,
  SPROUT_STAGGER_MS,
  buildSproutSchedule,
  clearPendingUnlocks,
  computeNewlyUnlockedNodeIds,
  consumePendingUnlocks,
  enqueueUnlockedNodes,
  sproutCascadeDurationMs,
} from './nodeUnlock';

function makeCourse(): SiteCourse {
  const ex = (id: string) => ({
    id,
    type: 'single_choice' as const,
    prompt: 'q',
    options: ['a', 'b'],
    correct_index: 0,
    explanation: '',
  });
  return {
    slug: 'slonovedenie',
    title: 'Test',
    summary: '',
    units: [
      {
        id: 'u1',
        title: 'Unit 1',
        lessons: [
          { id: 'l1', title: 'L1', intro_cards: [], exercises: [ex('e1'), ex('e2')], term_ids: [] },
          { id: 'l2', title: 'L2', intro_cards: [], exercises: [ex('e3')], term_ids: [] },
        ],
      },
      {
        id: 'u2',
        title: 'Unit 2',
        lessons: [
          { id: 'l3', title: 'L3', intro_cards: [], exercises: [ex('e4')], term_ids: [] },
        ],
      },
    ],
  } as unknown as SiteCourse;
}

describe('nodeUnlock', () => {
  it('detects the newly unlocked next lesson on first completion', () => {
    const course = makeCourse();
    const p0 = emptyProgress();
    const p1 = completeLesson(p0, 'l1', course.slug, 100);
    assert.deepEqual(computeNewlyUnlockedNodeIds(course, p0, p1), ['l2']);
  });

  it('detects cascade when completing a lesson unlocks both a review node and the next unit lesson', () => {
    const course = makeCourse();
    const p1 = completeLesson(emptyProgress(), 'l1', course.slug, 100);
    const p2 = completeLesson(p1, 'l2', course.slug, 100);
    // Completing l2 crosses REVIEW_MIN (3 exercises in u1) AND opens l3 in u2
    assert.deepEqual(computeNewlyUnlockedNodeIds(course, p1, p2), ['review:u1', 'l3']);
  });

  it('returns empty when replaying an already completed lesson or failing a lesson', () => {
    const course = makeCourse();
    const p0 = emptyProgress();
    const failed = completeLesson(p0, 'l1', course.slug, 10);
    assert.deepEqual(computeNewlyUnlockedNodeIds(course, p0, failed), []);

    const p1 = completeLesson(p0, 'l1', course.slug, 100);
    const replayed = completeLesson(p1, 'l1', course.slug, 100);
    assert.deepEqual(computeNewlyUnlockedNodeIds(course, p1, replayed), []);
  });

  it('builds deterministic cascade delays (60–80ms stagger) and disables under reduced motion', () => {
    const sched = buildSproutSchedule(['review:u1', 'l3'], false);
    assert.equal(sched.size, 2);
    assert.deepEqual(sched.get('review:u1'), {
      id: 'review:u1',
      cascadeIndex: 0,
      trailDelayMs: 0,
      nodeDelayMs: SPROUT_NODE_DELAY_MS,
    });
    assert.deepEqual(sched.get('l3'), {
      id: 'l3',
      cascadeIndex: 1,
      trailDelayMs: SPROUT_STAGGER_MS,
      nodeDelayMs: SPROUT_STAGGER_MS + SPROUT_NODE_DELAY_MS,
    });

    const reduced = buildSproutSchedule(['review:u1', 'l3'], true);
    assert.equal(reduced.size, 0);
    assert.ok(sproutCascadeDurationMs(1) >= 400);
    assert.ok(sproutCascadeDurationMs(2) > sproutCascadeDurationMs(1));
  });

  it('keeps dust particles deterministic within 8–12px spread', () => {
    assert.equal(SPROUT_DUST_PARTICLES.length, 3);
    for (const pt of SPROUT_DUST_PARTICLES) {
      const dist = Math.hypot(pt.dx, pt.dy);
      assert.ok(dist >= 8 && dist <= 12, `Expected dust spread 8..12px, got ${dist}`);
    }
  });

  it('queues pending unlocks in memory and consumes them once', () => {
    clearPendingUnlocks();
    assert.deepEqual(consumePendingUnlocks('slonovedenie'), []);
    enqueueUnlockedNodes('slonovedenie', ['l2']);
    enqueueUnlockedNodes('slonovedenie', ['l2', 'review:u1']);
    assert.deepEqual(consumePendingUnlocks('slonovedenie'), ['l2', 'review:u1']);
    assert.deepEqual(consumePendingUnlocks('slonovedenie'), []);
  });
});
