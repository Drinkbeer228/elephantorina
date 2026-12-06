import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LeaguePage, QuestsPage, Rail } from './Gamify';
import { About, CoursesPage, Glossary, Library, PathPage, Profile, Review, useLegacyMigration } from './Pages';
import { LessonPage } from './LessonPage';
import { IconBolt, IconFlame, IconLibrary, IconMistake, IconPath, IconPractice, IconProfile, IconReview } from './icons';
import { useT, type Key } from './i18n';
import { href, legacySearchToHash } from './logic';
import { useProgress, useRoute } from './state';
import { mistakeCount, streak } from './store';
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

function StatsBar() {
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
      <LangSwitch />
      <span className="sp" />
      <span className={`chip fire${n ? '' : ' mut'}${bump ? ' bump' : ''}`} title={t('stats.streak', { n })}><IconFlame size={20} />{n}</span>
      <span className="chip xp" title={t('stats.xp', { n: p.xp ?? 0 })}><IconBolt size={18} />{p.xp ?? 0}</span>
      <a className="chip err" href={href.review} title={t('stats.mistakes', { n: m })}><IconMistake size={18} />{m}</a>
    </div>
  );
}

const TABS = [
  { to: '#/', key: 'tab.path', pages: ['home', 'course', 'courses'], icon: <IconPath /> },
  { to: '#/review', key: 'tab.review', pages: ['review'], icon: <IconReview /> },
  { to: '#/library', key: 'tab.library', pages: ['library', 'glossary'], icon: <IconLibrary /> },
  { to: '#/practice', key: 'tab.practice', pages: ['practice'], icon: <IconPractice /> },
  { to: '#/profile', key: 'tab.profile', pages: ['profile', 'about'], icon: <IconProfile /> },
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
  let page;
  switch (route.page) {
    case 'course': page = <PathPage slug={route.slug} unit={route.unit} />; break;
    case 'courses': page = <CoursesPage />; break;
    case 'lesson': page = <LessonPage courseSlug={route.course} lessonId={route.id} />; break;
    case 'library': page = <Library source={route.source} />; break;
    case 'glossary': page = <Glossary />; break;
    case 'review': page = <Review />; break;
    case 'practice': page = <Suspense fallback={<Loading />}><Practice id={route.id} /></Suspense>; break;
    case 'profile': page = <Profile />; break;
    case 'quests': page = <QuestsPage />; break;
    case 'league': page = <LeaguePage />; break;
    case 'about': page = <About />; break;
    case 'book': page = <BookRedirect id={route.id} />; break;
    default: page = <PathPage />;
  }
  if (route.page === 'lesson') return <div className="lessonview">{page}</div>;
  return (
    <div className="shell">
      <nav className="tabbar" aria-label={t('nav.aria')}>
        <a className="brand-side" href="#/">🐘 {t('brand')}</a>
        {TABS.map((x) => <a key={x.to} href={x.to} className={`tab${(x.pages as readonly string[]).includes(route.page) ? ' on' : ''}`} aria-current={(x.pages as readonly string[]).includes(route.page) ? 'page' : undefined}>{x.icon}<span>{t(x.key as Key)}</span></a>)}
        <a href={href.quests} className={`sidelink${route.page === 'quests' ? ' on' : ''}`}>{t('nav.quests')}</a>
        <a href={href.league} className={`sidelink${route.page === 'league' ? ' on' : ''}`}>{t('nav.league')}</a>
      </nav>
      <div className="main">
        <StatsBar />
        <div className="content">{page}</div>
      </div>
      {!['quests', 'league', 'profile'].includes(route.page) && <Rail />}
    </div>
  );
}
