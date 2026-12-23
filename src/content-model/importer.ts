/**
 * Универсальный планировщик и валидатор импорта учебных пакетов NotebookLM.
 * Чистая логика без обращения к диску: проверка структуры, уникальности ID, источников,
 * связей, переводов (`src_hash`), изображений, автоподсказка курса/раздела,
 * создание нового курса/раздела в реестре и слияние с `ContentSet`.
 */
import {
  COURSE_REGISTRY_SCHEMA,
  defaultCourseFiles,
  findRegistryCourse,
  type BiomeTemplate,
  type CourseRegistryEntry,
  type CourseRegistryFile,
} from './courseRegistry';
import { hashText, sourceText, translatables, validateTranslations, type TranslationEntry, type TranslationFile } from './i18n';
import { allExercises, allTerms, validateContent, type Finding } from './validate';
import { SCHEMA_VERSION, type BankFile, type ContentSet, type Course, type Exercise, type Lesson, type Review, type Term, type Unit } from './types';

export const DEFAULT_INBOX_DIR = 'workshop/01-lessons/02-inbox';
export const DEFAULT_ARCHIVE_DIR = 'workshop/01-lessons/04-archive';
export const SUPPORTED_IMPORT_COURSE_ID = 'crs:slonovedenie';
export const CURATED_BANK_PATH = 'bank/slonovedenie/_curated.json';
export const EN_SLON_TRANSLATION_PATH = 'i18n/en/slonovedenie.json';

