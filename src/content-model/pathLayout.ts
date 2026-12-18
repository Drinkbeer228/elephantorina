/**
 * Автоматическая сборка единого учебного пути из файловой структуры `content/path/`.
 * Чистые функции без прямого доступа к диску — вся загрузка с диска живёт в `scripts/content/lib.ts`.
 *
 * Структура папки:
 *   content/path/<NN-slug>/
 *     section.json           — описание раздела (title, subtitle?, order?, level?, review?, sources?)
 *     theme.json             — НЕОБЯЗАТЕЛЬНОЕ оформление (biome?, accent?, backgroundColor?, backgroundImage?, backgroundPosition?, decoration?)
 *     levels/
 *       <NN-slug>.json       — уровень (Unit) и его уроки (встроенные или в подпапке <NN-slug>/*.json)
 *       <NN-slug>/
 *         <NN-lesson>.json   — необязательный формат «один урок = один файл»
 */
import type { BankFile, Course, Exercise, Lesson, Review, Term, Unit } from './types';
import { SCHEMA_VERSION } from './types';

export const PATH_BIOMES = ['savanna', 'jungle', 'neutral'] as const;
export type SectionBiome = (typeof PATH_BIOMES)[number];

/** Необязательная тема оформления раздела. Хранится отдельно от содержания в `theme.json`. */
export interface SectionTheme {
  /** Визуальный шаблон сцены: 'savanna', 'jungle' или 'neutral' (по умолчанию neutral — стандартный фон). */
  biome?: SectionBiome;
  /** Акцентный цвет раздела для узлов и верхней плашки (#hex или CSS-цвет). */
  accent?: string;
  /** Необязательный фоновый цвет раздела (для нейтрального шаблона). */
  backgroundColor?: string;
  /** Необязательный путь к фоновому изображению относительно public/ (например, "img/sections/trunks.jpg"). */
  backgroundImage?: string;
  /** Необязательный background-position (например, "center top"). */
  backgroundPosition?: string;
  /** Необязательное имя декорации (резерв под будущие декоративные слои). */
  decoration?: string;
}

export interface RawSectionFile {
  id?: string;
  title: string;
  subtitle?: string;
  discipline?: string;
  level?: Course['level'];
  order?: number;
  sources?: Course['sources'];
  review?: Review;
}

export interface RawInlineExercise extends Partial<Omit<Exercise, 'type'>> {
  type: Exercise['type'];
  [key: string]: unknown;
}

export interface RawLessonFile extends Partial<Omit<Lesson, 'title' | 'exercise_ids'>> {
  id?: string;
  title: string;
  order?: number;
  exercise_ids?: string[];
  /** Можно положить задания прямо внутрь урока без ручного создания отдельного файла в content/bank/. */
  exercises?: RawInlineExercise[];
  /** Можно положить термины прямо внутрь урока без ручного создания отдельного файла в content/bank/. */
  terms?: Partial<Term>[];
}

export interface RawLevelFile {
  id?: string;
  title: string;
  order?: number;
  library_book_id?: string;
  source_ids?: string[];
  lessons?: RawLessonFile[];
}

export interface DiscoveredLessonInput {
  fileName: string;
  data: RawLessonFile;
}

export interface DiscoveredLevelInput {
  fileName: string;
  data: RawLevelFile;
  /** Дополнительные отдельные файлы уроков из подпапки `levels/<levelName>/*.json`. */
  lessonFiles?: DiscoveredLessonInput[];
}

export interface DiscoveredSectionInput {
  dirName: string;
  section: RawSectionFile;
  theme?: SectionTheme;
  levels: DiscoveredLevelInput[];
}

/** Извлекает числовой префикс порядка и чистый slug из имени файла или папки (например, `03-trunks.json` -> `{ order: 3, slug: 'trunks' }`). */
export function parseOrderedName(name: string): { order: number | undefined; slug: string } {
  const base = name.replace(/\.json$/i, '');
  const m = /^(\d+)[-_](.+)$/.exec(base);
  if (m) return { order: Number(m[1]), slug: m[2]! };
  return { order: undefined, slug: base };
}

