import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areRegisteredSceneWindowsReady,
  createSceneWindowRegistry,
  findRegisteredSceneWindowForUnit,
  getActiveChunksAtScrollY,
  type SceneWindowEntry,
} from './sceneWindowRegistry';
import { applySectionAccent, resolvePathChromeBiome } from './PathBanner';
import { resolveSheetTheme } from './ui';

test('createSceneWindowRegistry tracks upsert, update, unregister, and clear', () => {
  const reg = createSceneWindowRegistry();
  assert.equal(reg.size(), 0);
  assert.deepEqual(reg.list(), []);

  const entryA: SceneWindowEntry = {
    id: 'band:savanna',
    bandHeight: 24872,
    mountedWindow: { y0: 0, y1: 1920 },
    getBandDocTop: () => 0,
  };
  reg.upsert(entryA);
  assert.equal(reg.size(), 1);
  assert.deepEqual(reg.get('band:savanna')?.mountedWindow, { y0: 0, y1: 1920 });

  // Update same scene ID in place without duplicating entries
  reg.upsert({
    ...entryA,
    mountedWindow: { y0: 17520, y1: 20640 },
  });
  assert.equal(reg.size(), 1);
  assert.deepEqual(reg.get('band:savanna')?.mountedWindow, { y0: 17520, y1: 20640 });

  reg.upsert({
    id: 'band:jungle',
    bandHeight: 4200,
    mountedWindow: { y0: 0, y1: 4200 },
    getBandDocTop: () => 24872,
  });
  assert.equal(reg.size(), 2);

  reg.unregister('band:savanna');
  assert.equal(reg.size(), 1);
  assert.equal(reg.get('band:savanna'), undefined);

  reg.clear();
  assert.equal(reg.size(), 0);
});

test('areRegisteredSceneWindowsReady gates jump overlay using registry ranges without DOM queries', () => {
  const reg = createSceneWindowRegistry();

  // Empty registry falls back strictly to scroll settlement
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 0, 18674, 844), false);
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 18674, 18674, 844), true);

  // Savanna band mounted at top [0..1920] while jumping to y=18674 -> not ready
  reg.upsert({
    id: 'band:savanna',
    bandHeight: 24872,
    mountedWindow: { y0: 0, y1: 1920 },
    getBandDocTop: () => 0,
  });
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 18674, 18674, 844), false);

  // Once JungleScene reports updated window [17520..20640], jump frame is ready
  reg.upsert({
    id: 'band:savanna',
    bandHeight: 24872,
    mountedWindow: { y0: 17520, y1: 20640 },
    getBandDocTop: () => 0,
  });
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 18674, 18674, 844), true);

  // If scroll has not settled yet, still not ready even with prewarmed window
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 1200, 18674, 844), false);
});

test('areRegisteredSceneWindowsReady handles multi-band routes without false blocks from offscreen bands', () => {
  const reg = createSceneWindowRegistry();
  reg.upsert({
    id: 'band:savanna',
    bandHeight: 24872,
    mountedWindow: { y0: 0, y1: 1920 },
    getBandDocTop: () => 0,
  });
  reg.upsert({
    id: 'band:jungle',
    bandHeight: 4200,
    mountedWindow: { y0: 0, y1: 4200 },
    getBandDocTop: () => 25200,
  });

  // Jumping into band:jungle (y=26000) is outside band:savanna, so stale savanna window must not block
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 26000, 26000, 844), true);

  // Band with null mountedWindow overlapping viewport must block readiness
  reg.upsert({
    id: 'band:jungle',
    bandHeight: 4200,
    mountedWindow: null,
    getBandDocTop: () => 25200,
  });
  assert.equal(areRegisteredSceneWindowsReady(reg.list(), 26000, 26000, 844), false);
});

test('applySectionAccent imperatively sets and clears --section-accent and data-section-accent', () => {
  const props = new Map<string, string>();
  const target = {
    style: {
      setProperty: (name: string, value: string) => { props.set(name, value); },
      removeProperty: (name: string) => { props.delete(name); },
    },
    dataset: {} as Record<string, string | undefined>,
  };

  applySectionAccent(target, '#3d8b40', true);
  assert.equal(props.get('--section-accent'), '#3d8b40');
  assert.equal(target.dataset.sectionAccent, '1');

  // Switching to non-classic mode clears both CSS var and dataset marker
  applySectionAccent(target, '#3d8b40', false);
  assert.equal(props.has('--section-accent'), false);
  assert.equal(target.dataset.sectionAccent, undefined);

  // Undefined accent also clears cleanly
  applySectionAccent(target, '#2e7d32', true);
  applySectionAccent(target, undefined, true);
  assert.equal(props.has('--section-accent'), false);
  assert.equal(target.dataset.sectionAccent, undefined);

  // Biome dataset marker syncs independently and clears on disable/unmount
  applySectionAccent(target, '#c58a3b', true, 'savanna');
  assert.equal(target.dataset.sectionAccent, '1');
  assert.equal(target.dataset.pathBiome, 'savanna');
  applySectionAccent(target, '#2d7a4f', true, 'jungle');
  assert.equal(target.dataset.pathBiome, 'jungle');
  applySectionAccent(target, undefined, false);
  assert.equal(target.dataset.pathBiome, undefined);
});