const ID_RE = /^(src|ex|tm|crs|unit|lsn):[A-Za-z0-9._:/#-]+$/;
const TOP_KEYS = new Set(['placement', 'lesson', 'exercises', 'terms', 'translations']);
const PLACEMENT_KEYS = new Set([
  'course_id',
  'unit_id',
  'after_lesson_id',
  'position',
  'create_unit_title',
  'create_unit_title_en',
  'create_course',
  'unit_source_ids',
]);

export interface PackageCreateCourse {
  title: string;
  title_en?: string;
  subtitle?: string;
  discipline?: string;
  level?: Course['level'];
  biome?: BiomeTemplate;
}

export interface PackagePlacement {
  course_id: string;
  unit_id: string;
  after_lesson_id?: string | null;
  position?: 'end';
  create_unit_title?: string;
  create_unit_title_en?: string;
  create_course?: PackageCreateCourse;
  unit_source_ids?: string[];
}

export interface IncomingTranslation extends Omit<TranslationEntry, 'src_hash' | 'review'> {
  src_hash?: string | null;
  review?: Review;
}

export interface IncomingPackage {
  placement?: PackagePlacement;
  lesson: Lesson;
  exercises: Exercise[];
  terms?: Term[];
  translations?: IncomingTranslation[];
}

export interface CliPlacementOverride {
  courseId?: string;
  unitId?: string;
  afterLessonId?: string;
  end?: boolean;
  createUnitTitle?: string;
  createUnitTitleEn?: string;
  createCourseTitle?: string;
  createCourseTitleEn?: string;
  biome?: BiomeTemplate;
  level?: Course['level'];
  discipline?: string;
  unitSourceIds?: string[];
}

export interface InboxPackageInput {
  /** Путь к файлу пакета относительно входящей папки. */
  packagePath: string;
  raw: unknown;
}

export interface ImageCheckResult {
  /** Путь внутри `public/` (например `img/slonovedenie/slon-1-8/pic.jpg`). */
  targetFile: string;
  action: 'copy' | 'reuse_existing';
  sourcePath?: string;
  inboxRelPath?: string;
}

export type ResolveImageFn = (
  packagePath: string,
  courseSlug: string,
  lessonId: string,
  rawFile: string,
) => { ok: true; value: ImageCheckResult } | { ok: false; error: string };

export interface PlannedImageCopy {
  packagePath: string;
  lessonId: string;
  rawFile: string;
  targetFile: string;
  action: 'copy' | 'reuse_existing';
  sourcePath?: string;
  inboxRelPath?: string;
}

export interface PlannedPackageImport {
  packagePath: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  courseFile: string;
  bankPath: string;
  translationPath: string;
  createdCourse: boolean;
  createdUnit: boolean;
  biome: BiomeTemplate;
  unitId: string;
  unitTitle: string;
  insertMode: 'after' | 'end';
  afterLessonId?: string;
  insertIndex: number;
  lesson: Lesson;
  exercises: Exercise[];
  terms: Term[];
  translations: TranslationEntry[];
  addedCourseSources: string[];
  addedUnitSources: string[];
  images: PlannedImageCopy[];
  warnings: string[];
}

export interface PlacementSuggestion {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  unitId?: string;
  unitTitle?: string;
  reason: string;
}

export interface CourseWritePlan {
  courseId: string;
  slug: string;
  courseFile: string;
  bankPath: string;
  translationPath: string;
  updatedCourse: Course;
  updatedBank: BankFile;
  updatedTranslationFile: TranslationFile;
  createdCourse: boolean;
  registryEntry: CourseRegistryEntry;
  courseTitleEn?: string;
}

export interface ImportPlanResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  suggestions: Record<string, PlacementSuggestion>;
  packages: PlannedPackageImport[];
  coursePlans: CourseWritePlan[];
  updatedRegistry: CourseRegistryFile;
  /** Поля совместимости для одиночного импорта в первый затронутый курс. */
  updatedCourse: Course;
  updatedBank: BankFile;
  updatedTranslationFile: TranslationFile;
  mergedSet: ContentSet;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function slugOfCourse(courseId: string): string {
  return courseId.replace(/^crs:/, '');
}

function ensureDraftReview(review: Review | undefined, label: string, warnings: string[]): Review {
  if (!review) return { status: 'draft' };
  if (review.status !== 'draft') {
    warnings.push(`${label}: входящий статус «${review.status}» принудительно заменён на «draft» (автоматическое присвоение verified запрещено)`);
  }
  return { ...cloneJson(review), status: 'draft' };
}

function ensureDefaultRegistry(set: ContentSet): CourseRegistryFile {
  if (set.courseRegistry) return cloneJson(set.courseRegistry);
  return {
    schema: COURSE_REGISTRY_SCHEMA,
    biome_templates: {
      savanna: { title: 'Саванна и пески', description: 'Базовый саванный шаблон пути.' },
      jungle: { title: 'Джунгли и река', description: 'Лесной речной шаблон пути.' },
    },
    courses: set.courses.map((c, idx) => {
      const defaults = defaultCourseFiles(c.id);
      return {
        id: c.id,
        slug: defaults.slug,
        title: c.title,
        ...(c.discipline ? { discipline: c.discipline } : {}),
        level: c.level,
        order: defaults.slug === 'slonovedenie' ? 1 : defaults.slug === 'veterinary' ? 2 : defaults.slug === 'unassigned' ? 99 : 10 + idx,
        biome: defaults.slug === 'veterinary' ? 'jungle' : 'savanna',
        stage: c.review.status === 'verified' ? 'published' : 'custom_draft',
        course_file: defaults.course_file,
        bank_file: defaults.bank_file,
        i18n_en_file: defaults.i18n_en_file,
        img_dir: defaults.img_dir,
        allow_ingest: defaults.slug !== 'unassigned',
      };
    }),
  };
}

function collectExistingIds(set: ContentSet): {
  entityIds: Set<string>;
  legacyIds: Set<string>;
  aliasIds: Set<string>;
  translationIds: Set<string>;
} {
  const entityIds = new Set<string>();
  const legacyIds = new Set<string>();
  const aliasIds = new Set<string>();
  const translationIds = new Set<string>();

  for (const s of set.sources) entityIds.add(s.id);
  for (const c of set.courses) {
    entityIds.add(c.id);
    for (const u of c.units) {
      entityIds.add(u.id);
      for (const l of u.lessons) entityIds.add(l.id);
    }
  }
  for (const e of allExercises(set)) {
    entityIds.add(e.id);
    for (const lid of e.legacy_ids ?? []) legacyIds.add(lid);
  }
  for (const t of allTerms(set)) {
    entityIds.add(t.id);
    for (const lid of t.legacy_ids ?? []) legacyIds.add(lid);
  }
  for (const m of set.idMap) legacyIds.add(m.legacy_id);
  for (const a of set.aliases ?? []) {
    aliasIds.add(a.from);
    if (typeof a.to === 'string') aliasIds.add(a.to);
    else if (Array.isArray(a.to)) for (const id of a.to) aliasIds.add(id);
  }
  for (const tf of set.translations ?? []) {
    for (const entry of tf.file.entries) translationIds.add(`${tf.file.lang}:${entry.id}`);
  }
  return { entityIds, legacyIds, aliasIds, translationIds };
}

export function formatCoursePlacementHint(course: Course): string {
  const lines = [`Доступные разделы курса «${course.id}» (${course.title}):`];
  for (const u of course.units) {
    const last = u.lessons[u.lessons.length - 1];
    lines.push(`  - ${u.id} — «${u.title}» (уроков: ${u.lessons.length}${last ? `, последний: ${last.id}` : ''})`);
  }
  return lines.join('\n');
}

export function formatAllCoursesHint(courses: Course[], registry?: CourseRegistryFile): string {
  const lines = ['Доступные курсы проекта:'];
  for (const c of courses) {
    const reg = findRegistryCourse(registry, c.id);
    const biome = reg?.biome ?? (slugOfCourse(c.id) === 'veterinary' ? 'jungle' : 'savanna');
    const blocked = reg?.allow_ingest === false ? ' [импорт закрыт]' : '';
    lines.push(`  - ${c.id} — «${c.title}» (разделов: ${c.units.length}, биом: ${biome})${blocked}`);
  }
  return lines.join('\n');
}

const PREFIX_TO_COURSE: [RegExp, string][] = [
  [/^lsn:slon(e)?-/, 'crs:slonovedenie'],
  [/^lsn:vet-/, 'crs:veterinary'],
  [/^lsn:anat-/, 'crs:anatomy'],
  [/^lsn:ethol-/, 'crs:ethogram'],
  [/^lsn:eco-/, 'crs:ecology'],
  [/^lsn:cons-/, 'crs:conservation'],
  [/^lsn:cogn-/, 'crs:cognition'],
  [/^lsn:tax-/, 'crs:taxonomy'],
  [/^lsn:gen-/, 'crs:genomics'],
  [/^lsn:pal-/, 'crs:paleontology'],
  [/^lsn:cult-/, 'crs:culture'],
];

/**
 * Определяет вероятный курс и раздел для пакета без явного placement (только для подсказки пользователю).
 */
export function suggestPlacement(lesson: Partial<Lesson> | undefined, courses: Course[]): PlacementSuggestion | undefined {
  if (!lesson || typeof lesson.id !== 'string') return undefined;
  let course: Course | undefined;
  let reason = '';

  for (const [re, crsId] of PREFIX_TO_COURSE) {
    if (re.test(lesson.id)) {
      course = courses.find((c) => c.id === crsId);
      if (course) {
        reason = `по префиксу ID «${lesson.id}»`;
        break;
      }
    }
  }

  if (!course && Array.isArray(lesson.source_ids) && lesson.source_ids.length > 0) {
    const sids = new Set(lesson.source_ids);
    let bestHits = 0;
    for (const c of courses) {
      if (c.id === 'crs:unassigned') continue;
      const hits = c.sources.filter((s) => sids.has(s.source_id)).length;
      if (hits > bestHits) {
        bestHits = hits;
        course = c;
        reason = `по общим источникам (${hits} совпад.)`;
      }
    }
  }

  if (!course) return undefined;

  let unit: Unit | undefined;
  const slonMatch = /^lsn:slon(?:e)?-(\d+)-/.exec(lesson.id);
  if (course.id === 'crs:slonovedenie' && slonMatch) {
    unit = course.units.find((u) => u.id === `unit:slon-${slonMatch[1]}`);
    if (unit) reason += ` и номеру этапа ${slonMatch[1]}`;
  }

  if (!unit && Array.isArray(lesson.source_ids)) {
    const sids = new Set(lesson.source_ids);
    for (const u of course.units) {
      if (u.lessons.some((l) => (l.source_ids ?? []).some((sid) => sids.has(sid)))) {
        unit = u;
        break;
      }
    }
  }

  return {
    courseId: course.id,
    courseSlug: slugOfCourse(course.id),
    courseTitle: course.title,
    ...(unit ? { unitId: unit.id, unitTitle: unit.title } : {}),
    reason,
  };
}

interface ResolvedPlacementTarget {
  courseId: string;
  unitId: string;
  insertMode: 'after' | 'end';
  afterLessonId?: string;
  createUnitTitle?: string;
  createUnitTitleEn?: string;
  createCourse?: PackageCreateCourse;
  unitSourceIds: string[];
}

function resolvePlacement(
  pkgPath: string,
  rawPlacement: unknown,
  override: CliPlacementOverride,
  coursesById: Map<string, Course>,
  registry: CourseRegistryFile,
  lessonHint: Partial<Lesson> | undefined,
  suggestions: Record<string, PlacementSuggestion>,
  errors: string[],
): ResolvedPlacementTarget | null {
  let pkgPlacement: Partial<PackagePlacement> | undefined;
  if (rawPlacement !== undefined) {
    if (!isPlainObject(rawPlacement)) {
      errors.push(`${pkgPath}: поле "placement" должно быть объектом`);
      return null;
    }
    for (const k of Object.keys(rawPlacement)) {
      if (!PLACEMENT_KEYS.has(k)) errors.push(`${pkgPath}: неизвестное поле в placement: «${k}»`);
    }
    pkgPlacement = rawPlacement as Partial<PackagePlacement>;
  }

  const courseId = override.courseId ?? pkgPlacement?.course_id;
  const unitId = override.unitId ?? pkgPlacement?.unit_id;
  const hasCliPosition = override.end === true || override.afterLessonId !== undefined;
  const afterLessonId = hasCliPosition
    ? override.afterLessonId
    : typeof pkgPlacement?.after_lesson_id === 'string'
      ? pkgPlacement.after_lesson_id
      : undefined;
  const createUnitTitle = override.createUnitTitle ?? pkgPlacement?.create_unit_title;
  const createUnitTitleEn = override.createUnitTitleEn ?? pkgPlacement?.create_unit_title_en;
  const createCourse: PackageCreateCourse | undefined = override.createCourseTitle
    ? {
        title: override.createCourseTitle,
        ...(override.createCourseTitleEn ? { title_en: override.createCourseTitleEn } : {}),
        ...(override.biome ? { biome: override.biome } : {}),
        ...(override.level ? { level: override.level } : {}),
        ...(override.discipline ? { discipline: override.discipline } : {}),
      }
    : pkgPlacement?.create_course;

  if (pkgPlacement?.unit_source_ids !== undefined && !Array.isArray(pkgPlacement.unit_source_ids)) {
    errors.push(`${pkgPath}: поле placement.unit_source_ids должно быть массивом строк (src:...)`);
    return null;
  }
  const rawUnitSources = [
    ...(Array.isArray(pkgPlacement?.unit_source_ids) ? pkgPlacement.unit_source_ids : []),
    ...(override.unitSourceIds ?? []),
  ];
  const unitSourceIds: string[] = [];
  for (const sid of rawUnitSources) {
    if (typeof sid !== 'string' || !ID_RE.test(sid) || !sid.startsWith('src:')) {
      errors.push(`${pkgPath}: некорректный unit source_id «${String(sid)}» (ожидается src:...)`);
      return null;
    }
    if (!unitSourceIds.includes(sid)) unitSourceIds.push(sid);
  }

  const isEnd = hasCliPosition ? override.end === true : pkgPlacement?.position === 'end' || Boolean(createUnitTitle || createCourse);

  if (override.end === true && override.afterLessonId) {
    errors.push(`${pkgPath}: нельзя одновременно указать "after_lesson_id" (--after) и "position": "end" (--end)`);
    return null;
  }
  if (!hasCliPosition && pkgPlacement?.position === 'end' && afterLessonId) {
    errors.push(`${pkgPath}: нельзя одновременно указать "after_lesson_id" (--after) и "position": "end" (--end)`);
    return null;
  }
  if (pkgPlacement?.position !== undefined && pkgPlacement.position !== 'end') {
    errors.push(`${pkgPath}: placement.position может быть только "end" (получено «${String(pkgPlacement.position)}»)`);
    return null;
  }

  const missing: string[] = [];
  if (!courseId || typeof courseId !== 'string') missing.push('course_id (--course)');
  if (!unitId || typeof unitId !== 'string') missing.push('unit_id (--unit)');
  if (!isEnd && (!afterLessonId || typeof afterLessonId !== 'string')) {
    missing.push('after_lesson_id (--after <lsn:...>) или position: "end" (--end)');
  }

  if (missing.length > 0) {
    const sug = suggestPlacement(lessonHint, [...coursesById.values()]);
    if (sug) suggestions[pkgPath] = sug;
    const sugLine = sug
      ? `\nПредложение: --course ${sug.courseId}${sug.unitId ? ` --unit ${sug.unitId}` : ' --unit <unit:...> --create-unit "Название"'} --end (${sug.reason}).`
      : '\nЛибо создайте новый курс: --course crs:<slug> --create-course "Название" --biome savanna --unit unit:<slug>-1 --create-unit "Раздел 1" --end.';
    errors.push(
      `${pkgPath}: не указано место вставки (${missing.join(', ')}).${sugLine}\n${formatAllCoursesHint([...coursesById.values()], registry)}`,
    );
    return null;
  }

  if (!ID_RE.test(courseId!) || !courseId!.startsWith('crs:')) {
    errors.push(`${pkgPath}: некорректный course_id «${courseId}» (ожидается crs:...)`);
    return null;
  }
  if (!ID_RE.test(unitId!) || !unitId!.startsWith('unit:')) {
    errors.push(`${pkgPath}: некорректный unit_id «${unitId}» (ожидается unit:...)`);
    return null;
  }

  const regEntry = findRegistryCourse(registry, courseId);
  if (regEntry?.allow_ingest === false) {
    errors.push(`${pkgPath}: курс «${courseId}» закрыт для автоматического импорта (allow_ingest: false)`);
    return null;
  }

  const existingCourse = coursesById.get(courseId!);
  if (!existingCourse) {
    if (!createCourse || !createCourse.title?.trim()) {
      errors.push(
        `${pkgPath}: курс «${courseId}» не найден. Чтобы создать и зарегистрировать новый курс, передайте --create-course "Название" [--biome savanna|jungle] --create-unit "Название раздела".\n${formatAllCoursesHint([...coursesById.values()], registry)}`,
      );
      return null;
    }
    if (!createUnitTitle || !createUnitTitle.trim()) {
      errors.push(`${pkgPath}: для нового курса «${courseId}» укажите название первого раздела (--create-unit "Название раздела")`);
      return null;
    }
    return {
      courseId: courseId!,
      unitId: unitId!,
      insertMode: 'end',
      createUnitTitle: createUnitTitle.trim(),
      ...(createUnitTitleEn ? { createUnitTitleEn } : {}),
      createCourse,
      unitSourceIds,
    };
  }

  const existingUnit = existingCourse.units.find((u) => u.id === unitId);
  if (!existingUnit) {
    if (!createUnitTitle || !createUnitTitle.trim()) {
      errors.push(
        `${pkgPath}: раздел «${unitId}» не найден в курсе «${courseId}». Чтобы создать новый раздел, добавьте --create-unit "Название раздела".\n${formatCoursePlacementHint(existingCourse)}`,
      );
      return null;
    }
    return {
      courseId: courseId!,
      unitId: unitId!,
      insertMode: 'end',
      createUnitTitle: createUnitTitle.trim(),
      ...(createUnitTitleEn ? { createUnitTitleEn } : {}),
      unitSourceIds,
    };
  }

  if (!isEnd && afterLessonId) {
    const idx = existingUnit.lessons.findIndex((l) => l.id === afterLessonId);
    if (idx === -1) {
      const available = existingUnit.lessons.map((l) => l.id).join(', ') || '(раздел пуст)';
      errors.push(`${pkgPath}: урок «${afterLessonId}» не найден в разделе «${unitId}». Уроки раздела: ${available}`);
      return null;
    }
  }

  return {
    courseId: courseId!,
    unitId: unitId!,
    insertMode: isEnd ? 'end' : 'after',
    ...(afterLessonId ? { afterLessonId } : {}),
    unitSourceIds,
  };
}

function validateFindingTargetsImported(finding: Finding, importedIds: Set<string>): boolean {
  if (importedIds.has(finding.where)) return true;
  for (const id of importedIds) {
    if (finding.where.includes(id) || finding.message.includes(id)) return true;
  }
  return false;
}

export function planContentImport(
  baseSet: ContentSet,
  inputs: InboxPackageInput[],
  override: CliPlacementOverride,
  resolveImage: ResolveImageFn,
): ImportPlanResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const suggestions: Record<string, PlacementSuggestion> = {};

  const updatedRegistry = ensureDefaultRegistry(baseSet);
  const workingCourses = new Map<string, Course>();
  for (const c of baseSet.courses) workingCourses.set(c.id, cloneJson(c));

  const workingBanks = new Map<string, BankFile>();
  for (const b of baseSet.banks) workingBanks.set(b.path, cloneJson(b.file));

  const workingTranslations = new Map<string, TranslationFile>();
  for (const t of baseSet.translations ?? []) workingTranslations.set(t.path, cloneJson(t.file));

  const courseMeta = new Map<
    string,
    {
      courseFile: string;
      bankPath: string;
      translationPath: string;
      createdCourse: boolean;
      registryEntry: CourseRegistryEntry;
      courseTitleEn?: string;
    }
  >();

  const getOrInitCourseState = (
    courseId: string,
    createCourse?: PackageCreateCourse,
  ): {
    course: Course;
    bank: BankFile;
    trFile: TranslationFile;
    meta: NonNullable<ReturnType<typeof courseMeta.get>>;
  } => {
    const existingMeta = courseMeta.get(courseId);
    if (existingMeta) {
      return {
        course: workingCourses.get(courseId)!,
        bank: workingBanks.get(existingMeta.bankPath)!,
        trFile: workingTranslations.get(existingMeta.translationPath)!,
        meta: existingMeta,
      };
    }

    const reg = findRegistryCourse(updatedRegistry, courseId);
    const defaults = defaultCourseFiles(courseId);
    let entry: CourseRegistryEntry;
    let createdCourse = false;

    if (reg) {
      entry = reg;
    } else {
      createdCourse = true;
      const biome: BiomeTemplate = createCourse?.biome ?? 'savanna';
      const level: Course['level'] = createCourse?.level ?? 'beginner';
      const maxOrder = updatedRegistry.courses.reduce((m, c) => (c.order < 90 && c.order > m ? c.order : m), 2);
      entry = {
        id: courseId,
        slug: defaults.slug,
        title: createCourse!.title.trim(),
        ...(createCourse?.discipline ? { discipline: createCourse.discipline } : {}),
        level,
        order: maxOrder + 1,
        biome,
        stage: 'custom_draft',
        course_file: defaults.course_file,
        bank_file: defaults.bank_file,
        i18n_en_file: defaults.i18n_en_file,
        img_dir: defaults.img_dir,
        allow_ingest: true,
      };
      updatedRegistry.courses.push(entry);
    }

    let course = workingCourses.get(courseId);
    if (!course) {
      course = {
        id: courseId,
        title: createCourse!.title.trim(),
        ...(createCourse?.subtitle ? { subtitle: createCourse.subtitle.trim() } : {}),
        ...(createCourse?.discipline ? { discipline: createCourse.discipline.trim() } : {}),
        level: entry.level,
        sources: [],
        units: [],
        review: { status: 'draft' },
      };
      workingCourses.set(courseId, course);
    }

    let bank = workingBanks.get(entry.bank_file);
    if (!bank) {
      bank = { schema: SCHEMA_VERSION, exercises: [], terms: [] };
      workingBanks.set(entry.bank_file, bank);
    }

    let trFile = workingTranslations.get(entry.i18n_en_file);
    if (!trFile) {
      trFile = { schema: 'slonolingo.i18n/1', lang: 'en', entries: [] };
      workingTranslations.set(entry.i18n_en_file, trFile);
    }

    if (createdCourse && createCourse?.title_en?.trim()) {
      const courseTitleHash = hashText(sourceText(course));
      trFile.entries.push({
        id: course.id,
        src_hash: courseTitleHash,
        review: { status: 'draft' },
        text: {
          kind: 'course',
          title: createCourse.title_en.trim(),
        },
      });
    }

    const meta = {
      courseFile: entry.course_file,
      bankPath: entry.bank_file,
      translationPath: entry.i18n_en_file,
      createdCourse,
      registryEntry: entry,
      ...(createCourse?.title_en ? { courseTitleEn: createCourse.title_en.trim() } : {}),
    };
    courseMeta.set(courseId, meta);
    return { course, bank, trFile, meta };
  };

  const sourceIds = new Set(baseSet.sources.map((s) => s.id));
  const { entityIds, legacyIds, aliasIds, translationIds } = collectExistingIds(baseSet);
  const claimedImageTargets = new Map<string, string>();
  const importedEntityIds = new Set<string>();
  const touchedCourseIds = new Set<string>();
  const plannedPackages: PlannedPackageImport[] = [];

  if (inputs.length === 0) {
    errors.push(`Во входящей папке (${DEFAULT_INBOX_DIR}/) не найдено ни одного JSON-пакета для импорта.`);
  }

  for (const { packagePath, raw } of inputs) {
    const pkgWarnings: string[] = [];
    const pkgErrorsBefore = errors.length;

    if (!isPlainObject(raw)) {
      errors.push(`${packagePath}: корень JSON должен быть объектом { lesson, exercises, translations? }`);
      continue;
    }
    for (const k of Object.keys(raw)) {
      if (!TOP_KEYS.has(k)) errors.push(`${packagePath}: неизвестный ключ верхнего уровня «${k}»`);
    }

    const lessonHint = isPlainObject(raw.lesson) ? (raw.lesson as Partial<Lesson>) : undefined;
    const placement = resolvePlacement(
      packagePath,
      raw.placement,
      override,
      workingCourses,
      updatedRegistry,
      lessonHint,
      suggestions,
      errors,
    );

    if (!isPlainObject(raw.lesson)) {
      errors.push(`${packagePath}: отсутствует объект "lesson"`);
      continue;
    }
    if (!Array.isArray(raw.exercises)) {
      errors.push(`${packagePath}: отсутствует массив "exercises"`);
      continue;
    }
    if (raw.terms !== undefined && !Array.isArray(raw.terms)) {
      errors.push(`${packagePath}: поле "terms" должно быть массивом`);
      continue;
    }
    if (raw.translations !== undefined && !Array.isArray(raw.translations)) {
      errors.push(`${packagePath}: поле "translations" должно быть массивом`);
      continue;
    }

    const lesson = cloneJson(raw.lesson) as unknown as Lesson;
    const exercises = cloneJson(raw.exercises) as unknown as Exercise[];
    const terms = cloneJson(raw.terms ?? []) as unknown as Term[];
    const rawTranslations = cloneJson(raw.translations ?? []) as unknown as IncomingTranslation[];

    if (typeof lesson.id !== 'string' || !lesson.id.startsWith('lsn:') || !ID_RE.test(lesson.id)) {
      errors.push(`${packagePath}: некорректный lesson.id «${String((lesson as { id?: unknown }).id)}» (ожидается lsn:...)`);
      continue;
    }
    if (typeof lesson.title !== 'string' || !lesson.title.trim()) {
      errors.push(`${packagePath}: у урока «${lesson.id}» отсутствует название (title)`);
    }
    if (!Array.isArray(lesson.exercise_ids)) {
      errors.push(`${packagePath}: у урока «${lesson.id}» отсутствует массив exercise_ids`);
      continue;
    }

    if (entityIds.has(lesson.id) || aliasIds.has(lesson.id)) {
      errors.push(`${packagePath}: конфликт ID урока «${lesson.id}» — такой ID уже существует в проекте (или архивирован в id-aliases)`);
    }
    entityIds.add(lesson.id);
    importedEntityIds.add(lesson.id);

    lesson.review = ensureDraftReview(lesson.review, `${packagePath} (${lesson.id})`, pkgWarnings);
    if (lesson.origin === undefined) lesson.origin = 'notebooklm';

    const pkgExerciseMap = new Map<string, Exercise>();
    for (let i = 0; i < exercises.length; i++) {
      const ex = exercises[i]!;
      if (!isPlainObject(ex)) {
        errors.push(`${packagePath}: exercises[${i}] должен быть объектом`);
        continue;
      }
      if (typeof ex.id !== 'string' || !ex.id.startsWith('ex:') || !ID_RE.test(ex.id)) {
        errors.push(`${packagePath}: некорректный ID упражнения «${String((ex as { id?: unknown }).id)}» (ожидается ex:...)`);
        continue;
      }
      if (entityIds.has(ex.id) || aliasIds.has(ex.id)) {
        errors.push(`${packagePath}: конфликт ID упражнения «${ex.id}» — такой ID уже существует или повторяется`);
      }
      if (pkgExerciseMap.has(ex.id)) {
        errors.push(`${packagePath}: дублирующееся упражнение «${ex.id}» внутри пакета`);
      }
      entityIds.add(ex.id);
      importedEntityIds.add(ex.id);
      pkgExerciseMap.set(ex.id, ex);

      for (const lid of ex.legacy_ids ?? []) {
        if (legacyIds.has(lid)) errors.push(`${packagePath}: конфликт legacy_id «${lid}» у «${ex.id}»`);
        legacyIds.add(lid);
      }
      ex.review = ensureDraftReview(ex.review, `${packagePath} (${ex.id})`, pkgWarnings);
      for (const ref of ex.source_refs ?? []) {
        if (!sourceIds.has(ref.source_id)) {
          errors.push(`${packagePath}: у «${ex.id}» указан несуществующий source_id «${ref.source_id}» (сначала добавьте источник в content/sources.json)`);
        }
      }
    }

    const pkgTermMap = new Map<string, Term>();
    for (let i = 0; i < terms.length; i++) {
      const tm = terms[i]!;
      if (!isPlainObject(tm)) {
        errors.push(`${packagePath}: terms[${i}] должен быть объектом`);
        continue;
      }
      if (typeof tm.id !== 'string' || !tm.id.startsWith('tm:') || !ID_RE.test(tm.id)) {
        errors.push(`${packagePath}: некорректный ID термина «${String((tm as { id?: unknown }).id)}» (ожидается tm:...)`);
        continue;
      }
      if (entityIds.has(tm.id) || aliasIds.has(tm.id)) {
        errors.push(`${packagePath}: конфликт ID термина «${tm.id}» — такой ID уже существует или повторяется`);
      }
      if (pkgTermMap.has(tm.id)) {
        errors.push(`${packagePath}: дублирующийся термин «${tm.id}» внутри пакета`);
      }
      entityIds.add(tm.id);
      importedEntityIds.add(tm.id);
      pkgTermMap.set(tm.id, tm);

      for (const lid of tm.legacy_ids ?? []) {
        if (legacyIds.has(lid)) errors.push(`${packagePath}: конфликт legacy_id «${lid}» у «${tm.id}»`);
        legacyIds.add(lid);
      }
      tm.review = ensureDraftReview(tm.review, `${packagePath} (${tm.id})`, pkgWarnings);
      for (const ref of tm.source_refs ?? []) {
        if (!sourceIds.has(ref.source_id)) {
          errors.push(`${packagePath}: у «${tm.id}» указан несуществующий source_id «${ref.source_id}» (сначала добавьте источник в content/sources.json)`);
        }
      }
    }

    const seenExInLesson = new Set<string>();
    for (const exId of lesson.exercise_ids) {
      if (seenExInLesson.has(exId)) errors.push(`${packagePath}: в lesson.exercise_ids повторяется «${exId}»`);
      seenExInLesson.add(exId);
      if (!pkgExerciseMap.has(exId)) {
        errors.push(`${packagePath}: в lesson.exercise_ids указано упражнение «${exId}», но его нет в массиве exercises пакета`);
      }
    }
    for (const exId of pkgExerciseMap.keys()) {
      if (!seenExInLesson.has(exId)) {
        errors.push(`${packagePath}: упражнение «${exId}» есть в массиве exercises, но не перечислено в lesson.exercise_ids`);
      }
    }

    const seenTermInLesson = new Set<string>();
    for (const tmId of lesson.term_ids ?? []) {
      if (seenTermInLesson.has(tmId)) errors.push(`${packagePath}: в lesson.term_ids повторяется «${tmId}»`);
      seenTermInLesson.add(tmId);
      if (!pkgTermMap.has(tmId)) {
        errors.push(`${packagePath}: в lesson.term_ids указан термин «${tmId}», но его нет в массиве terms пакета`);
      }
    }
    for (const tmId of pkgTermMap.keys()) {
      if (!seenTermInLesson.has(tmId)) {
        errors.push(`${packagePath}: термин «${tmId}» есть в массиве terms, но не перечислен в lesson.term_ids`);
      }
    }

    for (const sid of lesson.source_ids ?? []) {
      if (!sourceIds.has(sid)) {
        errors.push(`${packagePath}: у урока «${lesson.id}» указан несуществующий source_id «${sid}» (сначала добавьте источник в content/sources.json)`);
      }
    }
    for (const sid of placement?.unitSourceIds ?? []) {
      if (!sourceIds.has(sid)) {
        errors.push(`${packagePath}: у раздела «${placement?.unitId}» указан несуществующий unit source_id «${sid}» (сначала добавьте источник в content/sources.json)`);
      }
    }

    const targetCourseSlug = placement ? slugOfCourse(placement.courseId) : 'slonovedenie';

    const plannedImages: PlannedImageCopy[] = [];
    const handleImage = (rawFile: unknown, context: string): string | null => {
      if (typeof rawFile !== 'string' || !rawFile.trim()) {
        errors.push(`${packagePath}: ${context}: пустой путь к изображению (file)`);
        return null;
      }
      const res = resolveImage(packagePath, targetCourseSlug, lesson.id, rawFile);
      if (res.ok === false) {
        errors.push(`${packagePath}: ${context}: ${res.error}`);
        return null;
      }
      const { targetFile, action, sourcePath, inboxRelPath } = res.value;
      if (action === 'copy') {
        const prev = claimedImageTargets.get(targetFile);
        if (prev && prev !== sourcePath) {
          errors.push(`${packagePath}: ${context}: конфликт целевого пути изображения «public/${targetFile}» внутри импорта (уже занят «${prev}»)`);
          return null;
        }
        claimedImageTargets.set(targetFile, sourcePath ?? rawFile);
      }
      plannedImages.push({
        packagePath,
        lessonId: lesson.id,
        rawFile,
        targetFile,
        action,
        ...(sourcePath ? { sourcePath } : {}),
        ...(inboxRelPath ? { inboxRelPath } : {}),
      });
      return targetFile;
    };

    for (let ci = 0; ci < (lesson.intro_cards ?? []).length; ci++) {
      const card = lesson.intro_cards![ci]!;
      for (let ii = 0; ii < (card.images ?? []).length; ii++) {
        const img = card.images![ii]!;
        if (typeof img.caption !== 'string' || !img.caption.trim()) {
          errors.push(`${packagePath}: intro_cards[${ci}].images[${ii}]: отсутствует подпись (caption)`);
        }
        const resolved = handleImage(img.file, `intro_cards[${ci}].images[${ii}]`);
        if (resolved) img.file = resolved;
      }
    }

    for (const ex of exercises) {
      if (ex.type === 'sort') {
        for (let sci = 0; sci < (ex.cards ?? []).length; sci++) {
          const card = ex.cards[sci]!;
          if (card.image) {
            if (typeof card.image.alt !== 'string' || !card.image.alt.trim()) {
              errors.push(`${packagePath}: ${ex.id} cards[${sci}].image: отсутствует alt`);
            }
            const resolved = handleImage(card.image.file, `${ex.id} cards[${sci}].image`);
            if (resolved) card.image.file = resolved;
          }
        }
      }
    }

    const pkgTranslatables = new Map<string, Lesson | Exercise | Term>();
    pkgTranslatables.set(lesson.id, lesson);
    for (const ex of exercises) pkgTranslatables.set(ex.id, ex);
    for (const tm of terms) pkgTranslatables.set(tm.id, tm);

    const stampedTranslations: TranslationEntry[] = [];
    const seenTrInPkg = new Set<string>();
    if (rawTranslations.length === 0) {
      pkgWarnings.push(`${packagePath}: переводы (translations) не приложены — урок будет показан на русском`);
    }
    for (let ti = 0; ti < rawTranslations.length; ti++) {
      const tr = rawTranslations[ti]!;
      if (!isPlainObject(tr) || typeof tr.id !== 'string') {
        errors.push(`${packagePath}: translations[${ti}] должен быть объектом с полем id`);
        continue;
      }
      if (seenTrInPkg.has(tr.id)) {
        errors.push(`${packagePath}: дублирующийся перевод для «${tr.id}» внутри пакета`);
        continue;
      }
      seenTrInPkg.add(tr.id);

      const targetEntity = pkgTranslatables.get(tr.id);
      if (!targetEntity) {
        errors.push(`${packagePath}: перевод «${tr.id}» не относится ни к уроку, ни к упражнениям/терминам этого пакета`);
        continue;
      }
      if (translationIds.has(`en:${tr.id}`)) {
        errors.push(`${packagePath}: конфликт перевода — запись «en:${tr.id}» уже существует в content/i18n/en/`);
        continue;
      }
      translationIds.add(`en:${tr.id}`);

      if (!isPlainObject(tr.text)) {
        errors.push(`${packagePath}: у перевода «${tr.id}» отсутствует объект text`);
        continue;
      }

      const expectedHash = hashText(sourceText(targetEntity));
      if (typeof tr.src_hash === 'string' && tr.src_hash.trim().length > 0) {
        if (tr.src_hash !== expectedHash) {
          errors.push(
            `${packagePath}: у перевода «${tr.id}» указан src_hash «${tr.src_hash}», не совпадающий с русским текстом в пакете («${expectedHash}») — перевод оказался бы устаревшим`,
          );
          continue;
        }
      }

      stampedTranslations.push({
        id: tr.id,
        src_hash: expectedHash,
        review: ensureDraftReview(tr.review, `${packagePath} (translation ${tr.id})`, pkgWarnings),
        text: tr.text,
      });
    }

    if (!placement || errors.length > pkgErrorsBefore) {
      warnings.push(...pkgWarnings);
      continue;
    }

    const { course, bank, trFile, meta } = getOrInitCourseState(placement.courseId, placement.createCourse);
    touchedCourseIds.add(course.id);

    let targetUnit = course.units.find((u) => u.id === placement.unitId);
    let createdUnit = false;
    if (!targetUnit) {
      if (entityIds.has(placement.unitId) || aliasIds.has(placement.unitId)) {
        errors.push(`${packagePath}: ID нового раздела «${placement.unitId}» конфликтует с существующим ID`);
        warnings.push(...pkgWarnings);
        continue;
      }
      entityIds.add(placement.unitId);
      importedEntityIds.add(placement.unitId);
      targetUnit = {
        id: placement.unitId,
        title: placement.createUnitTitle!,
        lessons: [],
      };
      course.units.push(targetUnit);
      createdUnit = true;
      if (placement.createUnitTitleEn?.trim()) {
        trFile.entries.push({
          id: targetUnit.id,
          src_hash: hashText(sourceText(targetUnit)),
          review: { status: 'draft' },
          text: { kind: 'unit', title: placement.createUnitTitleEn.trim() },
        });
      }
    }

    const addedUnitSources: string[] = [];
    if (placement.unitSourceIds.length > 0) {
      const curUnitSources = new Set(targetUnit.source_ids ?? []);
      const merged = [...(targetUnit.source_ids ?? [])];
      for (const sid of placement.unitSourceIds) {
        if (!curUnitSources.has(sid)) {
          curUnitSources.add(sid);
          merged.push(sid);
          addedUnitSources.push(sid);
        }
      }
      if (merged.length > 0) targetUnit.source_ids = merged;
    }

    const addedCourseSources: string[] = [];
    const existingCourseSources = new Set(course.sources.map((s) => s.source_id));
    for (const sid of lesson.source_ids ?? []) {
      if (!existingCourseSources.has(sid)) {
        existingCourseSources.add(sid);
        addedCourseSources.push(sid);
        course.sources.push({ source_id: sid, role: 'required' });
      }
    }

    const insertIndex = placement.insertMode === 'end'
      ? targetUnit.lessons.length
      : targetUnit.lessons.findIndex((l) => l.id === placement.afterLessonId) + 1;

    targetUnit.lessons.splice(insertIndex, 0, lesson);
    bank.exercises.push(...exercises);
    if (terms.length > 0) bank.terms.push(...terms);
    trFile.entries.push(...stampedTranslations);

    warnings.push(...pkgWarnings);
    plannedPackages.push({
      packagePath,
      courseId: course.id,
      courseSlug: meta.registryEntry.slug,
      courseTitle: course.title,
      courseFile: meta.courseFile,
      bankPath: meta.bankPath,
      translationPath: meta.translationPath,
      createdCourse: meta.createdCourse,
      createdUnit,
      biome: meta.registryEntry.biome,
      unitId: targetUnit.id,
      unitTitle: targetUnit.title,
      insertMode: placement.insertMode,
      ...(placement.afterLessonId ? { afterLessonId: placement.afterLessonId } : {}),
      insertIndex,
      lesson,
      exercises,
      terms,
      translations: stampedTranslations,
      addedCourseSources,
      addedUnitSources,
      images: plannedImages,
      warnings: pkgWarnings,
    });
  }

  const mergedSet: ContentSet = {
    sources: baseSet.sources,
    idMap: baseSet.idMap,
    ...(baseSet.aliases ? { aliases: baseSet.aliases } : {}),
    courseRegistry: updatedRegistry,
    courses: [...workingCourses.values()],
    banks: [...workingBanks.entries()].map(([path, file]) => ({ path, file })),
    translations: [...workingTranslations.entries()].map(([path, file]) => ({ path, file })),
  };

  if (plannedPackages.length > 0) {
    const contentFindings = validateContent(mergedSet);
    for (const f of contentFindings) {
      if (f.severity === 'error' && (validateFindingTargetsImported(f, importedEntityIds) || [...touchedCourseIds].some((id) => f.where.includes(id)))) {
        errors.push(`Проверка содержимого [${f.code}] ${f.where}: ${f.message}`);
      } else if (f.severity === 'warning' && validateFindingTargetsImported(f, importedEntityIds)) {
        warnings.push(`Предупреждение содержимого [${f.code}] ${f.where}: ${f.message}`);
      }
    }

    const i18nFindings = validateTranslations(
      mergedSet,
      (mergedSet.translations ?? []).map((t) => t.file),
    );
    for (const f of i18nFindings) {
      const targetsImported = [...importedEntityIds].some((id) => f.where === `en:${id}` || f.where.includes(id));
      if (!targetsImported) continue;
      if (f.severity === 'error' || f.code === 'i18n_stale') {
        errors.push(`Проверка перевода [${f.code}] ${f.where}: ${f.message}`);
      } else {
        warnings.push(`Предупреждение перевода [${f.code}] ${f.where}: ${f.message}`);
      }
    }

    const allTranslatables = translatables(mergedSet);
    for (const pkg of plannedPackages) {
      for (const tr of pkg.translations) {
        const orig = allTranslatables.get(tr.id);
        if (!orig || hashText(sourceText(orig)) !== tr.src_hash) {
          errors.push(`${pkg.packagePath}: src_hash перевода «${tr.id}» не прошёл финальную сверку с оригиналом`);
        }
      }
    }
  }

  const coursePlans: CourseWritePlan[] = [...touchedCourseIds].map((cid) => {
    const m = courseMeta.get(cid)!;
    return {
      courseId: cid,
      slug: m.registryEntry.slug,
      courseFile: m.courseFile,
      bankPath: m.bankPath,
      translationPath: m.translationPath,
      updatedCourse: workingCourses.get(cid)!,
      updatedBank: workingBanks.get(m.bankPath)!,
      updatedTranslationFile: workingTranslations.get(m.translationPath)!,
      createdCourse: m.createdCourse,
      registryEntry: m.registryEntry,
      ...(m.courseTitleEn ? { courseTitleEn: m.courseTitleEn } : {}),
    };
  });

  const primary = coursePlans[0] ?? {
    updatedCourse: workingCourses.get(SUPPORTED_IMPORT_COURSE_ID) ?? [...workingCourses.values()][0]!,
    updatedBank: workingBanks.get(CURATED_BANK_PATH) ?? { schema: SCHEMA_VERSION, exercises: [], terms: [] },
    updatedTranslationFile: workingTranslations.get(EN_SLON_TRANSLATION_PATH) ?? { schema: 'slonolingo.i18n/1', lang: 'en', entries: [] },
  };

  return {
    ok: errors.length === 0 && plannedPackages.length > 0,
    errors,
    warnings,
    suggestions,
    packages: plannedPackages,
    coursePlans,
    updatedRegistry,
    updatedCourse: primary.updatedCourse,
    updatedBank: primary.updatedBank,
    updatedTranslationFile: primary.updatedTranslationFile,
    mergedSet,
  };
}
