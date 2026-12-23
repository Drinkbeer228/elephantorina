/**
 * Данные для публичного сайта: манифест, файлы курсов, глоссарий, таблица прежних id.
 * Чистая функция. В сайт идёт весь перенесённый материал вместе с состоянием проверки каждого элемента.
 */
import { allExercises, allTerms } from './validate';
import { taughtExercises } from './taught';
import { shownStatus, type ShownStatus } from './status';
import { TRANSLATION_LANGS, effectiveReviews, hashText, sourceText, translatables, type Lang, type TextOf } from './i18n';
import { resolveCourseOrder, resolveRegistryBiome, type BiomeTemplate } from './courseRegistry';
import { effectiveBiome, type SectionTheme } from './pathLayout';
import type { ContentSet, Course, Exercise, IntroCard, Lesson, LessonOrigin, Review, Source, Term } from './types';

export const SITE_SCHEMA = 'slonolingo.site/1';

export { shownStatus, type ShownStatus };

export interface SiteLesson {
  id: string;
  title: string;
  auto_title?: Lesson['auto_title'];
  status: ShownStatus;
  review: Review;
  origin?: LessonOrigin;
  cards: IntroCard[];
  /** Только для уроков с `interleave`: id задания → номер последней карточки, нужной для ответа. */
  card_of?: Record<string, number>;
  source_ids: string[];
  legacy_lesson_ids: string[];
  exercises: Exercise[];
  terms: Term[];
}
export interface SiteUnit { id: string; title: string; library_book_id?: string; source_ids: string[]; lessons: SiteLesson[] }
export interface SiteCourse {
  id: string; slug: string; title: string; subtitle?: string; discipline?: string; level: Course['level'];
  order?: number;
  biome?: BiomeTemplate;
  theme?: SectionTheme;
  status: ShownStatus; review: Review; sources: Course['sources']; units: SiteUnit[];
}
export interface StatusCounts { draft: number; editorial: number; expert: number }
export interface ManifestCourse {
  id: string; slug: string; title: string; subtitle?: string; discipline?: string; level: Course['level'];
  order?: number; biome?: BiomeTemplate; theme?: SectionTheme; status: ShownStatus;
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
  stats: { courses: number; units: number; lessons: number; exercises: StatusCounts; terms: StatusCounts; cards: number; sources: number; /** Заданий в данных, которые в тест не идут: в карточках урока нет подтверждения ответа. */ withheld: number };
  /** Раздел каждой статьи библиотеки: курс, раздел, его номер на пути и уроки (по ним открывается статья). */
  legacyBooks: Record<string, { course: string; unit: string; n: number; lessons: string[] }>;
}
export interface GlossaryEntry { id: string; term: string; definition: string; status: ShownStatus; source_ids: string[] }
export interface SiteData {
  manifest: Manifest;
  courses: Record<string, SiteCourse>;
  glossary: GlossaryEntry[];
  /** `map`: прежний id → новый; `course`: id упражнения → курс (slug). */
  idMap: { map: Record<string, string>; course: Record<string, string>; /** id заданий, которые сейчас идут в тест (остальные скрыты, но их результаты хранятся). */ shown: string[] };
}

