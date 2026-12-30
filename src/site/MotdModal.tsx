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

function MotdBannerLogo({ label }: { label: string }) {
  return (
    <div className="motd-logo-wrap">
      <svg
        className="motd-logo-svg"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 520 112"
        width="520"
        height="112"
        role="img"
        aria-label={label}
      >
        <g transform="translate(14,20)">
          <rect x="24" y="0" width="7" height="7" rx="1" fill="#E89A4B" />
          <rect x="32" y="0" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="40" y="0" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="48" y="0" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="56" y="0" width="7" height="7" rx="1" fill="#E89A4B" />
          <rect x="0" y="8" width="7" height="7" rx="1" fill="#D4A95A" />
          <rect x="8" y="8" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="24" y="8" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="32" y="8" width="7" height="7" rx="1" fill="#D16B4F" />
          <rect x="40" y="8" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="48" y="8" width="7" height="7" rx="1" fill="#D16B4F" />
          <rect x="56" y="8" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="72" y="8" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="80" y="8" width="7" height="7" rx="1" fill="#D4A95A" />
          <rect x="0" y="16" width="7" height="7" rx="1" fill="#C9A258" />
          <rect x="8" y="16" width="7" height="7" rx="1" fill="#D98A4E" />
          <rect x="16" y="16" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="24" y="16" width="7" height="7" rx="1" fill="#D16B4F" />
          <rect x="32" y="16" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="40" y="16" width="7" height="7" rx="1" fill="#E8A85C" />
          <rect x="48" y="16" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="56" y="16" width="7" height="7" rx="1" fill="#D16B4F" />
          <rect x="64" y="16" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="72" y="16" width="7" height="7" rx="1" fill="#D98A4E" />
          <rect x="80" y="16" width="7" height="7" rx="1" fill="#C9A258" />
          <rect x="0" y="24" width="7" height="7" rx="1" fill="#98A364" />
          <rect x="8" y="24" width="7" height="7" rx="1" fill="#BFA054" />
          <rect x="16" y="24" width="7" height="7" rx="1" fill="#D98A4E" />
          <rect x="24" y="24" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="32" y="24" width="7" height="7" rx="1" fill="#242823" />
          <rect x="40" y="24" width="7" height="7" rx="1" fill="#E38B4E" />
          <rect x="48" y="24" width="7" height="7" rx="1" fill="#242823" />
          <rect x="56" y="24" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="64" y="24" width="7" height="7" rx="1" fill="#D98A4E" />
          <rect x="72" y="24" width="7" height="7" rx="1" fill="#BFA054" />
          <rect x="80" y="24" width="7" height="7" rx="1" fill="#98A364" />
          <rect x="0" y="32" width="7" height="7" rx="1" fill="#6E9A68" />
          <rect x="8" y="32" width="7" height="7" rx="1" fill="#8EA663" />
          <rect x="16" y="32" width="7" height="7" rx="1" fill="#C4A05A" />
          <rect x="24" y="32" width="7" height="7" rx="1" fill="#D98A4E" />
          <rect x="32" y="32" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="40" y="32" width="7" height="7" rx="1" fill="#D16B4F" />
          <rect x="48" y="32" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="56" y="32" width="7" height="7" rx="1" fill="#D98A4E" />
          <rect x="64" y="32" width="7" height="7" rx="1" fill="#C4A05A" />
          <rect x="72" y="32" width="7" height="7" rx="1" fill="#8EA663" />
          <rect x="80" y="32" width="7" height="7" rx="1" fill="#6E9A68" />
          <rect x="8" y="40" width="7" height="7" rx="1" fill="#4D8662" />
          <rect x="16" y="40" width="7" height="7" rx="1" fill="#709B68" />
          <rect x="24" y="40" width="7" height="7" rx="1" fill="#F5EFE2" />
          <rect x="32" y="40" width="7" height="7" rx="1" fill="#C48F58" />
          <rect x="40" y="40" width="7" height="7" rx="1" fill="#D97757" />
          <rect x="48" y="40" width="7" height="7" rx="1" fill="#C48F58" />
          <rect x="56" y="40" width="7" height="7" rx="1" fill="#F5EFE2" />
          <rect x="64" y="40" width="7" height="7" rx="1" fill="#709B68" />
          <rect x="72" y="40" width="7" height="7" rx="1" fill="#4D8662" />
          <rect x="32" y="48" width="7" height="7" rx="1" fill="#5B8A68" />
          <rect x="40" y="48" width="7" height="7" rx="1" fill="#7EA66E" />
          <rect x="48" y="48" width="7" height="7" rx="1" fill="#5B8A68" />
          <rect x="32" y="56" width="7" height="7" rx="1" fill="#3C7A63" />
          <rect x="40" y="56" width="7" height="7" rx="1" fill="#5B8A68" />
          <rect x="48" y="56" width="7" height="7" rx="1" fill="#3C7A63" />
          <rect x="40" y="64" width="7" height="7" rx="1" fill="#2F5E4E" />
        </g>
        <g fontFamily="'JetBrains Mono','Fira Code',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" fontWeight="900" fontSize="44" letterSpacing="1.5">
          <text x="128" y="75" fill="none" stroke="#9E4F36" strokeWidth="2">ELEPHANTORINA</text>
          <text x="124" y="71" fill="#D97757">ELEPHANTORINA</text>
        </g>
      </svg>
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
