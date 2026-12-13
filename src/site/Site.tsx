import { lazy, Suspense, useEffect } from 'react';
import { About, Glossary, ArticlePage, GuidebookPage, Library, PathPage, Profile, ReviewPage, useLegacyMigration } from './Pages';
import { LessonPage, ReviewSession, SortDemoLessonPage } from './LessonPage';
import { IconLibrary, IconPath, IconPractice, IconUser } from './icons';
import { useT, type Key } from './i18n';
import { href, legacySearchToHash, type Route } from './logic';
import { useRoute } from './state';
import { UnlockAllButton } from './TopBar';
import { Loading } from './ui';
import { loadManifest, useAsync } from './data';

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
  { to: '#/', key: 'tab.path', pages: ['home', 'course', 'guide', 'review', 'review-session'], icon: <IconPath /> },
  { to: '#/practice', key: 'tab.practice', pages: ['practice'], icon: <IconPractice /> },
  { to: '#/library', key: 'tab.library', pages: ['library', 'article', 'glossary'], icon: <IconLibrary /> },
] as const;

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

  const isDevSort = route.page === 'demo-sort' && import.meta.env.DEV;

  let page;
  switch (route.page) {
    case 'course': page = <PathPage slug={route.slug} unit={route.unit} />; break;
    case 'guide': page = <GuidebookPage courseSlug={route.course} unitId={route.unit} />; break;
    case 'lesson': page = <LessonPage courseSlug={route.course} lessonId={route.id} />; break;
    case 'library': page = <Library source={route.source} all={route.all} />; break;
    case 'article': page = <ArticlePage id={route.id} />; break;
    case 'glossary': page = <Glossary />; break;
    case 'review-session': page = <ReviewSession />; break;
    case 'review': page = <ReviewPage />; break;
    case 'practice': page = <Suspense fallback={<Loading />}><Practice id={route.id} /></Suspense>; break;
    case 'profile': page = <Profile />; break;
    case 'about': page = <About />; break;
    case 'demo-sort': page = isDevSort ? <SortDemoLessonPage /> : <PathPage />; break;
    case 'book': page = <BookRedirect id={route.id} />; break;
    default: page = <PathPage />;
  }

  const pageKey = routeKey(route);
  if (route.page === 'lesson' || route.page === 'review-session' || isDevSort) {
    return <div className="lessonview"><div className="page-fade" key={pageKey}>{page}</div></div>;
  }

  const isPath = route.page === 'home' || route.page === 'course';
  const wide = !isPath && route.page !== 'demo-sort';
  const profileActive = route.page === 'profile';

  return (
    <div className={`shell${isPath ? ' is-path' : ''}`}>
      <nav className="tabbar" aria-label={t('nav.aria')}>
        {TABS.map((x) => {
          const active = (x.pages as readonly string[]).includes(route.page);
          return (
            <a
              key={x.to}
              href={x.to}
              className={`tab${active ? ' on' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              {x.icon}<span>{t(x.key as Key)}</span>
            </a>
          );
        })}
        <a
          href={href.profile}
          className={`tab tab-mobile-only${profileActive ? ' on' : ''}`}
          aria-current={profileActive ? 'page' : undefined}
          data-testid="tabbar-profile"
        >
          <IconUser size={24} /><span>{t('tab.profile')}</span>
        </a>
        <div className="side-tools">
          <a
            href={href.profile}
            className={`side-profile${profileActive ? ' on' : ''}`}
            aria-current={profileActive ? 'page' : undefined}
            data-testid="sidebar-profile"
          >
            <IconUser size={18} />
            <span>{t('tab.profile')}</span>
          </a>
          {import.meta.env.DEV && <UnlockAllButton />}
        </div>
      </nav>
      <div className="main">
        <div className={`content${wide ? ' wide' : ''}${isPath ? ' path-flush' : ''}`}>
          <div className="page-fade" key={pageKey}>{page}</div>
        </div>
      </div>
    </div>
  );
}