const zero = (): StatusCounts => ({ draft: 0, editorial: 0, expert: 0 });
export const slugOf = (courseId: string) => courseId.replace(/^crs:/, '');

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
  let withheld = 0;
  for (const c of set.courses) {
    let units: SiteUnit[] = c.units.map((u) => ({
      id: u.id, title: u.title, ...(u.library_book_id ? { library_book_id: u.library_book_id } : {}),
      source_ids: u.source_ids ? [...u.source_ids] : [],
      // Урок без карточек, терминов и подтверждённых заданий проходить нечем — в сайт он не идёт.
      lessons: u.lessons.flatMap((l) => {
        const review = l.review ?? c.review;
        // Черновые уроки в сайт не идут (как черновые курсы — в публикуемую сборку); вместе с ними — их задания и термины.
        if (review.status === 'draft') return [];
        // Тест проверяет только то, чему учили в уроке: без подтверждения в карточках задание в урок не попадает.
        const exercises = taughtExercises(l, exById);
        withheld += l.exercise_ids.length - exercises.length;
        const terms = (l.term_ids ?? []).map((id) => tmById.get(id)!);
        if (!exercises.length && !terms.length && !(l.intro_cards?.length)) return [];
        for (const sid of l.source_ids ?? []) use(sid, c, u.id, l);
        for (const e of [...exercises, ...terms]) for (const r of e.source_refs) use(r.source_id, c, u.id, l);
        const card_of = l.interleave ? Object.fromEntries(exercises.map((e) => [e.id, Math.max(...l.exercise_support![e.id]!.map((r) => r.card))])) : undefined;
        const origin = l.origin === 'notebooklm' || l.origin === 'legacy' ? l.origin : undefined;
        return [{ ...(card_of ? { card_of } : {}), id: l.id, title: l.title, ...(l.auto_title ? { auto_title: l.auto_title } : {}), status: shownStatus(review), review, ...(origin ? { origin } : {}), cards: l.intro_cards ?? [], source_ids: l.source_ids ?? [], legacy_lesson_ids: l.legacy_lesson_ids ?? [], exercises, terms }];
      }),
    }));
    // Раздел без уроков и курс без разделов в каталог не идут (исходные материалы остаются в content/).
    units = units.filter((u) => u.lessons.length > 0);
    if (!units.length) continue;
    units.forEach((u, i) => { if (u.library_book_id) legacyBooks[u.library_book_id] = { course: slugOf(c.id), unit: u.id, n: i + 1, lessons: u.lessons.map((l) => l.id) }; });
    const slug = slugOf(c.id);
    const theme = c.theme;
    const biome: BiomeTemplate | undefined =
      effectiveBiome(theme) ??
      (theme?.biome === 'neutral' ? undefined : resolveRegistryBiome(set.courseRegistry, c.id));
    const sc: SiteCourse = {
      id: c.id, slug, title: c.title,
      ...(c.subtitle ? { subtitle: c.subtitle } : {}),
      ...(c.discipline ? { discipline: c.discipline } : {}),
      level: c.level,
      ...(c.order !== undefined ? { order: c.order } : {}),
      ...(biome ? { biome } : {}),
      ...(theme ? { theme } : {}),
      status: shownStatus(c.review), review: c.review, sources: c.sources, units,
    };
    courses[sc.slug] = sc;
    const ex = zero(); const tm = zero();
    let cards = 0; let lessons = 0;
    for (const u of units) for (const l of u.lessons) { lessons++; cards += l.cards.length; for (const e of l.exercises) ex[shownStatus(e.review)]++; for (const t of l.terms) tm[shownStatus(t.review)]++; }
    manifestCourses.push({
      id: c.id, slug: sc.slug, title: c.title,
      ...(c.subtitle ? { subtitle: c.subtitle } : {}),
      ...(c.discipline ? { discipline: c.discipline } : {}),
      level: c.level,
      ...(c.order !== undefined ? { order: c.order } : {}),
      ...(biome ? { biome } : {}),
      ...(theme ? { theme } : {}),
      status: sc.status, units: units.length, lessons,
      lesson_ids: units.flatMap((u) => u.lessons.map((l) => l.id)),
      exercises: ex, terms: tm, cards, file: `content/courses/${sc.slug}.json`,
    });
  }
  // Разделы идут по явному order (из content/path/ или section.json), иначе по старому реестру (для совместимости).
  manifestCourses.sort((a, b) => {
    const oa = a.order ?? resolveCourseOrder(set.courseRegistry, a.id);
    const ob = b.order ?? resolveCourseOrder(set.courseRegistry, b.id);
    if (oa !== ob) return oa - ob;
    return a.slug.localeCompare(b.slug, 'en');
  });
  const sources: SiteSource[] = set.sources.map((s) => ({ ...s, ...(s.library_book_id && !s.url ? { url: `#/library/book/${s.library_book_id}` } : {}), used_in: usedIn.get(s.id) ?? [] }));
  const glossary: GlossaryEntry[] = allTerms(set).map((t) => ({ id: t.id, term: t.term, definition: t.definition, status: shownStatus(t.review), source_ids: t.source_refs.map((r) => r.source_id) })).sort((a, b) => a.term.localeCompare(b.term, 'ru'));
  const exTotal = zero(); const tmTotal = zero();
  for (const m of manifestCourses) for (const k of ['draft', 'editorial', 'expert'] as const) exTotal[k] += m.exercises[k];
  for (const g of glossary) tmTotal[g.status]++;
  const idMap: SiteData['idMap'] = { map: {}, course: {}, shown: [] };
  for (const m of set.idMap) idMap.map[m.legacy_id] = m.new_id;
  idMap.shown = Object.values(courses).flatMap((sc) => sc.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((e) => e.id)))).sort();
  // Все задания курса, в том числе не идущие в тест: прежние результаты переносятся один раз и не должны пропасть; в повторение попадут только показываемые.
  for (const c of set.courses) for (const u of c.units) for (const l of u.lessons) for (const id of l.exercise_ids) idMap.course[id] = slugOf(c.id);
  const manifest: Manifest = {
    schema: SITE_SCHEMA, version, courses: manifestCourses, sources,
    stats: { courses: manifestCourses.length, units: manifestCourses.reduce((a, m) => a + m.units, 0), lessons: manifestCourses.reduce((a, m) => a + m.lessons, 0), exercises: exTotal, terms: tmTotal, cards: manifestCourses.reduce((a, m) => a + m.cards, 0), sources: sources.length, withheld },
    legacyBooks,
  };
  return { manifest, courses, glossary, idMap };
}


// ───────── Переводы: наложения на оригинал ─────────

