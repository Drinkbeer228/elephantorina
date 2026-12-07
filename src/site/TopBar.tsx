import { useEffect, useRef, useState } from 'react';
import { GoalBar, RankCard, WeekRow } from './Gamify';
import { loadLangManifest, loadManifest, loadShown, useAsync } from './data';
import { GOALS, goalOf } from './gamify';
import { courseColor, courseProgress } from './header';
import { useT } from './i18n';
import { IconBolt, IconCheck, IconChevronDown, IconCourseBadge, IconFlame, IconMistake, IconMoon, IconSoundOff, IconSoundOn, IconSun, Mascot } from './icons';
import { locCourseMeta } from './localize';
import { href } from './logic';
import { setSoundEnabled, useSoundEnabled } from './sound';
import { updateProgress, useProgress } from './state';
import { MAX_FREEZES, dayKey, dueForReview, mistakeCount, streak } from './store';
import { setTheme, useTheme } from './theme';


const DEFAULT_COURSE = 'who-is-the-elephant';

type Panel = 'course' | 'streak' | 'xp' | 'mistakes' | null;

export function SoundButton() {
  const { t } = useT();
  const soundOn = useSoundEnabled();
  return (
    <button
      type="button"
      className={`chip soundbtn${soundOn ? ' on' : ''}`}
      onClick={() => setSoundEnabled(!soundOn)}
      aria-label={soundOn ? t('sound.on') : t('sound.off')}
      aria-pressed={soundOn}
      title={soundOn ? t('sound.on') : t('sound.off')}
    >
      {soundOn ? <IconSoundOn size={18} /> : <IconSoundOff size={18} />}
    </button>
  );
}

export function ThemeButton() {
  const { t } = useT();
  const theme = useTheme();
  const sysDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'auto' && sysDark);
  return (
    <button
      type="button"
      className="chip soundbtn"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? t('theme.toLight') : t('theme.toDark')}
      title={isDark ? t('theme.toLight') : t('theme.toDark')}
    >
      {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
    </button>
  );
}

