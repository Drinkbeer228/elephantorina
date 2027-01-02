import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProgressFraction,
  computeProgressPercent,
  computeStepMarkerPercent,
  countActiveBambooNodes,
  extractProgressStepMarkers,
  normalizeProgressAriaValues,
  resolveLessonProgressBiome,
} from './lessonProgressModel';

test('resolveLessonProgressBiome maps known courses and defaults safely to jungle', () => {
  assert.equal(resolveLessonProgressBiome('slonovedenie'), 'savanna');
  assert.equal(resolveLessonProgressBiome('veterinary'), 'jungle');
  assert.equal(resolveLessonProgressBiome('unknown-course'), 'jungle');
  assert.equal(resolveLessonProgressBiome(null), 'jungle');
  assert.equal(resolveLessonProgressBiome(undefined), 'jungle');
});

test('computeProgressFraction and computeProgressPercent clamp boundary and invalid values', () => {
  assert.equal(computeProgressFraction(0, 10), 0);
  assert.equal(computeProgressPercent(0, 10), 0);

  assert.equal(computeProgressFraction(5, 10), 0.5);
  assert.equal(computeProgressPercent(5, 10), 50);

  assert.equal(computeProgressFraction(10, 10), 1);
  assert.equal(computeProgressPercent(10, 10), 100);

  // Over-range and negative inputs clamp cleanly
  assert.equal(computeProgressFraction(15, 10), 1);
  assert.equal(computeProgressPercent(15, 10), 100);
  assert.equal(computeProgressFraction(-3, 10), 0);
  assert.equal(computeProgressPercent(-3, 10), 0);

  // Zero / negative / non-finite totals return 0
  assert.equal(computeProgressFraction(5, 0), 0);
  assert.equal(computeProgressPercent(5, 0), 0);
  assert.equal(computeProgressFraction(0, 0), 0);
  assert.equal(computeProgressPercent(1, -4), 0);
  assert.equal(computeProgressFraction(Number.NaN, 10), 0);
  assert.equal(computeProgressPercent(5, Number.POSITIVE_INFINITY), 0);
});

test('countActiveBambooNodes tracks thresholds cleanly', () => {
  const stops = [0.2, 0.4, 0.6, 0.8, 0.96];
  assert.equal(countActiveBambooNodes(0, stops), 0);
  assert.equal(countActiveBambooNodes(0.19, stops), 0);
  assert.equal(countActiveBambooNodes(0.2, stops), 1);
  assert.equal(countActiveBambooNodes(0.5, stops), 2);
  assert.equal(countActiveBambooNodes(0.8, stops), 4);
  assert.equal(countActiveBambooNodes(1, stops), 5);
  assert.equal(countActiveBambooNodes(-1, stops), 0);
  assert.equal(countActiveBambooNodes(2, stops), 5);
});

test('normalizeProgressAriaValues clamps aria-valuenow within [0, aria-valuemax]', () => {
  assert.deepEqual(normalizeProgressAriaValues(0, 0), { valueNow: 0, valueMax: 0 });
  assert.deepEqual(normalizeProgressAriaValues(3, 0), { valueNow: 0, valueMax: 0 });
  assert.deepEqual(normalizeProgressAriaValues(2, 10), { valueNow: 2, valueMax: 10 });
  assert.deepEqual(normalizeProgressAriaValues(12, 10), { valueNow: 10, valueMax: 10 });
  assert.deepEqual(normalizeProgressAriaValues(-2, 10), { valueNow: 0, valueMax: 10 });
});

test('extractProgressStepMarkers positions only error and fixed steps safely inside track bounds', () => {
  const markers = extractProgressStepMarkers(
    ['ok', 'error', 'pending', 'fixed', 'ok'],
    5,
    'savanna',
  );
  assert.equal(markers.length, 2);
  assert.equal(markers[0].index, 1);
  assert.equal(markers[0].status, 'error');
  assert.equal(markers[1].index, 3);
  assert.equal(markers[1].status, 'fixed');
  assert.ok(markers[0].leftPct >= 14 && markers[0].leftPct <= 81);
  assert.ok(markers[1].leftPct > markers[0].leftPct && markers[1].leftPct <= 81);

  assert.equal(computeStepMarkerPercent(0, 1, 'jungle'), 49.5);
  assert.deepEqual(extractProgressStepMarkers(undefined, 10, 'savanna'), []);
});
