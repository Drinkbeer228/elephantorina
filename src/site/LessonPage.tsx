import { useEffect, useMemo, useState } from 'react';
import type { Exercise, IntroCard, Term } from '../content-model/types';
import { shownStatus, type ShownStatus } from '../content-model/status';
import type { CourseOverlay, Manifest, SiteCourse, SiteLesson } from '../content-model/siteData';
import { loadCourse, loadLangCourse, loadManifest, useAsync } from './data';
import { useT, type Key, type Lang } from './i18n';
import { href, optionOrder, reviewPool, termQuestions, unlockedLessons, interleave } from './logic';
import { displayLessonTitle, locCourseMeta, locExercise, locLesson, locTerm, locUnitTitle } from './localize';
import { Markup } from './md';
import { getProgress, updateProgress, useProgress } from './state';
import { completeLesson, lessonXp, recordAnswer, streak, visitLesson } from './store';
import { ErrorBox, Loading, Page, Ru, SourceLink, StatusBadge, TransBadge } from './ui';
import { Confetti, StarBurst } from './fx';
import { IconBolt } from './icons';
import { GoalBar, StreakCard } from './Gamify';
import { goalOf, xpToday } from './gamify';
import { REVIEW_PREFIX } from './Path';
import { dayKey } from './store';
import { loadLangManifest } from './data';

interface Opt { text: string; correct: boolean; note?: string | null }
interface Item {
  key: string; kind: 'choice' | 'case' | 'term'; title?: string; prompt: string; opts: Opt[]; explanation: string; ex?: Exercise; status: ShownStatus; exId?: string; tstatus?: ShownStatus; translated: boolean;
}
type Step =
  | { t: 'card'; card: IntroCard }
  | { t: 'flash'; term: Term; text: { term: string; definition: string }; tstatus?: ShownStatus; translated: boolean }
  | { t: 'q'; item: Item; retry?: boolean };

function toItem(e: Exercise, attempt: number, ov: CourseOverlay | null): Item {
  const status = shownStatus(e.review);
  const loc = locExercise(e, ov);
  const base = { key: e.id, ex: e, status, exId: e.id, tstatus: loc.tstatus, translated: loc.translated };
  const order = optionOrder(e.id, loc.text.options.length, attempt);
  if (loc.text.kind === 'choice' && e.type === 'single_choice') {
    const lt = loc.text;
    return { ...base, kind: 'choice', prompt: lt.prompt, explanation: lt.explanation, opts: order.map((i) => ({ text: lt.options[i], correct: i === e.correct_index, note: lt.notes[i] ?? null })) };
  }
  const lt = loc.text as Extract<typeof loc.text, { kind: 'case' }>;
  const ce = e as Extract<Exercise, { type: 'case_decision' }>;
  return { ...base, kind: 'case', title: lt.title, prompt: lt.situation, explanation: '', opts: order.map((i) => ({ text: lt.options[i].text, correct: ce.options[i].correct, note: lt.options[i].feedback })) };
}

