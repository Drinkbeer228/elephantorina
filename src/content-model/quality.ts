/**
 * Проверки качества заданий. Чистые функции: данные на входе, список замечаний на выходе.
 * Для черновиков (`draft`) замечания — отчёт; для `verified` ошибки (`error`) недопустимы.
 */
import type { CaseDecision, Exercise, SingleChoice, SortExercise } from './types';

export type Severity = 'error' | 'warning';

export interface Issue {
  severity: Severity;
  code: string;
  message: string;
}

/** Правильный вариант не должен быть заметно длиннее самого длинного неверного. */
export const LENGTH_RATIO_MAX = 1.3;
/** Неверный вариант короче этой доли правильного выдаёт себя как заглушка. */
export const SHORT_DISTRACTOR_RATIO = 0.4;
export const MIN_OPTIONS = 3;
export const MAX_OPTIONS = 5;
/** Доля заданий, где правильный вариант строго самый длинный: больше — набор «подсказывает». */
export const LONGEST_SHARE_MAX = 0.5;
export const LONGEST_SHARE_MIN_SAMPLE = 10;
export const MIN_SORT_CATEGORIES = 2;
export const MAX_SORT_CATEGORIES = 6;
export const MIN_SORT_CARDS = 2;
export const MAX_SORT_CARDS = 16;

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const ABSOLUTES = /(^|\s)(всегда|никогда|только|исключительно|абсолютно|полностью|любой|все)(\s|$)/iu;
const ALL_NONE = /(все перечисленн|ни один из перечисленн|всё перечисленн|ничего из перечисленн)/iu;

const issue = (severity: Severity, code: string, message: string): Issue => ({ severity, code, message });

/** Длины: правильный вариант против самого длинного и самого короткого неверных. */
export function lengthCue(correct: string, wrong: string[]): { ratio: number; strictLongest: boolean; shortest: number } {
  const c = correct.trim().length;
  const lens = wrong.map((w) => w.trim().length);
  const maxW = Math.max(...lens, 1);
  const minW = Math.min(...lens, c);
  return { ratio: c / maxW, strictLongest: c > maxW, shortest: minW / Math.max(c, 1) };
}

function checkOptionTexts(texts: string[], correctIdx: number[], out: Issue[]): void {
  if (texts.length < MIN_OPTIONS || texts.length > MAX_OPTIONS) {
    out.push(issue('error', 'options_count', `вариантов ${texts.length}, нужно от ${MIN_OPTIONS} до ${MAX_OPTIONS}`));
  }
  if (texts.some((t) => !t || !t.trim())) out.push(issue('error', 'option_empty', 'пустой вариант ответа'));
  const seen = new Set<string>();
  for (const t of texts) {
    const k = norm(t);
    if (seen.has(k)) out.push(issue('error', 'option_duplicate', `повторяющийся вариант: «${t.slice(0, 40)}»`));
    seen.add(k);
  }
  if (correctIdx.length === 0) return;
  const wrong = texts.filter((_, i) => !correctIdx.includes(i));
  for (const ci of correctIdx) {
    if (!texts[ci] || wrong.length === 0) continue;
    const cue = lengthCue(texts[ci], wrong);
    if (cue.ratio > LENGTH_RATIO_MAX) {
      out.push(issue('error', 'correct_much_longer', `правильный вариант в ${cue.ratio.toFixed(2)} раза длиннее самого длинного неверного (допустимо до ${LENGTH_RATIO_MAX})`));
    }
    if (cue.shortest < SHORT_DISTRACTOR_RATIO) {
      out.push(issue('warning', 'weak_distractor', 'есть неверный вариант намного короче правильного'));
    }
  }
  if (wrong.some((w) => ABSOLUTES.test(w)) && !correctIdx.some((i) => ABSOLUTES.test(texts[i] ?? ''))) {
    out.push(issue('warning', 'absolute_in_distractor', 'неверные варианты с «всегда/никогда/только» выдают себя'));
  }
  if (texts.some((t) => ALL_NONE.test(t))) out.push(issue('warning', 'all_none_option', 'вариант «все/ни один из перечисленных»'));
}

export function checkChoice(q: SingleChoice): Issue[] {
  const out: Issue[] = [];
  if (!q.prompt.trim()) out.push(issue('error', 'prompt_empty', 'пустая формулировка'));
  if (!Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index >= q.options.length) {
    out.push(issue('error', 'answer_out_of_range', `индекс правильного ответа ${q.correct_index} вне 0..${q.options.length - 1}`));
    return out;
  }
  checkOptionTexts(q.options, [q.correct_index], out);
  if (!q.explanation.trim()) out.push(issue('error', 'explanation_empty', 'нет объяснения'));
  if (q.option_notes && q.option_notes.length !== q.options.length) {
    out.push(issue('error', 'option_notes_length', 'разбор вариантов не по длине списка вариантов'));
  }
  return out;
}

export function checkCase(q: CaseDecision): Issue[] {
  const out: Issue[] = [];
  if (!q.situation.trim()) out.push(issue('error', 'situation_empty', 'нет описания ситуации'));
  const correct = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
  if (correct.length === 0) out.push(issue('error', 'case_no_correct', 'в случае нет верного действия'));
  if (q.options.some((o) => !o.feedback?.trim())) out.push(issue('error', 'case_feedback_missing', 'у варианта нет разбора'));
  checkOptionTexts(q.options.map((o) => o.text), correct, out);
  return out;
}