export interface TItem<T> { status: ShownStatus; text: T }
type Of<K extends TextOf['kind']> = Omit<Extract<TextOf, { kind: K }>, 'kind'>;
export interface CourseOverlay {
  lang: Lang;
  course?: TItem<Of<'course'>>;
  units: Record<string, TItem<Of<'unit'>>>;
  lessons: Record<string, TItem<Of<'lesson'>>>;
  exercises: Record<string, TItem<Of<'choice'> | Of<'case'> | Of<'sort'>>>;
  terms: Record<string, TItem<Of<'term'>>>;
}
export interface Coverage { total: number; translated: number; editorial: number; expert: number }
export interface LangManifest {
  lang: Lang;
  /** Названия курсов на языке (если переведены). */
  courses: Record<string, TItem<Of<'course'>>>;
  coverage: { exercises: Coverage; terms: Coverage; lessons: Coverage; courses: Coverage };
  /** Курсы (slug), для которых есть файл наложения. */
  overlays: string[];
  stale: string[];
}
export interface LangData { manifest: LangManifest; courses: Record<string, CourseOverlay>; glossary: Record<string, TItem<Of<'term'>>> }

const cov = (): Coverage => ({ total: 0, translated: 0, editorial: 0, expert: 0 });
const strip = <K extends TextOf['kind']>(t: Extract<TextOf, { kind: K }>): Of<K> => { const { kind: _k, ...rest } = t; return rest as Of<K>; };

/** Наложения переводов на оригинал по языкам. Устаревшие переводы (оригинал изменился) в наложение не попадают. */
export function buildLangData(set: ContentSet): Partial<Record<Lang, LangData>> {
  const out: Partial<Record<Lang, LangData>> = {};
  const src = translatables(set);
  const reviews = effectiveReviews(set);
  void reviews;
  const courseOfEntity = new Map<string, string>();
  for (const c of set.courses) {
    courseOfEntity.set(c.id, slugOf(c.id));
    for (const u of c.units) { courseOfEntity.set(u.id, slugOf(c.id)); for (const l of u.lessons) { courseOfEntity.set(l.id, slugOf(c.id)); for (const id of l.exercise_ids) courseOfEntity.set(id, slugOf(c.id)); } }
  }
  for (const lang of TRANSLATION_LANGS) {
    const entries = (set.translations ?? []).filter((t) => t.file.lang === lang).flatMap((t) => t.file.entries);
    const data: LangData = { manifest: { lang, courses: {}, coverage: { exercises: cov(), terms: cov(), lessons: cov(), courses: cov() }, overlays: [], stale: [] }, courses: {}, glossary: {} };
    const byId = new Map(entries.map((e) => [e.id, e]));
    const bump = (c: Coverage, st: ShownStatus | null) => { c.total++; if (st) { c.translated++; if (st === 'editorial') c.editorial++; if (st === 'expert') c.expert++; } };
    const fresh = (id: string) => {
      const e = byId.get(id);
      const o = src.get(id);
      if (!e || !o) return null;
      if (hashText(sourceText(o)) !== e.src_hash) { data.manifest.stale.push(id); return null; }
      return e;
    };
    const overlayFor = (slug: string): CourseOverlay => (data.courses[slug] ??= { lang, units: {}, lessons: {}, exercises: {}, terms: {} });
    for (const c of set.courses) {
      const slug = slugOf(c.id);
      const ce = fresh(c.id);
      bump(data.manifest.coverage.courses, ce ? shownStatus(ce.review) : null);
      if (ce && ce.text.kind === 'course') { const item = { status: shownStatus(ce.review), text: strip(ce.text) }; data.manifest.courses[c.id] = item; overlayFor(slug).course = item; }
      for (const u of c.units) {
        const ue = fresh(u.id);
        if (ue && ue.text.kind === 'unit') overlayFor(slug).units[u.id] = { status: shownStatus(ue.review), text: strip(ue.text) };
        for (const l of u.lessons) {
          const le = fresh(l.id);
          bump(data.manifest.coverage.lessons, le ? shownStatus(le.review) : null);
          if (le && le.text.kind === 'lesson') overlayFor(slug).lessons[l.id] = { status: shownStatus(le.review), text: strip(le.text) };
        }
      }
    }
    for (const b of set.banks) {
      for (const e of b.file.exercises) {
        const te = fresh(e.id);
        bump(data.manifest.coverage.exercises, te ? shownStatus(te.review) : null);
        const slug = courseOfEntity.get(e.id);
        if (te && slug && (te.text.kind === 'choice' || te.text.kind === 'case' || te.text.kind === 'sort')) {
          overlayFor(slug).exercises[e.id] = { status: shownStatus(te.review), text: strip(te.text) as Of<'choice'> | Of<'case'> | Of<'sort'> };
        }
      }
      for (const t of b.file.terms) {
        const te = fresh(t.id);
        bump(data.manifest.coverage.terms, te ? shownStatus(te.review) : null);
        if (te && te.text.kind === 'term') data.glossary[t.id] = { status: shownStatus(te.review), text: strip(te.text) };
      }
    }
    // Термины уроков тоже нужны в наложении курса: берём из глоссария по id урока.
    for (const c of set.courses) for (const u of c.units) for (const l of u.lessons) for (const id of l.term_ids ?? []) if (data.glossary[id]) overlayFor(slugOf(c.id)).terms[id] = data.glossary[id];
    data.manifest.overlays = Object.keys(data.courses).sort();
    out[lang] = data;
  }
  return out;
}
