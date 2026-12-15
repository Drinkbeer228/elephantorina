import { lazy, Suspense, useEffect } from 'react';
import { About, Glossary, GuidebookPage, PathPage, ReviewPage, Settings, useLegacyMigration } from './Pages';
import { LessonPage, ReviewSession, SortDemoLessonPage } from './LessonPage';
import { IconGear, IconGlossary, IconPath, IconPractice } from './icons';
import { useT, type Key } from './i18n';
import { href, legacySearchToHash, type Route } from './logic';
import { useRoute } from './state';
import { Loading } from './ui';

const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })));

function routeKey(r: Route): string {
  switch (r.page) {
    case 'course': return `course:${r.slug}`;
    case 'guide': return `guide:${r.course}:${r.unit}`;
    case 'lesson': return `lesson:${r.course}:${r.id}`;
    case 'glossary': return `glossary:${r.source ?? ''}`;
    case 'practice': return `practice:${r.id ?? ''}`;
    default: return r.page;
  }
}

const TABS = [
  { to: '#/', key: 'tab.path', pages: ['home', 'course', 'guide', 'review', 'review-session'], icon: <IconPath /> },
  { to: '#/practice', key: 'tab.practice', pages: ['practice'], icon: <IconPractice /> },
  { to: '#/glossary', key: 'tab.glossary', pages: ['glossary'], icon: <IconGlossary /> },
] as const;

export function Site() {
  const route = useRoute();
  const { t } = useT();
  useLegacyMigration();
  useEffect(() => {
    if (/^#\/profile(?:[/?]|$)/.test(window.location.hash)) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/settings`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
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
    case 'glossary': page = <Glossary />; break;
    case 'review-session': page = <ReviewSession />; break;
    case 'review': page = <ReviewPage />; break;
    case 'practice': page = <Suspense fallback={<Loading />}><Practice id={route.id} /></Suspense>; break;
    case 'settings': page = <Settings />; break;
    case 'about': page = <About />; break;
    case 'demo-sort': page = isDevSort ? <SortDemoLessonPage /> : <PathPage />; break;
    default: page = <PathPage />;
  }

  const pageKey = routeKey(route);
  if (route.page === 'lesson' || route.page === 'review-session' || isDevSort) {
    return <div className="lessonview"><div className="page-fade" key={pageKey}>{page}</div></div>;
  }

  const isPath = route.page === 'home' || route.page === 'course';
  const wide = !isPath && route.page !== 'demo-sort';
  const settingsActive = route.page === 'settings';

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
          href={href.settings}
          className={`tab tab-mobile-only${settingsActive ? ' on' : ''}`}
          aria-current={settingsActive ? 'page' : undefined}
          data-testid="tabbar-settings"
        >
          <IconGear size={24} /><span>{t('settings.title')}</span>
        </a>
        <div className="side-tools">
          <a
            href={href.settings}
            className={`side-profile${settingsActive ? ' on' : ''}`}
            aria-current={settingsActive ? 'page' : undefined}
            aria-label={t('settings.title')}
            title={t('settings.title')}
            data-testid="sidebar-settings"
          >
            <IconGear size={18} />
          </a>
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
