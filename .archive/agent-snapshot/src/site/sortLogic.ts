/**
 * Чистая логика упражнения типа `sort` (распределение карточек по категориям).
 * Не зависит от DOM и React — покрывается модульными тестами (`sortLogic.test.ts`).
 */
import type { SortCardImage, SortCategory } from '../content-model/types';
import { hash } from './logic';

export interface SortCardItem {
  id: string;
  text: string;
  category_id: string;
  feedback: string;
  image?: SortCardImage;
}

export interface SortState {
  /** Порядок отображения карточек (детерминированно перемешан по id и номеру попытки). */
  order: string[];
  /** Текущее распределение: id карточки → id категории (если ключа нет, карточка в пуле). */
  placements: Record<string, string>;
  /** Выбранная карточка для управления касанием / клавиатурой. */
  selectedCardId: string | null;
  /** Показан ли результат проверки. */
  checked: boolean;
  /** Номер попытки внутри упражнения (растёт при повторе). */
  attempt: number;
}

export interface SortCardVerdict {
  card: SortCardItem;
  placedCategoryId: string | null;
  correctCategoryId: string;
  isCorrect: boolean;
}

export interface SortGradeResult {
  total: number;
  correctCount: number;
  wrongCount: number;
  allCorrect: boolean;
  percent: number;
  byCard: Record<string, SortCardVerdict>;
  /** Все карточки, сгруппированные по их ПРАВИЛЬНЫМ категориям для разбора после проверки. */
  correctByCategory: Record<string, SortCardVerdict[]>;
}

/** Детерминированный порядок карточек для данной попытки. */
export function sortCardOrder(exerciseId: string, cards: readonly SortCardItem[], attempt: number): string[] {
  return [...cards]
    .map((c) => [c.id, hash(`${exerciseId}#sort#${attempt}#${c.id}`)] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([id]) => id);
}

/** Начальное состояние упражнения: все карточки в пуле, ничего не выбрано. */
export function createSortState(exerciseId: string, cards: readonly SortCardItem[], attempt = 0): SortState {
  return {
    order: sortCardOrder(exerciseId, cards, attempt),
    placements: {},
    selectedCardId: null,
    checked: false,
    attempt,
  };
}

/** Выбор или снятие выбора карточки (для клика/касания и клавиатуры). */
export function selectCard(state: SortState, cardId: string | null): SortState {
  if (state.checked) return state;
  if (cardId === null || state.selectedCardId === cardId) {
    return { ...state, selectedCardId: null };
  }
  return { ...state, selectedCardId: cardId };
}

/** Назначает или переносит карточку в категорию. До проверки можно свободно менять ответы. */
export function assignCard(
  state: SortState,
  cardId: string,
  categoryId: string,
  validCategoryIds: ReadonlySet<string>,
): SortState {
  if (state.checked) return state;
  if (!validCategoryIds.has(categoryId)) return state;
  if (!state.order.includes(cardId)) return state;
  const nextPlacements = { ...state.placements, [cardId]: categoryId };
  return {
    ...state,
    placements: nextPlacements,
    selectedCardId: state.selectedCardId === cardId ? null : state.selectedCardId,
  };
}

/** Возвращает карточку из категории обратно в общий пул. */
export function unassignCard(state: SortState, cardId: string): SortState {
  if (state.checked) return state;
  if (!(cardId in state.placements)) {
    return state.selectedCardId === cardId ? { ...state, selectedCardId: null } : state;
  }
  const nextPlacements = { ...state.placements };
  delete nextPlacements[cardId];
  return {
    ...state,
    placements: nextPlacements,
    selectedCardId: state.selectedCardId === cardId ? null : state.selectedCardId,
  };
}

/** Сбрасывает все текущие размещения до проверки, сохраняя порядок карточек. */
export function clearPlacements(state: SortState): SortState {
  if (state.checked) return state;
  return { ...state, placements: {}, selectedCardId: null };
}

/** Карточки, которые ещё не распределены по категориям, в порядке `state.order`. */
export function unassignedCards(state: SortState, cards: readonly SortCardItem[]): SortCardItem[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return state.order
    .filter((id) => !(id in state.placements))
    .map((id) => byId.get(id))
    .filter((c): c is SortCardItem => !!c);
}

/** Карточки, помещённые пользователем в указанную категорию, в порядке `state.order`. */
export function cardsInCategory(state: SortState, cards: readonly SortCardItem[], categoryId: string): SortCardItem[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return state.order
    .filter((id) => state.placements[id] === categoryId)
    .map((id) => byId.get(id))
    .filter((c): c is SortCardItem => !!c);
}

export function placedCount(state: SortState, cards: readonly SortCardItem[]): number {
  let n = 0;
  for (const c of cards) {
    if (c.id in state.placements) n++;
  }
  return n;
}

export function allCardsPlaced(state: SortState, cards: readonly SortCardItem[]): boolean {
  return cards.length > 0 && placedCount(state, cards) === cards.length;
}

/** Переводит состояние в проверенное. */
export function markChecked(state: SortState): SortState {
  if (state.checked) return state;
  return { ...state, checked: true, selectedCardId: null };
}

/** Повтор упражнения: очищает ответы и перестраивает порядок карточек. */
export function resetSortState(exerciseId: string, cards: readonly SortCardItem[], state: SortState): SortState {
  return createSortState(exerciseId, cards, state.attempt + 1);
}

/** Проверяет распределение карточек и собирает полную картину для обратной связи. */
export function gradeSort(
  state: SortState,
  categories: readonly SortCategory[],
  cards: readonly SortCardItem[],
): SortGradeResult {
  const byCard: Record<string, SortCardVerdict> = {};
  const correctByCategory: Record<string, SortCardVerdict[]> = Object.fromEntries(categories.map((c) => [c.id, []]));
  let correctCount = 0;

  for (const card of cards) {
    const placedCategoryId = state.placements[card.id] ?? null;
    const isCorrect = placedCategoryId === card.category_id;
    if (isCorrect) correctCount++;
    const verdict: SortCardVerdict = {
      card,
      placedCategoryId,
      correctCategoryId: card.category_id,
      isCorrect,
    };
    byCard[card.id] = verdict;
    (correctByCategory[card.category_id] ??= []).push(verdict);
  }

  const total = cards.length;
  const wrongCount = total - correctCount;
  const percent = total > 0 ? Math.round((correctCount / total) * 100) : 100;

  return {
    total,
    correctCount,
    wrongCount,
    allCorrect: total > 0 && wrongCount === 0,
    percent,
    byCard,
    correctByCategory,
  };
}
