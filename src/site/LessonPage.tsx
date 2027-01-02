import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { CaseDecision, Exercise, IntroCard, LessonOrigin, SingleChoice, SortExercise, Term } from '../content-model/types';
import { buildSortDemoRuntime } from '../content-model/sortDemoFixture';
import { shownStatus, type ShownStatus } from '../content-model/status';
import type { CourseOverlay, Manifest, SiteCourse, SiteLesson } from '../content-model/siteData';
import { loadCourse, loadLangCourse, loadLangManifest, loadManifest, loadShown, useAsync } from './data';
import { useT, type Key, type Lang } from './i18n';
import { hash, href, interleave, optionOrder, REVIEW_PREFIX, reviewPool, termPairRounds, termQuestions, type TermPair } from './logic';
import { displayLessonTitle, locCourseMeta, locExercise, locLesson, locTerm, type Loc, type LocExercise } from './localize';
import { SortExerciseView } from './SortExerciseView';
import { Markup } from './md';
import { playBad, playFinish, playFlip, playOk, playTap } from './sound';
import { getProgress, updateProgress, useProgress } from './state';
import { completeLesson, completeReviewSession, dayKey, dueForReview, LESSON_PASS_PCT, recordAnswer, visitLesson } from './store';
import { ErrorBox, Loading, Page } from './ui';
import { Confetti } from './fx';
import { IconCheck, IconCross, IconNotes, Mascot, type Pose } from './icons';
import { ImageLightbox } from './ImageLightbox';
import { resolveFocusTrapIndex, shouldDismissOnBackdropClick } from './modulePickerLogic';
import { computeNewlyUnlockedNodeIds, enqueueUnlockedNodes } from './nodeUnlock';
import { computeFeedbackScrollDelta, computeStepCounter, hasMoreScrollContent } from './lessonUiLogic';
import { LessonProgressBar } from './LessonProgressBar';
import { resolveLessonProgressBiome, type ProgressStepStatus } from './lessonProgressModel';

const DIALOG_FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), [tabindex="0"]';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function LessonNotesDrawer({
  cards,
  ruLang,
  triggerRef,
  onClose,
}: {
  cards: IntroCard[];
  ruLang: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const { t } = useT();
  const dialogRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pointerStartedInsideRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [hasMore, setHasMore] = useState(false);

  const syncScrollHint = () => {
    const el = scrollRef.current;
    if (!el) {
      setHasMore(false);
      return;
    }
    setHasMore(
      hasMoreScrollContent({
        scrollTop: el.scrollTop,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      }),
    );
  };

  useEffect(() => {
    const prevFocused =
      triggerRef.current ??
      (document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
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

    const onHash = () => onCloseRef.current();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('hashchange', onHash);
      document.body.style.overflow = prevOverflow;
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus({ preventScroll: true });
      }
    };
  }, [triggerRef]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
    const raf = window.requestAnimationFrame(syncScrollHint);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncScrollHint) : null;
    ro?.observe(el);
    window.addEventListener('resize', syncScrollHint);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', syncScrollHint);
    };
  }, [cards]);

  const biome =
    typeof document !== 'undefined'
      ? document.querySelector('.lessonview')?.getAttribute('data-lesson-biome') ?? 'archive'
      : 'archive';

  return createPortal(
    <div
      className="lessonview lessonnotes-portal"
      data-lesson-biome={biome}
    >
      <div
        className="notes-backdrop"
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
            onClose();
          }
        }}
        aria-hidden="true"
      />
      <aside
        ref={dialogRef}
        id="lesson-notes-dialog"
        className="notes-pane"
        role="dialog"
        aria-modal="true"
        aria-labelledby="peek-t"
        onPointerDown={() => {
          pointerStartedInsideRef.current = true;
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="notes-head">
          <h2 id="peek-t">{t('lesson.peekTitle')}</h2>
          <button
            ref={closeBtnRef}
            className="notes-close"
            type="button"
            onClick={onClose}
            aria-label={t('lesson.peekClose')}
          >
            ✕
          </button>
        </div>
        <div className={`peekscroll-wrap${hasMore ? ' has-more' : ''}`}>
          <div
            ref={scrollRef}
            className="peekscroll"
            onScroll={syncScrollHint}
            {...(ruLang ? { lang: 'ru' } : {})}
          >
            {cards.map((c, i) => (
              <div key={i} className="peekcard">
                <h3>{c.heading}</h3>
                <Markup text={c.body} />
              </div>
            ))}
          </div>
          {hasMore && (
            <div className="peekscroll-more" aria-hidden="true">
              <span className="peekscroll-arrow">↓</span>
            </div>
          )}
        </div>
        <button className="go notes-mobile-close" type="button" onClick={onClose}>
          {t('lesson.peekClose')}
        </button>
      </aside>
    </div>,
    document.body,
  );
}

