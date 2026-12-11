import { ArticleBody } from './article';
import { LottieScene } from './LottieScene';
import { useEffect, useMemo, useState } from 'react';
import type { GlossaryEntry, SiteCourse, SiteSource } from '../content-model/siteData';
import { loadArticle, loadArticleTitles, loadCourse, loadGlossary, loadIdMap, loadShown, loadLangCourse, loadLangGlossary, loadLangManifest, loadManifest, useAsync } from './data';
import { openCourses } from './header';
import { useT, type Key } from './i18n';
import { href } from './logic';
import { IconLock } from './icons';
import { displayLessonTitle, locCourseMeta, locExercise } from './localize';
import { getProgress, updateProgress, useProgress } from './state';
import { LEGACY_PROGRESS_KEY, articleOpen, dueForReview, migrateLegacy, mistakeCount } from './store';
import { ErrorBox, LibTabs, Loading, Page, SourceLink, StatusBadge, TransBadge } from './ui';
export { GuidebookPage, PathPage, Profile } from './Path';

const lessonsOf = (c: SiteCourse) => c.units.flatMap((u) => u.lessons);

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

/** Статьи библиотеки по курсам: курс раскрывается тут же, у закрытой статьи видно, что пройти. */
export function Library({ source, all }: { source?: string; all?: boolean }) {
  return source || all ? <AllSources source={source} /> : <Articles />;
}

function Articles() {
  const { t, lang } = useT();
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const en = useAsync(() => loadArticleTitles(lang), [lang]);
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const m = man.value;
  const meta = (slug: string) => {
    const c = m.courses.find((x) => x.slug === slug);
    return c ? locCourseMeta(c, lm.state === 'ready' ? lm.value : null) : { text: { title: slug }, translated: false };
  };
  const articles = m.sources.flatMap((s) => {
    const id = s.library_book_id;
    if (!id) return [];
    const sec = m.legacyBooks[id];
    const tr = en.state === 'ready' ? en.value[id] : undefined;
    return [{ id, title: tr || s.title, titleLang: tr ? 'en' : 'ru', sec, course: sec?.course ?? id.split('/')[0]!, open: articleOpen(sec, p) }];
  });
  const groups = m.courses.map((c) => ({ slug: c.slug, list: articles.filter((a) => a.course === c.slug).sort((a, b) => (a.sec?.n ?? 0) - (b.sec?.n ?? 0)) })).filter((g) => g.list.length);
  return (
    <Page title={t('lib.title')} hideTitleOn="all">
      <LibTabs active="articles" />
      <p className="mut">{t('lib.intro')}</p>
      {groups.map((g) => {
        const cm = meta(g.slug);
        const ru = lang !== 'ru' && !cm.translated;
        return (
          <details key={g.slug} className="libgroup">
            <summary><span {...(ru ? { lang: 'ru' } : {})}>{cm.text.title}</span><span className="mut small tabnum">{t('lib.openCount', { n: g.list.filter((a) => a.open).length, total: g.list.length })}</span></summary>
            {g.list.map((a) => a.open ? (
              <a key={a.id} className="libitem" href={href.book(a.id)}><span lang={a.titleLang}>{a.title}</span><span aria-hidden="true">›</span></a>
            ) : (
              <details key={a.id} className="liblocked">
                <summary className="libitem"><span lang={a.titleLang}>{a.title}</span><IconLock size={18} /></summary>
                <ArticleLock section={a.sec!} course={cm.text.title} shut={!openCourses(m.courses, p).has(a.sec!.course)} />
              </details>
            ))}
          </details>
        );
      })}
      <p className="center"><a className="small" href={href.allSources}>{t('lib.allSources', { n: m.sources.length })}</a></p>
    </Page>
  );
}

