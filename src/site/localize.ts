/**
 * Тексты содержимого на выбранном языке: оригинал плюс перевод, если он есть и не устарел.
 * Порядок вариантов у перевода совпадает с оригиналом, поэтому ответы и прогресс не зависят от языка.
 */
import type { Exercise, IntroCard, Term } from '../content-model/types';
import type { CourseOverlay, LangManifest, ShownStatus, SiteLesson, TItem } from '../content-model/siteData';

export interface Loc<T> { text: T; translated: boolean; tstatus?: ShownStatus }

const pick = <T>(orig: T, item: TItem<Partial<T>> | undefined): Loc<T> => (item ? { text: { ...orig, ...item.text }, translated: true, tstatus: item.status } : { text: orig, translated: false });

export function locCourseMeta(c: { id: string; title: string; subtitle?: string }, lm: LangManifest | null): Loc<{ title: string; subtitle?: string }> {
  return pick({ title: c.title, ...(c.subtitle ? { subtitle: c.subtitle } : {}) }, lm?.courses[c.id]);
}
export function locUnitTitle(u: { id: string; title: string }, ov: CourseOverlay | null): Loc<string> {
  const it = ov?.units[u.id];
  return it ? { text: it.text.title, translated: true, tstatus: it.status } : { text: u.title, translated: false };
}

/** Убирает дублирующий префикс «Этап N.» / «Stage N.» при показе заголовка раздела под селектором. */
export function stripStagePrefix(title: string): string {
  const stripped = title.replace(/^\s*(?:Этап|Stage)\s+\d+\s*\.\s*/i, '');
  return stripped || title;
}

/** Форматирует название этапа для шапки урока: «Этап 1. Знакомство» → «Этап 1 · Знакомство». */
export function formatStageLabel(title: string): string {
  return title.replace(/^\s*((?:Этап|Stage)\s+\d+)\s*\.\s*/i, '$1 · ').trim();
}
export function locLesson(l: SiteLesson, ov: CourseOverlay | null): Loc<{ title: string; cards: IntroCard[] }> & { cardsTranslated: boolean } {
  const it = ov?.lessons[l.id];
  if (!it) return { text: { title: l.title, cards: l.cards }, translated: false, cardsTranslated: false };
  const tc = it.text.cards;
  const cards = l.cards.map((c, i) => {
    const tr = tc?.[i];
    if (!tr) return c;
    const caps = tr.image_captions;
    const images = c.images?.map((img, imgIdx) => {
      const cap = caps?.[imgIdx]?.trim();
      return cap ? { ...img, caption: cap } : img;
    });
    return {
      ...c,
      heading: tr.heading,
      body: tr.body,
      ...(images ? { images } : {}),
    };
  });
  return { text: { title: it.text.title, cards }, translated: true, tstatus: it.status, cardsTranslated: !!tc && tc.length === l.cards.length };
}

export type LocExercise =
  | { kind: 'choice'; prompt: string; options: string[]; explanation: string; notes: (string | null)[] }
  | { kind: 'case'; title: string; situation: string; options: { text: string; feedback: string }[] }
  | {
      kind: 'sort';
      prompt: string;
      categories: { id: string; label: string }[];
      cards: { id: string; text: string; category_id: string; feedback: string; image?: { file: string; alt: string } }[];
      explanation?: string;
    };

