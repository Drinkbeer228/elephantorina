import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  biomeForCourse,
  JUNGLE_COURSE_SLUG,
  module1TagOnRight,
  module1WaveOffset,
  resolveBiomePlan,
  SAVANNA_COURSE_SLUG,
  savannaWaveOffset,
} from './jungleLayout';

describe('jungleLayout', () => {
  it('places every Module 1 / Jungle node cleanly on Left or Right Bank (no x=0 river center stranded nodes)', () => {
    for (let i = 0; i < 50; i++) {
      const off = module1WaveOffset(i);
      assert.ok(Math.abs(off) >= 36, `Expected node ${i} to sit on left or right bank clearing, got ${off}`);
    }
  });

  it('places every Savanna node cleanly on Left or Right Bank', () => {
    for (let i = 0; i < 40; i++) {
      const off = savannaWaveOffset(i);
      assert.ok(Math.abs(off) >= 40, `Expected savanna node ${i} to sit off center, got ${off}`);
    }
  });

  it('keeps Module 1 node tags on the outer bank opposite river & cast characters', () => {
    assert.equal(module1TagOnRight(46, { role: 'researcher', side: 'left', attitude: 'stand' }), true);
    assert.equal(module1TagOnRight(-46, { role: 'dogFriend', side: 'right', attitude: 'crouch' }), false);
    assert.equal(module1TagOnRight(-48, undefined), false);
    assert.equal(module1TagOnRight(62, undefined), true);
  });

  it('resolves biome per course slug and builds unit segments cleanly', () => {
    assert.equal(biomeForCourse(JUNGLE_COURSE_SLUG), 'jungle');
    assert.equal(biomeForCourse(SAVANNA_COURSE_SLUG), 'savanna');
    assert.equal(biomeForCourse('unknown-course'), null);

    assert.deepEqual(resolveBiomePlan(JUNGLE_COURSE_SLUG, 4), [
      { fromUnit: 0, toUnit: 3, biome: 'jungle' },
    ]);
    assert.deepEqual(resolveBiomePlan(SAVANNA_COURSE_SLUG, 9), [
      { fromUnit: 0, toUnit: 8, biome: 'savanna' },
    ]);
    assert.deepEqual(resolveBiomePlan('unknown-course', 3), [
      { fromUnit: 0, toUnit: 2, biome: 'savanna' },
    ]);
    assert.deepEqual(resolveBiomePlan(SAVANNA_COURSE_SLUG, 0), []);
  });
});
