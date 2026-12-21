import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOLUS_HOP_TIMING,
  BOLUS_START_ID,
  buildHopSequenceKeyframes,
  buildJumpKeyframes,
  getBolusPlacement,
  getCurrentLessonId,
  resolveBolusTransition,
  type BolusNodeRef,
} from './bolusLogic';

/**
 * Фиксированная структура курса (плоский индекс):
 *   0 l1 | 1 chest:u1 | 2 l2 | 3 review:u1 | 4 l3
 * По умолчанию уроки открыты (locked=false), сундук и повторение закрыты — как на реальном пути.
 */
function nodes(doneIds: string[], lockedIds: string[] = []): BolusNodeRef[] {
  const done = new Set(doneIds);
  const locked = new Set(lockedIds);
  return [
    { id: 'l1', kind: 'lesson', done: done.has('l1'), locked: locked.has('l1') },
    { id: 'chest:u1', kind: 'chest', done: false, locked: true },
    { id: 'l2', kind: 'lesson', done: done.has('l2'), locked: locked.has('l2') },
    { id: 'review:u1', kind: 'review', done: done.has('review:u1'), locked: true },
    { id: 'l3', kind: 'lesson', done: done.has('l3'), locked: locked.has('l3') },
  ];
}

describe('bolusLogic (frontier semantics)', () => {
  it('anchors Bolus at start when 0 lessons are completed', () => {
    const place = getBolusPlacement(nodes([]));
    assert.equal(place.anchorId, BOLUS_START_ID);
    assert.equal(place.onNode, false);
    assert.equal(place.nodeIndex, -1);
  });

  it('пустой список узлов -> старт', () => {
    const place = getBolusPlacement([]);
    assert.deepEqual(place, { anchorId: BOLUS_START_ID, onNode: false, nodeIndex: -1 });
  });

  it('places Bolus on the frontier — first open not-done lesson, ignoring reviews/chests', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2', 'review:u1']));
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.onNode, true);
    assert.equal(place.nodeIndex, 4);
  });

  it('anchorId всегда совпадает с getCurrentLessonId, пока курс не пройден', () => {
    for (const done of [[], ['l1'], ['l1', 'l2']]) {
      const list = nodes(done);
      const place = getBolusPlacement(list);
      if (done.length === 0) {
        assert.equal(place.anchorId, BOLUS_START_ID);
      } else {
        assert.equal(place.anchorId, getCurrentLessonId(list));
      }
    }
  });

  it('закрытые уроки и опциональные узлы (review/chest) не перехватывают фронтир', () => {
    // Всё закрыто, кроме l3 (l1, l2 пройдены; review:u1 формально открыт, но это не урок).
    const list = nodes(['l1', 'l2'], []).map((n) =>
      n.id === 'review:u1' ? { ...n, locked: false } : n,
    );
    const place = getBolusPlacement(list);
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.nodeIndex, 4);
    assert.equal(getCurrentLessonId(list), 'l3');
  });

  it('anchors Bolus on the last lesson when the whole course is done', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2', 'l3', 'review:u1']));
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.onNode, true);
    assert.equal(place.nodeIndex, 4);
  });

  it('does not replay jumps: first visit with saved progress and re-entry snap in place', () => {
    const list = nodes(['l1', 'l2']); // фронтир l3
    const place = getBolusPlacement(list);

    const firstLoad = resolveBolusTransition(list, undefined, place);
    assert.equal(firstLoad.jump, null);
    assert.equal(firstLoad.nextStoredAnchor, 'l3');

    const revisit = resolveBolusTransition(list, 'l3', place);
    assert.equal(revisit.jump, null);
    assert.equal(revisit.nextStoredAnchor, 'l3');
  });

  it('jumps forward when the frontier moves after completing a lesson', () => {
    const afterL1 = nodes(['l1']);
    const t1 = resolveBolusTransition(afterL1, 'l1', getBolusPlacement(afterL1));
    assert.deepEqual(t1.jump, { fromId: 'l1', toId: 'l2' });
    assert.equal(t1.nextStoredAnchor, 'l2');

    const afterL2 = nodes(['l1', 'l2']);
    const t2 = resolveBolusTransition(afterL2, 'l2', getBolusPlacement(afterL2));
    assert.deepEqual(t2.jump, { fromId: 'l2', toId: 'l3' });
    assert.equal(t2.nextStoredAnchor, 'l3');
  });

  it('skips jump on reset when the frontier returns to the start threshold', () => {
    const list = nodes([]);
    const decision = resolveBolusTransition(list, 'l2', getBolusPlacement(list));
    assert.equal(decision.jump, null);
    assert.equal(decision.nextStoredAnchor, BOLUS_START_ID);
  });

  it('отсутствие фронтира (стартовая плашка) — без прыжка на узел', () => {
    const list = nodes([], ['l1', 'l2', 'l3']);
    const d = resolveBolusTransition(list, BOLUS_START_ID, getBolusPlacement(list));
    assert.equal(d.jump, null);
    assert.equal(d.nextStoredAnchor, BOLUS_START_ID);
  });

  it('прогресс сбросился (фронтир сдвинулся назад) или якорь неизвестен -> snap без анимации', () => {
    const resetList = nodes([]);
    const reset = resolveBolusTransition(resetList, 'l3', getBolusPlacement(resetList));
    assert.equal(reset.jump, null);
    assert.equal(reset.nextStoredAnchor, BOLUS_START_ID);

    const stale = resolveBolusTransition(resetList, 'ghost-node', getBolusPlacement(resetList));
    assert.equal(stale.jump, null);
    assert.equal(stale.nextStoredAnchor, BOLUS_START_ID);
  });

  it('builds parabolic jump keyframes starting at (dx, dy) and landing cleanly at (0, 0)', () => {
    const kf = buildJumpKeyframes(-62, -96);
    assert.equal(kf[0]!.x, -62);
    assert.equal(kf[0]!.y, -96);
    const last = kf[kf.length - 1]!;
    assert.equal(last.x, 0);
    assert.equal(last.y, 0);
    assert.equal(last.scaleX, 1);
    assert.equal(last.scaleY, 1);
    // Mid-air peak rises above the higher endpoint (y < min(0, dy))
    const mid = kf[3]!;
    assert.ok(mid.y < -96, `Expected parabolic apex above -96, got ${mid.y}`);
  });

  it('builds sequenced hop keyframes with 1.5s hold timing, anticipation, arc, landing squash, and recovery', () => {
    assert.equal(BOLUS_HOP_TIMING.holdMs, 1500);
    assert.ok(BOLUS_HOP_TIMING.prepMs > 0);
    assert.ok(BOLUS_HOP_TIMING.airMs > 0);
    assert.ok(BOLUS_HOP_TIMING.landMs > 0);

    const kf = buildHopSequenceKeyframes(-62, -96);
    assert.equal(kf[0]!.offset, 0);
    assert.equal(kf[0]!.x, -62);
    assert.equal(kf[0]!.y, -96);

    // Offsets strictly increase from 0 to 1
    for (let i = 1; i < kf.length; i++) {
      assert.ok(kf[i]!.offset > kf[i - 1]!.offset, `Expected strictly increasing offset at ${i}`);
    }

    // Anticipation crouches down slightly at origin before takeoff
    const crouch = kf.find((f) => f.scaleY < 0.86 && f.x === -62);
    assert.ok(crouch && crouch.y > -96, 'Expected anticipation crouch before liftoff');

    // Parabolic flight rises strictly above the higher endpoint
    const peak = Math.min(...kf.map((f) => f.y));
    assert.ok(peak < -120, `Expected high parabolic arc above -120, got ${peak}`);

    // Soft landing squashes at target node before rebounding and resting
    const squash = kf.find((f) => f.offset > 0.7 && f.x === 0 && f.scaleY < 0.9);
    assert.ok(squash && squash.y > 0, 'Expected landing squash at destination');

    const last = kf[kf.length - 1]!;
    assert.deepEqual(last, { offset: 1, x: 0, y: 0, scaleX: 1, scaleY: 1, rotateDeg: 0 });
  });
});
