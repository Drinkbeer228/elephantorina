import { lazy, Suspense, useEffect } from 'react';
import { About, CoursePage, Glossary, Home, Library, Review } from './Pages';
import { LessonPage } from './LessonPage';
import { LANGS, setLang, useT, type Lang } from './i18n';
import { legacySearchToHash } from './logic';
import { useRoute } from './state';
import { Loading } from './ui';
import { loadManifest, useAsync } from './data';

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

const LANG_NAME: Record<Lang, string> = { ru: 'RU', en: 'EN' };

function LangSwitch() {
  const { lang, t } = useT();
  return (
    <div className="langs" role="group" aria-label={t('lang.aria')}>
      {LANGS.map((l) => <button key={l} className={l === lang ? 'on' : ''} aria-pressed={l === lang} lang={l} onClick={() => setLang(l)}>{LANG_NAME[l]}</button>)}
    </div>
  );
}

export function Site() {
  const route = useRoute();
  const { t } = useT();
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
    case 'course': page = <CoursePage slug={route.slug} unit={route.unit} />; break;
    case 'lesson': page = <LessonPage courseSlug={route.course} lessonId={route.id} />; break;
    case 'library': page = <Library source={route.source} />; break;
    case 'glossary': page = <Glossary />; break;
    case 'review': page = <Review />; break;
    case 'practice': page = <Suspense fallback={<Loading />}><Practice id={route.id} /></Suspense>; break;
    case 'about': page = <About />; break;
    case 'book': page = <BookRedirect id={route.id} />; break;
    default: page = <Home />;
  }
  const nav = [['#/', 'nav.courses', 'home'], ['#/review', 'nav.review', 'review'], ['#/library', 'nav.library', 'library'], ['#/glossary', 'nav.glossary', 'glossary'], ['#/practice', 'nav.practice', 'practice'], ['#/about', 'nav.about', 'about']] as const;
  return (
    <>
      <header className="top">
        <a className="logo" href="#/">🐘 {t('brand')}</a>
        {route.page !== 'lesson' && <nav aria-label={t('nav.aria')}>{nav.map(([h, k, p]) => <a key={p} href={h} className={route.page === p || (p === 'home' && route.page === 'course') ? 'on' : ''}>{t(k)}</a>)}</nav>}
        <LangSwitch />
      </header>
      {page}
    </>
  );
}
