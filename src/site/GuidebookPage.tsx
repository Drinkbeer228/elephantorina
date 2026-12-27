import { shownStatus } from '../content-model/status';
import type { Term } from '../content-model/types';
import { loadCourse, loadLangCourse, loadLangManifest, loadManifest, useAsync } from './data';
import { useT } from './i18n';
import { IconArrowLeft, IconBook, Mascot } from './icons';
import { displayLessonTitle, locCourseMeta, locLesson, locTerm, locUnitTitle, stripStagePrefix } from './localize';
import { href } from './logic';
import { Markup } from './md';
import { ErrorBox, Loading, Page, StatusBadge, TransBadge } from './ui';

export function GuidebookPage({ courseSlug, unitId }: { courseSlug: string; unitId: string }) {
  const { t, lang } = useT();
  const man = useAsync(loadManifest, []);
  const c = useAsync(() => loadCourse(courseSlug), [courseSlug]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, courseSlug), [lang, courseSlug]);
  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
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
  const ut = locUnitTitle(unit, ov);
  const cleanUnitTitle = stripStagePrefix(ut.text);
  const sources = new Map(man.value.sources.map((s) => [s.id, s]));
  const seenUnitSourceIds = new Set<string>();
  const unitSources = (unit.source_ids ?? []).flatMap((sid) => {
    if (seenUnitSourceIds.has(sid)) return [];
    seenUnitSourceIds.add(sid);
    const s = sources.get(sid);
    return s ? [s] : [];
  });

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
  const lessonNotes = unit.lessons
    .map((l, li) => {
      const loc = locLesson(l, ov);
      const title = displayLessonTitle(l, ov, li, lang, t).text;
      return {
        id: l.id,
        title,
        cards: loc.text.cards,
        cardsTranslated: loc.cardsTranslated,
        status: l.status,
        tstatus: loc.tstatus,
      };
    })
    .filter((l) => l.cards.length > 0);

  return (
    <Page wide>
      <div className="guide-page" data-testid="guide-page" data-course-slug={course.slug} data-unit-id={unit.id}>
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
              <span className="guide-head-kicker" {...(lang !== 'ru' && !cm.translated ? { lang: 'ru' } : {})}>
                {cm.text.title}
              </span>
              <h1 className="guide-head-title" {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}>
                {cleanUnitTitle}
              </h1>
            </div>
            <span className="guide-head-spacer" aria-hidden="true" />
          </header>

          <div className="guide-body">
            <div className="guide-hero">
              <div className="guide-mascot">
                <Mascot pose="explain" size={96} anim="enter" />
              </div>
              <div className="guide-hero-body">
                <p className="guide-hero-kicker">{t('guide.title', { n: ui + 1 })}</p>
                <p className="guide-sub">{t('guide.subtitle')}</p>
              </div>
            </div>

            {lang !== 'ru' && !ov && <p className="guide-fallback">{t('fallback.note')}</p>}

            {terms.length > 0 && (
              <section className="guide-section">
                <h2 className="guide-sec">{t('guide.termsHeading')}</h2>
                <div className="guide-terms">
                  {terms.map((tm) => {
                    const lt = locTerm(tm, ov);
                    const ruTerm = lang !== 'ru' && !lt.translated;
                    const st = shownStatus(tm.review);
                    return (
                      <article key={tm.id} className="guide-bubble" {...(ruTerm ? { lang: 'ru' } : {})}>
                        <span className="guide-bubble-ico" aria-hidden="true"><IconBook size={18} /></span>
                        <div className="guide-bubble-body">
                          <div className="guide-term-row">
                            <span className="guide-term">{lt.text.term}</span>
                            <span className="guide-term-status">{t(`status.${st}` as const)}</span>
                          </div>
                          <p className="guide-def">{lt.text.definition}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {lessonNotes.length > 0 && (
              <section className="guide-section">
                <h2 className="guide-sec">{t('guide.notesHeading')}</h2>
                <div className="guide-lessons">
                  {lessonNotes.map((ln) => {
                    const ruCards = lang !== 'ru' && !ln.cardsTranslated;
                    return (
                      <div key={ln.id} className="guide-lesson">
                        <div className="guide-lesson-head">
                          <h3><a href={href.lesson(course.slug, ln.id)}>{ln.title}</a></h3>
                          <div className="row tight">
                            <StatusBadge status={ln.status} small />
                            {ln.cardsTranslated && ln.tstatus && <TransBadge status={ln.tstatus} small />}
                          </div>
                        </div>
                        <div className="guide-cards" {...(ruCards ? { lang: 'ru' } : {})}>
                          {ln.cards.map((card, ci) => (
                            <article key={ci} className="guide-note">
                              <h4>{card.heading}</h4>
                              <Markup text={card.body} />
                              {card.images && card.images.length > 0 && (
                                <div className="cardpics-wrap">
                                  <div className="cardpics">
                                    {card.images.map((pic) => (
                                      <figure key={pic.file}>
                                        <img src={`${import.meta.env.BASE_URL}${pic.file}`} alt={pic.caption} width={800} height={597} />
                                        <figcaption>{pic.caption}</figcaption>
                                      </figure>
                                    ))}
                                  </div>
                                  <p className="cardpics-note">{t('lesson.aiDrawings')}</p>
                                </div>
                              )}
                            </article>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {terms.length === 0 && lessonNotes.length === 0 && (
              <p className="guide-empty">{t('guide.empty')}</p>
            )}

            <section className="guide-section guide-library" id="guide-library" data-testid="guide-library">
              <h2 className="guide-sec">{t('guide.libraryHeading')}</h2>
              <p className="guide-lib-sub">{t('guide.librarySub')}</p>
              {unitSources.length > 0 ? (
                <div className="guide-source-list">
                  {unitSources.map((s) => {
                    const external = s.url && /^https?:/.test(s.url) ? s.url : s.doi ? `https://doi.org/${s.doi}` : undefined;
                    const authorText = s.authors?.length ? s.authors.join(', ') : undefined;
                    const metaParts = [
                      authorText,
                      s.year ? String(s.year) : undefined,
                      t(`lib.kind.${s.kind}` as const),
                      t(`lib.bib.${s.bibliography_status}` as const),
                    ].filter(Boolean);
                    const citation = s.citation && s.citation.trim() !== s.title.trim() ? s.citation : undefined;
                    const checkedNote =
                      s.bibliography_status === 'verified' && s.checked_via && s.checked_at
                        ? t('lib.checkedVia', { via: s.checked_via, date: s.checked_at })
                        : !citation && s.discipline
                          ? s.discipline
                          : undefined;
                    return (
                      <article key={s.id} className="guide-source-card" data-source-id={s.id}>
                        <h3 className="guide-src-title" title={s.title} {...(lang !== 'ru' && s.library_book_id ? { lang: 'ru' } : {})}>{s.title}</h3>
                        <p className="guide-src-meta">{metaParts.join(' · ')}</p>
                        {citation && <p className="guide-src-cite" title={citation}>{citation}</p>}
                        {checkedNote && <p className="guide-src-check">{checkedNote}</p>}
                        {(s.library_book_id || external) && (
                          <div className="guide-src-actions">
                            {s.library_book_id && (
                              <a className="guide-btn-sec guide-src-btn" href={href.book(s.library_book_id)}>
                                {t('guide.openArticle')}
                              </a>
                            )}
                            {external && (
                              <a
                                className="guide-btn-sec guide-src-btn"
                                href={external}
                                target="_blank"
                                rel="noreferrer"
                                title={s.doi ? `DOI: ${s.doi}` : external}
                              >
                                {s.doi ? `DOI: ${s.doi}` : t('lib.read')}
                              </a>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="guide-lib-empty">{t('guide.libraryEmpty')}</p>
              )}
            </section>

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
    </Page>
  );
}