function buildSteps(lesson: SiteLesson, course: SiteCourse, ov: CourseOverlay | null, lang: Lang, attemptOf: (id: string) => number, termPrompt: (t: string) => string, termExpl: (d: string) => string): Step[] {
  const steps: Step[] = [];
  const loc = locLesson(lesson, ov);
  const q = (e: Exercise): Step => ({ t: 'q', item: toItem(e, attemptOf(e.id), ov) });
  if (lesson.card_of) {
    for (const s of interleave(loc.text.cards, lesson.exercises, lesson.card_of)) steps.push('card' in s ? { t: 'card', card: s.card } : q(s.exercise));
  } else for (const card of loc.text.cards) steps.push({ t: 'card', card });
  const lterms = lesson.terms.map((t) => ({ t, loc: locTerm(t, ov) }));
  for (const x of lterms) steps.push({ t: 'flash', term: x.t, text: x.loc.text, tstatus: x.loc.tstatus, translated: x.loc.translated });
  if (!lesson.card_of) for (const e of lesson.exercises) steps.push(q(e));
  if (lesson.terms.length) {
    const pool = course.units.flatMap((u) => u.lessons.flatMap((l) => l.terms));
    // Вопросы на термины строим на одном языке: переведённом только если переведены и термины урока, и достаточно чужих определений.
    const translatedPool = pool.filter((p) => locTerm(p, ov).translated);
    const useTr = lang !== 'ru' && lterms.every((x) => x.loc.translated) && translatedPool.length >= 4;
    const view = (t: Term): Term => (useTr ? { ...t, ...locTerm(t, ov).text } : t);
    const qs = termQuestions(lesson.terms.map(view), (useTr ? translatedPool : pool).map(view), termPrompt);
    for (const c of qs) {
      const order = optionOrder(c.id, c.options.length, attemptOf(c.id));
      const term = lesson.terms.find((t) => t.id === c.termId)!;
      steps.push({ t: 'q', item: { key: c.id, kind: 'term', prompt: c.prompt, status: shownStatus(term.review), explanation: termExpl(c.options[c.answer]), translated: useTr, tstatus: useTr ? locTerm(term, ov).tstatus : undefined, opts: order.map((i) => ({ text: c.options[i], correct: i === c.answer })) } });
    }
  }
  return steps;
}

const REVIEW_SIZE = 8;

/** Урок «Повторение раздела»: до 8 заданий из пройденных уроков раздела; набор меняется каждый день. */
function reviewLesson(unit: SiteCourse['units'][number], day: string): SiteLesson {
  const picked = reviewPool(unit, (id) => !!getProgress().lessons[id]?.done, day, REVIEW_SIZE);
  const status = picked.length && picked.every((e) => shownStatus(e.review) !== 'draft') ? 'editorial' : 'draft';
  return { id: `${REVIEW_PREFIX}${unit.id}`, title: '', status, review: { status: 'draft' }, cards: [], source_ids: [], legacy_lesson_ids: [], exercises: picked, terms: [] };
}

export function LessonPage({ courseSlug, lessonId }: { courseSlug: string; lessonId: string }) {
  const { lang } = useT();
  // Курс, которого нет в каталоге (скрыт: нет доступных уроков), не грузим: файла нет, и вместо ошибки показываем «урок не найден».
  const course = useAsync(async () => ((await loadManifest()).courses.some((c) => c.slug === courseSlug) ? loadCourse(courseSlug) : null), [courseSlug]);
  const manifest = useAsync(loadManifest, []);
  const progress = useProgress();
  const overlay = useAsync(() => loadLangCourse(lang, courseSlug), [lang, courseSlug]);
  if (course.state === 'loading' || manifest.state === 'loading' || overlay.state === 'loading') return <Page><Loading what="lesson" /></Page>;
  if (course.state === 'error') return <Page><ErrorBox message={course.message} /></Page>;
  if (manifest.state === 'error') return <Page><ErrorBox message={manifest.message} /></Page>;
  if (!course.value) return <NotFound slug={courseSlug} />;
  const isReview = lessonId.startsWith(REVIEW_PREFIX);
  const unit = isReview ? course.value.units.find((u) => `${REVIEW_PREFIX}${u.id}` === lessonId) : course.value.units.find((u) => u.lessons.some((l) => l.id === lessonId));
  const lesson = isReview && unit ? reviewLesson(unit, dayKey(new Date())) : unit?.lessons.find((l) => l.id === lessonId);
  if (!unit || !lesson) return <NotFound slug={courseSlug} />;
  if (!isReview) {
    const { open, next } = unlockedLessons(course.value, (id) => !!progress.lessons[id]?.done);
    if (!open.has(lesson.id)) return <LockedLesson slug={courseSlug} next={next} />;
  }
  return <Runner key={`${lesson.id}:${lang}`} course={course.value} lesson={lesson} unitId={unit.id} manifest={manifest.value} ov={overlay.state === 'ready' ? overlay.value : null} lang={lang} review={isReview} />;
}