function scrollStepToTop() {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

function LessonEndScreen({
  title,
  context,
  passed,
  perfect,
  mascotPose,
  mascotAnim,
  ok,
  total,
  pct,
  note,
  secondaryNote,
  originNote,
  actions,
}: {
  title: string;
  context?: string;
  passed: boolean;
  perfect: boolean;
  mascotPose: Pose;
  mascotAnim: 'enter' | 'cheer';
  ok: number;
  total: number;
  pct: number;
  note?: string;
  secondaryNote?: string;
  originNote?: ReactNode;
  actions: ReactNode;
}) {
  const { t } = useT();
  return (
    <main className="page lessonpad lesson-end-page">
      <div className="end-sheet step-anim">
        <section className={`end end-reward-panel${passed ? ' is-passed' : ' is-not-passed'}${perfect ? ' perfect' : ''}`}>
          {perfect && <Confetti />}
          <Mascot pose={mascotPose} size={104} anim={mascotAnim} />
          {context && <p className="end-lesson-title">{context}</p>}
          <h1>{title}</h1>
          {total > 0 && (
            <div className="end-summary">
              <div className="end-score tabnum">{pct}%</div>
              <div className="end-score-detail tabnum">{t('end.scoreOf', { ok, total })}</div>
            </div>
          )}
          {(note || secondaryNote) && (
            <div className="end-notes">
              {note && <p className="end-note">{note}</p>}
              {secondaryNote && <p className="end-note-sub">{secondaryNote}</p>}
            </div>
          )}
        </section>
        {originNote}
        <div className="end-actions">
          {actions}
        </div>
      </div>
    </main>
  );
}

function RetryIntroView({ count }: { count: number }) {
  const { t, tp } = useT();
  return (
    <div className="lesson retry-intro step-anim">
      <section className="retry-card">
        <Mascot pose="thinking" size={96} anim="enter" />
        <h1>{t('lesson.retryBannerTitle')}</h1>
        <p className="retry-text">{t('lesson.retryBannerText')}</p>
        <p className="retry-count tabnum">{tp('lesson.retryBannerCount', count)}</p>
      </section>
    </div>
  );
}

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
        <h2 id={titleId}>{title}</h2>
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
  | { t: 'flash'; term: Term; text: { term: string; definition: string }; tstatus?: ShownStatus; translated: boolean; retry?: boolean; originIdx?: number }
  | { t: 'pairs'; id: string; pairs: TermPair[]; status: ShownStatus; tstatus?: ShownStatus; translated: boolean }
  | { t: 'sort'; ex: SortExercise; loc: SortLoc; status: ShownStatus; retry?: boolean }
  | { t: 'q'; item: Item; retry?: boolean; originIdx?: number };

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
  /** Статусы основных шагов для меток ошибок/исправлений на шкале прогресса. */
  const [stepStatuses, setStepStatuses] = useState<ProgressStepStatus[]>(() => steps.map(() => 'pending'));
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
  const exitTo = demo ? href.home : href.course(course.slug, unitId);
  useEffect(() => {
    setShowTheory(false);
    scrollStepToTop();
  }, [idx, inRetryIntro, finished]);
  useEffect(() => {
    if (finished) return;
    history.pushState({ lessonGuard: true }, '');
    const onPop = () => { history.pushState({ lessonGuard: true }, ''); setShowTheory(false); setLeaveTo((cur) => cur ?? exitTo); };
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
      if (!a || a.closest('.leavebox')) return;
      e.preventDefault();
      setShowTheory(false);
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
  const reviewCardsByEx = useMemo(() => {
    if (!review) return null;
    const map = new Map<string, { cards: IntroCard[]; cardsTranslated: boolean }>();
    for (const l of unit.lessons) {
      const ll = locLesson(l, ov);
      if (ll.text.cards.length === 0) continue;
      for (const e of l.exercises) {
        map.set(e.id, { cards: ll.text.cards, cardsTranslated: ll.cardsTranslated });
      }
    }
    return map;
  }, [review, unit.lessons, ov]);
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

  const markStep = (index: number, status: ProgressStepStatus) => {
    if (index < 0 || index >= steps.length) return;
    setStepStatuses((prev) => {
      if (prev[index] === status) return prev;
      const nextArr = prev.length === steps.length ? prev.slice() : steps.map((_, i) => prev[i] ?? 'pending');
      nextArr[index] = status;
      return nextArr;
    });
  };

  const step = all[idx];
  const next = (overrideResults?: StepResult[], overrideBestRun?: number) => {
    if (!inRetryIntro && step?.t === 'card') {
      markStep(idx, 'ok');
    }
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

  const completeFlashStep = (cur: Extract<Step, { t: 'flash' }>) => {
    if (cur.retry) {
      if (cur.originIdx !== undefined) markStep(cur.originIdx, 'fixed');
    } else {
      markStep(idx, 'ok');
    }
    next();
  };

  const answerQuestion = (ok: boolean, curItem: Item, isRetry?: boolean, originIdx?: number) => {
    setChecked(true);
    if (ok) playOk(); else playBad();
    if (!isRetry) setResults((r) => [...r, { ok }]);
    const nextRun = ok ? run + 1 : 0;
    setRun(nextRun);
    if (nextRun > bestRun) setBestRun(nextRun);
    if (!isRetry) {
      markStep(idx, ok ? 'ok' : 'error');
    } else if (ok && originIdx !== undefined) {
      markStep(originIdx, 'fixed');
    }
    // Ошибка (или пропуск) возвращает вопрос в конец урока с другим порядком вариантов, но один раз.
    if (!ok && !isRetry) {
      const order = optionOrder(`${curItem.key}#retry`, curItem.opts.length, 0);
      setExtra((e) => [...e, { t: 'q', retry: true, originIdx: idx, item: { ...curItem, opts: order.map((i) => curItem.opts[i]) } }]);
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
        else if (e.key === 'Enter') { e.preventDefault(); playTap(); completeFlashStep(cur); }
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
            answerQuestion(cur.item.opts[pick].correct, cur.item, cur.retry, cur.originIdx);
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
    const passed = pct >= LESSON_PASS_PCT;
    const perfect = passed && !wrong && total > 0;
    const mapHref = demo ? href.home : href.course(course.slug, unitId);
    const retryHref = demo ? href.demoSort : href.lesson(course.slug, lesson.id);
    const handleRetryClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      playTap();
      onRetry();
    };
    const note = total === 0
      ? t('end.read')
      : !passed
        ? t('end.notPassedText', { min: LESSON_PASS_PCT })
        : wrong === 0
          ? t('end.clean')
          : !demo
            ? t('end.mistakes')
            : undefined;
    const secondaryNote = total > 0 && !passed && wrong > 0 && !demo ? t('end.mistakes') : undefined;
    return (
      <LessonEndScreen
        title={passed ? t('end.title') : t('end.notPassedTitle')}
        context={loc.text.title}
        passed={passed}
        perfect={perfect}
        mascotPose={passed ? (perfect ? 'congrats' : 'joy') : 'thinking'}
        mascotAnim={passed && perfect ? 'cheer' : 'enter'}
        ok={ok}
        total={total}
        pct={pct}
        note={note}
        secondaryNote={secondaryNote}
        originNote={originNote}
        actions={
          passed ? (
            <>
              <a className="go" href={mapHref}>{t('end.toMap')}</a>
              {wrong > 0 && !demo && (
                <a className="btn alt" href={href.reviewSession}>{t('end.repeat')}</a>
              )}
              <a className="btn ghost end-retry" href={retryHref} onClick={handleRetryClick}>
                {t('end.retry')}
              </a>
            </>
          ) : (
            <>
              <a className="go end-retry" href={retryHref} onClick={handleRetryClick}>
                {t('end.retry')}
              </a>
              {wrong > 0 && !demo && (
                <a className="btn alt" href={href.reviewSession}>{t('end.repeat')}</a>
              )}
              <a className="btn ghost" href={mapHref}>{t('end.toMap')}</a>
            </>
          )
        }
      />
    );
  }

  const currentExId =
    step.t === 'q' ? step.item.exId : step.t === 'sort' ? step.ex.id : undefined;
  const activeNotes = review
    ? (currentExId ? reviewCardsByEx?.get(currentExId) ?? null : null)
    : loc.text.cards.length > 0
      ? { cards: loc.text.cards, cardsTranslated: loc.cardsTranslated }
      : null;
  const canPeek = !inRetryIntro && step.t !== 'card' && !!activeNotes && activeNotes.cards.length > 0;
  const answeredOk = !inRetryIntro && step.t === 'q' && checked && pick !== null && step.item.opts[pick].correct;
  const answeredWrong = !inRetryIntro && step.t === 'q' && checked && (pick === null || !step.item.opts[pick].correct);
  const counterState = computeStepCounter({
    idx,
    mainCount: steps.length,
    extraCount: extra.length,
    inRetryIntro,
    answeredOk,
    answeredWrong,
  });
  const stepCounter =
    counterState.phase === 'retry'
      ? `${t('lesson.retryShort')} ${counterState.current}/${counterState.total}`
      : `${counterState.current}/${counterState.total}`;
  const bar = (
    <header className="lhead">
      <div className="lbar">
        <button className="x" type="button" onClick={() => setLeaveTo(exitTo)} aria-label={t('lesson.close')}>✕</button>
        <LessonProgressBar
          current={counterState.barValue}
          total={counterState.barMax}
          biome={resolveLessonProgressBiome(course.slug)}
          ariaLabel={review ? t('review.progressAria') : t('lesson.progressAria')}
          stepStatuses={stepStatuses}
        />
        <span className={`lbar-count tabnum${counterState.phase === 'retry' ? ' is-retry' : ''}`}>{stepCounter}</span>
      </div>
    </header>
  );
  const peekButton = canPeek ? (
    <button
      ref={peekBtnRef}
      className={`peekbtn${showTheory ? ' on' : ''}`}
      type="button"
      aria-expanded={showTheory}
      aria-controls={showTheory ? 'lesson-notes-dialog' : undefined}
      onClick={() => { playTap(); setShowTheory((v) => !v); }}
      title={t('lesson.peekTitle')}
    >
      <IconNotes size={16} /><span>{t('lesson.peekMaterial')}</span>
    </button>
  ) : null;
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
  const theoryPane = showTheory && canPeek && activeNotes && (
    <LessonNotesDrawer
      cards={activeNotes.cards}
      ruLang={ruShown && !activeNotes.cardsTranslated}
      triggerRef={peekBtnRef}
      onClose={() => setShowTheory(false)}
    />
  );
  const head = null;
  const fallbackNote = (translated: boolean) => (ruShown && !translated ? <p className="mut small fallback">{t('fallback.note')}</p> : null);
  const nextBar = (label: string, onClick: () => void) => <div className="checkbar"><div className="in nextbar"><button className="go" onClick={() => { playTap(); onClick(); }}>{label}</button></div></div>;

  if (inRetryIntro) {
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <RetryIntroView count={extra.length} />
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
          <div className="ex-head row tight">
            <span className="ex-kind is-theory">{t('lesson.kind.card')}</span>
          </div>
          {fallbackNote(cardTranslated)}
          <article className="card-stage" {...(cardLang ? { lang: cardLang } : {})}>
            <h1>{step.card.heading}</h1>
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
      if (!step.retry) {
        markStep(idx, 'error');
        setExtra((e) => [...e, { ...step, retry: true, originIdx: idx }]);
      }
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
            <h1 className="sr-only">{t('lesson.flash')}: {step.text.term}</h1>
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
          <div className="checkbar"><div className="in checkrow checkrow-flash-flipped">
            {peekButton}
            <div className="checkrow-flash-btns">
              <button className="btn alt" type="button" onClick={againFlash}>{t('lesson.flashAgain')}</button>
              <button className="go" type="button" onClick={() => { playOk(); completeFlashStep(step); }}>{t('lesson.flashKnow')}</button>
            </div>
          </div></div>
        ) : peekButton ? (
          <div className="checkbar"><div className="in checkrow">
            {peekButton}
            <button className="go" type="button" onClick={() => { playTap(); completeFlashStep(step); }}>{t('lesson.next')}</button>
          </div></div>
        ) : nextBar(t('lesson.next'), () => completeFlashStep(step))}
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
        peekButton={peekButton}
        ruShown={ruShown}
        onFinish={(hadMistake) => {
          markStep(idx, hadMistake ? 'error' : 'ok');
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
        peekButton={peekButton}
        ruShown={ruShown}
        head={head}
        footerNote={originNote}
        sources={sources}
        buttonLabel={idx + 1 >= all.length ? t('lesson.finish') : t('lesson.continue')}
        onCheck={(grade) => {
          setStepStatuses((prev) => {
            if (idx < 0 || idx >= steps.length) return prev;
            const nextStatus: ProgressStepStatus = grade.allCorrect
              ? (prev[idx] === 'error' ? 'fixed' : 'ok')
              : 'error';
            if (prev[idx] === nextStatus) return prev;
            const nextArr = prev.length === steps.length ? prev.slice() : steps.map((_, i) => prev[i] ?? 'pending');
            nextArr[idx] = nextStatus;
            return nextArr;
          });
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
      />
    );
  }

  const it = step.item;
  const correct = pick !== null && it.opts[pick].correct;
  const check = () => { if (pick !== null) answerQuestion(it.opts[pick].correct, it, step.retry, step.originIdx); };
  const attempts = getProgress().ex[it.key]?.n ?? 0;
  return (
    <QuestionStepLayout
      stepKey={`q-${idx}-${it.key}`}
      head={head}
      bar={bar}
      leaveBox={leaveBox}
      theoryPane={theoryPane}
      withNotes={showTheory}
      peekButton={peekButton}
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
  peekButton,
  ruShown,
  onFinish,
}: {
  step: Extract<Step, { t: 'pairs' }>;
  head: React.ReactNode;
  bar: React.ReactNode;
  leaveBox: React.ReactNode;
  theoryBox: React.ReactNode;
  footerNote?: ReactNode;
  withNotes: boolean;
  peekButton?: ReactNode;
  ruShown: boolean;
  onFinish: (hadMistake: boolean) => void;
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
            <h1 className="q">{t('lesson.pairsPrompt')}</h1>
            <div className="pairs-progress-row">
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
        <div className="checkbar ok" aria-live="polite"><div className="in checkbar-feedback">
          <div className="verdict">
            <span className="verdict-circle" aria-hidden="true"><IconCheck size={18} /></span>
            <div className="verdict-body"><div className="verdict-title">{t('lesson.pairsDone')}</div></div>
          </div>
          <div className="checkrow checkbar-actions">
            {peekButton}
            <button className="go checkbar-next" type="button" onClick={() => { playTap(); onFinish(hadMistake); }}>{t('lesson.continue')}</button>
          </div>
        </div></div>
      ) : (
        <div className="checkbar"><div className="in checkrow">
          {peekButton}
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

  const byEx = new Map<string, { course: string; ex: SingleChoice | CaseDecision; ov: CourseOverlay | null; lesson: SiteLesson }>();
  for (const { slug, c, ov } of loaded.value) {
    for (const u of c.units) {
      for (const l of u.lessons) {
        for (const e of l.exercises) {
          if (e.type === 'sort') continue;
          byEx.set(e.id, { course: slug, ex: e, ov, lesson: l });
        }
      }
    }
  }
  const items = sessionIds
    .filter((id) => shown.value.has(id) && byEx.has(id))
    .map((id) => {
      const hit = byEx.get(id)!;
      const ll = locLesson(hit.lesson, hit.ov);
      return {
        courseSlug: hit.course,
        item: toItem(hit.ex, progress.ex[id]?.n ?? 0, hit.ov),
        cards: ll.text.cards,
        cardsTranslated: ll.cardsTranslated,
      };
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
  initialItems: { courseSlug: string; item: Item; cards: IntroCard[]; cardsTranslated: boolean }[];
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
  const [extra, setExtra] = useState<{ courseSlug: string; item: Item; cards: IntroCard[]; cardsTranslated: boolean; retry: true; originIdx: number }[]>([]);
  const [stepStatuses, setStepStatuses] = useState<ProgressStepStatus[]>(() => initialItems.map(() => 'pending'));
  const [inRetryIntro, setInRetryIntro] = useState(false);
  const [retryIntroShown, setRetryIntroShown] = useState(false);
  const [showTheory, setShowTheory] = useState(false);
  const [finished, setFinished] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [bestRun, setBestRun] = useState(0);
  const peekBtnRef = useRef<HTMLButtonElement>(null);
  const all = useMemo(() => [...initialItems.map((x, i) => ({ ...x, retry: false as const, originIdx: i })), ...extra], [initialItems, extra]);
  const ruShown = lang !== 'ru';
  const hasAnswered = results.length > 0 || checked;
  const leave = (to: string) => {
    setLeaveTo(null);
    window.location.hash = to;
  };
  const handleRequestClose = () => {
    setShowTheory(false);
    if (!hasAnswered) leave(href.review);
    else setLeaveTo(href.review);
  };

  useEffect(() => {
    setShowTheory(false);
    scrollStepToTop();
  }, [idx, inRetryIntro, finished]);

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
    setStepStatuses((prev) => {
      const targetIdx = entry.originIdx;
      if (targetIdx < 0 || targetIdx >= initialItems.length) return prev;
      const nextStatus: ProgressStepStatus | null = !entry.retry
        ? (ok ? 'ok' : 'error')
        : (ok ? 'fixed' : null);
      if (!nextStatus || prev[targetIdx] === nextStatus) return prev;
      const nextArr = prev.length === initialItems.length ? prev.slice() : initialItems.map((_, i) => prev[i] ?? 'pending');
      nextArr[targetIdx] = nextStatus;
      return nextArr;
    });
    if (!ok && !entry.retry) {
      const order = optionOrder(`${entry.item.key}#retry`, entry.item.opts.length, 0);
      setExtra((e) => [...e, { courseSlug: entry.courseSlug, cards: entry.cards, cardsTranslated: entry.cardsTranslated, retry: true, originIdx: idx, item: { ...entry.item, opts: order.map((i) => entry.item.opts[i]) } }]);
    }
    updateProgress((p) => recordAnswer(p, entry.item.exId ?? entry.item.key, entry.courseSlug, ok, undefined, entry.retry));
  };

  useEffect(() => {
    if (finished || !all.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (showTheory) {
        if (e.key === 'Escape') { e.preventDefault(); setShowTheory(false); }
        return;
      }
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
  }, [finished, leaveTo, showTheory, all, idx, checked, pick, inRetryIntro, run, bestRun, results, extra, retryIntroShown]);

  if (finished) {
    const ok = results.filter((r) => r.ok).length;
    const total = results.length;
    const pct = total > 0 ? Math.round((ok / total) * 100) : 100;
    const wrong = total - ok;
    const passed = pct >= LESSON_PASS_PCT;
    const perfect = !wrong && total > 0;
    const remainingDue = dueForReview(progress).length;
    return (
      <LessonEndScreen
        title={perfect ? t('review.endPerfect') : t('review.endTitle')}
        passed={passed}
        perfect={perfect}
        mascotPose={passed ? (perfect ? 'congrats' : 'joy') : 'thinking'}
        mascotAnim={passed && perfect ? 'cheer' : 'enter'}
        ok={ok}
        total={total}
        pct={pct}
        note={wrong ? t('end.mistakes') : t('end.clean')}
        actions={
          <>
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
              <a className="go" href={href.home}>{t('back.home')}</a>
            )}
            <a className="btn alt" href={href.review}>{t('review.backList')}</a>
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
          </>
        }
      />
    );
  }

  const answeredOk = !inRetryIntro && checked && pick !== null && entry.item.opts[pick].correct;
  const answeredWrong = !inRetryIntro && checked && (pick === null || !entry.item.opts[pick].correct);
  const canPeek = !inRetryIntro && !!entry && entry.cards.length > 0;
  const counterState = computeStepCounter({
    idx,
    mainCount: initialItems.length,
    extraCount: extra.length,
    inRetryIntro,
    answeredOk,
    answeredWrong,
  });
  const stepCounter =
    counterState.phase === 'retry'
      ? `${t('lesson.retryShort')} ${counterState.current}/${counterState.total}`
      : `${counterState.current}/${counterState.total}`;
  const bar = (
    <header className="lhead">
      <div className="lbar">
        <button className="x" type="button" onClick={handleRequestClose} aria-label={t('review.close')}>✕</button>
        <LessonProgressBar
          current={counterState.barValue}
          total={counterState.barMax}
          biome={resolveLessonProgressBiome(entry?.courseSlug)}
          ariaLabel={t('review.progressAria')}
          stepStatuses={stepStatuses}
        />
        <span className={`lbar-count tabnum${counterState.phase === 'retry' ? ' is-retry' : ''}`}>{stepCounter}</span>
      </div>
    </header>
  );
  const peekButton = canPeek ? (
    <button
      ref={peekBtnRef}
      className={`peekbtn${showTheory ? ' on' : ''}`}
      type="button"
      aria-expanded={showTheory}
      aria-controls={showTheory ? 'lesson-notes-dialog' : undefined}
      onClick={() => { playTap(); setShowTheory((v) => !v); }}
      title={t('lesson.peekTitle')}
    >
      <IconNotes size={16} /><span>{t('lesson.peekMaterial')}</span>
    </button>
  ) : null;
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
  const theoryPane = showTheory && canPeek && (
    <LessonNotesDrawer
      cards={entry.cards}
      ruLang={ruShown && !entry.cardsTranslated}
      triggerRef={peekBtnRef}
      onClose={() => setShowTheory(false)}
    />
  );

  if (inRetryIntro) {
    return (
      <main className="lessonpad">{bar}{leaveBox}
        <RetryIntroView count={extra.length} />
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
      theoryPane={theoryPane}
      withNotes={showTheory}
      peekButton={peekButton}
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
  peekButton,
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
  onNext,
}: {
  stepKey: string;
  head: React.ReactNode;
  bar: React.ReactNode;
  leaveBox: React.ReactNode;
  theoryPane: React.ReactNode;
  footerNote?: ReactNode;
  withNotes: boolean;
  peekButton?: ReactNode;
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
  onNext: () => void;
}) {
  const { t, tp, lang } = useT();
  const kindLabel = item.kind === 'case' ? t('lesson.kind.case') : item.kind === 'term' ? t('lesson.kind.term') : null;
  const showSubject = item.kind === 'case' && item.subject && (lang === 'ru' || !item.translated);
  const ruAttr = ruShown && !item.translated ? { lang: 'ru' as const } : {};

  return (
    <main className={`lessonpad${checked ? ' checked' : ''}${withNotes ? ' with-notes' : ''}`}>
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
                  {item.title ? (
                    <h1 className="case-title">{item.title}</h1>
                  ) : (
                    <h1 className="sr-only">{item.prompt}</h1>
                  )}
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
                <h1 className="q">{item.prompt}</h1>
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
          {peekButton}
          <button className="go" type="button" disabled={pick === null} onClick={onCheck}>{t('lesson.check')}</button>
        </div></div>
      ) : (
        <FeedbackBar
          correct={correct}
          item={item}
          ruShown={ruShown}
          buttonLabel={buttonLabel}
          peekButton={peekButton}
          onNext={onNext}
        />
      )}
    </main>
  );
}

function normalizeCompareText(value: string): string {
  return value.trim().toLowerCase().replace(/[.!?:;«»"']+$/g, '').replace(/\s+/g, ' ');
}

function FeedbackBar({
  correct,
  item,
  ruShown,
  buttonLabel,
  peekButton,
  onNext,
}: {
  correct: boolean;
  item: Item;
  ruShown: boolean;
  buttonLabel: string;
  peekButton?: ReactNode;
  onNext: () => void;
}) {
  const { t } = useT();
  const barRef = useRef<HTMLDivElement>(null);
  const rightOpt = item.opts.find((o) => o.correct);
  // Не дублируем текст верного варианта: в разборе случая пояснение уже раскрыто на карточке ответа,
  // а в вопросах на термины explanation дословно повторяет выбранное определение.
  const rawExplanation = item.kind === 'term' ? '' : item.explanation.trim();
  const duplicatesRightOpt =
    !!rawExplanation &&
    !!rightOpt?.text &&
    normalizeCompareText(rawExplanation) === normalizeCompareText(rightOpt.text);
  const visibleExplanation = duplicatesRightOpt ? '' : rawExplanation;

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      const el = barRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const delta = computeFeedbackScrollDelta({
        top: rect.top,
        bottom: rect.bottom,
        viewportHeight: window.innerHeight,
        margin: 12,
      });
      if (delta > 0) {
        window.scrollBy({
          top: delta,
          left: 0,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [item.key, correct]);

  return (
    <div ref={barRef} className={`checkbar checkbar-inflow ${correct ? 'ok' : 'bad'}`} aria-live="polite">
      <div className="in checkbar-feedback">
        <div className="verdict verdict-rich">
          <div className="verdict-top">
            <span className="verdict-circle" aria-hidden="true">
              {correct ? <IconCheck size={18} /> : <IconCross size={16} />}
            </span>
            <div className="verdict-head">
              <div className="verdict-title">{correct ? t('lesson.correct') : t('lesson.wrong')}</div>
              {!correct && <p className="verdict-sub">{t('lesson.correctMarkedAbove')}</p>}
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
        <div className="checkrow checkbar-actions">
          {peekButton}
          <button className={`go checkbar-next${correct ? '' : ' bad'}`} type="button" onClick={onNext}>{buttonLabel}</button>
        </div>
      </div>
    </div>
  );
}

