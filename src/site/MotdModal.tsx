import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { loadGlossary, loadLangGlossary, useAsync } from './data';
import { useT } from './i18n';
import {
  isMotdDueInSession,
  markMotdSessionSeen,
  pickRandomTerm,
  readMotdLastTermId,
  setMotdDisabled,
  writeMotdLastTermId,
} from './motd';

import { ElephantLogo } from './ElephantLogo';

function MotdBannerLogo({ label }: { label: string }) {
  return (
    <div className="motd-logo-wrap">
      <ElephantLogo variant="full" label={label} className="motd-logo-svg" />
    </div>
  );
}

/** Компактное приветствие (MOTD) при открытии приложения: один раз за сессию со случайным термином. */
export function MotdModal() {
  const { t, lang } = useT();
  const [open, setOpen] = useState(() => isMotdDueInSession());
  const [dontShow, setDontShow] = useState(false);
  const [pickedTermId, setPickedTermId] = useState<string | null>(null);

  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const glossary = useAsync(loadGlossary, []);
  const langGlossary = useAsync(() => loadLangGlossary(lang), [lang]);

  useEffect(() => {
    if (!open || pickedTermId !== null || glossary.state !== 'ready') return;
    const picked = pickRandomTerm(glossary.value, readMotdLastTermId());
    if (!picked) return;
    setPickedTermId(picked.id);
    writeMotdLastTermId(picked.id);
  }, [open, pickedTermId, glossary]);

  const termOfDay = useMemo(() => {
    if (glossary.state !== 'ready' || !pickedTermId) return null;
    const picked = glossary.value.find((g) => g.id === pickedTermId);
    if (!picked) return null;
    const ov = langGlossary.state === 'ready' ? langGlossary.value : null;
    const it = ov?.[picked.id];
    return {
      term: it?.text.term ?? picked.term,
      definition: it?.text.definition ?? picked.definition,
      fallbackRu: lang !== 'ru' && !it,
    };
  }, [glossary, langGlossary, lang, pickedTermId]);

  const dismiss = useCallback(() => {
    markMotdSessionSeen();
    if (dontShow) {
      setMotdDisabled(true);
    }
    setOpen(false);
  }, [dontShow]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const activeEl = document.activeElement;
    prevFocusRef.current = activeEl instanceof HTMLElement ? activeEl : null;

    const rafId = window.requestAnimationFrame(() => {
      ctaRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown, true);
      const prev = prevFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [open, dismiss]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="motd-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        ref={dialogRef}
        className="motd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('motd.logoAlt')}
        data-testid="motd-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <MotdBannerLogo label={t('motd.logoAlt')} />

        <section className="motd-term-card" aria-label={t('motd.termLabel')}>
          {termOfDay ? (
            <div {...(termOfDay.fallbackRu ? { lang: 'ru' } : {})}>
              <div className="motd-term-name">{termOfDay.term}</div>
              <p className="motd-term-def">{termOfDay.definition}</p>
            </div>
          ) : (
            <p className="motd-term-loading">{t('state.loading')}</p>
          )}
        </section>

        <footer className="motd-footer">
          <label className="motd-check">
            <input
              type="checkbox"
              checked={dontShow}
              onChange={(e) => setDontShow(e.target.checked)}
              data-testid="motd-dont-show"
            />
            <span>{t('motd.dontShow')}</span>
          </label>
          <button
            ref={ctaRef}
            type="button"
            className="motd-cta"
            onClick={dismiss}
            data-testid="motd-cta"
          >
            {t('motd.cta')}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