function ArticleLock({ section, course, shut }: { section: { course: string; unit: string; n: number }; course: string; shut: boolean }) {
  const { t } = useT();
  return (
    <div className="lockbox">
      <p>{t('article.locked', { n: section.n, course })}</p>
      {shut ? <p className="small mut">{t('modules.locked')}</p> : <a className="btn" href={href.course(section.course, section.unit)}>{t('article.toSection')}</a>}
    </div>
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
  if (man.state === 'error') return <Page back={back}><ErrorBox message={man.message} /></Page>;
  const ql = q.trim().toLowerCase();
  const match = (s: SiteSource) => !ql || `${s.title} ${(s.authors ?? []).join(' ')} ${s.year ?? ''} ${s.library_book_id ?? ''}`.toLowerCase().includes(ql);
  const visible = man.value.sources.filter(match);
  const card = (s: SiteSource) => {
    const title = s.citation ?? s.title;
    const url = s.url ?? (s.doi ? `https://doi.org/${s.doi}` : undefined);
    return (
      <article key={s.id} id={s.id} className={`src${source === s.id ? ' hl' : ''}`}>
        <h3 lang={s.library_book_id ? 'ru' : undefined}>{s.library_book_id ? <a href={href.book(s.library_book_id)}>{title}</a> : url ? <a href={url} target="_blank" rel="noreferrer">{title}</a> : title}</h3>
      </article>
    );
  };
  return (
    <Page title={t('lib.sourcesTitle')} back={back}>
      <input className="search" type="search" placeholder={t('lib.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('lib.search')} />
      <p className="small mut">{t('lib.shown', { n: visible.length })}</p>
      {visible.length === 0 && <div className="state"><LottieScene src="anim/thinking.json" size={220} />{t('lib.none')}</div>}
      <div className="cards-grid">{visible.map(card)}</div>
    </Page>
  );
}

export function ArticlePage({ id }: { id: string }) {
  const { t, lang } = useT();
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const text = useAsync(() => loadArticle(id, lang), [id, lang]);
  const back = { to: href.library(), label: t('lib.title') };
  if (man.state === 'loading' || text.state === 'loading') return <Page back={back}><Loading /></Page>;
  if (man.state === 'error') return <Page back={back}><ErrorBox message={man.message} /></Page>;
  const title = (text.state === 'ready' ? text.value.title : null) ?? man.value.sources.find((s) => s.library_book_id === id)?.title ?? id;
  const section = man.value.legacyBooks[id];
  if (!articleOpen(section, p)) {
    const c = man.value.courses.find((x) => x.slug === section!.course)!;
    return (
      <Page title={title} back={back}>
        <ArticleLock section={section!} course={locCourseMeta(c, lm.state === 'ready' ? lm.value : null).text.title} shut={!openCourses(man.value.courses, p).has(c.slug)} />
      </Page>
    );
  }
  if (text.state === 'error') return <Page back={back}><ErrorBox message={text.message} /></Page>;
  return (
    <Page title={title} back={back}>
      <p><StatusBadge status="draft" /> <span className="mut small">{t(lang === 'en' && !text.value.translated ? 'article.draftRu' : 'article.draft')}</span></p>
      <div lang={text.value.translated ? 'en' : 'ru'}><ArticleBody key={`${id}:${lang}`} source={text.value.text} notesTitle={t('article.notes')} /></div>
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
      return { e, term: it?.text.term ?? e.term, definition: it?.text.definition ?? e.definition, tr: !!it, tstatus: it?.status };
    }).sort((a, b) => a.term.localeCompare(b.term, lang)).filter((x) => !q.trim() || `${x.term} ${x.definition}`.toLowerCase().includes(q.trim().toLowerCase()));
  }, [g, go, q, lang]);
  if (g.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (g.state === 'error') return <Page><ErrorBox message={g.message} /></Page>;
  const sources = new Map((man.state === 'ready' ? man.value.sources : []).map((s) => [s.id, s]));
  return (
    <Page title={t('glossary.title')} hideTitleOn="all">
      <LibTabs active="glossary" />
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
    <Page title={t('about.title')} back={{ to: href.profile, label: t('tab.profile') }}>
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

export function ReviewPage() {
  const { t, tp, lang } = useT();
  const p = useProgress();
  const shown = useAsync(loadShown, []);
  const due = dueForReview(p).filter((id) => shown.state === 'ready' && shown.value.has(id));
  const slugs = [...new Set(due.map((id) => p.ex[id]?.c).filter(Boolean))];
  const courses = useAsync(async () => Promise.all(slugs.map(async (s) => ({ c: await loadCourse(s), ov: await loadLangCourse(lang, s) }))), [slugs.join('|'), lang]);

  if (shown.state === 'loading' || courses.state === 'loading') {
    return <Page title={t('review.title')}><Loading /></Page>;
  }
  if (shown.state === 'error') return <Page title={t('review.title')}><ErrorBox message={shown.message} /></Page>;
  if (courses.state === 'error') return <Page title={t('review.title')}><ErrorBox message={courses.message} /></Page>;

  const info = new Map<string, { course: string; lesson: string; lessonTitle: string; title: string; ru: boolean }>();
  for (const { c, ov } of courses.value) {
    for (const u of c.units) {
      for (const l of u.lessons) {
        const lti = displayLessonTitle(l, ov, Math.max(0, u.lessons.findIndex((x) => x.id === l.id)), lang, t).text;
        for (const e of l.exercises) {
          const le = locExercise(e, ov);
          info.set(e.id, {
            course: c.slug,
            lesson: l.id,
            lessonTitle: lti,
            title: le.text.kind === 'choice' ? le.text.prompt : le.text.title,
            ru: lang !== 'ru' && !le.translated,
          });
        }
      }
    }
  }

  const known = due.filter((id) => info.has(id));
  const sessionCount = Math.min(known.length, 10);
  const totalMistakes = mistakeCount(p, shown.state === 'ready' ? shown.value : undefined);

  const exEntries = Object.entries(p.ex);
  const totalTracked = exEntries.length;
  const totalAttempts = exEntries.reduce((acc, [, r]) => acc + r.n, 0);
  const totalCorrect = exEntries.reduce((acc, [, r]) => acc + r.ok, 0);
  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 100;

  const hardest = exEntries
    .filter(([, r]) => !r.last || r.ok < r.n)
    .sort((a, b) => (b[1].n - b[1].ok) - (a[1].n - a[1].ok))
    .slice(0, 5);

  const row = (id: string) => {
    const i = info.get(id);
    if (!i) return null;
    const rec = p.ex[id];
    return (
      <a key={id} className="rv" href={href.lesson(i.course, i.lesson)}>
        <span className={`dot ${rec?.last ? 'w' : 'e'}`} aria-label={rec?.last ? t('review.refresh') : t('review.mistake')} />
        <span>
          <b {...(i.ru ? { lang: 'ru' } : {})}>{i.title}</b>
          <span className="small mut"> — {i.lessonTitle} ({t('review.boxLabel', { n: rec?.box ?? 0 })})</span>
        </span>
      </a>
    );
  };

  return (
    <Page title={t('review.title')} hideTitleOn="all">
      <div className="eyebrow">{t('review.pageEyebrow')}</div>
      <h1 className="h1 mt-2">{t('review.title')}</h1>
      <p className="lead mt-2 max-w-[600px]">{t('review.intro')}</p>

      <div className="card p-5 mt-6 grid gap-3 sm:grid-cols-3">
        <div>
          <div className="eyebrow">{t('review.dueQueue')}</div>
          <div className="serif text-[28px] font-semibold mt-1 num" style={{ color: 'var(--terra)' }}>{known.length}</div>
          <div className="small mut mt-1">{tp('pending', known.length)}</div>
        </div>
        <div>
          <div className="eyebrow">{t('review.mistakesInMemory')}</div>
          <div className="serif text-[28px] font-semibold mt-1 num">{totalMistakes}</div>
          <div className="small mut mt-1">{t('review.totalOnReview')}</div>
        </div>
        <div>
          <div className="eyebrow">{t('review.accuracy')}</div>
          <div className="serif text-[28px] font-semibold mt-1 num" style={{ color: 'var(--sage)' }}>{accuracy}%</div>
          <div className="small mut mt-1">{t('review.attemptsCount', { n: totalAttempts })}</div>
        </div>
      </div>

      {known.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-3">
          <a className="btn primary" href={href.reviewSession}>
            {t('review.startBtn', { n: sessionCount })}
          </a>
        </div>
      )}

      <section className="mt-10">
        <h2 className="h2 mb-3">{t('review.queueTitle')}</h2>
        {known.length === 0 ? (
          <div className="state">{t('review.empty')}</div>
        ) : (
          <div className="cards-grid">
            {known.map(row)}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="h2 mb-3">{t('review.statsSectionTitle')}</h2>
        <div className="card p-5 grid gap-4">
          <div className="grid sm:grid-cols-2 gap-4 text-[14.5px]">
            <div><strong>{t('review.totalTracked', { n: totalTracked })}</strong></div>
            <div><strong>{t('review.totalAttempts', { n: totalAttempts, correct: totalCorrect })}</strong></div>
          </div>
          <p className="small mut m-0">
            {t('review.rulesHint')}
          </p>
          {hardest.length > 0 && (
            <div>
              <div className="font-semibold text-[14.5px] mb-2">{t('review.needsAttention')}</div>
              <div className="grid gap-2">
                {hardest.map(([id, r]) => {
                  const it = info.get(id);
                  return (
                    <div key={id} className="card-soft p-3 text-[14px] flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium">{it?.title ?? id}</div>
                        <div className="small mut">{it?.lessonTitle ?? r.c}</div>
                      </div>
                      <div className="num small text-right shrink-0">
                        {t('review.errorsCount', { n: r.n - r.ok, total: r.n })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}


