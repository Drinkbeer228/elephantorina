import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hashText, sourceText, validateTranslations, type TranslationFile } from './i18n';
import {
  CURATED_BANK_PATH,
  EN_SLON_TRANSLATION_PATH,
  SUPPORTED_IMPORT_COURSE_ID,
  planContentImport,
} from './importer';
import { buildLangData, buildSiteData } from './siteData';
import type { BankFile, ContentSet, CoursesFile, Exercise, Lesson } from './types';
import { validateContent } from './validate';
import { parseImportArgs, runContentImport } from '../../scripts/content/import';
import { loadContent } from '../../scripts/content/lib';

function makeMinimalContentSet(): ContentSet {
  const existingEx: Exercise = {
    id: 'ex:slon-1-1-01',
    legacy_ids: ['q1-legacy'],
    source_refs: [{ source_id: 'src:test/primary', basis: 'abstract', evidence_note: 'Test quote', verified: true }],
    review: { status: 'verified', level: 'editorial', reviewer: 'editor', reviewed_at: '2026-01-01', notes: '' },
    origin: { kind: 'topic-file', ref: 'test' },
    type: 'single_choice',
    prompt: 'Сколько видов слонов живёт сегодня?',
    options: ['Один вид', 'Три вида', 'Пять видов'],
    correct_index: 1,
    explanation: 'Сегодня признаны три современных вида слонов.',
  };

  const existingLesson: Lesson = {
    id: 'lsn:slon-1-1',
    title: 'Базовый урок',
    review: { status: 'verified', level: 'editorial', reviewer: 'editor', reviewed_at: '2026-01-01', notes: '' },
    intro_cards: [
      {
        heading: 'Введение',
        body: 'Сегодня признаны три современных вида слонов: саванный, лесной и азиатский.',
      },
    ],
    source_ids: ['src:test/primary'],
    exercise_ids: ['ex:slon-1-1-01'],
    exercise_support: {
      'ex:slon-1-1-01': [{ card: 0, quote: 'Сегодня признаны три современных вида слонов' }],
    },
  };

  const staleTr = {
    id: 'ex:slon-1-1-01',
    src_hash: 'deadbeef', // Намеренно устаревший отпечаток чужой записи — импортёр НЕ должен его трогать
    review: { status: 'verified' as const },
    text: {
      kind: 'choice' as const,
      prompt: 'How many elephant species live today?',
      options: ['One species', 'Three species', 'Five species'],
      explanation: 'Three living elephant species are recognized today.',
    },
  };

  const otherCourseLesson: Lesson = {
    id: 'lsn:vet-1-1',
    title: 'Ветеринария старт',
    review: { status: 'verified' },
    intro_cards: [{ heading: 'Вет', body: 'Основа осмотра.' }],
    source_ids: ['src:test/primary'],
    exercise_ids: [],
  };

  return {
    sources: [
      {
        id: 'src:test/primary',
        kind: 'book',
        title: 'Primary Source',
        url: 'https://example.org/primary',
        rights: 'open',
        bibliography_status: 'verified',
        citation: 'Primary Source, 2020.',
        checked_via: 'publisher',
        checked_at: '2026-01-01',
      },
      { id: 'src:test/secondary', kind: 'article', title: 'Secondary Source', rights: 'open', bibliography_status: 'unverified' },
    ],
    idMap: [
      { legacy_id: 'q1-legacy', new_id: 'ex:slon-1-1-01', kind: 'question' },
      { legacy_id: 'legacy-mapped-1', new_id: 'ex:slon-1-1-01', kind: 'question' },
    ],
    aliases: [{ from: 'ex:retired-01', to: 'ex:slon-1-1-01', kind: 'exercise', type: 'retire' }],
    courses: [
      {
        id: SUPPORTED_IMPORT_COURSE_ID,
        title: 'Слоноведение',
        subtitle: 'Тестовый курс',
        level: 'beginner',
        review: { status: 'draft' },
        sources: [{ source_id: 'src:test/primary', role: 'required' }],
        units: [
          { id: 'unit:slon-1', title: 'Раздел 1', lessons: [existingLesson] },
          { id: 'unit:slon-2', title: 'Раздел 2', lessons: [] },
        ],
      },
      {
        id: 'crs:vet',
        title: 'Ветеринария',
        subtitle: 'Другой курс',
        level: 'advanced',
        review: { status: 'draft' },
        sources: [{ source_id: 'src:test/primary', role: 'required' }],
        units: [{ id: 'unit:vet-1', title: 'Вет 1', lessons: [otherCourseLesson] }],
      },
    ],
    banks: [
      {
        path: CURATED_BANK_PATH,
        file: {
          schema: 'slonolingo.content/1',
          exercises: [existingEx],
          terms: [],
        },
      },
    ],
    translations: [
      {
        path: EN_SLON_TRANSLATION_PATH,
        file: {
          schema: 'slonolingo.i18n/1',
          lang: 'en',
          entries: [staleTr],
        },
      },
    ],
  };
}

