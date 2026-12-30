/** Тема оформления: фиксированная дневная палитра полевого журнала (`light`). */
export type Theme = 'light';
export const THEME_KEY = 'slonolingo.theme';
export const DEFAULT_THEME: Theme = 'light';

/**
 * Безопасно читает тему из хранилища.
 * Устаревшие значения (`'dark'`, `'auto'` и др. в `localStorage`) игнорируются —
 * приложение всегда работает в дневном режиме `'light'`.
 */
export function readTheme(storage: Pick<Storage, 'getItem'> | undefined): Theme {
  try {
    storage?.getItem(THEME_KEY);
  } catch {
    /* хранилище недоступно */
  }
  return DEFAULT_THEME;
}

const applyDayTheme = (): void => {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = DEFAULT_THEME;
  }
};
applyDayTheme();

export const getTheme = (): Theme => DEFAULT_THEME;
export function setTheme(_t?: string): void {
  applyDayTheme();
}
export const useTheme = (): Theme => DEFAULT_THEME;
