import { useEffect, useState } from 'react';
import type { ManifestCourse, SiteCourse, SiteLesson } from '../content-model/siteData';
import { loadCourse, loadLangCourse, loadLangManifest, loadManifest, loadShown, useAsync } from './data';
import { IconBook, IconCards, IconCheck, IconList, IconLock, IconStar, IconTrophy } from './icons';
import { GoalBar, HubLinks, RankCard, WeekRow } from './Gamify';
import { GOALS, goalOf } from './gamify';
import { LottieScene } from './LottieScene';
import { useT } from './i18n';
import { href, unlockedLessons } from './logic';
import { displayLessonTitle, locCourseMeta, locLesson, locUnitTitle } from './localize';
import { getProgress, updateProgress, useProgress } from './state';
import { LESSON_XP, mistakeCount, streak, type Progress as P } from './store';
import { THEMES, setTheme, useTheme, type Theme } from './theme';
import { CountsBar, ErrorBox, LangSwitch, Loading, Page, Progress, StatusBadge, TransBadge } from './ui';

const UNIT_COLORS = ['var(--green)', 'var(--blue)', 'var(--terra)', '#9b6bd1', 'var(--gold-d)'];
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
  const { t, tp, lang } = useT();
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const wanted = slug ?? p.course ?? p.last?.course ?? DEFAULT_COURSE;
  // Скрытый курс (без доступных уроков) открывать нечем: вместо ошибки показываем курс по умолчанию.
  const chosen = man.state === 'ready' && !man.value.courses.some((x) => x.slug === wanted) ? DEFAULT_COURSE : wanted;
  const c = useAsync(() => loadCourse(chosen), [chosen]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, chosen), [lang, chosen]);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (open) window.setTimeout(() => document.getElementById(`pop-${open}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); }, [open]);
  useEffect(() => { if (getProgress().course !== chosen) updateProgress((x) => ({ ...x, course: chosen })); }, [chosen]);
  useEffect(() => { if (c.state === 'ready' && unit) document.getElementById(unit)?.scrollIntoView({ block: 'start' }); }, [c.state, unit]);
  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);
  const sources = new Map(man.value.sources.map((s) => [s.id, s]));

  const { open: openLessons, next: nextLessonId } = unlockedLessons(course, (id) => !!p.lessons[id]?.done);
  const nodes: NodeInfo[] = [];
  course.units.forEach((u, ui) => {
    const hasReview = doneExercises(u, p) >= REVIEW_MIN;
    const total = u.lessons.length + (hasReview ? 1 : 0);
    u.lessons.forEach((l, i) => nodes.push({ id: l.id, unitIndex: ui, indexInUnit: i, unitTotal: total, kind: 'lesson', lesson: l, done: !!p.lessons[l.id]?.done, locked: !openLessons.has(l.id) }));
    if (hasReview) nodes.push({ id: `${REVIEW_PREFIX}${u.id}`, unitIndex: ui, indexInUnit: u.lessons.length, unitTotal: total, kind: 'review', done: !!p.lessons[`${REVIEW_PREFIX}${u.id}`]?.done, locked: false });
  });
  // Текущий узел — первый непройденный урок: повторение раздела необязательно и путь не держит.
  const current = nodes.find((n) => n.kind === 'lesson' && !n.done);
  const done = nodes.filter((n) => n.done).length;
  const ruTitle = lang !== 'ru' && !cm.translated;

  return (
    <div onClick={() => setOpen(null)}>
      <div className="pathhead">
        <div className="row tight"><span className="mut small">{t('course.label')}</span><StatusBadge status={course.status} small />{cm.translated && cm.tstatus && <TransBadge status={cm.tstatus} small />}</div>
        <h1 {...(ruTitle ? { lang: 'ru' } : {})}>{cm.text.title}</h1>
        <div className="row tight"><Progress value={done} max={nodes.length} /><span className="small mut">{done}/{nodes.length}</span></div>
        {lang !== 'ru' && !ov && <p className="mut small fallback">{t('fallback.note')}</p>}
      </div>
      {course.status === 'draft' ? <div className="notice">{t('course.draftNotice')}</div> : <div className="notice good">{t(`status.hint.${course.status}` as const)}</div>}
      {course.units.map((u, ui) => {
        const ut = locUnitTitle(u, ov);
        const src = u.library_book_id ? sources.get(`src:elephantology/${u.library_book_id}`) : undefined;
        const mine = nodes.filter((n) => n.unitIndex === ui);
        const before = nodes.filter((n) => n.unitIndex < ui).length;
        const color = UNIT_COLORS[ui % UNIT_COLORS.length];
        return (
          <section key={u.id} id={u.id} className="unit" style={{ ['--unit' as string]: color }}>
            <div className="banner">
              <div className="bt"><div className="bk">{t('path.section', { n: ui + 1 })}</div><div className="bh" {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}>{ut.text}</div></div>
              <a className="bb" href={src ? href.library(src.id) : href.courses} aria-label={src ? t('course.sourceLink') : t('path.courses')} onClick={(e) => e.stopPropagation()}><IconList /></a>
            </div>
            <div className="path">
              {mine.map((n, i) => {
                const off = waveOffset(before + i);
                const isCur = current?.id === n.id;
                const isOpen = open === n.id;
                const ll = n.lesson ? locLesson(n.lesson, ov) : null;
                const title = n.kind === 'review' ? t('path.reviewTitle') : displayLessonTitle(n.lesson!, ov, n.indexInUnit, lang, t).text;
                const ruNode = false;
                const go = n.kind === 'review' ? href.lesson(course.slug, n.id) : href.lesson(course.slug, n.lesson!.id);
                const rec = p.lessons[n.id];
                return (
                  <div key={n.id} className={`nodebox${isCur ? ' cur' : ''}`} style={{ left: off }}>
                    {isCur && !isOpen && <span className="bubble">{t('path.start')}</span>}
                    {isCur && <span className="ring"><i /></span>}
                    <button className={`node ${n.done ? 'done' : isCur ? 'cur' : n.locked ? 'todo locked' : 'todo'}`} aria-label={n.locked ? t('path.lockedAria', { title }) : title} aria-expanded={isOpen} onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : n.id); }}>
                      {n.done ? <IconCheck /> : n.locked ? <IconLock /> : n.kind === 'review' ? <IconTrophy /> : lessonIcon(n.lesson!)}
                    </button>
                    {isOpen && (
                      <div className="pop" id={`pop-${n.id}`} onClick={(e) => e.stopPropagation()}>
                        <h3 {...(ruNode ? { lang: 'ru' } : {})}>{title}</h3>
                        <div className="sub">{t('path.lessonOf', { i: n.indexInUnit + 1, n: n.unitTotal })}</div>
                        <div className="row tight">
                          {n.kind === 'review' ? <span className="sub">{t('path.reviewOf', { n: doneExercises(u, p) })}</span> : (
                            <>
                              <span className="sub">{[n.lesson!.cards.length ? `${n.lesson!.cards.length} ${tp('card', n.lesson!.cards.length)}` : '', n.lesson!.exercises.length ? `${n.lesson!.exercises.length} ${tp('task', n.lesson!.exercises.length)}` : '', n.lesson!.terms.length ? `${n.lesson!.terms.length} ${tp('term', n.lesson!.terms.length)}` : ''].filter(Boolean).join(' · ')}</span>
                              <StatusBadge status={n.lesson!.status} small />{ll!.translated && ll!.tstatus && <TransBadge status={ll!.tstatus} small />}
                            </>
                          )}
                        </div>
                        {rec?.done && <div className="sub">{t('node.best', { n: rec.best })}</div>}
                        {n.locked ? (
                          <>
                            <p className="sub">{t('path.locked')}</p>
                            {nextLessonId && <a className="btn alt" href={href.lesson(course.slug, nextLessonId)}>{t('path.goCurrent')}</a>}
                          </>
                        ) : <a className="btn" href={go}>{rec?.done ? t('path.again') : t('path.startXp', { n: LESSON_XP })}</a>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {src && <p className="legend center"><a href={href.library(src.id)}>{t('course.sourceLink')}</a></p>}
          </section>
        );
      })}
      <div className="center" style={{ padding: '10px 0 30px' }}><p className="mut small">{t('path.end')}</p><a className="btn alt" href={href.courses}>{t('path.courses')}</a></div>
    </div>
  );
}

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
  const current = p.course ?? 'who-is-the-elephant';
  return (
    <Page title={t('courses.title')}>
      <div className="notice" style={{ margin: '0 0 12px' }}><b>{t('home.notice.lead')}</b> {t('home.notice.body', { total: ex.draft + ex.editorial + ex.expert, checked: ex.editorial + ex.expert, draft: ex.draft })} <a href={href.about}>{t('home.notice.link')}</a></div>
      <div className="grid">
        {m.courses.map((c) => {
          const loc = locCourseMeta(c, lmv);
          const ruText = lang !== 'ru' && !loc.translated;
          const done = c.lesson_ids.filter((id) => p.lessons[id]?.done).length;
          return (
            <a key={c.id} className={`course${c.slug === current ? ' cur' : ''}`} href={href.course(c.slug)}>
              <div className="ct" {...(ruText ? { lang: 'ru' } : {})}>{loc.text.title}</div>
              {loc.text.subtitle && <div className="mut small clamp" {...(ruText ? { lang: 'ru' } : {})}>{loc.text.subtitle}</div>}
              <div className="small">{t('home.counts', { units: c.units, unitsW: tp('unit', c.units), lessons: c.lessons, lessonsW: tp('lesson', c.lessons), ex: cnt(c), exW: tp('exercise', cnt(c)) })}</div>
              <CountsBar c={c.exercises} />
              <div className="small mut">{c.exercises.editorial + c.exercises.expert > 0 ? t('home.checked', { n: c.exercises.editorial + c.exercises.expert, total: cnt(c) }) : t('home.allDraft')}</div>
              {loc.translated && loc.tstatus && <div><TransBadge status={loc.tstatus} small /></div>}
              <Progress value={done} max={c.lessons} />
            </a>
          );
        })}
      </div>
    </Page>
  );
}

const THEME_KEYS = { auto: 'theme.auto', dark: 'theme.dark', light: 'theme.light' } as const;

export function Profile() {
  const { t } = useT();
  const p = useProgress();
  const theme = useTheme();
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
      <LottieScene src="anim/chart.json" size={200} />
      <RankCard xp={p.xp ?? 0} />
      <GoalBar p={p} />
      <WeekRow p={p} />
      <HubLinks />
      {(p.freezes ?? 0) > 0 && <p className="small" title={t('streak.freezeHint')}>❄ {t('streak.freeze', { n: p.freezes ?? 0 })}</p>}
      <div className="stat-grid">
        <div className="stat"><b>{p.xp ?? 0}</b><span className="small mut">{t('profile.xp')}</span></div>
        <div className="stat"><b>{streak(p)}</b><span className="small mut">{t('profile.streak')}</span></div>
        <div className="stat"><b>{done}</b><span className="small mut">{t('profile.lessons')}</span></div>
        <div className="stat"><b>{shown.state === 'ready' ? mistakeCount(p, shown.value) : 0}</b><span className="small mut">{t('profile.mistakes')}</span></div>
      </div>
      <h2>{t('profile.settings')}</h2>
      <div className="setrow"><span>{t('goal.pick')}</span>
        <div className="opts-seg" role="group" aria-label={t('goal.pick')}>{GOALS.map((g) => <button key={g} className={g === goalOf(p) ? 'on' : ''} aria-pressed={g === goalOf(p)} onClick={() => updateProgress((x) => ({ ...x, goal: g }))}>{t('goal.opt', { n: g })}</button>)}</div></div>
      <div className="setrow"><span>{t('profile.lang')}</span><LangSwitch /></div>
      <div className="setrow"><span>{t('profile.theme')}</span>
        <div className="opts-seg" role="group" aria-label={t('profile.theme')}>{THEMES.map((x: Theme) => <button key={x} className={x === theme ? 'on' : ''} aria-pressed={x === theme} onClick={() => setTheme(x)}>{t(THEME_KEYS[x])}</button>)}</div></div>
      <div className="setrow"><a href={href.about}>{t('profile.about')}</a></div>
      <div className="setrow"><a href={href.practice()}>{t('profile.practice')}</a></div>
      {man.state === 'ready' && <p className="small mut">{t('profile.version', { v: man.value.version })}</p>}
      <div className="row"><button className="danger" onClick={reset}>{t('profile.reset')}</button></div>
    </Page>
  );
}
