import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeParticleAlpha,
  computeSunbeamAlpha,
  createAtmosphereScene,
  resizeAtmosphereScene,
  stepAtmosphereScene,
} from './biomeAtmosphereModel';

test('savanna scene creates 16–28 warm dust particles and 1–2 subtle sunbeams', () => {
  for (const [w, h] of [
    [390, 844],
    [1440, 900],
  ] as const) {
    const scene = createAtmosphereScene('savanna', w, h);
    assert.ok(scene.particles.length >= 16 && scene.particles.length <= 28, `count=${scene.particles.length}`);
    assert.ok(scene.sunbeams.length >= 1 && scene.sunbeams.length <= 2);
    assert.equal(scene.hasCanopyHalo, false);
    for (const p of scene.particles) {
      assert.equal(p.kind, 'dust');
      assert.ok(p.x >= 0 && p.x <= w);
      assert.ok(p.y >= 0 && p.y <= h);
      assert.ok(p.vx > 0, 'savanna dust drifts gently with diagonal wind');
      assert.ok(p.baseAlpha <= 0.55, 'savanna particles remain subtle');
    }
    for (const beam of scene.sunbeams) {
      const a = computeSunbeamAlpha(beam, 4.2);
      assert.ok(a > 0 && a <= 0.12, `beam alpha=${a}`);
    }
  }
});

test('jungle scene creates 18–30 spores and warm-green glints plus canopy halo', () => {
  for (const [w, h] of [
    [390, 844],
    [1440, 900],
  ] as const) {
    const scene = createAtmosphereScene('jungle', w, h);
    assert.ok(scene.particles.length >= 18 && scene.particles.length <= 30, `count=${scene.particles.length}`);
    assert.equal(scene.hasCanopyHalo, true);
    const spores = scene.particles.filter((p) => p.kind === 'spore');
    const glints = scene.particles.filter((p) => p.kind === 'glint');
    assert.ok(spores.length >= 12);
    assert.ok(glints.length >= 4);
    for (const g of glints) {
      let sawZero = false;
      let sawLit = false;
      for (let t = 0; t < 20; t += 0.5) {
        const a = computeParticleAlpha(g, t, w, h);
        if (a === 0) sawZero = true;
        if (a > 0.05) sawLit = true;
      }
      assert.ok(sawZero && sawLit, 'jungle glints smoothly fade in and out');
    }
  }
});

test('stepAtmosphereScene advances, wraps edges, clamps huge dt, and resize preserves bounds', () => {
  const scene = createAtmosphereScene('savanna', 400, 800);
  const first = scene.particles[0]!;
  first.x = 415;
  first.vx = 100;
  stepAtmosphereScene(scene, 5.0, 1.0); // huge dt clamped to 0.05s -> moves +5 -> 420 -> wraps to -18
  assert.equal(first.x, -18);

  resizeAtmosphereScene(scene, 800, 400);
  assert.equal(scene.width, 800);
  assert.equal(scene.height, 400);
});
