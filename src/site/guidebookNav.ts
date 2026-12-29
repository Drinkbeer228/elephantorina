/**
 * Чистая логика вкладок и аккордеонов уроков внутри Справочника раздела (`GuidebookPage`).
 */

export type GuideTabId = 'cards' | 'articles' | 'terms';

export interface GuideTabItem {
  id: GuideTabId;
  count: number;
}

export interface GuideTabCounts {
  cardsCount: number;
  articlesCount: number;
  termsCount: number;
}

/**
 * Формирует список видимых вкладок в порядке Карточки → Статьи → Термины.
 * Вкладки с нулевым счётчиком скрываются.
 */
export function buildGuideTabs(counts: GuideTabCounts): GuideTabItem[] {
  const candidates: GuideTabItem[] = [
    { id: 'cards', count: counts.cardsCount },
    { id: 'articles', count: counts.articlesCount },
    { id: 'terms', count: counts.termsCount },
  ];
  return candidates.filter((item) => item.count > 0);
}

/**
 * Возвращает корректную активную вкладку: если текущая есть среди видимых,
 * оставляет её, иначе выбирает первую непустую.
 */
export function resolveActiveGuideTab(tabs: readonly GuideTabItem[], current: GuideTabId | null): GuideTabId | null {
  if (tabs.length === 0) return null;
  if (current && tabs.some((t) => t.id === current)) return current;
  return tabs[0].id;
}

/**
 * Начальное состояние аккордеонов уроков: открыт только первый урок раздела.
 */
export function initialOpenLessonIds(lessonIds: readonly string[]): Set<string> {
  if (lessonIds.length === 0) return new Set();
  return new Set([lessonIds[0]]);
}

/**
 * Переключает раскрытие конкретного урока в наборе открытых аккордеонов.
 */
export function toggleLessonAccordion(openIds: ReadonlySet<string>, lessonId: string): Set<string> {
  const next = new Set(openIds);
  if (next.has(lessonId)) {
    next.delete(lessonId);
  } else {
    next.add(lessonId);
  }
  return next;
}

/**
 * Переход между вкладками по клавишам ArrowLeft / ArrowRight / Home / End.
 */
export function nextGuideTabByKey(
  tabs: readonly GuideTabItem[],
  current: GuideTabId,
  key: string,
): GuideTabId | null {
  if (tabs.length === 0) return null;
  const idx = tabs.findIndex((t) => t.id === current);
  if (idx < 0) return tabs[0].id;
  if (key === 'ArrowRight') return tabs[(idx + 1) % tabs.length].id;
  if (key === 'ArrowLeft') return tabs[(idx - 1 + tabs.length) % tabs.length].id;
  if (key === 'Home') return tabs[0].id;
  if (key === 'End') return tabs[tabs.length - 1].id;
  return null;
}
