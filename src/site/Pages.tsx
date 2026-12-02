import { useEffect, useMemo, useState } from 'react';
import type { GlossaryEntry, Manifest, ManifestCourse, SiteCourse, SiteSource } from '../content-model/siteData';
import { loadCourse, loadGlossary, loadIdMap, loadManifest, useAsync } from './data';
import { href, plural } from './logic';
import { getProgress, updateProgress, useProgress } from './state';
import { LEGACY_PROGRESS_KEY, dueForReview, migrateLegacy, mistakeCount, type Progress as P } from './store';
import { CountsBar, ErrorBox, Loading, Page, Progress, SourceLink, StatusBadge, STATUS_HINT, STATUS_LABEL, sourceShort } from './ui';

const lessonsOf = (c: SiteCourse) => c.units.flatMap((u) => u.lessons);
const doneIn = (m: ManifestCourse, p: P) => m.lesson_ids.filter((id) => p.lessons[id]?.done).length;

export function Home() {
  const man = useAsync(loadManifest, []);
  const p = useProgress();
  useLegacyMigration();
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const m = man.value;
  const ex = m.stats.exercises;
  const lastCourse = p.last ? m.courses.find((c) => c.slug === p.last!.course) : undefined;
  return (
    <Page wide>
      <section className="hero">
        <h1>Слонолинго</h1>
        <p>Учебный курс о слонах: короткие уроки, вопросы, разборы случаев, карточки терминов и библиотека источников. Работает без регистрации; прогресс хранится на этом устройстве.</p>
        <div className="row">
          {p.last && lastCourse ? <a className="btn" href={href.lesson(p.last.course, p.last.lesson)}>Продолжить</a> : <a className="btn" href={href.course('who-is-the-elephant')}>Начать с курса «Кто такой слон?»</a>}
          <a className="btn alt" href={href.review}>Повторение{mistakeCount(p) ? ` (ошибок: ${mistakeCount(p)})` : ''}</a>
        </div>
      </section>
      <section className="notice">
        <b>Идёт наполнение.</b> Из {ex.draft + ex.editorial + ex.expert} упражнений проверено по источникам <b>{ex.editorial + ex.expert}</b>, остальные <b>{ex.draft}</b> — перенесённые черновики старого материала. У каждого задания видно его состояние. <a href={href.about}>Что значат состояния</a>
      </section>
      <h2>Курсы</h2>
      <div className="grid">
        {m.courses.map((c) => (
          <a key={c.id} className="course" href={href.course(c.slug)}>
            <div className="ct">{c.title}</div>
            {c.subtitle && <div className="mut small clamp">{c.subtitle}</div>}
            <div className="small">{c.units} {plural(c.units, 'раздел', 'раздела', 'разделов')} · {c.lessons} {plural(c.lessons, 'урок', 'урока', 'уроков')} · {c.exercises.draft + c.exercises.editorial + c.exercises.expert} упражнений</div>
            <CountsBar c={c.exercises} />
            <div className="small mut">{c.exercises.editorial + c.exercises.expert > 0 ? `Проверено: ${c.exercises.editorial + c.exercises.expert} из ${c.exercises.draft + c.exercises.editorial + c.exercises.expert}` : 'Все задания — черновики'}</div>
            <Progress value={doneIn(c, p)} max={c.lessons} />
          </a>
        ))}
      </div>
      <h2>Ещё</h2>
      <div className="grid small-grid">
        <a className="course" href={href.library()}><div className="ct">Библиотека источников</div><div className="small mut">{m.stats.sources} источников с библиографией и связями с уроками</div></a>
        <a className="course" href={href.glossary}><div className="ct">Глоссарий</div><div className="small mut">{m.stats.terms.draft + m.stats.terms.editorial + m.stats.terms.expert} терминов</div></a>
        <a className="course" href={href.practice()}><div className="ct">Практические ситуации</div><div className="small mut">Три тренажёра по полевым ситуациям</div></a>
      </div>
    </Page>
  );
}

/** Один раз переносит результаты старого приложения, если они есть в этом браузере. */
function useLegacyMigration() {
  useEffect(() => {
    const p = getProgress();
    if (p.migrated) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(LEGACY_PROGRESS_KEY); } catch { /* недоступно */ }
    if (!raw) { updateProgress((x) => ({ ...x, migrated: true })); return; }
    loadIdMap().then((m) => updateProgress((x) => migrateLegacy(x, raw, m.map, m.course).progress)).catch(() => undefined);
  }, []);
}

