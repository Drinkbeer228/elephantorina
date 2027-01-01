import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  loadChangelog,
  loadLangManifest,
  loadManifest,
  loadManifestCourses,
  loadShown,
  useAsync,
  type ChangelogEntry,
  type ChangelogType,
} from './data';
import { setLang, useT, type Key, type Lang } from './i18n';
import { locCourseMeta } from './localize';
import { href } from './logic';
import { playUiSound, setSoundEnabled, useSoundEnabled } from './sound';
import { setMotdDisabled, useMotdDisabled } from './motd';
import {
  buildBackupFilename,
  serializeProgressBackup,
  summarizeCourseProgress,
  validateProgressBackup,
  type BackupErrorReason,
} from './progressBackup';
import { updateProgress, useProgress } from './state';
import { clearAllLegacyProgress, createResetProgress } from './store';
import { clearPendingUnlocks } from './nodeUnlock';
import { LangSwitch, Page, Sheet } from './ui';
import { applyAppUpdate, checkForAppUpdate, usePwaStatus } from './pwa';
import {
  buildOfflineAssetsPlan,
  checkOfflineAssetsStatus,
  prewarmOfflineAssets,
  type OfflineAssetsStatus,
  type OfflinePrewarmErrorReason,
} from './offlineResources';

const CHANGELOG_TYPE_KEYS: Record<ChangelogType, 'changelog.type.content' | 'changelog.type.feat' | 'changelog.type.fix' | 'changelog.type.design'> = {
  content: 'changelog.type.content',
  feat: 'changelog.type.feat',
  fix: 'changelog.type.fix',
  design: 'changelog.type.design',
};

const CHANGELOG_TAG_KEYS: Record<ChangelogType, 'changelog.tag.content' | 'changelog.tag.feat' | 'changelog.tag.fix' | 'changelog.tag.design'> = {
  content: 'changelog.tag.content',
  feat: 'changelog.tag.feat',
  fix: 'changelog.tag.fix',
  design: 'changelog.tag.design',
};

const BACKUP_ERROR_KEYS: Record<BackupErrorReason, Key> = {
  invalid_json: 'settings.backupErrJson',
  invalid_format: 'settings.backupErrFormat',
  unsupported_version: 'settings.backupErrVersion',
  invalid_progress: 'settings.backupErrProgress',
};

const PREWARM_ERROR_KEYS: Record<OfflinePrewarmErrorReason, Key> = {
  offline: 'settings.offlineSaveErrOffline',
  unsupported: 'settings.offlineSaveErrUnsupported',
  quota: 'settings.offlineSaveErrQuota',
  network: 'settings.offlineSaveErrNetwork',
};

interface ChangelogDayGroup {
  date: string;
  items: ChangelogEntry[];
}

const sortChangelogItems = (items: ChangelogEntry[]) =>
  [...items].sort((a, b) => b.date.localeCompare(a.date));

function groupChangelogByDate(items: ChangelogEntry[]): ChangelogDayGroup[] {
  const groups: ChangelogDayGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.date === item.date) {
      last.items.push(item);
    } else {
      groups.push({ date: item.date, items: [item] });
    }
  }
  return groups;
}

function formatChangelogDate(isoDate: string, lang: Lang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return isoDate;
  const formatted = new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {
    day: 'numeric',
    month: lang === 'ru' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
  return lang === 'ru' ? formatted.replace(/\s*г\.$/, '') : formatted;
}

const INSTALL_STEPS = {
  android: ['install.android1', 'install.android2', 'install.android3'],
  ios: ['install.ios1', 'install.ios2', 'install.ios3'],
} as const;

/** «Установить на устройство»: кнопка, выбор системы и шаги. */
function InstallHelp() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [os, setOs] = useState<keyof typeof INSTALL_STEPS | null>(null);
  return (
    <div className="install">
      <div className="setrow"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{t('install.button')}</button></div>
      {open && (
        <>
          <div className="setrow"><span>{t('install.pick')}</span>
            <div className="opts-seg" role="group" aria-label={t('install.pick')}>
              <button type="button" className={os === 'android' ? 'on' : ''} aria-pressed={os === 'android'} onClick={() => setOs('android')}>Android</button>
              <button type="button" className={os === 'ios' ? 'on' : ''} aria-pressed={os === 'ios'} onClick={() => setOs('ios')}>iPhone / iPad</button>
            </div>
          </div>
          {os && <ol>{INSTALL_STEPS[os].map((k) => <li key={k}>{t(k)}</li>)}</ol>}
        </>
      )}
    </div>
  );
}

