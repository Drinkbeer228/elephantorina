import { useEffect, useRef } from 'react';
import { CALF_FACT_KEYS } from './calf';
import { useT } from './i18n';
import { IconBolt } from './icons';
import { CALF_CARE_XP } from './store';

export interface CalfFactOverlayProps {
  factIndex: number | null;
  onClose: () => void;
}

/**
 * Отдельный оверлей факт-карточки об азиатских слонах.
 * Рендерится вне JSX-сценок.
 */
export function CalfFactOverlay({ factIndex, onClose }: CalfFactOverlayProps) {
  const { t } = useT();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (factIndex === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [factIndex, onClose]);

  if (factIndex === null) return null;
  const key = CALF_FACT_KEYS[factIndex % CALF_FACT_KEYS.length]!;

  return (
    <div className="calf-overlay" role="dialog" aria-modal="true" aria-labelledby="calf-fact-title">
      <div className="calf-fact-card step-anim">
        <div className="calf-fact-badge">
          <IconBolt size={15} />
          <span>{t('calf.fact.badge', { xp: CALF_CARE_XP })}</span>
        </div>
        <h2 id="calf-fact-title">{t('calf.fact.title')}</h2>
        <p className="calf-fact-text">{t(key)}</p>
        <button ref={closeRef} type="button" className="btn" onClick={onClose}>
          {t('calf.fact.close')}
        </button>
      </div>
    </div>
  );
}
