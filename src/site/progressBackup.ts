/**
 * Сводка прогресса по курсам и безопасный экспорт/импорт резервной копии JSON.
 * Чистая логика без прямого обращения к DOM; тестируется через node:test.
 */
import type { SiteCourse } from '../content-model/siteData';
import type { Lang } from './i18n';
import { LANG_KEY } from './i18n';
import { MOTD_DISABLED_KEY } from './motd';
import { SOUND_KEY } from './sound';
import {
  dayKey,
  dueForReview,
  parseProgress,
  PROGRESS_KEY,
  type ExRecord,
  type LessonRecord,
  type Progress,
} from './store';

export const PROGRESS_BACKUP_APP = 'elephantorina';
export const PROGRESS_BACKUP_VERSION = 1;

export interface BackupPrefs {
  lang?: Lang;
  soundEnabled?: boolean;
  motdDisabled?: boolean;
}

export interface ProgressBackupFileV1 {
  app: typeof PROGRESS_BACKUP_APP;
  formatVersion: typeof PROGRESS_BACKUP_VERSION;
  exportedAt: string;
  storage: {
    [PROGRESS_KEY]: Progress;
    [LANG_KEY]?: Lang;
    [SOUND_KEY]?: '0' | '1';
    [MOTD_DISABLED_KEY]?: '1';
  };
}

export type BackupErrorReason =
  | 'invalid_json'
  | 'invalid_format'
  | 'unsupported_version'
  | 'invalid_progress';

export type ValidateBackupResult =
  | {
      ok: true;
      progress: Progress;
      prefs: BackupPrefs;
      completedLessons: number;
      trackedExercises: number;
    }
  | {
      ok: false;
      reason: BackupErrorReason;
    };

export interface CourseProgressRow {
  slug: string;
  done: number;
  total: number;
}

export interface ProgressSummary {
  courses: CourseProgressRow[];
  dueCount: number;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);

const isFiniteNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

function isValidLessonRecord(v: unknown): v is LessonRecord {
  if (!isPlainObject(v)) return false;
  return (
    typeof v.done === 'boolean' &&
    isFiniteNumber(v.best) &&
    v.best >= 0 &&
    v.best <= 100 &&
    isFiniteNumber(v.n) &&
    v.n >= 0 &&
    typeof v.at === 'string'
  );
}

function isValidExRecord(v: unknown): v is ExRecord {
  if (!isPlainObject(v)) return false;
  return (
    typeof v.c === 'string' &&
    isFiniteNumber(v.n) &&
    v.n >= 0 &&
    isFiniteNumber(v.ok) &&
    v.ok >= 0 &&
    typeof v.last === 'boolean' &&
    isFiniteNumber(v.box) &&
    v.box >= 0 &&
    v.box <= 4 &&
    typeof v.at === 'string'
  );
}

/** Имя файла резервной копии по локальной дате устройства: `elephantorina-progress-YYYY-MM-DD.json`. */
export function buildBackupFilename(now = new Date()): string {
  return `elephantorina-progress-${dayKey(now)}.json`;
}

/** Собирает объект резервной копии: только актуальные ключи прогресса и настроек без временного мусора. */
export function buildProgressBackup(
  progress: Progress,
  prefs: BackupPrefs = {},
  now = new Date(),
): ProgressBackupFileV1 {
  const storage: ProgressBackupFileV1['storage'] = {
    [PROGRESS_KEY]: progress,
  };
  if (prefs.lang === 'ru' || prefs.lang === 'en') {
    storage[LANG_KEY] = prefs.lang;
  }
  if (typeof prefs.soundEnabled === 'boolean') {
    storage[SOUND_KEY] = prefs.soundEnabled ? '1' : '0';
  }
  if (prefs.motdDisabled === true) {
    storage[MOTD_DISABLED_KEY] = '1';
  }
  return {
    app: PROGRESS_BACKUP_APP,
    formatVersion: PROGRESS_BACKUP_VERSION,
    exportedAt: now.toISOString(),
    storage,
  };
}

