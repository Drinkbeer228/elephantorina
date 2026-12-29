import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCourse, SiteUnit } from '../content-model/siteData';
import {
  BIOME_BLOCK_ALL_SECTIONS_ENABLED,
  BIOME_ZONE_PRESETS,
  buildBiomeBlockSpec,
  computeJungleCorridorBands,
  computeRecycledPropSlots,
  computeRiverGeometry,
  createBiomeAmbientController,
  getBiomeZonePreset,
  isBiomeBlockPilotEnabled,
  isGroundLayerPropKind,
  isPilotBlockUnitId,
  PILOT_BLOCK_UNIT_ID,
  PILOT_BLOCK_UNIT_IDS,
  resolveActivePilotBlockId,
} from './biomeBlock';
import {
  NODE_PLAQUE_HEIGHT,
  NODE_PLAQUE_WIDTH,
  resolveNodePlaqueAssets,
  resolveNodePlaqueState,
  resolvePlaqueTitleDensity,
  resolvePlaqueWaveOffset,
  type NodePlaqueBiome,
  type NodePlaqueState,
} from './BiomeNodePlaque';
import { getCurrentLessonId } from './logic';
import type { UnifiedNodeInfo, UnifiedUnitEntry } from './unifiedPath';

const VETERINARY_UNITS: ReadonlyArray<{ id: string; lessons: number; variant: 'jungle-entry' | 'jungle-deep' | 'jungle-clearing' }> = [
  { id: 'unit:veterinary/chemical-immobilization-and-anesthesia', lessons: 2, variant: 'jungle-entry' },
  { id: 'unit:veterinary/eehv-endotheliotropic-herpesvirus-protocols', lessons: 10, variant: 'jungle-deep' },
  { id: 'unit:veterinary/elephant-neonatology-and-calves', lessons: 1, variant: 'jungle-clearing' },
  { id: 'unit:veterinary/gastrointestinal-physiology-and-colic', lessons: 1, variant: 'jungle-deep' },
  { id: 'unit:veterinary/podiatry-and-foot-care', lessons: 1, variant: 'jungle-entry' },
  { id: 'unit:veterinary/welfare-and-protected-contact', lessons: 1, variant: 'jungle-clearing' },
  { id: 'unit:veterinary/transport-and-adaptation', lessons: 1, variant: 'jungle-entry' },
  { id: 'unit:veterinary/health-monitoring-and-diagnostics', lessons: 1, variant: 'jungle-deep' },
  { id: 'unit:veterinary/quarantine-and-zoonoses', lessons: 1, variant: 'jungle-deep' },
  { id: 'unit:veterinary/field-emergency-care', lessons: 1, variant: 'jungle-clearing' },
];

function makeEntry(
  courseSlug: string,
  unitId: string,
  opts: {
    courseIndex: number;
    unitIndex: number;
    globalUnitIndex: number;
    lessonCount: number;
    withReview?: boolean;
    biome?: 'savanna' | 'jungle' | 'neutral';
  },
): UnifiedUnitEntry {
  const lessons = Array.from({ length: opts.lessonCount }, (_, idx) => ({
    id: `lsn:${unitId}-${idx + 1}`,
    title: `Lesson ${idx + 1}`,
    status: 'draft' as const,
    review: { status: 'draft' as const },
    cards: [],
    source_ids: [],
    legacy_lesson_ids: [],
    exercises: [],
    terms: [],
  }));
  const unit: SiteUnit = {
    id: unitId,
    title: unitId,
    source_ids: [],
    lessons,
  };
  const course: SiteCourse = {
    id: `crs:${courseSlug}`,
    slug: courseSlug,
    title: courseSlug,
    level: 'beginner',
    status: 'draft',
    review: { status: 'draft' },
    sources: [],
    units: [unit],
  };
  const nodes: UnifiedNodeInfo[] = lessons.map((lesson, idx) => ({
    id: lesson.id,
    courseSlug,
    courseIndex: opts.courseIndex,
    unitId,
    unitIndex: opts.unitIndex,
    globalUnitIndex: opts.globalUnitIndex,
    indexInUnit: idx,
    unitTotal: lessons.length,
    kind: 'lesson',
    lesson,
    done: false,
    locked: idx > 0,
  }));
  if (opts.withReview) {
    nodes.push({
      id: `review:${unitId}`,
      courseSlug,
      courseIndex: opts.courseIndex,
      unitId,
      unitIndex: opts.unitIndex,
      globalUnitIndex: opts.globalUnitIndex,
      indexInUnit: lessons.length,
      unitTotal: lessons.length,
      kind: 'review',
      done: false,
      locked: true,
    });
  }
  const resolvedBiome = opts.biome === 'neutral' ? undefined : (opts.biome ?? 'savanna');
  return {
    course,
    courseIndex: opts.courseIndex,
    unit,
    unitIndex: opts.unitIndex,
    globalUnitIndex: opts.globalUnitIndex,
    biome: resolvedBiome,
    nodes,
    nodeStartIndex: 0,
  };
}

