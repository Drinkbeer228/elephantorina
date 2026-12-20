import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCourse } from '../content-model/siteData';
import type { Progress } from './store';
import { buildUnifiedPath, mergeAdjacentBiomeBands, resolveSectionBiome, resolveThemeImageUrl } from './unifiedPath';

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
    sources: [],
    ...(opts.biome ? { biome: opts.biome } : {}),
    ...(opts.theme ? { theme: opts.theme } : {}),
    units: unitIds.map((id) => ({
      id,
      title: id,
      lessons: [
        {
          id: `lsn:${id}-1`,
          title: `${id}-1`,
          status: 'draft',
          cards: [],
          terms: [],
          exercises: [],
          interleave: false,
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
});

test('adding a theme later changes only visual band grouping without changing node IDs or order', () => {
  const before = buildUnifiedPath(
    [makeCourse('trunks', ['t1', 't2'])],
    { ...EMPTY_PROGRESS, lessons: { 'lsn:t1-1': { done: true, best: 100, attempts: 1, last: 1 } } },
  );
  const after = buildUnifiedPath(
    [makeCourse('trunks', ['t1', 't2'], { theme: { biome: 'savanna', accent: '#d97706' } })],
    { ...EMPTY_PROGRESS, lessons: { 'lsn:t1-1': { done: true, best: 100, attempts: 1, last: 1 } } },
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
