import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getFarRidgeBundle, resolveRidgeBiome } from './farRidges.js';

function extractYPoints(path: string): number[] {
  const ridgePart = path.replace(/^M\s*0,\d+\s+L\s*0,/, '').replace(/\s+L\s*840,\d+\s+Z$/, '');
  const nums = ridgePart.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const ys: number[] = [];
  if (nums.length > 0) ys.push(nums[0]!);
  for (let i = 1; i + 1 < nums.length; i += 2) {
    ys.push(nums[i + 1]!);
  }
  return ys;
}

describe('farRidges', () => {
  it('resolves explicit biomes and falls back cleanly to neutral', () => {
    assert.equal(resolveRidgeBiome('savanna'), 'savanna');
    assert.equal(resolveRidgeBiome('jungle'), 'jungle');
    assert.equal(resolveRidgeBiome(undefined), 'neutral');
    assert.equal(resolveRidgeBiome(null), 'neutral');
    assert.equal(resolveRidgeBiome('tundra'), 'neutral');
  });

  it('uses smooth C-curve paths closed along the bottom baseline for every biome', () => {
    for (const biome of ['savanna', 'jungle', 'neutral'] as const) {
      const bundle = getFarRidgeBundle(biome);
      assert.equal(bundle.biome, biome);
      for (const layer of [bundle.far, bundle.near]) {
        assert.match(layer.path, /^M0,\d+\s+L0,\d+\s+C/);
        assert.ok(layer.path.endsWith(`L${layer.viewBoxWidth},${layer.viewBoxHeight} Z`));
        // Only the left vertical rise, right closing drop, and C curves along the ridge crest
        const inner = layer.path
          .replace(/^M0,\d+\s+L0,\d+\s+/, '')
          .replace(/\s+L\d+,\d+\s+Z$/, '');
        assert.ok(inner.includes('C'), `${biome}/${layer.id} ridge should contain C curves`);
        assert.ok(!/[LQTS]/i.test(inner), `${biome}/${layer.id} crest should rely only on smooth C curves`);

        const ys = extractYPoints(layer.path);
        assert.ok(ys.every((y) => y >= 24 && y <= layer.viewBoxHeight), `${biome}/${layer.id} stays inside viewBox`);
      }
      assert.equal(bundle.far.colorVar, '--jf-far1');
      assert.equal(bundle.near.colorVar, '--jf-far2');
    }
  });

  it('produces biome-distinct silhouettes between savanna, jungle, and neutral', () => {
    const savanna = getFarRidgeBundle('savanna');
    const jungle = getFarRidgeBundle('jungle');
    const neutral = getFarRidgeBundle(undefined);

    assert.notEqual(savanna.far.path, jungle.far.path);
    assert.notEqual(savanna.near.path, jungle.near.path);
    assert.notEqual(savanna.far.path, neutral.far.path);
    assert.notEqual(jungle.far.path, neutral.far.path);
  });
});
