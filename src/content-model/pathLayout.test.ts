import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleDiscoveredPath,
  compareOrdered,
  effectiveBiome,
  normalizeSectionTheme,
  parseOrderedName,
} from './pathLayout';
import { buildSiteData } from './siteData';
import type { ContentSet } from './types';

test('parseOrderedName and compareOrdered sort by explicit order, numeric prefix, then name', () => {
  assert.deepEqual(parseOrderedName('03-trunks.json'), { order: 3, slug: 'trunks' });
  assert.deepEqual(parseOrderedName('basics.json'), { order: undefined, slug: 'basics' });

  const sorted = [
    { name: 'zebra.json' },
    { name: '02-second.json' },
    { explicitOrder: 1, name: 'late-name.json' },
    { name: '10-tenth.json' },
    { name: 'alpha.json' },
  ].sort(compareOrdered);
  assert.deepEqual(
    sorted.map((x) => x.name),
    ['late-name.json', '02-second.json', '10-tenth.json', 'alpha.json', 'zebra.json'],
  );
});

test('normalizeSectionTheme handles missing, empty, neutral, and themed configs', () => {
  assert.equal(normalizeSectionTheme(undefined), undefined);
  assert.equal(normalizeSectionTheme({}), undefined);
  assert.equal(normalizeSectionTheme({ biome: 'unknown', accent: '   ' }), undefined);
  assert.equal(effectiveBiome(undefined), undefined);
  assert.equal(effectiveBiome({ biome: 'neutral' }), undefined);
  assert.equal(effectiveBiome({ biome: 'savanna' }), 'savanna');
  assert.equal(effectiveBiome({ biome: 'jungle' }), 'jungle');

  const full = normalizeSectionTheme({
    biome: 'neutral',
    accent: '#cc5500',
    backgroundColor: '#f5efe6',
    backgroundImage: 'img/sections/trunks.jpg',
    backgroundPosition: 'center top',
  });
  assert.deepEqual(full, {
    biome: 'neutral',
    accent: '#cc5500',
    backgroundColor: '#f5efe6',
    backgroundImage: 'img/sections/trunks.jpg',
    backgroundPosition: 'center top',
  });
});

test('auto-discovers a brand new section without theme and a new level dropped into an existing section', () => {
  const { courses, inlineBanks } = assembleDiscoveredPath([
    {
      dirName: '03-trunks',
      section: {
        title: 'Хоботы',
        review: { status: 'verified', level: 'editorial', reviewer: 'test', reviewed_at: '2026-12-18' },
      },
      levels: [
        {
          fileName: '01-intro.json',
          data: {
            title: 'Строение хобота',
            lessons: [
              {
                id: 'lsn:trunks-1',
                title: 'Мышечный гидростат',
                review: { status: 'verified', level: 'editorial', reviewer: 'test', reviewed_at: '2026-12-18' },
                intro_cards: [{ heading: 'Хобот', body: 'В хоботе слона нет костей, он работает как мышечный гидростат.' }],
                exercise_support: {
                  'ex:trunks-1-01': [{ card: 0, quote: 'В хоботе слона нет костей, он работает как мышечный гидростат' }],
                },
                exercises: [
                  {
                    type: 'single_choice',
                    prompt: 'Есть ли кости в хоботе?',
                    options: ['Нет костей', 'Одна кость'],
                    correct_index: 0,
                    explanation: 'Это мышечный гидростат.',
                  },
                ],
              },
            ],
          },
        },
        {
          fileName: '02-fingers.json',
          data: { title: 'Кончик хобота' },
          lessonFiles: [
            {
              fileName: '01-comparison.json',
              data: {
                id: 'lsn:trunks-2',
                title: 'Один или два выступа',
                review: { status: 'verified', level: 'editorial', reviewer: 'test', reviewed_at: '2026-12-18' },
                intro_cards: [{ heading: 'Кончик', body: 'У африканского слона два пальцевидных выступа на хоботе.' }],
              },
            },
          ],
        },
      ],
    },
    {
      dirName: '01-base',
      section: {
        title: 'База',
        review: { status: 'verified', level: 'editorial', reviewer: 'test', reviewed_at: '2026-12-18' },
      },
      theme: { biome: 'savanna' },
      levels: [
        {
          fileName: '01-start.json',
          data: {
            id: 'unit:base-1',
            title: 'Старт',
            lessons: [
              {
                id: 'lsn:base-1',
                title: 'Привет',
                intro_cards: [{ heading: 'Старт', body: 'Первый вводный материал маршрута.' }],
              },
            ],
          },
        },
        {
          fileName: '02-extra.json',
          data: {
            id: 'unit:base-2',
            title: 'Дополнительный уровень',
            lessons: [
              {
                id: 'lsn:base-2',
                title: 'Новый урок',
                intro_cards: [{ heading: 'Доп', body: 'Добавлено простым файлом.' }],
              },
            ],
          },
        },
      ],
    },
  ]);

  assert.deepEqual(courses.map((c) => c.id), ['crs:base', 'crs:trunks']);
  assert.equal(courses[0]!.theme?.biome, 'savanna');
  assert.equal(courses[1]!.theme, undefined);
  assert.deepEqual(courses[0]!.units.map((u) => u.id), ['unit:base-1', 'unit:base-2']);
  assert.deepEqual(courses[1]!.units.map((u) => u.id), ['unit:trunks/intro', 'unit:trunks/fingers']);
  assert.equal(inlineBanks.length, 1);
  assert.equal(inlineBanks[0]!.file.exercises[0]!.id, 'ex:trunks-1-01');

  const set: ContentSet = { sources: [], banks: inlineBanks, courses, idMap: [] };
  const site = buildSiteData(set, 'testv');
  assert.deepEqual(site.manifest.courses.map((c) => c.slug), ['base', 'trunks']);
  assert.equal(site.manifest.courses[0]!.biome, 'savanna');
  assert.equal(site.manifest.courses[1]!.biome, undefined);
  assert.equal(site.courses.trunks!.units[0]!.lessons[0]!.exercises.length, 1);
  assert.equal(site.courses.trunks!.units[1]!.lessons[0]!.id, 'lsn:trunks-2');
});

test('adding theme.json later changes only visual theme without changing ids, order, or lessons', () => {
  const baseSection = {
    dirName: '05-demo',
    section: {
      title: 'Демо',
      review: { status: 'verified' as const, level: 'editorial' as const, reviewer: 'test', reviewed_at: '2026-12-18' },
    },
    levels: [
      {
        fileName: '01-first.json',
        data: {
          title: 'Первый уровень',
          lessons: [{ id: 'lsn:demo-1', title: 'Урок 1', intro_cards: [{ heading: 'A', body: 'B' }] }],
        },
      },
    ],
  };

  const withoutTheme = assembleDiscoveredPath([baseSection]).courses[0]!;
  const withTheme = assembleDiscoveredPath([
    { ...baseSection, theme: { backgroundImage: 'img/demo.jpg', accent: '#336699' } },
  ]).courses[0]!;

  assert.equal(withoutTheme.theme, undefined);
  assert.equal(withTheme.theme?.backgroundImage, 'img/demo.jpg');
  assert.equal(withTheme.theme?.accent, '#336699');
  assert.equal(withoutTheme.id, withTheme.id);
  assert.equal(withoutTheme.order, withTheme.order);
  assert.deepEqual(withoutTheme.units, withTheme.units);
});
