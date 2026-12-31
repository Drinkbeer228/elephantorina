import { Suspense, useEffect } from 'react';
import { PathPage } from './Path';
import { IconLibrary, IconPath, IconSettings } from './icons';
import { useT, type Key } from './i18n';
import { href, legacySearchToHash, type Route } from './logic';
import { getProgress, updateProgress, useRoute } from './state';
import { LEGACY_PROGRESS_KEY, migrateLegacy } from './store';
import { Loading, SheetThemeContext } from './ui';
import { loadIdMap, loadManifest, useAsync } from './data';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { NetworkStatusBar } from './NetworkStatusBar';
import { lazyRetry } from './lazyRetry';

const GuidebookPage = lazyRetry(() =>
  import('./GuidebookPage').then((m) => ({ default: m.GuidebookPage })),
);
const Settings = lazyRetry(() =>
  import('./SettingsPage').then((m) => ({ default: m.Settings })),
);
const LessonPage = lazyRetry(() =>
  import('./LessonPage').then((m) => ({ default: m.LessonPage })),
);
const ReviewSession = lazyRetry(() =>
  import('./LessonPage').then((m) => ({ default: m.ReviewSession })),
);
const SortDemoLessonPage = lazyRetry(() =>
  import('./LessonPage').then((m) => ({ default: m.SortDemoLessonPage })),
);
const Library = lazyRetry(() =>
  import('./Pages').then((m) => ({ default: m.Library })),
);
const ArticlePage = lazyRetry(() =>
  import('./Pages').then((m) => ({ default: m.ArticlePage })),
);
const Glossary = lazyRetry(() =>
  import('./Pages').then((m) => ({ default: m.Glossary })),
);
const About = lazyRetry(() =>
  import('./Pages').then((m) => ({ default: m.About })),
);
const ReviewPage = lazyRetry(() =>
  import('./Pages').then((m) => ({ default: m.ReviewPage })),
);

/** Один раз переносит результаты старого приложения, если они есть в этом браузере. */
function useLegacyMigration() {
  useEffect(() => {
    const p = getProgress();
    if (p.migrated) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(LEGACY_PROGRESS_KEY); } catch { /* недоступно */ }
    if (!raw) { updateProgress((x) => ({ ...x, migrated: true })); return; }
    loadIdMap()
      .then((m) =>
        updateProgress((x) => (x.migrated ? x : migrateLegacy(x, raw, m.map, m.course).progress)),
      )
      .catch(() => undefined);
  }, []);
}

function RouteFallback({ what }: { what?: 'lesson' | 'book' }) {
  return (
    <main className="page min-h-[60vh] bg-[#F5EFE2]">
      <Loading what={what} />
    </main>
  );
}

function resolveLessonBiome(
  courseSlug: string | undefined,
  courses: readonly { slug: string; biome?: string }[] | undefined,
): 'savanna' | 'jungle' | 'archive' {
  if (!courseSlug) return 'archive';
  const found = courses?.find((c) => c.slug === courseSlug);
  if (found?.biome === 'jungle' || courseSlug === 'veterinary') return 'jungle';
  if (found?.biome === 'savanna' || courseSlug === 'slonovedenie') return 'savanna';
  return 'archive';
}

function routeKey(r: Route): string {
  switch (r.page) {
    case 'home':
    case 'course': return 'path';
    case 'guide': return `guide:${r.course}:${r.unit}`;
    case 'lesson': return `lesson:${r.course}:${r.id}`;
    case 'library': return `library:${r.source ?? ''}:${r.all ? 'all' : 'cur'}`;
    case 'article': return `article:${r.id}`;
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
  { to: '#/library', key: 'tab.library', pages: ['library', 'article', 'glossary'], icon: <IconLibrary /> },
] as const;

export function Site() {
  const route = useRoute();
  const { t } = useT();
  const man = useAsync(loadManifest, []);
  useLegacyMigration();
  useEffect(() => {
    const h = legacySearchToHash(window.location.search);
    if (h) {
      window.history.replaceState(null, '', `${window.location.pathname}${h}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }, []);
  useEffect(() => {
    if (route.page === 'course') return;
    window.scrollTo(0, 0);
  }, [route.page, route.page === 'lesson' ? route.id : '']);
  useEffect(() => {
    const sync = () => {
      document.documentElement.classList.toggle('is-page-hidden', document.hidden);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      document.documentElement.classList.remove('is-page-hidden');
    };
  }, []);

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
    case 'settings': page = <Settings />; break;
    case 'about': page = <About />; break;
    case 'demo-sort': page = isDevSort ? <SortDemoLessonPage /> : <PathPage />; break;
    case 'book': page = <BookRedirect id={route.id} />; break;
    default: page = <PathPage />;
  }

  const pageKey = routeKey(route);
  if (route.page === 'lesson' || route.page === 'review-session' || isDevSort) {
    const lessonBiome = route.page === 'lesson'
      ? resolveLessonBiome(route.course, man.state === 'ready' ? man.value.courses : undefined)
      : 'archive';
    return (
      <SheetThemeContext.Provider value="archive">
        <div className="lessonview" data-lesson-biome={lessonBiome}>
          <div className="page-fade" key={pageKey}>
            <SceneErrorBoundary scope="page">
              <Suspense fallback={<RouteFallback what="lesson" />}>{page}</Suspense>
            </SceneErrorBoundary>
          </div>
          <NetworkStatusBar inLesson />
        </div>
      </SheetThemeContext.Provider>
    );
  }

  const isPath = route.page === 'home' || route.page === 'course';
  const isArchive =
    route.page === 'guide' ||
    route.page === 'library' ||
    route.page === 'article' ||
    route.page === 'glossary' ||
    route.page === 'settings' ||
    route.page === 'about' ||
    route.page === 'review';
  const settingsActive = route.page === 'settings';

  return (
    <SheetThemeContext.Provider value={isArchive ? 'archive' : null}>
      <div className={`shell${isPath ? ' is-path' : ''}${isArchive ? ' is-archive' : ''}`}>
      <div className="main">
        <div className={`content${isPath ? ' path-flush' : ''}`}>
          <div className="page-fade" key={pageKey}>
            <SceneErrorBoundary scope="page">
              <Suspense fallback={<RouteFallback />}>{page}</Suspense>
            </SceneErrorBoundary>
          </div>
        </div>
      </div>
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
          className={`tab${settingsActive ? ' on' : ''}`}
          aria-current={settingsActive ? 'page' : undefined}
          data-testid="tabbar-settings"
        >
          <IconSettings size={24} /><span>{t('tab.settings')}</span>
        </a>
      </nav>
      <NetworkStatusBar />
      </div>
    </SheetThemeContext.Provider>
  );
}
