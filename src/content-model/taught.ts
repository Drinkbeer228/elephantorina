/**
 * Правило: тест проверяет только то, чему учили в уроке.
 *
 * Урок «учит» тому, что написано в его вводных карточках (и в карточках терминов, они строятся из самих терминов).
 * Задание допускается в урок, только если у урока есть подтверждение `exercise_support[id]`: номер карточки и
 * дословная цитата, из которой следует правильный ответ. Сверка с источником («проверено») этого не заменяет:
 * утверждение может быть верным и всё равно не быть изложенным в уроке. Задания без подтверждения остаются в данных,
 * но в тест не попадают. Ничего не домысливается: подтверждение выдаёт человек, код проверяет только, что цитата настоящая.
 */
import type { Exercise, Lesson } from './types';

/** Текст для сравнения цитат: без разметки, пробелы и переносы строк схлопнуты, регистр не важен. */
export const normQuote = (s: string): string => s.replace(/[*_`$]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

export const numbersIn = (s: string): string[] => s.match(/\d+(?:[.,]\d+)?/g) ?? [];

/** Минимальная длина цитаты: короткая находится где угодно и ничего не подтверждает. */
export const MIN_QUOTE = 20;

export type SupportCode = 'taught_unknown_exercise' | 'taught_card_missing' | 'taught_no_quote' | 'taught_quote_short' | 'taught_quote_not_in_card' | 'taught_number_missing';
export interface SupportProblem { code: SupportCode; exerciseId: string; message: string }

/** Текст правильного ответа (у разбора случая — всех верных вариантов). */
export function correctText(e: Exercise): string {
  return e.type === 'single_choice' ? e.options[e.correct_index] ?? '' : e.options.filter((o) => o.correct).map((o) => o.text).join(' ');
}

/** Ошибки в подтверждениях одного урока. Пустой список — все записанные подтверждения настоящие. */
export function checkSupport(lesson: Lesson, exById: Map<string, Exercise>): SupportProblem[] {
  const out: SupportProblem[] = [];
  const cards = lesson.intro_cards ?? [];
  for (const [id, refs] of Object.entries(lesson.exercise_support ?? {})) {
    const p = (code: SupportCode, message: string) => out.push({ code, exerciseId: id, message: `${id}: ${message}` });
    const e = exById.get(id);
    if (!e || !lesson.exercise_ids.includes(id)) { p('taught_unknown_exercise', 'подтверждение есть, а задания нет в этом уроке'); continue; }
    if (!refs.length) { p('taught_no_quote', 'у подтверждения нет цитаты'); continue; }
    let quoted = '';
    let ok = true;
    for (const r of refs) {
      const card = cards[r.card];
      if (!card) { p('taught_card_missing', `нет карточки ${r.card}`); ok = false; continue; }
      const q = normQuote(r.quote);
      if (q.length < MIN_QUOTE) { p('taught_quote_short', `цитата короче ${MIN_QUOTE} знаков`); ok = false; continue; }
      if (!normQuote(`${card.heading} ${card.body}`).includes(q)) { p('taught_quote_not_in_card', `цитаты нет в карточке ${r.card}: «${r.quote.slice(0, 60)}»`); ok = false; continue; }
      quoted += ` ${normQuote(r.quote)}`;
    }
    if (!ok) continue;
    const have = new Set(numbersIn(quoted));
    const lacking = numbersIn(correctText(e)).filter((n) => !have.has(n));
    if (lacking.length) p('taught_number_missing', `в правильном ответе есть число ${lacking.join(', ')}, а в цитате его нет`);
  }
  return out;
}

/** Задания урока, которым можно учить и которые можно спрашивать: есть подтверждение, и оно настоящее. */
export function taughtExercises(lesson: Lesson, exById: Map<string, Exercise>): Exercise[] {
  const bad = new Set(checkSupport(lesson, exById).map((x) => x.exerciseId));
  return lesson.exercise_ids.flatMap((id) => {
    const e = exById.get(id);
    return e && lesson.exercise_support?.[id] && !bad.has(id) ? [e] : [];
  });
}