function makeFixtureEntries(): UnifiedUnitEntry[] {
  const lessonCounts = [8, 14, 10, 11, 10, 12, 11, 11, 13];
  const slonEntries = lessonCounts.map((lessonCount, idx) =>
    makeEntry('slonovedenie', `unit:slon-${idx + 1}`, {
      courseIndex: 0,
      unitIndex: idx,
      globalUnitIndex: idx,
      lessonCount,
      withReview: true,
      biome: 'savanna',
    }),
  );
  const vetEntries = VETERINARY_UNITS.map((u, idx) =>
    makeEntry('veterinary', u.id, {
      courseIndex: 1,
      unitIndex: idx,
      globalUnitIndex: 9 + idx,
      lessonCount: u.lessons,
      withReview: true,
      biome: 'jungle',
    }),
  );
  return [...slonEntries, ...vetEntries];
}

test('Batch 2 all-sections mode includes all 9 savanna + all 10 veterinary sections', () => {
  assert.equal(PILOT_BLOCK_UNIT_ID, 'unit:slon-1');
  assert.equal(BIOME_BLOCK_ALL_SECTIONS_ENABLED, true);
  assert.equal(PILOT_BLOCK_UNIT_IDS.length, 19);

  for (let i = 1; i <= 9; i++) {
    assert.equal(isPilotBlockUnitId(`unit:slon-${i}`), true);
  }
  for (const u of VETERINARY_UNITS) {
    assert.equal(isPilotBlockUnitId(u.id), true);
  }
  assert.equal(isPilotBlockUnitId('unit:future-course/section-1'), true);
  assert.equal(isPilotBlockUnitId(null), false);
  assert.equal(isPilotBlockUnitId(undefined), false);
});

test('?pilot=0 disables autonomous blocks across both savanna and veterinary', () => {
  assert.equal(isBiomeBlockPilotEnabled('?pilot=0', true), false);
  assert.equal(isBiomeBlockPilotEnabled('#/course/veterinary?unit=unit%3Aveterinary%2Ffield-emergency-care&pilot=0', true), false);
  assert.equal(isBiomeBlockPilotEnabled('?pilot=1', false), true);
  assert.equal(isBiomeBlockPilotEnabled('', true), true);

  const entries = makeFixtureEntries();
  for (const entry of entries) {
    assert.equal(
      resolveActivePilotBlockId({ entries, routeUnit: entry.unit.id, pilotEnabled: false }),
      null,
    );
  }
  assert.equal(
    resolveActivePilotBlockId({ entries, defaultUnitId: 'unit:slon-1', pilotEnabled: false }),
    null,
  );
});

test('resolveActivePilotBlockId routes all 19 sections (slonovedenie + veterinary) to BiomeBlockView', () => {
  const entries = makeFixtureEntries();

  for (const entry of entries) {
    assert.equal(
      resolveActivePilotBlockId({ entries, defaultUnitId: entry.unit.id, pilotEnabled: true }),
      entry.unit.id,
    );
    assert.equal(
      resolveActivePilotBlockId({
        entries,
        routeSlug: entry.course.slug,
        routeUnit: entry.unit.id,
        pilotEnabled: true,
      }),
      entry.unit.id,
    );
  }

  assert.equal(
    resolveActivePilotBlockId({ entries, routeSlug: 'slonovedenie', pilotEnabled: true }),
    'unit:slon-1',
  );
  assert.equal(
    resolveActivePilotBlockId({ entries, routeSlug: 'veterinary', pilotEnabled: true }),
    'unit:veterinary/chemical-immobilization-and-anesthesia',
  );
});