export function CoursePage({ slug, unit }: { slug: string; unit?: string }) {
  const c = useAsync(() => loadCourse(slug), [slug]);
  const man = useAsync(loadManifest, []);
  const p = useProgress();
  useEffect(() => {
    if (c.state === 'ready' && unit) document.getElementById(unit)?.scrollIntoView({ block: 'start' });
  }, [c.state, unit]);
  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page back={{ to: href.home, label: 'Все курсы' }}><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const sources = new Map(man.value.sources.map((s) => [s.id, s]));
  const all = lessonsOf(course);
  const done = all.filter((l) => p.lessons[l.id]?.done).length;
  const nextLesson = all.find((l) => !p.lessons[l.id]?.done);
  return (
    <Page back={{ to: href.home, label: 'Все курсы' }} wide>
      <div className="mut small">Курс</div>
      <h1>{course.title}</h1>
      {course.subtitle && <p className="mut">{course.subtitle}</p>}
      <div className="row"><StatusBadge status={course.status} /><span className="small mut">Пройдено уроков: {done} из {all.length}</span></div>
      <Progress value={done} max={all.length} />
      {course.status === 'draft' && <div className="notice">Этот курс собран из старого материала. Задания и тексты пока <b>не проверены</b> по источникам; у каждого задания это отмечено. Правильный ответ в таких заданиях бывает самым длинным или самым подробным: это недостаток черновиков, который мы исправляем при проверке.</div>}
      {course.status !== 'draft' && <div className="notice good">{STATUS_HINT[course.status]}</div>}
      {nextLesson && <div className="row"><a className="btn" href={href.lesson(course.slug, nextLesson.id)}>{done ? 'Продолжить' : 'Начать курс'}</a></div>}
      {course.units.map((u) => {
        const src = u.library_book_id ? sources.get(`src:elephantology/${u.library_book_id}`) : undefined;
        return (
          <section key={u.id} id={u.id} className="unit">
            <div className="uh"><h2>{u.title}</h2>{src && <a className="small" href={href.library(src.id)}>Источник и библиография</a>}</div>
            <div className="path">
              {u.lessons.map((l, i) => {
                const rec = p.lessons[l.id];
                const off = [0, 34, 0, -34][i % 4];
                return (
                  <a key={l.id} className={`node${rec?.done ? ' done' : ''}`} style={{ marginLeft: off }} href={href.lesson(course.slug, l.id)}>
                    <span className="circ" aria-hidden>{rec?.done ? '✓' : (l.terms.length ? '🗂' : l.cards.length && !l.exercises.length ? '📖' : i + 1)}</span>
                    <span className="nt"><b>{l.title}</b>
                      <span className="small mut">{l.cards.length ? `${l.cards.length} ${plural(l.cards.length, 'карточка', 'карточки', 'карточек')}` : ''}{l.cards.length && (l.exercises.length || l.terms.length) ? ' · ' : ''}{l.exercises.length ? `${l.exercises.length} ${plural(l.exercises.length, 'задание', 'задания', 'заданий')}` : ''}{l.terms.length ? `${l.terms.length} ${plural(l.terms.length, 'термин', 'термина', 'терминов')}` : ''}{rec?.done ? ` · лучший результат ${rec.best}%` : ''}</span>
                      <StatusBadge status={l.status} small /></span>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </Page>
  );
}

export function Library({ source }: { source?: string }) {
  const man = useAsync(loadManifest, []);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (man.state === 'ready' && source) document.getElementById(source)?.scrollIntoView({ block: 'center' });
  }, [man.state, source]);
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const m = man.value;
  const ql = q.trim().toLowerCase();
  const match = (s: SiteSource) => !ql || `${s.title} ${(s.authors ?? []).join(' ')} ${s.year ?? ''} ${s.library_book_id ?? ''}`.toLowerCase().includes(ql);
  const checked = m.sources.filter((s) => s.bibliography_status === 'verified' && match(s));
  const articles = m.sources.filter((s) => s.bibliography_status !== 'verified' && match(s));
  const courseTitle = new Map(m.courses.map((c) => [c.id, c]));
  const card = (s: SiteSource) => (
    <article key={s.id} id={s.id} className={`src${source === s.id ? ' hl' : ''}`}>
      <div className="row tight"><span className="tag">{({ article: 'статья', paper: 'научная статья', report: 'отчёт', book: 'книга', guideline: 'руководство', video: 'видео', own_notes: 'конспект' } as Record<string, string>)[s.kind] ?? s.kind}</span>
        <span className={`tag ${s.bibliography_status === 'verified' ? 'tg' : 'tw'}`}>{s.bibliography_status === 'verified' ? 'выходные данные проверены' : 'выходные данные не проверены'}</span>
        <span className="tag">{({ unknown: 'права не уточнены', open: 'открытый', link_only: 'только ссылка', own_notes_only: 'только свои конспекты' } as Record<string, string>)[s.rights]}</span></div>
      <h3>{s.citation ?? s.title}</h3>
      {s.library_book_id && <div className="small mut">Статья энциклопедии «Слонология», {s.library_book_id}</div>}
      <div className="small row tight">{s.doi && <a href={`https://doi.org/${s.doi}`} target="_blank" rel="noreferrer">DOI</a>}{s.url && <a href={s.url} target="_blank" rel="noreferrer">Читать источник</a>}</div>
      {s.checked_via && <div className="small mut">Проверка выходных данных: {s.checked_via} ({s.checked_at})</div>}
      {s.used_in.length > 0 ? (
        <details><summary className="small">Используется в уроках ({s.used_in.length})</summary>
          <ul className="small">{s.used_in.slice(0, 40).map((u) => <li key={u.lesson}><a href={href.lesson(courseTitle.get(u.course)?.slug ?? '', u.lesson)}>{courseTitle.get(u.course)?.title}: {u.lessonTitle}</a></li>)}</ul></details>
      ) : <div className="small mut">Пока ни в одном уроке не используется.</div>}
    </article>
  );
  return (
    <Page title="Библиотека источников" back={{ to: href.home, label: 'На главную' }} wide>
      <p className="mut">Источник, курс и урок — разные вещи: один источник питает несколько курсов, а курс собирается из нескольких источников. Здесь выходные данные и связи с уроками; полные тексты защищённых книг не копируются.</p>
      <input className="search" type="search" placeholder="Поиск по названию, автору, году" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск по источникам" />
      <h2>Научные источники курсов ({checked.length})</h2>
      {checked.map(card)}
      <h2>Статьи энциклопедии «Слонология» ({articles.length})</h2>
      <p className="small mut">Из них собраны перенесённые курсы. Литература этих статей не проверена, поэтому утверждения старого материала остаются черновиками.</p>
      {articles.map(card)}
    </Page>
  );
}

export function Glossary() {
  const g = useAsync(loadGlossary, []);
  const man = useAsync(loadManifest, []);
  const [q, setQ] = useState('');
  const list = useMemo(() => (g.state === 'ready' ? g.value.filter((e: GlossaryEntry) => !q.trim() || `${e.term} ${e.definition}`.toLowerCase().includes(q.trim().toLowerCase())) : []), [g, q]);
  if (g.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (g.state === 'error') return <Page><ErrorBox message={g.message} /></Page>;
  const sources = new Map((man.state === 'ready' ? man.value.sources : []).map((s) => [s.id, s]));
  return (
    <Page title="Глоссарий" back={{ to: href.home, label: 'На главную' }}>
      <input className="search" type="search" placeholder="Поиск по терминам" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск по терминам" />
      <p className="small mut">Терминов: {list.length}</p>
      {list.map((e) => (
        <div key={e.id} className="term"><div className="row tight"><b>{e.term}</b> <StatusBadge status={e.status} small /></div><div>{e.definition}</div>
          <div className="small mut">{e.source_ids.map((id, i) => <span key={id}>{i > 0 && ', '}<SourceLink id={id} source={sources.get(id)} /></span>)}</div></div>
      ))}
    </Page>
  );
}

export function About() {
  const man = useAsync(loadManifest, []);
  if (man.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const s = man.value.stats;
  const total = s.exercises.draft + s.exercises.editorial + s.exercises.expert;
  return (
    <Page title="О проверке материала" back={{ to: href.home, label: 'На главную' }}>
      <p>Слонолинго собран из материала старого приложения Elephantorina и новых курсов. Чтобы никто не принял непроверенное за установленный факт, у каждого задания, карточки и термина показано его состояние.</p>
      <div className="def"><StatusBadge status="draft" /><p>{STATUS_HINT.draft} В таком задании правильный ответ может быть самым длинным или самым подробным, а ссылки на литературу в разборе — не подтверждёнными.</p></div>
      <div className="def"><StatusBadge status="editorial" /><p>{STATUS_HINT.editorial} Для каждого утверждения указан источник, основа сверки (полный текст, аннотация, текст оценки, пресс-релиз) и что именно подтверждено.</p></div>
      <div className="def"><StatusBadge status="expert" /><p>{STATUS_HINT.expert} Пока такого материала нет: состояние присваивается только после рецензии специалиста.</p></div>
      <h2>Что сейчас на сайте</h2>
      <table className="tbl"><tbody>
        <tr><td>Курсов</td><td>{s.courses}</td></tr><tr><td>Разделов</td><td>{s.units}</td></tr><tr><td>Уроков</td><td>{s.lessons}</td></tr>
        <tr><td>Упражнений</td><td>{total}: {STATUS_LABEL.editorial.toLowerCase()} — {s.exercises.editorial}, {STATUS_LABEL.expert.toLowerCase()} — {s.exercises.expert}, {STATUS_LABEL.draft.toLowerCase()} — {s.exercises.draft}</td></tr>
        <tr><td>Терминов</td><td>{s.terms.draft + s.terms.editorial + s.terms.expert}</td></tr><tr><td>Карточек теории</td><td>{s.cards}</td></tr><tr><td>Источников</td><td>{s.sources}</td></tr>
      </tbody></table>
      <h2>Как устроено</h2>
      <p>Курс собран по дисциплине энциклопедии «Слонология», раздел — по статье, урок — это несколько заданий с материалом из старого курса. Вопросы без привязки к книге вынесены в курс «Материал без книги». Курс «Кто такой слон?» написан заново и проверен по источникам.</p>
      <p>Результаты хранятся только в этом браузере. Результаты старого приложения переносятся автоматически, если они были на этом устройстве.</p>
      <p className="small mut">Старые ссылки вида <code>?book=…</code> и <code>#/book/…</code> ведут к разделу нужной книги.</p>
    </Page>
  );
}

export function Review() {
  const p = useProgress();
  const due = dueForReview(p);
  const slugs = [...new Set(due.map((id) => p.ex[id].c).filter(Boolean))];
  const courses = useAsync(async () => Promise.all(slugs.map((s) => loadCourse(s))), [slugs.join('|')]);
  if (courses.state === 'loading') return <Page><Loading /></Page>;
  if (courses.state === 'error') return <Page><ErrorBox message={courses.message} /></Page>;
  const lessonOf = new Map<string, { course: string; lesson: string; title: string }>();
  const exTitle = new Map<string, string>();
  for (const c of courses.value) for (const l of lessonsOf(c)) for (const e of l.exercises) { lessonOf.set(e.id, { course: c.slug, lesson: l.id, title: l.title }); exTitle.set(e.id, e.type === 'single_choice' ? e.prompt : e.title); }
  const known = due.filter((id) => lessonOf.has(id));
  return (
    <Page title="Повторение" back={{ to: href.home, label: 'На главную' }}>
      <p className="mut">Сюда попадают задания, в которых вы ошиблись, и верные ответы, которые пора освежить (через 1, 3, 7 и 21 день).</p>
      <p><b>{known.length}</b> {plural(known.length, 'задание ждёт', 'задания ждут', 'заданий ждут')} повторения. Всего ошибок сейчас: {mistakeCount(p)}.</p>
      {known.length === 0 && <div className="state">Пока повторять нечего. Пройдите урок, и здесь появятся задания.</div>}
      {known.slice(0, 30).map((id) => (
        <a key={id} className="rv" href={href.lesson(lessonOf.get(id)!.course, lessonOf.get(id)!.lesson)}>
          <span className={`dot ${p.ex[id].last ? 'w' : 'e'}`} aria-label={p.ex[id].last ? 'пора освежить' : 'ошибка'} />
          <span><b>{exTitle.get(id)}</b><span className="small mut"> — {lessonOf.get(id)!.title}</span></span>
        </a>
      ))}
      <p className="small mut">Откройте урок, чтобы пройти задание ещё раз. Порядок вариантов при этом меняется.</p>
    </Page>
  );
}
