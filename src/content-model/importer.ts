/**
 * Планировщик и валидатор импорта учебных пакетов NotebookLM в курс `crs:slonovedenie`.
 * Чистая логика без обращения к диску: проверка структуры, уникальности ID, источников,
 * связей, переводов (`src_hash`), изображений и слияния с текущим `ContentSet`.
 */
import { hashText, sourceText, translatables, validateTranslations, type TranslationEntry, type TranslationFile } from './i18n';
import { allExercises, allTerms, validateContent, type Finding } from './validate';
import type { BankFile, ContentSet, Course, Exercise, Lesson, Review, Term } from './types';

export const SUPPORTED_IMPORT_COURSE_ID = 'crs:slonovedenie';
export const CURATED_BANK_PATH = 'bank/slonovedenie/_curated.json';
export const EN_SLON_TRANSLATION_PATH = 'i18n/en/slonovedenie.json';

const ID_RE = /^(src|ex|tm|crs|unit|lsn):[A-Za-z0-9._:/#-]+$/;
const TOP_KEYS = new Set(['placement', 'lesson', 'exercises', 'terms', 'translations']);
const PLACEMENT_KEYS = new Set(['course_id', 'unit_id', 'after_lesson_id', 'position']);

export interface PackagePlacement {
  course_id: string;
  unit_id: string;
  after_lesson_id?: string | null;
  position?: 'end';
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
}

export interface InboxPackageInput {
  /** Путь к файлу пакета относительно `content-inbox/` (для отчётов и поиска картинок). */
  packagePath: string;
  raw: unknown;
}

export interface ImageCheckResult {
  /** Путь внутри `public/` (например `img/slonovedenie/slon-1-8/pic.jpg`). */
  targetFile: string;
  action: 'copy' | 'reuse_existing';
  /** Путь к исходнику в `content-inbox/` при `action === 'copy'`. */
  sourcePath?: string;
  /** Относительный путь исходника от `content-inbox/` для отчёта. */
  inboxRelPath?: string;
}

export type ResolveImageFn = (
  packagePath: string,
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
  images: PlannedImageCopy[];
  warnings: string[];
}

export interface ImportPlanResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  packages: PlannedPackageImport[];
  /** Обновлённые структуры (для записи в `--apply` и повторной проверки). */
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

function ensureDraftReview(review: Review | undefined, label: string, warnings: string[]): Review {
  if (!review) return { status: 'draft' };
  if (review.status !== 'draft') {
    warnings.push(`${label}: входящий статус «${review.status}» принудительно заменён на «draft» (автоматическое присвоение verified запрещено)`);
  }
  return { ...cloneJson(review), status: 'draft' };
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

function resolvePlacement(
  pkgPath: string,
  rawPlacement: unknown,
  override: CliPlacementOverride,
  course: Course,
  errors: string[],
): {
  courseId: string;
  unitId: string;
  insertMode: 'after' | 'end';
  afterLessonId?: string;
} | null {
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
    : (typeof pkgPlacement?.after_lesson_id === 'string' ? pkgPlacement.after_lesson_id : undefined);
  const isEnd = hasCliPosition
    ? override.end === true
    : (pkgPlacement?.position === 'end');

  const missing: string[] = [];
  if (!courseId || typeof courseId !== 'string') missing.push('course_id (--course)');
  if (!unitId || typeof unitId !== 'string') missing.push('unit_id (--unit)');
  if (!isEnd && (!afterLessonId || typeof afterLessonId !== 'string')) {
    missing.push('after_lesson_id (--after <lsn:...>) или position: "end" (--end)');
  }
  if (isEnd && afterLessonId) {
    errors.push(`${pkgPath}: нельзя одновременно указать "after_lesson_id" (--after) и "position": "end" (--end)`);
    return null;
  }
  if (pkgPlacement?.position !== undefined && pkgPlacement.position !== 'end') {
    errors.push(`${pkgPath}: placement.position может быть только "end" (получено «${String(pkgPlacement.position)}»)`);
    return null;
  }

  if (missing.length > 0) {
    errors.push(
      `${pkgPath}: не указано место вставки (${missing.join(', ')}). Автоматическое угадывание раздела отключено.\n${formatCoursePlacementHint(course)}`,
    );
    return null;
  }

  if (courseId !== SUPPORTED_IMPORT_COURSE_ID) {
    errors.push(`${pkgPath}: на первом этапе поддерживается импорт только в курс «${SUPPORTED_IMPORT_COURSE_ID}» (указано «${courseId}»)`);
    return null;
  }

  const unit = course.units.find((u) => u.id === unitId);
  if (!unit) {
    errors.push(`${pkgPath}: раздел «${unitId}» не найден в курсе «${courseId}».\n${formatCoursePlacementHint(course)}`);
    return null;
  }

  if (!isEnd && afterLessonId) {
    const idx = unit.lessons.findIndex((l) => l.id === afterLessonId);
    if (idx === -1) {
      const available = unit.lessons.map((l) => l.id).join(', ') || '(раздел пуст)';
      errors.push(`${pkgPath}: урок «${afterLessonId}» не найден в разделе «${unitId}». Уроки раздела: ${available}`);
      return null;
    }
  }

  return {
    courseId: courseId!,
    unitId: unitId!,
    insertMode: isEnd ? 'end' : 'after',
    ...(afterLessonId ? { afterLessonId } : {}),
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

  const baseCourse = baseSet.courses.find((c) => c.id === SUPPORTED_IMPORT_COURSE_ID);
  if (!baseCourse) {
    throw new Error(`В content/ не найден основной курс «${SUPPORTED_IMPORT_COURSE_ID}»`);
  }
  const baseBankEntry = baseSet.banks.find((b) => b.path === CURATED_BANK_PATH);
  if (!baseBankEntry) {
    throw new Error(`В content/ не найден банк «${CURATED_BANK_PATH}»`);
  }
  const baseTrEntry = (baseSet.translations ?? []).find((t) => t.path === EN_SLON_TRANSLATION_PATH);
  if (!baseTrEntry) {
    throw new Error(`В content/ не найден файл переводов «${EN_SLON_TRANSLATION_PATH}»`);
  }

  const updatedCourse = cloneJson(baseCourse);
  const updatedBank = cloneJson(baseBankEntry.file);
  const updatedTranslationFile = cloneJson(baseTrEntry.file);

  const sourceIds = new Set(baseSet.sources.map((s) => s.id));
  const { entityIds, legacyIds, aliasIds, translationIds } = collectExistingIds(baseSet);
  const claimedImageTargets = new Map<string, string>(); // targetFile -> sourcePath/pkg
  const importedEntityIds = new Set<string>();
  const plannedPackages: PlannedPackageImport[] = [];

  if (inputs.length === 0) {
    errors.push('В папке content-inbox/ не найдено ни одного JSON-пакета для импорта.');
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

    const placement = resolvePlacement(packagePath, raw.placement, override, updatedCourse, errors);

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

    // Проверка уникальности ID урока
    if (entityIds.has(lesson.id) || aliasIds.has(lesson.id)) {
      errors.push(`${packagePath}: конфликт ID урока «${lesson.id}» — такой ID уже существует в проекте (или архивирован в id-aliases)`);
    }
    entityIds.add(lesson.id);
    importedEntityIds.add(lesson.id);

    // Статус урока — только draft
    lesson.review = ensureDraftReview(lesson.review, `${packagePath} (${lesson.id})`, pkgWarnings);

    // Проверка упражнений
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
          errors.push(`${packagePath}: у «${ex.id}» указан несуществующий source_id «${ref.source_id}» (нет в content/sources.json)`);
        }
      }
    }

    // Проверка терминов (если есть)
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
          errors.push(`${packagePath}: у «${tm.id}» указан несуществующий source_id «${ref.source_id}» (нет в content/sources.json)`);
        }
      }
    }

    // Соответствие lesson.exercise_ids <-> exercises
    const seenExInLesson = new Set<string>();
    for (const exId of lesson.exercise_ids) {
      if (seenExInLesson.has(exId)) {
        errors.push(`${packagePath}: в lesson.exercise_ids повторяется «${exId}»`);
      }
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

    // Соответствие lesson.term_ids <-> terms
    const seenTermInLesson = new Set<string>();
    for (const tmId of lesson.term_ids ?? []) {
      if (seenTermInLesson.has(tmId)) {
        errors.push(`${packagePath}: в lesson.term_ids повторяется «${tmId}»`);
      }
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

    // Проверка source_ids урока
    const addedCourseSources: string[] = [];
    const existingCourseSources = new Set(updatedCourse.sources.map((s) => s.source_id));
    for (const sid of lesson.source_ids ?? []) {
      if (!sourceIds.has(sid)) {
        errors.push(`${packagePath}: у урока «${lesson.id}» указан несуществующий source_id «${sid}» (нет в content/sources.json)`);
      } else if (!existingCourseSources.has(sid)) {
        existingCourseSources.add(sid);
        addedCourseSources.push(sid);
        updatedCourse.sources.push({ source_id: sid, role: 'required' });
      }
    }

    // Проверка и привязка изображений (intro_cards и sort.cards)
    const plannedImages: PlannedImageCopy[] = [];
    const handleImage = (rawFile: unknown, context: string): string | null => {
      if (typeof rawFile !== 'string' || !rawFile.trim()) {
        errors.push(`${packagePath}: ${context}: пустой путь к изображению (file)`);
        return null;
      }
      const res = resolveImage(packagePath, lesson.id, rawFile);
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

    // Проверка и подготовка переводов (EN)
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

      const entry: TranslationEntry = {
        id: tr.id,
        src_hash: expectedHash,
        review: ensureDraftReview(tr.review, `${packagePath} (translation ${tr.id})`, pkgWarnings),
        text: tr.text,
      };
      stampedTranslations.push(entry);
    }

    if (!placement || errors.length > pkgErrorsBefore) {
      warnings.push(...pkgWarnings);
      continue;
    }

    // Вставка урока в выбранное место курса
    const targetUnit = updatedCourse.units.find((u) => u.id === placement.unitId)!;
    const insertIndex = placement.insertMode === 'end'
      ? targetUnit.lessons.length
      : targetUnit.lessons.findIndex((l) => l.id === placement.afterLessonId) + 1;

    targetUnit.lessons.splice(insertIndex, 0, lesson);
    updatedBank.exercises.push(...exercises);
    if (terms.length > 0) updatedBank.terms.push(...terms);
    updatedTranslationFile.entries.push(...stampedTranslations);

    warnings.push(...pkgWarnings);
    plannedPackages.push({
      packagePath,
      courseId: placement.courseId,
      unitId: placement.unitId,
      unitTitle: targetUnit.title,
      insertMode: placement.insertMode,
      ...(placement.afterLessonId ? { afterLessonId: placement.afterLessonId } : {}),
      insertIndex,
      lesson,
      exercises,
      terms,
      translations: stampedTranslations,
      addedCourseSources,
      images: plannedImages,
      warnings: pkgWarnings,
    });
  }

  // Собираем симулированный ContentSet и прогоняем штатные проверки (validateContent + validateTranslations)
  const mergedSet: ContentSet = {
    sources: baseSet.sources,
    idMap: baseSet.idMap,
    ...(baseSet.aliases ? { aliases: baseSet.aliases } : {}),
    courses: baseSet.courses.map((c) => (c.id === SUPPORTED_IMPORT_COURSE_ID ? updatedCourse : c)),
    banks: baseSet.banks.map((b) => (b.path === CURATED_BANK_PATH ? { path: b.path, file: updatedBank } : b)),
    translations: (baseSet.translations ?? []).map((t) =>
      t.path === EN_SLON_TRANSLATION_PATH ? { path: t.path, file: updatedTranslationFile } : t,
    ),
  };

  if (plannedPackages.length > 0) {
    const contentFindings = validateContent(mergedSet);
    for (const f of contentFindings) {
      if (f.severity === 'error' && (validateFindingTargetsImported(f, importedEntityIds) || f.where.includes(SUPPORTED_IMPORT_COURSE_ID))) {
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

    // Проверка консистентности карты переводов на новом материале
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

  return {
    ok: errors.length === 0 && plannedPackages.length > 0,
    errors,
    warnings,
    packages: plannedPackages,
    updatedCourse,
    updatedBank,
    updatedTranslationFile,
    mergedSet,
  };
}
