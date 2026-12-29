import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Manifest, SiteCourse, SiteLesson, SiteSource } from '../content-model/siteData';
import {
  buildArticleCourseIndex,
  countLibraryArticleRoles,
  filterLibraryGroupsByRole,
  pickSecondaryLessonChips,
  resolveArticleCourseLinks,
  resolveArticleRole,
  resolveUnitContentLinks,
  sourceOptionalSummary,
} from './contentLinks';
import { groupLibraryArticles } from './libraryModel';

function mkSource(overrides: Partial<SiteSource> & Pick<SiteSource, 'id' | 'title'>): SiteSource {
  return {
    kind: 'article',
    rights: 'open',
    bibliography_status: 'verified',
    used_in: [],
    ...overrides,
  };
}

function mkLesson(overrides: Partial<SiteLesson> & Pick<SiteLesson, 'id' | 'title'>): SiteLesson {
  return {
    status: 'editorial',
    review: { status: 'verified', level: 'editorial' },
    cards: [],
    source_ids: [],
    legacy_lesson_ids: [],
    exercises: [],
    terms: [],
    ...overrides,
  };
}

function mkCourse(overrides: Partial<SiteCourse> & Pick<SiteCourse, 'id' | 'slug' | 'title' | 'units'>): SiteCourse {
  return {
    level: 'beginner',
    status: 'editorial',
    review: { status: 'verified', level: 'editorial' },
    sources: [],
    ...overrides,
  };
}

test('resolveUnitContentLinks separates library articles and plain sources without duplicates', () => {
  const sources: SiteSource[] = [
    mkSource({ id: 'src:art-1', title: 'Article One', library_book_id: 'anatomy/trunk' }),
    mkSource({ id: 'src:art-1-dup', title: 'Article One Duplicate', library_book_id: 'anatomy/trunk' }),
    mkSource({ id: 'src:art-2', title: 'Article Two', library_book_id: 'ecology/water' }),
    mkSource({ id: 'src:plain-1', title: 'Plain Paper', kind: 'paper', citation: 'Author 2020' }),
    mkSource({ id: 'src:plain-2', title: 'Lesson Paper', kind: 'paper' }),
    mkSource({ id: 'src:draft-art', title: 'Draft Only Article', library_book_id: 'culture/draft-only' }),
  ];

  const unit = {
    library_book_id: 'anatomy/trunk',
    source_ids: ['src:art-1', 'src:art-1-dup', 'src:plain-1', 'src:plain-1'],
    lessons: [
      mkLesson({
        id: 'lsn:1',
        title: 'Published lesson',
        source_ids: ['src:art-2', 'src:plain-2', 'src:plain-1'],
      }),
      mkLesson({
        id: 'lsn:draft',
        title: 'Draft lesson',
        review: { status: 'draft' },
        source_ids: ['src:draft-art'],
      }),
    ],
  };

  const res = resolveUnitContentLinks(unit, sources);
  assert.deepEqual(res.articles.map((s) => s.library_book_id), ['anatomy/trunk', 'ecology/water']);
  assert.deepEqual(res.plainSources.map((s) => s.id), ['src:plain-1', 'src:plain-2']);
});

