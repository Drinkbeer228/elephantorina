import { useEffect, useMemo, useState } from 'react';
import type { GlossaryEntry } from '../content-model/siteData';
import { loadGlossary, loadIdMap, loadLangGlossary, loadLangManifest, loadManifest, useAsync } from './data';
import { useT } from './i18n';
import { href } from './logic';
import { getProgress, updateProgress } from './state';
import { LEGACY_PROGRESS_KEY, migrateLegacy } from './store';
import { ErrorBox, Loading, Page, SourceLink, StatusBadge, TransBadge } from './ui';
import { ReviewBlock } from './ReviewBlock';
export { ReviewBlock };
export { GuidebookPage, PathPage } from './Path';
export { Settings } from './Settings';

/** Один раз переносит результаты старого приложения, если они есть в этом браузере. */
export function useLegacyMigration() {
  useEffect(() => {
    const p = getProgress();
    if (p.migrated) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(LEGACY_PROGRESS_KEY); } catch { /* недоступно */ }
    if (!raw) { updateProgress((x) => ({ ...x, migrated: true })); return; }
    loadIdMap().then((m) => updateProgress((x) => migrateLegacy(x, raw, m.map, m.course).progress)).catch(() => undefined);
  }, []);
}

export function Glossary() {
  const { t, lang } = useT();
  const g = useAsync(loadGlossary, []);
  const go = useAsync(() => loadLangGlossary(lang), [lang]);
  const man = useAsync(loadManifest, []);
  const [q, setQ] = useState('');
  const view = useMemo(() => {
    if (g.state !== 'ready') return [];
    const ov = go.state === 'ready' ? go.value : null;
    return g.value.map((e: GlossaryEntry) => {
      const it = ov?.[e.id];
      return { e, term: it?.text.term ?? e.term, definition: it?.text.definition ?? e.definition, tr: !!it, tstatus: it?.status };
    }).sort((a, b) => a.term.localeCompare(b.term, lang)).filter((x) => !q.trim() || `${x.term} ${x.definition}`.toLowerCase().includes(q.trim().toLowerCase()));
  }, [g, go, q, lang]);
  if (g.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (g.state === 'error') return <Page><ErrorBox message={g.message} /></Page>;
  const sources = new Map((man.state === 'ready' ? man.value.sources : []).map((s) => [s.id, s]));
  return (
    <Page title={t('glossary.title')} hideTitleOn="all">
      <input className="search" type="search" placeholder={t('glossary.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('glossary.search')} />
      <p className="small mut">{t('glossary.count', { n: view.length })}</p>
      <div className="cards-grid">
        {view.map(({ e, term, definition, tr, tstatus }) => (
          <div key={e.id} className="term" {...(lang !== 'ru' && !tr ? { lang: 'ru' } : {})}><div className="row tight"><b>{term}</b> <StatusBadge status={e.status} small />{tr && tstatus && <TransBadge status={tstatus} small />}</div><div>{definition}</div>
            <div className="small mut" lang={undefined}>{e.source_ids.map((id, i) => <span key={id}>{i > 0 && ', '}<SourceLink id={id} source={sources.get(id)} /></span>)}</div></div>
        ))}
      </div>
    </Page>
  );
}

export function About() {
  const { t } = useT();
  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest('en'), []);
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const s = man.value.stats;
  const total = s.exercises.draft + s.exercises.editorial + s.exercises.expert;
  const cv = lm.state === 'ready' && lm.value ? lm.value.coverage : null;
  return (
    <Page title={t('about.title')} back={{ to: href.settings, label: t('settings.title') }}>
      <p>{t('about.intro')}</p>
      <div className="def"><StatusBadge status="draft" /><p>{t('status.hint.draft')} {t('about.draft')}</p></div>
      <div className="def"><StatusBadge status="editorial" /><p>{t('status.hint.editorial')} {t('about.editorial')}</p></div>
      <div className="def"><StatusBadge status="expert" /><p>{t('status.hint.expert')} {t('about.expert')}</p></div>
      <h2>{t('about.now')}</h2>
      <table className="tbl"><tbody>
        <tr><td>{t('about.row.courses')}</td><td>{s.courses}</td></tr><tr><td>{t('about.row.units')}</td><td>{s.units}</td></tr><tr><td>{t('about.row.lessons')}</td><td>{s.lessons}</td></tr>
        <tr><td>{t('about.row.exercises')}</td><td>{t('about.row.exercisesValue', { total, editorial: s.exercises.editorial, expert: s.exercises.expert, draft: s.exercises.draft })}</td></tr>
        <tr><td>{t('about.row.terms')}</td><td>{s.terms.draft + s.terms.editorial + s.terms.expert}</td></tr><tr><td>{t('about.row.cards')}</td><td>{s.cards}</td></tr><tr><td>{t('about.row.sources')}</td><td>{s.sources}</td></tr>
      </tbody></table>
      <h2>{t('about.how')}</h2>
      <p>{t('about.how.text')}</p>
      <p>{t('about.storage')}</p>
      <p className="small mut">{t('about.legacy')}</p>
      <h2>{t('about.lang.title')}</h2>
      <p>{t('about.lang.text')}</p>
      {cv && <p className="small">{t('about.lang.coverage', { done: cv.exercises.translated, total: cv.exercises.total, editorial: cv.exercises.editorial, expert: cv.exercises.expert, tdone: cv.terms.translated, ttotal: cv.terms.total, ldone: cv.lessons.translated, ltotal: cv.lessons.total })}</p>}
    </Page>
  );
}

/** Страница повторения ошибок (#/review) в контуре Пути и Профиля. */
export function ReviewPage() {
  const { t } = useT();
  return (
    <Page title={t('review.title')} back={{ to: href.home, label: t('tab.path') }} wide>
      <ReviewBlock />
    </Page>
  );
}

