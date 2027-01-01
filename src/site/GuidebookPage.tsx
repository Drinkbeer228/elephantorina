import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { CourseOverlay, SiteCourse, SiteSource, SiteUnit } from '../content-model/siteData';
import type { Term } from '../content-model/types';
import { loadCourse, loadEnArticleIndex, loadLangCourse, loadLangManifest, loadManifest, useAsync } from './data';
import { resolveUnitContentLinks, sourceOptionalSummary } from './contentLinks';
import {
  buildGuideTabs,
  initialOpenLessonIds,
  nextGuideTabByKey,
  resolveActiveGuideTab,
  toggleLessonAccordion,
  type GuideTabId,
} from './guidebookNav';
import { useT } from './i18n';
import { IconArrowLeft, IconBook } from './icons';
import { ImageLightbox } from './ImageLightbox';
import { displayLessonTitle, locCourseMeta, locLesson, locTerm, locUnitTitle, stripStagePrefix } from './localize';
import { href } from './logic';
import { Markup } from './md';
import { ErrorBox, Loading, Page } from './ui';

interface GuideLessonNote {
  id: string;
  title: string;
  cards: ReturnType<typeof locLesson>['text']['cards'];
  cardsTranslated: boolean;
}

function PlainSourcesBlock({
  sources,
  collapsible,
}: {
  sources: SiteSource[];
  collapsible: boolean;
}) {
  const { t } = useT();
  const list = (
    <div className="guide-source-list">
      {sources.map((s) => {
        const external = s.url && /^https?:/.test(s.url) ? s.url : s.doi ? `https://doi.org/${s.doi}` : undefined;
        const authorText = s.authors?.length ? s.authors.join(', ') : undefined;
        const metaParts = [
          authorText,
          s.year ? String(s.year) : undefined,
          t(`lib.kind.${s.kind}` as const),
          t(`lib.bib.${s.bibliography_status}` as const),
        ].filter(Boolean);
        const citation = sourceOptionalSummary(s);
        const checkedNote =
          s.bibliography_status === 'verified' && s.checked_via && s.checked_at
            ? t('lib.checkedVia', { via: s.checked_via, date: s.checked_at })
            : !citation && s.discipline
              ? s.discipline
              : undefined;
        return (
          <article key={s.id} className="guide-source-card" data-source-id={s.id}>
            <h3 className="guide-src-title" title={s.title}>{s.title}</h3>
            <p className="guide-src-meta">{metaParts.join(' · ')}</p>
            {citation && <p className="guide-src-cite" title={citation}>{citation}</p>}
            {checkedNote && <p className="guide-src-check">{checkedNote}</p>}
            {external && (
              <div className="guide-src-actions">
                <a
                  className="guide-btn-sec guide-src-btn"
                  href={external}
                  target="_blank"
                  rel="noreferrer"
                  title={s.doi ? `DOI: ${s.doi}` : external}
                >
                  {s.doi ? `DOI: ${s.doi}` : t('lib.read')}
                </a>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );

  if (collapsible) {
    return (
      <details className="guide-sources-details" data-testid="guide-sources-details">
        <summary className="guide-sources-summary">
          <span className="guide-sources-summary-label">{t('guide.otherSources')}</span>
          <span className="guide-sources-count tabnum">{sources.length}</span>
        </summary>
        <div className="guide-sources-body">
          {list}
        </div>
      </details>
    );
  }

  return (
    <section className="guide-section guide-library" id="guide-library" data-testid="guide-library">
      <h2 className="guide-sec">{t('guide.sourcesHeading')}</h2>
      {list}
    </section>
  );
}

function GuidebookUnitContent({
  course,
  unit,
  unitIndex,
  courseTitle,
  courseTranslated,
  ov,
  enTitles,
  sources,
}: {
  course: SiteCourse;
  unit: SiteUnit;
  unitIndex: number;
  courseTitle: string;
  courseTranslated: boolean;
  ov: CourseOverlay | null;
  enTitles: Record<string, string>;
  sources: SiteSource[];
}) {
  const { t, lang } = useT();
  const baseId = useId();
  const tabRefs = useRef<Partial<Record<GuideTabId, HTMLButtonElement | null>>>({});

  const ut = locUnitTitle(unit, ov);
  const cleanUnitTitle = stripStagePrefix(ut.text);
  const { articles: unitArticles, plainSources } = resolveUnitContentLinks(unit, sources);
  const guideBiome = course.biome === 'jungle' || course.slug === 'veterinary' ? 'jungle' : 'savanna';

  const seenTerms = new Set<string>();
  const terms: Term[] = [];
  for (const l of unit.lessons) {
    for (const tm of l.terms) {
      if (!seenTerms.has(tm.id)) {
        seenTerms.add(tm.id);
        terms.push(tm);
      }
    }
  }

  const lessonNotes: GuideLessonNote[] = unit.lessons
    .map((l, li) => {
      const loc = locLesson(l, ov);
      const title = displayLessonTitle(l, ov, li, lang, t).text;
      return {
        id: l.id,
        title,
        cards: loc.text.cards,
        cardsTranslated: loc.cardsTranslated,
      };
    })
    .filter((l) => l.cards.length > 0);

  const totalCards = lessonNotes.reduce((sum, ln) => sum + ln.cards.length, 0);
  const tabs = buildGuideTabs({
    cardsCount: totalCards,
    articlesCount: unitArticles.length,
    termsCount: terms.length,
  });

  const [selectedTab, setSelectedTab] = useState<GuideTabId | null>(() => resolveActiveGuideTab(tabs, null));
  const [openLessons, setOpenLessons] = useState<Set<string>>(() =>
    initialOpenLessonIds(lessonNotes.map((ln) => ln.id)),
  );
  const [lightbox, setLightbox] = useState<{ src: string; caption: string; trigger: HTMLElement | null; lang?: string } | null>(null);

  const activeTab = resolveActiveGuideTab(tabs, selectedTab);

  const tabLabel = (id: GuideTabId): string => {
    if (id === 'cards') return t('guide.tabCards');
    if (id === 'articles') return t('guide.tabArticles');
    return t('guide.tabTerms');
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentId: GuideTabId) => {
    const nextId = nextGuideTabByKey(tabs, currentId, e.key);
    if (!nextId) return;
    e.preventDefault();
    setSelectedTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const tabId = (id: GuideTabId) => `${baseId}-tab-${id}`;
  const panelId = (id: GuideTabId) => `${baseId}-panel-${id}`;

  return (
    <Page wide>
      <div
        className="guide-page"
        data-testid="guide-page"
        data-course-slug={course.slug}
        data-unit-id={unit.id}
        data-guide-biome={guideBiome}
      >
        <div className="guide-shell">
          <header className="guide-head">
            <a
              className="guide-head-back"
              href={href.course(course.slug, unit.id)}
              aria-label={t('guide.back')}
              title={t('guide.back')}
              data-testid="guide-back"
            >
              <IconArrowLeft size={20} />
            </a>
            <div className="guide-head-center">
              <span className="guide-head-kicker">
                <span className="guide-head-course" {...(lang !== 'ru' && !courseTranslated ? { lang: 'ru' } : {})}>
                  {courseTitle}
                </span>
                <span className="guide-head-sep" aria-hidden="true">·</span>
                <span className="guide-head-sec">{t('path.section', { n: unitIndex + 1 })}</span>
              </span>
              <h1 className="guide-head-title" {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}>
                {cleanUnitTitle}
              </h1>
            </div>
            <span className="guide-head-spacer" aria-hidden="true" />
          </header>

          <div className="guide-body">
            {tabs.length > 0 && (
              <div
                className="guide-tabs"
                role="tablist"
                aria-label={t('guide.tabsAria')}
                data-testid="guide-tabs"
              >
                {tabs.map((tab) => {
                  const isOn = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => { tabRefs.current[tab.id] = el; }}
                      type="button"
                      role="tab"
                      id={tabId(tab.id)}
                      aria-selected={isOn}
                      aria-controls={panelId(tab.id)}
                      tabIndex={isOn ? 0 : -1}
                      className={`guide-tab${isOn ? ' on' : ''}`}
                      data-guide-tab={tab.id}
                      onClick={() => setSelectedTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, tab.id)}
                    >
                      <span className="guide-tab-label">{tabLabel(tab.id)}</span>
                      <span className="guide-tab-count tabnum">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {lang !== 'ru' && !ov && <p className="guide-fallback">{t('fallback.note')}</p>}

            {activeTab === 'cards' && lessonNotes.length > 0 && (
              <section
                id={panelId('cards')}
                role="tabpanel"
                aria-labelledby={tabId('cards')}
                className="guide-section guide-tabpanel"
                data-testid="guide-panel-cards"
              >
                <div className="guide-lessons">
                  {lessonNotes.map((ln) => {
                    const ruCards = lang !== 'ru' && !ln.cardsTranslated;
                    const isOpen = openLessons.has(ln.id);
                    const lessonPanelId = `${baseId}-lesson-${ln.id}`;
                    return (
                      <div key={ln.id} className={`guide-lesson${isOpen ? ' is-open' : ''}`} data-lesson-id={ln.id}>
                        <h2 className="guide-lesson-heading">
                          <button
                            type="button"
                            className="guide-lesson-toggle"
                            aria-expanded={isOpen}
                            aria-controls={lessonPanelId}
                            onClick={() => setOpenLessons((prev) => toggleLessonAccordion(prev, ln.id))}
                            data-testid="guide-lesson-toggle"
                          >
                            <span className="guide-lesson-chev" aria-hidden="true">▸</span>
                            <span className="guide-lesson-title">{ln.title}</span>
                            <span className="guide-lesson-count tabnum">{ln.cards.length}</span>
                          </button>
                        </h2>
                        {isOpen && (
                          <div id={lessonPanelId} className="guide-lesson-panel" {...(ruCards ? { lang: 'ru' } : {})}>
                            <div className="guide-cards">
                              {ln.cards.map((card, ci) => (
                                <article key={ci} className="guide-note">
                                  <h4>{card.heading}</h4>
                                  <Markup text={card.body} />
                                  {card.images && card.images.length > 0 && (
                                    <div className="cardpics-wrap">
                                      <div className="cardpics">
                                        {card.images.map((pic) => {
                                          const src = `${import.meta.env.BASE_URL}${pic.file}`;
                                          return (
                                            <figure key={pic.file}>
                                              <button
                                                type="button"
                                                className="cardpic-btn"
                                                data-testid="cardpic-trigger"
                                                aria-label={t('lesson.zoomImage', { caption: pic.caption })}
                                                onClick={(e) => setLightbox({ src, caption: pic.caption, trigger: e.currentTarget, lang: ruCards ? 'ru' : undefined })}
                                              >
                                                <img src={src} alt={pic.caption} loading="lazy" decoding="async" />
                                                <span className="cardpic-zoom-hint" aria-hidden="true">⤢</span>
                                              </button>
                                              <figcaption>{pic.caption}</figcaption>
                                            </figure>
                                          );
                                        })}
                                      </div>
                                      <p className="cardpics-note">{t('lesson.aiDrawings')}</p>
                                    </div>
                                  )}
                                </article>
                              ))}
                            </div>
                            <div className="guide-lesson-foot">
                              <a className="guide-lesson-open" href={href.lesson(course.slug, ln.id)}>
                                <span>{t('guide.openLesson')}</span>
                                <span aria-hidden="true">→</span>
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {activeTab === 'articles' && unitArticles.length > 0 && (
              <div
                id={panelId('articles')}
                role="tabpanel"
                aria-labelledby={tabId('articles')}
                className="guide-tabpanel guide-articles-panel"
                data-testid="guide-panel-articles"
              >
                <section className="guide-section guide-articles" id="guide-articles" data-testid="guide-articles">
                  <h2 className="guide-sec">{t('guide.articlesHeading')}</h2>
                  <p className="guide-lib-sub">{t('guide.articlesSub')}</p>
                  <div className="guide-article-list">
                    {unitArticles.map((s) => {
                      const bookId = s.library_book_id!;
                      const enTitle = enTitles[bookId];
                      const hasEn = Boolean(enTitle);
                      const displayTitle = lang === 'en' && enTitle ? enTitle : s.title;
                      const ruTitle = lang !== 'ru' && !enTitle;
                      const summary = sourceOptionalSummary(s);
                      return (
                        <a
                          key={bookId}
                          className="guide-article-card"
                          href={href.book(bookId)}
                          data-book-id={bookId}
                          data-testid="guide-article-card"
                        >
                          <span className="guide-article-ico" aria-hidden="true">
                            <IconBook size={18} />
                          </span>
                          <span className="guide-article-body">
                            <span className="guide-article-title" {...(ruTitle ? { lang: 'ru' } : {})}>
                              {displayTitle}
                            </span>
                            {summary && <span className="guide-article-desc">{summary}</span>}
                          </span>
                          <span className="guide-article-aside">
                            <span className="guide-article-lang" data-lang-badge={hasEn ? 'ru-en' : 'ru'}>
                              {hasEn ? t('guide.langRuEn') : t('guide.langRu')}
                            </span>
                            <span className="guide-article-chev" aria-hidden="true">→</span>
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </section>

                {plainSources.length > 0 && (
                  <PlainSourcesBlock sources={plainSources} collapsible />
                )}
              </div>
            )}

            {activeTab === 'terms' && terms.length > 0 && (
              <section
                id={panelId('terms')}
                role="tabpanel"
                aria-labelledby={tabId('terms')}
                className="guide-section guide-tabpanel"
                data-testid="guide-panel-terms"
              >
                <div className="guide-terms">
                  {terms.map((tm) => {
                    const lt = locTerm(tm, ov);
                    const ruTerm = lang !== 'ru' && !lt.translated;
                    return (
                      <article key={tm.id} className="guide-bubble" {...(ruTerm ? { lang: 'ru' } : {})}>
                        <span className="guide-bubble-ico" aria-hidden="true"><IconBook size={17} /></span>
                        <div className="guide-bubble-body">
                          <span className="guide-term">{lt.text.term}</span>
                          <p className="guide-def">{lt.text.definition}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {tabs.length === 0 && (
              <p className="guide-empty">{t('guide.empty')}</p>
            )}

            {unitArticles.length === 0 && plainSources.length > 0 && (
              <PlainSourcesBlock sources={plainSources} collapsible />
            )}

            <div className="guide-foot">
              <a className="guide-btn-pri" href={href.course(course.slug, unit.id)} data-testid="guide-open-unit">
                {t('guide.openUnit')}
              </a>
              <a className="guide-btn-sec" href={href.library()}>
                {t('guide.allLibrary')}
              </a>
            </div>
          </div>
        </div>
      </div>
      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          caption={lightbox.caption}
          triggerEl={lightbox.trigger}
          lang={lightbox.lang}
          onClose={() => setLightbox(null)}
        />
      )}
    </Page>
  );
}

export function GuidebookPage({ courseSlug, unitId }: { courseSlug: string; unitId: string }) {
  const { t, lang } = useT();
  const man = useAsync(loadManifest, []);
  const c = useAsync(() => loadCourse(courseSlug), [courseSlug]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, courseSlug), [lang, courseSlug]);
  const enIdx = useAsync(loadEnArticleIndex, []);

  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page><ErrorBox message={c.message} offline={c.offline} onRetry={c.retry} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} offline={man.offline} onRetry={man.retry} /></Page>;

  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
  const enTitles = enIdx.state === 'ready' ? enIdx.value : {};
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);
  const ui = course.units.findIndex((u) => u.id === unitId);
  const unit = ui >= 0 ? course.units[ui] : undefined;

  if (!unit) {
    return (
      <Page back={{ to: href.course(course.slug), label: t('guide.back') }}>
        <div className="state err">{t('guide.notFound')}</div>
      </Page>
    );
  }

  return (
    <GuidebookUnitContent
      key={`${course.slug}/${unit.id}`}
      course={course}
      unit={unit}
      unitIndex={ui}
      courseTitle={cm.text.title}
      courseTranslated={cm.translated}
      ov={ov}
      enTitles={enTitles}
      sources={man.value.sources}
    />
  );
}
