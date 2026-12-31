import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialPwaState,
  deriveStatusBannerKind,
  isChunkLoadError,
  isLikelyOfflineError,
  isQuotaExceededError,
  resolveOfflineReadyState,
  shouldCheckForUpdate,
  stripContentVersionParam,
  UPDATE_CHECK_MIN_INTERVAL_MS,
} from './pwaModel';
import { OfflineResourceError } from './data';

test('isQuotaExceededError recognizes DOMException quota shapes across Safari, Chromium, and Firefox', () => {
  assert.equal(isQuotaExceededError({ name: 'QuotaExceededError', message: 'Quota exceeded.' }), true);
  assert.equal(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }), true);
  assert.equal(isQuotaExceededError({ code: 22 }), true);
  assert.equal(isQuotaExceededError({ code: 1014 }), true);
  assert.equal(isQuotaExceededError(new Error('Storage quota full')), true);
  assert.equal(isQuotaExceededError(new Error('404 Not Found')), false);
  assert.equal(isQuotaExceededError(null), false);
});

test('isLikelyOfflineError distinguishes offline network failures from HTTP 404 errors', () => {
  assert.equal(isLikelyOfflineError(new OfflineResourceError('content/manifest.json'), true), true);
  assert.equal(isLikelyOfflineError(new TypeError('Failed to fetch'), false), true);
  assert.equal(isLikelyOfflineError(new Error('Load failed'), false), true);
  assert.equal(isLikelyOfflineError(new Error('missing-article: 404'), false), false);
  assert.equal(isLikelyOfflineError(new Error('content/courses/a.json: 500'), true), false);
});

test('shouldCheckForUpdate throttles online checks and skips when offline', () => {
  assert.equal(shouldCheckForUpdate(null, 1000, false), false);
  assert.equal(shouldCheckForUpdate(null, 1000, true), true);
  assert.equal(shouldCheckForUpdate(1000, 1000 + UPDATE_CHECK_MIN_INTERVAL_MS - 1, true), false);
  assert.equal(shouldCheckForUpdate(1000, 1000 + UPDATE_CHECK_MIN_INTERVAL_MS, true), true);
});

test('deriveStatusBannerKind prioritizes update > offline > quota > caching > ready-toast > null', () => {
  const base = createInitialPwaState(true, true);
  assert.equal(deriveStatusBannerKind(base), null);

  assert.equal(deriveStatusBannerKind({ ...base, cacheState: 'caching' }), 'caching');
  assert.equal(deriveStatusBannerKind({ ...base, cacheState: 'ready', showReadyToast: true }), 'ready-toast');
  assert.equal(deriveStatusBannerKind({ ...base, cacheState: 'ready', showReadyToast: false }), null);
  assert.equal(deriveStatusBannerKind({ ...base, cacheState: 'quota-error' }), 'quota-error');
  assert.equal(deriveStatusBannerKind({ ...base, cacheState: 'quota-error', dismissedNotice: true }), null);

  assert.equal(deriveStatusBannerKind({ ...base, online: false, cacheState: 'ready' }), 'offline');
  assert.equal(deriveStatusBannerKind({ ...base, online: false, cacheState: 'update-ready' }), 'offline');
  assert.equal(deriveStatusBannerKind({ ...base, online: true, cacheState: 'update-ready' }), 'update-ready');
  assert.equal(
    deriveStatusBannerKind({ ...base, online: true, cacheState: 'update-ready', dismissedNotice: true }),
    null,
  );
});

test('isChunkLoadError recognizes Chromium, Safari, Firefox, and Vite CSS preload failures', () => {
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/SettingsPage.js')), true);
  assert.equal(isChunkLoadError(new TypeError('Importing a module script failed.')), true);
  assert.equal(isChunkLoadError(new TypeError('error loading dynamically imported module: https://x/assets/a.js')), true);
  assert.equal(isChunkLoadError(new Error('Unable to preload CSS for /assets/GuidebookPage.css')), true);
  assert.equal(isChunkLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed' }), true);
  assert.equal(isChunkLoadError(new Error('Cannot read properties of undefined')), false);
  assert.equal(isChunkLoadError(null), false);
});

test('resolveOfflineReadyState requires BOTH active controller and populated precache', () => {
  assert.equal(resolveOfflineReadyState(true, true, false), 'ready');
  assert.equal(resolveOfflineReadyState(true, true, true), 'ready');
  assert.equal(resolveOfflineReadyState(false, true, false), 'idle');
  assert.equal(resolveOfflineReadyState(false, true, true), 'caching');
  assert.equal(resolveOfflineReadyState(true, false, false), 'idle');
  assert.equal(resolveOfflineReadyState(true, false, true), 'caching');
  assert.equal(resolveOfflineReadyState(false, false, false), 'idle');
});

test('stripContentVersionParam removes ?v= query param used by content fetches', () => {
  assert.equal(
    stripContentVersionParam('/elephantorina/content/courses/slonovedenie.json?v=0af5ed4e2a'),
    '/elephantorina/content/courses/slonovedenie.json',
  );
  assert.equal(
    stripContentVersionParam('/content/articles/slonovedenie/01.md?v=abc123&lang=en'),
    '/content/articles/slonovedenie/01.md?lang=en',
  );
  assert.equal(stripContentVersionParam('/content/manifest.json'), '/content/manifest.json');
});
