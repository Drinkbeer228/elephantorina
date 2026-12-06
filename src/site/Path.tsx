import { useEffect, useState } from 'react';
import type { ManifestCourse, SiteCourse, SiteLesson } from '../content-model/siteData';
import { shownStatus } from '../content-model/status';
import type { Term } from '../content-model/types';
import { loadCourse, loadLangCourse, loadLangManifest, loadManifest, loadShown, useAsync } from './data';
import { IconArrowLeft, IconBook, IconCards, IconCheck, IconGuidebook, IconLock, IconStar, IconTrophy, Mascot, type Pose } from './icons';
import { GoalBar, HubLinks, RankCard, WeekRow } from './Gamify';
import { GOALS, goalOf } from './gamify';
import { LottieScene } from './LottieScene';
import { useT } from './i18n';
import { href, unlockedLessons, unitReached } from './logic';
import { displayLessonTitle, locCourseMeta, locLesson, locTerm, locUnitTitle } from './localize';
import { Markup } from './md';
import { setSoundEnabled, useSoundEnabled } from './sound';
import { getProgress, updateProgress, useProgress } from './state';
import { LESSON_XP, REPEAT_XP, mistakeCount, streak, type Progress as P } from './store';
import { THEMES, setTheme, useTheme, type Theme } from './theme';
import { CountsBar, ErrorBox, LangSwitch, Loading, Page, StatusBadge, TransBadge } from './ui';

const UNIT_COLORS = [
  'var(--green)',
  '#a259e6',
  '#00a896',
  'var(--blue)',
  '#e85d99',
  '#ea7a1a',
  'var(--terra)',
  '#5c7cfa',
];
const UNIT_POSES: Pose[] = ['onward', 'hello', 'curious', 'explain', 'joy', 'threeq', 'thinking', 'side'];
/** Сквозная волна по всему курсу: влево — вправо — влево, без сброса в начале раздела. */
const waveOffset = (n: number) => Math.round(Math.sin((n * Math.PI) / 3) * 72);
export const REVIEW_PREFIX = 'review:';
const DEFAULT_COURSE = 'who-is-the-elephant';
const REVIEW_MIN = 3;

interface NodeInfo { id: string; unitIndex: number; indexInUnit: number; unitTotal: number; kind: 'lesson' | 'review'; lesson?: SiteLesson; done: boolean; locked: boolean }

/** Повторение раздела появляется, когда в пройденных уроках раздела набралось достаточно заданий. */
const doneExercises = (u: SiteCourse['units'][number], p: P) => u.lessons.reduce((a, l) => a + (p.lessons[l.id]?.done ? l.exercises.length : 0), 0);
const lessonIcon = (l: SiteLesson) => (l.exercises.length ? <IconStar /> : l.terms.length ? <IconCards /> : <IconBook />);

