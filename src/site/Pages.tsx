import { ArticleBody, resolveArticleLang } from './article';
import { Mascot } from './icons';
import { Suspense, useEffect, useMemo, useState } from 'react';
import type { GlossaryEntry, SiteSource } from '../content-model/siteData';
import {
  buildArticleCourseIndex,
  countLibraryArticleRoles,
  filterLibraryGroupsByRole,
  pickSecondaryLessonChips,
  resolveArticleCourseLinks,
  resolveArticleRole,
  type LibraryRoleFilter,
} from './contentLinks';
import {
  loadArticle,
  loadArticleTitles,
  loadCourseOverlays,
  loadEnArticleIndex,
  loadGlossary,
  loadLangGlossary,
  loadLangManifest,
  loadManifest,
  loadManifestCourses,
  useAsync,
} from './data';
import { translate, useT } from './i18n';
import { lazyRetry } from './lazyRetry';
import { href } from './logic';
import { locCourseMeta, locUnitTitle, stripStagePrefix } from './localize';
import { filterLibraryGroupsByQuery, groupLibraryArticles, resolveLibraryDisciplineKey } from './libraryModel';
import { ErrorBox, LibTabs, Loading, Page, SourceLink } from './ui';

const LazyReviewBlock = lazyRetry(() =>
  import('./ReviewBlock').then((m) => ({ default: m.ReviewBlock })),
);

/** Статьи библиотеки по курсам: все подготовленные статьи открыты сразу. */
export function Library({ source, all }: { source?: string; all?: boolean }) {
  return source || all ? <AllSources source={source} /> : <Articles />;
}

