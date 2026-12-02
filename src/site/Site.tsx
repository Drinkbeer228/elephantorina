import { lazy, Suspense, useEffect } from 'react';
import { About, CoursePage, Glossary, Home, Library, Review } from './Pages';
import { LessonPage } from './LessonPage';
import { legacySearchToHash } from './logic';
import { useRoute } from './state';
import { Loading } from './ui';
import { loadManifest } from './data';
import { useAsync } from './data';

const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })));

function BookRedirect({ id }: { id: string }) {
  const man = useAsync(loadManifest, []);
  useEffect(() => {
    if (man.state !== 'ready') return;
    const hit = man.value.legacyBooks[id];
    window.location.replace(hit ? `#/course/${hit.course}?unit=${encodeURIComponent(hit.unit)}` : '#/');
  }, [man, id]);
  return <main className="page"><Loading what="Открываем раздел книги" /></main>;
}

export function Site() {
  const route = useRoute();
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
  const nav = [['#/', 'Курсы', 'home'], ['#/review', 'Повторение', 'review'], ['#/library', 'Библиотека', 'library'], ['#/glossary', 'Глоссарий', 'glossary'], ['#/practice', 'Практика', 'practice'], ['#/about', 'О проверке', 'about']] as const;
  const inLesson = route.page === 'lesson';
  return (
    <>
      {!inLesson && (
        <header className="top">
          <a className="logo" href="#/">🐘 Слонолинго</a>
          <nav aria-label="Разделы сайта">{nav.map(([h, l, k]) => <a key={k} href={h} className={route.page === k || (k === 'home' && (route.page === 'course')) ? 'on' : ''}>{l}</a>)}</nav>
        </header>
      )}
      {page}
    </>
  );
}
