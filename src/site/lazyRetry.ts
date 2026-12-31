import { createElement, lazy, type ComponentProps, type ComponentType } from 'react';

const failedResetters = new Set<() => void>();

/**
 * Сбрасывает все упавшие `lazyRetry`-модули, чтобы кнопка «Повторить» или повторный переход
 * по маршруту запустили новый динамический `import()` вместо кешированного отклонённого Promise.
 */
export function resetFailedLazyModules(): void {
  for (const reset of failedResetters) reset();
  failedResetters.clear();
}

/**
 * Обёртка над `React.lazy`, совместимая с React 19:
 * при ошибке оставляет отклонённый Promise стабильным (чтобы ErrorBoundary сразу перехватил сбой
 * без бесконечного цикла Suspense), но регистрирует сброс для кнопки «Повторить» и смены маршрута.
 */
export function lazyRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): ComponentType<ComponentProps<T>> {
  let LazyComp = createLazy();

  function reset() {
    LazyComp = createLazy();
  }

  function createLazy() {
    return lazy(() =>
      loader().catch((err) => {
        failedResetters.add(reset);
        throw err;
      }),
    );
  }

  return function LazyRetryComponent(props: ComponentProps<T>) {
    return createElement(LazyComp, props);
  };
}
