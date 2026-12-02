import { useEffect, useMemo, useState } from 'react';
import type { GlossaryEntry, ManifestCourse, SiteCourse, SiteSource } from '../content-model/siteData';
import { loadCourse, loadGlossary, loadIdMap, loadLangCourse, loadLangGlossary, loadLangManifest, loadManifest, useAsync } from './data';
import { useT, type Key } from './i18n';
import { href } from './logic';
import { locCourseMeta, locExercise, locLesson, locTerm, locUnitTitle } from './localize';
import { getProgress, updateProgress, useProgress } from './state';
import { LEGACY_PROGRESS_KEY, dueForReview, migrateLegacy, mistakeCount, type Progress as P } from './store';
import { CountsBar, ErrorBox, Loading, Page, Progress, SourceLink, StatusBadge, TransBadge } from './ui';

const lessonsOf = (c: SiteCourse) => c.units.flatMap((u) => u.lessons);
const doneIn = (m: ManifestCourse, p: P) => m.lesson_ids.filter((id) => p.lessons[id]?.done).length;

export function Home() {
  const { t, tp, lang } = useT();
  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const p = useProgress();
  useLegacyMigration();
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const m = man.value;
  const ex = m.stats.exercises;
  const lmv = lm.state === 'ready' ? lm.value : null;
  const lastCourse = p.last ? m.courses.find((c) => c.slug === p.last!.course) : undefined;
  const total = ex.draft + ex.editorial + ex.expert;
  const cnt = (c: ManifestCourse) => c.exercises.draft + c.exercises.editorial + c.exercises.expert;
  return (
    <Page wide>
      <section className="hero">
        <h1>{t('brand')}</h1>
        <p>{t('home.lead')}</p>
        <div className="row">
          {p.last && lastCourse ? <a className="btn" href={href.lesson(p.last.course, p.last.lesson)}>{t('home.continue')}</a> : <a className="btn" href={href.course('who-is-the-elephant')}>{t('home.startPilot')}</a>}
          <a className="btn alt" href={href.review}>{mistakeCount(p) ? t('home.reviewN', { n: mistakeCount(p) }) : t('home.review')}</a>
        </div>
      </section>
      <section className="notice">
        <b>{t('home.notice.lead')}</b> {t('home.notice.body', { total, checked: ex.editorial + ex.expert, draft: ex.draft })} <a href={href.about}>{t('home.notice.link')}</a>
      </section>
      <h2>{t('home.courses')}</h2>
      <div className="grid">
        {m.courses.map((c) => {
          const loc = locCourseMeta(c, lmv);
          const ruText = lang !== 'ru' && !loc.translated;
          return (
            <a key={c.id} className="course" href={href.course(c.slug)}>
              <div className="ct" {...(ruText ? { lang: 'ru' } : {})}>{loc.text.title}</div>
              {loc.text.subtitle && <div className="mut small clamp" {...(ruText ? { lang: 'ru' } : {})}>{loc.text.subtitle}</div>}
              <div className="small">{t('home.counts', { units: c.units, unitsW: tp('unit', c.units), lessons: c.lessons, lessonsW: tp('lesson', c.lessons), ex: cnt(c), exW: tp('exercise', cnt(c)) })}</div>
              <CountsBar c={c.exercises} />
              <div className="small mut">{c.exercises.editorial + c.exercises.expert > 0 ? t('home.checked', { n: c.exercises.editorial + c.exercises.expert, total: cnt(c) }) : t('home.allDraft')}</div>
              {loc.translated && loc.tstatus && <div><TransBadge status={loc.tstatus} small /></div>}
              <Progress value={doneIn(c, p)} max={c.lessons} />
            </a>
          );
        })}
      </div>
      <h2>{t('home.more')}</h2>
      <div className="grid small-grid">
        <a className="course" href={href.library()}><div className="ct">{t('home.library.title')}</div><div className="small mut">{t('home.library.text', { n: m.stats.sources })}</div></a>
        <a className="course" href={href.glossary}><div className="ct">{t('home.glossary.title')}</div><div className="small mut">{t('home.glossary.text', { n: m.stats.terms.draft + m.stats.terms.editorial + m.stats.terms.expert })}</div></a>
        <a className="course" href={href.practice()}><div className="ct">{t('home.practice.title')}</div><div className="small mut">{t('home.practice.text')}</div></a>
      </div>
    </Page>
  );
}

/** Один раз переносит результаты старого приложения, если они есть в этом браузере. */
function useLegacyMigration() {
  useEffect(() => {
    const p = getProgress();
    if (p.migrated) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(LEGACY_PROGRESS_KEY); } catch { /* недоступно */ }
    if (!raw) { updateProgress((x) => ({ ...x, migrated: true })); return; }
    loadIdMap().then((m) => updateProgress((x) => migrateLegacy(x, raw, m.map, m.course).progress)).catch(() => undefined);
  }, []);
}

