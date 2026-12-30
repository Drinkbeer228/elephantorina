import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SECTION_TRANSITION_BRIDGE_HEIGHT,
  SECTION_TRANSITION_DURATION_MS,
  computeCameraPanOffsets,
  resolveSectionTransitionDirection,
  shouldAnimateSectionTransition,
} from './sectionTransition';

test('константы перехода находятся в заданном диапазоне (550-650 мс, 140-180 px)', () => {
  assert.ok(SECTION_TRANSITION_DURATION_MS >= 550 && SECTION_TRANSITION_DURATION_MS <= 650);
  assert.ok(SECTION_TRANSITION_BRIDGE_HEIGHT >= 140 && SECTION_TRANSITION_BRIDGE_HEIGHT <= 180);
});

test('resolveSectionTransitionDirection различает переход вперёд, назад и тот же раздел', () => {
  assert.equal(resolveSectionTransitionDirection(0, 1), 'forward');
  assert.equal(resolveSectionTransitionDirection(2, 5), 'forward');
  assert.equal(resolveSectionTransitionDirection(3, 2), 'backward');
  assert.equal(resolveSectionTransitionDirection(4, 4), null);
  assert.equal(resolveSectionTransitionDirection(Number.NaN, 1), null);
});

test('computeCameraPanOffsets сохраняет кадр при съезде вперёд и назад', () => {
  const fwd = computeCameraPanOffsets({
    direction: 'forward',
    fromHeight: 1200,
    toHeight: 980,
    bridgeHeight: 164,
    scrollY: 420,
    viewportDocTop: 0,
  });
  assert.deepEqual(fwd, { startOffset: 420, endOffset: 1364 });

  const back = computeCameraPanOffsets({
    direction: 'backward',
    fromHeight: 980,
    toHeight: 1200,
    bridgeHeight: 164,
    scrollY: 180,
    viewportDocTop: 20,
  });
  assert.deepEqual(back, { startOffset: 1524, endOffset: 0 });
});

test('computeCameraPanOffsets не даёт отрицательный offset при overscroll сверху', () => {
  const fwd = computeCameraPanOffsets({
    direction: 'forward',
    fromHeight: 1000,
    toHeight: 1000,
    bridgeHeight: 160,
    scrollY: -40,
    viewportDocTop: 0,
  });
  assert.deepEqual(fwd, { startOffset: 0, endOffset: 1160 });
});

test('shouldAnimateSectionTransition учитывает reduced-motion, блокировку и тип разделов', () => {
  const base = {
    reducedMotion: false,
    fromId: 'unit:slon-1',
    toId: 'unit:slon-2',
    fromIsPilot: true,
    toIsPilot: true,
    isTransitioning: false,
  };
  assert.equal(shouldAnimateSectionTransition(base), true);
  assert.equal(shouldAnimateSectionTransition({ ...base, reducedMotion: true }), false);
  assert.equal(shouldAnimateSectionTransition({ ...base, isTransitioning: true }), false);
  assert.equal(shouldAnimateSectionTransition({ ...base, toId: 'unit:slon-1' }), false);
  assert.equal(shouldAnimateSectionTransition({ ...base, toIsPilot: false }), false);
  assert.equal(shouldAnimateSectionTransition({ ...base, fromIsPilot: false }), false);
});
