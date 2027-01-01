/**
 * Переводы содержимого. Оригинал (русский) не меняется: перевод лежит отдельно, привязан к id сущности
 * и имеет собственное состояние проверки. Язык может отсутствовать или устареть: тогда сайт показывает оригинал.
 *
 * Состояние перевода не равно состоянию оригинала: `verified` + `editorial` — перевод сверен редактором с оригиналом,
 * `verified` + `expert` — проверен двуязычным специалистом по теме. Перевод можно проверять, только если оригинал проверен.
 */
import { createHash } from 'node:crypto';
import type { ContentSet, Course, Exercise, Lesson, Review, Term, Unit } from './types';

export const LANGS = ['ru', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const SOURCE_LANG: Lang = 'ru';
export const TRANSLATION_LANGS = LANGS.filter((l) => l !== SOURCE_LANG);

export interface CaseOptionText { text: string; feedback: string }
export interface SortCategoryText { id: string; label: string }
export interface SortCardText { id: string; text: string; feedback: string; image_alt?: string }
export type TextOf =
  | { kind: 'course'; title: string; subtitle?: string }
  | { kind: 'unit'; title: string }
  | { kind: 'lesson'; title: string; cards?: { heading: string; body: string; image_captions?: string[] }[] }
  | { kind: 'choice'; prompt: string; options: string[]; explanation: string; option_notes?: (string | null)[] }
  | { kind: 'case'; title: string; situation: string; options: CaseOptionText[] }
  | { kind: 'sort'; prompt: string; categories: SortCategoryText[]; cards: SortCardText[]; explanation?: string }
  | { kind: 'term'; term: string; definition: string };

export interface TranslationEntry {
  /** id сущности оригинала: crs:, unit:, lsn:, ex:, tm:. */
  id: string;
  /** Отпечаток русского текста, с которого сделан перевод; при изменении оригинала перевод считается устаревшим. */
  src_hash: string;
  review: Review;
  text: TextOf;
}

export interface TranslationFile {
  schema: 'slonolingo.i18n/1';
  lang: Lang;
  entries: TranslationEntry[];
}

/** Тексты оригинала, которые переводятся, в том же виде, что и перевод. */
export function sourceText(x: Course | Unit | Lesson | Exercise | Term): TextOf {
  if ('units' in x) return { kind: 'course', title: x.title, ...(x.subtitle ? { subtitle: x.subtitle } : {}) };
  if ('lessons' in x) return { kind: 'unit', title: x.title };
  if ('exercise_ids' in x) return { kind: 'lesson', title: x.title, ...(x.intro_cards?.length ? { cards: x.intro_cards.map((c) => ({ heading: c.heading, body: c.body })) } : {}) };
  if ('term' in x) return { kind: 'term', term: x.term, definition: x.definition };
  if (x.type === 'single_choice') return { kind: 'choice', prompt: x.prompt, options: x.options, explanation: x.explanation, ...(x.option_notes ? { option_notes: x.option_notes } : {}) };
  if (x.type === 'case_decision') return { kind: 'case', title: x.title, situation: x.situation, options: x.options.map((o) => ({ text: o.text, feedback: o.feedback })) };
  return {
    kind: 'sort',
    prompt: x.prompt,
    categories: x.categories.map((c) => ({ id: c.id, label: c.label })),
    cards: x.cards.map((c) => ({ id: c.id, text: c.text, feedback: c.feedback, ...(c.image ? { image_alt: c.image.alt } : {}) })),
    ...(x.explanation ? { explanation: x.explanation } : {}),
  };
}

export const hashText = (t: TextOf): string => createHash('sha1').update(JSON.stringify(t)).digest('hex').slice(0, 12);

/** Все сущности, которые можно переводить, по id. */
export function translatables(set: ContentSet): Map<string, Course | Unit | Lesson | Exercise | Term> {
  const m = new Map<string, Course | Unit | Lesson | Exercise | Term>();
  for (const c of set.courses) { m.set(c.id, c); for (const u of c.units) { m.set(u.id, u); for (const l of u.lessons) m.set(l.id, l); } }
  for (const b of set.banks) { for (const e of b.file.exercises) m.set(e.id, e); for (const t of b.file.terms) m.set(t.id, t); }
  return m;
}

export interface I18nFinding { severity: 'error' | 'warning'; code: string; where: string; message: string }

const nonEmpty = (s: unknown) => typeof s === 'string' && s.trim().length > 0;

/** Проверка переводов: привязка к оригиналу, форма, порядок вариантов, состояния. */
/** Состояние проверки оригинала для каждой сущности: у раздела и урока без своего — состояние курса. */
export function effectiveReviews(set: ContentSet): Map<string, Review> {
  const m = new Map<string, Review>();
  for (const c of set.courses) { m.set(c.id, c.review); for (const u of c.units) { m.set(u.id, c.review); for (const l of u.lessons) m.set(l.id, l.review ?? c.review); } }
  for (const b of set.banks) for (const x of [...b.file.exercises, ...b.file.terms]) m.set(x.id, x.review);
  return m;
}

export function validateTranslations(set: ContentSet, files: TranslationFile[]): I18nFinding[] {
  const reviews = effectiveReviews(set);
  const out: I18nFinding[] = [];
  const src = translatables(set);
  const seen = new Set<string>();
  const f = (severity: I18nFinding['severity'], code: string, where: string, message: string) => out.push({ severity, code, where, message });
  for (const file of files) {
    if (file.schema !== 'slonolingo.i18n/1') f('error', 'i18n_schema', file.lang, `схема «${file.schema}»`);
    if (file.lang === SOURCE_LANG) f('error', 'i18n_source_lang', file.lang, 'оригинал не переводится сам на себя');
    for (const e of file.entries) {
      const where = `${file.lang}:${e.id}`;
      if (seen.has(where)) f('error', 'i18n_duplicate', where, 'повторный перевод одной сущности');
      seen.add(where);
      const o = src.get(e.id);
      if (!o) { f('error', 'i18n_missing_source', where, 'нет сущности-оригинала'); continue; }
      const orig = sourceText(o);
      if (orig.kind !== e.text.kind) { f('error', 'i18n_kind', where, `оригинал «${orig.kind}», перевод «${e.text.kind}»`); continue; }
      if (hashText(orig) !== e.src_hash) f('warning', 'i18n_stale', where, 'оригинал изменился после перевода: на сайте показывается оригинал');
      checkShape(orig, e.text, where, f);
      if ('exercise_ids' in o && e.text.kind === 'lesson' && e.text.cards && o.intro_cards) {
        e.text.cards.forEach((tc, ci) => {
          const origImgs = o.intro_cards?.[ci]?.images ?? [];
          if (tc.image_captions !== undefined) {
            if (!Array.isArray(tc.image_captions) || tc.image_captions.length !== origImgs.length) {
              f('error', 'i18n_image_captions_count', where, `карточка ${ci}: подписей ${Array.isArray(tc.image_captions) ? tc.image_captions.length : 0}, в оригинале ${origImgs.length}`);
            } else {
              tc.image_captions.forEach((cap, ii) => {
                if (!nonEmpty(cap)) f('error', 'i18n_empty', where, `пустое поле «cards[${ci}].image_captions[${ii}]»`);
                else if (file.lang === 'en' && /[А-Яа-яЁё]/.test(cap)) {
                  f('error', 'i18n_image_caption_untranslated', where, `карточка ${ci}: подпись к иллюстрации ${ii + 1} содержит кириллицу`);
                }
              });
            }
          } else if (file.lang === 'en' && origImgs.some((img) => /^img\/(?:atlas|keepers|practice)\//.test(img.file))) {
            f('error', 'i18n_image_caption_untranslated', where, `карточка ${ci}: нет английского перевода подписи к гравюре`);
          }
        });
      }
      if (e.review.status === 'verified') {
        if (e.review.level !== 'editorial' && e.review.level !== 'expert') f('error', 'i18n_no_level', where, 'проверенный перевод без уровня проверки');
        if (!e.review.reviewer || !e.review.reviewed_at) f('error', 'i18n_no_reviewer', where, 'проверенный перевод без проверяющего и даты');
        const parent = reviews.get(e.id) ?? { status: 'draft' as const };
        if (parent.status !== 'verified') f('error', 'i18n_verified_over_draft', where, 'перевод проверен, а оригинал не проверен');
        if (e.review.level === 'expert' && parent.level !== 'expert' && parent.status === 'verified') f('warning', 'i18n_expert_over_editorial', where, 'экспертный перевод оригинала с редакционной проверкой');
      }
    }
  }
  return out;
}

function checkShape(o: TextOf, t: TextOf, where: string, f: (s: 'error' | 'warning', c: string, w: string, m: string) => void): void {
  const need = (label: string, v: unknown) => { if (!nonEmpty(v)) f('error', 'i18n_empty', where, `пустое поле «${label}»`); };
  if (o.kind === 'course' && t.kind === 'course') { need('title', t.title); if (o.subtitle && !t.subtitle) f('warning', 'i18n_partial', where, 'нет перевода подзаголовка'); }
  else if (o.kind === 'unit' && t.kind === 'unit') need('title', t.title);
  else if (o.kind === 'lesson' && t.kind === 'lesson') {
    need('title', t.title);
    // Можно перевести только название урока: карточки тогда показываются на русском. Если карточки есть, их столько же, сколько в оригинале.
    if (t.cards && t.cards.length !== (o.cards?.length ?? 0)) f('error', 'i18n_cards_count', where, `карточек ${t.cards.length}, в оригинале ${o.cards?.length ?? 0}`);
    t.cards?.forEach((c, i) => { need(`cards[${i}].heading`, c.heading); need(`cards[${i}].body`, c.body); });
  } else if (o.kind === 'term' && t.kind === 'term') { need('term', t.term); need('definition', t.definition); }
  else if (o.kind === 'choice' && t.kind === 'choice') {
    need('prompt', t.prompt);
    if (o.options.length !== t.options.length) f('error', 'i18n_options_count', where, `вариантов ${t.options.length}, в оригинале ${o.options.length}: порядок и число вариантов менять нельзя`);
    t.options.forEach((x, i) => need(`options[${i}]`, x));
    if (o.explanation && !nonEmpty(t.explanation)) f('error', 'i18n_empty', where, 'нет перевода объяснения');
    if ((o.option_notes?.length ?? 0) !== (t.option_notes?.length ?? 0)) f('error', 'i18n_notes_count', where, 'разборы вариантов не по длине оригинала');
    o.option_notes?.forEach((n, i) => { if ((n === null) !== (t.option_notes?.[i] === null)) f('error', 'i18n_notes_shape', where, `разбор варианта ${i + 1}: пустой/непустой не совпадает с оригиналом`); });
  } else if (o.kind === 'case' && t.kind === 'case') {
    need('title', t.title); need('situation', t.situation);
    if (o.options.length !== t.options.length) f('error', 'i18n_options_count', where, 'число действий не совпадает с оригиналом');
    t.options.forEach((x, i) => { need(`options[${i}].text`, x.text); need(`options[${i}].feedback`, x.feedback); });
  } else if (o.kind === 'sort' && t.kind === 'sort') {
    need('prompt', t.prompt);
    if (o.categories.length !== t.categories.length) {
      f('error', 'i18n_sort_categories_count', where, `категорий ${t.categories.length}, в оригинале ${o.categories.length}`);
    } else {
      o.categories.forEach((c, i) => {
        const tc = t.categories[i];
        if (!tc || tc.id !== c.id) f('error', 'i18n_sort_category_id', where, `категория ${i + 1}: id «${tc?.id ?? ''}», ожидался «${c.id}»`);
        else need(`categories[${i}].label`, tc.label);
      });
    }
    if (o.cards.length !== t.cards.length) {
      f('error', 'i18n_sort_cards_count', where, `карточек ${t.cards.length}, в оригинале ${o.cards.length}`);
    } else {
      o.cards.forEach((c, i) => {
        const tc = t.cards[i];
        if (!tc || tc.id !== c.id) f('error', 'i18n_sort_card_id', where, `карточка ${i + 1}: id «${tc?.id ?? ''}», ожидался «${c.id}»`);
        else {
          need(`cards[${i}].text`, tc.text);
          need(`cards[${i}].feedback`, tc.feedback);
          if (c.image_alt) need(`cards[${i}].image_alt`, tc.image_alt);
        }
      });
    }
    if (o.explanation && !nonEmpty(t.explanation)) f('error', 'i18n_empty', where, 'нет перевода объяснения');
  }
}