export function CoursePage({ slug, unit }: { slug: string; unit?: string }) {
  const { t, tp, lang } = useT();
  const c = useAsync(() => loadCourse(slug), [slug]);
  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, slug), [lang, slug]);
  const p = useProgress();
  useEffect(() => {
    if (c.state === 'ready' && unit) document.getElementById(unit)?.scrollIntoView({ block: 'start' });
  }, [c.state, unit]);
  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page back={{ to: href.home, label: t('back.courses') }}><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);
  const sources = new Map(man.value.sources.map((s) => [s.id, s]));
  const all = lessonsOf(course);
  const done = all.filter((l) => p.lessons[l.id]?.done).length;
  const nextLesson = all.find((l) => !p.lessons[l.id]?.done);
  const ruTitle = lang !== 'ru' && !cm.translated;
  return (
    <Page back={{ to: href.home, label: t('back.courses') }} wide>
      <div className="mut small">{t('course.label')}</div>
      <h1 {...(ruTitle ? { lang: 'ru' } : {})}>{cm.text.title}</h1>
      {cm.text.subtitle && <p className="mut" {...(ruTitle ? { lang: 'ru' } : {})}>{cm.text.subtitle}</p>}
      <div className="row"><StatusBadge status={course.status} />{cm.translated && cm.tstatus && <TransBadge status={cm.tstatus} />}<span className="small mut">{t('course.progress', { done, total: all.length })}</span></div>
      {lang !== 'ru' && !ov && <p className="mut small fallback">{t('fallback.note')}</p>}
      <Progress value={done} max={all.length} />
      {course.status === 'draft' && <div className="notice">{t('course.draftNotice')}</div>}
      {course.status !== 'draft' && <div className="notice good">{t(`status.hint.${course.status}` as const)}</div>}
      {nextLesson && <div className="row"><a className="btn" href={href.lesson(course.slug, nextLesson.id)}>{done ? t('course.continue') : t('course.start')}</a></div>}
      {course.units.map((u) => {
        const src = u.library_book_id ? sources.get(`src:elephantology/${u.library_book_id}`) : undefined;
        const ut = locUnitTitle(u, ov);
        const ruUnit = lang !== 'ru' && !ut.translated;
        return (
          <section key={u.id} id={u.id} className="unit">
            <div className="uh"><h2 {...(ruUnit ? { lang: 'ru' } : {})}>{ut.text}</h2>{src && <a className="small" href={href.library(src.id)}>{t('course.sourceLink')}</a>}</div>
            <div className="path">
              {u.lessons.map((l, i) => {
                const rec = p.lessons[l.id];
                const off = [0, 34, 0, -34][i % 4];
                const ll = locLesson(l, ov);
                const ruL = lang !== 'ru' && !ll.translated;
                const parts = [
                  l.cards.length ? `${l.cards.length} ${tp('card', l.cards.length)}` : '',
                  l.exercises.length ? `${l.exercises.length} ${tp('task', l.exercises.length)}` : '',
                  l.terms.length ? `${l.terms.length} ${tp('term', l.terms.length)}` : '',
                ].filter(Boolean);
                return (
                  <a key={l.id} className={`node${rec?.done ? ' done' : ''}`} style={{ marginLeft: off }} href={href.lesson(course.slug, l.id)}>
                    <span className="circ" aria-hidden>{rec?.done ? '✓' : (l.terms.length ? '🗂' : l.cards.length && !l.exercises.length ? '📖' : i + 1)}</span>
                    <span className="nt"><b {...(ruL ? { lang: 'ru' } : {})}>{ll.text.title}</b>
                      <span className="small mut">{parts.join(' · ')}{rec?.done ? ` · ${t('node.best', { n: rec.best })}` : ''}</span>
                      <span className="row tight"><StatusBadge status={l.status} small />{ll.translated && ll.tstatus && <TransBadge status={ll.tstatus} small />}</span></span>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </Page>
  );
}

export function Library({ source }: { source?: string }) {
  const { t } = useT();
  const man = useAsync(loadManifest, []);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (man.state === 'ready' && source) document.getElementById(source)?.scrollIntoView({ block: 'center' });
  }, [man.state, source]);
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const m = man.value;
  const ql = q.trim().toLowerCase();
  const match = (s: SiteSource) => !ql || `${s.title} ${(s.authors ?? []).join(' ')} ${s.year ?? ''} ${s.library_book_id ?? ''}`.toLowerCase().includes(ql);
  const checked = m.sources.filter((s) => s.bibliography_status === 'verified' && match(s));
  const articles = m.sources.filter((s) => s.bibliography_status !== 'verified' && match(s));
  const courseOf = new Map(m.courses.map((c) => [c.id, c]));
  const card = (s: SiteSource) => (
    <article key={s.id} id={s.id} className={`src${source === s.id ? ' hl' : ''}`}>
      <div className="row tight"><span className="tag">{t(`lib.kind.${s.kind}` as Key)}</span>
        <span className={`tag ${s.bibliography_status === 'verified' ? 'tg' : 'tw'}`}>{s.bibliography_status === 'verified' ? t('lib.bib.verified') : t('lib.bib.unverified')}</span>
        <span className="tag">{t(`lib.rights.${s.rights}` as Key)}</span></div>
      <h3 lang={s.library_book_id ? 'ru' : undefined}>{s.citation ?? s.title}</h3>
      {s.library_book_id && <div className="small mut">{t('lib.articleOf', { id: s.library_book_id })}</div>}
      <div className="small row tight">{s.doi && <a href={`https://doi.org/${s.doi}`} target="_blank" rel="noreferrer">DOI</a>}{s.url && <a href={s.url} target="_blank" rel="noreferrer">{t('lib.read')}</a>}</div>
      {s.checked_via && <div className="small mut" lang="ru">{t('lib.checkedVia', { via: s.checked_via, date: s.checked_at ?? '—' })}</div>}
      {s.used_in.length > 0 ? (
        <details><summary className="small">{t('lib.usedIn', { n: s.used_in.length })}</summary>
          <ul className="small">{s.used_in.slice(0, 40).map((u) => <li key={u.lesson}><a href={href.lesson(courseOf.get(u.course)?.slug ?? '', u.lesson)}>{courseOf.get(u.course)?.title}: {u.lessonTitle}</a></li>)}</ul></details>
      ) : <div className="small mut">{t('lib.unused')}</div>}
    </article>
  );
  return (
    <Page title={t('lib.title')} back={{ to: href.home, label: t('back.home') }} wide>
      <p className="mut">{t('lib.intro')}</p>
      <input className="search" type="search" placeholder={t('lib.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('lib.search')} />
      <h2>{t('lib.checked', { n: checked.length })}</h2>
      {checked.map(card)}
      <h2>{t('lib.articles', { n: articles.length })}</h2>
      <p className="small mut">{t('lib.articlesNote')}</p>
      {articles.map(card)}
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
    <Page title={t('glossary.title')} back={{ to: href.home, label: t('back.home') }}>
      <input className="search" type="search" placeholder={t('glossary.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('glossary.search')} />
      <p className="small mut">{t('glossary.count', { n: view.length })}</p>
      {view.map(({ e, term, definition, tr, tstatus }) => (
        <div key={e.id} className="term" {...(lang !== 'ru' && !tr ? { lang: 'ru' } : {})}><div className="row tight"><b>{term}</b> <StatusBadge status={e.status} small />{tr && tstatus && <TransBadge status={tstatus} small />}</div><div>{definition}</div>
          <div className="small mut" lang={undefined}>{e.source_ids.map((id, i) => <span key={id}>{i > 0 && ', '}<SourceLink id={id} source={sources.get(id)} /></span>)}</div></div>
      ))}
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
    <Page title={t('about.title')} back={{ to: href.home, label: t('back.home') }}>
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

export function Review() {
  const { t, tp, lang } = useT();
  const p = useProgress();
  const due = dueForReview(p);
  const slugs = [...new Set(due.map((id) => p.ex[id].c).filter(Boolean))];
  const courses = useAsync(async () => Promise.all(slugs.map(async (s) => ({ c: await loadCourse(s), ov: await loadLangCourse(lang, s) }))), [slugs.join('|'), lang]);
  if (courses.state === 'loading') return <Page><Loading /></Page>;
  if (courses.state === 'error') return <Page><ErrorBox message={courses.message} /></Page>;
  const info = new Map<string, { course: string; lesson: string; lessonTitle: string; title: string; ru: boolean }>();
  for (const { c, ov } of courses.value) for (const l of lessonsOf(c)) {
    const ll = locLesson(l, ov);
    for (const e of l.exercises) {
      const le = locExercise(e, ov);
      info.set(e.id, { course: c.slug, lesson: l.id, lessonTitle: ll.text.title, title: le.text.kind === 'choice' ? le.text.prompt : le.text.title, ru: lang !== 'ru' && !le.translated });
    }
  }
  const known = due.filter((id) => info.has(id));
  return (
    <Page title={t('review.title')} back={{ to: href.home, label: t('back.home') }}>
      <p className="mut">{t('review.intro')}</p>
      <p><b>{known.length}</b> {tp('pending', known.length)}. {t('review.total', { n: mistakeCount(p) })}</p>
      {known.length === 0 && <div className="state">{t('review.empty')}</div>}
      {known.slice(0, 30).map((id) => {
        const i = info.get(id)!;
        return (
          <a key={id} className="rv" href={href.lesson(i.course, i.lesson)}>
            <span className={`dot ${p.ex[id].last ? 'w' : 'e'}`} aria-label={p.ex[id].last ? t('review.refresh') : t('review.mistake')} />
            <span><b {...(i.ru ? { lang: 'ru' } : {})}>{i.title}</b><span className="small mut"> — {i.lessonTitle}</span></span>
          </a>
        );
      })}
      <p className="small mut">{t('review.hint')}</p>
    </Page>
  );
}
