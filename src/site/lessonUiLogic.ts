/** Чистая логика интерфейса урока: стабильный счётчик шагов, автопрокрутка обратной связи и индикатор прокрутки. */

export interface StepCounterInput {
  idx: number;
  mainCount: number;
  extraCount: number;
  inRetryIntro: boolean;
  answeredOk: boolean;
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
 * Считает отображаемый прогресс шага без «убегающего финиша»:
 * в основной части знаменатель фиксирован по `mainCount`, а при переходе к работе над ошибками
 * показывается отдельный счётчик повтора по `extraCount`.
 */
export function computeStepCounter(input: StepCounterInput): StepCounterState {
  const mainTotal = Math.max(1, input.mainCount);
  if (input.inRetryIntro) {
    return {
      phase: 'retry-intro',
      current: mainTotal,
      total: mainTotal,
      retryTotal: Math.max(1, input.extraCount),
      barValue: mainTotal,
      barMax: mainTotal,
    };
  }
  if (input.idx >= input.mainCount && input.extraCount > 0) {
    const retryTotal = Math.max(1, input.extraCount);
    const retryIdx = Math.max(0, input.idx - input.mainCount);
    return {
      phase: 'retry',
      current: Math.min(retryIdx + 1, retryTotal),
      total: retryTotal,
      barValue: Math.min(retryIdx + (input.answeredOk ? 1 : 0), retryTotal),
      barMax: retryTotal,
    };
  }
  const safeIdx = Math.max(0, input.idx);
  return {
    phase: 'main',
    current: Math.min(safeIdx + 1, mainTotal),
    total: mainTotal,
    barValue: Math.min(safeIdx + (input.answeredOk ? 1 : 0), mainTotal),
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
