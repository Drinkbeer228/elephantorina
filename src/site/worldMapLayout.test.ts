import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Manifest, SiteCourse } from '../content-model/siteData';
import type { Progress } from './store';
import { buildUnifiedPath } from './unifiedPath';
import { buildWorldMapLayout } from './worldMapLayout';
import { centerCameraOnPoint, clampCamera, fitWorldScale, zoomCameraAroundPoint } from './useWorldCamera';

const EMPTY_PROGRESS: Progress = { v: 1, lessons: {}, ex: {}, migrated: true, trainersMigrated: true };

function makeCourse(slug: string, unitSpecs: Array<{ id: string; title: string; lessons: number; exPerLesson?: number }>, biome?: 'savanna' | 'jungle'): SiteCourse {
  return {
    id: `crs:${slug}`,
    slug,
    title: `Course ${slug}`,
    subtitle: '',
    level: 'beginner',
    sources: [],
    review: { status: 'verified', level: 'editorial' },
    status: 'editorial',
    ...(biome ? { biome } : {}),
    units: unitSpecs.map((u) => ({
      id: u.id,
      title: u.title,
      source_ids: [],
      lessons: Array.from({ length: u.lessons }, (_, i) => ({
        id: `lsn:${u.id}-${i + 1}`,
        title: `Lesson ${i + 1}`,
        status: 'editorial' as const,
        review: { status: 'verified' as const, level: 'editorial' as const },
        cards: [{ heading: 'H', body: 'B' }],
        source_ids: [],
        legacy_lesson_ids: [],
        terms: [],
        exercises: Array.from({ length: u.exPerLesson ?? 4 }, (_, ei) => ({
          id: `ex:${u.id}-${i + 1}-${ei + 1}`,
          legacy_ids: [],
          type: 'single_choice' as const,
          prompt: 'Q',
          options: ['A', 'B'],
          correct_index: 0,
          explanation: 'E',
          source_refs: [],
          review: { status: 'draft' as const },
          origin: { kind: 'topic-file' as const, ref: '' },
        })),
      })),
    })),
  };
}

function loadPublishedCourses(): SiteCourse[] {
  const pub = join(process.cwd(), 'public');
  const man = JSON.parse(readFileSync(join(pub, 'content/manifest.json'), 'utf8')) as Manifest;
  return man.courses.map((c) => JSON.parse(readFileSync(join(pub, c.file), 'utf8')) as SiteCourse);
}

test('world map builds one branch per real published SiteUnit and includes every node with exact IDs', () => {
  const courses = loadPublishedCourses();
  const model = buildUnifiedPath(courses, EMPTY_PROGRESS);
  const layout = buildWorldMapLayout(model);

  assert.equal(layout.branches.length, model.entries.length);
  assert.ok(layout.branches.length > 5, 'must not be a fixed 5-branch demo');
  assert.equal(layout.nodes.length, model.nodes.length);
  assert.equal(layout.regions.length, courses.length);

  assert.deepEqual(
    layout.nodes.map((n) => n.info.id),
    model.nodes.map((n) => n.id),
  );
  assert.deepEqual(
    layout.branches.map((b) => b.id),
    model.entries.map((e) => e.unit.id),
  );

  // Every node has finite coordinates inside world bounds.
  for (const nd of layout.nodes) {
    assert.ok(Number.isFinite(nd.x) && Number.isFinite(nd.y));
    assert.ok(nd.x > 160 && nd.x < layout.width - 40, `node x out of bounds: ${nd.info.id} -> ${nd.x}`);
    assert.ok(nd.y > 40 && nd.y < layout.height - 40, `node y out of bounds: ${nd.info.id} -> ${nd.y}`);
  }
});

