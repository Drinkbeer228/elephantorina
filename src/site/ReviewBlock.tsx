import { loadCourse, loadLangCourse, loadShown, useAsync } from './data';
import { useT } from './i18n';
import { href } from './logic';
import { displayLessonTitle, locExercise } from './localize';
import { useProgress } from './state';
import { dueForReview, mistakeCount } from './store';
import { ErrorBox, Loading } from './ui';

/** Ошибки и повторение: учебный блок в контуре «Пути» и «Профиля». */
export function ReviewBlock() {
  const { t, tp, lang } = useT();
  const p = useProgress();
  const shown = useAsync(loadShown, []);
  // Повторяем только то, что сейчас идёт в тест; записи о скрытых заданиях хранятся, но в список и счётчик не входят.
  const due = dueForReview(p).filter((id) => shown.state === 'ready' && shown.value.has(id));
  const slugs = [...new Set(due.map((id) => p.ex[id].c).filter(Boolean))];
  const courses = useAsync(async () => Promise.all(slugs.map(async (s) => ({ c: await loadCourse(s), ov: await loadLangCourse(lang, s) }))), [slugs.join('|'), lang]);
  if (shown.state === 'loading' || courses.state === 'loading') return <Loading />;
  if (shown.state === 'error') return <ErrorBox message={shown.message} offline={shown.offline} onRetry={shown.retry} />;
  if (courses.state === 'error') return <ErrorBox message={courses.message} offline={courses.offline} onRetry={courses.retry} />;
  const info = new Map<string, { course: string; lesson: string; lessonTitle: string; title: string; ru: boolean }>();
  for (const { c, ov } of courses.value) for (const u of c.units) for (const l of u.lessons) {
    const lti = displayLessonTitle(l, ov, Math.max(0, u.lessons.findIndex((x) => x.id === l.id)), lang, t).text;
    for (const e of l.exercises) {
      const le = locExercise(e, ov);
      info.set(e.id, { course: c.slug, lesson: l.id, lessonTitle: lti, title: le.text.kind === 'case' ? le.text.title : le.text.prompt, ru: lang !== 'ru' && !le.translated });
    }
  }
  const known = due.filter((id) => info.has(id));
  const sessionCount = Math.min(known.length, 10);
  const row = (id: string) => {
    const i = info.get(id)!;
    return (
      <a key={id} className="rv" href={href.lesson(i.course, i.lesson)}>
        <span className={`dot ${p.ex[id].last ? 'w' : 'e'}`} aria-label={p.ex[id].last ? t('review.refresh') : t('review.mistake')} />
        <span><b {...(i.ru ? { lang: 'ru' } : {})}>{i.title}</b><span className="small mut"> — {i.lessonTitle}</span></span>
      </a>
    );
  };
  const rest = known.slice(3, 30);
  const isEmpty = known.length === 0;
  return (
    <section className={`pr-review-panel${isEmpty ? ' is-empty' : ''}`} aria-labelledby="pr-review-h" data-testid="review-block">
      <div className="pr-review-top">
        <div className="pr-review-copy">
          <div className="pr-eyebrow">{t('practice.reviewEyebrow')}</div>
          <h2 id="pr-review-h">{t('review.title')}</h2>
          <p className="mut small pr-review-desc">{isEmpty ? t('review.empty') : t('review.intro')}</p>
        </div>
        <div className="pr-review-side">
          <div className="pr-review-stat tabnum">
            <span><b>{known.length}</b> {tp('pending', known.length)}</span>
            <span className="pr-review-mistakes mut">{t('review.total', { n: mistakeCount(p, shown.value) })}</span>
          </div>
          {!isEmpty && (
            <a className="go pr-review-cta" href={href.reviewSession}>{t('review.startBtn', { n: sessionCount })}</a>
          )}
        </div>
      </div>
      {!isEmpty && (
        <div className="pr-review-list">
          {known.slice(0, 3).map(row)}
          {rest.length > 0 && (
            <details className="pr-review-more">
              <summary>{t('review.more', { n: rest.length })}</summary>
              {rest.map(row)}
              <p className="small mut">{t('review.hint')}</p>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
