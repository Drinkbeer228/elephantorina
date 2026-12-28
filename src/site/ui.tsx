import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ShownStatus, SiteSource, StatusCounts } from '../content-model/siteData';
import { href } from './logic';
import { LANGS, setLang, useT, type Lang } from './i18n';
import { playUiSound } from './sound';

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

export function StatusBadge({ status, small }: { status: ShownStatus; small?: boolean }) {
  const { t } = useT();
  return <span className={`badge b-${status}${small ? ' sm' : ''}`} title={t(`status.hint.${status}` as const)}>{t(`status.${status}` as const)}</span>;
}

/** Состояние перевода: показывается рядом с состоянием содержимого, когда читается перевод. */
export function TransBadge({ status, small }: { status: ShownStatus; small?: boolean }) {
  const { t } = useT();
  // О черновом переводе читателю не сообщаем (решение автора); статус в данных остаётся.
  if (status === 'draft') return null;
  return <span className={`badge tb t-${status}${small ? ' sm' : ''}`} title={t(`tr.hint.${status}` as const)}>{t(`tr.${status}` as const)}</span>;
}

export function CountsBar({ c }: { c: StatusCounts }) {
  const { t } = useT();
  const total = c.draft + c.editorial + c.expert || 1;
  return (
    <div className="counts" role="img" aria-label={t('counts.aria', c as unknown as Record<string, number>)}>
      <i className="s-expert" style={{ width: `${(c.expert / total) * 100}%` }} />
      <i className="s-editorial" style={{ width: `${(c.editorial / total) * 100}%` }} />
      <i className="s-draft" style={{ width: `${(c.draft / total) * 100}%` }} />
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  return <div className="prog" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>;
}

export function Loading({ what }: { what?: 'lesson' | 'book' }) {
  const { t } = useT();
  return <div className="state">{what === 'lesson' ? t('state.loadingLesson') : what === 'book' ? t('state.loadingBook') : t('state.loading')}</div>;
}
export function ErrorBox({ message }: { message: string }) {
  const { t } = useT();
  return <div className="state err">{t('state.error', { message })}</div>;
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

/** Русский оригинал внутри английского интерфейса помечается языком (для чтения с экрана и переносов). */
export function Ru({ children, show }: { children: ReactNode; show: boolean }) {
  return show ? <span lang="ru">{children}</span> : <>{children}</>;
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
    // Перехватываем клавиши, чтобы Enter и цифры не управляли уроком под окном.
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        if (e.isTrusted) playUiSound('close');
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('hashchange', onClose);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('hashchange', onClose); };
  }, [onClose]);
  return createPortal(
    <div className="sheet" data-sheet-theme={sheetTheme} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) { if (e.nativeEvent.isTrusted) playUiSound('close'); onClose(); } }}>
      <div className={`in${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="notes-head"><b>{title}</b><button className="notes-close" type="button" autoFocus onClick={onClose} aria-label={t('sheet.close')}>✕</button></div>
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

