/**
 * Чистый helper двусторонней связи между Справочником разделов (`GuidebookPage`)
 * и Библиотекой статей (`ArticlePage` / `Library`) поверх `public/content/`.
 */
import type { SiteCourse, SiteSource, SiteUnit } from '../content-model/siteData';
import type { LibraryArticleItem, LibraryCourseGroup } from './libraryModel';

export type ArticleRole = 'course' | 'standalone';
export type LibraryRoleFilter = 'all' | ArticleRole;

export interface ArticleLessonLink {
  id: string;
  title: string;
  indexInUnit: number;
}

export interface ArticleCourseLink {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  unitId: string;
  unitIndex: number;
  unitTitle: string;
  lessons: ArticleLessonLink[];
}

export interface UnitContentLinks {
  articles: SiteSource[];
  plainSources: SiteSource[];
}

export interface LibraryRoleCounts {
  all: number;
  course: number;
  standalone: number;
}

/**
 * Возвращает однострочное описание источника только если оно уже есть в метаданных
 * и не дублирует заголовок (без выдуманных аннотаций и заглушек).
 */
export function sourceOptionalSummary(source: Pick<SiteSource, 'title' | 'citation'>): string | undefined {
  const citation = source.citation?.trim();
  if (!citation) return undefined;
  return citation === source.title.trim() ? undefined : citation;
}

/**
 * Собирает уникальные источники раздела (`unit.library_book_id`, `unit.source_ids`,
 * а также `source_ids` и `source_refs` не-черновых уроков) и делит их на:
 * - `articles`: статьи Библиотеки (с `library_book_id`, дедупликация по `library_book_id`);
 * - `plainSources`: библиографические источники без `library_book_id` (дедупликация по `id`).
 */
export function resolveUnitContentLinks(
  unit: Pick<SiteUnit, 'library_book_id' | 'source_ids' | 'lessons'>,
  manifestSources: readonly SiteSource[],
): UnitContentLinks {
  const sourceById = new Map<string, SiteSource>();
  const sourceByBookId = new Map<string, SiteSource>();
  for (const source of manifestSources) {
    sourceById.set(source.id, source);
    if (source.library_book_id && !sourceByBookId.has(source.library_book_id)) {
      sourceByBookId.set(source.library_book_id, source);
    }
  }

  const articles: SiteSource[] = [];
  const plainSources: SiteSource[] = [];
  const seenBooks = new Set<string>();
  const seenPlain = new Set<string>();

  const addSource = (source: SiteSource | undefined) => {
    if (!source) return;
    if (source.library_book_id) {
      if (seenBooks.has(source.library_book_id)) return;
      seenBooks.add(source.library_book_id);
      articles.push(source);
      return;
    }
    if (seenPlain.has(source.id)) return;
    seenPlain.add(source.id);
    plainSources.push(source);
  };

  if (unit.library_book_id) {
    addSource(sourceByBookId.get(unit.library_book_id));
  }
  for (const sid of unit.source_ids ?? []) {
    addSource(sourceById.get(sid));
  }
  for (const lesson of unit.lessons) {
    if (lesson.review?.status === 'draft') continue;
    for (const sid of lesson.source_ids ?? []) {
      addSource(sourceById.get(sid));
    }
    for (const ex of lesson.exercises ?? []) {
      for (const ref of ex.source_refs ?? []) {
        addSource(sourceById.get(ref.source_id));
      }
    }
    for (const tm of lesson.terms ?? []) {
      for (const ref of tm.source_refs ?? []) {
        addSource(sourceById.get(ref.source_id));
      }
    }
  }

  return { articles, plainSources };
}

/**
 * Строит обратный индекс `library_book_id -> разделы опубликованных курсов`,
 * где используется статья (с компактным списком уроков внутри раздела, если есть прямые ссылки).
 * Черновые курсы и уроки (`review.status === 'draft'`) исключаются.
 */