/** Экран «Путь»: раздел курса за разделом, круглые узлы уроков, слонёнок, нажатие открывает карточку урока. */
export function PathPage({ slug, unit }: { slug?: string; unit?: string }) {
  const { t, lang } = useT();
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const wanted = slug ?? p.course ?? p.last?.course ?? DEFAULT_COURSE;
  // Скрытый курс (без доступных уроков) открывать нечем: вместо ошибки показываем курс по умолчанию.
  const chosen = man.state === 'ready' && !man.value.courses.some((x) => x.slug === wanted) ? DEFAULT_COURSE : wanted;
  const c = useAsync(() => loadCourse(chosen), [chosen]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, chosen), [lang, chosen]);
  const [open, setOpen] = useState<string | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<string>('');

  useEffect(() => { if (open) window.setTimeout(() => document.getElementById(`pop-${open}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); }, [open]);
  useEffect(() => { if (getProgress().course !== chosen) updateProgress((x) => ({ ...x, course: chosen })); }, [chosen]);
  useEffect(() => {
    if (c.state !== 'ready') return;
    if (unit) {
      document.getElementById(unit)?.scrollIntoView({ block: 'start' });
      return;
    }
    const { next } = unlockedLessons(c.value, (id) => !!getProgress().lessons[id]?.done);
    if (!next) return;
    const activeUi = c.value.units.findIndex((u) => u.lessons.some((l) => l.id === next));
    if (activeUi > 0) document.getElementById(c.value.units[activeUi]!.id)?.scrollIntoView({ block: 'start' });
  }, [c.state, chosen, unit]);

  useEffect(() => {
    if (c.state !== 'ready') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveUnitId(entry.target.id);
          }
        }
      },
      { rootMargin: '-70px 0px -60% 0px', threshold: 0 }
    );
    const els = document.querySelectorAll('.unit');
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [c.state]);

  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);

  const { open: openLessons } = unlockedLessons(course, (id) => !!p.lessons[id]?.done);
  const nodes: NodeInfo[] = [];
  course.units.forEach((u, ui) => {
    const hasReview = doneExercises(u, p) >= REVIEW_MIN;
    const total = u.lessons.length + (hasReview ? 1 : 0);
    u.lessons.forEach((l, i) => nodes.push({ id: l.id, unitIndex: ui, indexInUnit: i, unitTotal: total, kind: 'lesson', lesson: l, done: !!p.lessons[l.id]?.done, locked: !openLessons.has(l.id) }));
    if (hasReview) nodes.push({ id: `${REVIEW_PREFIX}${u.id}`, unitIndex: ui, indexInUnit: u.lessons.length, unitTotal: total, kind: 'review', done: !!p.lessons[`${REVIEW_PREFIX}${u.id}`]?.done, locked: false });
  });
  // Текущий узел — первый непройденный урок: повторение раздела необязательно и путь не держит.
  const current = nodes.find((n) => n.kind === 'lesson' && !n.done);
  const ruTitle = lang !== 'ru' && !cm.translated;



  const activeUi = course.units.findIndex((u) => u.id === activeUnitId);
  const activeUnit = course.units[Math.max(0, activeUi)] ?? course.units[0]!;
  const activeColor = UNIT_COLORS[Math.max(0, activeUi) % UNIT_COLORS.length];
  const activeUt = locUnitTitle(activeUnit, ov);

  return (
    <div onClick={() => setOpen(null)}>
      {lang !== 'ru' && !ov && <p className="mut small fallback center">{t('fallback.note')}</p>}
      {/* Название курса для программ чтения с экрана: на экране его показывает плашка раздела. */}
      <h1 className="sr-only" {...(ruTitle ? { lang: 'ru' } : {})}>{cm.text.title}</h1>
      <div className="banner" style={{ ['--unit' as string]: activeColor }}>
        <div className="bt">
          <a className="banner-back" href={href.courses} aria-label={t('path.bannerBackAria')} onClick={(e) => e.stopPropagation()}>
            <IconArrowLeft size={15} />
            <span {...(ruTitle ? { lang: 'ru' } : {})}>{t('path.bannerBack', { title: cm.text.title, n: Math.max(0, activeUi) + 1 })}</span>
          </a>
          <div className="bh" {...(lang !== 'ru' && !activeUt.translated ? { lang: 'ru' } : {})}>{activeUt.text}</div>
        </div>
        {activeUnit.lessons.some((l) => openLessons.has(l.id)) ? (
          <a className="banner-guide" href={href.guide(course.slug, activeUnit.id)} onClick={(e) => e.stopPropagation()}>
            <IconGuidebook size={18} />
            <span>{t('path.guidebook')}</span>
          </a>
        ) : (
          <button type="button" className="banner-guide locked" disabled title={t('guide.locked')} aria-label={t('path.lockedAria', { title: t('path.guidebook') })}>
            <IconLock size={18} />
            <span>{t('path.guidebook')}</span>
          </button>
        )}
      </div>
      {course.units.map((u, ui) => {
        const mine = nodes.filter((n) => n.unitIndex === ui);
        const before = nodes.filter((n) => n.unitIndex < ui).length;
        const color = UNIT_COLORS[ui % UNIT_COLORS.length];
        const unitHasCur = mine.some((n) => n.id === current?.id);
        const mascotNodeIdx = !unitHasCur && mine.length >= 2 ? Math.floor(mine.length / 2) : -1;
        const PAD_TOP = 20;
        const NODE_H = 76;
        const NODE_GAP = 20;
        const CUR_EXTRA = 46;
        let accY = PAD_TOP;
        const trailPts = mine.map((n, i) => {
          if (current?.id === n.id) accY += CUR_EXTRA;
          const y = accY + NODE_H / 2;
          accY += NODE_H + NODE_GAP;
          return { x: 200 + waveOffset(before + i), y, done: n.done };
        });
        const trailH = Math.max(120, accY - NODE_GAP + 20);
        return (
          <section key={u.id} id={u.id} className="unit" style={{ ['--unit' as string]: color }}>
            <div className="path">
              {trailPts.length > 1 && (
                <svg className="path-trail" viewBox={`0 0 400 ${trailH}`} width={400} height={trailH} aria-hidden="true">
                  {trailPts.slice(0, -1).map((a, idx) => {
                    const b = trailPts[idx + 1]!;
                    const midY = (a.y + b.y) / 2;
                    return (
                      <path
                        key={idx}
                        d={`M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`}
                        className={a.done && b.done ? 'trail-seg done' : 'trail-seg'}
                      />
                    );
                  })}
                </svg>
              )}
              {mine.map((n, i) => {
                const off = waveOffset(before + i);
                const isCur = current?.id === n.id;
                const isUnitMascot = i === mascotNodeIdx;
                const isOpen = open === n.id;
                const title = n.kind === 'review' ? t('path.reviewTitle') : displayLessonTitle(n.lesson!, ov, n.indexInUnit, lang, t).text;
                const ruNode = false;
                const go = n.kind === 'review' ? href.lesson(course.slug, n.id) : href.lesson(course.slug, n.lesson!.id);
                const rec = p.lessons[n.id];
                const mascotOnLeft = off >= 0;
                const tagOnRight = (isCur || isUnitMascot) ? mascotOnLeft : off < 0;
                const nodeKindClass = n.kind === 'review' ? 'review' : n.done ? 'done' : isCur ? 'cur' : n.locked ? 'todo locked' : 'todo';
                return (
                  <div key={n.id} className={`nodebox${isCur ? ' cur' : ''}${isOpen ? ' open' : ''}`} style={{ left: off }}>
                    {(isCur || isUnitMascot) && (
                      <span className="mascot-slot" style={mascotOnLeft ? { right: 'calc(100% + 18px)' } : { left: 'calc(100% + 18px)' }}>
                        <Mascot pose={isCur ? 'onward' : UNIT_POSES[ui % UNIT_POSES.length]!} size={86} anim={isCur ? 'idle' : 'none'} />
                      </span>
                    )}
                    <button
                      type="button"
                      className={`node-tag ${tagOnRight ? 'side-r' : 'side-l'}${isCur ? ' cur' : ''}${n.done ? ' done' : ''}${n.locked ? ' lock' : ''}`}
                      onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : n.id); }}
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      <span className="node-tag-title">{title}</span>
                      {rec?.done && <span className="node-tag-meta tabnum">{rec.best}%</span>}
                    </button>
                    {isCur && !isOpen && <span className="bubble">{t('path.start')}</span>}
                    {isCur && <span className="ring"><i /></span>}
                    <button className={`node ${nodeKindClass}`} aria-label={n.locked ? t('path.lockedAria', { title }) : title} aria-expanded={isOpen} onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : n.id); }}>
                      {n.done ? <IconCheck /> : n.locked ? <IconLock /> : n.kind === 'review' ? <IconTrophy /> : lessonIcon(n.lesson!)}
                    </button>
                    {isOpen && (
                      <div className={`pop${n.locked ? ' locked' : ''}`} id={`pop-${n.id}`} onClick={(e) => e.stopPropagation()}>
                        <h3 {...(ruNode ? { lang: 'ru' } : {})}>{title}</h3>
                        {n.locked ? (
                          <>
                            <p className="sub">{t('path.locked')}</p>
                            <button type="button" className="btn locked-btn" disabled>{t('path.lockedBtn')}</button>
                          </>
                        ) : (
                          <>
                            <p className="sub">
                              {n.kind === 'review'
                                ? t('path.reviewOf', { n: doneExercises(u, p) })
                                : rec?.done
                                  ? t('path.doneSub', { i: n.indexInUnit + 1, total: n.unitTotal, best: rec.best })
                                  : t('path.lessonOf', { i: n.indexInUnit + 1, n: n.unitTotal })}
                            </p>
                            <a className="btn" href={go}>{rec?.done ? t('path.againXp', { n: REPEAT_XP }) : t('path.startXp', { n: LESSON_XP })}</a>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <div className="center" style={{ padding: '10px 0 30px' }}><p className="mut small">{t('path.end')}</p><a className="btn alt" href={href.courses}>{t('path.courses')}</a></div>
    </div>
  );
}

export function GuidebookPage({ courseSlug, unitId }: { courseSlug: string; unitId: string }) {
  const { t, lang } = useT();
  const man = useAsync(loadManifest, []);
  const c = useAsync(() => loadCourse(courseSlug), [courseSlug]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, courseSlug), [lang, courseSlug]);
  const p = useProgress();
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
  if (!unitReached(course, unit.id, (id) => !!p.lessons[id]?.done)) {
    return (
      <Page back={{ to: href.course(course.slug), label: t('guide.back') }}>
        <div className="state">{t('guide.locked')}</div>
      </Page>
    );
  }
  const ut = locUnitTitle(unit, ov);
  const color = UNIT_COLORS[ui % UNIT_COLORS.length];
  const sources = new Map(man.value.sources.map((s) => [s.id, s]));
  const src = unit.library_book_id ? sources.get(`src:elephantology/${unit.library_book_id}`) : undefined;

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
      <div className="guide-page" style={{ ['--unit' as string]: color }}>
        <div className="guide-topbar">
          <a className="guide-back" href={href.course(course.slug, unit.id)}>
            <IconArrowLeft size={16} />
            <span>{t('guide.back')}</span>
          </a>
          <span className="mut small guide-crumb" {...(lang !== 'ru' && !cm.translated ? { lang: 'ru' } : {})}>{cm.text.title}</span>
        </div>

        <header className="guide-hero">
          <div className="guide-mascot">
            <Mascot pose="explain" size={110} anim="enter" />
          </div>
          <div className="guide-hero-body">
            <h1>{t('guide.title', { n: ui + 1 })}</h1>
            <p className="guide-unit-title" {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}>{ut.text}</p>
            <p className="mut guide-sub">{t('guide.subtitle')}</p>
          </div>
        </header>

        <hr className="guide-hr" />
        {lang !== 'ru' && !ov && <p className="mut small fallback">{t('fallback.note')}</p>}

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
                        <span className="guide-term-status mut small">{t(`status.${st}` as const)}</span>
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
                          {card.images && (
                            <>
                              <div className="cardpics">
                                {card.images.map((pic) => (
                                  <figure key={pic.file}>
                                    <img src={`${import.meta.env.BASE_URL}${pic.file}`} alt={pic.caption} width={800} height={597} />
                                    <figcaption>{pic.caption}</figcaption>
                                  </figure>
                                ))}
                              </div>
                              <p className="mut small">{t('lesson.aiDrawings')}</p>
                            </>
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
          <p className="mut">{t('guide.empty')}</p>
        )}

        <div className="guide-foot row">
          <a className="btn" href={href.course(course.slug, unit.id)}>{t('guide.openUnit')}</a>
          {src && <a className="btn alt" href={href.library(src.id)}>{t('course.sourceLink')}</a>}
        </div>
      </div>
    </Page>
  );
}

const MODULE_POSES: Pose[] = ['onward', 'hello', 'curious', 'explain', 'joy', 'threeq', 'thinking', 'side'];

export function CoursesPage() {
  const { t, tp, lang } = useT();
  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const p = useProgress();
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const m = man.value;
  const ex = m.stats.exercises;
  const lmv = lm.state === 'ready' ? lm.value : null;
  const cnt = (c: ManifestCourse) => c.exercises.draft + c.exercises.editorial + c.exercises.expert;
  const current = p.course ?? p.last?.course ?? DEFAULT_COURSE;
  return (
    <Page wide>
      <div className="modules-page">
        <div className="guide-topbar">
          <a className="guide-back" href={href.course(current)}>
            <IconArrowLeft size={16} />
            <span>{t('guide.back')}</span>
          </a>
          <h1 className="modules-h1">{t('courses.title')}</h1>
        </div>
        <div className="notice" style={{ margin: '12px 0 16px' }}><b>{t('home.notice.lead')}</b> {t('home.notice.body', { total: ex.draft + ex.editorial + ex.expert, checked: ex.editorial + ex.expert, draft: ex.draft })} <a href={href.about}>{t('home.notice.link')}</a></div>
        <div className="modules-list">
          {m.courses.map((c, ci) => {
            const loc = locCourseMeta(c, lmv);
            const ruText = lang !== 'ru' && !loc.translated;
            const done = c.lesson_ids.filter((id) => p.lessons[id]?.done).length;
            const pct = c.lessons ? Math.round((done / c.lessons) * 100) : 0;
            const isCur = c.slug === current;
            const pose = MODULE_POSES[ci % MODULE_POSES.length]!;
            const quote = loc.text.subtitle || t('courses.fallbackQuote', { units: c.units, unitsW: tp('unit', c.units), lessons: c.lessons, lessonsW: tp('lesson', c.lessons) });
            const totalEx = cnt(c);
            const checkedEx = c.exercises.editorial + c.exercises.expert;
            return (
              <article key={c.id} className={`module-card${isCur ? ' cur' : ''}`}>
                <div className="module-main">
                  <h2 className="module-title" {...(ruText ? { lang: 'ru' } : {})}>{loc.text.title}</h2>
                  {(isCur || done > 0) && (
                    <div className="module-prog-row">
                      <div className={`module-prog-track${pct >= 45 ? ' half' : ''}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                        <i style={{ width: `${pct > 0 ? pct : 0}%` }} />
                        <span>{pct}%</span>
                      </div>
                      <span className={`module-trophy${pct === 100 ? ' full' : done > 0 ? ' active' : ''}`} aria-hidden="true">
                        <IconTrophy size={22} />
                      </span>
                    </div>
                  )}
                  <div className="small mut module-meta">
                    {t('home.counts', { units: c.units, unitsW: tp('unit', c.units), lessons: c.lessons, lessonsW: tp('lesson', c.lessons), ex: totalEx, exW: tp('exercise', totalEx) })}
                  </div>
                  <div className="module-counts">
                    <CountsBar c={c.exercises} />
                    <div className="small mut row tight">
                      <span>{checkedEx > 0 ? t('home.checked', { n: checkedEx, total: totalEx }) : t('home.allDraft')}</span>
                      {loc.translated && loc.tstatus && <TransBadge status={loc.tstatus} small />}
                    </div>
                  </div>
                  <div className="module-actions">
                    <a className={`btn module-btn${isCur ? ' primary' : ' alt'}`} href={href.course(c.slug)}>
                      {isCur ? (done > 0 ? t('courses.continueBtn') : t('courses.startBtn')) : t('courses.openBtn')}
                    </a>
                  </div>
                </div>
                <div className="module-mascot">
                  <div className="module-quote" {...(ruText && loc.text.subtitle ? { lang: 'ru' } : {})}>{quote}</div>
                  <div className="module-mascot-fig">
                    <Mascot pose={pose} size={98} anim={isCur ? 'idle' : 'none'} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </Page>
  );
}

