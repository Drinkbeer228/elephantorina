/**
 * Данные для публичного сайта: манифест, файлы курсов, глоссарий, таблица прежних id.
 * Чистая функция. В сайт идёт весь перенесённый материал вместе с состоянием проверки каждого элемента.
 */
import { allExercises, allTerms } from './validate';
import type { ContentSet, Course, Exercise, IntroCard, Lesson, Review, Source, Term } from './types';

export const SITE_SCHEMA = 'slonolingo.site/1';

/** Состояние проверки в том виде, как его показывает сайт. */
export type ShownStatus = 'draft' | 'editorial' | 'expert';

export const shownStatus = (r: Review | undefined): ShownStatus => (!r || r.status !== 'verified' ? 'draft' : r.level === 'expert' ? 'expert' : 'editorial');

export interface SiteLesson {
  id: string;
  title: string;
  status: ShownStatus;
  review: Review;
  cards: IntroCard[];
  source_ids: string[];
  legacy_lesson_ids: string[];
  exercises: Exercise[];
  terms: Term[];
}
export interface SiteUnit { id: string; title: string; library_book_id?: string; lessons: SiteLesson[] }
export interface SiteCourse {
  id: string; slug: string; title: string; subtitle?: string; discipline?: string; level: Course['level'];
  status: ShownStatus; review: Review; sources: Course['sources']; units: SiteUnit[];
}
export interface StatusCounts { draft: number; editorial: number; expert: number }
export interface ManifestCourse {
  id: string; slug: string; title: string; subtitle?: string; discipline?: string; level: Course['level']; status: ShownStatus;
  units: number; lessons: number; lesson_ids: string[]; exercises: StatusCounts; terms: StatusCounts; cards: number; file: string;
}
export interface SiteSource extends Source {
  url?: string;
  used_in: { course: string; unit: string; lesson: string; lessonTitle: string }[];
}
export interface Manifest {
  schema: typeof SITE_SCHEMA;
  version: string;
  courses: ManifestCourse[];
  sources: SiteSource[];
  stats: { courses: number; units: number; lessons: number; exercises: StatusCounts; terms: StatusCounts; cards: number; sources: number };
  legacyBooks: Record<string, { course: string; unit: string }>;
}
export interface GlossaryEntry { id: string; term: string; definition: string; status: ShownStatus; source_ids: string[] }
export interface SiteData {
  manifest: Manifest;
  courses: Record<string, SiteCourse>;
  glossary: GlossaryEntry[];
  /** `map`: прежний id → новый; `course`: id упражнения → курс (slug). */
  idMap: { map: Record<string, string>; course: Record<string, string> };
}

const zero = (): StatusCounts => ({ draft: 0, editorial: 0, expert: 0 });
export const slugOf = (courseId: string) => courseId.replace(/^crs:/, '');
const ELEPHANTOLOGY = 'https://drinkbeer228.github.io/elephantology/';