export function StatsBar({ wide, activeCourseSlug }: { wide: boolean; activeCourseSlug?: string }) {
  const { t, tp, lang } = useT();
  const p = useProgress();
  const n = streak(p);
  const prev = useRef(n);
  const [bump, setBump] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grew = n > prev.current;
    prev.current = n;
    if (!grew) return;
    setBump(true);
    const id = window.setTimeout(() => setBump(false), 600);
    return () => window.clearTimeout(id);
  }, [n]);

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel(null);
    };
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setPanel(null);
    };
    const onHash = () => setPanel(null);
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('hashchange', onHash);
    };
  }, [panel]);

  const man = useAsync(loadManifest, []);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const shown = useAsync(loadShown, []);
  const m = shown.state === 'ready' ? mistakeCount(p, shown.value) : 0;
  const dueCount = shown.state === 'ready' ? dueForReview(p).filter((id) => shown.value.has(id)).length : 0;

  const courses = man.state === 'ready' ? man.value.courses : [];
  const wantedSlug = activeCourseSlug ?? p.course ?? p.last?.course ?? DEFAULT_COURSE;
  const curIdx = Math.max(0, courses.findIndex((c) => c.slug === wantedSlug));
  const curCourse = courses[curIdx] ?? courses[0];
  const lmv = lm.state === 'ready' ? lm.value : null;
  const curLoc = curCourse ? locCourseMeta(curCourse, lmv) : null;
  const curProg = curCourse ? courseProgress(curCourse, p) : { done: 0, total: 0, pct: 0 };
  const curColor = courseColor(curIdx);
  const todayDone = (p.days ?? []).includes(dayKey(new Date()));
  const freezes = Math.min(p.freezes ?? 0, MAX_FREEZES);
  const toggle = (next: Exclude<Panel, null>) => setPanel((cur) => (cur === next ? null : next));

  return (
    <div className="statsbar" ref={barRef}>
      <div className={`statsbar-in${wide ? ' wide' : ''}`}>
        {curCourse && (
          <button
            type="button"
            className={`chip chip-btn chip-course${panel === 'course' ? ' open' : ''}`}
            style={{ ['--cc' as string]: curColor }}
            onClick={() => toggle('course')}
            aria-expanded={panel === 'course'}
            aria-label={t('header.courseAria')}
            title={curLoc?.text.title}
          >
            <span className="chip-course-ico"><IconCourseBadge size={20} /></span>
            <span className="chip-course-name" {...(lang !== 'ru' && curLoc && !curLoc.translated ? { lang: 'ru' } : {})}>{curLoc?.text.title}</span>
            <span className="chip-course-pct tabnum">{curProg.pct}%</span>
            <IconChevronDown size={14} />
          </button>
        )}
        <span className="sp" />
        <button
          type="button"
          className={`chip chip-btn fire${n ? '' : ' mut'}${bump ? ' bump' : ''}${panel === 'streak' ? ' open' : ''}`}
          onClick={() => toggle('streak')}
          aria-expanded={panel === 'streak'}
          aria-label={t('stats.streak', { n })}
          title={t('stats.streak', { n })}
        >
          <IconFlame size={20} />
          <span>{n}</span>
        </button>
        <button
          type="button"
          className={`chip chip-btn xp${panel === 'xp' ? ' open' : ''}`}
          onClick={() => toggle('xp')}
          aria-expanded={panel === 'xp'}
          aria-label={t('stats.xp', { n: p.xp ?? 0 })}
          title={t('stats.xp', { n: p.xp ?? 0 })}
        >
          <IconBolt size={18} />
          <span>{p.xp ?? 0}</span>
        </button>
        <button
          type="button"
          className={`chip chip-btn err${m ? '' : ' mut'}${panel === 'mistakes' ? ' open' : ''}`}
          onClick={() => toggle('mistakes')}
          aria-expanded={panel === 'mistakes'}
          aria-label={t('stats.mistakes', { n: m })}
          title={t('stats.mistakes', { n: m })}
        >
          <IconMistake size={18} />
          <span>{m}</span>
        </button>
      </div>

      {panel !== null && (
        <div className="hdr-pop-wrap">
          <div className={`hdr-pop hdr-pop-${panel}${wide ? ' wide' : ''}`} role="dialog" aria-label={panel === 'course' ? t('header.courseAria') : panel === 'streak' ? t('header.streakTitle') : panel === 'xp' ? t('header.xpTitle') : t('header.mistakesTitle')}>
            {panel === 'course' && curCourse && (
              <div className="hdr-pop-body">
                <div className="hdr-pop-head">
                  <div>
                    <div className="hdr-pop-eyebrow">{t('header.currentCourse')}</div>
                    <div className="hdr-pop-title" {...(lang !== 'ru' && curLoc && !curLoc.translated ? { lang: 'ru' } : {})}>{curLoc?.text.title}</div>
                  </div>
                </div>
                <div className="hdr-cur-prog">
                  <div className="gb-track"><i style={{ width: `${curProg.pct}%`, background: curColor }} /></div>
                  <span className="small mut tabnum">{t('header.courseProg', { done: curProg.done, total: curProg.total })}</span>
                </div>
                <div className="hdr-pop-sub">{t('header.moreCourses')}</div>
                <div className="hdr-course-list">
                  {courses.map((c, ci) => {
                    const loc = locCourseMeta(c, lmv);
                    const cp = courseProgress(c, p);
                    const isCur = c.slug === curCourse.slug;
                    const color = courseColor(ci);
                    return (
                      <a
                        key={c.id}
                        href={href.course(c.slug)}
                        className={`hdr-course-item${isCur ? ' cur' : ''}`}
                        style={{ ['--cc' as string]: color }}
                        onClick={() => setPanel(null)}
                      >
                        <span className="hdr-course-dot" aria-hidden="true"><IconCourseBadge size={18} /></span>
                        <span className="hdr-course-info">
                          <span className="hdr-course-title" {...(lang !== 'ru' && !loc.translated ? { lang: 'ru' } : {})}>{loc.text.title}</span>
                          <span className="hdr-course-meta tabnum">{t('header.courseProg', { done: cp.done, total: cp.total })}</span>
                        </span>
                        <span className="hdr-course-right">
                          {isCur ? <IconCheck size={16} /> : <span className="tabnum">{cp.pct}%</span>}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {panel === 'streak' && (
              <div className="hdr-pop-body">
                <div className="hdr-streak-hero">
                  <span className={`hdr-streak-ico${n ? '' : ' mut'}`}><IconFlame size={34} /></span>
                  <div>
                    <div className="hdr-pop-title">{tp('streak.days', n)}</div>
                    <div className="small mut">{todayDone ? t('header.streakActive') : t('header.streakTodo')}</div>
                  </div>
                </div>
                <WeekRow p={p} />
                <div className="hdr-freeze-row">
                  <span className="hdr-freeze-pill">❄ {t('streak.freeze', { n: freezes })}</span>
                  <span className="small mut">{t('streak.freezeHint')}</span>
                </div>
              </div>
            )}

            {panel === 'xp' && (
              <div className="hdr-pop-body">
                <div className="hdr-pop-head">
                  <div>
                    <div className="hdr-pop-eyebrow">{t('header.xpTitle')}</div>
                    <div className="hdr-pop-title tabnum">{t('header.totalXp', { n: p.xp ?? 0 })}</div>
                  </div>
                </div>
                <GoalBar p={p} />
                <div className="hdr-goal-row">
                  <span className="small mut">{t('goal.pick')}</span>
                  <div className="opts-seg" role="group" aria-label={t('goal.pick')}>
                    {GOALS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={g === goalOf(p) ? 'on' : ''}
                        aria-pressed={g === goalOf(p)}
                        onClick={() => updateProgress((x) => ({ ...x, goal: g }))}
                      >
                        {t('goal.opt', { n: g })}
                      </button>
                    ))}
                  </div>
                </div>
                <RankCard xp={p.xp ?? 0} />
                <div className="hdr-pop-actions">
                  <a className="btn alt" href={href.quests} onClick={() => setPanel(null)}>{t('header.openQuests')}</a>
                  <a className="btn alt" href={href.league} onClick={() => setPanel(null)}>{t('header.openLeague')}</a>
                </div>
              </div>
            )}

            {panel === 'mistakes' && (
              <div className="hdr-pop-body">
                <div className="hdr-pop-head">
                  <div>
                    <div className="hdr-pop-eyebrow">{t('header.mistakesTitle')}</div>
                    <div className="hdr-pop-title tabnum">{t('header.mistakesDue', { n: dueCount })}</div>
                  </div>
                </div>
                {dueCount === 0 ? (
                  <div className="hdr-empty-row">
                    <Mascot pose="joy" size={62} anim="idle" />
                    <p className="mut small" style={{ margin: 0 }}>{t('header.mistakesEmpty')}</p>
                  </div>
                ) : (
                  <p className="small mut" style={{ margin: '4px 0 10px' }}>{t('review.total', { n: m })}</p>
                )}
                <div className="hdr-pop-actions">
                  {dueCount > 0 && (
                    <a className="btn" href={href.reviewSession} onClick={() => setPanel(null)}>
                      {t('review.startBtn', { n: Math.min(dueCount, 10) })}
                    </a>
                  )}
                  <a className="btn alt" href={href.review} onClick={() => setPanel(null)}>{t('header.openReview')}</a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
