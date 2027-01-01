import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { SiteSource } from '../content-model/siteData';
import { href } from './logic';
import { LANGS, setLang, useT, type Lang } from './i18n';
import { resolveFocusTrapIndex, shouldDismissOnBackdropClick } from './modulePickerLogic';
import { playUiSound } from './sound';

const SHEET_FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), [tabindex="0"]';

export type SheetTheme = 'archive' | 'savanna' | 'jungle';

/** Определяет тему всплывающего окна Sheet по текущему экрану (архив или биом пути). */
export function resolveSheetTheme(
  isArchive: boolean,
  pathBiome?: string | null,
): SheetTheme {
  if (isArchive) return 'archive';
  if (pathBiome === 'savanna') return 'savanna';
  if (pathBiome === 'jungle') return 'jungle';
  return 'archive';
}

export const SheetThemeContext = createContext<SheetTheme | null>(null);

export function Progress({ value, max }: { value: number; max: number }) {
  return <div className="prog" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>;
}

export function Loading({ what }: { what?: 'lesson' | 'book' }) {
  const { t } = useT();
  return <div className="state">{what === 'lesson' ? t('state.loadingLesson') : what === 'book' ? t('state.loadingBook') : t('state.loading')}</div>;
}
export function ErrorBox({ message, offline, onRetry }: { message: string; offline?: boolean; onRetry?: () => void }) {
  const { t } = useT();
  const isOffline = offline ?? (typeof navigator !== 'undefined' && navigator.onLine === false && !/:\s*404\b/.test(message));
  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };
  return (
    <div className="state err" role="alert" data-testid="error-box" data-offline={isOffline ? '1' : '0'}>
      <p className="err-msg">{isOffline ? t('state.offlineError') : t('state.error', { message })}</p>
      <div className="err-actions">
        <button type="button" className="btn alt err-retry-btn" onClick={handleRetry} data-testid="error-retry-btn">
          {t('state.retry')}
        </button>
      </div>
    </div>
  );
}

export function Page({ title, back, children, wide, lang, hideTitleOn }: { title?: string; back?: { to: string; label: string }; children: ReactNode; wide?: boolean; lang?: string; hideTitleOn?: 'desk' | 'all' }) {
  const titleCls = hideTitleOn === 'all' ? 'sr-only' : hideTitleOn === 'desk' ? 'page-h1-desk' : undefined;
  return (
    <main className={`page${wide ? ' wide' : ''}`} {...(lang ? { lang } : {})}>
      {back && <a className="back" href={back.to}>← {back.label}</a>}
      {title && <h1 className={titleCls}>{title}</h1>}
      {children}
    </main>
  );
}

export const sourceShort = (s: SiteSource | undefined, fallback = ''): string => {
  if (!s) return fallback;
  if (s.library_book_id) return s.title.length > 70 ? `${s.title.slice(0, 69)}…` : s.title;
  const first = (s.authors ?? [])[0] ?? s.title;
  return `${first}${s.year ? ` ${s.year}` : ''}`;
};

const normSourceToken = (raw: string | undefined): string =>
  (raw ?? '')
    .replace(/\.pdf$/i, '')
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, ' ')
    .trim();

const normDoi = (raw: string | undefined): string =>
  (raw ?? '')
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, '')
    .replace(/\/+$/, '');

/** Убирает повторные ссылки на один и тот же источник без потери разных работ одного автора. */
export function dedupeSources(
  sourceIds: readonly string[],
  sources: Map<string, SiteSource>,
): { id: string; source?: SiteSource }[] {
  const seenIds = new Set<string>();
  const seenDois = new Set<string>();
  const seenWorks = new Set<string>();
  const out: { id: string; source?: SiteSource }[] = [];

  for (const id of sourceIds) {
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);

    const source = sources.get(id);
    if (!source) {
      out.push({ id });
      continue;
    }

    const doiKey = normDoi(source.doi);
    if (doiKey) {
      if (seenDois.has(doiKey)) continue;
      seenDois.add(doiKey);
    }

    const titleKey = normSourceToken(source.title);
    const authorKey = normSourceToken(source.authors?.[0]);
    const workKey = titleKey ? `${titleKey}|${source.year ?? ''}|${authorKey}` : '';
    if (!doiKey && workKey) {
      if (seenWorks.has(workKey)) continue;
      seenWorks.add(workKey);
    } else if (workKey) {
      seenWorks.add(workKey);
    }

    out.push({ id, source });
  }

  return out;
}

/** Читаемая подпись источника для раскрывающегося списка: различает разные работы одного автора и года. */
export function sourceBibLabel(source: SiteSource | undefined, fallbackId: string): string {
  if (!source) return fallbackId.replace(/^src:/, '');
  const cleanTitle = source.title.replace(/\.pdf$/i, '').replace(/\s+/g, ' ').trim();
  if (source.library_book_id) return cleanTitle;
  const authorYear = [source.authors?.[0]?.trim(), source.year ? String(source.year) : ''].filter(Boolean).join(', ');
  if (!authorYear) return cleanTitle;
  if (!cleanTitle) return authorYear;
  return `${authorYear} — ${cleanTitle}`;
}

