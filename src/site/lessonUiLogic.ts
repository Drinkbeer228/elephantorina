/** Чистая логика интерфейса урока: стабильный счётчик шагов, автопрокрутка обратной связи и индикатор прокрутки. */

export interface StepCounterInput {
  idx: number;
  mainCount: number;
  extraCount: number;
  inRetryIntro: boolean;
  answeredOk: boolean;
  answeredWrong?: boolean;
}

export type StepCounterState =
  | {
      phase: 'main';
      current: number;
      total: number;
      barValue: number;
      barMax: number;
    }
  | {
      phase: 'retry-intro';
      current: number;
      total: number;
      retryTotal: number;
      barValue: number;
      barMax: number;
    }
  | {
      phase: 'retry';
      current: number;
      total: number;
      barValue: number;
      barMax: number;
    };

/**
 * Считает отображаемый прогресс шага без «убегающего финиша» и без отката слонёнка на повторе:
 * - текстовый счётчик в основной части имеет фиксированный знаменатель `mainCount`,
 *   а на повторе показывает `current / extraCount`;
 * - полоса прогресса (`barValue / barMax`) идёт непрерывно по единому маршруту `0..mainCount`:
 *   ошибки придерживают долю пути до закрытия на повторе, на перебивке `inRetryIntro`
 *   слонёнок остаётся на фактической доле верно пройденных основных шагов (ниже 100%),
 *   а в фазе повтора продолжает идти вперёд и доходит до 100% только после закрытия всех ошибок.
 */
export function computeStepCounter(input: StepCounterInput): StepCounterState {
  const mainTotal = Math.max(1, input.mainCount);
  const safeExtra = Math.max(0, input.extraCount);
  const clampedExtra = Math.min(mainTotal, safeExtra);
  const retryBase = Math.max(0, mainTotal - clampedExtra);

  if (input.inRetryIntro) {
    const retryTotal = Math.max(1, safeExtra);
    return {
      phase: 'retry-intro',
      current: mainTotal,
      total: mainTotal,
      retryTotal,
      barValue: safeExtra > 0 ? Math.min(retryBase, mainTotal - 1) : mainTotal,
      barMax: mainTotal,
    };
  }
  if (input.idx >= input.mainCount && safeExtra > 0) {
    const retryTotal = Math.max(1, safeExtra);
    const retryIdx = Math.max(0, input.idx - input.mainCount);
    const retryDone = Math.min(retryIdx + (input.answeredOk ? 1 : 0), retryTotal);
    const retryAdvance =
      clampedExtra === retryTotal
        ? retryDone
        : Math.round((retryDone / retryTotal) * clampedExtra);
    return {
      phase: 'retry',
      current: Math.min(retryIdx + 1, retryTotal),
      total: retryTotal,
      barValue: Math.min(mainTotal, retryBase + retryAdvance),
      barMax: mainTotal,
    };
  }
  const safeIdx = Math.max(0, input.idx);
  const priorMistakes = Math.max(0, clampedExtra - (input.answeredWrong ? 1 : 0));
  const completedMain = Math.max(0, safeIdx - priorMistakes);
  return {
    phase: 'main',
    current: Math.min(safeIdx + 1, mainTotal),
    total: mainTotal,
    barValue: Math.min(mainTotal, completedMain + (input.answeredOk ? 1 : 0)),
    barMax: mainTotal,
  };
}

/** Возвращает `true`, если ниже в прокручиваемой области «Материал» есть скрытый текст. */
export function hasMoreScrollContent(input: {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  threshold?: number;
}): boolean {
  const threshold = input.threshold ?? 6;
  return input.scrollTop + input.clientHeight < input.scrollHeight - threshold;
}

/**
 * Вычисляет минимальное смещение прокрутки (`deltaY`), чтобы нижняя панель обратной связи
 * с кнопкой «Дальше» полностью попала в видимую область экрана без лишнего скачка.
 */
export function computeFeedbackScrollDelta(input: {
  top: number;
  bottom: number;
  viewportHeight: number;
  margin?: number;
}): number {
  const margin = input.margin ?? 12;
  const maxBottom = input.viewportHeight - margin;
  if (input.bottom <= maxBottom) return 0;
  const overflow = Math.ceil(input.bottom - maxBottom);
  const availableTop = Math.max(0, Math.floor(input.top - margin));
  // Не уводим верх панели выше верхнего края окна, если сама панель выше экрана.
  return Math.min(overflow, availableTop);
}