export function buildSiteData(set: ContentSet, version: string): SiteData {
  const exById = new Map(allExercises(set).map((e) => [e.id, e]));
  const tmById = new Map(allTerms(set).map((t) => [t.id, t]));
  const courses: Record<string, SiteCourse> = {};
  const usedIn = new Map<string, SiteSource['used_in']>();
  const use = (sid: string, course: Course, unit: string, l: Lesson) => {
    const arr = usedIn.get(sid) ?? [];
    if (!arr.some((x) => x.lesson === l.id)) arr.push({ course: course.id, unit, lesson: l.id, lessonTitle: l.title });
    usedIn.set(sid, arr);
  };
  const legacyBooks: Manifest['legacyBooks'] = {};
  const manifestCourses: ManifestCourse[] = [];
  for (const c of set.courses) {
    const units: SiteUnit[] = c.units.map((u) => ({
      id: u.id, title: u.title, ...(u.library_book_id ? { library_book_id: u.library_book_id } : {}),
      lessons: u.lessons.map((l) => {
        const review = l.review ?? c.review;
        const exercises = l.exercise_ids.map((id) => exById.get(id)!);
        const terms = (l.term_ids ?? []).map((id) => tmById.get(id)!);
        for (const sid of l.source_ids ?? []) use(sid, c, u.id, l);
        for (const e of [...exercises, ...terms]) for (const r of e.source_refs) use(r.source_id, c, u.id, l);
        return { id: l.id, title: l.title, status: shownStatus(review), review, cards: l.intro_cards ?? [], source_ids: l.source_ids ?? [], legacy_lesson_ids: l.legacy_lesson_ids ?? [], exercises, terms };
      }),
    }));
    for (const u of units) if (u.library_book_id) legacyBooks[u.library_book_id] = { course: slugOf(c.id), unit: u.id };
    const sc: SiteCourse = { id: c.id, slug: slugOf(c.id), title: c.title, ...(c.subtitle ? { subtitle: c.subtitle } : {}), ...(c.discipline ? { discipline: c.discipline } : {}), level: c.level, status: shownStatus(c.review), review: c.review, sources: c.sources, units };
    courses[sc.slug] = sc;
    const ex = zero(); const tm = zero();
    let cards = 0; let lessons = 0;
    for (const u of units) for (const l of u.lessons) { lessons++; cards += l.cards.length; for (const e of l.exercises) ex[shownStatus(e.review)]++; for (const t of l.terms) tm[shownStatus(t.review)]++; }
    manifestCourses.push({ id: c.id, slug: sc.slug, title: c.title, ...(c.subtitle ? { subtitle: c.subtitle } : {}), ...(c.discipline ? { discipline: c.discipline } : {}), level: c.level, status: sc.status, units: units.length, lessons, lesson_ids: units.flatMap((u) => u.lessons.map((l) => l.id)), exercises: ex, terms: tm, cards, file: `content/courses/${sc.slug}.json` });
  }
  // Курсы в порядке показа: пилот, затем дисциплины каталога, затем «без книги».
  const rank = (m: ManifestCourse) => (m.slug === 'who-is-the-elephant' ? 0 : m.slug === 'unassigned' ? 2 : 1);
  manifestCourses.sort((a, b) => rank(a) - rank(b));
  const sources: SiteSource[] = set.sources.map((s) => ({ ...s, ...(s.library_book_id && !s.url ? { url: `${ELEPHANTOLOGY}?article=${s.library_book_id}` } : {}), used_in: usedIn.get(s.id) ?? [] }));
  const glossary: GlossaryEntry[] = allTerms(set).map((t) => ({ id: t.id, term: t.term, definition: t.definition, status: shownStatus(t.review), source_ids: t.source_refs.map((r) => r.source_id) })).sort((a, b) => a.term.localeCompare(b.term, 'ru'));
  const exTotal = zero(); const tmTotal = zero();
  for (const m of manifestCourses) for (const k of ['draft', 'editorial', 'expert'] as const) exTotal[k] += m.exercises[k];
  for (const g of glossary) tmTotal[g.status]++;
  const idMap: SiteData['idMap'] = { map: {}, course: {} };
  for (const m of set.idMap) idMap.map[m.legacy_id] = m.new_id;
  for (const sc of Object.values(courses)) for (const u of sc.units) for (const l of u.lessons) for (const e of l.exercises) idMap.course[e.id] = sc.slug;
  const manifest: Manifest = {
    schema: SITE_SCHEMA, version, courses: manifestCourses, sources,
    stats: { courses: manifestCourses.length, units: manifestCourses.reduce((a, m) => a + m.units, 0), lessons: manifestCourses.reduce((a, m) => a + m.lessons, 0), exercises: exTotal, terms: tmTotal, cards: manifestCourses.reduce((a, m) => a + m.cards, 0), sources: sources.length },
    legacyBooks,
  };
  return { manifest, courses, glossary, idMap };
}
