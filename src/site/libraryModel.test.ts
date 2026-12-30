import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterLibraryGroupsByQuery,
  groupLibraryArticles,
  type LibraryCourseGroup,
} from './libraryModel';
import { filterLibraryGroupsByRole, buildArticleCourseIndex } from './contentLinks';
import type { Manifest, SiteCourse } from '../content-model/siteData';

const SAMPLE_MANIFEST: Pick<Manifest, 'courses' | 'sources' | 'legacyBooks'> = {
  courses: [
    {
      id: 'crs:veterinary',
      slug: 'veterinary',
      title: 'Ветеринария и патологии',
      level: 'advanced',
      status: 'editorial',
      units: 1,
      lessons: 1,
      lesson_ids: ['lsn:vet-1'],
      exercises: { draft: 0, editorial: 1, expert: 0 },
      terms: { draft: 0, editorial: 0, expert: 0 },
      cards: 1,
      file: 'courses/veterinary.json',
      biome: 'jungle',
    },
  ],
  sources: [
    {
      id: 'src:1',
      title: 'Протоколы EEHV и герпесвирус слонов',
      library_book_id: 'veterinary/eehv',
      kind: 'article',
      rights: 'open',
      bibliography_status: 'verified',
      used_in: [],
    },
    {
      id: 'src:2',
      title: 'Строение хобота и черепа',
      library_book_id: 'anatomy/trunk',
      kind: 'article',
      rights: 'open',
      bibliography_status: 'verified',
      used_in: [],
    },
    {
      id: 'src:3',
      title: 'Миграции в саванне',
      library_book_id: 'ecology/migrations',
      kind: 'article',
      rights: 'open',
      bibliography_status: 'verified',
      used_in: [],
    },
  ],
  legacyBooks: {
    'veterinary/eehv': { course: 'veterinary', unit: 'unit:vet-1', n: 1, lessons: ['lsn:vet-1'] },
  },
};

const EN_TITLES: Record<string, string> = {
  'veterinary/eehv': 'EEHV Protocols and Elephant Herpesvirus',
  'anatomy/trunk': 'Trunk and Skull Anatomy',
  'ecology/migrations': 'Savanna Migrations',
};

const GROUP_LABELS: Record<string, readonly string[]> = {
  veterinary: ['Ветеринария и патологии', 'Veterinary Medicine and Pathology'],
  anatomy: ['Анатомия и физиология', 'Anatomy and Physiology'],
  ecology: ['Экология и среда обитания', 'Ecology and Habitat'],
};

test('filterLibraryGroupsByQuery matches RU and EN titles case-insensitively regardless of UI language', () => {
  const { groups } = groupLibraryArticles(SAMPLE_MANIFEST, {});

  // Поиск на русском по заголовку
  const byRu = filterLibraryGroupsByQuery(groups, '  ХОБОТА ', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(byRu.length, 1);
  assert.equal(byRu[0]!.slug, 'anatomy');
  assert.deepEqual(byRu[0]!.list.map((a) => a.id), ['anatomy/trunk']);

  // Поиск на английском при русском интерфейсе
  const byEn = filterLibraryGroupsByQuery(groups, 'herpesvirus', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(byEn.length, 1);
  assert.equal(byEn[0]!.slug, 'veterinary');
  assert.deepEqual(byEn[0]!.list.map((a) => a.id), ['veterinary/eehv']);

  // Поиск на русском при английском интерфейсе
  const enUiGroups = groupLibraryArticles(SAMPLE_MANIFEST, EN_TITLES).groups;
  const byRuInEnUi = filterLibraryGroupsByQuery(enUiGroups, 'миграции', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(byRuInEnUi.length, 1);
  assert.deepEqual(byRuInEnUi[0]!.list.map((a) => a.id), ['ecology/migrations']);
});

test('filterLibraryGroupsByQuery matches discipline name in RU or EN and keeps all articles in that discipline', () => {
  const { groups } = groupLibraryArticles(SAMPLE_MANIFEST, {});

  const byDiscRu = filterLibraryGroupsByQuery(groups, 'анатомия', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(byDiscRu.length, 1);
  assert.equal(byDiscRu[0]!.slug, 'anatomy');

  const byDiscEn = filterLibraryGroupsByQuery(groups, 'ecology', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(byDiscEn.length, 1);
  assert.equal(byDiscEn[0]!.slug, 'ecology');

  const empty = filterLibraryGroupsByQuery(groups, 'несуществующий запрос', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.deepEqual(empty, []);

  const untouched = filterLibraryGroupsByQuery(groups, '   ', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(untouched.length, groups.length);
});

test('filterLibraryGroupsByQuery composes cleanly with role filter', () => {
  const courses: SiteCourse[] = [
    {
      id: 'crs:veterinary',
      slug: 'veterinary',
      title: 'Ветеринария',
      level: 'advanced',
      status: 'editorial',
      review: { status: 'verified' },
      sources: [],
      units: [
        {
          id: 'unit:vet-1',
          title: 'EEHV',
          source_ids: ['src:1'],
          lessons: [
            {
              id: 'lsn:vet-1',
              title: 'EEHV Lesson',
              status: 'editorial',
              review: { status: 'verified' },
              cards: [],
              source_ids: ['src:1'],
              legacy_lesson_ids: [],
              exercises: [],
              terms: [],
            },
          ],
        },
      ],
    },
  ];
  const { groups } = groupLibraryArticles(SAMPLE_MANIFEST, {});
  const index = buildArticleCourseIndex(SAMPLE_MANIFEST.sources, courses);

  const onlyStandalone: LibraryCourseGroup[] = filterLibraryGroupsByRole(groups, index, 'standalone');
  const queryInCourseOnly = filterLibraryGroupsByQuery(onlyStandalone, 'eehv', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.deepEqual(queryInCourseOnly, []);

  const queryStandalone = filterLibraryGroupsByQuery(onlyStandalone, 'trunk', { enTitles: EN_TITLES, groupLabels: GROUP_LABELS });
  assert.equal(queryStandalone.length, 1);
  assert.deepEqual(queryStandalone[0]!.list.map((a) => a.id), ['anatomy/trunk']);
});