/** Сравнивает два именованных элемента: сначала явный `order`, затем числовой префикс файла/папки, затем имя. */
export function compareOrdered(
  a: { explicitOrder?: number; name: string },
  b: { explicitOrder?: number; name: string },
): number {
  const pa = parseOrderedName(a.name);
  const pb = parseOrderedName(b.name);
  const oa = a.explicitOrder ?? pa.order;
  const ob = b.explicitOrder ?? pb.order;
  if (oa !== undefined && ob !== undefined && oa !== ob) return oa - ob;
  if (oa !== undefined && ob === undefined) return -1;
  if (oa === undefined && ob !== undefined) return 1;
  return a.name.localeCompare(b.name, 'en');
}

/** Нормализует необязательный объект `theme.json`, отбрасывая пустые/некорректные поля. */
export function normalizeSectionTheme(raw: unknown): SectionTheme | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: SectionTheme = {};
  if (typeof src.biome === 'string' && (PATH_BIOMES as readonly string[]).includes(src.biome)) {
    out.biome = src.biome as SectionBiome;
  }
  if (typeof src.accent === 'string' && src.accent.trim()) out.accent = src.accent.trim();
  if (typeof src.backgroundColor === 'string' && src.backgroundColor.trim()) out.backgroundColor = src.backgroundColor.trim();
  if (typeof src.backgroundImage === 'string' && src.backgroundImage.trim()) out.backgroundImage = src.backgroundImage.trim();
  if (typeof src.backgroundPosition === 'string' && src.backgroundPosition.trim()) out.backgroundPosition = src.backgroundPosition.trim();
  if (typeof src.decoration === 'string' && src.decoration.trim()) out.decoration = src.decoration.trim();
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Возвращает эффективный визуальный биом раздела (`'savanna' | 'jungle' | undefined`). Для нейтрального фона — `undefined`. */
export function effectiveBiome(theme?: SectionTheme): 'savanna' | 'jungle' | undefined {
  if (!theme?.biome || theme.biome === 'neutral') return undefined;
  return theme.biome;
}

const DEFAULT_DRAFT_REVIEW: Review = { status: 'draft' };

