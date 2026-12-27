import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBandBoundaries,
  buildBandChunks,
  buildUnitToChunkMap,
  computeBandChunkWindow,
  findChunkAtY,
  findChunkForUnit,
  measureBandChunks,
  resolveTrailChunkMeta,
} from './bandChunks';

const sampleEntries = [
  { course: { slug: 'slonovedenie' }, unit: { id: 'unit:slon-1' }, biome: 'savanna' as const, nodes: [1, 2, 3] },
  { course: { slug: 'slonovedenie' }, unit: { id: 'unit:slon-2' }, biome: 'savanna' as const, nodes: [4, 5] },
  { course: { slug: 'veterinary' }, unit: { id: 'unit:vet-1' }, biome: 'jungle' as const, nodes: [6, 7] },
  { course: { slug: 'veterinary' }, unit: { id: 'unit:vet-2' }, biome: 'jungle' as const, nodes: [8] },
  { course: { slug: 'field-vet' }, unit: { id: 'unit:fvet-1' }, biome: 'jungle' as const, nodes: [9, 10] },
];

test('buildBandChunks preserves course and biome seams inside merged bands', () => {
  const chunks = buildBandChunks(sampleEntries);
  assert.equal(chunks.length, 3);
  assert.deepEqual(
    chunks.map((c) => ({
      id: c.id,
      courseSlug: c.courseSlug,
      biome: c.biome,
      nextBiome: c.nextBiome,
      unitIds: c.unitIds,
      nodeCount: c.nodeCount,
      first: c.isFirstInBand,
      last: c.isLastInBand,
      startsNewCourse: c.startsNewCourse,
    })),
    [
      {
        id: 'chunk:savanna:slonovedenie:unit:slon-1',
        courseSlug: 'slonovedenie',
        biome: 'savanna',
        nextBiome: 'jungle',
        unitIds: ['unit:slon-1', 'unit:slon-2'],
        nodeCount: 5,
        first: true,
        last: false,
        startsNewCourse: false,
      },
      {
        id: 'chunk:jungle:veterinary:unit:vet-1',
        courseSlug: 'veterinary',
        biome: 'jungle',
        nextBiome: null,
        unitIds: ['unit:vet-1', 'unit:vet-2'],
        nodeCount: 3,
        first: false,
        last: false,
        startsNewCourse: true,
      },
      {
        id: 'chunk:jungle:field-vet:unit:fvet-1',
        courseSlug: 'field-vet',
        biome: 'jungle',
        nextBiome: null,
        unitIds: ['unit:fvet-1'],
        nodeCount: 2,
        first: false,
        last: true,
        startsNewCourse: true,
      },
    ],
  );
  assert.deepEqual(buildBandChunks([]), []);
});

test('buildBandBoundaries classifies biome, course, and biome+course transitions', () => {
  const chunks = buildBandChunks(sampleEntries);
  const boundaries = buildBandBoundaries(chunks);
  assert.deepEqual(
    boundaries.map((b) => ({
      kind: b.kind,
      fromCourse: b.fromCourseSlug,
      toCourse: b.toCourseSlug,
      fromBiome: b.fromBiome,
      toBiome: b.toBiome,
      anchorUnitId: b.anchorUnitId,
    })),
    [
      {
        kind: 'biome+course',
        fromCourse: 'slonovedenie',
        toCourse: 'veterinary',
        fromBiome: 'savanna',
        toBiome: 'jungle',
        anchorUnitId: 'unit:vet-1',
      },
      {
        kind: 'course',
        fromCourse: 'veterinary',
        toCourse: 'field-vet',
        fromBiome: 'jungle',
        toBiome: 'jungle',
        anchorUnitId: 'unit:fvet-1',
      },
    ],
  );

  // Biome-only transition within same course slug
  const sameCourse = buildBandChunks([
    { course: { slug: 'mixed' }, unit: { id: 'u1' }, biome: 'savanna', nodes: [1] },
    { course: { slug: 'mixed' }, unit: { id: 'u2' }, biome: 'jungle', nodes: [2] },
  ]);
  assert.equal(buildBandBoundaries(sameCourse)[0]?.kind, 'biome');
});

