import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFeedbackScrollDelta,
  computeStepCounter,
  hasMoreScrollContent,
} from './lessonUiLogic';

test('main phase denominator stays fixed when mistakes add extra retry steps', () => {
  const s1 = computeStepCounter({ idx: 0, mainCount: 10, extraCount: 0, inRetryIntro: false, answeredOk: false });
  const s2 = computeStepCounter({ idx: 1, mainCount: 10, extraCount: 1, inRetryIntro: false, answeredOk: false });
  const s3 = computeStepCounter({ idx: 5, mainCount: 10, extraCount: 4, inRetryIntro: false, answeredOk: true });

  assert.deepEqual(s1, { phase: 'main', current: 1, total: 10, barValue: 0, barMax: 10 });
  assert.deepEqual(s2, { phase: 'main', current: 2, total: 10, barValue: 1, barMax: 10 });
  assert.deepEqual(s3, { phase: 'main', current: 6, total: 10, barValue: 6, barMax: 10 });
});

test('retry intro and retry phase show separate retry progress', () => {
  const intro = computeStepCounter({ idx: 9, mainCount: 10, extraCount: 3, inRetryIntro: true, answeredOk: false });
  const r1 = computeStepCounter({ idx: 10, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: false });
  const r3 = computeStepCounter({ idx: 12, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: true });

  assert.deepEqual(intro, { phase: 'retry-intro', current: 10, total: 10, retryTotal: 3, barValue: 10, barMax: 10 });
  assert.deepEqual(r1, { phase: 'retry', current: 1, total: 3, barValue: 0, barMax: 3 });
  assert.deepEqual(r3, { phase: 'retry', current: 3, total: 3, barValue: 3, barMax: 3 });
});

test('hasMoreScrollContent detects hidden overflow and clears near bottom', () => {
  assert.equal(hasMoreScrollContent({ scrollTop: 0, clientHeight: 490, scrollHeight: 2592 }), true);
  assert.equal(hasMoreScrollContent({ scrollTop: 2090, clientHeight: 490, scrollHeight: 2592 }), true);
  assert.equal(hasMoreScrollContent({ scrollTop: 2098, clientHeight: 490, scrollHeight: 2592 }), false);
  assert.equal(hasMoreScrollContent({ scrollTop: 0, clientHeight: 351, scrollHeight: 351 }), false);
});

test('computeFeedbackScrollDelta scrolls only as much as needed without cutting off top', () => {
  assert.equal(computeFeedbackScrollDelta({ top: 500, bottom: 800, viewportHeight: 844 }), 0);
  assert.equal(computeFeedbackScrollDelta({ top: 620, bottom: 910, viewportHeight: 844 }), 78);
  assert.equal(computeFeedbackScrollDelta({ top: 40, bottom: 1100, viewportHeight: 844 }), 28);
  assert.equal(computeFeedbackScrollDelta({ top: 0, bottom: 1100, viewportHeight: 844 }), 0);
});
