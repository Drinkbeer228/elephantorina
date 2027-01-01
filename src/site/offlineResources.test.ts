import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCourse } from '../content-model/siteData';
import { SAVANNA_AMBIENT_AUDIO_PATH } from './biomeBlock';
import {
  buildOfflineAssetsPlan,
  checkOfflineAssetsStatus,
  collectOfflineAudioUrls,
  collectOfflineIllustrationUrls,
  OFFLINE_AUDIO_CACHE_NAME,
  OFFLINE_MEDIA_CACHE_NAME,
  prewarmOfflineAssets,
  type OfflineCacheLike,
  type OfflineCacheStorageLike,
} from './offlineResources';

function createMemoryCaches(
  initial: Record<string, Record<string, Response>> = {},
  opts: { putError?: (cacheName: string, url: string) => unknown } = {},
): { storage: OfflineCacheStorageLike; stores: Map<string, Map<string, Response>> } {
  const stores = new Map<string, Map<string, Response>>();
  for (const [name, entries] of Object.entries(initial)) {
    stores.set(name, new Map(Object.entries(entries)));
  }
  const storage: OfflineCacheStorageLike = {
    async keys() {
      return [...stores.keys()];
    },
    async open(cacheName: string): Promise<OfflineCacheLike> {
      let store = stores.get(cacheName);
      if (!store) {
        store = new Map<string, Response>();
        stores.set(cacheName, store);
      }
      const target = store;
      return {
        async match(url: string) {
          return target.get(url);
        },
        async put(url: string, response: Response) {
          const err = opts.putError?.(cacheName, url);
          if (err) throw err;
          target.set(url, response);
        },
      };
    },
  };
  return { storage, stores };
}

function makeCourseFixture(): SiteCourse {
  return {
    id: 'crs:slonovedenie',
    slug: 'slonovedenie',
    title: 'Слоноведение',
    level: 'beginner',
    status: 'editorial',
    review: { status: 'verified', level: 'editorial' },
    sources: [],
    units: [
      {
        id: 'unit:slon-1',
        title: 'Раздел 1',
        source_ids: [],
        lessons: [
          {
            id: 'lsn:1',
            title: 'Урок 1',
            status: 'editorial',
            review: { status: 'verified', level: 'editorial' },
            cards: [
              {
                heading: 'Карточка',
                body: 'Текст',
                images: [
                  { file: 'img/atlas/savanna.webp', caption: 'Саванна' },
                  { file: 'img/keepers/standing-rest.webp', caption: 'Отдых' },
                  { file: 'img/slonovedenie/savanna-wc.jpg', caption: 'Фото' },
                ],
              },
            ],
            source_ids: [],
            legacy_lesson_ids: [],
            exercises: [
              {
                id: 'ex:sort-1',
                type: 'sort',
                legacy_ids: [],
                source_refs: [],
                review: { status: 'verified', level: 'editorial' },
                origin: { kind: 'topic-file', ref: 'test' },
                prompt: 'Разложи карточки',
                categories: [{ id: 'a', label: 'A' }],
                cards: [
                  {
                    id: 'c1',
                    text: 'Без бивней',
                    category_id: 'a',
                    feedback: 'Ок',
                    image: { file: 'img/practice/savanna-no-tusks.jpg', alt: 'Без бивней' },
                  },
                  {
                    id: 'c2',
                    text: 'Повтор',
                    category_id: 'a',
                    feedback: 'Ок',
                    image: { file: 'img/atlas/savanna.webp', alt: 'Саванна' },
                  },
                ],
              },
            ],
            terms: [],
          },
        ],
      },
    ],
  };
}

test('collectOfflineAudioUrls и collectOfflineIllustrationUrls извлекают нужные URL без дублей и с учётом baseUrl', () => {
  assert.deepEqual(collectOfflineAudioUrls('/elephantorina/'), [
    `/elephantorina/${SAVANNA_AMBIENT_AUDIO_PATH}`,
  ]);

  const illustrations = collectOfflineIllustrationUrls([makeCourseFixture()], '/elephantorina/');
  assert.deepEqual(illustrations, [
    '/elephantorina/img/atlas/savanna.webp',
    '/elephantorina/img/keepers/standing-rest.webp',
    '/elephantorina/img/practice/savanna-no-tusks.jpg',
  ]);
});

