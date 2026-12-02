import { useMemo, useState } from 'react';
import type { Exercise, IntroCard, Term } from '../content-model/types';
import { shownStatus, type Manifest, type ShownStatus, type SiteCourse, type SiteLesson } from '../content-model/siteData';
import { loadCourse, loadManifest, useAsync } from './data';
import { href, optionOrder, termQuestions, toChoice, plural } from './logic';
import { Markup } from './md';
import { getProgress, updateProgress, useProgress } from './state';
import { completeLesson, recordAnswer, visitLesson } from './store';
import { ErrorBox, Loading, Page, SourceLink, StatusBadge, STATUS_HINT } from './ui';

interface Opt { text: string; correct: boolean; note?: string | null }
interface Item {
  key: string; kind: 'choice' | 'case' | 'term'; title?: string; prompt: string; opts: Opt[]; explanation: string; ex?: Exercise; status: ShownStatus; exId?: string;
}
type Step = { t: 'card'; card: IntroCard; status: ShownStatus } | { t: 'flash'; term: Term } | { t: 'q'; item: Item };

function toItem(e: Exercise, attempt: number): Item {
  const status = shownStatus(e.review);
  if (e.type === 'single_choice') {
    const order = optionOrder(e.id, e.options.length, attempt);
    return { key: e.id, kind: 'choice', prompt: e.prompt, ex: e, status, exId: e.id, explanation: e.explanation, opts: order.map((i) => ({ text: e.options[i], correct: i === e.correct_index, note: e.option_notes?.[i] ?? null })) };
  }
  const order = optionOrder(e.id, e.options.length, attempt);
  return { key: e.id, kind: 'case', title: e.title, prompt: e.situation, ex: e, status, exId: e.id, explanation: '', opts: order.map((i) => ({ text: e.options[i].text, correct: e.options[i].correct, note: e.options[i].feedback })) };
}

function buildSteps(lesson: SiteLesson, course: SiteCourse, attemptOf: (id: string) => number): Step[] {
  const steps: Step[] = [];
  const cardStatus = lesson.status;
  for (const card of lesson.cards) steps.push({ t: 'card', card, status: cardStatus });
  for (const t of lesson.terms) steps.push({ t: 'flash', term: t });
  for (const e of lesson.exercises) steps.push({ t: 'q', item: toItem(e, attemptOf(e.id)) });
  if (lesson.terms.length) {
    const pool = course.units.flatMap((u) => u.lessons.flatMap((l) => l.terms));
    for (const q of termQuestions(lesson.terms, pool)) {
      const c = q;
      const order = optionOrder(c.id, c.options.length, attemptOf(c.id));
      const term = lesson.terms.find((t) => t.id === c.termId)!;
      steps.push({ t: 'q', item: { key: c.id, kind: 'term', prompt: c.prompt, status: shownStatus(term.review), explanation: `Определение из карточки: ${term.definition}`, opts: order.map((i) => ({ text: c.options[i], correct: i === c.answer })) } });
    }
  }
  return steps;
}

export function LessonPage({ courseSlug, lessonId }: { courseSlug: string; lessonId: string }) {
  const course = useAsync(() => loadCourse(courseSlug), [courseSlug]);
  const manifest = useAsync(loadManifest, []);
  if (course.state === 'loading' || manifest.state === 'loading') return <Page><Loading what="Открываем урок" /></Page>;
  if (course.state === 'error') return <Page><ErrorBox message={course.message} /></Page>;
  if (manifest.state === 'error') return <Page><ErrorBox message={manifest.message} /></Page>;
  const unit = course.value.units.find((u) => u.lessons.some((l) => l.id === lessonId));
  const lesson = unit?.lessons.find((l) => l.id === lessonId);
  if (!unit || !lesson) return <Page back={{ to: href.course(courseSlug), label: 'К курсу' }}><div className="state err">Такого урока нет. Возможно, ссылка устарела.</div></Page>;
  return <Runner key={lesson.id} course={course.value} lesson={lesson} unitTitle={unit.title} unitId={unit.id} manifest={manifest.value} />;
}

