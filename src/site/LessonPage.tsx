import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CaseDecision, Exercise, IntroCard, LessonOrigin, SingleChoice, SortExercise, Term } from '../content-model/types';
import { buildSortDemoRuntime } from '../content-model/sortDemoFixture';
import { shownStatus, type ShownStatus } from '../content-model/status';
import type { CourseOverlay, Manifest, SiteCourse, SiteLesson } from '../content-model/siteData';
import { loadCourse, loadLangCourse, loadLangManifest, loadManifest, loadShown, useAsync } from './data';
import { useT, type Key, type Lang } from './i18n';
import { hash, href, interleave, optionOrder, REVIEW_PREFIX, reviewPool, termPairRounds, termQuestions, unlockedLessons, type TermPair } from './logic';
import { displayLessonTitle, locCourseMeta, locExercise, locLesson, locTerm, type Loc, type LocExercise } from './localize';
import { SortExerciseView } from './SortExerciseView';
import { Markup } from './md';
import { playBad, playFinish, playFlip, playOk, playTap } from './sound';
import { getProgress, updateProgress, useProgress } from './state';
import { completeLesson, completeReviewSession, dayKey, dueForReview, recordAnswer, visitLesson } from './store';
import { ErrorBox, Loading, Page } from './ui';
import { Confetti, StarBurst } from './fx';
import { IconCheck, IconCross, IconNotes, Mascot } from './icons';
import { ImageLightbox } from './ImageLightbox';
import { resolveFocusTrapIndex, shouldDismissOnBackdropClick } from './modulePickerLogic';
import { computeNewlyUnlockedNodeIds, enqueueUnlockedNodes } from './nodeUnlock';

const DIALOG_FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), [tabindex="0"]';

