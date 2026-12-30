import { useMemo, useState } from 'react';
import { loadChangelog, loadManifest, useAsync, type ChangelogEntry, type ChangelogType } from './data';
import { useT, type Lang } from './i18n';
import { href } from './logic';
import { playUiSound, setSoundEnabled, useSoundEnabled } from './sound';
import { setMotdDisabled, useMotdDisabled } from './motd';
import { updateProgress } from './state';
import { clearLegacyTrainerProgress } from './store';
import { LangSwitch, Page } from './ui';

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
  const soundOn = useSoundEnabled();
  const motdDisabled = useMotdDisabled();
  const motdOn = !motdDisabled;
  const man = useAsync(loadManifest, []);
  const changelog = useAsync(loadChangelog, []);
  const [showAllChangelog, setShowAllChangelog] = useState(false);

  const sortedItems = useMemo(
    () => (changelog.state === 'ready' && changelog.value ? sortChangelogItems(changelog.value.items) : []),
    [changelog],
  );
  const visibleItems = useMemo(
    () => (showAllChangelog ? sortedItems : sortedItems.slice(0, CHANGELOG_PREVIEW_COUNT)),
    [showAllChangelog, sortedItems],
  );
  const groupedItems = useMemo(() => groupChangelogByDate(visibleItems), [visibleItems]);

  const reset = () => {
    if (window.confirm(t('settings.resetConfirm'))) {
      clearLegacyTrainerProgress();
      updateProgress(() => ({ v: 1, lessons: {}, ex: {}, migrated: true, trainersMigrated: true }));
    }
  };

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
            <div className="settings-danger-row">
              <button type="button" className="danger" onClick={reset}>{t('settings.reset')}</button>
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
                          <span className="changelog-text">{item.text}</span>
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
    </Page>
  );
}
