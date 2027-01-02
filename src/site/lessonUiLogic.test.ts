import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFeedbackScrollDelta,
  computeStepCounter,
  hasMoreScrollContent,
} from './lessonUiLogic';

test('main phase denominator stays fixed when mistakes add extra retry steps', () => {
  const s1 = computeStepCounter({ idx: 0, mainCount: 10, extraCount: 0, inRetryIntro: false, answeredOk: false });
  const s2 = computeStepCounter({ idx: 1, mainCount: 10, extraCount: 1, inRetryIntro: false, answeredOk: false, answeredWrong: true });
  const s3 = computeStepCounter({ idx: 5, mainCount: 10, extraCount: 2, inRetryIntro: false, answeredOk: true });

  assert.deepEqual(s1, { phase: 'main', current: 1, total: 10, barValue: 0, barMax: 10 });
  assert.deepEqual(s2, { phase: 'main', current: 2, total: 10, barValue: 1, barMax: 10 });
  assert.deepEqual(s3, { phase: 'main', current: 6, total: 10, barValue: 4, barMax: 10 });
});

test('retry intro holds actual earned progress below 100% and retry continues forward to 100% without jumping back', () => {
  const intro = computeStepCounter({ idx: 9, mainCount: 10, extraCount: 3, inRetryIntro: true, answeredOk: false });
  const r1Before = computeStepCounter({ idx: 10, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: false });
  const r1Ok = computeStepCounter({ idx: 10, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: true });
  const r2Before = computeStepCounter({ idx: 11, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: false });
  const r3Before = computeStepCounter({ idx: 12, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: false });
  const r3Ok = computeStepCounter({ idx: 12, mainCount: 10, extraCount: 3, inRetryIntro: false, answeredOk: true });

  assert.deepEqual(intro, { phase: 'retry-intro', current: 10, total: 10, retryTotal: 3, barValue: 7, barMax: 10 });
  assert.deepEqual(r1Before, { phase: 'retry', current: 1, total: 3, barValue: 7, barMax: 10 });
  assert.deepEqual(r1Ok, { phase: 'retry', current: 1, total: 3, barValue: 8, barMax: 10 });
  assert.deepEqual(r2Before, { phase: 'retry', current: 2, total: 3, barValue: 8, barMax: 10 });
  assert.deepEqual(r3Before, { phase: 'retry', current: 3, total: 3, barValue: 9, barMax: 10 });
  assert.deepEqual(r3Ok, { phase: 'retry', current: 3, total: 3, barValue: 10, barMax: 10 });
});

test('full lesson with mistakes is strictly monotonic on barValue / barMax and never jumps backward', () => {
  const trace = [
    computeStepCounter({ idx: 0, mainCount: 4, extraCount: 0, inRetryIntro: false, answeredOk: false }),
    computeStepCounter({ idx: 1, mainCount: 4, extraCount: 0, inRetryIntro: false, answeredOk: false }),
    computeStepCounter({ idx: 1, mainCount: 4, extraCount: 1, inRetryIntro: false, answeredOk: false, answeredWrong: true }),
    computeStepCounter({ idx: 2, mainCount: 4, extraCount: 1, inRetryIntro: false, answeredOk: false }),
    computeStepCounter({ idx: 2, mainCount: 4, extraCount: 1, inRetryIntro: false, answeredOk: true }),
    computeStepCounter({ idx: 3, mainCount: 4, extraCount: 1, inRetryIntro: false, answeredOk: false }),
    computeStepCounter({ idx: 3, mainCount: 4, extraCount: 2, inRetryIntro: false, answeredOk: false, answeredWrong: true }),
    computeStepCounter({ idx: 3, mainCount: 4, extraCount: 2, inRetryIntro: true, answeredOk: false }),
    computeStepCounter({ idx: 4, mainCount: 4, extraCount: 2, inRetryIntro: false, answeredOk: false }),
    computeStepCounter({ idx: 4, mainCount: 4, extraCount: 2, inRetryIntro: false, answeredOk: true }),
    computeStepCounter({ idx: 5, mainCount: 4, extraCount: 2, inRetryIntro: false, answeredOk: false }),
    computeStepCounter({ idx: 5, mainCount: 4, extraCount: 2, inRetryIntro: false, answeredOk: true }),
  ];

  const ratios = trace.map((s) => s.barValue / s.barMax);
  for (let i = 1; i < ratios.length; i++) {
    assert.ok(ratios[i] >= ratios[i - 1], `progress regressed at step ${i}: ${ratios[i - 1]} -> ${ratios[i]}`);
  }
  // inRetryIntro must stay strictly below 100%
  assert.ok(ratios[7] < 1);
  // final retry OK reaches 100%
  assert.equal(ratios[ratios.length - 1], 1);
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