test('checkOfflineAssetsStatus корректно различает unsupported, пустой, частичный и полный кеш', async () => {
  const plan = buildOfflineAssetsPlan([makeCourseFixture()], '/');

  const unsupported = await checkOfflineAssetsStatus(plan, { caches: null });
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.complete, false);
  assert.equal(unsupported.audio.total, 1);
  assert.equal(unsupported.illustrations.total, 3);

  const emptyMem = createMemoryCaches();
  const empty = await checkOfflineAssetsStatus(plan, { caches: emptyMem.storage });
  assert.equal(empty.supported, true);
  assert.equal(empty.complete, false);
  assert.deepEqual(empty.audio, { cached: 0, total: 1 });
  assert.deepEqual(empty.illustrations, { cached: 0, total: 3 });
  assert.equal(emptyMem.stores.size, 0, 'пассивная проверка не должна создавать пустые кеши');

  const partialMem = createMemoryCaches({
    [OFFLINE_AUDIO_CACHE_NAME]: {
      [`/${SAVANNA_AMBIENT_AUDIO_PATH}`]: new Response('audio'),
    },
    [OFFLINE_MEDIA_CACHE_NAME]: {
      '/img/atlas/savanna.webp': new Response('img1'),
    },
  });
  const partial = await checkOfflineAssetsStatus(plan, { caches: partialMem.storage });
  assert.equal(partial.complete, false);
  assert.deepEqual(partial.audio, { cached: 1, total: 1 });
  assert.deepEqual(partial.illustrations, { cached: 1, total: 3 });
});

test('prewarmOfflineAssets сохраняет только недостающие файлы в правильные runtime-кеши', async () => {
  const plan = buildOfflineAssetsPlan([makeCourseFixture()], '/');
  const mem = createMemoryCaches({
    [OFFLINE_MEDIA_CACHE_NAME]: {
      '/img/atlas/savanna.webp': new Response('cached-already'),
    },
  });
  const fetched: string[] = [];
  const fetchMock = (async (input: RequestInfo | URL) => {
    const url = String(input);
    fetched.push(url);
    return new Response(`body:${url}`, { status: 200 });
  }) as typeof fetch;

  const result = await prewarmOfflineAssets(plan, {
    caches: mem.storage,
    fetchImpl: fetchMock,
    online: true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.status.complete, true);
  assert.deepEqual(result.status.audio, { cached: 1, total: 1 });
  assert.deepEqual(result.status.illustrations, { cached: 3, total: 3 });
  assert.deepEqual(fetched.sort(), [
    `/${SAVANNA_AMBIENT_AUDIO_PATH}`,
    '/img/keepers/standing-rest.webp',
    '/img/practice/savanna-no-tusks.jpg',
  ]);
  assert.equal(mem.stores.get(OFFLINE_AUDIO_CACHE_NAME)?.has(`/${SAVANNA_AMBIENT_AUDIO_PATH}`), true);
  assert.equal(mem.stores.get(OFFLINE_MEDIA_CACHE_NAME)?.size, 3);
});

test('prewarmOfflineAssets возвращает понятные причины ошибок при офлайне, отсутствии Cache API, сбое сети и квоте', async () => {
  const plan = buildOfflineAssetsPlan([makeCourseFixture()], '/');

  const noCache = await prewarmOfflineAssets(plan, { caches: null, online: true });
  assert.equal(noCache.ok, false);
  assert.equal(noCache.reason, 'unsupported');

  const memOffline = createMemoryCaches();
  const offlineRes = await prewarmOfflineAssets(plan, {
    caches: memOffline.storage,
    fetchImpl: (async () => {
      throw new Error('fetch should not be called offline');
    }) as typeof fetch,
    online: false,
  });
  assert.equal(offlineRes.ok, false);
  assert.equal(offlineRes.reason, 'offline');

  const memNet = createMemoryCaches();
  const netRes = await prewarmOfflineAssets(plan, {
    caches: memNet.storage,
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('savanna-no-tusks')) return new Response('missing', { status: 500 });
      return new Response('ok', { status: 200 });
    }) as typeof fetch,
    online: true,
  });
  assert.equal(netRes.ok, false);
  assert.equal(netRes.reason, 'network');
  assert.equal(netRes.status.complete, false);
  assert.equal(netRes.status.illustrations.cached, 2);

  const memQuota = createMemoryCaches({}, {
    putError: () => ({ name: 'QuotaExceededError', message: 'Quota exceeded' }),
  });
  const quotaRes = await prewarmOfflineAssets(plan, {
    caches: memQuota.storage,
    fetchImpl: (async () => new Response('ok', { status: 200 })) as typeof fetch,
    online: true,
  });
  assert.equal(quotaRes.ok, false);
  assert.equal(quotaRes.reason, 'quota');
});
