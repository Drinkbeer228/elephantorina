import { useEffect, useRef, useState } from 'react';
import { LESSON_LINKS } from '../bank/lessonLinks';
import { lessonToBook } from '../bank/build';
import { mistakes } from '../test/progress';
import { Shell } from '../ui/Shell';
import { Home } from '../ui/Home';
import { TopicPage } from '../ui/TopicPage';
import { TestRunner } from '../ui/TestRunner';
import { Terms } from '../ui/Terms';
import { ListPage } from '../ui/ListPage';
import { TrainerView } from '../ui/TrainerView';
import { useProgress } from '../ui/useProgress';
import { incomingHash, isStationMode, useRoute } from './router';
import { postTitle } from './embed';

// Ссылка из библиотеки (`?book=`) или старая ссылка на урок (`?course=&lesson=`) → маршрут в hash.
// Выполняется до первого рендера, чтобы не мигала главная.
(() => {
  const target = incomingHash(window.location.search, (l) => lessonToBook(LESSON_LINKS, l));
  if (target) history.replaceState(null, '', window.location.pathname + target);
})();

export default function App() {
  const route = useRoute();
  const [progress, update] = useProgress();
  const urlStation = isStationMode(route, window.location.search);
  const [enteredFromStation, setEnteredFromStation] = useState(urlStation);
  const prevKind = useRef(route.kind);

  useEffect(() => {
    if (urlStation) {
      setEnteredFromStation(true);
    } else if (route.kind === 'practice' && prevKind.current === 'station') {
      setEnteredFromStation(true);
    } else if (route.kind !== 'practice') {
      setEnteredFromStation(false);
    }
    prevKind.current = route.kind;
  }, [route.kind, urlStation]);

  const stationMode = urlStation || (route.kind === 'practice' && enteredFromStation);

  useEffect(() => {
    const practiceTitle = stationMode
      ? 'Учебный стенд павильона · Elephantorina'
      : 'Полевой практикум · Elephantorina';
    const titles: Record<string, string> = {
      home: 'Elephantorina · Research Station',
      list: 'Список · Elephantorina',
      practice: practiceTitle,
      station: 'Учебный стенд павильона · Elephantorina',
    };
    document.title = titles[route.kind] ?? 'Elephantorina';
    const labels: Record<string, string> = {
      home: 'Главная',
      list: 'Список вопросов',
      book: 'Книга',
      terms: 'Термины',
      practice: stationMode ? 'Учебный стенд павильона' : 'Полевой практикум',
      station: 'Учебный стенд павильона',
      test: route.kind === 'test' && route.mode === 'exam' ? 'Зачёт' : 'Тренировка',
    };
    postTitle(labels[route.kind] ?? 'Elephantorina');
  }, [route, stationMode]);

  return (
    <Shell mistakes={mistakes(progress).size}>
      {route.kind === 'home' && <Home progress={progress} update={update} stationMode={stationMode} />}
      {route.kind === 'book' && <TopicPage id={route.id} progress={progress} />}
      {route.kind === 'terms' && <Terms id={route.id} />}
      {route.kind === 'test' && <TestRunner route={route} progress={progress} update={update} />}
      {(route.kind === 'practice' || route.kind === 'station') && (
        <TrainerView id={route.id} stationMode={stationMode} />
      )}
      {route.kind === 'list' && <ListPage />}
    </Shell>
  );
}
