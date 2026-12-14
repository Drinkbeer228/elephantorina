/** Dev-режим «всё открыто»: хранится отдельно в localStorage и действует только на отображение/доступ (view-only). */
import { useSyncExternalStore } from 'react';

export const UNLOCK_ALL_KEY = 'slonolingo.unlockAll';

type ReadStorage = Pick<Storage, 'getItem'> | undefined;
type WriteStorage = Pick<Storage, 'setItem' | 'removeItem'> | undefined;

function safeStorage(): Storage | undefined {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
}

/** Читает флаг из хранилища; по умолчанию выключен. */
export function readUnlockAll(storage: ReadStorage = safeStorage()): boolean {
  try {
    return storage?.getItem(UNLOCK_ALL_KEY) === '1';
  } catch {
    return false;
  }
}

/** Записывает флаг в хранилище отдельно от прогресса. */
export function writeUnlockAll(next: boolean, storage: WriteStorage = safeStorage()): void {
  try {
    if (!storage) return;
    if (next) storage.setItem(UNLOCK_ALL_KEY, '1');
    else storage.removeItem(UNLOCK_ALL_KEY);
  } catch {
    /* хранилище недоступно */
  }
}

/** View-only проверка доступности урока при активном dev-режиме. */
export function isLessonUnlockedView(openLessons: ReadonlySet<string>, lessonId: string, unlockAll: boolean): boolean {
  return unlockAll || openLessons.has(lessonId);
}

/** View-only проверка доступности модуля/курса при активном dev-режиме. */
export function isCourseUnlockedView(openCourses: ReadonlySet<string>, courseSlug: string, unlockAll: boolean): boolean {
  return unlockAll || openCourses.has(courseSlug);
}

let enabled = typeof window === 'undefined' ? false : readUnlockAll();
const subs = new Set<() => void>();

export const getUnlockAll = (): boolean => enabled;

export function setUnlockAll(next: boolean): void {
  if (next === enabled) return;
  enabled = next;
  writeUnlockAll(next);
  subs.forEach((f) => f());
}

export const useUnlockAll = (): boolean =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getUnlockAll);
