import { useT } from './i18n';
import { IconGear, IconMoon, IconSoundOff, IconSoundOn, IconSun } from './icons';
import { href, type Route } from './logic';
import { setSoundEnabled, useSoundEnabled } from './sound';
import { setTheme, useTheme } from './theme';
import { setUnlockAll, useUnlockAll } from './unlockAll';

export function SoundButton() {
  const { t } = useT();
  const soundOn = useSoundEnabled();
  return (
    <button
      type="button"
      className={`chip soundbtn${soundOn ? ' on' : ''}`}
      onClick={() => setSoundEnabled(!soundOn)}
      aria-label={soundOn ? t('sound.on') : t('sound.off')}
      aria-pressed={soundOn}
      title={soundOn ? t('sound.on') : t('sound.off')}
      data-testid="topbar-sound"
    >
      {soundOn ? <IconSoundOn size={18} /> : <IconSoundOff size={18} />}
    </button>
  );
}

export function ThemeButton() {
  const { t } = useT();
  const theme = useTheme();
  const sysDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'auto' && sysDark);
  return (
    <button
      type="button"
      className="chip soundbtn"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? t('theme.toLight') : t('theme.toDark')}
      title={isDark ? t('theme.toLight') : t('theme.toDark')}
    >
      {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
    </button>
  );
}

export function UnlockAllButton() {
  const { t } = useT();
  const unlockAll = useUnlockAll();
  return (
    <div className="opts-seg" role="group" aria-label={t('settings.unlockAll')} data-testid="unlock-all">
      <button type="button" className={unlockAll ? 'on' : ''} aria-pressed={unlockAll} onClick={() => setUnlockAll(true)}>{t('profile.soundOn')}</button>
      <button type="button" className={!unlockAll ? 'on' : ''} aria-pressed={!unlockAll} onClick={() => setUnlockAll(false)}>{t('profile.soundOff')}</button>
    </div>
  );
}

export function StatsBar({ wide, activePage }: { wide: boolean; activePage?: Route['page'] }) {
  const { t } = useT();
  const settingsActive = activePage === 'settings';

  return (
    <header className="statsbar">
      <div className={`statsbar-in topbar-min${wide ? ' wide' : ''}`}>
        <a
          className={`chip topbar-profile${settingsActive ? ' on' : ''}`}
          href={href.settings}
          aria-label={t('settings.title')}
          aria-current={settingsActive ? 'page' : undefined}
          title={t('settings.title')}
          data-testid="topbar-settings"
        >
          <IconGear size={18} />
          <span>{t('settings.title')}</span>
        </a>
        <SoundButton />
      </div>
    </header>
  );
}