test('3-state node plaque helpers resolve locked/active/completed, uniform assets on disk, and safe wave offsets', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  assert.equal(NODE_PLAQUE_WIDTH, 720);
  assert.equal(NODE_PLAQUE_HEIGHT, 344);

  // locked имеет приоритет над done; иначе бинарный прогресс -> completed | active
  assert.equal(resolveNodePlaqueState({ done: false, locked: true }), 'locked');
  assert.equal(resolveNodePlaqueState({ done: true, locked: true }), 'locked');
  assert.equal(resolveNodePlaqueState({ done: false, locked: false }), 'active');
  assert.equal(resolveNodePlaqueState({ done: true, locked: false }), 'completed');

  // Все 6 состояний × 2 формата (WebP + PNG) физически присутствуют в public/img/nodes/
  const biomes: NodePlaqueBiome[] = ['savanna', 'jungle'];
  const states: NodePlaqueState[] = ['locked', 'active', 'completed'];
  for (const biome of biomes) {
    for (const state of states) {
      const assets = resolveNodePlaqueAssets(biome, state, '/');
      assert.equal(assets.webp, `/img/nodes/${biome}-plaque-${state}.webp`);
      assert.equal(assets.png, `/img/nodes/${biome}-plaque-${state}.png`);
      const webpFile = path.resolve(process.cwd(), 'public', assets.webp.replace(/^\/+/, ''));
      const pngFile = path.resolve(process.cwd(), 'public', assets.png.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(webpFile), `missing ${assets.webp}`);
      assert.ok(fs.existsSync(pngFile), `missing ${assets.png}`);
      assert.ok(fs.statSync(webpFile).size > 5_000, `${assets.webp} non-empty`);
      assert.ok(fs.statSync(pngFile).size > 20_000, `${assets.png} non-empty`);
    }
  }

  // Горизонтальный ритм широких табличек безопасен для 390px и десктопа
  for (let i = 0; i < 16; i++) {
    const mobileOff = resolvePlaqueWaveOffset(i, true);
    const desktopOff = resolvePlaqueWaveOffset(i, false);
    assert.ok(Math.abs(mobileOff) <= 16, `mobile offset ${mobileOff} stays inside 390px`);
    assert.ok(Math.abs(desktopOff) <= 28, `desktop offset ${desktopOff} stays inside desktop lane`);
  }

  // Плотность типографики внутри пергаментного окна подбирается по длине заголовка
  assert.equal(resolvePlaqueTitleDensity('Три вида и как их отличить'), 'normal');
  assert.equal(resolvePlaqueTitleDensity('Карантин и профилактика зоонозов'), 'compact');
  assert.equal(resolvePlaqueTitleDensity('Сон и отдых слонов в неволе: влияние среды и условий содержания'), 'tight');
});

test('getCurrentLessonId selects first active unlocked lesson without BolusLogic and preserves legacy progress compatibility', async () => {
  const { parseProgress, PROGRESS_KEY } = await import('./store');
  assert.equal(PROGRESS_KEY, 'slonolingo.progress.v1');

  // Чтение старого сохранения с полем best (0..100) из localStorage работает без ошибок и даёт бинарный статус done
  const legacyRaw = JSON.stringify({
    v: 1,
    lessons: {
      'lsn:slon-1-1': { done: true, best: 80, n: 2, at: '2026-12-01T10:00:00.000Z' },
      'lsn:slon-1-2': { done: false, best: 40, n: 1, at: '2026-12-02T10:00:00.000Z' },
    },
    ex: {},
    chests: [],
    xp: 50,
    xpByDay: {},
    days: [],
    freezes: 0,
    frozen: [],
    questClaimed: {},
    goal: 30,
  });
  const parsed = parseProgress(legacyRaw);
  assert.equal(resolveNodePlaqueState({ done: Boolean(parsed.lessons['lsn:slon-1-1']?.done), locked: false }), 'completed');
  assert.equal(resolveNodePlaqueState({ done: Boolean(parsed.lessons['lsn:slon-1-2']?.done), locked: false }), 'active');
  assert.equal(resolveNodePlaqueState({ done: false, locked: true }), 'locked');

  const nodes = [
    { id: 'lsn:slon-1-1', kind: 'lesson' as const, done: true, locked: false },
    { id: 'lsn:slon-1-2', kind: 'lesson' as const, done: false, locked: false },
    { id: 'lsn:slon-1-3', kind: 'lesson' as const, done: false, locked: true },
    { id: 'review:unit:slon-1', kind: 'review' as const, done: false, locked: false },
  ];
  assert.equal(getCurrentLessonId(nodes), 'lsn:slon-1-2');
  assert.equal(
    getCurrentLessonId([
      { id: 'lsn:1', kind: 'lesson', done: true, locked: false },
      { id: 'review:u1', kind: 'review', done: false, locked: false },
    ]),
    undefined,
  );
  assert.equal(
    getCurrentLessonId([
      { id: 'lsn:1', kind: 'lesson', done: false, locked: true },
      { id: 'lsn:2', kind: 'lesson', done: false, locked: false },
    ]),
    'lsn:2',
  );
});

