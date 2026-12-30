/** Ежесессионное окно приветствия (MOTD): состояние сессии, флаг отключения и случайный термин глоссария. */
import { useSyncExternalStore } from 'react';

export const MOTD_SESSION_KEY = 'slonolingo.motdSessionSeen';
export const MOTD_DISABLED_KEY = 'slonolingo.motdDisabled';
export const MOTD_LAST_TERM_KEY = 'slonolingo.motdLastTermId';

export interface MotdStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

function safeLocalStorage(): MotdStorageLike | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function safeSessionStorage(): MotdStorageLike | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

/** Разбирает значение флага отключения из localStorage: отключается значением '1'. */
export function resolveMotdDisabledFromValue(raw: string | null | undefined): boolean {
  return raw === '1';
}

/** Чистая проверка необходимости показа MOTD в текущей сессии. */
export function shouldShowMotdSession(opts: {
  sessionSeen: string | null | undefined;
  disabled: boolean;
}): boolean {
  if (opts.disabled) return false;
  return opts.sessionSeen !== '1';
}

/**
 * Случайно выбирает термин из глоссария, по возможности избегая повтора последнего показанного ID.
 */
export function pickRandomTerm<T extends { id: string }>(
  terms: readonly T[],
  lastTermId?: string | null,
  rng: () => number = Math.random,
): T | null {
  if (terms.length === 0) return null;
  if (terms.length === 1) return terms[0] ?? null;
  const filtered = lastTermId ? terms.filter((t) => t.id !== lastTermId) : terms;
  const pool = filtered.length > 0 ? filtered : terms;
  const raw = rng();
  const unit = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
  const idx = Math.min(pool.length - 1, Math.floor(unit * pool.length));
  return pool[idx] ?? null;
}

export function readMotdDisabled(storage: MotdStorageLike | undefined = safeLocalStorage()): boolean {
  try {
    return resolveMotdDisabledFromValue(storage?.getItem(MOTD_DISABLED_KEY));
  } catch {
    return false;
  }
}

export function writeMotdDisabled(disabled: boolean, storage: MotdStorageLike | undefined = safeLocalStorage()): void {
  try {
    if (!storage) return;
    if (disabled) {
      storage.setItem(MOTD_DISABLED_KEY, '1');
    } else if (typeof storage.removeItem === 'function') {
      storage.removeItem(MOTD_DISABLED_KEY);
    } else {
      storage.setItem(MOTD_DISABLED_KEY, '0');
    }
  } catch {
    /* хранилище недоступно */
  }
}

export function readMotdSessionSeen(storage: MotdStorageLike | undefined = safeSessionStorage()): string | null {
  try {
    return storage?.getItem(MOTD_SESSION_KEY) ?? null;
  } catch {
    return null;
  }
}

export function markMotdSessionSeen(storage: MotdStorageLike | undefined = safeSessionStorage()): void {
  try {
    storage?.setItem(MOTD_SESSION_KEY, '1');
  } catch {
    /* хранилище недоступно */
  }
}

export function readMotdLastTermId(storage: MotdStorageLike | undefined = safeLocalStorage()): string | null {
  try {
    return storage?.getItem(MOTD_LAST_TERM_KEY) ?? null;
  } catch {
    return null;
  }
}

export function writeMotdLastTermId(termId: string, storage: MotdStorageLike | undefined = safeLocalStorage()): void {
  try {
    storage?.setItem(MOTD_LAST_TERM_KEY, termId);
  } catch {
    /* хранилище недоступно */
  }
}

export function isMotdDueInSession(
  session: MotdStorageLike | undefined = safeSessionStorage(),
  local: MotdStorageLike | undefined = safeLocalStorage(),
): boolean {
  return shouldShowMotdSession({
    sessionSeen: readMotdSessionSeen(session),
    disabled: readMotdDisabled(local),
  });
}

let motdDisabledState = typeof window === 'undefined' ? false : readMotdDisabled();
const motdSubs = new Set<() => void>();

export function isMotdDisabled(): boolean {
  if (typeof window !== 'undefined') {
    motdDisabledState = readMotdDisabled();
  }
  return motdDisabledState;
}

export function setMotdDisabled(next: boolean): void {
  motdDisabledState = next;
  writeMotdDisabled(next);
  motdSubs.forEach((fn) => fn());
}

export const useMotdDisabled = (): boolean =>
  useSyncExternalStore(
    (fn) => {
      motdSubs.add(fn);
      return () => {
        motdSubs.delete(fn);
      };
    },
    isMotdDisabled,
    () => false,
  );