/** Преобразует обнаруженные папки `content/path/` в `courses` и виртуальные записи `banks` для встроенных заданий/терминов. */
export function assembleDiscoveredPath(inputs: readonly DiscoveredSectionInput[]): {
  courses: Course[];
  inlineBanks: { path: string; file: BankFile }[];
} {
  const sortedSections = [...inputs].sort((a, b) =>
    compareOrdered(
      { explicitOrder: a.section.order, name: a.dirName },
      { explicitOrder: b.section.order, name: b.dirName },
    ),
  );

  const courses: Course[] = [];
  const inlineBanks: { path: string; file: BankFile }[] = [];

  for (const input of sortedSections) {
    const secParsed = parseOrderedName(input.dirName);
    const secSlug = (input.section.id ? input.section.id.replace(/^crs:/, '') : secParsed.slug);
    const courseId = input.section.id ?? `crs:${secSlug}`;
    const order = input.section.order ?? secParsed.order;
    const theme = normalizeSectionTheme(input.theme);
    const courseReview: Review = input.section.review ?? DEFAULT_DRAFT_REVIEW;

    const sortedLevels = [...input.levels].sort((a, b) =>
      compareOrdered(
        { explicitOrder: a.data.order, name: a.fileName },
        { explicitOrder: b.data.order, name: b.fileName },
      ),
    );

    const units: Unit[] = [];

    for (const lvl of sortedLevels) {
      const lvlParsed = parseOrderedName(lvl.fileName);
      const unitId = lvl.data.id ?? `unit:${secSlug}/${lvlParsed.slug}`;
      const unitSlug = unitId.replace(/^unit:/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');

      const combinedLessons: Array<{ explicitOrder?: number; name: string; data: RawLessonFile }> = [];
      (lvl.data.lessons ?? []).forEach((l, i) => {
        combinedLessons.push({
          explicitOrder: l.order,
          name: `${String(i + 1).padStart(3, '0')}-${l.id ?? i}`,
          data: l,
        });
      });
      for (const lf of lvl.lessonFiles ?? []) {
        combinedLessons.push({
          explicitOrder: lf.data.order,
          name: lf.fileName,
          data: lf.data,
        });
      }
      combinedLessons.sort(compareOrdered);

      const lessons: Lesson[] = [];
      const levelExercises: Exercise[] = [];
      const levelTerms: Term[] = [];

      for (const entry of combinedLessons) {
        const rawL = entry.data;
        const lessonParsed = parseOrderedName(entry.name);
        const lessonId = rawL.id ?? `lsn:${secSlug}-${lvlParsed.slug}-${lessonParsed.slug}`;
        const exerciseIds = [...(rawL.exercise_ids ?? [])];
        const termIds = [...(rawL.term_ids ?? [])];
        const support = rawL.exercise_support ? { ...rawL.exercise_support } : undefined;

        // Встроенные задания из файла урока автоматически регистрируются в виртуальном банке.
        if (rawL.exercises && rawL.exercises.length > 0) {
          rawL.exercises.forEach((rawEx, idx) => {
            const exId = typeof rawEx.id === 'string' && rawEx.id.trim()
              ? rawEx.id.trim()
              : `ex:${lessonId.replace(/^lsn:/, '')}-${String(idx + 1).padStart(2, '0')}`;
            if (!exerciseIds.includes(exId)) exerciseIds.push(exId);
            const builtEx = {
              ...rawEx,
              id: exId,
              legacy_ids: Array.isArray(rawEx.legacy_ids) ? rawEx.legacy_ids : [],
              source_refs: Array.isArray(rawEx.source_refs) ? rawEx.source_refs : [],
              review: rawEx.review ?? rawL.review ?? courseReview,
            } as Exercise;
            levelExercises.push(builtEx);
          });
        }

        // Встроенные термины из файла урока автоматически регистрируются в виртуальном банке.
        if (rawL.terms && rawL.terms.length > 0) {
          rawL.terms.forEach((rawTm, idx) => {
            const tmId = typeof rawTm.id === 'string' && rawTm.id.trim()
              ? rawTm.id.trim()
              : `tm:${lessonId.replace(/^lsn:/, '')}-${String(idx + 1).padStart(2, '0')}`;
            if (!termIds.includes(tmId)) termIds.push(tmId);
            const builtTm = {
              ...rawTm,
              id: tmId,
              legacy_ids: Array.isArray(rawTm.legacy_ids) ? rawTm.legacy_ids : [],
              source_refs: Array.isArray(rawTm.source_refs) ? rawTm.source_refs : [],
              review: rawTm.review ?? rawL.review ?? courseReview,
            } as Term;
            levelTerms.push(builtTm);
          });
        }

        const lesson: Lesson = {
          id: lessonId,
          title: rawL.title,
          ...(rawL.auto_title ? { auto_title: rawL.auto_title } : {}),
          ...(rawL.review ? { review: rawL.review } : {}),
          ...(rawL.origin ? { origin: rawL.origin } : {}),
          ...(rawL.legacy_lesson_ids ? { legacy_lesson_ids: rawL.legacy_lesson_ids } : {}),
          ...(rawL.intro_cards ? { intro_cards: rawL.intro_cards } : {}),
          ...(rawL.source_ids ? { source_ids: rawL.source_ids } : {}),
          exercise_ids: exerciseIds,
          ...(support ? { exercise_support: support } : {}),
          ...(rawL.interleave ? { interleave: rawL.interleave } : {}),
          ...(termIds.length > 0 ? { term_ids: termIds } : {}),
        };
        lessons.push(lesson);
      }

      if (levelExercises.length > 0 || levelTerms.length > 0) {
        inlineBanks.push({
          path: `path/${input.dirName}/levels/${lvl.fileName}`,
          file: {
            schema: SCHEMA_VERSION,
            exercises: levelExercises,
            terms: levelTerms,
          },
        });
      }

      units.push({
        id: unitId,
        title: lvl.data.title,
        ...(lvl.data.library_book_id ? { library_book_id: lvl.data.library_book_id } : {}),
        ...(lvl.data.source_ids ? { source_ids: lvl.data.source_ids } : {}),
        lessons,
      });
    }

    const course: Course = {
      id: courseId,
      title: input.section.title,
      ...(input.section.subtitle ? { subtitle: input.section.subtitle } : {}),
      ...(input.section.discipline ? { discipline: input.section.discipline } : {}),
      level: input.section.level ?? 'beginner',
      ...(order !== undefined ? { order } : {}),
      ...(theme ? { theme } : {}),
      sources: input.section.sources ?? [],
      units,
      review: courseReview,
    };

    courses.push(course);
  }

  return { courses, inlineBanks };
}