test('all 9 savanna zones resolve distinct presets, fixed propPools, and linear nextTarget -> veterinary', () => {
  const entries = makeFixtureEntries();

  const variants = [
    'savanna-1', 'savanna-2', 'savanna-3', 'savanna-4', 'savanna-5',
    'savanna-6', 'savanna-7', 'savanna-8', 'savanna-9',
  ] as const;
  for (let i = 0; i < 9; i++) {
    const spec = buildBiomeBlockSpec(entries[i]!, entries[i + 1] ?? null);
    const variant = variants[i]!;
    const preset = getBiomeZonePreset(variant);

    assert.equal(spec.id, `unit:slon-${i + 1}`);
    assert.equal(spec.biome.kind, 'savanna');
    assert.equal(spec.biome.zoneVariant, variant);
    assert.equal(spec.biome.dayOnly, true);
    assert.equal(spec.propPool.size, preset.propKinds.length);
    assert.ok(spec.propPool.size >= 14 && spec.propPool.size <= 16);
    assert.equal(preset.showTopVista, i === 0);
    assert.equal(preset.showFarRidges, i === 0);
    if (i > 0) {
      assert.ok(preset.washGradient, `zone ${i + 1} has mineral/canopy wash gradient`);
    }
  }

  const spec9 = buildBiomeBlockSpec(entries[8]!, entries[9]!);
  assert.equal(spec9.nextTarget?.courseSlug, 'veterinary');
  assert.equal(spec9.nextTarget?.unitId, 'unit:veterinary/chemical-immobilization-and-anesthesia');
});

test('all 10 veterinary jungle sections resolve jungle-entry/deep/clearing presets and final nextTarget is null', () => {
  const entries = makeFixtureEntries();
  const vetEntries = entries.slice(9);
  assert.equal(vetEntries.length, 10);

  vetEntries.forEach((entry, idx) => {
    const expected = VETERINARY_UNITS[idx]!;
    const nextEntry = vetEntries[idx + 1] ?? null;
    const spec = buildBiomeBlockSpec(entry, nextEntry);
    const preset = getBiomeZonePreset(expected.variant);

    assert.equal(spec.id, expected.id);
    assert.equal(spec.courseSlug, 'veterinary');
    assert.equal(spec.biome.kind, 'jungle');
    assert.equal(spec.biome.zoneVariant, expected.variant);
    assert.equal(spec.biome.backdropClass, 'jungle-scene');
    assert.equal(spec.biome.dayOnly, true);
    assert.equal(spec.ambientAudio.profile, 'jungle-day');
    assert.equal(spec.propPool.size, preset.propKinds.length);
    assert.equal(spec.propPool.size, 18);
    assert.ok(preset.washGradient);

    if (idx < vetEntries.length - 1) {
      assert.equal(spec.nextTarget?.unitId, vetEntries[idx + 1]!.unit.id);
    } else {
      assert.equal(spec.nextTarget, null, 'final veterinary block ends path (nextTarget: null)');
    }
  });

  assert.equal(BIOME_ZONE_PRESETS['jungle-entry'].showTopVista, true);
  assert.equal(BIOME_ZONE_PRESETS['jungle-deep'].showTopVista, false);
  assert.equal(BIOME_ZONE_PRESETS['jungle-clearing'].showTopVista, true);
  assert.ok(BIOME_ZONE_PRESETS['jungle-entry'].propKinds.includes('palmFrond'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-entry'].propKinds.includes('canopyEdge'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-entry'].propKinds.includes('vineBranch'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-entry'].propKinds.includes('buttressRoot'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-entry'].propKinds.includes('fallenLog'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-deep'].propKinds.includes('banyanCanopy'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-deep'].propKinds.includes('mushroom'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-deep'].propKinds.includes('canopyEdge'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-deep'].propKinds.includes('vineBranch'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-deep'].propKinds.includes('buttressRoot'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-deep'].propKinds.includes('fallenLog'));
  assert.equal(BIOME_ZONE_PRESETS['jungle-deep'].showGroundMist, true);
  assert.ok(BIOME_ZONE_PRESETS['jungle-clearing'].propKinds.includes('jungleFlower'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-clearing'].propKinds.includes('vineBranch'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-clearing'].propKinds.includes('buttressRoot'));
  assert.ok(BIOME_ZONE_PRESETS['jungle-clearing'].propKinds.includes('fallenLog'));
  for (const variant of ['jungle-entry', 'jungle-deep', 'jungle-clearing'] as const) {
    assert.ok(BIOME_ZONE_PRESETS[variant].water.shadowColor, `${variant} defines recessed river shadowColor`);
  }
  assert.equal(isGroundLayerPropKind('mossPatch'), true);
  assert.equal(isGroundLayerPropKind('lilyPad'), true);
  assert.equal(isGroundLayerPropKind('banyanCanopy'), false);
  assert.equal(isGroundLayerPropKind('fallenLog'), false);
  assert.equal(isGroundLayerPropKind('canopyEdge'), false);
  assert.equal(isGroundLayerPropKind('vineBranch'), false);
  assert.equal(isGroundLayerPropKind('buttressRoot'), false);
});