test('world map guarantees readable non-overlapping spacing between all real nodes', () => {
  const courses = loadPublishedCourses();
  const model = buildUnifiedPath(courses, EMPTY_PROGRESS);
  const layout = buildWorldMapLayout(model);

  let minDist = Infinity;
  let pair = '';
  for (let i = 0; i < layout.nodes.length; i++) {
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const a = layout.nodes[i]!;
      const b = layout.nodes[j]!;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < minDist) {
        minDist = d;
        pair = `${a.info.id} <-> ${b.info.id}`;
      }
    }
  }
  assert.ok(minDist >= 82, `nodes too close (${minDist.toFixed(1)}px): ${pair}`);
});

test('world map uses diverse branch styles rather than only water canals', () => {
  const courses = loadPublishedCourses();
  const model = buildUnifiedPath(courses, EMPTY_PROGRESS);
  const layout = buildWorldMapLayout(model);

  const styles = new Set(layout.branches.map((b) => b.style));
  assert.ok(styles.size >= 4, `expected diverse branch styles, got: ${[...styles].join(', ')}`);
});

test('adding a new published course, unit, and lesson automatically creates new branches and nodes', () => {
  const base = makeCourse('base', [{ id: 'u1', title: 'Intro', lessons: 3 }], 'savanna');
  const added = makeCourse('extra', [{ id: 'x1', title: 'New Ecology', lessons: 2 }, { id: 'x2', title: 'New Culture', lessons: 1 }], 'jungle');

  const l1 = buildWorldMapLayout(buildUnifiedPath([base], EMPTY_PROGRESS));
  const l2 = buildWorldMapLayout(buildUnifiedPath([base, added], EMPTY_PROGRESS));

  assert.equal(l2.regions.length, l1.regions.length + 1);
  assert.equal(l2.branches.length, l1.branches.length + 2);
  assert.ok(l2.branches.some((b) => b.id === 'x1'));
  assert.ok(l2.branches.some((b) => b.id === 'x2'));
  assert.ok(l2.nodes.some((n) => n.info.id === 'lsn:x1-1'));
  assert.ok(l2.nodes.some((n) => n.info.id === 'lsn:x2-1'));
});

test('world map progress and oasis vitality update directly from shared Progress without mutating it', () => {
  const course = makeCourse('test', [{ id: 'u1', title: 'Intro', lessons: 2 }], 'savanna');
  const before = buildWorldMapLayout(buildUnifiedPath([course], EMPTY_PROGRESS));
  const withDone: Progress = {
    ...EMPTY_PROGRESS,
    lessons: {
      'lsn:u1-1': { done: true, best: 100, n: 1, at: '2026-12-24T10:00:00Z' },
    },
  };
  const after = buildWorldMapLayout(buildUnifiedPath([course], withDone));

  assert.equal(before.completedCount, 0);
  assert.equal(after.completedCount, 1);
  assert.ok(after.oasisVitality > before.oasisVitality);
  assert.ok(after.branches[0]!.progress > before.branches[0]!.progress);
  assert.equal(after.nodes.find((n) => n.info.id === 'lsn:u1-1')?.info.done, true);
  assert.equal(Object.keys(withDone.lessons).length, 1);
});

test('world camera helpers clamp, fit, center, and anchor zoom predictably', () => {
  const fit = fitWorldScale(1440, 900, 2600, 3200, 20);
  assert.ok(fit >= 0.16 && fit <= 1.0);

  const centered = centerCameraOnPoint(1300, 1600, 0.8, 1440, 900, 2600, 3200);
  assert.ok(Number.isFinite(centered.x) && Number.isFinite(centered.y));

  const zoomed = zoomCameraAroundPoint(centered, 1.25, 720, 450, 1440, 900, 2600, 3200);
  assert.ok(zoomed.scale > centered.scale);

  const clamped = clampCamera({ x: 99999, y: -99999, scale: 99 }, 390, 844, 2600, 3200);
  assert.ok(clamped.scale <= 2.05);
  assert.ok(clamped.x < 99999 && clamped.y > -99999);
});