test('resolvePathChromeBiome maps biome and courseSlug cleanly to savanna or jungle', () => {
  assert.equal(resolvePathChromeBiome('savanna', 'slonovedenie'), 'savanna');
  assert.equal(resolvePathChromeBiome('jungle', 'veterinary'), 'jungle');
  assert.equal(resolvePathChromeBiome(undefined, 'slonovedenie'), 'savanna');
  assert.equal(resolvePathChromeBiome(undefined, 'veterinary'), 'jungle');
  assert.equal(resolvePathChromeBiome(null, undefined), 'jungle');
});

test('resolveSheetTheme keeps archive and Path biome palettes aligned without default flash', () => {
  assert.equal(resolveSheetTheme(true, 'savanna'), 'archive');
  assert.equal(resolveSheetTheme(true, 'jungle'), 'archive');
  assert.equal(resolveSheetTheme(false, 'savanna'), 'savanna');
  assert.equal(resolveSheetTheme(false, 'jungle'), 'jungle');
  assert.equal(resolveSheetTheme(false, undefined), 'archive');
  assert.equal(resolveSheetTheme(false, null), 'archive');
});

test('SceneWindowRegistry exposes owning chunk lookup and active chunks at scrollY', () => {
  const reg = createSceneWindowRegistry();
  const entry: SceneWindowEntry = {
    id: 'biome:savanna:unit:slon-1',
    bandHeight: 24872,
    mountedWindow: { y0: 0, y1: 1920 },
    getBandDocTop: () => 0,
    chunks: [
      {
        id: 'chunk:savanna:slonovedenie:unit:slon-1',
        index: 0,
        courseSlug: 'slonovedenie',
        biome: 'savanna',
        nextBiome: 'jungle',
        firstUnitId: 'unit:slon-1',
        lastUnitId: 'unit:slon-9',
        unitIds: ['unit:slon-1', 'unit:slon-9'],
        nodeCount: 100,
        isFirstInBand: true,
        isLastInBand: false,
        startsNewCourse: false,
        yStart: 0,
        yEnd: 18600,
      },
      {
        id: 'chunk:jungle:veterinary:unit:vet-1',
        index: 1,
        courseSlug: 'veterinary',
        biome: 'jungle',
        nextBiome: null,
        firstUnitId: 'unit:vet-1',
        lastUnitId: 'unit:vet-10',
        unitIds: ['unit:vet-1', 'unit:vet-10'],
        nodeCount: 20,
        isFirstInBand: false,
        isLastInBand: true,
        startsNewCourse: true,
        yStart: 18680,
        yEnd: 24872,
      },
    ],
  };
  reg.upsert(entry);

  const vetMatch = findRegisteredSceneWindowForUnit(reg, 'unit:vet-1');
  assert.equal(vetMatch?.entry.id, 'biome:savanna:unit:slon-1');
  assert.equal(vetMatch?.chunk.courseSlug, 'veterinary');
  assert.equal(vetMatch?.chunk.biome, 'jungle');
  assert.equal(findRegisteredSceneWindowForUnit(reg, 'unit:missing'), null);

  assert.deepEqual(
    getActiveChunksAtScrollY(entry, 500, 844).map((c) => c.courseSlug),
    ['slonovedenie'],
  );
  assert.deepEqual(
    getActiveChunksAtScrollY(entry, 18200, 844).map((c) => c.courseSlug),
    ['slonovedenie', 'veterinary'],
  );
  assert.deepEqual(
    getActiveChunksAtScrollY(entry, 19000, 844).map((c) => c.courseSlug),
    ['veterinary'],
  );
  assert.deepEqual(getActiveChunksAtScrollY(entry, Number.NaN, 844), []);
  assert.deepEqual(getActiveChunksAtScrollY(entry, 500, Number.POSITIVE_INFINITY), []);
  assert.deepEqual(
    getActiveChunksAtScrollY({ ...entry, getBandDocTop: () => Number.NaN }, 500, 844),
    [],
  );
});