test('propPool stays fixed and respects 390px flanks, short 2-node blocks, narrow savanna desktop, and wide jungle desktop', () => {
  const entries = makeFixtureEntries();

  // 1) Все 19 блоков на мобильном 390px удерживают пропсы за пределами центральной колонки .node-tag
  for (let i = 0; i < entries.length; i++) {
    const spec = buildBiomeBlockSpec(entries[i]!, entries[i + 1] ?? null);
    const containerH = spec.nodes.length <= 3 ? 844 : 2600;
    for (const scrollTop of spec.nodes.length <= 3 ? [0] : [0, 800, 1800]) {
      const slots = computeRecycledPropSlots({
        pool: spec.propPool,
        scrollTop,
        viewportHeight: 844,
        containerWidth: 390,
        containerHeight: containerH,
        viewportWidth: 390,
      });
      assert.equal(slots.length, spec.propPool.size);

      for (const slot of slots) {
        if (slot.kind === 'cliff' || slot.kind === 'strataCliff' || slot.kind === 'canopyEdge' || slot.kind === 'vineBranch') {
          assert.equal(slot.flip, slot.side === 'right');
          if (slot.side === 'left') assert.ok(slot.x <= 26, `${spec.id} left ${slot.kind} x=${slot.x}`);
          else assert.ok(slot.x >= 364, `${spec.id} right ${slot.kind} x=${slot.x}`);
        } else if (slot.kind === 'fallenLog' || slot.kind === 'buttressRoot') {
          assert.equal(slot.flip, slot.side === 'right');
          if (slot.side === 'left') assert.ok(slot.x <= 38, `${spec.id} left ${slot.kind} x=${slot.x}`);
          else assert.ok(slot.x >= 352, `${spec.id} right ${slot.kind} x=${slot.x}`);
        } else {
          if (slot.side === 'left') assert.ok(slot.x <= 63, `${spec.id} left ${slot.kind} x=${slot.x}`);
          else assert.ok(slot.x >= 327, `${spec.id} right ${slot.kind} x=${slot.x}`);
        }
        if (spec.biome.kind === 'jungle' && slot.visible) {
          assert.ok(slot.y <= containerH - 118, `${spec.id} ${slot.kind} stays clear of bottom tabbar: y=${slot.y}`);
        }
      }
    }
  }

  // 2) Короткий 2-узловой блок veterinary (844px) имеет видимую флору без переполнения и без вылезания под нижний бар
  const shortSpec = buildBiomeBlockSpec(entries[11]!, entries[12]!);
  const shortSlots = computeRecycledPropSlots({
    pool: shortSpec.propPool,
    scrollTop: 0,
    viewportHeight: 844,
    containerWidth: 390,
    containerHeight: 844,
    viewportWidth: 390,
  });
  const visibleShort = shortSlots.filter((s) => s.visible);
  assert.ok(visibleShort.length >= 4 && visibleShort.length <= 10, `short block visible flora: ${visibleShort.length}`);

  // 3) На узком десктопе саванны (440px центральная колонка) strataCliff и acacia скрыты
  const spec7 = buildBiomeBlockSpec(entries[6]!, entries[7]!);
  const savannaDesktopSlots = computeRecycledPropSlots({
    pool: spec7.propPool,
    scrollTop: 0,
    viewportHeight: 900,
    containerWidth: 440,
    containerHeight: 2400,
    viewportWidth: 1440,
  });
  for (const slot of savannaDesktopSlots) {
    if (slot.kind === 'strataCliff' || slot.kind === 'acacia') {
      assert.equal(slot.visible, false, `${slot.kind} hidden on desktop savanna central column`);
    }
  }

  // 4) На узком десктопе джунглей (480px колонка поверх панорамных флангов) краевые обрезы скрыты,
  //    а приземные брёвна, корни и папоротники видимы; на широком (1440px) видны и кроны.
  const eehvSpec = buildBiomeBlockSpec(entries[10]!, entries[11]!);
  const jungleColumnDesktopSlots = computeRecycledPropSlots({
    pool: eehvSpec.propPool,
    scrollTop: 0,
    viewportHeight: 900,
    containerWidth: 480,
    containerHeight: 2400,
    viewportWidth: 1440,
  });
  for (const slot of jungleColumnDesktopSlots) {
    if (slot.kind === 'banyanCanopy' || slot.kind === 'canopyEdge' || slot.kind === 'vineBranch') {
      assert.equal(slot.visible, false, `${slot.kind} hidden in narrow 480px desktop jungle column to prevent edge clip`);
    }
  }
  assert.ok(
    jungleColumnDesktopSlots.some((s) => (s.kind === 'fallenLog' || s.kind === 'buttressRoot') && s.visible),
    'grounded logs/roots remain visible on 480px desktop jungle column',
  );

  const jungleDesktopSlots = computeRecycledPropSlots({
    pool: eehvSpec.propPool,
    scrollTop: 0,
    viewportHeight: 900,
    containerWidth: 1440,
    containerHeight: 2400,
    viewportWidth: 1440,
  });
  const visibleBanyans = jungleDesktopSlots.filter((s) => s.kind === 'banyanCanopy' && s.visible);
  const visibleCanopyEdges = jungleDesktopSlots.filter((s) => (s.kind === 'canopyEdge' || s.kind === 'vineBranch') && s.visible);
  const visibleLogs = jungleDesktopSlots.filter((s) => (s.kind === 'fallenLog' || s.kind === 'buttressRoot') && s.visible);
  assert.ok(visibleBanyans.length >= 1, 'banyanCanopy visible on wide desktop jungle');
  assert.ok(visibleCanopyEdges.length >= 1, 'canopyEdge/vineBranch visible on wide desktop jungle');
  assert.ok(visibleLogs.length >= 1, 'fallenLog/buttressRoot visible on wide desktop jungle');
  for (const slot of jungleDesktopSlots) {
    if (!slot.visible) continue;
    if (slot.kind === 'canopyEdge' || slot.kind === 'vineBranch') {
      assert.ok(slot.x <= 50 || slot.x >= 1390, `wide desktop ${slot.kind} hugs outer edge: x=${slot.x}`);
    } else {
      assert.ok(slot.x <= 460 || slot.x >= 980, `wide desktop jungle prop outside center lane: x=${slot.x}`);
    }
  }
});

