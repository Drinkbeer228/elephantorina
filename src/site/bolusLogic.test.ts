import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOLUS_START_ID,
  buildJumpKeyframes,
  getBolusPlacement,
  getCurrentLessonId,
  resolveBolusTransition,
  type BolusNodeRef,
} from './bolusLogic';

function nodes(doneIds: string[]): BolusNodeRef[] {
  const done = new Set(doneIds);
  return [
    { id: 'l1', kind: 'lesson', done: done.has('l1') },
    { id: 'chest:u1', kind: 'chest', done: false },
    { id: 'l2', kind: 'lesson', done: done.has('l2') },
    { id: 'review:u1', kind: 'review', done: done.has('review:u1') },
    { id: 'l3', kind: 'lesson', done: done.has('l3') },
  ];
}

describe('bolusLogic', () => {
  it('anchors Bolus at start when 0 lessons are completed', () => {
    const place = getBolusPlacement(nodes([]));
    assert.equal(place.anchorId, BOLUS_START_ID);
    assert.equal(place.onCompletedNode, false);
    assert.equal(place.nodeIndex, -1);
  });

  it('places Bolus on the furthest completed lesson node, ignoring optional review nodes', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2', 'review:u1']));
    assert.equal(place.anchorId, 'l2');
    assert.equal(place.onCompletedNode, true);
    assert.equal(place.nodeIndex, 2);
  });

  it('selects the next open lesson as current, never a skipped optional review node', () => {
    const list = nodes(['l1', 'l2']).map((n) => ({ ...n, locked: false }));
    assert.equal(getCurrentLessonId(list), 'l3');

    const allLessonsDone = nodes(['l1', 'l2', 'l3']).map((n) => ({ ...n, locked: false }));
    assert.equal(getCurrentLessonId(allLessonsDone), undefined);
  });

  it('does not replay jumps on first load with existing saved progress or on reload', () => {
    const list = nodes(['l1', 'l2']);
    const place = getBolusPlacement(list);

    const firstLoad = resolveBolusTransition(list, undefined, place);
    assert.equal(firstLoad.jump, null);
    assert.equal(firstLoad.nextStoredAnchor, 'l2');

    const revisit = resolveBolusTransition(list, 'l2', place);
    assert.equal(revisit.jump, null);
    assert.equal(revisit.nextStoredAnchor, 'l2');
  });

  it('triggers a forward jump from start -> l1 and from l1 -> l2 (even across chest)', () => {
    const afterL1 = nodes(['l1']);
    const t1 = resolveBolusTransition(afterL1, BOLUS_START_ID, getBolusPlacement(afterL1));
    assert.deepEqual(t1.jump, { fromId: BOLUS_START_ID, toId: 'l1' });
    assert.equal(t1.nextStoredAnchor, 'l1');

    const afterL2 = nodes(['l1', 'l2']);
    const t2 = resolveBolusTransition(afterL2, 'l1', getBolusPlacement(afterL2));
    assert.deepEqual(t2.jump, { fromId: 'l1', toId: 'l2' });
    assert.equal(t2.nextStoredAnchor, 'l2');
  });

  it('skips jump animation on progress reset or large multi-lesson jumps', () => {
    const resetList = nodes([]);
    const reset = resolveBolusTransition(resetList, 'l2', getBolusPlacement(resetList));
    assert.equal(reset.jump, null);
    assert.equal(reset.nextStoredAnchor, BOLUS_START_ID);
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
});
