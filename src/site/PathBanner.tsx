import { memo, useLayoutEffect } from 'react';
import { useT } from './i18n';
import { IconChevronDown } from './icons';
import { stripStagePrefix } from './localize';
import { href } from './logic';
import { PathCharacter } from './PathCharacters';

export type PathChromeBiome = 'savanna' | 'jungle';

/** Определяет биом оформления шапки раздела и нижней панели навигации пути. */
export function resolvePathChromeBiome(
  biome?: string | null,
  courseSlug?: string | null,
): PathChromeBiome {
  if (biome === 'savanna' || courseSlug === 'slonovedenie') return 'savanna';
  return 'jungle';
}

export interface SectionAccentTarget {
  style: {
    setProperty: (name: string, value: string) => void;
    removeProperty: (name: string) => void;
  };
  dataset: Record<string, string | undefined>;
}

/**
 * Императивно синхронизирует CSS-переменную `--section-accent`, `data-section-accent`
 * и `data-path-biome` на корневом элементе документа под текущий раздел и биом.
 */
export function applySectionAccent(
  root: SectionAccentTarget | null | undefined,
  activeColor: string | undefined,
  enabled: boolean,
  biome?: PathChromeBiome,
): void {
  if (!root) return;
  if (enabled && activeColor) {
    root.style.setProperty('--section-accent', activeColor);
    root.dataset.sectionAccent = '1';
  } else {
    root.style.removeProperty('--section-accent');
    delete root.dataset.sectionAccent;
  }
  if (enabled && biome) {
    root.dataset.pathBiome = biome;
  } else {
    delete root.dataset.pathBiome;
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
  biome?: string;
  onOpenPicker: () => void;
  pickerOpen?: boolean;
  dueCount?: number;
}

/** Верхний липкий баннер пути (`.banner`) с императивной синхронизацией `--section-accent` и `data-path-biome`. */
export const PathBanner = memo(function PathBanner({
  activeColor,
  activeTitle,
  courseTranslated,
  unitIndex,
  unitTitle,
  unitTranslated,
  courseSlug,
  unitId,
  biome,
  onOpenPicker,
  pickerOpen = false,
  dueCount = 0,
}: PathBannerProps) {
  const { t, lang } = useT();
  const chromeBiome = resolvePathChromeBiome(biome, courseSlug);

  useLayoutEffect(() => {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    applySectionAccent(root, activeColor, true, chromeBiome);
    return () => {
      applySectionAccent(root, undefined, false);
    };
  }, [activeColor, chromeBiome]);

  const cleanUnitTitle = stripStagePrefix(unitTitle);
  const isLongUnitTitle = cleanUnitTitle.length >= 24;

  return (
    <div className="banner-overlay">
      <div
        className="banner"
        data-banner-biome={chromeBiome}
        style={{ ['--unit' as string]: activeColor }}
      >
        <span className="banner-chrome" aria-hidden="true">
          <span className="banner-alcove" />
        </span>
        <button
          type="button"
          className="banner-main"
          data-no-ui-sound="1"
          onClick={onOpenPicker}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          aria-controls={pickerOpen ? 'mpick-dialog' : undefined}
          title={t('modules.open')}
        >
          <span className="banner-copy">
            <span className="banner-kicker" {...(lang !== 'ru' && !courseTranslated ? { lang: 'ru' } : {})}>
              <span className="banner-kicker-course">{activeTitle}</span>
              <span className="banner-kicker-sep" aria-hidden="true">·</span>
              <span className="banner-kicker-unit">{t('path.section', { n: unitIndex + 1 })}</span>
            </span>
            <span
              className="bh"
              data-long-title={isLongUnitTitle ? '1' : undefined}
              {...(lang !== 'ru' && !unitTranslated ? { lang: 'ru' } : {})}
            >
              {cleanUnitTitle}
            </span>
          </span>
          {dueCount > 0 && (
            <span
              className="banner-due-badge tabnum"
              data-testid="banner-due-badge"
              aria-label={t('topbar.reviewDue', { n: dueCount })}
              title={t('topbar.reviewDue', { n: dueCount })}
            >
              {dueCount > 99 ? '99+' : dueCount}
            </span>
          )}
          <IconChevronDown size={16} />
        </button>
        <a
          className="banner-guide is-mascot"
          href={href.guide(courseSlug, unitId)}
          title={t('path.guidebook')}
          aria-label={t('path.guidebook')}
        >
          <PathCharacter role="reader" side="right" attitude="peek" variant="node" biome={chromeBiome} phase={3} />
        </a>
      </div>
    </div>
  );
});
