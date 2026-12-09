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
  it('(в) anchors Bolus at start when 0 lessons are completed', () => {
    // Фреш-курс: фронтир — первый урок (l1). Плашка «Старт» только когда вообще нечего играть.
    const place = getBolusPlacement(nodes([]));
    assert.equal(place.anchorId, 'l1');
    assert.equal(place.onNode, true);
    assert.equal(place.nodeIndex, 0);
  });

  it('пустой список узлов -> старт', () => {
    const place = getBolusPlacement([]);
    assert.deepEqual(place, { anchorId: BOLUS_START_ID, onNode: false, nodeIndex: -1 });
  });

  it('(а) places Bolus on the frontier — first open not-done lesson, ignoring reviews/chests', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2', 'review:u1']));
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.onNode, true);
    assert.equal(place.nodeIndex, 4);
  });

  it('anchorId всегда совпадает с getCurrentLessonId, пока курс не пройден', () => {
    for (const done of [[], ['l1'], ['l1', 'l2']]) {
      const list = nodes(done);
      const place = getBolusPlacement(list);
      assert.equal(place.anchorId, getCurrentLessonId(list));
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

  it('(б) anchors Bolus on the last lesson when the whole course is done', () => {
    const place = getBolusPlacement(nodes(['l1', 'l2', 'l3', 'review:u1']));
    assert.equal(place.anchorId, 'l3');
    assert.equal(place.onNode, true);
    assert.equal(place.nodeIndex, 4);
  });

  it('does not replay jumps: first visit with saved progress and re-entry snap in place', () => {
    const list = nodes(['l1']); // фронтир l2
    const place = getBolusPlacement(list);

    const firstLoad = resolveBolusTransition(list, undefined, place);
    assert.equal(firstLoad.jump, null);
    assert.equal(firstLoad.nextStoredAnchor, 'l2');

    const revisit = resolveBolusTransition(list, 'l2', place);
    assert.equal(revisit.jump, null);
    assert.equal(revisit.nextStoredAnchor, 'l2');
  });

  it('(г) jumps forward when the frontier moves after completing a lesson', () => {
    const afterL1 = nodes(['l1']);
    const t1 = resolveBolusTransition(afterL1, 'l1', getBolusPlacement(afterL1));
    assert.deepEqual(t1.jump, { fromId: 'l1', toId: 'l2' });
    assert.equal(t1.nextStoredAnchor, 'l2');

    const afterL2 = nodes(['l1', 'l2']);
    const t2 = resolveBolusTransition(afterL2, 'l2', getBolusPlacement(afterL2));
    assert.deepEqual(t2.jump, { fromId: 'l2', toId: 'l3' });
    assert.equal(t2.nextStoredAnchor, 'l3');
  });

  it('jumps for a frontier shift of 1..4 nodes, but snaps when it is larger', () => {
    // Сдвиг на 4 (l1 -> l3, индексы 0 -> 4) — анимируем.
    const far = nodes(['l1', 'l2'], ['l2']).map((n) =>
      n.id === 'l3' ? { ...n, locked: false } : n,
    );
    const placeFar = getBolusPlacement(far);
    assert.equal(placeFar.anchorId, 'l3');
    const t4 = resolveBolusTransition(far, 'l1', placeFar);
    assert.deepEqual(t4.jump, { fromId: 'l1', toId: 'l3' });

    // Сдвиг больше 4 узлов — прыжок пропускаем (snap): фронтир на индексе 6 > 0 + 4.
    const spread: BolusNodeRef[] = [
      { id: 'l1', kind: 'lesson', done: true, locked: false },
      { id: 'x1', kind: 'lesson', done: true, locked: false },
      { id: 'x2', kind: 'lesson', done: true, locked: false },
      { id: 'x3', kind: 'lesson', done: true, locked: false },
      { id: 'x4', kind: 'lesson', done: true, locked: false },
      { id: 'x5', kind: 'lesson', done: true, locked: false },
      { id: 'target', kind: 'lesson', done: false, locked: false },
    ];
    const tBig = resolveBolusTransition(spread, 'l1', getBolusPlacement(spread));
    assert.equal(tBig.jump, null);
    assert.equal(tBig.nextStoredAnchor, 'target');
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
    assert.equal(reset.nextStoredAnchor, 'l1');

    const stale = resolveBolusTransition(resetList, 'ghost-node', getBolusPlacement(resetList));
    assert.equal(stale.jump, null);
    assert.equal(stale.nextStoredAnchor, 'l1');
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