test('buildArticleCourseIndex maps articles across units/courses, excludes draft lessons, and separates standalone', () => {
  const sources: SiteSource[] = [
    mkSource({ id: 'src:a1', title: 'Trunk Anatomy', library_book_id: 'anatomy/trunk' }),
    mkSource({ id: 'src:a2', title: 'Vet Protocol', library_book_id: 'veterinary/eehv' }),
    mkSource({ id: 'src:a3', title: 'Standalone Epigenetics', library_book_id: 'genomics/epigenetics' }),
    mkSource({ id: 'src:a4', title: 'Draft Lesson Only', library_book_id: 'culture/draft' }),
  ];

  const courses: SiteCourse[] = [
    mkCourse({
      id: 'crs:slonovedenie',
      slug: 'slonovedenie',
      title: 'Слоноведение',
      units: [
        {
          id: 'unit:slon-1',
          title: 'Этап 1. Анатомия',
          source_ids: ['src:a1'],
          lessons: [
            mkLesson({ id: 'lsn:1', title: 'Хобот', source_ids: ['src:a1'] }),
            mkLesson({ id: 'lsn:2', title: 'Уши', source_ids: [] }),
            mkLesson({ id: 'lsn:3', title: 'Черновик', review: { status: 'draft' }, source_ids: ['src:a4'] }),
          ],
        },
        {
          id: 'unit:slon-2',
          title: 'Этап 2. Повторение',
          source_ids: [],
          lessons: [
            mkLesson({
              id: 'lsn:4',
              title: 'Биомеханика хобота',
              exercises: [
                {
                  id: 'ex:1',
                  type: 'single_choice',
                  prompt: 'Q',
                  options: ['A', 'B'],
                  correct_index: 0,
                  explanation: 'E',
                  legacy_ids: [],
                  source_refs: [{ source_id: 'src:a1', verified: true }],
                  review: { status: 'verified', level: 'editorial' },
                  origin: { kind: 'topic-file', ref: 'x' },
                },
              ],
            }),
          ],
        },
      ],
    }),
    mkCourse({
      id: 'crs:veterinary',
      slug: 'veterinary',
      title: 'Ветеринария',
      units: [
        {
          id: 'unit:vet-1',
          title: 'EEHV',
          library_book_id: 'veterinary/eehv',
          source_ids: ['src:a2'],
          lessons: [
            mkLesson({ id: 'lsn:v1', title: 'Протокол 1' }),
            mkLesson({ id: 'lsn:v2', title: 'Протокол 2' }),
          ],
        },
      ],
    }),
  ];

  const index = buildArticleCourseIndex(sources, courses);

  const trunkLinks = resolveArticleCourseLinks('anatomy/trunk', index);
  assert.equal(trunkLinks.length, 2);
  assert.equal(trunkLinks[0]!.unitId, 'unit:slon-1');
  assert.deepEqual(trunkLinks[0]!.lessons.map((l) => l.id), ['lsn:1']);
  assert.equal(trunkLinks[1]!.unitId, 'unit:slon-2');
  assert.deepEqual(trunkLinks[1]!.lessons.map((l) => l.id), ['lsn:4']);

  const vetLinks = resolveArticleCourseLinks('veterinary/eehv', index);
  assert.equal(vetLinks.length, 1);
  assert.equal(vetLinks[0]!.courseSlug, 'veterinary');
  assert.equal(vetLinks[0]!.lessons.length, 0);

  assert.equal(resolveArticleRole('anatomy/trunk', index), 'course');
  assert.equal(resolveArticleRole('veterinary/eehv', index), 'course');
  assert.equal(resolveArticleRole('genomics/epigenetics', index), 'standalone');
  assert.equal(resolveArticleRole('culture/draft', index), 'standalone');
});

test('pickSecondaryLessonChips returns chips only for 1-2 lessons and omits 0 or >2', () => {
  assert.deepEqual(pickSecondaryLessonChips([]), []);
  assert.equal(pickSecondaryLessonChips([{ id: 'l1', title: 'L1', indexInUnit: 0 }]).length, 1);
  assert.equal(
    pickSecondaryLessonChips([
      { id: 'l1', title: 'L1', indexInUnit: 0 },
      { id: 'l2', title: 'L2', indexInUnit: 1 },
    ]).length,
    2,
  );
  assert.deepEqual(
    pickSecondaryLessonChips([
      { id: 'l1', title: 'L1', indexInUnit: 0 },
      { id: 'l2', title: 'L2', indexInUnit: 1 },
      { id: 'l3', title: 'L3', indexInUnit: 2 },
    ]),
    [],
  );
});

