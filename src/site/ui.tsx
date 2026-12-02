import type { ReactNode } from 'react';
import type { ShownStatus, SiteSource, StatusCounts } from '../content-model/siteData';
import { href } from './logic';
import { LANGS, setLang, useT, type Lang } from './i18n';

export function StatusBadge({ status, small }: { status: ShownStatus; small?: boolean }) {
  const { t } = useT();
  return <span className={`badge b-${status}${small ? ' sm' : ''}`} title={t(`status.hint.${status}` as const)}>{t(`status.${status}` as const)}</span>;
}

/** Состояние перевода: показывается рядом с состоянием содержимого, когда читается перевод. */
export function TransBadge({ status, small }: { status: ShownStatus; small?: boolean }) {
  const { t } = useT();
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

export function Page({ title, back, children, wide, lang }: { title?: string; back?: { to: string; label: string }; children: ReactNode; wide?: boolean; lang?: string }) {
  return (
    <main className={`page${wide ? ' wide' : ''}`} {...(lang ? { lang } : {})}>
      {back && <a className="back" href={back.to}>← {back.label}</a>}
      {title && <h1>{title}</h1>}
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

export function SourceLink({ source, id }: { source?: SiteSource; id: string }) {
  return <a href={href.library(id)} className="srclink">{sourceShort(source, id.replace(/^src:/, ''))}</a>;
}

/** Переключатель «Источники | Глоссарий» на страницах библиотеки. */
export function LibTabs({ active }: { active: 'sources' | 'glossary' }) {
  const { t } = useT();
  return (
    <div className="seg" role="tablist">
      <a role="tab" aria-selected={active === 'sources'} className={active === 'sources' ? 'on' : ''} href={href.library()}>{t('lib.tabSources')}</a>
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

