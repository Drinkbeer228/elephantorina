import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOLUS_START_ID,
  buildJumpKeyframes,
  getBolusPlacement,
  resolveBolusTransition,
  type BolusNodeRef,
} from './bolusLogic';

function nodes(doneIds: string[], lockedIds: string[] = []): BolusNodeRef[] {
  const done = new Set(doneIds);
  const locked = new Set(lockedIds);
  return [
    { id: 'l1', kind: 'lesson', done: done.has('l1') },
    { id: 'chest:u1', kind: 'chest', done: false },
    { id: 'l2', kind: 'lesson', done: done.has('l2') },
    { id: 'review:u1', kind: 'review', done: done.has('review:u1'), locked: locked.has('review:u1') },
    { id: 'l3', kind: 'lesson', done: done.has('l3') },
  ];
}

describe('bolusLogic', () => {
  it('stands Bolus on the first playable node of a fresh course (not behind it)', () => {
    const place = getBolusPlacement(nodes([]));
    assert.equal(place.anchorId, 'l1');
    assert.equal(place.onCompletedNode, true);
    assert.equal(place.nodeIndex, 0);
  });

  it('moves Bolus to the next undone lesson, skipping chests and done nodes', () => {
    const place = getBolusPlacement(nodes(['l1']));
    assert.equal(place.anchorId, 'l2');
    assert.equal(place.nodeIndex, 2);
  });

  it('treats an available review as the next step (Bolus and glow belong to it)', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2']));
    assert.equal(place.anchorId, 'review:u1');
    assert.equal(place.nodeIndex, 3);
  });

  it('skips a review that is still locked and continues to the next lesson', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2'], ['review:u1']));
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.nodeIndex, 4);
  });

  it('stands on the last game node when everything is completed', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2', 'review:u1', 'l3']));
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.nodeIndex, 4);
  });

  it('does not replay jumps on first load with existing saved progress or on reload', () => {
    const list = nodes(['l1', 'l2']);
    const place = getBolusPlacement(list);

    const firstLoad = resolveBolusTransition(list, undefined, place);
    assert.equal(firstLoad.jump, null);
    assert.equal(firstLoad.nextStoredAnchor, 'review:u1');

    const revisit = resolveBolusTransition(list, 'review:u1', place);
    assert.equal(revisit.jump, null);
    assert.equal(revisit.nextStoredAnchor, 'review:u1');
  });

  it('jumps forward after each completion: start -> l1, l1 -> l2, l2 -> review', () => {
    const fresh = nodes([]);
    const t0 = resolveBolusTransition(fresh, BOLUS_START_ID, getBolusPlacement(fresh));
    assert.deepEqual(t0.jump, { fromId: BOLUS_START_ID, toId: 'l1' });
    assert.equal(t0.nextStoredAnchor, 'l1');

    const afterL1 = nodes(['l1']);
    const t1 = resolveBolusTransition(afterL1, 'l1', getBolusPlacement(afterL1));
    assert.deepEqual(t1.jump, { fromId: 'l1', toId: 'l2' });
    assert.equal(t1.nextStoredAnchor, 'l2');

    const afterL2 = nodes(['l1', 'l2']);
    const t2 = resolveBolusTransition(afterL2, 'l2', getBolusPlacement(afterL2));
    assert.deepEqual(t2.jump, { fromId: 'l2', toId: 'review:u1' });
    assert.equal(t2.nextStoredAnchor, 'review:u1');
  });

  it('snaps without animation on progress reset or large backward jumps', () => {
    const resetList = nodes([]);
    const reset = resolveBolusTransition(resetList, 'l3', getBolusPlacement(resetList));
    assert.equal(reset.jump, null);
    assert.equal(reset.nextStoredAnchor, 'l1');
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