const THEME_KEYS = { auto: 'theme.auto', dark: 'theme.dark', light: 'theme.light' } as const;

export function Profile() {
  const { t } = useT();
  const p = useProgress();
  const theme = useTheme();
  const soundOn = useSoundEnabled();
  const man = useAsync(loadManifest, []);
  const shown = useAsync(loadShown, []);
  const done = Object.values(p.lessons).filter((l) => l.done).length;
  const reset = () => {
    if (window.confirm(t('profile.resetConfirm'))) {
      updateProgress(() => ({ v: 1, lessons: {}, ex: {}, migrated: true }));
    }
  };
  return (
    <Page title={t('profile.title')}>
      <div className="stat-grid">
        <div className="stat"><b>{p.xp ?? 0}</b><span className="small mut">{t('profile.xp')}</span></div>
        <div className="stat"><b>{streak(p)}</b><span className="small mut">{t('profile.streak')}</span></div>
        <div className="stat"><b>{done}</b><span className="small mut">{t('profile.lessons')}</span></div>
        <div className="stat"><b>{shown.state === 'ready' ? mistakeCount(p, shown.value) : 0}</b><span className="small mut">{t('profile.mistakes')}</span></div>
      </div>
      <div className="profile-grid">
        <div className="profile-overview">
          <div className="profile-hero">
            <LottieScene src="anim/chart.json" size={160} />
            <div className="profile-hero-cards">
              <RankCard xp={p.xp ?? 0} />
              <GoalBar p={p} />
            </div>
          </div>
          <WeekRow p={p} />
          {(p.freezes ?? 0) > 0 && <p className="small" title={t('streak.freezeHint')}>❄ {t('streak.freeze', { n: p.freezes ?? 0 })}</p>}
          <HubLinks />
        </div>
        <div className="profile-settings">
          <h2>{t('profile.settings')}</h2>
          <div className="setrow"><span>{t('goal.pick')}</span>
            <div className="opts-seg" role="group" aria-label={t('goal.pick')}>{GOALS.map((g) => <button key={g} className={g === goalOf(p) ? 'on' : ''} aria-pressed={g === goalOf(p)} onClick={() => updateProgress((x) => ({ ...x, goal: g }))}>{t('goal.opt', { n: g })}</button>)}</div></div>
          <div className="setrow"><span>{t('profile.lang')}</span><LangSwitch /></div>
          <div className="setrow"><span>{t('profile.sound')}</span>
            <div className="opts-seg" role="group" aria-label={t('profile.sound')}>
              <button type="button" className={soundOn ? 'on' : ''} aria-pressed={soundOn} onClick={() => setSoundEnabled(true)}>{t('profile.soundOn')}</button>
              <button type="button" className={!soundOn ? 'on' : ''} aria-pressed={!soundOn} onClick={() => setSoundEnabled(false)}>{t('profile.soundOff')}</button>
            </div>
          </div>
          <div className="setrow"><span>{t('profile.theme')}</span>
            <div className="opts-seg" role="group" aria-label={t('profile.theme')}>{THEMES.map((x: Theme) => <button key={x} className={x === theme ? 'on' : ''} aria-pressed={x === theme} onClick={() => setTheme(x)}>{t(THEME_KEYS[x])}</button>)}</div></div>
          <div className="setrow"><a href={href.about}>{t('profile.about')}</a></div>
          <div className="setrow"><a href={href.practice()}>{t('profile.practice')}</a></div>
          {man.state === 'ready' && <p className="small mut">{t('profile.version', { v: man.value.version })}</p>}
          <div className="row"><button className="danger" onClick={reset}>{t('profile.reset')}</button></div>
        </div>
      </div>
    </Page>
  );
}
