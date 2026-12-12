import { lazy, Suspense, useEffect } from 'react';
import { LeaguePage, QuestsPage, Rail } from './Gamify';
import { About, Glossary, ArticlePage, GuidebookPage, Library, PathPage, Profile, useLegacyMigration } from './Pages';
import { LessonPage, ReviewSession } from './LessonPage';
import { IconLeague, IconLibrary, IconPath, IconPractice, IconProfile, IconQuests, LogoSlonovet } from './icons';
import { useT, type Key } from './i18n';
import { href, legacySearchToHash, type Route } from './logic';
import { useRoute } from './state';
import { SoundButton, StatsBar, ThemeButton, UnlockAllButton } from './TopBar';
import { LangSwitch, Loading } from './ui';
import { loadManifest, useAsync } from './data';
import { startFriendsSync } from './friends';

const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })));

function routeKey(r: Route): string {
  switch (r.page) {
    case 'course': return `course:${r.slug}`;
    case 'guide': return `guide:${r.course}:${r.unit}`;
    case 'lesson': return `lesson:${r.course}:${r.id}`;
    case 'library': return `library:${r.source ?? ''}:${r.all ? 'all' : 'cur'}`;
    case 'article': return `article:${r.id}`;
    case 'practice': return `practice:${r.id ?? ''}`;
    case 'book': return `book:${r.id}`;
    default: return r.page;
  }
}

function BookRedirect({ id }: { id: string }) {
  const man = useAsync(loadManifest, []);
  useEffect(() => {
    if (man.state !== 'ready') return;
    const hit = man.value.legacyBooks[id];
    window.location.replace(hit ? `#/course/${hit.course}?unit=${encodeURIComponent(hit.unit)}` : '#/');
  }, [man, id]);
  return <main className="page"><Loading what="book" /></main>;
}

const TABS = [
  { to: '#/', key: 'tab.path', pages: ['home', 'course', 'guide'], icon: <IconPath />, deskOnly: false },
  { to: '#/practice', key: 'tab.practice', pages: ['practice', 'review', 'review-session'], icon: <IconPractice />, deskOnly: false },
  { to: href.league, key: 'tab.points', pages: ['league'], icon: <IconLeague />, deskOnly: false },
  { to: href.quests, key: 'nav.quests', pages: ['quests'], icon: <IconQuests />, deskOnly: true },
  { to: '#/library', key: 'tab.library', pages: ['library', 'article', 'glossary'], icon: <IconLibrary />, deskOnly: false },
  { to: '#/profile', key: 'tab.profile', pages: ['profile', 'about'], icon: <IconProfile />, deskOnly: false },
] as const;

const RAIL_PAGES = new Set(['home', 'course', 'review']);

export function Site() {
  const route = useRoute();
  const { t } = useT();
  useLegacyMigration();
  useEffect(() => startFriendsSync(), []);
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
    case 'lesson': page = <LessonPage courseSlug={route.course} lessonId={route.id} />; break;
    case 'library': page = <Library source={route.source} all={route.all} />; break;
    case 'article': page = <ArticlePage id={route.id} />; break;
    case 'glossary': page = <Glossary />; break;
    case 'review-session': page = <ReviewSession />; break;
    case 'review': case 'practice': page = <Suspense fallback={<Loading />}><Practice id={route.page === 'practice' ? route.id : undefined} /></Suspense>; break;
    case 'profile': page = <Profile />; break;
    case 'quests': page = <QuestsPage />; break;
    case 'league': page = <LeaguePage />; break;
    case 'about': page = <About />; break;
    case 'book': page = <BookRedirect id={route.id} />; break;
    default: page = <PathPage />;
  }
  const pageKey = routeKey(route);
  if (route.page === 'lesson' || route.page === 'review-session') {
    return <div className="lessonview"><div className="page-fade" key={pageKey}>{page}</div></div>;
  }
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
            <UnlockAllButton />
            <ThemeButton />
            <SoundButton />
          </span>
        </div>
      </nav>
      <div className="main">
        <StatsBar wide={wide} />
        <div className={`content${wide ? ' wide' : ''}`}>
          <div className="page-fade" key={pageKey}>{page}</div>
        </div>
      </div>
      {showRail && <Rail />}
    </div>
  );
}