function makeNotebookLmPackage(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    lesson: {
      id: 'lsn:slon-1-99',
      interleave: true,
      title: 'Новый импортируемый урок',
      review: { status: 'draft', notes: 'NotebookLM package' },
      intro_cards: [
        {
          heading: 'Анатомия ушей',
          body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.',
          images: [{ file: 'ears.jpg', caption: 'Схема ушных раковин' }],
        },
      ],
      source_ids: ['src:test/secondary'],
      exercise_ids: ['ex:slon-1-99-01'],
      exercise_support: {
        'ex:slon-1-99-01': [{ card: 0, quote: 'Уши африканского слона крупнее и участвуют в теплоотдаче.' }],
      },
    },
    exercises: [
      {
        id: 'ex:slon-1-99-01',
        legacy_ids: [],
        source_refs: [{ source_id: 'src:test/secondary', basis: 'full_text', evidence_note: 'p. 12', verified: false }],
        review: { status: 'draft', level: 'editorial', reviewer: 'NotebookLM', reviewed_at: '2026-12-12', notes: '' },
        origin: { kind: 'topic-file', ref: 'test' },
        type: 'single_choice',
        prompt: 'Какую важную роль играют крупные уши саванного слона?',
        options: ['Терморегуляция и теплоотдача', 'Запас жира на зиму', 'Опора при ходьбе'],
        correct_index: 0,
        explanation: 'Крупная сосудистая сеть ушей помогает сбрасывать лишнее тепло.',
        option_notes: [null, 'Уши не служат жировым депо.', 'Уши не несут опорной функции.'],
      },
    ],
    translations: [
      {
        id: 'lsn:slon-1-99',
        src_hash: null,
        review: { status: 'draft' },
        text: {
          kind: 'lesson',
          title: 'New imported lesson',
          intro_cards: [
            {
              heading: 'Ear anatomy',
              body: 'African elephant ears are larger and help dissipate heat.',
              images: ['Ear pinna diagram'],
            },
          ],
        },
      },
      {
        id: 'ex:slon-1-99-01',
        src_hash: null,
        review: { status: 'draft' },
        text: {
          kind: 'choice',
          prompt: 'What key function do the large ears of a savanna elephant perform?',
          options: ['Thermoregulation and heat dissipation', 'Winter fat storage', 'Walking support'],
          explanation: 'Dense ear blood vessels help shed excess body heat.',
          option_notes: [null, 'Ears do not store fat.', 'Ears have no weight-bearing role.'],
        },
      },
    ],
    ...overrides,
  };
}

const okNoImageResolver = () => ({ ok: false as const, error: 'нет изображения' });

test('planContentImport: требует явного указания места вставки и предлагает подсказку по ID', () => {
  const set = makeMinimalContentSet();
  const pkg = makeNotebookLmPackage();
  const plan = planContentImport(
    set,
    [{ packagePath: 'lsn-slon-1-99.json', raw: pkg }],
    {},
    okNoImageResolver,
  );
  assert.equal(plan.ok, false);
  assert.ok(plan.errors.some((e) => e.includes('не указано место вставки')));
  assert.ok(plan.suggestions['lsn-slon-1-99.json']?.courseId === 'crs:slonovedenie');
});