test('ambient audio controller supports jungle-day profile, prevents duplicate graphs, and disposes every Web Audio node cleanly', () => {
  let createdContexts = 0;
  let stoppedNodes = 0;
  let disconnectedNodes = 0;
  let closedContexts = 0;

  const makeMockAudioContext = () => {
    createdContexts += 1;
    const mockParam = {
      value: 0,
      cancelScheduledValues: () => undefined,
      setValueAtTime: () => undefined,
      linearRampToValueAtTime: () => undefined,
    };
    const mockNode = () => ({
      connect: () => undefined,
      disconnect: () => {
        disconnectedNodes += 1;
      },
      start: () => undefined,
      stop: () => {
        stoppedNodes += 1;
      },
      buffer: null,
      loop: false,
      type: 'sine',
      frequency: mockParam,
      Q: mockParam,
      gain: mockParam,
    });
    return {
      state: 'running',
      currentTime: 0,
      sampleRate: 44100,
      destination: {},
      createBuffer: (_ch: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      }),
      createBufferSource: mockNode,
      createBiquadFilter: mockNode,
      createOscillator: mockNode,
      createGain: mockNode,
      resume: async () => undefined,
      close: async () => {
        closedContexts += 1;
      },
    } as unknown as AudioContext;
  };

  const ctrl = createBiomeAmbientController(
    { profile: 'jungle-day', gain: 0.028, unlockOnFirstTap: true },
    { createContext: makeMockAudioContext, isGlobalSoundEnabled: () => true },
  );

  // Повторный вызов start() (например, повторные тапы) не создаёт второй AudioContext.
  ctrl.start();
  ctrl.start();
  assert.equal(createdContexts, 1);
  assert.equal(ctrl.getState().unlocked, true);
  assert.equal(ctrl.getState().running, true);
  assert.equal(ctrl.getState().disposed, false);

  // Быстрый уход в урок/гайдбук полностью гасит, отключает узлы и закрывает контекст.
  ctrl.dispose();
  ctrl.dispose();
  assert.equal(ctrl.getState().disposed, true);
  assert.equal(ctrl.getState().running, false);
  assert.equal(stoppedNodes, 2, 'noise source and LFO oscillator stopped');
  assert.equal(disconnectedNodes, 5, 'all 5 Web Audio nodes disconnected');
  assert.equal(closedContexts, 1, 'AudioContext closed exactly once');

  // После dispose() повторный start() не реанимирует старый контроллер.
  ctrl.start();
  assert.equal(createdContexts, 1);
});

