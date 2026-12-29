import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCourse } from '../content-model/siteData';
import type { Progress } from './store';
import {
  applyFirstSectionVisualPreview,
  buildUnifiedPath,
  computeFirstSectionSeason,
  isFirstSectionPreviewEnabled,
  mergeAdjacentBiomeBands,
  parseSeasonPreviewParam,
  PREVIEW_FIRST_SECTION_COMPLETE,
  resolveSectionBiome,
  resolveThemeImageUrl,
} from './unifiedPath';

const EMPTY_PROGRESS: Progress = { v: 1, lessons: {}, ex: {}, migrated: true, trainersMigrated: true };

function makeCourse(
  slug: string,
  unitIds: string[],
  opts: { biome?: 'savanna' | 'jungle'; theme?: SiteCourse['theme'] } = {},
): SiteCourse {
  return {
    id: `crs:${slug}`,
    slug,
    title: slug,
    subtitle: '',
    level: 'beginner',
    status: 'draft',
    review: { status: 'draft' },
    sources: [],
    ...(opts.biome ? { biome: opts.biome } : {}),
    ...(opts.theme ? { theme: opts.theme } : {}),
    units: unitIds.map((id) => ({
      id,
      title: id,
      source_ids: [],
      lessons: [
        {
          id: `lsn:${id}-1`,
          title: `${id}-1`,
          status: 'draft',
          review: { status: 'draft' },
          cards: [],
          source_ids: [],
          legacy_lesson_ids: [],
          terms: [],
          exercises: [],
        },
      ],
    })),
  };
}

test('resolveSectionBiome: unthemed and neutral sections return undefined (standard background)', () => {
  assert.equal(resolveSectionBiome({}), undefined);
  assert.equal(resolveSectionBiome({ theme: { biome: 'neutral' } }), undefined);
  assert.equal(resolveSectionBiome({ biome: 'savanna', theme: { biome: 'neutral' } }), undefined);
  assert.equal(resolveSectionBiome({ theme: { backgroundImage: 'img/trunks.jpg', accent: '#c27a3d' } }), undefined);
  assert.equal(resolveSectionBiome({ biome: 'savanna' }), 'savanna');
  assert.equal(resolveSectionBiome({ theme: { biome: 'jungle' } }), 'jungle');
});

test('buildUnifiedPath merges savanna->jungle with transition and keeps unthemed sections isolated', () => {
  const courses = [
    makeCourse('slonovedenie', ['u1', 'u2'], { biome: 'savanna', theme: { biome: 'savanna' } }),
    makeCourse('veterinary', ['v1', 'v2'], { biome: 'jungle', theme: { biome: 'jungle' } }),
    makeCourse('trunks', ['t1']), // unthemed new section
    makeCourse('butts', ['b1'], { theme: { backgroundColor: '#f5efe6', accent: '#8b5e3c' } }), // custom neutral section
  ];

  const model = buildUnifiedPath(courses, EMPTY_PROGRESS);

  assert.equal(model.entries.length, 6);
  assert.equal(model.nodes.length, 6);
  assert.deepEqual(
    model.bands.map((b) => ({ kind: b.kind, biome: b.biome, nextBiome: b.nextBiome, slug: b.courseSlug, count: b.entries.length })),
    [
      { kind: 'biome', biome: 'savanna', nextBiome: 'jungle', slug: undefined, count: 2 },
      { kind: 'biome', biome: 'jungle', nextBiome: null, slug: undefined, count: 2 },
      { kind: 'neutral', biome: undefined, nextBiome: undefined, slug: 'trunks', count: 1 },
      { kind: 'neutral', biome: undefined, nextBiome: undefined, slug: 'butts', count: 1 },
    ],
  );
  assert.equal(model.bands[2]?.theme, undefined);
  assert.equal(model.bands[3]?.theme?.accent, '#8b5e3c');

  const unified = mergeAdjacentBiomeBands(model.bands);
  assert.deepEqual(
    unified.map((b) => ({ kind: b.kind, biome: b.biome, count: b.entries.length })),
    [
      { kind: 'biome', biome: 'savanna', count: 4 },
      { kind: 'neutral', biome: undefined, count: 1 },
      { kind: 'neutral', biome: undefined, count: 1 },
    ],
  );
  assert.equal(unified[0]?.key, 'biome:savanna:u1');
  assert.deepEqual(
    unified[0]?.chunks?.map((c) => ({ courseSlug: c.courseSlug, biome: c.biome, units: c.unitIds })),
    [
      { courseSlug: 'slonovedenie', biome: 'savanna', units: ['u1', 'u2'] },
      { courseSlug: 'veterinary', biome: 'jungle', units: ['v1', 'v2'] },
    ],
  );
  assert.deepEqual(
    unified[0]?.boundaries?.map((br) => ({ kind: br.kind, anchorUnitId: br.anchorUnitId })),
    [{ kind: 'biome+course', anchorUnitId: 'v1' }],
  );
  assert.equal(unified[1]?.chunks?.length, 1);
  assert.equal(unified[1]?.boundaries?.length, 0);
});

