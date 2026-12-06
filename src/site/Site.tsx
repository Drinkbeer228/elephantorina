import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LeaguePage, QuestsPage, Rail } from './Gamify';
import { About, CoursesPage, Glossary, ArticlePage, GuidebookPage, Library, PathPage, Profile, Review, useLegacyMigration } from './Pages';
import { LessonPage, ReviewSession } from './LessonPage';
import { IconBolt, IconCourses, IconFlame, IconLeague, IconLibrary, IconMistake, IconMoon, IconPath, IconPractice, IconProfile, IconQuests, IconReview, IconSoundOff, IconSoundOn, IconSun, LogoSlonovet } from './icons';
import { useT, type Key } from './i18n';
import { href, legacySearchToHash } from './logic';
import { setSoundEnabled, useSoundEnabled } from './sound';
import { useProgress, useRoute } from './state';
import { mistakeCount, streak } from './store';
import { setTheme, useTheme } from './theme';
import { LangSwitch, Loading } from './ui';
import { loadManifest, loadShown, useAsync } from './data';

const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })));

function BookRedirect({ id }: { id: string }) {
  const man = useAsync(loadManifest, []);
  useEffect(() => {
    if (man.state !== 'ready') return;
    const hit = man.value.legacyBooks[id];
    window.location.replace(hit ? `#/course/${hit.course}?unit=${encodeURIComponent(hit.unit)}` : '#/');
  }, [man, id]);
  return <main className="page"><Loading what="book" /></main>;
}

function SoundButton() {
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

function ThemeButton() {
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

function StatsBar({ wide }: { wide: boolean }) {
  const { t } = useT();
  const p = useProgress();
  const n = streak(p);
  const prev = useRef(n);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    const grew = n > prev.current;
    prev.current = n;
    if (!grew) return;
    setBump(true);
    const id = window.setTimeout(() => setBump(false), 600);
    return () => window.clearTimeout(id);
  }, [n]);
  const shown = useAsync(loadShown, []);
  const m = shown.state === 'ready' ? mistakeCount(p, shown.value) : 0;
  return (
    <div className="statsbar">
      <div className={`statsbar-in${wide ? ' wide' : ''}`}>
        <span className="statsbar-mobile-tools">
          <LangSwitch />
          <ThemeButton />
          <SoundButton />
        </span>
        <span className="sp" />
        <span className={`chip fire${n ? '' : ' mut'}${bump ? ' bump' : ''}`} title={t('stats.streak', { n })}><IconFlame size={20} />{n}</span>
        <span className="chip xp" title={t('stats.xp', { n: p.xp ?? 0 })}><IconBolt size={18} />{p.xp ?? 0}</span>
        <a className="chip err" href={href.review} title={t('stats.mistakes', { n: m })}><IconMistake size={18} />{m}</a>
      </div>
    </div>
  );
}

const TABS = [
  { to: '#/', key: 'tab.path', pages: ['home', 'course', 'guide'], icon: <IconPath />, deskOnly: false },
  { to: href.courses, key: 'nav.courses', pages: ['courses'], icon: <IconCourses />, deskOnly: true },
  { to: '#/review', key: 'tab.review', pages: ['review', 'review-session'], icon: <IconReview />, deskOnly: false },
  { to: '#/practice', key: 'tab.practice', pages: ['practice'], icon: <IconPractice />, deskOnly: false },
  { to: href.league, key: 'nav.league', pages: ['league'], icon: <IconLeague />, deskOnly: true },
  { to: href.quests, key: 'nav.quests', pages: ['quests'], icon: <IconQuests />, deskOnly: true },
  { to: '#/library', key: 'tab.library', pages: ['library', 'article', 'glossary'], icon: <IconLibrary />, deskOnly: false },
  { to: '#/profile', key: 'tab.profile', pages: ['profile', 'about'], icon: <IconProfile />, deskOnly: false },
] as const;

const RAIL_PAGES = new Set(['home', 'course', 'review']);

export function Site() {
  const route = useRoute();
  const { t } = useT();
  useLegacyMigration();
  useEffect(() => {
    const h = legacySearchToHash(window.location.search);
    if (h) {
      window.history.replaceState(null, '', `${window.location.pathname}${h}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [route.page, route.page === 'lesson' ? route.id : '']);
  let page;
  switch (route.page) {
    case 'course': page = <PathPage slug={route.slug} unit={route.unit} />; break;
    case 'guide': page = <GuidebookPage courseSlug={route.course} unitId={route.unit} />; break;
    case 'courses': page = <CoursesPage />; break;
    case 'lesson': page = <LessonPage courseSlug={route.course} lessonId={route.id} />; break;
    case 'library': page = <Library source={route.source} all={route.all} />; break;
    case 'article': page = <ArticlePage id={route.id} />; break;
    case 'glossary': page = <Glossary />; break;
    case 'review': page = <Review />; break;
    case 'review-session': page = <ReviewSession />; break;
    case 'practice': page = <Suspense fallback={<Loading />}><Practice id={route.id} /></Suspense>; break;
    case 'profile': page = <Profile />; break;
    case 'quests': page = <QuestsPage />; break;
    case 'league': page = <LeaguePage />; break;
    case 'about': page = <About />; break;
    case 'book': page = <BookRedirect id={route.id} />; break;
    default: page = <PathPage />;
  }
  if (route.page === 'lesson' || route.page === 'review-session') return <div className="lessonview">{page}</div>;
  const showRail = RAIL_PAGES.has(route.page);
  const wide = !showRail;
  return (
    <div className="shell">
      <nav className="tabbar" aria-label={t('nav.aria')}>
        <a className="brand-side" href="#/" aria-label={t('brand')}><LogoSlonovet /></a>
        {TABS.map((x) => {
          const active = (x.pages as readonly string[]).includes(route.page);
          return (
            <a
              key={x.to}
              href={x.to}
              className={`tab${active ? ' on' : ''}${x.deskOnly ? ' tab-desk' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              {x.icon}<span>{t(x.key as Key)}</span>
            </a>
          );
        })}
        <div className="side-tools">
          <LangSwitch />
          <span className="row tight" style={{ margin: 0 }}>
            <ThemeButton />
            <SoundButton />
          </span>
        </div>
      </nav>
      <div className="main">
        <StatsBar wide={wide} />
        <div className={`content${wide ? ' wide' : ''}`}>{page}</div>
      </div>
      {showRail && <Rail />}
    </div>
  );
}