function Articles() {
  const { t, lang } = useT();
  const man = useAsync(loadManifest, []);
  const mc = useAsync(loadManifestCourses, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const enMan = useAsync(() => loadLangManifest('en'), []);
  const en = useAsync(() => loadArticleTitles(lang), [lang]);
  const enIdx = useAsync(loadEnArticleIndex, []);
  const [roleFilter, setRoleFilter] = useState<LibraryRoleFilter>('all');
  const [query, setQuery] = useState('');

  const courseIndex = useMemo(
    () => (mc.state === 'ready' ? buildArticleCourseIndex(mc.value.manifest.sources, mc.value.courses) : null),
    [mc],
  );

  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} offline={man.offline} onRetry={man.retry} /></Page>;
  const m = man.value;
  const enTitles = enIdx.state === 'ready' ? enIdx.value : {};
  const meta = (slug: string) => {
    const c = m.courses.find((x) => x.slug === slug);
    return c ? locCourseMeta(c, lm.state === 'ready' ? lm.value : null) : { text: { title: slug }, translated: false };
  };
  const { all, groups } = groupLibraryArticles(m, en.state === 'ready' ? en.value : {});
  const roleCounts = courseIndex ? countLibraryArticleRoles(all, courseIndex) : null;
  const roleGroups = courseIndex ? filterLibraryGroupsByRole(groups, courseIndex, roleFilter) : groups;
  const groupLabels: Record<string, string[]> = {};
  for (const g of groups) {
    const labels: string[] = [g.slug];
    if (g.kind === 'course') {
      const c = m.courses.find((x) => x.slug === g.slug);
      if (c) {
        labels.push(c.title);
        const enCourseTitle = enMan.state === 'ready' ? enMan.value?.courses?.[c.id]?.text.title : undefined;
        if (enCourseTitle) labels.push(enCourseTitle);
      }
    } else {
      const discKey = resolveLibraryDisciplineKey(g.slug);
      if (discKey) {
        labels.push(translate('ru', discKey), translate('en', discKey));
      }
    }
    groupLabels[g.slug] = labels;
  }
  const hasQuery = query.trim().length > 0;
  const visibleGroups = filterLibraryGroupsByQuery(roleGroups, query, { enTitles, groupLabels });
  const filterOptions: readonly { id: LibraryRoleFilter; label: string; count: number }[] = roleCounts
    ? [
        { id: 'all', label: t('lib.filterAll'), count: roleCounts.all },
        { id: 'course', label: t('lib.filterCourse'), count: roleCounts.course },
        { id: 'standalone', label: t('lib.filterStandalone'), count: roleCounts.standalone },
      ]
    : [];

  return (
    <Page title={t('lib.title')} hideTitleOn="all">
      <div className="archive-page">
        <header className="archive-head" aria-hidden="true">
          <span className="archive-head-title">{t('lib.title')}</span>
        </header>
        <LibTabs active="articles" />
        <div className="lib-search-wrap">
          <input
            className="search lib-search-input"
            type="search"
            placeholder={t('lib.searchArticles')}
            aria-label={t('lib.searchArticles')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="lib-article-search"
          />
          {query.length > 0 && (
            <button
              type="button"
              className="lib-search-clear"
              onClick={() => setQuery('')}
              aria-label={t('lib.searchClear')}
              data-testid="lib-article-search-clear"
            >
              ×
            </button>
          )}
        </div>
        {filterOptions.length > 0 && (
          <div className="lib-role-filter" role="group" aria-label={t('lib.filterAria')} data-testid="lib-role-filter">
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`lib-role-btn${roleFilter === opt.id ? ' on' : ''}`}
                aria-pressed={roleFilter === opt.id}
                onClick={() => setRoleFilter(opt.id)}
                data-role-filter={opt.id}
              >
                <span>{opt.label}</span>
                <span className="lib-role-count tabnum">{opt.count}</span>
              </button>
            ))}
          </div>
        )}
        {hasQuery && visibleGroups.length === 0 ? (
          <div className="lib-empty" role="status" data-testid="lib-article-empty">
            {t('lib.searchEmpty')}
          </div>
        ) : (
          visibleGroups.map((g) => {
            const discKey = g.kind === 'discipline' ? resolveLibraryDisciplineKey(g.slug) : null;
            const cm = g.kind === 'course' ? meta(g.slug) : null;
            const title = cm ? cm.text.title : discKey ? t(discKey) : g.slug;
            const ru = g.kind === 'course' && lang !== 'ru' && !cm?.translated;
            const groupCourse = g.kind === 'course' ? m.courses.find((x) => x.slug === g.slug) : undefined;
            const groupBiome =
              g.kind === 'course'
                ? groupCourse?.biome === 'jungle' || g.slug === 'veterinary'
                  ? 'jungle'
                  : groupCourse?.biome === 'savanna' || g.slug === 'slonovedenie'
                    ? 'savanna'
                    : undefined
                : undefined;
            return (
              <details
                key={`${g.slug}:${roleFilter}:${hasQuery ? 'q' : 'idle'}`}
                className="libgroup"
                data-lib-group={g.slug}
                data-lib-kind={g.kind}
                data-lib-biome={groupBiome}
                open={hasQuery || roleFilter === 'standalone' ? true : undefined}
              >
                <summary><span {...(ru ? { lang: 'ru' } : {})}>{title}</span><span className="libgroup-count tabnum">{g.list.length}</span></summary>
                {g.list.map((a) => {
                  const role = courseIndex ? resolveArticleRole(a.id, courseIndex) : null;
                  const hasEn = Boolean(enTitles[a.id]);
                  return (
                    <a key={a.id} className="libitem" href={href.book(a.id)} data-article-role={role ?? undefined}>
                      <span className="libitem-main">
                        <span className="libitem-title" lang={a.titleLang}>{a.title}</span>
                        <span className="libitem-meta">
                          {role && (
                            <span className={`libitem-role is-${role}`}>
                              {role === 'course' ? t('lib.roleCourse') : t('lib.roleStandalone')}
                            </span>
                          )}
                          {role && <span className="libitem-sep" aria-hidden="true">·</span>}
                          <span className="libitem-lang" data-lang-badge={hasEn ? 'ru-en' : 'ru'}>
                            {hasEn ? t('guide.langRuEn') : t('guide.langRu')}
                          </span>
                        </span>
                      </span>
                      <span className="libitem-chev" aria-hidden="true">→</span>
                    </a>
                  );
                })}
              </details>
            );
          })
        )}
        <p className="center archive-foot-link"><a className="small" href={href.allSources}>{t('lib.allSources', { n: m.sources.length })}</a></p>
      </div>
    </Page>
  );
}