test('adding a theme later changes only visual band grouping without changing node IDs or order', () => {
  const before = buildUnifiedPath(
    [makeCourse('trunks', ['t1', 't2'])],
    { ...EMPTY_PROGRESS, lessons: { 'lsn:t1-1': { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00.000Z' } } },
  );
  const after = buildUnifiedPath(
    [makeCourse('trunks', ['t1', 't2'], { theme: { biome: 'savanna', accent: '#d97706' } })],
    { ...EMPTY_PROGRESS, lessons: { 'lsn:t1-1': { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00.000Z' } } },
  );

  assert.equal(before.bands[0]?.kind, 'neutral');
  assert.equal(after.bands[0]?.kind, 'biome');
  assert.deepEqual(
    before.nodes.map((n) => ({ id: n.id, done: n.done })),
    after.nodes.map((n) => ({ id: n.id, done: n.done })),
  );
});

test('resolveThemeImageUrl builds safe URLs with base path', () => {
  assert.equal(resolveThemeImageUrl(undefined), undefined);
  assert.equal(resolveThemeImageUrl('img/sections/trunks.jpg', '/'), '/img/sections/trunks.jpg');
  assert.equal(resolveThemeImageUrl('./img/trunks.jpg', '/app/'), '/app/img/trunks.jpg');
  assert.equal(resolveThemeImageUrl('https://example.com/bg.jpg', '/'), 'https://example.com/bg.jpg');
});

test('isFirstSectionPreviewEnabled respects default and ?preview=0|1 query in search or hash', () => {
  assert.equal(PREVIEW_FIRST_SECTION_COMPLETE, true);
  assert.equal(isFirstSectionPreviewEnabled('#/'), true);
  assert.equal(isFirstSectionPreviewEnabled('#/', false), false);
  assert.equal(isFirstSectionPreviewEnabled('?preview=0#/'), false);
  assert.equal(isFirstSectionPreviewEnabled('#/?preview=0'), false);
  assert.equal(isFirstSectionPreviewEnabled('?lang=ru&preview=0#/course/slonovedenie'), false);
  assert.equal(isFirstSectionPreviewEnabled('?preview=1#/', false), true);
  assert.equal(isFirstSectionPreviewEnabled('#/?preview=1', false), true);
  assert.equal(isFirstSectionPreviewEnabled('?preview=10#/', false), false);
});

test('applyFirstSectionVisualPreview marks only globalUnitIndex 0 done without mutating input model', () => {
  const courses = [
    makeCourse('slonovedenie', ['u1', 'u2'], { biome: 'savanna' }),
    makeCourse('veterinary', ['v1'], { biome: 'jungle' }),
  ];
  const progress: Progress = {
    ...EMPTY_PROGRESS,
    lessons: { 'lsn:v1-1': { done: true, best: 100, n: 1, at: '2026-12-22T00:00:00Z' } },
  };
  const real = buildUnifiedPath(courses, progress);
  const preview = applyFirstSectionVisualPreview(real, true);
  const disabled = applyFirstSectionVisualPreview(real, false);

  assert.equal(disabled, real);
  // Real model stays completely untouched
  assert.equal(real.entries[0]?.nodes.every((n) => !n.done), true);
  assert.equal(real.entries[1]?.nodes.every((n) => !n.done), true);
  assert.equal(real.entries[2]?.nodes.every((n) => n.done), true);

  // Preview marks only Section 1 (globalUnitIndex === 0) done; other sections keep real state
  assert.equal(preview.entries[0]?.nodes.every((n) => n.done), true);
  assert.equal(preview.entries[1]?.nodes.every((n) => !n.done), true);
  assert.equal(preview.entries[2]?.nodes.every((n) => n.done), true);
  assert.equal(preview.bands[0]?.entries[0]?.nodes.every((n) => n.done), true);
  assert.equal(preview.bands[0]?.entries[1]?.nodes.every((n) => !n.done), true);
  assert.equal(preview.nodes.filter((n) => n.globalUnitIndex === 0).every((n) => n.done), true);
  assert.equal(preview.nodes.filter((n) => n.globalUnitIndex === 1).every((n) => !n.done), true);
});

test('parseSeasonPreviewParam and computeFirstSectionSeason use real progress and isolate PREVIEW_FIRST_SECTION_COMPLETE', () => {
  assert.equal(parseSeasonPreviewParam('#/'), undefined);
  assert.equal(parseSeasonPreviewParam('?season=0#/'), 0);
  assert.equal(parseSeasonPreviewParam('?season=0.25#/'), 0.25);
  assert.equal(parseSeasonPreviewParam('#/?season=0.5'), 0.5);
  assert.equal(parseSeasonPreviewParam('?preview=0&season=0.75#/'), 0.75);
  assert.equal(parseSeasonPreviewParam('?season=1.4#/'), 1);
  assert.equal(parseSeasonPreviewParam('?season=-0.2#/'), 0);

  const courses = [
    makeCourse('slonovedenie', ['u1', 'u2'], { biome: 'savanna' }),
  ];
  // Give u1 2 lessons + 1 unit? makeCourse creates 1 lesson per unit -> total 1 node in u1
  const emptyReal = buildUnifiedPath(courses, EMPTY_PROGRESS);
  const partialReal = buildUnifiedPath(courses, {
    ...EMPTY_PROGRESS,
    lessons: { 'lsn:u1-1': { done: true, best: 100, n: 1, at: '2026-12-22T00:00:00Z' } },
  });

  // Even when visual preview marks all nodes done, computeFirstSectionSeason(emptyReal) stays 0!
  const previewOfEmpty = applyFirstSectionVisualPreview(emptyReal, true);
  assert.equal(previewOfEmpty.entries[0]?.nodes.every((n) => n.done), true);
  assert.equal(computeFirstSectionSeason(emptyReal, ''), 0);
  assert.equal(computeFirstSectionSeason(partialReal, ''), 1);
  assert.equal(computeFirstSectionSeason(emptyReal, '?season=0.5#/'), 0.5);
  assert.equal(computeFirstSectionSeason(partialReal, '#/?season=0.25'), 0.25);
});