test('measureBandChunks, findChunkAtY, findChunkForUnit, and computeBandChunkWindow align cleanly', () => {
  const chunks = buildBandChunks(sampleEntries);
  const unitBands = [
    { id: 'unit:slon-1', yStart: 0, yEnd: 1000, color: '#84cc16' },
    { id: 'unit:slon-2', yStart: 1000, yEnd: 2400, color: '#eab308' },
    { id: 'unit:vet-1', yStart: 2450, yEnd: 3600, color: '#0ea5e9' },
    { id: 'unit:vet-2', yStart: 3600, yEnd: 4600, color: '#0284c7' },
    // unit:fvet-1 intentionally omitted to verify safe skipping of unmeasured units
  ];

  const measured = measureBandChunks(chunks, unitBands);
  assert.equal(measured.length, 2);
  assert.deepEqual(
    measured.map((c) => ({ id: c.id, yStart: c.yStart, yEnd: c.yEnd })),
    [
      { id: 'chunk:savanna:slonovedenie:unit:slon-1', yStart: 0, yEnd: 2400 },
      { id: 'chunk:jungle:veterinary:unit:vet-1', yStart: 2450, yEnd: 4600 },
    ],
  );

  assert.equal(findChunkAtY(measured, 500)?.courseSlug, 'slonovedenie');
  assert.equal(findChunkAtY(measured, 2410)?.courseSlug, 'slonovedenie');
  assert.equal(findChunkAtY(measured, 2440)?.courseSlug, 'veterinary');
  assert.equal(findChunkAtY(measured, 5000)?.courseSlug, 'veterinary');
  assert.equal(findChunkAtY([], 100), null);

  assert.equal(findChunkForUnit(measured, 'unit:vet-2')?.courseSlug, 'veterinary');
  assert.equal(findChunkForUnit(measured, 'unit:unknown'), null);

  assert.deepEqual(
    computeBandChunkWindow(measured, 100, 900, 0).map((c) => c.courseSlug),
    ['slonovedenie'],
  );
  assert.deepEqual(
    computeBandChunkWindow(measured, 1800, 2500, 0).map((c) => c.courseSlug),
    ['slonovedenie', 'veterinary'],
  );
  assert.deepEqual(
    computeBandChunkWindow(measured, 100, 900, 1600).map((c) => c.courseSlug),
    ['slonovedenie', 'veterinary'],
  );

  // Non-finite / unmeasured coordinates are skipped cleanly
  const withNaN = [
    ...unitBands,
    { id: 'unit:fvet-1', yStart: Number.NaN, yEnd: 5200, color: '#6366f1' },
  ];
  assert.equal(measureBandChunks(chunks, withNaN).length, 2);
  assert.deepEqual(computeBandChunkWindow(measured, Number.NaN, 900, 0), []);
  assert.deepEqual(
    computeBandChunkWindow(
      [...measured, { ...measured[0]!, yStart: Number.NaN, yEnd: Number.POSITIVE_INFINITY }],
      100,
      900,
      Number.NaN,
    ).map((c) => c.courseSlug),
    ['slonovedenie'],
  );
  assert.equal(
    findChunkAtY(
      [{ ...measured[0]!, yStart: Number.NaN, yEnd: 100 }, measured[1]!],
      50,
    )?.courseSlug,
    'veterinary',
  );
});

test('buildUnitToChunkMap and resolveTrailChunkMeta tag intra-chunk and boundary-crossing trail segments', () => {
  const chunks = buildBandChunks(sampleEntries);
  const map = buildUnitToChunkMap(chunks);
  assert.equal(map.get('unit:slon-2'), 'chunk:savanna:slonovedenie:unit:slon-1');
  assert.equal(map.get('unit:vet-1'), 'chunk:jungle:veterinary:unit:vet-1');

  assert.deepEqual(
    resolveTrailChunkMeta(map.get('unit:slon-1'), map.get('unit:slon-2'), false),
    { chunkId: 'chunk:savanna:slonovedenie:unit:slon-1', crossesBoundary: false },
  );
  assert.deepEqual(
    resolveTrailChunkMeta(map.get('unit:slon-2'), map.get('unit:vet-1'), false),
    { chunkId: 'chunk:savanna:slonovedenie:unit:slon-1', crossesBoundary: true },
  );
  assert.deepEqual(
    resolveTrailChunkMeta(null, map.get('unit:slon-1'), true),
    { chunkId: 'chunk:savanna:slonovedenie:unit:slon-1', crossesBoundary: true },
  );
});
