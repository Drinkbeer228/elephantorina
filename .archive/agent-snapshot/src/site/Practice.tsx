import { loadCourse, loadLangCourse, loadManifest, useAsync } from './data';
import { unitProgress } from './header';
import { useT } from './i18n';
import { displayLessonTitle, locUnitTitle, stripStagePrefix } from './localize';
import { href } from './logic';
import {
  PRACTICE_COURSE_SLUG,
  buildPracticeSections,
  resolvePracticeSection,
  type PracticeSection,
} from './practiceSections';
import { useProgress } from './state';
import { ErrorBox, Loading, Page } from './ui';

export function Practice({ id }: { id?: string }) {
  const { t, lang } = useT();
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const course = useAsync(() => loadCourse(PRACTICE_COURSE_SLUG), []);
  const ovr = useAsync(() => loadLangCourse(lang, PRACTICE_COURSE_SLUG), [lang]);

  if (man.state === 'error') return <Page wide><ErrorBox message={man.message} /></Page>;
  if (course.state === 'error') return <Page wide><ErrorBox message={course.message} /></Page>;
  if (man.state !== 'ready' || course.state !== 'ready') return <Page wide><Loading /></Page>;

  const ov = ovr.state === 'ready' ? ovr.value : null;
  const courseIdx = man.value.courses.findIndex((c) => c.slug === PRACTICE_COURSE_SLUG);
  const sections = buildPracticeSections(course.value, courseIdx);
  const current = resolvePracticeSection(sections, id);

  const sectionTitle = (s: PracticeSection) => {
    const ut = locUnitTitle(s.unit, ov);
    return { text: stripStagePrefix(ut.text), ru: lang !== 'ru' && !ut.translated };
  };
  const ruAttr = (ru: boolean) => (ru ? { lang: 'ru' } : {});

  if (current) {
    const title = sectionTitle(current);
    const prog = unitProgress(current.unit, p);
    const prev = sections[current.n - 2];
    const next = sections[current.n];
    return (
      <Page wide back={{ to: href.practice(), label: t('practice.back') }}>
        <div className="pr-shell pr-unit" style={{ ['--unit' as string]: current.color }} data-testid={`practice-unit-${current.slug}`}>
          <header className="pr-unit-head">
            <span className="pr-sec-kicker">{t('path.section', { n: current.n })}</span>
            <h1 {...ruAttr(title.ru)}>{title.text}</h1>
            <div className="pr-unit-meta small">
              <span className="mut tabnum">{t('practice.studied', { done: prog.done, total: prog.total })}</span>
              <a className="pr-pathlink" href={href.course(PRACTICE_COURSE_SLUG, current.unit.id)}>{t('practice.toPathSection')}</a>
            </div>
            {prog.done === 0 && <p className="small mut pr-unit-hint">{t('practice.hintStart')}</p>}
          </header>

          <section className="pr-unit-block" aria-labelledby="pr-lessons-h">
            <h2 id="pr-lessons-h" className="pr-block-title">{t('practice.relatedLessons')}</h2>
            <ol className="pr-lessons">
              {current.unit.lessons.map((l, li) => {
                const lt = displayLessonTitle(l, ov, li, lang, t);
                const done = !!p.lessons[l.id]?.done;
                return (
                  <li key={l.id}>
                    <a className={`pr-lesson${done ? ' is-done' : ''}`} href={href.lesson(PRACTICE_COURSE_SLUG, l.id)}>
                      <span className="pr-lesson-n tabnum">{li + 1}</span>
                      <span className="pr-lesson-title" {...ruAttr(lang !== 'ru' && lt.original)}>{lt.text}</span>
                      {done && <span className="pr-lesson-done small">{t('practice.lessonDone')}</span>}
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="pr-unit-block" aria-labelledby="pr-tools-h">
            <h2 id="pr-tools-h" className="pr-block-title">{t('practice.toolsTitle')}</h2>
            <div className="pr-preparing" data-testid={`practice-preparing-${current.slug}`}>
              <div className="pr-preparing-status">{t('practice.sectionPreparing')}</div>
              <p className="small mut pr-preparing-note">{t('practice.preparingNote')}</p>
            </div>
          </section>

          <nav className="pr-neighbors small" aria-label={t('practice.sectionsAria')}>
            {prev ? <a href={href.practiceUnit(prev.unit.id)}>← {t('path.section', { n: prev.n })}</a> : <span />}
            {next ? <a href={href.practiceUnit(next.unit.id)}>{t('path.section', { n: next.n })} →</a> : <span />}
          </nav>
        </div>
      </Page>
    );
  }

  return (
    <Page wide>
      <div className="pr-shell">
        <header className="pr-head">
          <h1>{t('nav.practice')}</h1>
          <p className="mut pr-head-sub">{t('practice.sectionsSubtitle')}</p>
        </header>

        <div className="pr-sec-grid" role="list" aria-label={t('practice.sectionsAria')} data-testid="practice-sections-grid">
          {sections.map((s) => {
            const title = sectionTitle(s);
            const prog = unitProgress(s.unit, p);
            return (
              <a
                key={s.unit.id}
                role="listitem"
                className="pr-sec"
                href={href.practiceUnit(s.unit.id)}
                style={{ ['--unit' as string]: s.color }}
                data-testid={`practice-section-${s.slug}`}
              >
                <span className="pr-sec-kicker">{t('path.section', { n: s.n })}</span>
                <span className="pr-sec-title" {...ruAttr(title.ru)}>{title.text}</span>
                <span className="pr-sec-foot small">
                  <span className="mut tabnum">{t('practice.studied', { done: prog.done, total: prog.total })}</span>
                  <span className="pr-sec-soon">{t('practice.soon')}</span>
                </span>
              </a>
            );
          })}
        </div>

        <footer className="pr-foot-links small">
          <a href={href.glossary}>{t('nav.glossary')}</a>
          <span className="mut" aria-hidden="true">·</span>
          <a href={href.about}>{t('practice.toAbout')}</a>
        </footer>
      </div>
    </Page>
  );
}