export function checkSort(q: SortExercise): Issue[] {
  const out: Issue[] = [];
  if (!q.prompt?.trim()) out.push(issue('error', 'prompt_empty', 'пустая формулировка'));
  const cats = Array.isArray(q.categories) ? q.categories : [];
  if (cats.length < MIN_SORT_CATEGORIES || cats.length > MAX_SORT_CATEGORIES) {
    out.push(issue('error', 'sort_categories_count', `категорий ${cats.length}, нужно от ${MIN_SORT_CATEGORIES} до ${MAX_SORT_CATEGORIES}`));
  }
  const catIds = new Set<string>();
  const catLabels = new Set<string>();
  for (const c of cats) {
    if (!c.id?.trim()) out.push(issue('error', 'sort_category_empty', 'у категории пустой id'));
    else if (catIds.has(c.id)) out.push(issue('error', 'sort_category_duplicate', `повторяющийся id категории: «${c.id}»`));
    else catIds.add(c.id);
    if (!c.label?.trim()) out.push(issue('error', 'sort_category_empty', 'пустое название категории'));
    else {
      const k = norm(c.label);
      if (catLabels.has(k)) out.push(issue('error', 'sort_category_duplicate', `повторяющееся название категории: «${c.label.slice(0, 40)}»`));
      catLabels.add(k);
    }
  }
  const cards = Array.isArray(q.cards) ? q.cards : [];
  if (cards.length < MIN_SORT_CARDS || cards.length > MAX_SORT_CARDS) {
    out.push(issue('error', 'sort_cards_count', `карточек ${cards.length}, нужно от ${MIN_SORT_CARDS} до ${MAX_SORT_CARDS}`));
  }
  const cardIds = new Set<string>();
  const cardTexts = new Set<string>();
  const usedCats = new Set<string>();
  for (const card of cards) {
    if (!card.id?.trim()) out.push(issue('error', 'sort_card_empty', 'у карточки сортировки пустой id'));
    else if (cardIds.has(card.id)) out.push(issue('error', 'sort_card_duplicate', `повторяющийся id карточки: «${card.id}»`));
    else cardIds.add(card.id);
    if (!card.text?.trim()) out.push(issue('error', 'sort_card_empty', `у карточки «${card.id}» пустой текст`));
    else {
      const k = norm(card.text);
      if (cardTexts.has(k)) out.push(issue('error', 'sort_card_duplicate', `повторяющийся текст карточки: «${card.text.slice(0, 40)}»`));
      cardTexts.add(k);
    }
    if (!catIds.has(card.category_id)) {
      out.push(issue('error', 'sort_card_category_missing', `карточка «${card.id}» ссылается на несуществующую категорию «${card.category_id}»`));
    } else {
      usedCats.add(card.category_id);
    }
    if (!card.feedback?.trim()) out.push(issue('error', 'sort_feedback_missing', `у карточки «${card.id}» нет объяснения`));
    if (card.image !== undefined) {
      if (!card.image.file?.trim() || !card.image.alt?.trim()) {
        out.push(issue('error', 'sort_image_invalid', `у иллюстрации карточки «${card.id}» должны быть заполнены file и alt`));
      }
    }
  }
  for (const c of cats) {
    if (catIds.has(c.id) && !usedCats.has(c.id)) {
      out.push(issue('warning', 'sort_category_unused', `в категорию «${c.label}» не попадает ни одна карточка`));
    }
  }
  return out;
}

export function checkExercise(e: Exercise): Issue[] {
  if (e.type === 'single_choice') return checkChoice(e);
  if (e.type === 'case_decision') return checkCase(e);
  return checkSort(e);
}

/** Набор в целом: доля заданий, где верный вариант строго длиннее остальных. Только по заданиям с выбором. */
export function longestShare(exercises: Exercise[]): { share: number; n: number } {
  let n = 0;
  let longest = 0;
  for (const e of exercises) {
    if (e.type === 'sort') continue;
    const texts = e.type === 'single_choice' ? e.options : e.options.map((o) => o.text);
    const ci = e.type === 'single_choice' ? [e.correct_index] : e.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
    if (ci.length !== 1 || !texts[ci[0]]) continue;
    n++;
    if (lengthCue(texts[ci[0]], texts.filter((_, i) => i !== ci[0])).strictLongest) longest++;
  }
  return { share: n ? longest / n : 0, n };
}

export function checkLongestShare(exercises: Exercise[]): Issue[] {
  const { share, n } = longestShare(exercises);
  if (n >= LONGEST_SHARE_MIN_SAMPLE && share > LONGEST_SHARE_MAX) {
    return [issue('error', 'set_longest_bias', `в ${(share * 100).toFixed(0)}% заданий правильный вариант самый длинный (из ${n}); допустимо до ${LONGEST_SHARE_MAX * 100}%`)];
  }
  return [];
}

/** Положение правильного ответа: ни одна позиция не должна встречаться слишком часто (по заданиям с выбором). */
export const POSITION_SHARE_MAX = 0.4;
export const POSITION_MIN_SAMPLE = 20;

export function checkPositionBalance(exercises: Exercise[]): Issue[] {
  const counts = new Map<number, number>();
  let n = 0;
  for (const e of exercises) {
    if (e.type !== 'single_choice') continue;
    n++;
    counts.set(e.correct_index, (counts.get(e.correct_index) ?? 0) + 1);
  }
  if (n < POSITION_MIN_SAMPLE) return [];
  const out: Issue[] = [];
  for (const [pos, c] of counts) {
    if (c / n > POSITION_SHARE_MAX) out.push(issue('error', 'set_position_bias', `правильный ответ на позиции ${pos + 1} в ${((c / n) * 100).toFixed(0)}% заданий (допустимо до ${POSITION_SHARE_MAX * 100}%)`));
  }
  return out;
}