export function buildArticleCourseIndex(
  manifestSources: readonly SiteSource[],
  courses: readonly SiteCourse[],
): Map<string, ArticleCourseLink[]> {
  const bookBySourceId = new Map<string, string>();
  for (const source of manifestSources) {
    if (source.library_book_id) {
      bookBySourceId.set(source.id, source.library_book_id);
    }
  }

  const index = new Map<string, ArticleCourseLink[]>();

  for (const course of courses) {
    for (let unitIndex = 0; unitIndex < course.units.length; unitIndex++) {
      const unit = course.units[unitIndex]!;
      const publishedLessons = unit.lessons.filter((l) => l.review?.status !== 'draft');
      if (publishedLessons.length === 0) continue;

      const unitBookIds = new Set<string>();
      if (unit.library_book_id) {
        unitBookIds.add(unit.library_book_id);
      }
      for (const sid of unit.source_ids ?? []) {
        const bookId = bookBySourceId.get(sid);
        if (bookId) unitBookIds.add(bookId);
      }

      const lessonsByBook = new Map<string, ArticleLessonLink[]>();
      publishedLessons.forEach((lesson, indexInUnit) => {
        const lessonBooks = new Set<string>();
        for (const sid of lesson.source_ids ?? []) {
          const bookId = bookBySourceId.get(sid);
          if (bookId) lessonBooks.add(bookId);
        }
        for (const ex of lesson.exercises ?? []) {
          for (const ref of ex.source_refs ?? []) {
            const bookId = bookBySourceId.get(ref.source_id);
            if (bookId) lessonBooks.add(bookId);
          }
        }
        for (const tm of lesson.terms ?? []) {
          for (const ref of tm.source_refs ?? []) {
            const bookId = bookBySourceId.get(ref.source_id);
            if (bookId) lessonBooks.add(bookId);
          }
        }
        for (const bookId of lessonBooks) {
          const list = lessonsByBook.get(bookId) ?? [];
          list.push({ id: lesson.id, title: lesson.title, indexInUnit });
          lessonsByBook.set(bookId, list);
        }
      });

      const allUnitBooks = new Set<string>([...unitBookIds, ...lessonsByBook.keys()]);
      for (const bookId of allUnitBooks) {
        const list = index.get(bookId) ?? [];
        if (!list.some((item) => item.courseSlug === course.slug && item.unitId === unit.id)) {
          list.push({
            courseId: course.id,
            courseSlug: course.slug,
            courseTitle: course.title,
            unitId: unit.id,
            unitIndex,
            unitTitle: unit.title,
            lessons: lessonsByBook.get(bookId) ?? [],
          });
          index.set(bookId, list);
        }
      }
    }
  }

  return index;
}

export function resolveArticleCourseLinks(
  bookId: string,
  index: ReadonlyMap<string, ArticleCourseLink[]>,
): readonly ArticleCourseLink[] {
  return index.get(bookId) ?? [];
}

export function resolveArticleRole(
  bookId: string,
  index: ReadonlyMap<string, ArticleCourseLink[]>,
): ArticleRole {
  return (index.get(bookId)?.length ?? 0) > 0 ? 'course' : 'standalone';
}

/**
 * Показывает вторичные чипы уроков только когда на статью напрямую ссылаются 1–2 урока
 * внутри раздела, чтобы карточка обратной связи оставалась компактной.
 */
export function pickSecondaryLessonChips(
  lessons: readonly ArticleLessonLink[],
): readonly ArticleLessonLink[] {
  return lessons.length >= 1 && lessons.length <= 2 ? lessons : [];
}

/**
 * Фильтрует группы Библиотеки по роли статьи, сохраняя исходный порядок групп из `groupLibraryArticles`.
 */
export function filterLibraryGroupsByRole(
  groups: readonly LibraryCourseGroup[],
  index: ReadonlyMap<string, ArticleCourseLink[]>,
  filter: LibraryRoleFilter,
): LibraryCourseGroup[] {
  if (filter === 'all') {
    return groups.map((g) => ({ ...g, list: [...g.list] }));
  }
  const filtered: LibraryCourseGroup[] = [];
  for (const g of groups) {
    const list = g.list.filter((item) => resolveArticleRole(item.id, index) === filter);
    if (list.length > 0) {
      filtered.push({ ...g, list });
    }
  }
  return filtered;
}

export function countLibraryArticleRoles(
  articles: readonly Pick<LibraryArticleItem, 'id'>[],
  index: ReadonlyMap<string, ArticleCourseLink[]>,
): LibraryRoleCounts {
  let course = 0;
  let standalone = 0;
  for (const item of articles) {
    if (resolveArticleRole(item.id, index) === 'course') course += 1;
    else standalone += 1;
  }
  return { all: articles.length, course, standalone };
}
