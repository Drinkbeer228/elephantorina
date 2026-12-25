import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSavannaNodeState, resolveSavannaNodeVariant } from './SavannaNodeArt';

test('resolveSavannaNodeVariant cycles deterministically through 4 stone/earth variants and reserves cairn for reviews', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((i) => resolveSavannaNodeVariant(i, 'lesson')),
    ['0', '1', '2', '3', '0', '1'],
  );
  assert.equal(resolveSavannaNodeVariant(0, 'review'), 'cairn');
  assert.equal(resolveSavannaNodeVariant(7, 'review'), 'cairn');
});

test('resolveSavannaNodeState resolves locked, done, current, and open cleanly', () => {
  assert.equal(resolveSavannaNodeState({ done: true, isCur: true, locked: true }), 'locked');
  assert.equal(resolveSavannaNodeState({ done: true, isCur: true, locked: false }), 'done');
  assert.equal(resolveSavannaNodeState({ done: false, isCur: true, locked: false }), 'current');
  assert.equal(resolveSavannaNodeState({ done: false, isCur: false, locked: false }), 'open');
});
