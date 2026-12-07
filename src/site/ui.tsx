import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ShownStatus, SiteSource, StatusCounts } from '../content-model/siteData';
import { loadManifest, useAsync } from './data';
import { href } from './logic';
import { useProgress } from './state';
import { articleOpen } from './store';
import { LANGS, setLang, useT, type Lang } from './i18n';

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

/** Окно поверх страницы: страница под ним остаётся как была (урок не теряется). */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useT();
  useEffect(() => {
    // Перехватываем клавиши, чтобы Enter и цифры не управляли уроком под окном.
    const onKey = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('hashchange', onClose);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('hashchange', onClose); };
  }, [onClose]);
  return createPortal(
    <div className="sheet" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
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
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const book = source.library_book_id;
  const external = source.url && /^https?:/.test(source.url) ? source.url : source.doi ? `https://doi.org/${source.doi}` : undefined;
  // Из урока по ссылке не уходим: статью можно будет открыть в библиотеке.
  const inLesson = /^#\/(lesson|review\/session)/.test(window.location.hash);
  const open = !!book && man.state === 'ready' && articleOpen(man.value.legacyBooks[book], p);
  return (
    <>
      <p {...(book ? { lang: 'ru' } : {})}><b>{source.title}</b></p>
      {(source.authors?.length || source.year) && <p className="mut">{[source.authors?.join(', '), source.year].filter(Boolean).join(' · ')}</p>}
      {external && <p><a className="btn alt" href={external} target="_blank" rel="noreferrer">{source.doi ? `DOI: ${source.doi}` : t('lib.read')}</a></p>}
      {book && !inLesson && <p><a className="btn alt" href={href.book(book)}>{t('sheet.article')}</a></p>}
      {book && inLesson && <p className="mut small">{t(open ? 'sheet.inLibrary' : 'sheet.locked')}</p>}
    </>
  );
}

/** Название источника в тексте: нажатие открывает сведения о нём поверх страницы. */
export function SourceLink({ source, id }: { source?: SiteSource; id: string }) {
  const { t } = useT();
  const [shown, setShown] = useState(false);
  const label = sourceShort(source, id.replace(/^src:/, ''));
  if (!source) return <span>{label}</span>;
  return (
    <>
      <button type="button" className="srclink" onClick={() => setShown(true)}>{label}</button>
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

