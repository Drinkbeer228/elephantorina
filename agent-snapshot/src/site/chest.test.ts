import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHEST_XP, dayKey, emptyProgress, openChest, streak } from './store';

test('chest gives XP once and does not start a streak', () => {
  const now = new Date(2026, 11, 7);
  const a = openChest(emptyProgress(), 'unit:x', now);
  assert.equal(a.xp, CHEST_XP);
  assert.equal(a.xpByDay?.[dayKey(now)], CHEST_XP);
  assert.equal(openChest(a, 'unit:x', now), a);
  assert.equal(streak(a, now), 0);
});