function LockedLesson({ slug, next }: { slug: string; next?: string }) {
  const { t } = useT();
  return (
    <Page back={{ to: href.course(slug), label: t('lesson.openCourse') }}>
      <div className="state">{t('lesson.locked')}</div>
      {next && <div className="center"><a className="btn" href={href.lesson(slug, next)}>{t('path.goCurrent')}</a></div>}
    </Page>
  );
}

function NotFound({ slug }: { slug: string }) {
  const { t } = useT();
  return <Page back={{ to: href.course(slug), label: t('lesson.openCourse') }}><div className="state err">{t('lesson.notFound')}</div></Page>;
}

function Runner({ course, lesson, unitId, manifest, ov, lang, review }: { course: SiteCourse; lesson: SiteLesson; unitId: string; manifest: Manifest; ov: CourseOverlay | null; lang: Lang; review: boolean }) {
  const { t, tp } = useT();
  const progress = useProgress();
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const steps = useMemo(() => {
    return buildSteps(lesson, course, ov, lang, (id) => getProgress().ex[id]?.n ?? 0, (term) => t('lesson.termQ', { term }), (def) => t('lesson.termExpl', { def }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, lang, ov]);
  // Отметка «последний урок» — побочный эффект: делаем её после отрисовки, а не в useMemo. Повтор для того же урока ничего не меняет.
  useEffect(() => { updateProgress((p) => visitLesson(p, lesson.id, course.slug)); }, [lesson.id, course.slug]);
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [flip, setFlip] = useState(false);
  const [results, setResults] = useState<{ ok: boolean }[]>([]);
  const [finished, setFinished] = useState(false);
  /** Ошибочные вопросы возвращаются в конец урока (по одному разу). */
  const [extra, setExtra] = useState<Step[]>([]);
  /** Верных ответов подряд: красит полосу и показывается над ней. */
  const [run, setRun] = useState(0);
  const [gain, setGain] = useState(0);
  /** Серия и опыт дня на входе в урок: ответы в уроке уже отмечают сегодняшний день. */
  const [start] = useState(() => ({ streak: streak(getProgress()), xp: xpToday(getProgress()) }));
  const [info, setInfo] = useState<{ streakUp: boolean; goalHit: boolean }>({ streakUp: false, goalHit: false });
  const all = useMemo(() => [...steps, ...extra], [steps, extra]);
  // Выход из урока — только с подтверждением (✕, ссылки внутри урока, кнопка «назад» браузера, закрытие страницы).
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const exitTo = href.course(course.slug, unitId);
  useEffect(() => {
    if (finished) return;
    history.pushState({ lessonGuard: true }, '');
    const onPop = () => { history.pushState({ lessonGuard: true }, ''); setLeaveTo((cur) => cur ?? exitTo); };
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
      if (!a || a.closest('.leavebox')) return;
      e.preventDefault();
      setLeaveTo(a.getAttribute('href'));
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('beforeunload', onUnload); document.removeEventListener('click', onClick, true); };
  }, [finished, exitTo]);
  const leave = (to: string) => { setLeaveTo(null); location.hash = to.replace(/^#/, ''); };
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);
  const unit = course.units.find((u) => u.id === unitId)!;
  const unitTitle = locUnitTitle(unit, ov);
  const loc = review ? { text: { title: t('path.reviewTitle'), cards: [] as IntroCard[] }, translated: true, tstatus: undefined, cardsTranslated: true } : { ...locLesson(lesson, ov), text: { ...locLesson(lesson, ov).text, title: displayLessonTitle(lesson, ov, Math.max(0, unit.lessons.findIndex((l) => l.id === lesson.id)), lang, t).text } };
  const back = { to: href.course(course.slug, unitId), label: cm.text.title };
  const sources = new Map(manifest.sources.map((s) => [s.id, s]));
  const ruShown = lang !== 'ru';

  const finish = (rs: { ok: boolean }[]) => {
    const pct = rs.length ? Math.round((rs.filter((r) => r.ok).length / rs.length) * 100) : 100;
    const perfect = rs.length > 0 && rs.every((r) => r.ok);
    setGain(lessonXp(!!getProgress().lessons[lesson.id]?.done, perfect));
    updateProgress((p) => completeLesson(p, lesson.id, course.slug, pct, new Date(), perfect));
    const after = getProgress();
    const goal = goalOf(after);
    setInfo({ streakUp: streak(after) > start.streak, goalHit: start.xp < goal && xpToday(after) >= goal });
    setFinished(true);
  };
  const step = all[idx];
  const next = () => {
    setPick(null); setChecked(false); setFlip(false);
    if (idx + 1 >= all.length) finish(results); else setIdx(idx + 1);
  };

  if (!all.length) return <Page back={back}><div className="state">{t('lesson.empty')}</div></Page>;

  if (finished) {
    const ok = results.filter((r) => r.ok).length;
    const wrong = results.length - ok;
    const flat = course.units.flatMap((u) => u.lessons);
    const nextLesson = review ? undefined : flat[flat.findIndex((l) => l.id === lesson.id) + 1];
    return (
      <main className="page lessonpad">
        <div className="end">
          {!wrong && results.length > 0 && <Confetti />}
          <h1>{!wrong && results.length > 0 ? t('end.perfect') : t('end.title')}</h1>
          {results.length > 0 && (
            <div className="endstats">
              <div className="es xp"><b>{t('end.xp')}</b><span><IconBolt size={20} />{gain}</span></div>
              <div className={`es acc${wrong ? '' : ' full'}`}><b>{t('end.acc')}</b><span>{Math.round((ok / results.length) * 100)}%</span></div>
            </div>
          )}
          <div className="endcards">
            {info.streakUp && <StreakCard n={streak(progress)} p={progress} />}
            {gain > 0 && <GoalBar p={progress} />}
            {info.goalHit && <p className="goalhit">{t('goal.done')}</p>}
          </div>
          {results.length > 0 ? <p>{t('end.result', { ok, total: results.length })} {wrong ? t('end.mistakes') : t('end.clean')}</p> : <p>{t('end.read')}</p>}
          {!review && <StatusBadge status={lesson.status} />}
          {!review && <p className="mut small">{t(`status.hint.${lesson.status}` as const)}</p>}
        </div>
        <div className="checkbar ok"><div className="in">
          <div className="row" style={{ justifyContent: 'center' }}>
            {wrong > 0 && <a className="btn alt" href={href.review}>{t('end.repeat')}</a>}
            <a className="btn alt" href={href.course(course.slug, unitId)}>{t('lesson.openCourse')}</a>
          </div>
          <a className="go" style={{ textAlign: 'center' }} href={nextLesson ? href.lesson(course.slug, nextLesson.id) : href.course(course.slug)}>{nextLesson ? t('end.next') : t('lesson.continue')}</a>
        </div></div>
      </main>
    );
  }

  const answeredOk = step.t === 'q' && checked && pick !== null && step.item.opts[pick].correct;
  const heat = run >= 6 ? 'hot' : run >= 3 ? 'warm' : '';
  const bar = (
    <div className="lbar">
      <button className="x" type="button" onClick={() => setLeaveTo(exitTo)} aria-label={t('lesson.close')}>✕</button>
      <div className={`prog ${heat}`}>{run >= 2 && <span className="runlbl">{t('lesson.run', { n: run })}</span>}<i style={{ width: `${((idx + (answeredOk ? 1 : 0)) / all.length) * 100}%` }} /></div>
      <span className="mut small">{Math.min(idx + 1, all.length)}/{all.length}</span>
    </div>
  );
  const leaveBox = leaveTo && (
    <div className="leavebox" role="dialog" aria-modal="true" aria-labelledby="leave-t">
      <div className="in">
        <h3 id="leave-t">{t('lesson.leaveTitle')}</h3>
        <p className="mut">{t('lesson.leaveText')}</p>
        <button className="go" autoFocus onClick={() => setLeaveTo(null)}>{t('lesson.leaveStay')}</button>
        <button className="btn alt" onClick={() => leave(leaveTo)}>{t('lesson.leaveGo')}</button>
      </div>
    </div>
  );
  const head = <div className="mut small crumbs">{cm.text.title} · {unitTitle.text} · {loc.text.title}</div>;
  const fallbackNote = (translated: boolean) => (ruShown && !translated ? <p className="mut small fallback">{t('fallback.note')}</p> : null);
  const nextBar = (label: string, onClick: () => void) => <div className="checkbar"><div className="in"><button className="go" onClick={onClick}>{label}</button></div></div>;

  if (step.t === 'card') {
    const cardTranslated = loc.cardsTranslated;
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <div className="lesson">{head}
          <div className="kind">{t('lesson.material')}</div>
          {fallbackNote(cardTranslated)}
          <div {...(ruShown && !cardTranslated ? { lang: 'ru' } : {})}>
            <h2>{step.card.heading}</h2>
            <Markup text={step.card.body} />
            {step.card.images && <>
              <div className="cardpics">{step.card.images.map((p) => <figure key={p.file}><img src={`${import.meta.env.BASE_URL}${p.file}`} alt={p.caption} width={800} height={597} /><figcaption>{p.caption}</figcaption></figure>)}</div>
              <p className="mut small">{t('lesson.aiDrawings')}</p>
            </>}
          </div>
          <div className="cardfoot"><div className="row tight"><StatusBadge status={lesson.status} small />{cardTranslated && loc.tstatus && <TransBadge status={loc.tstatus} small />} <span className="mut small">{lesson.status === 'draft' ? t('lesson.cardDraft') : t('lesson.cardChecked')}</span></div>
            {lesson.source_ids.length > 0 && <div className="small">{t('lesson.sources')} {lesson.source_ids.map((id, i) => <span key={id}>{i > 0 && ', '}<SourceLink id={id} source={sources.get(id)} /></span>)}</div>}</div>
        </div>
        {nextBar(t('lesson.next'), next)}
      </main>
    );
  }
  if (step.t === 'flash') {
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <div className="lesson">{head}
          <div className="kind">{t('lesson.flash')}</div>
          {fallbackNote(step.translated)}
          <button className={`flash${flip ? ' flip' : ''}`} onClick={() => setFlip(!flip)} aria-label={t('lesson.flashAria')} {...(ruShown && !step.translated ? { lang: 'ru' } : {})}>
            <span className="fa">{step.text.term}</span><span className="fb">{step.text.definition}</span>
          </button>
          <p className="mut small center">{t('lesson.flashHint')}</p>
          <div className="cardfoot"><div className="row tight"><StatusBadge status={shownStatus(step.term.review)} small />{step.translated && step.tstatus && <TransBadge status={step.tstatus} small />}</div></div>
        </div>
        {nextBar(t('lesson.next'), next)}
      </main>
    );
  }
  const it = step.item;
  const correct = pick !== null && it.opts[pick].correct;
  const answer = (ok: boolean) => {
    setChecked(true);
    if (!step.retry) setResults((r) => [...r, { ok }]);
    setRun((n) => (ok ? n + 1 : 0));
    // Ошибка (или пропуск) возвращает вопрос в конец урока с другим порядком вариантов, но один раз.
    if (!ok && !step.retry) {
      const order = optionOrder(`${it.key}#retry`, it.opts.length, 0);
      setExtra((e) => [...e, { t: 'q', retry: true, item: { ...it, opts: order.map((i) => it.opts[i]) } }]);
    }
    updateProgress((p) => recordAnswer(p, it.exId ?? it.key, course.slug, ok));
  };
  const check = () => { if (pick !== null) answer(it.opts[pick].correct); };
  const skip = () => answer(false);
  const attempts = getProgress().ex[it.key]?.n ?? 0;
  const kindLabel = it.kind === 'case' ? t('lesson.kind.case') : it.kind === 'term' ? t('lesson.kind.term') : t('lesson.kind.choice');
  return (
    <main className="lessonpad">{bar}{leaveBox}
      <div className="lesson">{head}
        <div className="kind row tight">{kindLabel}{step.retry ? ` · ${t('lesson.retryTag')}` : ''} · <StatusBadge status={it.status} small />{it.translated && it.tstatus && <TransBadge status={it.tstatus} small />}</div>
        {fallbackNote(it.translated)}
        <div {...(ruShown && !it.translated ? { lang: 'ru' } : {})}>
          {it.kind === 'case' && <h2>{it.title}</h2>}
          <div className="q">{it.prompt}</div>
          <div role="radiogroup" aria-label={t('lesson.options')}>
            {it.opts.map((o, i) => {
              const cls = checked ? (o.correct ? 'ok' : pick === i ? 'bad' : '') : pick === i ? 'sel' : '';
              return (
                <button key={i} role="radio" aria-checked={pick === i} className={`opt ${cls}`} disabled={checked} onClick={() => setPick(i)}>
                  <span>{o.text}</span>
                  {checked && (pick === i || o.correct) && o.note && <span className="onote">{o.note}</span>}
                </button>
              );
            })}
          </div>
        </div>
        {attempts > 1 && !checked && <p className="mut small">{t('lesson.seen', { n: attempts, times: tp('times', attempts) })}</p>}
      </div>
      {!checked ? (
        <div className="checkbar"><div className="in checkrow"><button className="btn alt skip" onClick={skip}>{t('lesson.skip')}</button><button className="go" disabled={pick === null} onClick={check}>{t('lesson.check')}</button></div></div>
      ) : (
        <div className={`checkbar ${correct ? 'ok' : 'bad'}`} aria-live="polite"><div className="in">
          <div className="verdict">{correct && <StarBurst />}{correct ? t('lesson.correct') : t('lesson.wrong')}</div>
          {!correct && <p className="rightans" {...(ruShown && !it.translated ? { lang: 'ru' } : {})}><b>{t('lesson.rightAnswer')}</b> {it.opts.find((o) => o.correct)?.text}</p>}
          <div className="sheet-text" {...(ruShown && !it.translated ? { lang: 'ru' } : {})}>
            {it.explanation && <p style={{ margin: '0 0 6px' }}>{it.explanation}</p>}
            <details className="evid"><summary>{t('lesson.evidence')}</summary><Evidence item={it} sources={sources} /></details>
          </div>
          <button className={`go${correct ? '' : ' bad'}`} onClick={next}>{idx + 1 >= all.length ? t('lesson.finish') : t('lesson.continue')}</button>
        </div></div>
      )}
    </main>
  );
}