/** Полный список источников. Сюда же ведут прежние адреса `#/library?s=…`. */
function AllSources({ source }: { source?: string }) {
  const { t } = useT();
  const man = useAsync(loadManifest, []);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (man.state === 'ready' && source) document.getElementById(source)?.scrollIntoView({ block: 'center' });
  }, [man.state, source]);
  const back = { to: href.library(), label: t('lib.title') };
  if (man.state === 'loading') return <Page back={back}><Loading /></Page>;
  if (man.state === 'error') return <Page back={back}><ErrorBox message={man.message} offline={man.offline} onRetry={man.retry} /></Page>;
  const ql = q.trim().toLowerCase();
  const match = (s: SiteSource) => !ql || `${s.title} ${(s.authors ?? []).join(' ')} ${s.year ?? ''} ${s.library_book_id ?? ''}`.toLowerCase().includes(ql);
  const visible = man.value.sources.filter(match);
  const card = (s: SiteSource) => {
    const title = s.citation ?? s.title;
    const url = s.url ?? (s.doi ? `https://doi.org/${s.doi}` : undefined);
    return (
      <article key={s.id} id={s.id} className={`src${source === s.id ? ' hl' : ''}`}>
        <h3 title={title} lang={s.library_book_id ? 'ru' : undefined}>{s.library_book_id ? <a href={href.book(s.library_book_id)}>{title}</a> : url ? <a href={url} target="_blank" rel="noreferrer">{title}</a> : title}</h3>
      </article>
    );
  };
  return (
    <Page title={t('lib.sourcesTitle')} back={back}>
      <input className="search" type="search" placeholder={t('lib.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('lib.search')} />
      <p className="small mut">{t('lib.shown', { n: visible.length })}</p>
      {visible.length === 0 && <div className="state"><Mascot pose="thinking" size={118} anim="enter" />{t('lib.none')}</div>}
      <div className="cards-grid">{visible.map(card)}</div>
    </Page>
  );
}

export function ArticlePage({ id }: { id: string }) {
  const { t, lang } = useT();
  const man = useAsync(loadManifest, []);
  const mc = useAsync(loadManifestCourses, []);
  const ov = useAsync(() => loadCourseOverlays(lang), [lang]);
  const text = useAsync(() => loadArticle(id, lang), [id, lang]);
  const courseLinks = useMemo(() => {
    if (mc.state !== 'ready') return null;
    const index = buildArticleCourseIndex(mc.value.manifest.sources, mc.value.courses);
    return resolveArticleCourseLinks(id, index);
  }, [mc, id]);
  const back = { to: href.library(), label: t('lib.title') };
  if (man.state === 'loading' || text.state === 'loading') return <Page back={back}><Loading /></Page>;
  if (man.state === 'error') return <Page back={back}><ErrorBox message={man.message} offline={man.offline} onRetry={man.retry} /></Page>;
  const title = (text.state === 'ready' ? text.value.title : null) ?? man.value.sources.find((s) => s.library_book_id === id)?.title ?? id;
  if (text.state === 'error') return <Page back={back}><ErrorBox message={text.message} offline={text.offline} onRetry={text.retry} /></Page>;
  const articleLang = resolveArticleLang(text.value.translated);
  const langManifest = ov.state === 'ready' ? ov.value.langManifest : null;
  const overlays = ov.state === 'ready' ? ov.value.overlays : {};
  const primarySlug = courseLinks?.[0]?.courseSlug;
  const primaryCourse = primarySlug ? man.value.courses.find((c) => c.slug === primarySlug) : undefined;
  const articleBiome = primarySlug
    ? primaryCourse?.biome === 'jungle' || primarySlug === 'veterinary'
      ? 'jungle'
      : primaryCourse?.biome === 'savanna' || primarySlug === 'slonovedenie'
        ? 'savanna'
        : 'archive'
    : 'archive';

  return (
    <Page back={back}>
      <div className="article-page" data-article-biome={articleBiome} data-testid="article-page">
        <header className="article-header">
          <h1 className="article-title">{title}</h1>
        </header>
        {courseLinks !== null && (
          courseLinks.length > 0 ? (
            <aside className="article-usage" aria-label={t('article.usedInHeading')} data-testid="article-usage">
              <h2 className="article-usage-head">{t('article.usedInHeading')}</h2>
              <ul className="article-usage-list">
                {courseLinks.map((link) => {
                  const cm = locCourseMeta({ id: link.courseId, title: link.courseTitle }, langManifest);
                  const courseOvr = overlays[link.courseSlug] ?? null;
                  const ut = locUnitTitle({ id: link.unitId, title: link.unitTitle }, courseOvr);
                  const cleanUnitTitle = stripStagePrefix(ut.text);
                  const ruCourse = lang !== 'ru' && !cm.translated;
                  const ruUnit = lang !== 'ru' && !ut.translated;
                  const lessonChips = pickSecondaryLessonChips(link.lessons);
                  return (
                    <li key={`${link.courseSlug}:${link.unitId}`} className="article-usage-item">
                      <a
                        className="article-usage-link"
                        href={href.guide(link.courseSlug, link.unitId)}
                        data-testid="article-guide-link"
                      >
                        <span className="article-usage-main">
                          <span className="article-usage-kicker">
                            <span {...(ruCourse ? { lang: 'ru' } : {})}>{cm.text.title}</span>
                            {' · '}
                            {t('article.usedInSection', { n: link.unitIndex + 1 })}
                          </span>
                          <span className="article-usage-title" {...(ruUnit ? { lang: 'ru' } : {})}>
                            {cleanUnitTitle}
                          </span>
                        </span>
                        <span className="article-usage-cta">
                          <span>{t('article.openGuidebook')}</span>
                          <span aria-hidden="true">→</span>
                        </span>
                      </a>
                      {lessonChips.length > 0 && (
                        <div className="article-lesson-chips">
                          {lessonChips.map((lsn) => {
                            const locLsn = courseOvr?.lessons[lsn.id];
                            const lsnTitle = locLsn?.text.title ?? lsn.title;
                            const ruLsn = lang !== 'ru' && !locLsn;
                            return (
                              <a
                                key={lsn.id}
                                className="article-lesson-chip"
                                href={href.lesson(link.courseSlug, lsn.id)}
                                {...(ruLsn ? { lang: 'ru' } : {})}
                              >
                                {lsnTitle}
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </aside>
          ) : (
            <aside className="article-usage article-usage-standalone" data-testid="article-usage-standalone">
              <h2 className="article-usage-head">{t('article.standaloneHeading')}</h2>
              <p className="article-usage-standalone-text">{t('article.standaloneText')}</p>
            </aside>
          )
        )}
        <div className="article-sheet">
          <ArticleBody key={`${id}:${lang}`} source={text.value.text} notesTitle={t('article.notes')} lang={articleLang} />
        </div>
      </div>
    </Page>
  );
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
      return { e, term: it?.text.term ?? e.term, definition: it?.text.definition ?? e.definition, tr: !!it };
    }).sort((a, b) => a.term.localeCompare(b.term, lang)).filter((x) => !q.trim() || `${x.term} ${x.definition}`.toLowerCase().includes(q.trim().toLowerCase()));
  }, [g, go, q, lang]);
  if (g.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (g.state === 'error') return <Page><ErrorBox message={g.message} offline={g.offline} onRetry={g.retry} /></Page>;
  const sources = new Map((man.state === 'ready' ? man.value.sources : []).map((s) => [s.id, s]));
  return (
    <Page title={t('glossary.title')} hideTitleOn="all">
      <div className="archive-page">
        <header className="archive-head" aria-hidden="true">
          <span className="archive-head-title">{t('glossary.title')}</span>
        </header>
        <LibTabs active="glossary" />
        <input className="search" type="search" placeholder={t('glossary.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('glossary.search')} />
        <p className="small mut archive-count">{t('glossary.count', { n: view.length })}</p>
        <div className="cards-grid">
          {view.map(({ e, term, definition, tr }) => (
            <div key={e.id} className="term" {...(lang !== 'ru' && !tr ? { lang: 'ru' } : {})}>
              <div className="row tight"><b>{term}</b></div>
              <div className="term-def">{definition}</div>
              <div className="small mut term-sources" lang={undefined}>{e.source_ids.map((id, i) => <span key={id}>{i > 0 && ', '}<SourceLink id={id} source={sources.get(id)} /></span>)}</div>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}

export function About() {
  const { t } = useT();
  const man = useAsync(loadManifest, []);
  const back = { to: href.settings, label: t('tab.settings') };
  if (man.state === 'loading') return <Page back={back}><Loading /></Page>;
  if (man.state === 'error') return <Page back={back}><ErrorBox message={man.message} offline={man.offline} onRetry={man.retry} /></Page>;
  const s = man.value.stats;
  const articleCount = groupLibraryArticles(man.value, {}).all.length;
  const termCount = s.terms.draft + s.terms.editorial + s.terms.expert;
  const rows = [
    { label: t('about.row.courses'), value: s.courses },
    { label: t('about.row.units'), value: s.units },
    { label: t('about.row.lessons'), value: s.lessons },
    { label: t('about.row.articles'), value: articleCount },
    { label: t('about.row.terms'), value: termCount },
    { label: t('about.row.sources'), value: s.sources },
  ];
  return (
    <Page title={t('about.title')} back={back}>
      <div className="archive-page about-sources" data-testid="about-sources">
        <p className="about-lead">{t('about.intro')}</p>
        <section className="settings-card about-stats-card" aria-labelledby="about-stats-h">
          <h2 id="about-stats-h">{t('about.now')}</h2>
          {rows.map((r) => (
            <div key={r.label} className="settings-metarow">
              <span>{r.label}</span>
              <span className="about-stat-val tabnum">{r.value}</span>
            </div>
          ))}
        </section>
        <div className="about-actions">
          <a className="btn about-cta" href={href.allSources}>{t('about.openSources', { n: s.sources })}</a>
          <a className="btn alt about-cta" href={href.library()}>{t('about.openLibrary')}</a>
        </div>
        <p className="small mut about-note">{t('about.storage')}</p>
      </div>
    </Page>
  );
}

/** Страница повторения ошибок (#/review). */
export function ReviewPage() {
  const { t } = useT();
  return (
    <Page title={t('review.title')} back={{ to: href.home, label: t('tab.path') }} wide>
      <Suspense fallback={<Loading />}>
        <LazyReviewBlock />
      </Suspense>
    </Page>
  );
}