test('real published manifest (all 19 sections) maps cleanly to blocks, slon-9 <-> vet #1 seam, and ?pilot=0 rollback', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { buildUnifiedPath } = await import('./unifiedPath');
  const { emptyProgress, PROGRESS_KEY } = await import('./store');

  assert.equal(PROGRESS_KEY, 'slonolingo.progress.v1');

  const manifestPath = path.resolve(process.cwd(), 'public/content/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    courses: Array<{ slug: string; file: string; theme?: unknown }>;
  };

  const courses: SiteCourse[] = manifest.courses.map((entry) => {
    const relFile = entry.file.replace(/^\/+/, '');
    const coursePath = path.resolve(process.cwd(), 'public', relFile);
    const data = JSON.parse(fs.readFileSync(coursePath, 'utf8')) as SiteCourse;
    return entry.theme ? { ...data, theme: entry.theme as SiteCourse['theme'] } : data;
  });

  const unified = buildUnifiedPath(courses, emptyProgress());
  assert.equal(unified.entries.length, 19, 'all 19 published sections (9 savanna + 10 veterinary)');

  // 1) Каждый из 19 реальных разделов маршрутизируется в BiomeBlockView при pilotEnabled=true
  //    и откатывается в старую ленту (null) при ?pilot=0 (pilotEnabled=false).
  for (let idx = 0; idx < unified.entries.length; idx++) {
    const entry = unified.entries[idx]!;
    const nextEntry = unified.entries[idx + 1] ?? null;
    const spec = buildBiomeBlockSpec(entry, nextEntry);

    assert.equal(
      resolveActivePilotBlockId({
        entries: unified.entries,
        routeSlug: entry.course.slug,
        routeUnit: entry.unit.id,
        pilotEnabled: true,
      }),
      entry.unit.id,
    );
    assert.equal(
      resolveActivePilotBlockId({
        entries: unified.entries,
        routeSlug: entry.course.slug,
        routeUnit: entry.unit.id,
        pilotEnabled: false,
      }),
      null,
    );

    assert.equal(spec.biome.dayOnly, true);
    assert.ok(spec.nodes.length >= 2, `${entry.unit.id} has >= 2 nodes`);
    assert.ok(spec.propPool.size >= 14 && spec.propPool.size <= 18);
  }

  // 2) Граница slon-9 <-> veterinary #1
  const slon9 = unified.entries[8]!;
  const vet1 = unified.entries[9]!;
  const slon9Spec = buildBiomeBlockSpec(slon9, vet1);
  assert.equal(slon9.unit.id, 'unit:slon-9');
  assert.equal(vet1.unit.id, 'unit:veterinary/chemical-immobilization-and-anesthesia');
  assert.equal(slon9Spec.biome.kind, 'savanna');
  assert.equal(slon9Spec.nextTarget?.courseSlug, 'veterinary');
  assert.equal(slon9Spec.nextTarget?.unitId, vet1.unit.id);

  const vet1Spec = buildBiomeBlockSpec(vet1, unified.entries[10]!);
  assert.equal(vet1Spec.biome.kind, 'jungle');
  assert.equal(vet1Spec.biome.zoneVariant, 'jungle-entry');

  // 3) Финальный раздел veterinary завершает маршрут (nextTarget: null)
  const lastEntry = unified.entries[18]!;
  const lastSpec = buildBiomeBlockSpec(lastEntry, null);
  assert.equal(lastEntry.unit.id, 'unit:veterinary/field-emergency-care');
  assert.equal(lastSpec.biome.zoneVariant, 'jungle-clearing');
  assert.equal(lastSpec.nextTarget, null);
});

test('computeRecycledPropSlots: avoidRects исключает пересечение с .node-tag, а узкий десктоп прячет грунтовые пятна джунглей', () => {
  const eehv = makeEntry('veterinary', 'unit:veterinary/eehv-endotheliotropic-herpesvirus-protocols', {
    courseIndex: 1,
    unitIndex: 1,
    globalUnitIndex: 10,
    lessonCount: 10,
    withReview: true,
    biome: 'jungle',
  });
  const spec = buildBiomeBlockSpec(eehv, null);

  // 1) Узкий десктоп (480px колонка поверх панорамы 1440px): mossPatch / lilyPad не должны всплывать в небе
  const desktopSlots = computeRecycledPropSlots({
    pool: spec.propPool,
    scrollTop: 0,
    viewportHeight: 900,
    containerWidth: 480,
    containerHeight: 2200,
    viewportWidth: 1440,
  });
  for (const s of desktopSlots) {
    if (s.kind === 'mossPatch' || s.kind === 'lilyPad') {
      assert.equal(s.visible, false, `narrow desktop should hide ground decal ${s.kind}`);
    }
  }

  // 2) Мобильный 390px с переданными avoidRects широких табличек (296×141): ни один видимый проп не пересекает табличку
  const plaqueRects = [
    { left: 59, top: 240, right: 355, bottom: 381 },
    { left: 35, top: 410, right: 331, bottom: 551 },
    { left: 55, top: 580, right: 351, bottom: 721 },
  ];
  const mobileSlots = computeRecycledPropSlots({
    pool: spec.propPool,
    scrollTop: 220,
    viewportHeight: 844,
    containerWidth: 390,
    containerHeight: 2200,
    viewportWidth: 390,
    avoidRects: plaqueRects,
  });
  const visible = mobileSlots.filter((s) => s.visible);
  assert.ok(visible.length > 0);
  for (const s of visible) {
    for (const r of plaqueRects) {
      const overlapsCenter = s.x >= r.left && s.x <= r.right && s.y >= r.top && s.y <= r.bottom;
      assert.equal(overlapsCenter, false, `slot ${s.kind} should avoid plaque rect`);
    }
  }
});

