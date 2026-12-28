import { useT } from './i18n';
import { IconMoon, IconSettings, IconSoundOff, IconSoundOn, IconSun } from './icons';
import { href, type Route } from './logic';
import { playUiSound, setSoundEnabled, useSoundEnabled } from './sound';
import { setTheme, useTheme } from './theme';

export function SoundButton() {
  const { t } = useT();
  const soundOn = useSoundEnabled();
  return (
    <button
      type="button"
      className={`chip soundbtn${soundOn ? ' on' : ''}`}
      data-no-ui-sound="1"
      onClick={(e) => {
        const next = !soundOn;
        setSoundEnabled(next);
        if (next && e.nativeEvent.isTrusted) playUiSound('button', e.currentTarget);
      }}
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

export function StatsBar({ wide, activePage }: { wide: boolean; activePage?: Route['page'] }) {
  const { t } = useT();
  const settingsActive = activePage === 'settings';

  return (
    <header className="statsbar">
      <div className={`statsbar-in topbar-min${wide ? ' wide' : ''}`}>
        <a
          className={`chip topbar-settings${settingsActive ? ' on' : ''}`}
          href={href.settings}
          aria-label={t('tab.settings')}
          aria-current={settingsActive ? 'page' : undefined}
          title={t('tab.settings')}
          data-testid="topbar-settings"
        >
          <IconSettings size={18} />
          <span>{t('tab.settings')}</span>
        </a>
        <SoundButton />
      </div>
    </header>
  );
}