test('sourceOptionalSummary returns citation only when present and distinct from title', () => {
  assert.equal(sourceOptionalSummary({ title: 'Title', citation: undefined }), undefined);
  assert.equal(sourceOptionalSummary({ title: 'Title', citation: '  Title  ' }), undefined);
  assert.equal(sourceOptionalSummary({ title: 'Title', citation: 'Author (2024). Journal.' }), 'Author (2024). Journal.');
});

test('filterLibraryGroupsByRole preserves group order and counts course vs standalone accurately', () => {
  const manifest: Pick<Manifest, 'courses' | 'sources' | 'legacyBooks'> = {
    courses: [
      {
        id: 'crs:veterinary',
        slug: 'veterinary',
        title: 'Ветеринария',
        level: 'clinical',
        status: 'editorial',
        units: 1,
        lessons: 1,
        lesson_ids: ['lsn:v1'],
        exercises: { draft: 0, editorial: 1, expert: 0 },
        terms: { draft: 0, editorial: 0, expert: 0 },
        cards: 1,
        file: 'courses/veterinary.json',
      },
    ],
    sources: [
      mkSource({ id: 's1', title: 'Vet Book', library_book_id: 'veterinary/a' }),
      mkSource({ id: 's2', title: 'Eco Linked', library_book_id: 'ecology/b' }),
      mkSource({ id: 's3', title: 'Eco Standalone', library_book_id: 'ecology/c' }),
      mkSource({ id: 's4', title: 'Gen Standalone', library_book_id: 'genomics/d' }),
    ],
    legacyBooks: {},
  };

  const courses: SiteCourse[] = [
    mkCourse({
      id: 'crs:veterinary',
      slug: 'veterinary',
      title: 'Ветеринария',
      units: [
        {
          id: 'u1',
          title: 'Unit 1',
          source_ids: ['s1', 's2'],
          lessons: [mkLesson({ id: 'lsn:v1', title: 'L1' })],
        },
      ],
    }),
  ];

  const { all, groups } = groupLibraryArticles(manifest);
  const index = buildArticleCourseIndex(manifest.sources, courses);

  assert.deepEqual(countLibraryArticleRoles(all, index), { all: 4, course: 2, standalone: 2 });
  assert.deepEqual(
    filterLibraryGroupsByRole(groups, index, 'course').map((g) => [g.slug, g.list.map((a) => a.id)]),
    [
      ['veterinary', ['veterinary/a']],
      ['ecology', ['ecology/b']],
    ],
  );
  assert.deepEqual(
    filterLibraryGroupsByRole(groups, index, 'standalone').map((g) => [g.slug, g.list.map((a) => a.id)]),
    [
      ['ecology', ['ecology/c']],
      ['genomics', ['genomics/d']],
    ],
  );
});

test('published public/content manifest and courses have coherent bidirectional links', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/content/manifest.json');
  if (!fs.existsSync(manifestPath)) return;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Manifest;
  const courses = manifest.courses.map((mc) =>
    JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public', mc.file), 'utf8')) as SiteCourse,
  );
  const { all } = groupLibraryArticles(manifest);
  const index = buildArticleCourseIndex(manifest.sources, courses);
  const counts = countLibraryArticleRoles(all, index);

  assert.equal(counts.all, all.length);
  assert.equal(counts.course + counts.standalone, counts.all);
  assert.ok(counts.course > 0, 'expected course-linked articles in published content');

  // Every unit->article link in resolveUnitContentLinks must appear in the reverse index
  for (const c of courses) {
    for (const u of c.units) {
      const { articles } = resolveUnitContentLinks(u, manifest.sources);
      for (const art of articles) {
        const bookId = art.library_book_id!;
        const backLinks = resolveArticleCourseLinks(bookId, index);
        assert.ok(
          backLinks.some((b) => b.courseSlug === c.slug && b.unitId === u.id),
          `Expected reverse link for ${bookId} -> ${c.slug}/${u.id}`,
        );
      }
    }
  }
});