test('jungle mobile corridor bands have seamless overlap (< overlapPx fade), crop sky on repeats, and corridorOpacity=1', () => {
  for (const variant of ['jungle-entry', 'jungle-deep', 'jungle-clearing'] as const) {
    assert.equal(BIOME_ZONE_PRESETS[variant].corridorOpacity, 1, `${variant} corridorOpacity avoids ground_tile ghosting`);
  }

  for (const blockHeight of [844, 1480, 2143]) {
    const bands = computeJungleCorridorBands(blockHeight);
    assert.ok(bands.length >= 2, `height=${blockHeight} produces seamless bands`);
    assert.equal(bands[0]!.top, 0);
    assert.equal(bands[0]!.cropTopSky, false);
    assert.equal(bands[0]!.fadeCompletePct, 0);

    for (let i = 1; i < bands.length; i++) {
      const prev = bands[i - 1]!;
      const cur = bands[i]!;
      const prevBottom = prev.top + prev.height;
      const overlap = prevBottom - cur.top;
      const fadeCompletePx = (cur.fadeCompletePct / 100) * cur.height;
      assert.equal(cur.cropTopSky, true, `repeat band ${i} crops top sky opening`);
      assert.ok(overlap > 0, `band ${i} overlaps previous band`);
      assert.ok(
        fadeCompletePx < overlap,
        `band ${i} reaches 100% opacity (${fadeCompletePx}px) before previous band ends (${overlap}px)`,
      );
    }

    const last = bands[bands.length - 1]!;
    assert.ok(last.top + last.height >= blockHeight, `bands cover full block height ${blockHeight}`);
  }
});

test('computeRiverGeometry locks creek and mask fade coordinates to real block height and mutes mobile jungle flank props', () => {
  for (const height of [844, 2143]) {
    const nonFinal = computeRiverGeometry({
      width: 390,
      height,
      viewportWidth: 390,
      isJungle: true,
      isFinalBlock: false,
    });
    assert.ok(nonFinal);
    assert.ok(nonFinal.fadeTopStartY >= 0 && nonFinal.fadeTopEndY > nonFinal.fadeTopStartY);
    assert.ok(nonFinal.fadeBottomStartY > nonFinal.fadeTopEndY);
    assert.ok(nonFinal.fadeBottomEndY <= height - 100, `non-final jungle river fades above bottom button (${nonFinal.fadeBottomEndY} <= ${height - 100})`);

    const finalBlock = computeRiverGeometry({
      width: 390,
      height,
      viewportWidth: 390,
      isJungle: true,
      isFinalBlock: true,
    });
    assert.ok(finalBlock);
    assert.ok(finalBlock.fadeBottomEndY <= height - 180, `final jungle river fades above end-of-course block`);
  }

  const eehv = makeEntry('veterinary', 'unit:veterinary/eehv-endotheliotropic-herpesvirus-protocols', {
    courseIndex: 1,
    unitIndex: 1,
    globalUnitIndex: 10,
    lessonCount: 10,
    withReview: true,
    biome: 'jungle',
  });
  const spec = buildBiomeBlockSpec(eehv, null);
  const mobileSlots = computeRecycledPropSlots({
    pool: spec.propPool,
    scrollTop: 0,
    viewportHeight: 844,
    containerWidth: 390,
    containerHeight: 2143,
    viewportWidth: 390,
  });
  for (const slot of mobileSlots) {
    if (slot.kind === 'vineBranch' || slot.kind === 'buttressRoot' || slot.kind === 'banyanCanopy') {
      assert.ok(slot.opacity <= 0.5, `mobile ${slot.kind} is muted (opacity=${slot.opacity})`);
    }
  }
});


