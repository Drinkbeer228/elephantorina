import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { FIND, hits, nextSlot, quarter } from './find';

test('pictures exist and slots keep the elephant inside the panorama', () => {
  for (const img of [FIND.background, FIND.target]) assert.ok(existsSync(new URL(`../../public/${img}`, import.meta.url)), img);
  assert.ok(FIND.slots.length >= 5);
  for (const s of FIND.slots) assert.ok(s.x > 0 && s.x < 100 && s.y > 0 && s.y < 100 && s.scale >= 0.05 && s.scale <= 0.35, s.id);
});

test('the next hiding place is never the previous one', () => {
  for (const r of [0, 0.5, 0.999]) for (let prev = 0; prev < 4; prev++) assert.notEqual(nextSlot(4, prev, () => r), prev);
});

test('a tap hits the elephant and a little around it, not far away', () => {
  const slot = { id: 'a', x: 50, y: 50, scale: 0.1, flipX: false };
  assert.ok(hits(slot, { x: 50, y: 50 }));
  assert.ok(hits(slot, { x: 56, y: 50 }));
  assert.ok(!hits(slot, { x: 62, y: 50 }));
  assert.ok(!hits(slot, { x: 50, y: 65 }));
});

test('hint points at the quarter with the elephant', () => {
  assert.deepEqual(quarter({ id: 'a', x: 80, y: 20, scale: 0.1, flipX: false }), { left: 50, top: 0 });
});