const CHANGELOG_PREVIEW_COUNT = 8;

export function Settings() {
  const { t, lang } = useT();
  const progress = useProgress();
  const soundOn = useSoundEnabled();
  const motdDisabled = useMotdDisabled();
  const motdOn = !motdDisabled;
  const pwa = usePwaStatus();
  const man = useAsync(loadManifest, []);
  const mc = useAsync(loadManifestCourses, []);
  const shown = useAsync(loadShown, []);
  const langMan = useAsync(() => loadLangManifest(lang), [lang]);
  const changelog = useAsync(loadChangelog, []);
  const [showAllChangelog, setShowAllChangelog] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [assetsStatus, setAssetsStatus] = useState<OfflineAssetsStatus | null>(null);
  const [prewarmBusy, setPrewarmBusy] = useState(false);
  const [prewarmNotice, setPrewarmNotice] = useState<{ kind: 'ok' | 'err'; key: Key } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const progressSummary = useMemo(() => {
    const courses = mc.state === 'ready' ? mc.value.courses : [];
    const shownIds = shown.state === 'ready' ? shown.value : undefined;
    return summarizeCourseProgress(courses, progress, shownIds);
  }, [mc, progress, shown]);

  const offlineAssetsPlan = useMemo(
    () => buildOfflineAssetsPlan(mc.state === 'ready' ? mc.value.courses : []),
    [mc],
  );

  useEffect(() => {
    if (mc.state !== 'ready') return;
    let cancelled = false;
    void checkOfflineAssetsStatus(offlineAssetsPlan).then((status) => {
      if (!cancelled) setAssetsStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [mc.state, offlineAssetsPlan]);

  const handlePrewarmOfflineAssets = async () => {
    if (prewarmBusy || mc.state !== 'ready') return;
    setPrewarmBusy(true);
    setPrewarmNotice(null);
    const res = await prewarmOfflineAssets(offlineAssetsPlan, { online: pwa.online });
    setAssetsStatus(res.status);
    setPrewarmBusy(false);
    if (res.ok) {
      setPrewarmNotice({ kind: 'ok', key: 'settings.offlineSavedNote' });
    } else {
      const reason = res.reason ?? 'network';
      setPrewarmNotice({ kind: 'err', key: PREWARM_ERROR_KEYS[reason] });
    }
  };

  const sortedItems = useMemo(
    () => (changelog.state === 'ready' && changelog.value ? sortChangelogItems(changelog.value.items) : []),
    [changelog],
  );
  const visibleItems = useMemo(
    () => (showAllChangelog ? sortedItems : sortedItems.slice(0, CHANGELOG_PREVIEW_COUNT)),
    [showAllChangelog, sortedItems],
  );
  const groupedItems = useMemo(() => groupChangelogByDate(visibleItems), [visibleItems]);

  const handleExportJson = () => {
    const now = new Date();
    const json = serializeProgressBackup(
      progress,
      { lang, soundEnabled: soundOn, motdDisabled },
      now,
    );
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildBackupFilename(now);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupNotice({ kind: 'ok', text: t('settings.backupExported') });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = validateProgressBackup(text);
      if (!result.ok) {
        setBackupNotice({ kind: 'err', text: t(BACKUP_ERROR_KEYS[result.reason]) });
        return;
      }
      updateProgress(() => result.progress);
      if (result.prefs.soundEnabled !== undefined) {
        setSoundEnabled(result.prefs.soundEnabled);
      }
      if (result.prefs.motdDisabled !== undefined) {
        setMotdDisabled(result.prefs.motdDisabled);
      }
      if (result.prefs.lang) {
        setLang(result.prefs.lang);
      }
      setBackupNotice({
        kind: 'ok',
        text: t('settings.backupImported', {
          lessons: result.completedLessons,
          ex: result.trackedExercises,
        }),
      });
    } catch {
      setBackupNotice({ kind: 'err', text: t('settings.backupErrJson') });
    }
  };

  const confirmReset = () => {
    clearAllLegacyProgress();
    clearPendingUnlocks();
    updateProgress(() => createResetProgress());
    setBackupNotice(null);
    setConfirmResetOpen(false);
  };

  const lm = langMan.state === 'ready' ? langMan.value : null;

  return (
    <Page title={t('settings.title')} wide hideTitleOn="all">
      <div className="archive-page">
        <header className="archive-head settings-head" aria-hidden="true">
          <span className="archive-head-title">{t('settings.title')}</span>
        </header>
        <div className="settings-grid">
        <div className="settings-main">
          <section className="settings-card" aria-labelledby="settings-prefs-h">
            <h2 id="settings-prefs-h">{t('settings.prefs')}</h2>
            <div className="setrow">
              <span>{t('settings.lang')}</span>
              <LangSwitch />
            </div>
            <div className="setrow">
              <span>{t('settings.sound')}</span>
              <div className="opts-seg" role="group" aria-label={t('settings.sound')}>
                <button
                  type="button"
                  className={soundOn ? 'on' : ''}
                  aria-pressed={soundOn}
                  data-sound-toggle="on"
                  data-no-ui-sound="1"
                  onClick={(e) => {
                    setSoundEnabled(true);
                    if (e.nativeEvent.isTrusted) playUiSound('button', e.currentTarget);
                  }}
                >
                  {t('settings.soundOn')}
                </button>
                <button
                  type="button"
                  className={!soundOn ? 'on' : ''}
                  aria-pressed={!soundOn}
                  data-sound-toggle="off"
                  onClick={() => setSoundEnabled(false)}
                >
                  {t('settings.soundOff')}
                </button>
              </div>
            </div>
            <div className="setrow">
              <span>{t('settings.motd')}</span>
              <div className="opts-seg" role="group" aria-label={t('settings.motd')}>
                <button
                  type="button"
                  className={motdOn ? 'on' : ''}
                  aria-pressed={motdOn}
                  data-testid="settings-motd-on"
                  onClick={() => setMotdDisabled(false)}
                >
                  {t('settings.soundOn')}
                </button>
                <button
                  type="button"
                  className={!motdOn ? 'on' : ''}
                  aria-pressed={!motdOn}
                  data-testid="settings-motd-off"
                  onClick={() => setMotdDisabled(true)}
                >
                  {t('settings.soundOff')}
                </button>
              </div>
            </div>
            <InstallHelp />
          </section>

          <section className="settings-card settings-progress-card" aria-labelledby="settings-progress-h" data-testid="settings-progress">
            <h2 id="settings-progress-h">{t('settings.progress')}</h2>
            {mc.state === 'ready' && progressSummary.courses.map((row) => {
              const course = mc.value.courses.find((c) => c.slug === row.slug);
              const meta = course ? locCourseMeta(course, lm) : { text: { title: row.slug }, translated: false };
              return (
                <div key={row.slug} className="settings-metarow" data-testid={`settings-course-prog-${row.slug}`}>
                  <span {...(lang !== 'ru' && !meta.translated ? { lang: 'ru' } : {})}>{meta.text.title}</span>
                  <span className="settings-prog-val tabnum">{row.done} / {row.total}</span>
                </div>
              );
            })}
            <a className="settings-linkrow" href={href.review} data-testid="settings-review-link">
              <span>{t('settings.progressDue')}</span>
              <span className="settings-due-right">
                <span className={`settings-due-count tabnum${progressSummary.dueCount > 0 ? ' has-due' : ''}`}>
                  {progressSummary.dueCount}
                </span>
                <span aria-hidden="true">›</span>
              </span>
            </a>
            <div className="settings-backup-actions">
              <button
                type="button"
                className="settings-backup-btn"
                data-testid="settings-export-json"
                onClick={handleExportJson}
              >
                {t('settings.progressExport')}
              </button>
              <button
                type="button"
                className="settings-backup-btn"
                data-testid="settings-import-json"
                onClick={() => fileInputRef.current?.click()}
              >
                {t('settings.progressImport')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                aria-label={t('settings.progressImport')}
                data-testid="settings-import-file"
                onChange={handleImportFile}
              />
            </div>
            {backupNotice && (
              <p
                className={`settings-backup-status is-${backupNotice.kind}`}
                role={backupNotice.kind === 'err' ? 'alert' : 'status'}
                data-testid="settings-backup-status"
              >
                {backupNotice.text}
              </p>
            )}
          </section>

          <section className="settings-card" aria-labelledby="settings-app-h">
            <h2 id="settings-app-h">{t('settings.app')}</h2>
            <a className="settings-linkrow" href={href.about}>
              <span>{t('settings.about')}</span>
              <span aria-hidden="true">›</span>
            </a>
            {man.state === 'ready' && (
              <div className="settings-metarow">
                <span>{t('settings.versionLabel')}</span>
                <span className="mut tabnum">{man.value.version}</span>
              </div>
            )}
            {changelog.state === 'ready' && changelog.value?.version?.date && changelog.value?.version?.hash && (
              <div className="settings-metarow">
                <span>{t('settings.buildLabel')}</span>
                <span className="mut tabnum">{changelog.value.version.date} · {changelog.value.version.hash}</span>
              </div>
            )}
            <div className="settings-metarow settings-offline-row" data-testid="settings-offline-row">
              <span>{t('settings.offlineLabel')}</span>
              <span className="settings-offline-val">
                <span
                  className={`settings-offline-dot${!pwa.online ? ' is-offline' : pwa.cacheState === 'ready' ? ' is-ready' : pwa.cacheState === 'update-ready' ? ' is-update' : pwa.cacheState === 'quota-error' ? ' is-warn' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {!pwa.online
                    ? t('settings.offlineActive')
                    : pwa.cacheState === 'update-ready'
                      ? t('settings.offlineUpdate')
                      : pwa.cacheState === 'ready'
                        ? t('settings.offlineReady')
                        : pwa.cacheState === 'caching'
                          ? t('settings.offlineCaching')
                          : pwa.cacheState === 'quota-error'
                            ? t('settings.offlineQuota')
                            : pwa.cacheState === 'unsupported'
                              ? t('settings.offlineUnsupported')
                              : t('settings.offlineIdle')}
                </span>
              </span>
            </div>
            {assetsStatus && (
              <div className="settings-metarow settings-offline-assets-row" data-testid="settings-offline-assets-row">
                <span>{t('settings.offlineAssetsLabel')}</span>
                <span className="settings-offline-val tabnum">
                  <span
                    className={`settings-offline-dot${assetsStatus.complete ? ' is-ready' : !assetsStatus.supported ? ' is-warn' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {!assetsStatus.supported
                      ? t('settings.offlineUnsupported')
                      : assetsStatus.complete
                        ? t('settings.offlineAssetsReady')
                        : t('settings.offlineAssetsPartial', {
                            audio: assetsStatus.audio.cached,
                            audioTotal: assetsStatus.audio.total,
                            img: assetsStatus.illustrations.cached,
                            imgTotal: assetsStatus.illustrations.total,
                          })}
                  </span>
                </span>
              </div>
            )}
            {((pwa.online && (pwa.cacheState === 'update-ready' || pwa.cacheState === 'ready')) ||
              (assetsStatus && !assetsStatus.complete)) && (
              <div className="settings-offline-actions">
                {pwa.online && pwa.cacheState === 'update-ready' && (
                  <button
                    type="button"
                    className="settings-backup-btn"
                    onClick={() => void applyAppUpdate()}
                    data-testid="settings-pwa-update-btn"
                  >
                    {t('pwa.updateBtn')}
                  </button>
                )}
                {pwa.online && pwa.cacheState === 'ready' && (
                  <button
                    type="button"
                    className="settings-backup-btn"
                    disabled={pwa.updateChecking}
                    onClick={() => void checkForAppUpdate(true)}
                    data-testid="settings-pwa-check-btn"
                  >
                    {pwa.updateChecking ? t('settings.offlineChecking') : t('settings.offlineCheckBtn')}
                  </button>
                )}
                {assetsStatus && !assetsStatus.complete && (
                  <button
                    type="button"
                    className="settings-backup-btn"
                    disabled={prewarmBusy}
                    onClick={() => void handlePrewarmOfflineAssets()}
                    data-testid="settings-offline-save-btn"
                  >
                    {prewarmBusy ? t('settings.offlineSaving') : t('settings.offlineSaveBtn')}
                  </button>
                )}
              </div>
            )}
            {prewarmNotice && (
              <p
                className={`settings-backup-status is-${prewarmNotice.kind}`}
                role={prewarmNotice.kind === 'err' ? 'alert' : 'status'}
                data-testid="settings-offline-save-status"
              >
                {t(prewarmNotice.key)}
              </p>
            )}
            <div className="settings-danger-row">
              <button type="button" className="danger" onClick={() => setConfirmResetOpen(true)}>{t('settings.reset')}</button>
            </div>
          </section>
        </div>

        <section className="settings-card settings-changelog" aria-labelledby="settings-changelog-h" data-testid="settings-changelog">
          <div className="settings-card-head">
            <h2 id="settings-changelog-h">{t('changelog.title')}</h2>
            {sortedItems.length > 0 && <span className="small mut tabnum">{sortedItems.length}</span>}
          </div>
          {changelog.state === 'loading' ? (
            <p className="mut small">{t('state.loading')}</p>
          ) : sortedItems.length > 0 ? (
            <>
              <div className="changelog-groups">
                {groupedItems.map((group) => (
                  <section key={group.date} className="changelog-day" data-changelog-date={group.date}>
                    <h3 className="changelog-day-head">
                      <time dateTime={group.date}>{formatChangelogDate(group.date, lang)}</time>
                    </h3>
                    <ul className="changelog-day-list">
                      {group.items.map((item, i) => (
                        <li key={`${item.hash}-${i}`} className="changelog-entry">
                          <span
                            className={`changelog-tag kind-${item.type}`}
                            title={CHANGELOG_TYPE_KEYS[item.type] ? t(CHANGELOG_TYPE_KEYS[item.type]) : item.type}
                          >
                            <span className="changelog-dot" aria-hidden="true" />
                            <span>{CHANGELOG_TAG_KEYS[item.type] ? t(CHANGELOG_TAG_KEYS[item.type]) : item.type}</span>
                          </span>
                          <span className="changelog-text">
                            {lang === 'en' && item.text_en ? item.text_en : item.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              {sortedItems.length > CHANGELOG_PREVIEW_COUNT && (
                <button
                  type="button"
                  className="settings-changelog-more"
                  onClick={() => setShowAllChangelog((v) => !v)}
                  aria-expanded={showAllChangelog}
                >
                  {showAllChangelog ? t('changelog.showLess') : t('changelog.showAll', { n: sortedItems.length })}
                </button>
              )}
            </>
          ) : (
            <p className="mut small">{t('changelog.empty')}</p>
          )}
        </section>
      </div>
      </div>
      {confirmResetOpen && (
        <Sheet title={t('settings.reset')} onClose={() => setConfirmResetOpen(false)}>
          <p className="sheet-confirm-text">{t('settings.resetConfirm')}</p>
          <div className="sheet-confirm-actions">
            <button type="button" className="btn alt" onClick={() => setConfirmResetOpen(false)}>
              {t('settings.resetCancel')}
            </button>
            <button type="button" className="danger" onClick={confirmReset}>
              {t('settings.resetConfirmBtn')}
            </button>
          </div>
        </Sheet>
      )}
    </Page>
  );
}