function Evidence({ item, sources }: { item: Item; sources: Map<string, Manifest['sources'][number]> }) {
  const { t, lang } = useT();
  const refs = item.ex?.source_refs ?? [];
  return (
    <div>
      <div className="row tight"><StatusBadge status={item.status} small /> <span className="mut small">{t(`status.hint.${item.status}` as const)}</span></div>
      {item.tstatus && item.translated && <div className="row tight"><TransBadge status={item.tstatus} small /> <span className="mut small">{t(`tr.hint.${item.tstatus}` as const)}</span></div>}
      {item.status === 'draft' ? (
        <div className="small">
          {refs.length === 0 ? <p>{t('evid.noSource')}</p> : (
            <>
              <p>{t('evid.unverified')} {refs.map((r) => <SourceLink key={r.source_id} id={r.source_id} source={sources.get(r.source_id)} />)}.</p>
              {refs[0].citation_text && <p>{t('evid.cited')} {refs[0].citation_text}</p>}
            </>
          )}
        </div>
      ) : (
        <ul className="small">
          {refs.filter((r) => r.verified).map((r, i) => (
            <li key={i}><SourceLink id={r.source_id} source={sources.get(r.source_id)} /> <span className="tag">{r.basis ? t(`basis.${r.basis}` as Key) : '—'}</span> <Ru show={lang !== 'ru'}>{r.evidence_note}</Ru></li>
          ))}
        </ul>
      )}
    </div>
  );
}
