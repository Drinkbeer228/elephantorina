import type { ReactNode } from 'react';
import type { ShownStatus, SiteSource, StatusCounts } from '../content-model/siteData';
import { href } from './logic';

export const STATUS_LABEL: Record<ShownStatus, string> = { draft: 'Не проверено', editorial: 'Проверено редакционно', expert: 'Проверено экспертом' };
export const STATUS_HINT: Record<ShownStatus, string> = {
  draft: 'Черновик: перенесено из старого материала, утверждения не сверены с источниками.',
  editorial: 'Редакционная сверка: утверждения сопоставлены с указанными источниками. Это не независимая экспертная рецензия.',
  expert: 'Независимая экспертная рецензия специалиста по теме.',
};

export function StatusBadge({ status, small }: { status: ShownStatus; small?: boolean }) {
  return <span className={`badge b-${status}${small ? ' sm' : ''}`} title={STATUS_HINT[status]}>{STATUS_LABEL[status]}</span>;
}

export function CountsBar({ c }: { c: StatusCounts }) {
  const total = c.draft + c.editorial + c.expert || 1;
  return (
    <div className="counts" role="img" aria-label={`Проверено редакционно: ${c.editorial}; экспертно: ${c.expert}; не проверено: ${c.draft}`}>
      <i className="s-expert" style={{ width: `${(c.expert / total) * 100}%` }} />
      <i className="s-editorial" style={{ width: `${(c.editorial / total) * 100}%` }} />
      <i className="s-draft" style={{ width: `${(c.draft / total) * 100}%` }} />
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  return <div className="prog" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>;
}

export function Loading({ what = 'Загружаем' }: { what?: string }) { return <div className="state">{what}…</div>; }
export function ErrorBox({ message }: { message: string }) {
  return <div className="state err">Не удалось загрузить данные ({message}). Проверьте соединение и обновите страницу.</div>;
}

export function Page({ title, back, children, wide }: { title?: string; back?: { to: string; label: string }; children: ReactNode; wide?: boolean }) {
  return (
    <main className={`page${wide ? ' wide' : ''}`}>
      {back && <a className="back" href={back.to}>← {back.label}</a>}
      {title && <h1>{title}</h1>}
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

export function SourceLink({ source, id }: { source?: SiteSource; id: string }) {
  return <a href={href.library(id)} className="srclink">{sourceShort(source, id.replace(/^src:/, ''))}</a>;
}