function Runner({ course, lesson, unitTitle, unitId, manifest }: { course: SiteCourse; lesson: SiteLesson; unitTitle: string; unitId: string; manifest: Manifest }) {
  const progress = useProgress();
  const steps = useMemo(() => {
    updateProgress((p) => visitLesson(p, lesson.id, course.slug));
    return buildSteps(lesson, course, (id) => getProgress().ex[id]?.n ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [flip, setFlip] = useState(false);
  const [results, setResults] = useState<{ ok: boolean; step: Step }[]>([]);
  const [finished, setFinished] = useState(false);
  const back = { to: href.course(course.slug, unitId), label: course.title };
  const sources = new Map(manifest.sources.map((s) => [s.id, s]));

  const finish = (rs: { ok: boolean; step: Step }[]) => {
    const total = rs.length;
    const pct = total ? Math.round((rs.filter((r) => r.ok).length / total) * 100) : 100;
    updateProgress((p) => completeLesson(p, lesson.id, course.slug, pct));
    setFinished(true);
  };
  const step = steps[idx];
  const next = () => {
    setPick(null); setChecked(false); setFlip(false);
    if (idx + 1 >= steps.length) finish(results); else setIdx(idx + 1);
  };

  if (!steps.length) return <Page back={back}><div className="state">В этом уроке пока нет материала.</div></Page>;

  if (finished) {
    const ok = results.filter((r) => r.ok).length;
    const wrong = results.filter((r) => !r.ok);
    const idx2 = course.units.flatMap((u) => u.lessons).findIndex((l) => l.id === lesson.id);
    const nextLesson = course.units.flatMap((u) => u.lessons)[idx2 + 1];
    return (
      <Page back={back}>
        <div className="end">
          <div className="big" aria-hidden>🐘</div>
          <h1>Урок пройден</h1>
          {results.length > 0 ? <p>Верно {ok} из {results.length}{wrong.length ? `. Неверные ответы попадут в «Повторение».` : '. Без ошибок.'}</p> : <p>Материал прочитан.</p>}
          <StatusBadge status={lesson.status} />
          <p className="mut small">{STATUS_HINT[lesson.status]}</p>
          <div className="row">
            {nextLesson && <a className="btn" href={href.lesson(course.slug, nextLesson.id)}>Следующий урок</a>}
            {wrong.length > 0 && <a className="btn alt" href={href.review}>Повторить ошибки</a>}
            <a className="btn alt" href={href.course(course.slug)}>К курсу</a>
          </div>
        </div>
      </Page>
    );
  }

  const bar = <div className="bar"><a className="x" href={href.course(course.slug)} aria-label="Закрыть урок">✕</a><div className="prog"><i style={{ width: `${(idx / steps.length) * 100}%` }} /></div><span className="mut small">{idx + 1}/{steps.length}</span></div>;
  const head = <div className="mut small crumbs">{course.title} · {unitTitle} · {lesson.title}</div>;

  if (step.t === 'card') {
    return (
      <Page>{bar}{head}
        <div className="kind">Материал урока</div>
        <h2>{step.card.heading}</h2>
        <Markup text={step.card.body} />
        <div className="cardfoot"><StatusBadge status={step.status} small /> <span className="mut small">{step.status === 'draft' ? 'Текст перенесён из старого курса и не сверен с источниками.' : 'Сверено с источниками урока.'}</span>
          {lesson.source_ids.length > 0 && <div className="small">Источники урока: {lesson.source_ids.map((id, i) => <span key={id}>{i > 0 && ', '}<SourceLink id={id} source={sources.get(id)} /></span>)}</div>}</div>
        <div className="foot"><div className="in"><button className="go" onClick={next}>Дальше</button></div></div>
      </Page>
    );
  }
  if (step.t === 'flash') {
    return (
      <Page>{bar}{head}
        <div className="kind">Карточка термина</div>
        <button className={`flash${flip ? ' flip' : ''}`} onClick={() => setFlip(!flip)} aria-label="Перевернуть карточку">
          <span className="fa">{step.term.term}</span><span className="fb">{step.term.definition}</span>
        </button>
        <p className="mut small center">Нажмите на карточку, чтобы увидеть определение.</p>
        <div className="cardfoot"><StatusBadge status={shownStatus(step.term.review)} small /></div>
        <div className="foot"><div className="in"><button className="go" onClick={next}>Дальше</button></div></div>
      </Page>
    );
  }
  const it = step.item;
  const correct = pick !== null && it.opts[pick].correct;
  const check = () => {
    if (pick === null) return;
    setChecked(true);
    const ok = it.opts[pick].correct;
    setResults((r) => [...r, { ok, step }]);
    if (it.exId) updateProgress((p) => recordAnswer(p, it.exId!, course.slug, ok));
    else updateProgress((p) => recordAnswer(p, it.key, course.slug, ok));
  };
  const attempts = progress.ex[it.key]?.n ?? 0;
  return (
    <Page>{bar}{head}
      <div className="kind">{it.kind === 'case' ? 'Разбор случая' : it.kind === 'term' ? 'Термин' : 'Выбор ответа'} · <StatusBadge status={it.status} small /></div>
      {it.kind === 'case' && <h2>{it.title}</h2>}
      <div className="q">{it.prompt}</div>
      <div role="radiogroup" aria-label="Варианты ответа">
        {it.opts.map((o, i) => {
          const cls = checked ? (o.correct ? 'ok' : pick === i ? 'bad' : '') : pick === i ? 'sel' : '';
          return (
            <button key={i} role="radio" aria-checked={pick === i} className={`opt ${cls}`} disabled={checked} onClick={() => setPick(i)}>
              <span>{o.text}</span>
              {checked && (pick === i || o.correct) && o.note && <span className="onote">{o.note}</span>}
            </button>
          );
        })}
      </div>
      {checked && (
        <div className={`fb ${correct ? 'ok' : 'bad'}`} aria-live="polite">
          <b>{correct ? 'Верно.' : 'Не совсем.'}</b> {it.explanation}
          <Evidence item={it} sources={sources} />
        </div>
      )}
      {attempts > 1 && !checked && <p className="mut small">Вы отвечали на этот вопрос раньше: {attempts} {plural(attempts, 'раз', 'раза', 'раз')}.</p>}
      <div className="foot"><div className="in">
        {!checked ? <button className="go" disabled={pick === null} onClick={check}>Проверить</button> : <button className={`go${correct ? '' : ' bad'}`} onClick={next}>{idx + 1 >= steps.length ? 'Завершить' : 'Дальше'}</button>}
      </div></div>
    </Page>
  );
}

function Evidence({ item, sources }: { item: Item; sources: Map<string, Manifest['sources'][number]> }) {
  const refs = item.ex?.source_refs ?? [];
  const BASIS: Record<string, string> = { full_text: 'полный текст', abstract: 'только аннотация', assessment: 'текст оценки', press_release: 'пресс-релиз' };
  return (
    <div className="evid">
      <StatusBadge status={item.status} small /> <span className="mut small">{STATUS_HINT[item.status]}</span>
      {item.status === 'draft' ? (
        <div className="small">
          {refs.length === 0 ? <p>Источник не указан: вопрос взят из общей викторины старого приложения.</p> : (
            <>
              <p>Ссылки не сверены. Статья-основа: {refs.map((r) => <SourceLink key={r.source_id} id={r.source_id} source={sources.get(r.source_id)} />)}.</p>
              {refs[0].citation_text && <p>В разборе старого вопроса названо: {refs[0].citation_text}</p>}
            </>
          )}
        </div>
      ) : (
        <ul className="small">
          {refs.filter((r) => r.verified).map((r, i) => (
            <li key={i}><SourceLink id={r.source_id} source={sources.get(r.source_id)} /> <span className="tag">{BASIS[r.basis ?? ''] ?? '—'}</span> {r.evidence_note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
