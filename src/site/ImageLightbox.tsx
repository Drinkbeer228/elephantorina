import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useT } from './i18n';
import { resolveFocusTrapIndex, shouldDismissOnBackdropClick } from './modulePickerLogic';
import { playUiSound } from './sound';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), [tabindex="0"]';

export interface ImageLightboxProps {
  src: string;
  caption: string;
  onClose: () => void;
  triggerEl?: HTMLElement | null;
  lang?: string;
}

/** Полноэкранный просмотр гравюр и иллюстраций в стиле полевого дневника (доступный диалог с focus-trap). */
export function ImageLightbox({ src, caption, onClose, triggerEl, lang }: ImageLightboxProps) {
  const { t } = useT();
  const captionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const pointerStartedInsideRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocused =
      triggerEl ??
      (document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (e.isTrusted) playUiSound('close');
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const dialogEl = dialogRef.current;
        if (!dialogEl) return;
        const focusables = Array.from(dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) return;
        const currentIdx =
          document.activeElement instanceof HTMLElement ? focusables.indexOf(document.activeElement) : -1;
        const nextIdx = resolveFocusTrapIndex(currentIdx, focusables.length, e.shiftKey);
        if (nextIdx >= 0) {
          e.preventDefault();
          focusables[nextIdx]?.focus({ preventScroll: true });
        }
      }
    };

    const onHash = () => onCloseRef.current();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('hashchange', onHash);
      document.body.style.overflow = prevOverflow;
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus({ preventScroll: true });
      }
    };
  }, [triggerEl]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const startedInside = pointerStartedInsideRef.current;
    pointerStartedInsideRef.current = false;
    if (
      shouldDismissOnBackdropClick({
        isDirectBackdropTarget: e.target === e.currentTarget,
        pointerStartedInsideDialog: startedInside,
        isJumping: false,
      })
    ) {
      if (e.nativeEvent.isTrusted) playUiSound('close');
      onClose();
    }
  };

  return createPortal(
    <div
      className="lightbox-backdrop"
      data-testid="image-lightbox-backdrop"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        className="lightbox-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={captionId}
        data-testid="image-lightbox"
        onPointerDown={() => {
          pointerStartedInsideRef.current = true;
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lightbox-head">
          <button
            ref={closeBtnRef}
            type="button"
            className="lightbox-close"
            data-testid="image-lightbox-close"
            aria-label={t('lesson.closeImage')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <figure className="lightbox-figure">
          <div className="lightbox-stage">
            <img className="lightbox-img" src={src} alt={caption} />
          </div>
          <figcaption
            id={captionId}
            className="lightbox-caption"
            data-testid="image-lightbox-caption"
            {...(lang ? { lang } : {})}
          >
            {caption}
          </figcaption>
        </figure>
      </div>
    </div>,
    document.body,
  );
}
