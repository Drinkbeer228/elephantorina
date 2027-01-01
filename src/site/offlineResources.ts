/**
 * Проверка и прогрев локальных runtime-кешей Workbox для офлайн-работы:
 * - аудио атмосферы (`elephantorina-audio-v1`),
 * - ключевые иллюстрации уроков (`elephantorina-media-v1`).
 */
import type { SiteCourse } from '../content-model/siteData';
import { resolveAmbientAudioUrl, type AmbientAudioProfile } from './biomeBlock';
import { isQuotaExceededError } from './pwaModel';

export const OFFLINE_AUDIO_CACHE_NAME = 'elephantorina-audio-v1';
export const OFFLINE_MEDIA_CACHE_NAME = 'elephantorina-media-v1';

const LESSON_ILLUSTRATION_PATTERN = /^img\/(?:atlas|keepers|practice)\//i;
const AMBIENT_PROFILES_FOR_OFFLINE: readonly AmbientAudioProfile[] = ['savanna-day', 'jungle-day'];
const PREWARM_CONCURRENCY = 4;

export interface OfflineCacheLike {
  match: (request: string) => Promise<Response | undefined>;
  put: (request: string, response: Response) => Promise<void>;
}

export interface OfflineCacheStorageLike {
  keys: () => Promise<string[]>;
  open: (cacheName: string) => Promise<OfflineCacheLike>;
}

export interface OfflineGroupStatus {
  cached: number;
  total: number;
}

export interface OfflineAssetsStatus {
  supported: boolean;
  audio: OfflineGroupStatus;
  illustrations: OfflineGroupStatus;
  complete: boolean;
}

export interface OfflineAssetsPlan {
  audioUrls: string[];
  illustrationUrls: string[];
}

export type OfflinePrewarmErrorReason = 'unsupported' | 'offline' | 'quota' | 'network';

export interface OfflinePrewarmResult {
  ok: boolean;
  reason?: OfflinePrewarmErrorReason;
  status: OfflineAssetsStatus;
}

function normalizeBaseUrl(baseUrl?: string): string {
  const raw = baseUrl ?? (typeof import.meta !== 'undefined' ? import.meta.env?.BASE_URL : undefined) ?? '/';
  return raw.replace(/\/?$/, '/');
}

function resolveAssetUrl(relPath: string, baseUrl?: string): string {
  return `${normalizeBaseUrl(baseUrl)}${relPath.replace(/^\/+/, '')}`;
}

/** Собирает URL фоновых аудиофайлов из `resolveAmbientAudioUrl()` без дублирования путей. */
export function collectOfflineAudioUrls(baseUrl?: string): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const profile of AMBIENT_PROFILES_FOR_OFFLINE) {
    const url = resolveAmbientAudioUrl(profile, baseUrl);
    if (url && !seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  }
  return urls;
}

/**
 * Извлекает уникальные пути иллюстраций уроков (`img/atlas/*`, `img/keepers/*`, `img/practice/*`)
 * напрямую из загруженных данных курсов.
 */
export function collectOfflineIllustrationUrls(
  courses: readonly SiteCourse[],
  baseUrl?: string,
): string[] {
  const paths = new Set<string>();
  for (const course of courses) {
    for (const unit of course.units) {
      for (const lesson of unit.lessons) {
        for (const card of lesson.cards) {
          for (const img of card.images ?? []) {
            const clean = img.file.replace(/^\/+/, '');
            if (LESSON_ILLUSTRATION_PATTERN.test(clean)) {
              paths.add(clean);
            }
          }
        }
        for (const ex of lesson.exercises) {
          if (ex.type !== 'sort') continue;
          for (const card of ex.cards) {
            const clean = card.image?.file?.replace(/^\/+/, '');
            if (clean && LESSON_ILLUSTRATION_PATTERN.test(clean)) {
              paths.add(clean);
            }
          }
        }
      }
    }
  }
  return [...paths].sort().map((rel) => resolveAssetUrl(rel, baseUrl));
}

export function buildOfflineAssetsPlan(
  courses: readonly SiteCourse[],
  baseUrl?: string,
): OfflineAssetsPlan {
  return {
    audioUrls: collectOfflineAudioUrls(baseUrl),
    illustrationUrls: collectOfflineIllustrationUrls(courses, baseUrl),
  };
}

function defaultCacheStorage(): OfflineCacheStorageLike | null {
  if (typeof caches === 'undefined') return null;
  return caches as unknown as OfflineCacheStorageLike;
}

function isCacheableResponse(res: Response): boolean {
  return res.ok || res.status === 0;
}

async function countCachedInStore(
  storage: OfflineCacheStorageLike,
  existingKeys: ReadonlySet<string>,
  cacheName: string,
  urls: readonly string[],
): Promise<OfflineGroupStatus> {
  if (urls.length === 0 || !existingKeys.has(cacheName)) {
    return { cached: 0, total: urls.length };
  }
  const cache = await storage.open(cacheName);
  let cached = 0;
  for (const url of urls) {
    const hit = await cache.match(url);
    if (hit) cached++;
  }
  return { cached, total: urls.length };
}