function LeaveDialog({
  titleId,
  title,
  text,
  stayLabel,
  leaveLabel,
  testId,
  onStay,
  onLeave,
}: {
  titleId: string;
  title: string;
  text: string;
  stayLabel: string;
  leaveLabel: string;
  testId?: string;
  onStay: () => void;
  onLeave: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const pointerStartedInsideRef = useRef(false);
  const onStayRef = useRef(onStay);
  onStayRef.current = onStay;

  useEffect(() => {
    const prevFocused =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    stayRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onStayRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const dialogEl = dialogRef.current;
        if (!dialogEl) return;
        const focusables = Array.from(dialogEl.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE_SELECTOR));
        if (focusables.length === 0) return;
        const currentIdx =
          document.activeElement instanceof HTMLElement ? focusables.indexOf(document.activeElement) : -1;
        const nextIdx = resolveFocusTrapIndex(currentIdx, focusables.length, e.shiftKey);
        if (nextIdx >= 0) {
          e.preventDefault();
          e.stopPropagation();
          focusables[nextIdx]?.focus({ preventScroll: true });
        }
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      className="leavebox"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid={testId}
      onClick={(e) => {
        e.stopPropagation();
        const startedInside = pointerStartedInsideRef.current;
        pointerStartedInsideRef.current = false;
        if (
          shouldDismissOnBackdropClick({
            isDirectBackdropTarget: e.target === e.currentTarget,
            pointerStartedInsideDialog: startedInside,
            isJumping: false,
          })
        ) {
          onStay();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="in"
        onPointerDown={() => {
          pointerStartedInsideRef.current = true;
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id={titleId}>{title}</h3>
        <p className="mut">{text}</p>
        <button ref={stayRef} className="go" type="button" onClick={onStay}>{stayLabel}</button>
        <button className="btn alt" type="button" onClick={onLeave}>{leaveLabel}</button>
      </div>
    </div>
  );
}

interface Opt { text: string; correct: boolean; note?: string | null }
interface Item {
  key: string; kind: 'choice' | 'case' | 'term'; title?: string; subject?: { name: string; age?: number; role?: string }; prompt: string; opts: Opt[]; explanation: string; ex?: Exercise; status: ShownStatus; exId?: string; tstatus?: ShownStatus; translated: boolean;
}
type SortLoc = Loc<Extract<LocExercise, { kind: 'sort' }>>;
interface StepResult { ok: boolean; earned?: number; possible?: number }
type Step =
  | { t: 'card'; card: IntroCard }
  | { t: 'flash'; term: Term; text: { term: string; definition: string }; tstatus?: ShownStatus; translated: boolean; retry?: boolean }
  | { t: 'pairs'; id: string; pairs: TermPair[]; status: ShownStatus; tstatus?: ShownStatus; translated: boolean }
  | { t: 'sort'; ex: SortExercise; loc: SortLoc; status: ShownStatus; retry?: boolean }
  | { t: 'q'; item: Item; retry?: boolean };

function toItem(e: SingleChoice | CaseDecision, attempt: number, ov: CourseOverlay | null): Item {
  const status = shownStatus(e.review);
  const loc = locExercise(e, ov);
  const base = { key: e.id, ex: e, status, exId: e.id, tstatus: loc.tstatus, translated: loc.translated };
  if (loc.text.kind === 'choice' && e.type === 'single_choice') {
    const lt = loc.text;
    const order = optionOrder(e.id, lt.options.length, attempt);
    return { ...base, kind: 'choice', prompt: lt.prompt, explanation: lt.explanation, opts: order.map((i) => ({ text: lt.options[i], correct: i === e.correct_index, note: lt.notes[i] ?? null })) };
  }
  const lt = loc.text as Extract<typeof loc.text, { kind: 'case' }>;
  const ce = e as CaseDecision;
  const order = optionOrder(e.id, lt.options.length, attempt);
  return { ...base, kind: 'case', title: lt.title, subject: ce.subject, prompt: lt.situation, explanation: '', opts: order.map((i) => ({ text: lt.options[i].text, correct: ce.options[i].correct, note: lt.options[i].feedback })) };
}

function buildSteps(lesson: SiteLesson, course: SiteCourse, ov: CourseOverlay | null, lang: Lang, attemptOf: (id: string) => number, termPrompt: (t: string) => string, termExpl: (d: string) => string): Step[] {
  const steps: Step[] = [];
  const loc = locLesson(lesson, ov);
  const q = (e: Exercise): Step => {
    if (e.type === 'sort') {
      return { t: 'sort', ex: e, loc: locExercise(e, ov) as SortLoc, status: shownStatus(e.review) };
    }
    return { t: 'q', item: toItem(e, attemptOf(e.id), ov) };
  };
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
    const pairRounds = termPairRounds(lesson.terms.map(view), 4);
    pairRounds.forEach((pairs, idx) => {
      const firstTerm = lesson.terms[0]!;
      steps.push({
        t: 'pairs',
        id: `pairs:${lesson.id}:${idx}`,
        pairs,
        status: shownStatus(lesson.review),
        translated: useTr,
        tstatus: useTr ? locTerm(firstTerm, ov).tstatus : undefined,
      });
    });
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
const REVIEW_SESSION_SIZE = 10;

/** Урок «Повторение раздела»: приоритетно из пройденных уроков раздела, иначе из всех уроков раздела; набор меняется каждый день. */
function reviewLesson(unit: SiteCourse['units'][number], day: string): SiteLesson {
  const donePicked = reviewPool(unit, (id) => !!getProgress().lessons[id]?.done, day, REVIEW_SIZE);
  const picked = donePicked.length > 0 ? donePicked : reviewPool(unit, () => true, day, REVIEW_SIZE);
  const status = picked.length && picked.every((e) => shownStatus(e.review) !== 'draft') ? 'editorial' : 'draft';
  return { id: `${REVIEW_PREFIX}${unit.id}`, title: '', status, review: { status: 'draft' }, cards: [], source_ids: [], legacy_lesson_ids: [], exercises: picked, terms: [] };
}

/** Служебная заглушка: название инструмента подготовки материала пользователю не показывается. */
export function LessonOriginNotice(_props: { origin?: LessonOrigin }) {
  return null;
}

export function LessonPage({ courseSlug, lessonId }: { courseSlug: string; lessonId: string }) {
  const { lang } = useT();
  const [retryKey, setRetryKey] = useState(0);
  // Курс, которого нет в каталоге (скрыт: нет доступных уроков), не грузим: файла нет, и вместо ошибки показываем «урок не найден».
  const course = useAsync(async () => ((await loadManifest()).courses.some((c) => c.slug === courseSlug) ? loadCourse(courseSlug) : null), [courseSlug]);
  const manifest = useAsync(loadManifest, []);
  const overlay = useAsync(() => loadLangCourse(lang, courseSlug), [lang, courseSlug]);
  if (course.state === 'loading' || manifest.state === 'loading' || overlay.state === 'loading') return <Page><Loading what="lesson" /></Page>;
  if (course.state === 'error') return <Page><ErrorBox message={course.message} offline={course.offline} onRetry={course.retry} /></Page>;
  if (manifest.state === 'error') return <Page><ErrorBox message={manifest.message} offline={manifest.offline} onRetry={manifest.retry} /></Page>;
  if (!course.value) return <NotFound slug={courseSlug} />;
  const isReview = lessonId.startsWith(REVIEW_PREFIX);
  const unit = isReview ? course.value.units.find((u) => `${REVIEW_PREFIX}${u.id}` === lessonId) : course.value.units.find((u) => u.lessons.some((l) => l.id === lessonId));
  const lesson = isReview && unit ? reviewLesson(unit, dayKey(new Date())) : unit?.lessons.find((l) => l.id === lessonId);
  if (!unit || !lesson) return <NotFound slug={courseSlug} />;
  return <Runner key={`${lesson.id}:${lang}:${retryKey}`} course={course.value} lesson={lesson} unitId={unit.id} manifest={manifest.value} ov={overlay.state === 'ready' ? overlay.value : null} lang={lang} review={isReview} onRetry={() => setRetryKey((k) => k + 1)} />;
}

/** Демо-урок нового типа упражнения `sort` на фикстуре NotebookLM (без изменения опубликованных курсов). */
export function SortDemoLessonPage() {
  const { lang } = useT();
  const [retryKey, setRetryKey] = useState(0);
  const demo = useMemo(() => buildSortDemoRuntime(), []);
  return (
    <Runner
      key={`demo-sort:${lang}:${retryKey}`}
      course={demo.course}
      lesson={demo.lesson}
      unitId={demo.unitId}
      manifest={demo.manifest}
      ov={null}
      lang={lang}
      review={false}
      demo
      onRetry={() => setRetryKey((k) => k + 1)}
    />
  );
}

function NotFound({ slug }: { slug: string }) {
  const { t } = useT();
  return <Page back={{ to: href.course(slug), label: t('lesson.openCourse') }}><div className="state err">{t('lesson.notFound')}</div></Page>;
}

function Runner({ course, lesson, unitId, manifest, ov, lang, review, demo = false, onRetry }: { course: SiteCourse; lesson: SiteLesson; unitId: string; manifest: Manifest; ov: CourseOverlay | null; lang: Lang; review: boolean; demo?: boolean; onRetry: () => void }) {
  const { t, tp } = useT();
  const progress = useProgress();
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const steps = useMemo(() => {
    return buildSteps(lesson, course, ov, lang, (id) => getProgress().ex[id]?.n ?? 0, (term) => t('lesson.termQ', { term }), (def) => t('lesson.termExpl', { def }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, lang, ov]);
  // Отметка «последний урок» — побочный эффект: делаем её после отрисовки, а не в useMemo. Повтор для того же урока ничего не меняет.
  useEffect(() => { if (!demo) updateProgress((p) => visitLesson(p, lesson.id, course.slug)); }, [lesson.id, course.slug, demo]);
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [flip, setFlip] = useState(false);
  const [results, setResults] = useState<StepResult[]>([]);
  const [finished, setFinished] = useState(false);
  /** Ошибочные вопросы возвращаются в конец урока (по одному разу). */
  const [extra, setExtra] = useState<Step[]>([]);
  /** Экран-перебивка перед работой над ошибками. */
  const [inRetryIntro, setInRetryIntro] = useState(false);
  const [retryIntroShown, setRetryIntroShown] = useState(false);
  /** Шторка «Материал урока» во время прохождения вопросов. */
  const [showTheory, setShowTheory] = useState(false);
  /** Верных ответов подряд в рамках текущего урока. */
  const [run, setRun] = useState(0);
  const [bestRun, setBestRun] = useState(0);
  const all = useMemo(() => [...steps, ...extra], [steps, extra]);
  // Выход из урока — только с подтверждением (✕, ссылки внутри урока, кнопка «назад» браузера, закрытие страницы).
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string; trigger: HTMLElement | null; lang?: string } | null>(null);
  const peekBtnRef = useRef<HTMLButtonElement>(null);
  const notesCloseRef = useRef<HTMLButtonElement>(null);
  const wasTheoryOpenRef = useRef(false);
  const exitTo = demo ? href.home : href.course(course.slug, unitId);
  useEffect(() => {
    if (showTheory) {
      wasTheoryOpenRef.current = true;
      notesCloseRef.current?.focus({ preventScroll: true });
    } else if (wasTheoryOpenRef.current) {
      wasTheoryOpenRef.current = false;
      peekBtnRef.current?.focus({ preventScroll: true });
    }
  }, [showTheory]);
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
  const loc = review ? { text: { title: t('path.reviewTitle'), cards: [] as IntroCard[] }, translated: true, tstatus: undefined, cardsTranslated: true } : { ...locLesson(lesson, ov), text: { ...locLesson(lesson, ov).text, title: displayLessonTitle(lesson, ov, Math.max(0, unit.lessons.findIndex((l) => l.id === lesson.id)), lang, t).text } };
  const back = demo ? { to: href.home, label: t('end.toMap') } : { to: href.course(course.slug, unitId), label: cm.text.title };
  const sources = new Map(manifest.sources.map((s) => [s.id, s]));
  const ruShown = lang !== 'ru';
  const originNote = null;

  const finish = (rs: StepResult[]) => {
    const earned = rs.reduce((a, r) => a + (r.earned ?? (r.ok ? 1 : 0)), 0);
    const possible = rs.reduce((a, r) => a + (r.possible ?? 1), 0);
    const pct = possible ? Math.round((earned / possible) * 100) : 100;
    const perfect = possible > 0 && earned === possible && rs.every((r) => r.ok);
    const now = new Date();
    updateProgress((p) => {
      const prevLast = p.last;
      const afterLessonRaw = completeLesson(p, lesson.id, course.slug, pct, now, perfect, 0);
      if (!demo) {
        const newlyUnlocked = computeNewlyUnlockedNodeIds(course, p, afterLessonRaw);
        if (newlyUnlocked.length > 0) {
          enqueueUnlockedNodes(course.slug, newlyUnlocked);
        }
      }
      return demo ? { ...afterLessonRaw, ...(prevLast ? { last: prevLast } : { last: undefined }) } : afterLessonRaw;
    });
    playFinish(perfect);
    setFinished(true);
  };

  const step = all[idx];
  const next = (overrideResults?: StepResult[], overrideBestRun?: number) => {
    setPick(null);
    setChecked(false);
    setFlip(false);
    setLightbox(null);
    if (inRetryIntro) {
      setInRetryIntro(false);
      setIdx((i) => i + 1);
      return;
    }
    if (idx + 1 === steps.length && extra.length > 0 && !retryIntroShown) {
      setRetryIntroShown(true);
      setInRetryIntro(true);
      return;
    }
    if (idx + 1 >= all.length) finish(overrideResults ?? results);
    else setIdx(idx + 1);
  };

  const answerQuestion = (ok: boolean, curItem: Item, isRetry?: boolean) => {
    setChecked(true);
    if (ok) playOk(); else playBad();
    if (!isRetry) setResults((r) => [...r, { ok }]);
    const nextRun = ok ? run + 1 : 0;
    setRun(nextRun);
    if (nextRun > bestRun) setBestRun(nextRun);
    // Ошибка (или пропуск) возвращает вопрос в конец урока с другим порядком вариантов, но один раз.
    if (!ok && !isRetry) {
      const order = optionOrder(`${curItem.key}#retry`, curItem.opts.length, 0);
      setExtra((e) => [...e, { t: 'q', retry: true, item: { ...curItem, opts: order.map((i) => curItem.opts[i]) } }]);
    }
    updateProgress((p) => recordAnswer(p, curItem.exId ?? curItem.key, course.slug, ok, undefined, Boolean(isRetry)));
  };

  // Горячие клавиши: 1-4 выбор, Enter проверка/дальше, Space переворот карточки, Escape закрытие окон.
  useEffect(() => {
    if (finished || !all.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (lightbox) return;
      if (e.key === 'Escape') {
        if (showTheory) { setShowTheory(false); return; }
        if (leaveTo) { setLeaveTo(null); return; }
        return;
      }
      if (leaveTo || showTheory) return;
      if (inRetryIntro) {
        if (e.key === 'Enter') { e.preventDefault(); next(); }
        return;
      }
      const cur = all[idx];
      if (!cur) return;
      if (cur.t === 'card') {
        const targetEl = e.target as HTMLElement | null;
        if (e.key === 'Enter' && !targetEl?.closest('button, a, summary')) { e.preventDefault(); playTap(); next(); }
      } else if (cur.t === 'flash') {
        if (e.key === ' ') { e.preventDefault(); playFlip(); setFlip((f) => !f); }
        else if (e.key === 'Enter') { e.preventDefault(); playTap(); next(); }
      } else if (cur.t === 'q') {
        if (!checked && ['1', '2', '3', '4'].includes(e.key)) {
          const n = Number(e.key) - 1;
          if (n < cur.item.opts.length) {
            e.preventDefault();
            playTap();
            setPick(n);
          }
        } else if (e.key === 'Enter') {
          if (!checked && pick !== null) {
            e.preventDefault();
            answerQuestion(cur.item.opts[pick].correct, cur.item, cur.retry);
          } else if (checked) {
            e.preventDefault();
            next();
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, all, idx, checked, pick, leaveTo, showTheory, lightbox, inRetryIntro, run, bestRun, results, extra, retryIntroShown]);

  if (!all.length) return <Page back={back}><div className="state">{t('lesson.empty')}</div></Page>;

  if (finished) {
    const ok = results.reduce((a, r) => a + (r.earned ?? (r.ok ? 1 : 0)), 0);
    const total = results.reduce((a, r) => a + (r.possible ?? 1), 0);
    const pct = total > 0 ? Math.round((ok / total) * 100) : 100;
    const wrong = total - ok;
    const perfect = !wrong && total > 0;
    const nextLessonId = !demo && !review ? unlockedLessons(course, (id) => !!progress.lessons[id]?.done).next : undefined;
    const hasNextLesson = Boolean(nextLessonId && nextLessonId !== lesson.id);
    return (
      <main className="page lessonpad">
        <div className={`end end-reward-panel step-anim${perfect ? ' perfect' : ''}`}>
          {perfect && <Confetti />}
          <Mascot pose={perfect ? 'congrats' : 'joy'} size={118} anim={perfect ? 'cheer' : 'enter'} />
          <h1>{perfect ? t('end.perfect') : t('end.title')}</h1>
          {total > 0 && (
            <div className="endstats">
              <div className={`es pct${wrong ? '' : ' full'}`}><b>{t('end.scorePct')}</b><span className="tabnum">{pct}%</span></div>
              <div className={`es acc${wrong ? '' : ' full'}`}><b>{t('end.acc')}</b><span className="tabnum">{ok}/{total}</span></div>
            </div>
          )}
          {total > 0 ? <p>{t('end.result', { ok, total })} {wrong && !demo ? t('end.mistakes') : wrong ? '' : t('end.clean')}</p> : <p>{t('end.read')}</p>}
        </div>
        {originNote}
        <div className="checkbar ok"><div className="in">
          {wrong > 0 && !demo && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <a className="btn alt" href={href.reviewSession}>{t('end.repeat')}</a>
            </div>
          )}
          {hasNextLesson ? (
            <>
              <a className="go" style={{ textAlign: 'center' }} href={href.lesson(course.slug, nextLessonId!)}>{t('end.next')}</a>
              <a className="btn alt" style={{ textAlign: 'center' }} href={href.course(course.slug, unitId)}>{t('end.toMap')}</a>
            </>
          ) : (
            <a className="go" style={{ textAlign: 'center' }} href={demo ? href.home : href.course(course.slug)}>{t('end.toMap')}</a>
          )}
          {(wrong > 0 || demo) && (
            <a
              className="btn ghost end-retry"
              href={demo ? href.demoSort : href.lesson(course.slug, lesson.id)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                playTap();
                onRetry();
              }}
            >
              {t('end.retry')}
            </a>
          )}
        </div></div>
      </main>
    );
  }

  const canPeek = !inRetryIntro && step.t !== 'card' && loc.text.cards.length > 0;
  const answeredOk = !inRetryIntro && step.t === 'q' && checked && pick !== null && step.item.opts[pick].correct;
  const heat = run >= 6 ? 'hot' : run >= 3 ? 'warm' : '';
  const stepCounter = `${Math.min(idx + 1, all.length)}/${all.length}`;
  const bar = (
    <header className="lhead">
      <div className="lbar">
        <button className="x" type="button" onClick={() => setLeaveTo(exitTo)} aria-label={t('lesson.close')}>✕</button>
        <div
          className={`prog ${heat}`}
          role="progressbar"
          aria-valuenow={Math.min(idx + (answeredOk ? 1 : 0), all.length)}
          aria-valuemin={0}
          aria-valuemax={all.length}
        >
          {run >= 2 && <span className="runlbl">{t('lesson.run', { n: run })}</span>}
          <i style={{ width: `${((idx + (answeredOk ? 1 : 0)) / all.length) * 100}%` }} />
        </div>
        <span className="lbar-count tabnum">{stepCounter}</span>
        {canPeek && (
          <button ref={peekBtnRef} className={`peekbtn${showTheory ? ' on' : ''}`} type="button" aria-expanded={showTheory} onClick={() => { playTap(); setShowTheory((v) => !v); }} title={t('lesson.peekTitle')}>
            <IconNotes size={16} /><span>{t('lesson.peekMaterial')}</span>
          </button>
        )}
      </div>
    </header>
  );
  const leaveBox = leaveTo && (
    <LeaveDialog
      titleId="leave-t"
      title={t('lesson.leaveTitle')}
      text={t('lesson.leaveText')}
      stayLabel={t('lesson.leaveStay')}
      leaveLabel={t('lesson.leaveGo')}
      onStay={() => setLeaveTo(null)}
      onLeave={() => leave(leaveTo)}
    />
  );
  const theoryPane = showTheory && (
    <>
      <div className="notes-backdrop" onClick={() => setShowTheory(false)} aria-hidden="true" />
      <aside className="notes-pane" aria-labelledby="peek-t">
        <div className="notes-head">
          <h3 id="peek-t">{t('lesson.peekTitle')}</h3>
          <button ref={notesCloseRef} className="notes-close" type="button" onClick={() => setShowTheory(false)} aria-label={t('lesson.peekClose')}>✕</button>
        </div>
        <div className="peekscroll" {...(ruShown && !loc.cardsTranslated ? { lang: 'ru' } : {})}>
          {loc.text.cards.map((c, i) => (
            <div key={i} className="peekcard">
              <h4>{c.heading}</h4>
              <Markup text={c.body} />
            </div>
          ))}
        </div>
        <button className="go notes-mobile-close" type="button" onClick={() => setShowTheory(false)}>{t('lesson.peekClose')}</button>
      </aside>
    </>
  );
  const head = null;
  const fallbackNote = (translated: boolean) => (ruShown && !translated ? <p className="mut small fallback">{t('fallback.note')}</p> : null);
  const nextBar = (label: string, onClick: () => void) => <div className="checkbar"><div className="in nextbar"><button className="go" onClick={() => { playTap(); onClick(); }}>{label}</button></div></div>;

  if (inRetryIntro) {
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <div className="lesson retry-intro step-anim" key="retry-intro">
          {head}
          <div className="end">
            <Mascot pose="thinking" size={112} anim="enter" />
            <h2>{t('lesson.retryBannerTitle')}</h2>
            <p className="mut">{t('lesson.retryBannerText')}</p>
            <p><b>{tp('lesson.retryBannerCount', extra.length)}</b></p>
          </div>
        </div>
        {nextBar(t('lesson.continue'), next)}
      </main>
    );
  }

  if (step.t === 'card') {
    const cardTranslated = loc.cardsTranslated;
    const cardLang = ruShown && !cardTranslated ? 'ru' : undefined;
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <div className="lesson step-anim" key={`card-${idx}`}>{head}
          {fallbackNote(cardTranslated)}
          <article className="card-stage" {...(cardLang ? { lang: cardLang } : {})}>
            <h2>{step.card.heading}</h2>
            <Markup text={step.card.body} />
            {step.card.images && step.card.images.length > 0 && (
              <div className="cardpics-wrap">
                <div className="cardpics">
                  {step.card.images.map((p) => {
                    const src = `${import.meta.env.BASE_URL}${p.file}`;
                    return (
                      <figure key={p.file}>
                        <button
                          type="button"
                          className="cardpic-btn"
                          data-testid="cardpic-trigger"
                          aria-label={t('lesson.zoomImage', { caption: p.caption })}
                          onClick={(e) => setLightbox({ src, caption: p.caption, trigger: e.currentTarget, lang: cardLang })}
                        >
                          <img src={src} alt={p.caption} loading="lazy" decoding="async" />
                          <span className="cardpic-zoom-hint" aria-hidden="true">⤢</span>
                        </button>
                        <figcaption>{p.caption}</figcaption>
                      </figure>
                    );
                  })}
                </div>
                <p className="cardpics-note">{t('lesson.aiDrawings')}</p>
              </div>
            )}
          </article>
        </div>
        {nextBar(t('lesson.next'), next)}
        {lightbox && (
          <ImageLightbox
            src={lightbox.src}
            caption={lightbox.caption}
            triggerEl={lightbox.trigger}
            lang={lightbox.lang}
            onClose={() => setLightbox(null)}
          />
        )}
      </main>
    );
  }

  if (step.t === 'flash') {
    const againFlash = () => {
      playTap();
      if (!step.retry) setExtra((e) => [...e, { ...step, retry: true }]);
      next();
    };
    return (
      <main className={`lessonpad${showTheory ? ' with-notes' : ''}`}>{bar}{leaveBox}
        <div className={`lesson-split${showTheory ? ' with-notes' : ''}`}>
          <div className="lesson step-anim" key={`flash-${idx}`}>
            {head}
            <div className="ex-head row tight">
              <span className="ex-kind">{t('lesson.flash')}</span>
              {step.retry && <span className="ex-retry">{t('lesson.retryTag')}</span>}
            </div>
            {fallbackNote(step.translated)}
            <button
              className={`flash${flip ? ' flip' : ''}`}
              type="button"
              onClick={() => { playFlip(); setFlip(!flip); }}
              aria-label={t('lesson.flashAria')}
              aria-pressed={flip}
              {...(ruShown && !step.translated ? { lang: 'ru' } : {})}
            >
              <span className="flash-inner">
                <span className="flash-face fa">
                  <span className="flash-face-label">{t('lesson.pairsColTerm')}</span>
                  <span className="flash-term">{step.text.term}</span>
                </span>
                <span className="flash-face fb">
                  <span className="flash-face-label">{t('lesson.pairsColDef')}</span>
                  <span className="flash-def">{step.text.definition}</span>
                </span>
              </span>
            </button>
            <p className="mut small center flash-hint">{flip ? t('lesson.flashFlippedHint') : t('lesson.flashHint')}</p>
            {originNote}
          </div>
          {theoryPane}
        </div>
        {flip ? (
          <div className="checkbar"><div className="in checkrow">
            <button className="btn alt skip" type="button" onClick={againFlash}>{t('lesson.flashAgain')}</button>
            <button className="go" type="button" onClick={() => { playOk(); next(); }}>{t('lesson.flashKnow')}</button>
          </div></div>
        ) : nextBar(t('lesson.next'), next)}
      </main>
    );
  }

  if (step.t === 'pairs') {
    return (
      <PairsStep
        key={`pairs-${idx}-${step.id}`}
        step={step}
        head={head}
        bar={bar}
        leaveBox={leaveBox}
        theoryBox={theoryPane}
        footerNote={originNote}
        withNotes={showTheory}
        ruShown={ruShown}
        onFinish={(hadMistake) => {
          const nextResults = [...results, { ok: !hadMistake }];
          setResults(nextResults);
          let nextBest = bestRun;
          if (!hadMistake) {
            const nextRun = run + 1;
            setRun(nextRun);
            if (nextRun > nextBest) { nextBest = nextRun; setBestRun(nextBest); }
          } else {
            setRun(0);
          }
          next(nextResults, nextBest);
        }}
        onSkip={() => {
          const nextResults = [...results, { ok: false }];
          setResults(nextResults);
          setRun(0);
          next(nextResults, bestRun);
        }}
      />
    );
  }

  if (step.t === 'sort') {
    const initialAttempt = getProgress().ex[step.ex.id]?.n ?? 0;
    return (
      <SortExerciseView
        key={`sort-${idx}-${step.ex.id}`}
        exercise={step.ex}
        loc={step.loc}
        status={step.status}
        retry={step.retry}
        initialAttempt={initialAttempt}
        bar={bar}
        leaveBox={leaveBox}
        theoryBox={theoryPane}
        withNotes={showTheory}
        ruShown={ruShown}
        head={head}
        footerNote={originNote}
        sources={sources}
        buttonLabel={idx + 1 >= all.length ? t('lesson.finish') : t('lesson.continue')}
        onCheck={(grade) => {
          updateProgress((p) => recordAnswer(p, step.ex.id, course.slug, grade.allCorrect));
        }}
        onContinue={(grade) => {
          const nextResults = step.retry
            ? results
            : [...results, { ok: grade.allCorrect, earned: grade.correctCount, possible: grade.total }];
          if (!step.retry) setResults(nextResults);
          const nextRun = grade.allCorrect ? run + 1 : 0;
          setRun(nextRun);
          const nextBest = Math.max(bestRun, nextRun);
          if (nextBest > bestRun) setBestRun(nextBest);
          next(nextResults, nextBest);
        }}
        onSkip={() => {
          const nextResults = step.retry
            ? results
            : [...results, { ok: false, earned: 0, possible: step.ex.cards.length }];
          if (!step.retry) setResults(nextResults);
          setRun(0);
          updateProgress((p) => recordAnswer(p, step.ex.id, course.slug, false));
          next(nextResults, bestRun);
        }}
      />
    );
  }

  const it = step.item;
  const correct = pick !== null && it.opts[pick].correct;
  const check = () => { if (pick !== null) answerQuestion(it.opts[pick].correct, it, step.retry); };
  const skip = () => answerQuestion(false, it, step.retry);
  const attempts = getProgress().ex[it.key]?.n ?? 0;
  return (
    <QuestionStepLayout
      stepKey={`q-${idx}-${it.key}`}
      head={head}
      bar={bar}
      leaveBox={leaveBox}
      theoryPane={theoryPane}
      withNotes={showTheory}
      item={it}
      retry={step.retry}
      pick={pick}
      checked={checked}
      correct={correct}
      attempts={attempts}
      ruShown={ruShown}
      footerNote={originNote}
      buttonLabel={idx + 1 >= all.length ? t('lesson.finish') : t('lesson.continue')}
      onPick={(i) => { playTap(); setPick(i); }}
      onCheck={check}
      onSkip={skip}
      onNext={() => { playTap(); next(); }}
    />
  );
}

function PairsStep({
  step,
  head,
  bar,
  leaveBox,
  theoryBox,
  footerNote,
  withNotes,
  ruShown,
  onFinish,
  onSkip,
}: {
  step: Extract<Step, { t: 'pairs' }>;
  head: React.ReactNode;
  bar: React.ReactNode;
  leaveBox: React.ReactNode;
  theoryBox: React.ReactNode;
  footerNote?: ReactNode;
  withNotes: boolean;
  ruShown: boolean;
  onFinish: (hadMistake: boolean) => void;
  onSkip: () => void;
}) {
  const { t } = useT();
  const leftList = useMemo(() => [...step.pairs].sort((a, b) => hash(`${step.id}:L:${a.id}`) - hash(`${step.id}:L:${b.id}`)), [step]);
  const rightList = useMemo(() => [...step.pairs].sort((a, b) => hash(`${step.id}:R:${a.id}`) - hash(`${step.id}:R:${b.id}`)), [step]);
  const [selLeft, setSelLeft] = useState<string | null>(null);
  const [selRight, setSelRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [badPair, setBadPair] = useState<{ l: string; r: string } | null>(null);
  const [hadMistake, setHadMistake] = useState(false);

  const matchedSet = useMemo(() => new Set(matched), [matched]);
  const done = matched.length === step.pairs.length;
  const pct = step.pairs.length > 0 ? Math.round((matched.length / step.pairs.length) * 100) : 0;

  useEffect(() => {
    if (!selLeft || !selRight) return;
    if (selLeft === selRight) {
      playOk();
      setMatched((m) => (m.includes(selLeft) ? m : [...m, selLeft]));
      setSelLeft(null);
      setSelRight(null);
    } else {
      playBad();
      setHadMistake(true);
      setBadPair({ l: selLeft, r: selRight });
      setSelLeft(null);
      setSelRight(null);
      const id = window.setTimeout(() => setBadPair(null), 480);
      return () => window.clearTimeout(id);
    }
  }, [selLeft, selRight]);

  useEffect(() => {
    if (!done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); playTap(); onFinish(hadMistake); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, hadMistake, onFinish]);

  return (
    <main className={`lessonpad${withNotes ? ' with-notes' : ''}`}>{bar}{leaveBox}
      <div className={`lesson-split${withNotes ? ' with-notes' : ''}`}>
        <div className="lesson step-anim">
          {head}
          <div className="ex-head row tight">
            <span className="ex-kind">{t('lesson.kind.pairs')}</span>
          </div>
          {ruShown && !step.translated && <p className="mut small fallback">{t('fallback.note')}</p>}
          <div className="q-stage">
            <div className="q">{t('lesson.pairsPrompt')}</div>
            <div className="pairs-progress-row">
              <div className="pairs-track" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
              <span className="pairs-count tabnum">{t('lesson.pairsProgress', { done: matched.length, total: step.pairs.length })}</span>
            </div>
          </div>
          <div className="pairs-grid" {...(ruShown && !step.translated ? { lang: 'ru' } : {})}>
            <div className="pairs-col">
              <div className="pairs-col-head">{t('lesson.pairsColTerm')}</div>
              {leftList.map((p) => {
                const isMatched = matchedSet.has(p.id);
                const isSel = selLeft === p.id;
                const isBad = badPair?.l === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isMatched}
                    className={`pair-btn term-side${isMatched ? ' ok' : ''}${isSel ? ' sel' : ''}${isBad ? ' bad' : ''}`}
                    onClick={() => { playTap(); setBadPair(null); setSelLeft(isSel ? null : p.id); }}
                  >
                    <span className="pair-text">{p.term}</span>
                    {isMatched && <span className="pair-check" aria-hidden="true"><IconCheck size={14} /></span>}
                  </button>
                );
              })}
            </div>
            <div className="pairs-col">
              <div className="pairs-col-head">{t('lesson.pairsColDef')}</div>
              {rightList.map((p) => {
                const isMatched = matchedSet.has(p.id);
                const isSel = selRight === p.id;
                const isBad = badPair?.r === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isMatched}
                    className={`pair-btn def-side${isMatched ? ' ok' : ''}${isSel ? ' sel' : ''}${isBad ? ' bad' : ''}`}
                    onClick={() => { playTap(); setBadPair(null); setSelRight(isSel ? null : p.id); }}
                  >
                    <span className="pair-text">{p.definition}</span>
                    {isMatched && <span className="pair-check" aria-hidden="true"><IconCheck size={14} /></span>}
                  </button>
                );
              })}
            </div>
          </div>
          {badPair && <p className="pairs-err small" role="status">{t('lesson.pairsMistake')}</p>}
          {footerNote}
        </div>
        {theoryBox}
      </div>
      {done ? (
        <div className="checkbar ok"><div className="in checkbar-feedback">
          <div className="verdict">
            <span className="verdict-circle" aria-hidden="true"><StarBurst /><IconCheck size={32} /></span>
            <div className="verdict-body"><div className="verdict-title">{t('lesson.pairsDone')}</div></div>
          </div>
          <button className="go checkbar-next" type="button" onClick={() => { playTap(); onFinish(hadMistake); }}>{t('lesson.continue')}</button>
        </div></div>
      ) : (
        <div className="checkbar"><div className="in checkrow">
          <button className="btn alt skip" type="button" onClick={() => { playTap(); onSkip(); }}>{t('lesson.skip')}</button>
          <button className="go" type="button" disabled>{t('lesson.continue')}</button>
        </div></div>
      )}
    </main>
  );
}

function buildDueSnapshot(): { id: string; c?: string }[] {
  const p = getProgress();
  return dueForReview(p).map((id) => ({ id, c: p.ex[id]?.c }));
}

/** Живая тренировка ошибок и интервальных повторений со всех пройденных уроков. */
export function ReviewSession() {
  const { t, lang } = useT();
  const [retryKey, setRetryKey] = useState(0);
  const progress = useProgress();
  const shown = useAsync(loadShown, []);
  const manifest = useAsync(loadManifest, []);
  const [dueSnapshot, setDueSnapshot] = useState(buildDueSnapshot);
  const liveSlugs = useMemo(
    () => (manifest.state === 'ready' ? new Set(manifest.value.courses.map((c) => c.slug)) : null),
    [manifest.state, manifest.state === 'ready' ? manifest.value : null],
  );
  const sessionIds = useMemo(() => {
    if (shown.state !== 'ready' || !liveSlugs) return null;
    return dueSnapshot
      .filter(({ id, c }) => shown.value.has(id) && !!c && liveSlugs.has(c))
      .slice(0, REVIEW_SESSION_SIZE)
      .map((x) => x.id);
  }, [dueSnapshot, shown.state, shown.state === 'ready' ? shown.value : null, liveSlugs]);
  const slugs = useMemo(() => {
    if (!sessionIds || !liveSlugs) return null;
    const byId = new Map(dueSnapshot.map((x) => [x.id, x.c]));
    return [...new Set(sessionIds.map((id) => byId.get(id)).filter((c): c is string => !!c && liveSlugs.has(c)))];
  }, [sessionIds, dueSnapshot, liveSlugs]);
  const loaded = useAsync(
    async () =>
      slugs === null
        ? null
        : Promise.all(slugs.map(async (s) => ({ slug: s, c: await loadCourse(s), ov: await loadLangCourse(lang, s) }))),
    [slugs ? slugs.join('|') : null, lang],
  );

  if (shown.state === 'error') return <Page><ErrorBox message={shown.message} offline={shown.offline} onRetry={shown.retry} /></Page>;
  if (manifest.state === 'error') return <Page><ErrorBox message={manifest.message} offline={manifest.offline} onRetry={manifest.retry} /></Page>;
  if (loaded.state === 'error') return <Page><ErrorBox message={loaded.message} offline={loaded.offline} onRetry={loaded.retry} /></Page>;
  if (shown.state === 'loading' || manifest.state === 'loading' || loaded.state === 'loading' || !loaded.value || !sessionIds) {
    return <Page><Loading what="lesson" /></Page>;
  }

  const byEx = new Map<string, { course: string; ex: SingleChoice | CaseDecision; ov: CourseOverlay | null }>();
  for (const { slug, c, ov } of loaded.value) {
    for (const u of c.units) {
      for (const l of u.lessons) {
        for (const e of l.exercises) {
          if (e.type === 'sort') continue;
          byEx.set(e.id, { course: slug, ex: e, ov });
        }
      }
    }
  }
  const items = sessionIds
    .filter((id) => shown.value.has(id) && byEx.has(id))
    .map((id) => {
      const hit = byEx.get(id)!;
      return { courseSlug: hit.course, item: toItem(hit.ex, progress.ex[id]?.n ?? 0, hit.ov) };
    });

  if (!items.length) {
    return (
      <Page title={t('review.titleSession')} back={{ to: href.review, label: t('review.backList') }}>
        <div className="state">{t('review.empty')}</div>
        <div className="center"><a className="btn" href={href.home}>{t('back.home')}</a></div>
      </Page>
    );
  }

  return (
    <ReviewRunner
      key={`${lang}:${sessionIds.join(',')}:${retryKey}`}
      initialItems={items}
      manifest={manifest.value}
      lang={lang}
      onRetry={() => setRetryKey((k) => k + 1)}
      onNextBatch={() => {
        setDueSnapshot(buildDueSnapshot());
        setRetryKey((k) => k + 1);
      }}
    />
  );
}

function ReviewRunner({
  initialItems,
  manifest,
  lang,
  onRetry,
  onNextBatch,
}: {
  initialItems: { courseSlug: string; item: Item }[];
  manifest: Manifest;
  lang: Lang;
  onRetry: () => void;
  onNextBatch: () => void;
}) {
  const { t, tp } = useT();
  const progress = useProgress();
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<{ ok: boolean }[]>([]);
  const [extra, setExtra] = useState<{ courseSlug: string; item: Item; retry: true }[]>([]);
  const [inRetryIntro, setInRetryIntro] = useState(false);
  const [retryIntroShown, setRetryIntroShown] = useState(false);
  const [finished, setFinished] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [bestRun, setBestRun] = useState(0);
  const all = useMemo(() => [...initialItems.map((x) => ({ ...x, retry: false })), ...extra], [initialItems, extra]);
  const ruShown = lang !== 'ru';
  const hasAnswered = results.length > 0 || checked;
  const leave = (to: string) => {
    setLeaveTo(null);
    window.location.hash = to;
  };
  const handleRequestClose = () => {
    if (!hasAnswered) leave(href.review);
    else setLeaveTo(href.review);
  };

  const finish = (rs: { ok: boolean }[]) => {
    const okCount = rs.filter((r) => r.ok).length;
    const now = new Date();
    updateProgress((p) => completeReviewSession(p, okCount, rs.length, now, 0).progress);
    playFinish(okCount === rs.length && rs.length > 0);
    setFinished(true);
  };

  const next = () => {
    setPick(null);
    setChecked(false);
    if (inRetryIntro) {
      setInRetryIntro(false);
      setIdx((i) => i + 1);
      return;
    }
    if (idx + 1 === initialItems.length && extra.length > 0 && !retryIntroShown) {
      setRetryIntroShown(true);
      setInRetryIntro(true);
      return;
    }
    if (idx + 1 >= all.length) finish(results);
    else setIdx(idx + 1);
  };

  const entry = all[idx];
  const answer = (ok: boolean) => {
    if (!entry) return;
    setChecked(true);
    if (ok) playOk(); else playBad();
    if (!entry.retry) setResults((r) => [...r, { ok }]);
    const nextRun = ok ? run + 1 : 0;
    setRun(nextRun);
    if (nextRun > bestRun) setBestRun(nextRun);
    if (!ok && !entry.retry) {
      const order = optionOrder(`${entry.item.key}#retry`, entry.item.opts.length, 0);
      setExtra((e) => [...e, { courseSlug: entry.courseSlug, retry: true, item: { ...entry.item, opts: order.map((i) => entry.item.opts[i]) } }]);
    }
    updateProgress((p) => recordAnswer(p, entry.item.exId ?? entry.item.key, entry.courseSlug, ok, undefined, entry.retry));
  };

  useEffect(() => {
    if (finished || !all.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (leaveTo) {
        if (e.key === 'Escape') { e.preventDefault(); setLeaveTo(null); }
        return;
      }
      if (inRetryIntro) {
        if (e.key === 'Enter') { e.preventDefault(); next(); }
        return;
      }
      if (!entry) return;
      if (!checked && ['1', '2', '3', '4'].includes(e.key)) {
        const n = Number(e.key) - 1;
        if (n < entry.item.opts.length) { e.preventDefault(); playTap(); setPick(n); }
      } else if (e.key === 'Enter') {
        if (!checked && pick !== null) { e.preventDefault(); answer(entry.item.opts[pick].correct); }
        else if (checked) { e.preventDefault(); next(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, leaveTo, all, idx, checked, pick, inRetryIntro, run, bestRun, results, extra, retryIntroShown]);

  if (finished) {
    const ok = results.filter((r) => r.ok).length;
    const pct = results.length > 0 ? Math.round((ok / results.length) * 100) : 100;
    const wrong = results.length - ok;
    const perfect = !wrong && results.length > 0;
    const remainingDue = dueForReview(progress).length;
    return (
      <main className="page lessonpad">
        <div className={`end end-reward-panel step-anim${perfect ? ' perfect' : ''}`}>
          {perfect && <Confetti />}
          <Mascot pose={perfect ? 'congrats' : 'joy'} size={118} anim={perfect ? 'cheer' : 'enter'} />
          <h1>{perfect ? t('review.endPerfect') : t('review.endTitle')}</h1>
          <div className="endstats">
            <div className={`es pct${wrong ? '' : ' full'}`}><b>{t('end.scorePct')}</b><span className="tabnum">{pct}%</span></div>
            <div className={`es acc${wrong ? '' : ' full'}`}><b>{t('end.acc')}</b><span className="tabnum">{ok}/{results.length}</span></div>
          </div>
          <p>{t('end.result', { ok, total: results.length })} {wrong ? t('end.mistakes') : t('end.clean')}</p>
        </div>
        <div className="checkbar ok"><div className="in">
          <div className="row" style={{ justifyContent: 'center' }}>
            <a className="btn alt" href={href.review}>{t('review.backList')}</a>
          </div>
          {remainingDue > 0 ? (
            <button
              className="go"
              type="button"
              onClick={() => {
                playTap();
                onNextBatch();
              }}
            >
              {t('review.again')}
            </button>
          ) : (
            <a className="go" style={{ textAlign: 'center' }} href={href.home}>{t('back.home')}</a>
          )}
          {wrong > 0 && (
            <a
              className="btn ghost end-retry"
              href={href.reviewSession}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                playTap();
                onRetry();
              }}
            >
              {t('end.retry')}
            </a>
          )}
        </div></div>
      </main>
    );
  }

  const answeredOk = !inRetryIntro && checked && pick !== null && entry.item.opts[pick].correct;
  const heat = run >= 6 ? 'hot' : run >= 3 ? 'warm' : '';
  const bar = (
    <header className="lhead">
      <div className="lbar">
        <button className="x" type="button" onClick={handleRequestClose} aria-label={t('review.close')}>✕</button>
        <div
          className={`prog ${heat}`}
          role="progressbar"
          aria-valuenow={Math.min(idx + (answeredOk ? 1 : 0), all.length)}
          aria-valuemin={0}
          aria-valuemax={all.length}
        >
          {run >= 2 && <span className="runlbl">{t('lesson.run', { n: run })}</span>}
          <i style={{ width: `${((idx + (answeredOk ? 1 : 0)) / all.length) * 100}%` }} />
        </div>
        <span className="lbar-count tabnum">{Math.min(idx + 1, all.length)}/{all.length}</span>
      </div>
    </header>
  );
  const leaveBox = leaveTo && (
    <LeaveDialog
      titleId="rv-leave-t"
      title={t('review.leaveTitle')}
      text={t('review.leaveText')}
      stayLabel={t('lesson.leaveStay')}
      leaveLabel={t('lesson.leaveGo')}
      testId="review-leave-dialog"
      onStay={() => setLeaveTo(null)}
      onLeave={() => leave(leaveTo)}
    />
  );

  if (inRetryIntro) {
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <div className="lesson retry-intro step-anim">
          <div className="end">
            <Mascot pose="thinking" size={112} anim="enter" />
            <h2>{t('lesson.retryBannerTitle')}</h2>
            <p className="mut">{t('lesson.retryBannerText')}</p>
            <p><b>{tp('lesson.retryBannerCount', extra.length)}</b></p>
          </div>
        </div>
        <div className="checkbar"><div className="in nextbar"><button className="go" type="button" onClick={() => { playTap(); next(); }}>{t('lesson.continue')}</button></div></div>
      </main>
    );
  }

  const it = entry.item;
  const correct = pick !== null && it.opts[pick].correct;
  return (
    <QuestionStepLayout
      stepKey={`rv-${idx}-${it.key}`}
      head={null}
      bar={bar}
      leaveBox={leaveBox}
      theoryPane={null}
      withNotes={false}
      item={it}
      retry={entry.retry}
      pick={pick}
      checked={checked}
      correct={correct}
      attempts={0}
      ruShown={ruShown}
      buttonLabel={idx + 1 >= all.length ? t('lesson.finish') : t('lesson.continue')}
      onPick={(i) => { playTap(); setPick(i); }}
      onCheck={() => { if (pick !== null) answer(it.opts[pick].correct); }}
      onSkip={() => answer(false)}
      onNext={() => { playTap(); next(); }}
    />
  );
}

function QuestionStepLayout({
  stepKey,
  head,
  bar,
  leaveBox,
  theoryPane,
  footerNote,
  withNotes,
  item,
  retry,
  pick,
  checked,
  correct,
  attempts,
  ruShown,
  buttonLabel,
  onPick,
  onCheck,
  onSkip,
  onNext,
}: {
  stepKey: string;
  head: React.ReactNode;
  bar: React.ReactNode;
  leaveBox: React.ReactNode;
  theoryPane: React.ReactNode;
  footerNote?: ReactNode;
  withNotes: boolean;
  item: Item;
  retry?: boolean;
  pick: number | null;
  checked: boolean;
  correct: boolean;
  attempts: number;
  ruShown: boolean;
  buttonLabel: string;
  onPick: (i: number) => void;
  onCheck: () => void;
  onSkip: () => void;
  onNext: () => void;
}) {
  const { t, tp, lang } = useT();
  const [checkbarH, setCheckbarH] = useState(0);
  const kindLabel = item.kind === 'case' ? t('lesson.kind.case') : item.kind === 'term' ? t('lesson.kind.term') : null;
  const showSubject = item.kind === 'case' && item.subject && (lang === 'ru' || !item.translated);
  const ruAttr = ruShown && !item.translated ? { lang: 'ru' as const } : {};
  const padStyle = checked && checkbarH > 0 ? ({ paddingBottom: `${checkbarH + 30}px` } as const) : undefined;

  return (
    <main className={`lessonpad${checked ? ' checked' : ''}${withNotes ? ' with-notes' : ''}`} style={padStyle}>
      {bar}
      {leaveBox}
      <div className={`lesson-split${withNotes ? ' with-notes' : ''}`}>
        <div className="lesson step-anim" key={stepKey}>
          {head}
          {(kindLabel || retry) && (
            <div className="ex-head row tight">
              {kindLabel && <span className={`ex-kind${item.kind === 'case' ? ' is-case' : ''}`}>{kindLabel}</span>}
              {retry && <span className="ex-retry">{t('lesson.retryTag')}</span>}
            </div>
          )}
          {ruShown && !item.translated && <p className="mut small fallback">{t('fallback.note')}</p>}

          <div {...ruAttr}>
            {item.kind === 'case' ? (
              <>
                <section className="case-card" aria-label={t('lesson.caseSituation')}>
                  <div className="case-label">{t('lesson.caseSituation')}</div>
                  {item.title && <h2 className="case-title">{item.title}</h2>}
                  {showSubject && item.subject && (
                    <div className="case-subject">
                      <span className="case-subject-name">{item.subject.name}</span>
                      {item.subject.role && <span className="case-subject-role">{item.subject.role}</span>}
                    </div>
                  )}
                  <p className="case-text">{item.prompt}</p>
                </section>
                <div className="opt-group-label">{t('lesson.casePrompt')}</div>
              </>
            ) : (
              <div className="q-stage">
                <div className="q">{item.prompt}</div>
              </div>
            )}

            <div
              className="opt-group"
              role="radiogroup"
              aria-label={t('lesson.options')}
              onKeyDown={(e) => {
                if (checked || item.opts.length === 0) return;
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft') return;
                e.preventDefault();
                const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
                const curIdx = pick ?? (delta > 0 ? -1 : 0);
                const nextIdx = (curIdx + delta + item.opts.length) % item.opts.length;
                onPick(nextIdx);
                const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
                buttons[nextIdx]?.focus();
              }}
            >
              {item.opts.map((o, i) => {
                const isPicked = pick === i;
                const cls = checked
                  ? (o.correct ? 'ok' : isPicked ? 'bad' : 'muted')
                  : isPicked ? 'sel' : '';
                return (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={isPicked}
                    className={`opt${cls ? ` ${cls}` : ''}`}
                    disabled={checked}
                    onClick={() => onPick(i)}
                  >
                    <span className="opt-row">
                      <span className="opt-marker" aria-hidden="true">
                        {checked && o.correct ? (
                          <IconCheck size={15} />
                        ) : checked && isPicked ? (
                          <IconCross size={13} />
                        ) : (
                          <>
                            <span className="opt-key-num">{i + 1}</span>
                            <span className="opt-dot" />
                          </>
                        )}
                      </span>
                      <span className="opt-txt">{o.text}</span>
                    </span>
                    {checked && (isPicked || o.correct) && o.note && (
                      <span className="onote">{o.note}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {!checked && <p className="mut small kb-hint">{t('lesson.kbHint')}</p>}
          {attempts > 1 && !checked && <p className="mut small opt-seen">{t('lesson.seen', { n: attempts, times: tp('times', attempts) })}</p>}
          {footerNote}
        </div>
        {theoryPane}
      </div>

      {!checked ? (
        <div className="checkbar"><div className="in checkrow">
          <button className="btn alt skip" type="button" onClick={onSkip}>{t('lesson.skip')}</button>
          <button className="go" type="button" disabled={pick === null} onClick={onCheck}>{t('lesson.check')}</button>
        </div></div>
      ) : (
        <FeedbackBar
          correct={correct}
          item={item}
          ruShown={ruShown}
          buttonLabel={buttonLabel}
          onNext={onNext}
          onHeightChange={setCheckbarH}
        />
      )}
    </main>
  );
}

function FeedbackBar({
  correct,
  item,
  ruShown,
  buttonLabel,
  onNext,
  onHeightChange,
}: {
  correct: boolean;
  item: Item;
  ruShown: boolean;
  buttonLabel: string;
  onNext: () => void;
  onHeightChange?: (h: number) => void;
}) {
  const { t } = useT();
  const barRef = useRef<HTMLDivElement>(null);
  const rightOpt = item.opts.find((o) => o.correct);
  const rightOption = !correct ? rightOpt?.text : undefined;
  // Пояснение всегда показываем открыто; для разборов случаев без общего explanation
  // берём пояснение верного варианта, чтобы оно было сразу читаемым даже при прокрутке.
  const visibleExplanation = item.explanation || (item.kind === 'case' && rightOpt?.note ? rightOpt.note : '');

  useEffect(() => {
    if (!onHeightChange || !barRef.current) return;
    const el = barRef.current;
    const update = () => onHeightChange(el.getBoundingClientRect().height);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeightChange, visibleExplanation, rightOption]);

  return (
    <div ref={barRef} className={`checkbar ${correct ? 'ok' : 'bad'}`} aria-live="polite">
      <div className="in checkbar-feedback">
        <div className="verdict verdict-rich">
          <div className="verdict-top">
            <span className="verdict-circle" aria-hidden="true">
              {correct ? <><StarBurst /><IconCheck size={26} /></> : <IconCross size={24} />}
            </span>
            <div className="verdict-head" {...(ruShown && !item.translated ? { lang: 'ru' } : {})}>
              <div className="verdict-title">{correct ? t('lesson.correct') : t('lesson.rightAnswer')}</div>
              {rightOption && <p className="rightans">{rightOption}</p>}
            </div>
          </div>
          {visibleExplanation && (
            <div className="verdict-extra" {...(ruShown && !item.translated ? { lang: 'ru' } : {})}>
              <div className="feedback-expl">
                <span className="feedback-expl-label">{t('lesson.explanationLabel')}</span>
                <p>{visibleExplanation}</p>
              </div>
            </div>
          )}
        </div>
        <button className={`go checkbar-next${correct ? '' : ' bad'}`} type="button" onClick={onNext}>{buttonLabel}</button>
      </div>
    </div>
  );
}