export function locExercise(e: Exercise, ov: CourseOverlay | null): Loc<LocExercise> {
  const it = ov?.exercises[e.id];
  if (e.type === 'single_choice') {
    const orig: LocExercise = { kind: 'choice', prompt: e.prompt, options: e.options, explanation: e.explanation, notes: e.option_notes ?? e.options.map(() => null) };
    const t = it?.text as { prompt?: string; options?: string[]; explanation?: string; option_notes?: (string | null)[] } | undefined;
    if (!t || !t.prompt || t.options?.length !== e.options.length) return { text: orig, translated: false };
    return { text: { kind: 'choice', prompt: t.prompt, options: t.options, explanation: t.explanation ?? e.explanation, notes: t.option_notes ?? orig.notes }, translated: true, tstatus: it!.status };
  }
  if (e.type === 'case_decision') {
    const orig: LocExercise = { kind: 'case', title: e.title, situation: e.situation, options: e.options.map((o) => ({ text: o.text, feedback: o.feedback })) };
    const t = it?.text as { title?: string; situation?: string; options?: { text: string; feedback: string }[] } | undefined;
    if (!t || !t.situation || t.options?.length !== e.options.length) return { text: orig, translated: false };
    return { text: { kind: 'case', title: t.title ?? e.title, situation: t.situation, options: t.options }, translated: true, tstatus: it!.status };
  }
  const orig: LocExercise = {
    kind: 'sort',
    prompt: e.prompt,
    categories: e.categories.map((c) => ({ id: c.id, label: c.label })),
    cards: e.cards.map((c) => ({ id: c.id, text: c.text, category_id: c.category_id, feedback: c.feedback, ...(c.image ? { image: c.image } : {}) })),
    ...(e.explanation ? { explanation: e.explanation } : {}),
  };
  const t = it?.text as {
    prompt?: string;
    categories?: { id: string; label: string }[];
    cards?: { id: string; text: string; feedback: string; image_alt?: string }[];
    explanation?: string;
  } | undefined;
  const catsMatch = t?.categories?.length === e.categories.length && e.categories.every((c, i) => t!.categories![i]?.id === c.id && !!t!.categories![i]?.label?.trim());
  const cardsMatch = t?.cards?.length === e.cards.length && e.cards.every((c, i) => t!.cards![i]?.id === c.id && !!t!.cards![i]?.text?.trim() && !!t!.cards![i]?.feedback?.trim());
  if (!t || !t.prompt?.trim() || !catsMatch || !cardsMatch) return { text: orig, translated: false };
  return {
    text: {
      kind: 'sort',
      prompt: t.prompt,
      categories: t.categories!,
      cards: e.cards.map((c, i) => {
        const tc = t.cards![i]!;
        return {
          id: c.id,
          text: tc.text,
          category_id: c.category_id,
          feedback: tc.feedback,
          ...(c.image ? { image: { file: c.image.file, alt: tc.image_alt ?? c.image.alt } } : {}),
        };
      }),
      ...(e.explanation ? { explanation: t.explanation ?? e.explanation } : {}),
    },
    translated: true,
    tstatus: it!.status,
  };
}

export function locTerm(t: Term, ov: { terms?: CourseOverlay['terms'] } | Record<string, TItem<{ term: string; definition: string }>> | null): Loc<{ term: string; definition: string }> {
  const m = ov && 'terms' in ov ? (ov as { terms?: CourseOverlay['terms'] }).terms : (ov as Record<string, TItem<{ term: string; definition: string }>> | null);
  const it = m?.[t.id];
  return it ? { text: { term: it.text.term, definition: it.text.definition }, translated: true, tstatus: it.status } : { text: { term: t.term, definition: t.definition }, translated: false };
}

/**
 * Название урока для показа. По-русски — как в материале. На другом языке: перевод, если он есть; иначе название, созданное
 * раскладкой («Вопросы 1–4», «Термины»), на языке интерфейса; иначе «Урок N»: заголовок карточки остаётся русским и виден внутри урока.
 */
export function displayLessonTitle(l: SiteLesson, ov: CourseOverlay | null, index: number, lang: string, t: (k: 'lesson.autoQuestions' | 'lesson.autoTerms' | 'lesson.n', p?: Record<string, string | number>) => string): { text: string; original: boolean } {
  const loc = locLesson(l, ov);
  if (lang === 'ru' || loc.translated) return { text: loc.text.title, original: false };
  if (l.auto_title?.kind === 'questions') return { text: t('lesson.autoQuestions', { a: l.auto_title.from, b: l.auto_title.to }), original: false };
  if (l.auto_title?.kind === 'terms') return { text: t('lesson.autoTerms'), original: false };
  return { text: t('lesson.n', { n: index + 1 }), original: false };
}
