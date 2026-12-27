import { useLayoutEffect } from 'react';
import { useT } from './i18n';
import { IconChevronDown, IconGuidebook } from './icons';
import { stripStagePrefix } from './localize';
import { href } from './logic';
import type { PathMode } from './pathMode';
import { PathModeToggle } from './WorldMap';

export interface SectionAccentTarget {
  style: {
    setProperty: (name: string, value: string) => void;
    removeProperty: (name: string) => void;
  };
  dataset: Record<string, string | undefined>;
}

/**
 * Императивно синхронизирует CSS-переменную `--section-accent` и `data-section-accent`
 * на корневом элементе документа под цвет текущего раздела в классическом режиме пути.
 */
export function applySectionAccent(
  root: SectionAccentTarget | null | undefined,
  activeColor: string | undefined,
  enabled: boolean,
): void {
  if (!root) return;
  if (enabled && activeColor) {
    root.style.setProperty('--section-accent', activeColor);
    root.dataset.sectionAccent = '1';
  } else {
    root.style.removeProperty('--section-accent');
    delete root.dataset.sectionAccent;
  }
}

export interface PathBannerProps {
  activeColor?: string;
  activeTitle: string;
  courseTranslated: boolean;
  unitIndex: number;
  unitTitle: string;
  unitTranslated: boolean;
  courseSlug: string;
  unitId: string;
  pathMode: PathMode;
  onChangeMode: (mode: PathMode) => void;
  onOpenPicker: () => void;
  pickerOpen?: boolean;
}

/** Верхний липкий баннер пути (`.banner`) с императивной синхронизацией `--section-accent`. */
export function PathBanner({
  activeColor,
  activeTitle,
  courseTranslated,
  unitIndex,
  unitTitle,
  unitTranslated,
  courseSlug,
  unitId,
  pathMode,
  onChangeMode,
  onOpenPicker,
  pickerOpen = false,
}: PathBannerProps) {
  const { t, lang } = useT();

  useLayoutEffect(() => {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    applySectionAccent(root, activeColor, pathMode === 'classic');
    return () => {
      applySectionAccent(root, undefined, false);
    };
  }, [activeColor, pathMode]);

  return (
    <div className="banner-overlay">
      <div className="banner" style={{ ['--unit' as string]: activeColor }}>
        <button
          type="button"
          className="banner-main"
          onClick={onOpenPicker}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          aria-controls={pickerOpen ? 'mpick-dialog' : undefined}
          title={t('modules.open')}
        >
          <span className="banner-copy">
            <span className="banner-kicker" {...(lang !== 'ru' && !courseTranslated ? { lang: 'ru' } : {})}>
              {activeTitle} · {t('path.section', { n: unitIndex + 1 })}
            </span>
            <span className="bh" {...(lang !== 'ru' && !unitTranslated ? { lang: 'ru' } : {})}>{stripStagePrefix(unitTitle)}</span>
          </span>
          <IconChevronDown size={16} />
        </button>
        <div className="banner-actions">
          <PathModeToggle mode={pathMode} onChange={onChangeMode} />
          <a className="banner-guide" href={href.guide(courseSlug, unitId)} title={t('path.guidebook')} aria-label={t('path.guidebook')}>
            <IconGuidebook size={18} />
            <span className="banner-guide-lbl">{t('path.guidebook')}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
