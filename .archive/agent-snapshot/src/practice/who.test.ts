import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { WHO_ROUNDS, WHO_SPECIES, shuffled } from './who';

test('every picture exists and every species is asked', () => {
  for (const r of WHO_ROUNDS) assert.ok(existsSync(new URL(`../../public/${r.image}`, import.meta.url)), r.image);
  assert.equal(new Set(WHO_ROUNDS.map((r) => r.answer)).size, WHO_SPECIES.length);
});

test('shuffle keeps all rounds', () => {
  assert.deepEqual(shuffled([1, 2, 3, 4], () => 0.1).sort(), [1, 2, 3, 4]);
});