function summarizeStatus(
  supported: boolean,
  audio: OfflineGroupStatus,
  illustrations: OfflineGroupStatus,
): OfflineAssetsStatus {
  const total = audio.total + illustrations.total;
  const complete = supported && total > 0 && audio.cached === audio.total && illustrations.cached === illustrations.total;
  return { supported, audio, illustrations, complete };
}

/** Пассивно проверяет, какие аудио- и медиаресурсы уже лежат в локальных кешах. */
export async function checkOfflineAssetsStatus(
  plan: OfflineAssetsPlan,
  deps: { caches?: OfflineCacheStorageLike | null } = {},
): Promise<OfflineAssetsStatus> {
  const storage = deps.caches !== undefined ? deps.caches : defaultCacheStorage();
  if (!storage) {
    return summarizeStatus(
      false,
      { cached: 0, total: plan.audioUrls.length },
      { cached: 0, total: plan.illustrationUrls.length },
    );
  }
  try {
    const keys = new Set(await storage.keys());
    const [audio, illustrations] = await Promise.all([
      countCachedInStore(storage, keys, OFFLINE_AUDIO_CACHE_NAME, plan.audioUrls),
      countCachedInStore(storage, keys, OFFLINE_MEDIA_CACHE_NAME, plan.illustrationUrls),
    ]);
    return summarizeStatus(true, audio, illustrations);
  } catch {
    return summarizeStatus(
      false,
      { cached: 0, total: plan.audioUrls.length },
      { cached: 0, total: plan.illustrationUrls.length },
    );
  }
}

async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx]!);
    }
  });
  await Promise.all(runners);
}

/**
 * Прогревает runtime-кеши (`elephantorina-audio-v1` и `elephantorina-media-v1`) недостающими файлами.
 * Уже сохранённые записи не перезагружаются.
 */
export async function prewarmOfflineAssets(
  plan: OfflineAssetsPlan,
  deps: {
    caches?: OfflineCacheStorageLike | null;
    fetchImpl?: typeof fetch;
    online?: boolean;
  } = {},
): Promise<OfflinePrewarmResult> {
  const storage = deps.caches !== undefined ? deps.caches : defaultCacheStorage();
  const fetchFn = deps.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (!storage || !fetchFn) {
    const status = summarizeStatus(
      false,
      { cached: 0, total: plan.audioUrls.length },
      { cached: 0, total: plan.illustrationUrls.length },
    );
    return { ok: false, reason: 'unsupported', status };
  }

  const current = await checkOfflineAssetsStatus(plan, { caches: storage });
  if (current.complete) {
    return { ok: true, status: current };
  }

  const online = deps.online ?? (typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
  if (!online) {
    return { ok: false, reason: 'offline', status: current };
  }

  let audioCache: OfflineCacheLike;
  let mediaCache: OfflineCacheLike;
  try {
    [audioCache, mediaCache] = await Promise.all([
      storage.open(OFFLINE_AUDIO_CACHE_NAME),
      storage.open(OFFLINE_MEDIA_CACHE_NAME),
    ]);
  } catch (err) {
    const status = await checkOfflineAssetsStatus(plan, { caches: storage });
    return { ok: false, reason: isQuotaExceededError(err) ? 'quota' : 'unsupported', status };
  }

  const tasks: Array<{ cache: OfflineCacheLike; url: string }> = [
    ...plan.audioUrls.map((url) => ({ cache: audioCache, url })),
    ...plan.illustrationUrls.map((url) => ({ cache: mediaCache, url })),
  ];

  let quotaError = false;
  let failedCount = 0;

  await runWithConcurrency(tasks, PREWARM_CONCURRENCY, async ({ cache, url }) => {
    if (quotaError) return;
    try {
      const existing = await cache.match(url);
      if (existing) return;
      const res = await fetchFn(url);
      if (!isCacheableResponse(res)) {
        failedCount++;
        return;
      }
      await cache.put(url, typeof res.clone === 'function' ? res.clone() : res);
    } catch (err) {
      if (isQuotaExceededError(err)) {
        quotaError = true;
      } else {
        failedCount++;
      }
    }
  });

  const nextStatus = await checkOfflineAssetsStatus(plan, { caches: storage });
  if (quotaError) {
    return { ok: false, reason: 'quota', status: nextStatus };
  }
  if (failedCount > 0 || !nextStatus.complete) {
    const stillOffline =
      deps.online === false ||
      (deps.online === undefined && typeof navigator !== 'undefined' && navigator.onLine === false);
    return { ok: false, reason: stillOffline ? 'offline' : 'network', status: nextStatus };
  }
  return { ok: true, status: nextStatus };
}