test('planContentImport: поддерживает импорт в другой курс и отклоняет одновременные --after и --end', () => {
  const set = makeMinimalContentSet();
  const basePkg = makeNotebookLmPackage();
  const pkg = makeNotebookLmPackage({
    lesson: {
      ...(basePkg.lesson as Record<string, unknown>),
      id: 'lsn:vet-1-99',
      intro_cards: [{ heading: 'Ветеринария', body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.' }],
    },
    translations: [
      {
        ...((basePkg.translations as Array<Record<string, unknown>>)[0]!),
        id: 'lsn:vet-1-99',
      },
      (basePkg.translations as Array<Record<string, unknown>>)[1]!,
    ],
  });

  const otherCourse = planContentImport(
    set,
    [{ packagePath: 'pkg.json', raw: pkg }],
    { courseId: 'crs:vet', unitId: 'unit:vet-1', end: true },
    okNoImageResolver,
  );
  assert.equal(otherCourse.ok, true, otherCourse.errors.join('\n'));
  assert.equal(otherCourse.packages[0]!.courseId, 'crs:vet');

  const bothPos = planContentImport(
    set,
    [{ packagePath: 'pkg.json', raw: pkg }],
    { courseId: 'crs:slonovedenie', unitId: 'unit:slon-1', afterLessonId: 'lsn:slon-1-1', end: true },
    okNoImageResolver,
  );
  assert.equal(bothPos.ok, false);
  assert.ok(bothPos.errors.some((e) => e.includes('нельзя одновременно указать')));
});

test('planContentImport: принудительно ставит draft и проверяет конфликты ID, источников и переводов', () => {
  const set = makeMinimalContentSet();
  const pkgWithVerified = makeNotebookLmPackage({
    placement: { course_id: 'crs:slonovedenie', unit_id: 'unit:slon-1', after_lesson_id: 'lsn:slon-1-1' },
    lesson: {
      ...(makeNotebookLmPackage().lesson as Record<string, unknown>),
      review: { status: 'verified', reviewer: 'auto' },
      intro_cards: [{ heading: 'Анатомия ушей', body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.' }],
    },
    exercises: [
      {
        ...((makeNotebookLmPackage().exercises as Record<string, unknown>[])[0]!),
        review: { status: 'verified' },
      },
    ],
    translations: [
      {
        ...((makeNotebookLmPackage().translations as Record<string, unknown>[])[1]!),
        review: { status: 'verified' },
      },
    ],
  });

  const okPlan = planContentImport(set, [{ packagePath: 'pkg.json', raw: pkgWithVerified }], {}, okNoImageResolver);
  assert.equal(okPlan.ok, true, okPlan.errors.join('\n'));
  assert.equal(okPlan.packages[0]!.lesson.review?.status, 'draft');
  assert.equal(okPlan.packages[0]!.exercises[0]!.review?.status, 'draft');
  assert.equal(okPlan.packages[0]!.translations[0]!.review?.status, 'draft');
  assert.ok(okPlan.warnings.some((w) => w.includes('принудительно заменён на «draft»')));
  // Существующий verified урок остался нетронутым
  assert.equal(okPlan.updatedCourse.units[0]!.lessons[0]!.review?.status, 'verified');
  // Добавлен недостающий source_id в курс
  assert.deepEqual(okPlan.packages[0]!.addedCourseSources, ['src:test/secondary']);
  assert.ok(okPlan.updatedCourse.sources.some((s) => s.source_id === 'src:test/secondary'));

  // Конфликт legacy_ids / alias / несуществующий source_id / битый src_hash
  const brokenPkg = makeNotebookLmPackage({
    placement: { course_id: 'crs:slonovedenie', unit_id: 'unit:slon-2', position: 'end' },
    lesson: {
      ...(makeNotebookLmPackage().lesson as Record<string, unknown>),
      id: 'lsn:slon-1-1', // уже существует
      source_ids: ['src:missing/book'],
      intro_cards: [{ heading: 'Анатомия ушей', body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.' }],
    },
    exercises: [
      {
        ...((makeNotebookLmPackage().exercises as Record<string, unknown>[])[0]!),
        id: 'ex:retired-01', // в id-aliases
        legacy_ids: ['legacy-mapped-1'], // в id-map
      },
    ],
    translations: [
      {
        ...((makeNotebookLmPackage().translations as Record<string, unknown>[])[1]!),
        id: 'ex:retired-01',
        src_hash: 'badhash0',
      },
    ],
  });
  const badPlan = planContentImport(set, [{ packagePath: 'bad.json', raw: brokenPkg }], {}, okNoImageResolver);
  assert.equal(badPlan.ok, false);
  assert.ok(badPlan.errors.some((e) => e.includes('конфликт ID урока «lsn:slon-1-1»')));
  assert.ok(badPlan.errors.some((e) => e.includes('конфликт ID упражнения «ex:retired-01»')));
  assert.ok(badPlan.errors.some((e) => e.includes('конфликт legacy_id «legacy-mapped-1»')));
  assert.ok(badPlan.errors.some((e) => e.includes('несуществующий source_id «src:missing/book»')));
  assert.ok(badPlan.errors.some((e) => e.includes('не совпадающий с русским текстом')));
});

test('runContentImport: полный сценарий dry-run -> apply -> повторный запуск (конфликт) -> siteData + i18n', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slon-import-e2e-'));
  try {
    const contentDir = join(dir, 'content');
    const inboxDir = join(dir, 'content-inbox');
    const publicDir = join(dir, 'public');
    mkdirSync(join(contentDir, 'bank', 'slonovedenie'), { recursive: true });
    mkdirSync(join(contentDir, 'i18n', 'en'), { recursive: true });
    mkdirSync(join(inboxDir, 'slon-1-99'), { recursive: true });
    mkdirSync(join(publicDir, 'img', 'existing'), { recursive: true });

    const baseSet = makeMinimalContentSet();
    const coursesFile: CoursesFile = { schema: 'slonolingo.content/1', courses: baseSet.courses };
    const bankFile: BankFile = baseSet.banks[0]!.file;
    const trFile: TranslationFile = baseSet.translations![0]!.file;

    writeFileSync(join(contentDir, 'sources.json'), JSON.stringify({ schema: 'slonolingo.content/1', sources: baseSet.sources }, null, 2));
    writeFileSync(join(contentDir, 'courses.json'), JSON.stringify(coursesFile, null, 2));
    writeFileSync(join(contentDir, CURATED_BANK_PATH), JSON.stringify(bankFile, null, 2));
    writeFileSync(join(contentDir, EN_SLON_TRANSLATION_PATH), JSON.stringify(trFile, null, 2));
    writeFileSync(join(contentDir, 'id-map.json'), JSON.stringify({ schema: 'slonolingo.id-map/1', entries: baseSet.idMap }, null, 2));
    writeFileSync(join(publicDir, 'img', 'existing', 'reused.png'), 'PNGDATA');

    const pkg = makeNotebookLmPackage({
      lesson: {
        ...(makeNotebookLmPackage().lesson as Record<string, unknown>),
        intro_cards: [
          {
            heading: 'Анатомия ушей',
            body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.',
            images: [
              { file: 'ears.jpg', caption: 'Схема ушных раковин' },
              { file: 'img/existing/reused.png', caption: 'Существующий рисунок' },
            ],
          },
        ],
      },
      translations: [
        {
          id: 'lsn:slon-1-99',
          src_hash: null,
          review: { status: 'draft' },
          text: {
            kind: 'lesson',
            title: 'New imported lesson',
            intro_cards: [
              {
                heading: 'Ear anatomy',
                body: 'African elephant ears are larger and help dissipate heat.',
                images: ['Ear pinna diagram', 'Existing diagram'],
              },
            ],
          },
        },
        (makeNotebookLmPackage().translations as Record<string, unknown>[])[1]!,
      ],
    });
    writeFileSync(join(inboxDir, 'slon-1-99', 'lsn-slon-1-99.json'), JSON.stringify(pkg, null, 2));
    writeFileSync(join(inboxDir, 'slon-1-99', 'ears.jpg'), 'JPGDATA');

    const snapshotBefore = {
      courses: readFileSync(join(contentDir, 'courses.json'), 'utf8'),
      bank: readFileSync(join(contentDir, CURATED_BANK_PATH), 'utf8'),
      tr: readFileSync(join(contentDir, EN_SLON_TRANSLATION_PATH), 'utf8'),
    };

    // 1. Dry-run ничего не меняет на диске
    const dryRes = runContentImport({
      rootDir: dir,
      contentDir,
      inboxDir,
      publicDir,
      apply: false,
      placement: { courseId: SUPPORTED_IMPORT_COURSE_ID, unitId: 'unit:slon-1', afterLessonId: 'lsn:slon-1-1' },
    });
    assert.equal(dryRes.exitCode, 0, dryRes.report);
    assert.equal(dryRes.writtenFiles.length, 0);
    assert.equal(readFileSync(join(contentDir, 'courses.json'), 'utf8'), snapshotBefore.courses);
    assert.equal(readFileSync(join(contentDir, CURATED_BANK_PATH), 'utf8'), snapshotBefore.bank);
    assert.equal(readFileSync(join(contentDir, EN_SLON_TRANSLATION_PATH), 'utf8'), snapshotBefore.tr);
    assert.equal(existsSync(join(publicDir, 'img', 'slonovedenie', 'slon-1-99', 'ears.jpg')), false);

    // 2. --apply записывает файлы, копирует изображение и архивирует пакет (если archive !== false)
    const applyRes = runContentImport({
      rootDir: dir,
      contentDir,
      inboxDir,
      publicDir,
      apply: true,
      archive: false,
      placement: { courseId: SUPPORTED_IMPORT_COURSE_ID, unitId: 'unit:slon-1', afterLessonId: 'lsn:slon-1-1' },
    });
    assert.equal(applyRes.exitCode, 0, applyRes.report);
    assert.deepEqual(applyRes.copiedImages, ['public/img/slonovedenie/slon-1-99/ears.jpg']);
    assert.equal(readFileSync(join(publicDir, 'img', 'slonovedenie', 'slon-1-99', 'ears.jpg'), 'utf8'), 'JPGDATA');

    const afterSet = loadContent(contentDir);
    const slon = afterSet.courses.find((c) => c.id === SUPPORTED_IMPORT_COURSE_ID)!;
    assert.deepEqual(slon.units[0]!.lessons.map((l) => l.id), ['lsn:slon-1-1', 'lsn:slon-1-99']);
    const importedLesson = slon.units[0]!.lessons[1]!;
    assert.equal(importedLesson.review?.status, 'draft');
    assert.equal(importedLesson.intro_cards![0]!.images![0]!.file, 'img/slonovedenie/slon-1-99/ears.jpg');
    assert.equal(importedLesson.intro_cards![0]!.images![1]!.file, 'img/existing/reused.png');

    // Устаревшая запись соседа не затронута, а у новых проставлен точный src_hash
    const trAfter = JSON.parse(readFileSync(join(contentDir, EN_SLON_TRANSLATION_PATH), 'utf8')) as TranslationFile;
    assert.equal(trAfter.entries.find((e) => e.id === 'ex:slon-1-1-01')?.src_hash, 'deadbeef');
    const newLsnTr = trAfter.entries.find((e) => e.id === 'lsn:slon-1-99')!;
    const newExTr = trAfter.entries.find((e) => e.id === 'ex:slon-1-99-01')!;
    const newEx = afterSet.banks[0]!.file.exercises.find((e) => e.id === 'ex:slon-1-99-01')!;
    assert.equal(newLsnTr.src_hash, hashText(sourceText(importedLesson)));
    assert.equal(newExTr.src_hash, hashText(sourceText(newEx)));

    // Проверка validateContent, validateTranslations, buildSiteData и buildLangData
    const contentErrors = validateContent(afterSet).filter((f) => f.severity === 'error');
    assert.equal(contentErrors.length, 0, contentErrors.map((e) => `${e.where}: ${e.message}`).join('\n'));

    const i18nFindings = validateTranslations(afterSet, [trAfter]);
    const newStaleOrErr = i18nFindings.filter(
      (f) => (f.where.includes('slon-1-99')) && (f.severity === 'error' || f.code === 'i18n_stale'),
    );
    assert.equal(newStaleOrErr.length, 0, newStaleOrErr.map((f) => f.message).join('\n'));

    const site = buildSiteData(afterSet, 'test-ver');
    assert.equal(site.idMap.course['ex:slon-1-99-01'], 'slonovedenie');
    // Урок draft не попадает в публичный путь, пока его не переведут в verified
    assert.deepEqual(site.courses.slonovedenie.units[0]!.lessons.map((l) => l.id), ['lsn:slon-1-1']);

    const langData = buildLangData(afterSet);
    assert.ok(langData.en?.courses.slonovedenie?.lessons['lsn:slon-1-99']);
    assert.ok(langData.en?.courses.slonovedenie?.exercises['ex:slon-1-99-01']);

    // Симулируем последующую ручную верификацию урока: он корректно появляется в buildSiteData
    importedLesson.review = { status: 'verified' };
    const verifiedSite = buildSiteData(afterSet, 'test-ver-2');
    assert.deepEqual(verifiedSite.courses.slonovedenie.units[0]!.lessons.map((l) => l.id), ['lsn:slon-1-1', 'lsn:slon-1-99']);

    // 3. Повторный запуск на том же пакете останавливается с ошибкой конфликта без дубликатов
    const secondRun = runContentImport({
      rootDir: dir,
      contentDir,
      inboxDir,
      publicDir,
      apply: true,
      placement: { courseId: SUPPORTED_IMPORT_COURSE_ID, unitId: 'unit:slon-1', afterLessonId: 'lsn:slon-1-1' },
    });
    assert.equal(secondRun.exitCode, 1);
    assert.ok(secondRun.report.includes('конфликт ID урока «lsn:slon-1-99»'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runContentImport: path traversal и конфликт целевого изображения останавливают импорт', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slon-import-sec-'));
  try {
    const contentDir = join(dir, 'content');
    const inboxDir = join(dir, 'content-inbox');
    const publicDir = join(dir, 'public');
    mkdirSync(join(contentDir, 'bank', 'slonovedenie'), { recursive: true });
    mkdirSync(join(contentDir, 'i18n', 'en'), { recursive: true });
    mkdirSync(inboxDir, { recursive: true });
    mkdirSync(join(publicDir, 'img', 'slonovedenie', 'slon-1-99'), { recursive: true });

    const baseSet = makeMinimalContentSet();
    writeFileSync(join(contentDir, 'sources.json'), JSON.stringify({ schema: 'slonolingo.content/1', sources: baseSet.sources }));
    writeFileSync(join(contentDir, 'courses.json'), JSON.stringify({ schema: 'slonolingo.content/1', courses: baseSet.courses }));
    writeFileSync(join(contentDir, CURATED_BANK_PATH), JSON.stringify(baseSet.banks[0]!.file));
    writeFileSync(join(contentDir, EN_SLON_TRANSLATION_PATH), JSON.stringify(baseSet.translations![0]!.file));
    writeFileSync(join(contentDir, 'id-map.json'), JSON.stringify({ schema: 'slonolingo.id-map/1', entries: baseSet.idMap }));

    // Случай 1: path traversal ../
    const pkgTraversal = makeNotebookLmPackage({
      placement: { course_id: SUPPORTED_IMPORT_COURSE_ID, unit_id: 'unit:slon-2', position: 'end' },
      lesson: {
        ...(makeNotebookLmPackage().lesson as Record<string, unknown>),
        intro_cards: [
          {
            heading: 'Анатомия ушей',
            body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.',
            images: [{ file: '../../secret.jpg', caption: 'Плохой путь' }],
          },
        ],
      },
    });
    writeFileSync(join(inboxDir, 'pkg.json'), JSON.stringify(pkgTraversal));
    const resTraversal = runContentImport({ rootDir: dir, contentDir, inboxDir, publicDir, apply: true });
    assert.equal(resTraversal.exitCode, 1);
    assert.ok(resTraversal.report.includes('небезопасный путь'));

    // Случай 2: в public/img/... уже есть одноимённый файл
    writeFileSync(join(inboxDir, 'ears.jpg'), 'NEWJPG');
    writeFileSync(join(publicDir, 'img', 'slonovedenie', 'slon-1-99', 'ears.jpg'), 'OLDJPG');
    const pkgCollision = makeNotebookLmPackage({
      placement: { course_id: SUPPORTED_IMPORT_COURSE_ID, unit_id: 'unit:slon-2', position: 'end' },
    });
    writeFileSync(join(inboxDir, 'pkg.json'), JSON.stringify(pkgCollision));
    const resCollision = runContentImport({ rootDir: dir, contentDir, inboxDir, publicDir, apply: true });
    assert.equal(resCollision.exitCode, 1);
    assert.ok(resCollision.report.includes('уже существует'));
    assert.equal(readFileSync(join(publicDir, 'img', 'slonovedenie', 'slon-1-99', 'ears.jpg'), 'utf8'), 'OLDJPG');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runContentImport: интеграция с копией реального content/ проекта на реальном NotebookLM-пакете', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slon-import-real-'));
  try {
    const contentDir = join(dir, 'content');
    const inboxDir = join(dir, 'content-inbox');
    const publicDir = join(dir, 'public');
    cpSync(join(process.cwd(), 'content', 'sources.json'), join(contentDir, 'sources.json'));
    const realSlon = loadContent().courses.filter((c) => c.id === SUPPORTED_IMPORT_COURSE_ID);
    writeFileSync(join(contentDir, 'courses.json'), JSON.stringify({ schema: 'slonolingo.content/1', courses: realSlon }));
    cpSync(join(process.cwd(), 'content', 'bank'), join(contentDir, 'bank'), { recursive: true });
    cpSync(join(process.cwd(), 'content', 'i18n'), join(contentDir, 'i18n'), { recursive: true });
    cpSync(join(process.cwd(), 'content', 'id-map.json'), join(contentDir, 'id-map.json'));
    cpSync(join(process.cwd(), 'content', 'id-aliases.json'), join(contentDir, 'id-aliases.json'));
    mkdirSync(inboxDir, { recursive: true });
    mkdirSync(join(publicDir, 'img'), { recursive: true });

    // 1. Исходный черновик с расхождением чисел в цитате (taught_number_missing) безопасно отклоняется без изменений на диске
    const badSample = JSON.parse(readFileSync(join(process.cwd(), 'workshop', '01-lessons', '01-ready-notebooklm', 'slonovedenie', 'lsn-slone-1-6.json'), 'utf8')) as {
      lesson: Lesson;
      exercises: Exercise[];
      translations: { id: string; src_hash: string | null; review: { status: string }; text: Record<string, unknown> }[];
    };
    badSample.lesson.id = 'lsn:slon-1-900';
    const badMap = new Map<string, string>();
    badSample.lesson.exercise_ids = badSample.lesson.exercise_ids.map((id, idx) => {
      const next = `ex:slon-1-900-0${idx + 1}`;
      badMap.set(id, next);
      return next;
    });
    badSample.lesson.exercise_support = Object.fromEntries(
      Object.entries(badSample.lesson.exercise_support ?? {}).map(([k, v]) => [badMap.get(k) ?? k, v]),
    );
    for (const ex of badSample.exercises) ex.id = badMap.get(ex.id) ?? ex.id;
    for (const tr of badSample.translations) {
      if (tr.id === 'lsn:slon-1-6') tr.id = 'lsn:slon-1-900';
      else if (badMap.has(tr.id)) tr.id = badMap.get(tr.id)!;
    }
    writeFileSync(join(inboxDir, 'lsn-slon-1-900.json'), JSON.stringify(badSample, null, 2));
    const rejected = runContentImport({
      rootDir: dir,
      contentDir,
      inboxDir,
      publicDir,
      apply: true,
      files: ['lsn-slon-1-900.json'],
      placement: { courseId: SUPPORTED_IMPORT_COURSE_ID, unitId: 'unit:slon-1', end: true },
    });
    assert.equal(rejected.exitCode, 1);
    assert.ok(rejected.report.includes('taught_number_missing'));
    rmSync(join(inboxDir, 'lsn-slon-1-900.json'));

    // 2. Валидный пакет формата NotebookLM (структура реального черновика + термин + sort с картинкой) успешно импортируется
    const sample = JSON.parse(readFileSync(join(process.cwd(), 'workshop', '01-lessons', '01-ready-notebooklm', 'slonovedenie', 'lsn-slone-1-7.json'), 'utf8')) as {
      lesson: Lesson;
      exercises: Exercise[];
      terms?: unknown[];
      translations: { id: string; src_hash: string | null; review: { status: string }; text: Record<string, unknown> }[];
    };
    sample.lesson.id = 'lsn:slon-1-901';
    const idMap = new Map<string, string>();
    sample.lesson.exercise_ids = sample.lesson.exercise_ids.map((id, idx) => {
      const next = `ex:slon-1-901-0${idx + 1}`;
      idMap.set(id, next);
      return next;
    });
    const nextSupport: Lesson['exercise_support'] = {};
    for (const [k, v] of Object.entries(sample.lesson.exercise_support ?? {})) {
      nextSupport[idMap.get(k) ?? k] = v;
    }
    // В исходном черновике слова «шестого» и «до двух лет» не содержат цифр «6» и «2»; синхронизируем тестовую цитату
    sample.lesson.intro_cards![1]!.body += ' Последний 6-й набор моляров стирается к шестидесяти годам.';
    nextSupport['ex:slon-1-901-03'] = [
      { card: 1, quote: 'износ последнего, шестого набора моляров: к 60 годам зубы стираются' },
      { card: 1, quote: 'Последний 6-й набор моляров стирается к шестидесяти годам.' },
      { card: 1, quote: 'когорты телят в Амбосели, пережившие экстремальные засухи 1975–76, 1983–84 и 1999–2000 годов, потеряли в среднем 20 лет жизни у самок и 18,7 года у самцов.' },
    ];
    sample.lesson.intro_cards![2]!.body += ' Телята в возрасте до 2 лет почти не выживают без матери.';
    nextSupport['ex:slon-1-901-04'] = [
      { card: 2, quote: 'сироты, потерявшие мать до двух лет, почти всегда погибают (потерявшие до 10 лет живут меньше сверстников). Старые матриархи повышают выживаемость всей семьи благодаря памяти о ресурсах.' },
      { card: 2, quote: 'Телята в возрасте до 2 лет почти не выживают без матери.' },
    ];
    sample.lesson.exercise_support = nextSupport;
    for (const ex of sample.exercises) ex.id = idMap.get(ex.id) ?? ex.id;
    // Добавим также sort-упражнение с изображением и новый термин
    sample.lesson.intro_cards![0]!.body += ' Дневная масса корма у взрослого слона составляет 150 кг; рост оценивают до 20 лет по высоте в холке.';
    sample.lesson.exercise_ids.push('ex:slon-1-901-07');
    sample.lesson.exercise_support['ex:slon-1-901-07'] = [
      { card: 0, card_id: 'c1', quote: 'рост оценивают до 20 лет по высоте в холке' },
      { card: 0, card_id: 'c2', quote: 'Дневная масса корма у взрослого слона составляет 150 кг' },
    ];
    sample.lesson.term_ids = ['tm:slon-1-901-age'];
    sample.exercises.push({
      id: 'ex:slon-1-901-07',
      legacy_ids: [],
      source_refs: [{ source_id: 'src:vet/fowler-mikota-2006-bms', basis: 'full_text', evidence_note: 'test', verified: false }],
      review: { status: 'draft' },
      origin: { kind: 'topic-file', ref: 'test' },
      type: 'sort',
      prompt: 'Распределите возрастные признаки слонов.',
      categories: [
        { id: 'young', label: 'Молодые особи' },
        { id: 'adult', label: 'Взрослые особи' },
      ],
      cards: [
        {
          id: 'c1',
          text: 'Рост до 20 лет по высоте в холке',
          category_id: 'young',
          feedback: 'Верно, высоту в холке используют до ~20 лет.',
          image: { file: 'sort-card.png', alt: 'Измерение высоты в холке' },
        },
        {
          id: 'c2',
          text: 'Суточная масса корма 150 кг',
          category_id: 'adult',
          feedback: 'Взрослый слон съедает около 150 кг корма в сутки.',
        },
      ],
    });
    sample.terms = [
      {
        id: 'tm:slon-1-901-age',
        legacy_ids: [],
        source_refs: [{ source_id: 'src:vet/fowler-mikota-2006-bms', basis: 'full_text', evidence_note: 'test', verified: false }],
        review: { status: 'draft' },
        origin: { kind: 'topic-file', ref: 'test' },
        term: 'Эпифиз',
        definition: 'Концевой отдел длинной трубчатой кости, по срастанию которого оценивают завершение роста.',
      },
    ];
    for (const tr of sample.translations) {
      if (tr.id === 'lsn:slon-1-7') tr.id = 'lsn:slon-1-901';
      else if (idMap.has(tr.id)) tr.id = idMap.get(tr.id)!;
    }

    writeFileSync(join(inboxDir, 'lsn-slon-1-901.json'), JSON.stringify(sample, null, 2));
    writeFileSync(join(inboxDir, 'sort-card.png'), 'SORTPNG');

    const res = runContentImport({
      rootDir: dir,
      contentDir,
      inboxDir,
      publicDir,
      apply: true,
      placement: { courseId: SUPPORTED_IMPORT_COURSE_ID, unitId: 'unit:slon-1', end: true },
    });
    assert.equal(res.exitCode, 0, res.report);
    assert.deepEqual(res.copiedImages, ['public/img/slonovedenie/slon-1-901/sort-card.png']);
    assert.equal(readFileSync(join(publicDir, 'img', 'slonovedenie', 'slon-1-901', 'sort-card.png'), 'utf8'), 'SORTPNG');

    const reloaded = loadContent(contentDir);
    const errors = validateContent(reloaded).filter((f) => f.severity === 'error');
    assert.equal(errors.length, 0, errors.map((e) => `${e.where}: ${e.message}`).join('\n'));
    const importedSort = reloaded.banks.flatMap((b) => b.file.exercises).find((e) => e.id === 'ex:slon-1-901-07')!;
    assert.equal(importedSort.type, 'sort');
    if (importedSort.type === 'sort') {
      assert.equal(importedSort.cards[0]!.image?.file, 'img/slonovedenie/slon-1-901/sort-card.png');
    }
    assert.ok(reloaded.banks.flatMap((b) => b.file.terms).some((t) => t.id === 'tm:slon-1-901-age'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseImportArgs: корректно разбирает CLI-аргументы, включая --unit-source, и отбрасывает неизвестные', () => {
  const parsed = parseImportArgs([
    '--',
    '--apply',
    '--file',
    'a.json',
    '--course',
    'crs:slonovedenie',
    '--unit',
    'unit:slon-1',
    '--after',
    'lsn:slon-1-4',
    '--unit-source',
    'src:test/primary',
    '--unit-source',
    'src:test/secondary',
  ]);
  assert.equal(parsed.apply, true);
  assert.deepEqual(parsed.files, ['a.json']);
  assert.deepEqual(parsed.placement, {
    courseId: 'crs:slonovedenie',
    unitId: 'unit:slon-1',
    afterLessonId: 'lsn:slon-1-4',
    unitSourceIds: ['src:test/primary', 'src:test/secondary'],
  });

  assert.throws(() => parseImportArgs(['--unknown']), /Неизвестный аргумент/);
  assert.throws(() => parseImportArgs(['--unit']), /требуется значение/);
  assert.throws(() => parseImportArgs(['--unit-source']), /требуется значение/);
});

test('runContentImport: создание нового курса, раздела, регистрация биома, unit_source_ids и архивация пакета', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slon-import-newcrs-'));
  try {
    const contentDir = join(dir, 'content');
    const inboxDir = join(dir, 'workshop', '01-lessons', '02-inbox');
    const archiveDir = join(dir, 'workshop', '01-lessons', '04-archive');
    const publicDir = join(dir, 'public');
    mkdirSync(join(contentDir, 'bank', 'slonovedenie'), { recursive: true });
    mkdirSync(join(contentDir, 'i18n', 'en'), { recursive: true });
    mkdirSync(inboxDir, { recursive: true });
    mkdirSync(publicDir, { recursive: true });

    const baseSet = makeMinimalContentSet();
    writeFileSync(join(contentDir, 'sources.json'), JSON.stringify({ schema: 'slonolingo.content/1', sources: baseSet.sources }));
    writeFileSync(join(contentDir, 'courses.json'), JSON.stringify({ schema: 'slonolingo.content/1', courses: baseSet.courses }));
    writeFileSync(join(contentDir, CURATED_BANK_PATH), JSON.stringify(baseSet.banks[0]!.file));
    writeFileSync(join(contentDir, EN_SLON_TRANSLATION_PATH), JSON.stringify(baseSet.translations![0]!.file));
    writeFileSync(join(contentDir, 'id-map.json'), JSON.stringify({ schema: 'slonolingo.id-map/1', entries: baseSet.idMap }));

    const pkg = makeNotebookLmPackage({
      lesson: {
        ...(makeNotebookLmPackage().lesson as Record<string, unknown>),
        id: 'lsn:bio-1-1',
        intro_cards: [{ heading: 'Биоакустика', body: 'Уши африканского слона крупнее и участвуют в теплоотдаче.' }],
      },
      translations: [],
    });
    writeFileSync(join(inboxDir, 'bio-1-1.json'), JSON.stringify(pkg, null, 2));

    const res = runContentImport({
      rootDir: dir,
      contentDir,
      inboxDir,
      archiveDir,
      publicDir,
      apply: true,
      placement: {
        courseId: 'crs:bioacoustics',
        createCourseTitle: 'Биоакустика',
        createCourseTitleEn: 'Bioacoustics',
        biome: 'jungle',
        unitId: 'unit:bio-1',
        createUnitTitle: 'Инфразвук',
        end: true,
        unitSourceIds: ['src:test/primary', 'src:test/secondary', 'src:test/primary'],
      },
    });
    assert.equal(res.exitCode, 0, res.report);
    assert.ok(existsSync(join(contentDir, 'courses', 'bioacoustics.json')));
    assert.ok(existsSync(join(contentDir, 'bank', 'bioacoustics', '_curated.json')));
    assert.ok(existsSync(join(contentDir, 'course-registry.json')));
    assert.equal(existsSync(join(inboxDir, 'bio-1-1.json')), false, 'обработанный пакет должен быть перемещён в архив');
    assert.equal(res.archivedFiles.length, 1);

    const reloaded = loadContent(contentDir);
    const bio = reloaded.courses.find((c) => c.id === 'crs:bioacoustics')!;
    assert.equal(bio.review.status, 'draft');
    assert.equal(bio.units[0]!.lessons[0]!.review?.status, 'draft');
    assert.deepEqual(bio.units[0]!.source_ids, ['src:test/primary', 'src:test/secondary']);
    // Новый draft-курс не попадает в публичную сборку, но при ручной проверке сразу получает биом jungle и источники раздела
    const siteDraft = buildSiteData(reloaded, 'v');
    assert.equal(siteDraft.courses.bioacoustics, undefined);
    bio.review = { status: 'verified', level: 'editorial', reviewer: 'editor', reviewed_at: '2026-12-15' };
    bio.units[0]!.lessons[0]!.review = { status: 'verified', level: 'editorial', reviewer: 'editor', reviewed_at: '2026-12-15' };
    const siteVerified = buildSiteData(reloaded, 'v');
    assert.equal(siteVerified.courses.bioacoustics?.biome, 'jungle');
    assert.deepEqual(siteVerified.courses.bioacoustics?.units[0]!.source_ids, ['src:test/primary', 'src:test/secondary']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('planContentImport: неизвестный source_id в unit_source_ids останавливает импорт', () => {
  const baseSet = makeMinimalContentSet();
  const pkg = makeNotebookLmPackage({
    placement: {
      course_id: SUPPORTED_IMPORT_COURSE_ID,
      unit_id: 'unit:slon-1',
      unit_source_ids: ['src:missing/book'],
      position: 'end',
    },
  });
  const result = planContentImport(
    baseSet,
    [{ packagePath: 'pkg.json', raw: pkg }],
    {},
    okNoImageResolver,
  );
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes('src:missing/book')));
});