export function serializeProgressBackup(
  progress: Progress,
  prefs: BackupPrefs = {},
  now = new Date(),
): string {
  return `${JSON.stringify(buildProgressBackup(progress, prefs, now), null, 2)}\n`;
}

/**
 * Безопасно проверяет JSON резервной копии перед записью в `localStorage`.
 * При любой ошибке формата или типов возвращает `{ ok: false, reason }`, не затрагивая текущий прогресс.
 */
export function validateProgressBackup(rawText: string): ValidateBackupResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, reason: 'invalid_json' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'invalid_format' };
  }

  if (parsed.app !== PROGRESS_BACKUP_APP) {
    return { ok: false, reason: 'invalid_format' };
  }

  if (typeof parsed.formatVersion !== 'number' || !Number.isInteger(parsed.formatVersion)) {
    return { ok: false, reason: 'invalid_format' };
  }

  if (parsed.formatVersion !== PROGRESS_BACKUP_VERSION) {
    return { ok: false, reason: 'unsupported_version' };
  }

  if (!isPlainObject(parsed.storage)) {
    return { ok: false, reason: 'invalid_format' };
  }

  const rawProgress = parsed.storage[PROGRESS_KEY];
  if (!isPlainObject(rawProgress)) {
    return { ok: false, reason: 'invalid_progress' };
  }

  if (rawProgress.v !== 1 || !isPlainObject(rawProgress.lessons) || !isPlainObject(rawProgress.ex)) {
    return { ok: false, reason: 'invalid_progress' };
  }

  for (const rec of Object.values(rawProgress.lessons)) {
    if (!isValidLessonRecord(rec)) {
      return { ok: false, reason: 'invalid_progress' };
    }
  }

  for (const rec of Object.values(rawProgress.ex)) {
    if (!isValidExRecord(rec)) {
      return { ok: false, reason: 'invalid_progress' };
    }
  }

  const prefs: BackupPrefs = {};
  const rawLang = parsed.storage[LANG_KEY];
  if (rawLang !== undefined) {
    if (rawLang !== 'ru' && rawLang !== 'en') {
      return { ok: false, reason: 'invalid_format' };
    }
    prefs.lang = rawLang;
  }

  const rawSound = parsed.storage[SOUND_KEY];
  if (rawSound !== undefined) {
    if (rawSound !== '0' && rawSound !== '1') {
      return { ok: false, reason: 'invalid_format' };
    }
    prefs.soundEnabled = rawSound !== '0';
  }

  const rawMotd = parsed.storage[MOTD_DISABLED_KEY];
  if (rawMotd !== undefined) {
    if (rawMotd !== '0' && rawMotd !== '1') {
      return { ok: false, reason: 'invalid_format' };
    }
    prefs.motdDisabled = rawMotd === '1';
  } else {
    prefs.motdDisabled = false;
  }

  const normalized = parseProgress(JSON.stringify(rawProgress));
  const completedLessons = Object.values(normalized.lessons).filter((l) => l.done).length;
  const trackedExercises = Object.keys(normalized.ex).length;

  return {
    ok: true,
    progress: { ...normalized, migrated: true, trainersMigrated: true },
    prefs,
    completedLessons,
    trackedExercises,
  };
}

/** Считает пройденные уроки по каждому опубликованному курсу и число заданий к повторению. */
export function summarizeCourseProgress(
  courses: readonly Pick<SiteCourse, 'slug' | 'units'>[],
  progress: Progress,
  shownIds?: ReadonlySet<string>,
  now = new Date(),
): ProgressSummary {
  const rows: CourseProgressRow[] = courses.map((course) => {
    let total = 0;
    let done = 0;
    for (const unit of course.units) {
      for (const lesson of unit.lessons) {
        total += 1;
        if (progress.lessons[lesson.id]?.done) done += 1;
      }
    }
    return { slug: course.slug, done, total };
  });

  const due = dueForReview(progress, now);
  const dueCount = shownIds ? due.filter((id) => shownIds.has(id)).length : due.length;
  return { courses: rows, dueCount };
}
