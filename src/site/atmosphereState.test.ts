import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATMOSPHERE_MAX_DPR,
  ATMOSPHERE_PALETTE,
  buildAtmosphereSceneData,
  getAtmospherePalette,
  resolveAtmosphereDpr,
  resolveAtmosphereThemeMode,
  resolveAtmosphereZone,
  shouldAnimateAtmosphere,
} from './atmosphereState';
import { DAY_ONLY_THEME } from './theme';

test('resolveAtmosphereThemeMode respects DAY_ONLY_THEME=true while preserving dark/auto readiness', () => {
  assert.equal(DAY_ONLY_THEME, true);
  // With DAY_ONLY_THEME = true (default), always resolves to light
  assert.equal(resolveAtmosphereThemeMode('dark', true), 'light');
  assert.equal(resolveAtmosphereThemeMode('auto', true), 'light');
  assert.equal(resolveAtmosphereThemeMode('light', false), 'light');

  // With dayOnly = false, resolves dark and auto properly for future theme unlock
  assert.equal(resolveAtmosphereThemeMode('dark', false, false), 'dark');
  assert.equal(resolveAtmosphereThemeMode('auto', true, false), 'dark');
  assert.equal(resolveAtmosphereThemeMode('auto', false, false), 'light');
  assert.equal(resolveAtmosphereThemeMode('light', true, false), 'light');
});

test('resolveAtmosphereDpr clamps mobile DPR safely to [1..2]', () => {
  assert.equal(ATMOSPHERE_MAX_DPR, 2);
  assert.equal(resolveAtmosphereDpr(undefined), 1);
  assert.equal(resolveAtmosphereDpr(0.5), 1);
  assert.equal(resolveAtmosphereDpr(1), 1);
  assert.equal(resolveAtmosphereDpr(1.5), 1.5);
  assert.equal(resolveAtmosphereDpr(2), 2);
  assert.equal(resolveAtmosphereDpr(3), 2);
  assert.equal(resolveAtmosphereDpr(4, 2), 2);
  assert.equal(resolveAtmosphereDpr(Number.NaN), 1);
});

test('shouldAnimateAtmosphere pauses on reduced motion, hidden tab, or offscreen band', () => {
  assert.equal(shouldAnimateAtmosphere({ reducedMotion: false, pageHidden: false, inViewport: true }), true);
  assert.equal(shouldAnimateAtmosphere({ reducedMotion: true, pageHidden: false, inViewport: true }), false);
  assert.equal(shouldAnimateAtmosphere({ reducedMotion: false, pageHidden: true, inViewport: true }), false);
  assert.equal(shouldAnimateAtmosphere({ reducedMotion: false, pageHidden: false, inViewport: false }), false);
});

test('resolveAtmosphereZone identifies active section band by viewport center', () => {
  const units = [
    { id: 'unit:slon-1', yStart: 0, yEnd: 1200, color: '#84cc16' },
    { id: 'unit:slon-2', yStart: 1200, yEnd: 2600, color: '#eab308' },
    { id: 'unit:slon-3', yStart: 2600, yEnd: 4100, color: '#14b8a6' },
  ];

  const z1 = resolveAtmosphereZone({ units, viewportCenterY: 500, biome: 'savanna' });
  assert.equal(z1.zoneId, 'unit:slon-1');
  assert.equal(z1.unitIndex, 0);
  assert.equal(z1.biome, 'savanna');

  const z2 = resolveAtmosphereZone({ units, viewportCenterY: 1900, biome: 'savanna' });
  assert.equal(z2.zoneId, 'unit:slon-2');
  assert.equal(z2.unitIndex, 1);

  // Past end falls back to nearest unit
  const z3 = resolveAtmosphereZone({ units, viewportCenterY: 4500, biome: 'savanna' });
  assert.equal(z3.zoneId, 'unit:slon-3');
  assert.equal(z3.unitIndex, 2);

  // Empty units still returns valid biome contract
  const zEmpty = resolveAtmosphereZone({ units: [], viewportCenterY: 300, biome: 'jungle' });
  assert.equal(zEmpty.zoneId, null);
  assert.equal(zEmpty.courseSlug, null);
  assert.equal(zEmpty.unitBiome, null);
  assert.equal(zEmpty.unitIndex, null);
  assert.equal(zEmpty.biome, 'jungle');

  // Merged savanna+jungle band still reports each unit's own courseSlug and biome
  const mergedUnits = [
    { id: 'unit:slon-1', yStart: 0, yEnd: 1200, color: '#84cc16', courseSlug: 'slonovedenie', biome: 'savanna' as const },
    { id: 'unit:vet-1', yStart: 1200, yEnd: 2400, color: '#0ea5e9', courseSlug: 'veterinary', biome: 'jungle' as const },
  ];
  const zVet = resolveAtmosphereZone({ units: mergedUnits, viewportCenterY: 1600, biome: 'savanna' });
  assert.equal(zVet.biome, 'savanna');
  assert.equal(zVet.courseSlug, 'veterinary');
  assert.equal(zVet.unitBiome, 'jungle');
  assert.equal(zVet.zoneId, 'unit:vet-1');
});

test('ATMOSPHERE_PALETTE provides complete light and dark palettes for savanna and jungle', () => {
  for (const biome of ['savanna', 'jungle'] as const) {
    for (const mode of ['light', 'dark'] as const) {
      const pal = getAtmospherePalette(biome, mode);
      assert.equal(pal, ATMOSPHERE_PALETTE[biome][mode]);
      assert.ok(pal.cloudPuff.startsWith('rgba('));
      assert.ok(pal.birdFill.startsWith('rgba('));
      assert.ok(pal.breezeStroke.startsWith('rgba('));
      assert.ok(pal.fireflyCore.startsWith('rgba('));
    }
  }
});

test('buildAtmosphereSceneData builds deterministic clouds, veils, birds, breeze, sun rays, and motes', () => {
  const input = {
    seedKey: 'slon',
    width: 390,
    height: 12000,
    biome: 'savanna' as const,
    compact: true,
    fireflies: [
      { x: 90, y: 340, r: 2.1, delay: 0.4, duration: 4.8, warm: true },
      { x: 280, y: 1240, r: 1.8, delay: 1.2, duration: 5.2, warm: false },
    ],
  };
  const a = buildAtmosphereSceneData(input);
  const b = buildAtmosphereSceneData(input);
  assert.deepEqual(a, b);
  assert.ok(a.clouds.length >= 3);
  assert.ok(a.airVeils.length >= 2);
  assert.ok(a.birds.length >= 3);
  assert.equal(a.breezeGusts.length, 8);
  assert.ok(a.sunRays.length >= 2);
  assert.equal(a.motes.length, 2);
  assert.equal(a.motes[0]!.sunEligible, true);
  assert.equal(a.motes[1]!.sunEligible, false);

  // Zero-sized scene produces empty collections safely
  const empty = buildAtmosphereSceneData({ ...input, width: 0, height: 0 });
  assert.equal(empty.clouds.length, 0);
  assert.equal(empty.motes.length, 0);
});
