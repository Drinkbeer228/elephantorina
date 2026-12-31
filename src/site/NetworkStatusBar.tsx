/** Ненавязчивый индикатор состояния сети, первичного кеширования и обновлений PWA. */
import { useT } from './i18n';
import { applyAppUpdate, dismissPwaNotice, usePwaStatus } from './pwa';
import { deriveStatusBannerKind } from './pwaModel';

export function NetworkStatusBar({ inLesson = false }: { inLesson?: boolean }) {
  const { t } = useT();
  const pwa = usePwaStatus();
  const kind = deriveStatusBannerKind(pwa);

  if (!kind) return null;

  const isOffline = kind === 'offline';
  const isUpdate = kind === 'update-ready';
  const isCaching = kind === 'caching';
  const isReady = kind === 'ready-toast';
  const isQuota = kind === 'quota-error';

  return (
    <div
      className={`net-status-wrap${inLesson ? ' is-lesson' : ''}`}
      data-testid="network-status-wrap"
      data-status-kind={kind}
    >
      <div
        className={`net-status-pill is-${kind}`}
        role="status"
        aria-live="polite"
        aria-label={isOffline ? t('pwa.offlineAria') : undefined}
        data-testid="network-status-pill"
      >
        <span className="net-status-dot" aria-hidden="true" />
        <span className="net-status-text">
          {isOffline && t('pwa.offline')}
          {isCaching && t('pwa.caching')}
          {isReady && t('pwa.ready')}
          {isUpdate && t('pwa.updateReady')}
          {isQuota && t('pwa.quotaError')}
        </span>
        {isUpdate && (
          <button
            type="button"
            className="net-status-action"
            onClick={() => void applyAppUpdate()}
            data-testid="pwa-update-btn"
          >
            {t('pwa.updateBtn')}
          </button>
        )}
        {(isUpdate || isQuota) && (
          <button
            type="button"
            className="net-status-close"
            onClick={dismissPwaNotice}
            aria-label={t('pwa.dismiss')}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
