import { useState } from 'react';
import { loadChangelog, loadManifest, loadShown, useAsync, type ChangelogEntry, type ChangelogType } from './data';
import { useT } from './i18n';
import { href } from './logic';
import { PlayerCard } from './Player';
import { ReviewBlock } from './ReviewBlock';
import { setSoundEnabled, useSoundEnabled } from './sound';
import { updateProgress, useProgress } from './state';
import { clearLegacyTrainerProgress, mistakeCount } from './store';
import { THEMES, setTheme, useTheme, type Theme } from './theme';
import { UnlockAllButton } from './TopBar';
import { LangSwitch, Page, Sheet } from './ui';

const CHANGELOG_TYPE_KEYS: Record<ChangelogType, 'changelog.type.content' | 'changelog.type.feat' | 'changelog.type.fix' | 'changelog.type.design'> = {
  content: 'changelog.type.content',
  feat: 'changelog.type.feat',
  fix: 'changelog.type.fix',
  design: 'changelog.type.design',
};

const sortChangelogItems = (items: ChangelogEntry[]) =>
  [...items].sort((a, b) => b.date.localeCompare(a.date));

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

function ChangelogSheet({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const changelog = useAsync(loadChangelog, []);
  return (
    <Sheet title={t('changelog.title')} onClose={onClose}>
      {changelog.state === 'loading' ? (
        <p className="mut small">{t('state.loading')}</p>
      ) : changelog.state === 'ready' && changelog.value && changelog.value.items.length > 0 ? (
        <ul className="changelog-list">
          {sortChangelogItems(changelog.value.items).map((item, i) => (
            <li key={`${item.hash}-${i}`} className="changelog-item">
              <div className="changelog-meta">
                <time dateTime={item.date}>{item.date}</time>
                <span aria-hidden="true">·</span>
                <span className={`changelog-kind kind-${item.type}`}>
                  {CHANGELOG_TYPE_KEYS[item.type] ? t(CHANGELOG_TYPE_KEYS[item.type]) : item.type}
                </span>
              </div>
              <p className="changelog-text">{item.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mut small">{t('changelog.empty')}</p>
      )}
    </Sheet>
  );
}

const THEME_KEYS = { auto: 'theme.auto', dark: 'theme.dark', light: 'theme.light' } as const;

export function Settings() {
  const { t } = useT();
  const p = useProgress();
  const theme = useTheme();
  const soundOn = useSoundEnabled();
  const man = useAsync(loadManifest, []);
  const shown = useAsync(loadShown, []);
  const changelog = useAsync(loadChangelog, []);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const done = Object.values(p.lessons).filter((l) => l.done).length;
  const reset = () => {
    if (window.confirm(t('profile.resetConfirm'))) {
      clearLegacyTrainerProgress();
      updateProgress((x) => ({ v: 1, lessons: {}, ex: {}, migrated: true, trainersMigrated: true, player: x.player }));
    }
  };
  return (
    <Page title={t('settings.title')} wide>
      <PlayerCard />
      <div className="stat-grid two">
        <div className="stat"><b>{done}</b><span className="small mut">{t('profile.lessons')}</span></div>
        <div className="stat"><b>{shown.state === 'ready' ? mistakeCount(p, shown.value) : 0}</b><span className="small mut">{t('profile.mistakes')}</span></div>
      </div>
      <div className="profile-grid">
        <div className="profile-overview">
          <ReviewBlock />
        </div>
        <div className="profile-settings">
          <h2>{t('profile.settings')}</h2>
          <div className="setrow"><span>{t('profile.lang')}</span><LangSwitch /></div>
          <div className="setrow"><span>{t('profile.sound')}</span>
            <div className="opts-seg" role="group" aria-label={t('profile.sound')}>
              <button type="button" className={soundOn ? 'on' : ''} aria-pressed={soundOn} onClick={() => setSoundEnabled(true)}>{t('profile.soundOn')}</button>
              <button type="button" className={!soundOn ? 'on' : ''} aria-pressed={!soundOn} onClick={() => setSoundEnabled(false)}>{t('profile.soundOff')}</button>
            </div>
          </div>
          <div className="setrow"><span>{t('profile.theme')}</span>
            <div className="opts-seg" role="group" aria-label={t('profile.theme')}>{THEMES.map((x: Theme) => <button key={x} className={x === theme ? 'on' : ''} aria-pressed={x === theme} onClick={() => setTheme(x)}>{t(THEME_KEYS[x])}</button>)}</div></div>
          <div className="setrow"><span>{t('settings.unlockAll')}</span><UnlockAllButton /></div>
          <div className="setrow"><button type="button" onClick={() => setWhatsNewOpen(true)}>{t('changelog.open')}</button></div>
          <InstallHelp />
          <div className="setrow"><a href={href.about}>{t('settings.about')}</a></div>
          {man.state === 'ready' && <p className="small mut">{t('profile.version', { v: man.value.version })}</p>}
          {changelog.state === 'ready' && changelog.value?.version?.date && changelog.value?.version?.hash && (
            <p className="small mut tabnum">{t('profile.build', { date: changelog.value.version.date, hash: changelog.value.version.hash })}</p>
          )}
          <div className="row"><button className="danger" onClick={reset}>{t('profile.reset')}</button></div>
        </div>
      </div>
      {whatsNewOpen && <ChangelogSheet onClose={() => setWhatsNewOpen(false)} />}
    </Page>
  );
}