/** Окно поверх страницы: страница под ним остаётся как была (урок не теряется). */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useT();
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const pointerStartedInsideRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const ctxTheme = useContext(SheetThemeContext);
  const sheetTheme: SheetTheme = (() => {
    if (ctxTheme) return ctxTheme;
    if (typeof document !== 'undefined') {
      const isArchive = Boolean(document.querySelector('.shell.is-archive'));
      return resolveSheetTheme(isArchive, document.documentElement.dataset.pathBiome);
    }
    return 'archive';
  })();
  useEffect(() => {
    const prevFocused =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus({ preventScroll: true });

    const onWindowKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (e.isTrusted) playUiSound('close');
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const dialogEl = dialogRef.current;
        if (!dialogEl) return;
        const focusables = Array.from(dialogEl.querySelectorAll<HTMLElement>(SHEET_FOCUSABLE_SELECTOR));
        if (focusables.length === 0) return;
        const currentIdx =
          document.activeElement instanceof HTMLElement ? focusables.indexOf(document.activeElement) : -1;
        const nextIdx = resolveFocusTrapIndex(currentIdx, focusables.length, e.shiftKey);
        if (nextIdx >= 0) {
          e.preventDefault();
          e.stopPropagation();
          focusables[nextIdx]?.focus({ preventScroll: true });
        }
      }
    };
    // Останавливаем всплытие клавиш на контейнере Sheet, чтобы горячие клавиши урока под окном не срабатывали,
    // но все кнопки и ссылки внутри Sheet продолжали получать Enter/Space штатно.
    const onSheetBubbleKey = (e: KeyboardEvent) => {
      e.stopPropagation();
    };
    const sheetEl = sheetRef.current;
    const onHash = () => onCloseRef.current();
    window.addEventListener('keydown', onWindowKey, true);
    sheetEl?.addEventListener('keydown', onSheetBubbleKey);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('keydown', onWindowKey, true);
      sheetEl?.removeEventListener('keydown', onSheetBubbleKey);
      window.removeEventListener('hashchange', onHash);
      document.body.style.overflow = prevOverflow;
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus({ preventScroll: true });
      }
    };
  }, []);
  return createPortal(
    <div
      ref={sheetRef}
      className="sheet"
      data-sheet-theme={sheetTheme}
      onClick={(e) => {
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
      }}
    >
      <div
        ref={dialogRef}
        className={`in${wide ? ' wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onPointerDown={() => {
          pointerStartedInsideRef.current = true;
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="notes-head">
          <h2 id={titleId} className="sheet-title">{title}</h2>
          <button ref={closeBtnRef} className="notes-close" type="button" onClick={onClose} aria-label={t('sheet.close')}>✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

function SourceInfo({ source }: { source: SiteSource }) {
  const { t } = useT();
  const book = source.library_book_id;
  const external = source.url && /^https?:/.test(source.url) ? source.url : source.doi ? `https://doi.org/${source.doi}` : undefined;
  // Из урока по ссылке не уходим: статью можно открыть в библиотеке.
  const inLesson = /^#\/(lesson|review\/session)/.test(window.location.hash);
  return (
    <>
      <p {...(book ? { lang: 'ru' } : {})}><b>{source.title}</b></p>
      {(source.authors?.length || source.year) && <p className="mut">{[source.authors?.join(', '), source.year].filter(Boolean).join(' · ')}</p>}
      {external && <p><a className="btn alt" href={external} target="_blank" rel="noreferrer">{source.doi ? `DOI: ${source.doi}` : t('lib.read')}</a></p>}
      {book && !inLesson && <p><a className="btn alt" href={href.book(book)}>{t('sheet.article')}</a></p>}
      {book && inLesson && <p className="mut small">{t('sheet.inLibrary')}</p>}
    </>
  );
}

/** Название источника в тексте: нажатие открывает сведения о нём поверх страницы. */
export function SourceLink({ source, id, label: customLabel, className }: { source?: SiteSource; id: string; label?: string; className?: string }) {
  const { t } = useT();
  const [shown, setShown] = useState(false);
  const label = customLabel ?? sourceShort(source, id.replace(/^src:/, ''));
  if (!source) return <span>{label}</span>;
  const cls = className ? `srclink ${className}` : 'srclink';
  return (
    <>
      <button type="button" className={cls} onClick={() => setShown(true)}>{label}</button>
      {shown && <Sheet title={t('sheet.title')} onClose={() => setShown(false)}><SourceInfo source={source} /></Sheet>}
    </>
  );
}

/** Переключатель «Статьи | Глоссарий» на страницах библиотеки. */
export function LibTabs({ active }: { active: 'articles' | 'glossary' }) {
  const { t } = useT();
  return (
    <div className="seg" role="tablist">
      <a role="tab" aria-selected={active === 'articles'} className={active === 'articles' ? 'on' : ''} href={href.library()}>{t('lib.tabArticles')}</a>
      <a role="tab" aria-selected={active === 'glossary'} className={active === 'glossary' ? 'on' : ''} href={href.glossary}>{t('lib.tabGlossary')}</a>
    </div>
  );
}

export function LangSwitch() {
  const { lang, t } = useT();
  return (
    <div className="langs" role="group" aria-label={t('lang.aria')}>
      {LANGS.map((l: Lang) => <button key={l} className={l === lang ? 'on' : ''} aria-pressed={l === lang} lang={l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
    </div>
  );
}

