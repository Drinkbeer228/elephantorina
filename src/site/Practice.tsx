import { Atlas } from './Atlas';
import { FindGame } from './FindGame';
import { LottieScene } from './LottieScene';
import { useEffect, useMemo, useState } from 'react';
import { TRAINERS, TRAINER_PROGRESS_KEY, createTrainerSession, getCompletionVerdict, getTrainer, goToTrainerCase, loadTrainerRecords, selectTrainerOption, summarizeTrainer, type TrainerSession } from '../practice/trainers';
import { TRAINER_DRAWINGS, TrainerDiagram } from '../ui/TrainerIllustrations';
import { Confetti, StarBurst } from './fx';
import { useT, type Key } from './i18n';
import { IconCheck, IconBolt, Mascot, Stars5 } from './icons';
import { href, unlockedLessons } from './logic';
import { playBad, playFinish, playOk, playTap } from './sound';
import { Page, Progress, StatusBadge, ErrorBox, Loading } from './ui';
import { WhoGame } from './WhoGame';
import { loadCourse, loadLangCourse, loadManifest, useAsync } from './data';
import { toItem, type Item } from './LessonPage';
import { useProgress, updateProgress } from './state';
import { recordAnswer } from './store';
import type { Exercise } from '../content-model/types';
import type { CourseOverlay } from '../content-model/siteData';

function saveScore(id: string, score: number): void {
  try {
    const raw = localStorage.getItem(TRAINER_PROGRESS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[id] = { score, at: new Date().toISOString() };
    localStorage.setItem(TRAINER_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    /* хранилище недоступно */
  }
}

/** Тренажёры существуют только на русском: тексты ситуаций отмечены языком, интерфейс вокруг — на выбранном. */
export function Practice({ id }: { id?: string }) {
  const { t, tp } = useT();
  if (id === 'who') return <WhoGame />;
  if (id === 'atlas') return <Atlas />;
  if (id === 'find') return <FindGame />;
  if (id === 'random') return <RandomPracticeView />;
  return <PracticeList id={id} t={t} tp={tp} />;
}

function PracticeList({ id, t, tp }: { id?: string } & Pick<ReturnType<typeof useT>, 't' | 'tp'>) {
  const trainer = getTrainer(id);
  if (!trainer) {
    const rec = loadTrainerRecords();
    return (
      <Page title={t('nav.practice')} hideTitleOn="all">
        <div className="practice-intro-row">
          <h2 style={{ flex: 1, margin: 0 }}>{t('practice.randomTitle')}</h2>
        </div>
        <a className="who-card" href={href.practice('random')}>
          <img src={`${import.meta.env.BASE_URL}img/practice/savanna-front.jpg`} alt="" width={800} height={597} />
          <span><b>{t('practice.randomTitle')}</b><span className="small mut">{t('practice.randomSub')}</span></span>
        </a>
        <div className="practice-intro-row mt-6">
          <h2 style={{ flex: 1, margin: 0 }}>{t('practice.games')}</h2>
          <LottieScene src="anim/owl.json" size={100} />
        </div>
        <a className="who-card" href={href.practice('who')}>
          <img src={`${import.meta.env.BASE_URL}img/practice/savanna-front.jpg`} alt="" width={800} height={597} />
          <span><b>{t('who.title')}</b><span className="small mut">{t('who.sub')}</span></span>
        </a>
        <a className="who-card" href={href.practice('find')}>
          <img src={`${import.meta.env.BASE_URL}img/find/savanna-herd.webp`} alt="" width={1500} height={1120} />
          <span><b>{t('find.title')}</b><span className="small mut">{t('find.sub')}</span></span>
        </a>
        <a className="who-card" href={href.practice('atlas')}>
          <img src={`${import.meta.env.BASE_URL}img/atlas/savanna.webp`} alt="" width={1200} height={896} />
          <span><b>{t('atlas.title')}</b><span className="small mut">{t('atlas.sub')}</span></span>
        </a>
        <h2>{t('practice.keepers')}</h2>
        <p className="mut">{t('practice.intro')}</p>
        <div className="grid practice-grid">
          {TRAINERS.map((x) => (
            <a key={x.id} className="course" href={href.practice(x.id)} lang="ru">
              <div className="ct">{x.title}</div>
              <div className="small mut">{x.subtitle}</div>
              <div className="course-prog">
                <div className="small" lang={undefined}>{t('practice.cases', { n: x.cases.length, w: tp('cases', x.cases.length) })}{rec[x.id] ? ` · ${t('practice.best', { n: rec[x.id]!.score })}` : ''}</div>
                <div style={{ marginTop: 6 }}><StatusBadge status="draft" small /></div>
              </div>
            </a>
          ))}
        </div>
      </Page>
    );
  }
  return <Runner key={trainer.id} trainerId={trainer.id} />;
}

function RandomPracticeView() {
  const { t, lang } = useT();
  const progress = useProgress();
  const manifest = useAsync(loadManifest, []);
  const [retryKey, setRetryKey] = useState(0);

  const coursesAsync = useAsync(
    async () => {
      const m = await loadManifest();
      return Promise.all(m.courses.map(async (c) => ({ slug: c.slug, c: await loadCourse(c.slug), ov: await loadLangCourse(lang, c.slug) })));
    },
    [lang]
  );

  if (manifest.state === 'loading' || coursesAsync.state === 'loading') {
    return <Page title={t('practice.randomTitle')}><Loading /></Page>;
  }
  if (manifest.state === 'error') return <Page title={t('practice.randomTitle')}><ErrorBox message={manifest.message} /></Page>;
  if (coursesAsync.state === 'error') return <Page title={t('practice.randomTitle')}><ErrorBox message={coursesAsync.message} /></Page>;

  const pool: { courseSlug: string; ex: Exercise; ov: CourseOverlay | null }[] = [];
  for (const { slug, c, ov } of coursesAsync.value) {
    const { open } = unlockedLessons(c, (id) => !!progress.lessons[id]?.done);
    for (const u of c.units) {
      for (const l of u.lessons) {
        if (open.has(l.id)) {
          for (const e of l.exercises) {
            pool.push({ courseSlug: slug, ex: e, ov });
          }
        }
      }
    }
  }

  const shuffled = useMemo(() => {
    const arr = [...pool];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    return arr.slice(0, 10).map((x) => ({
      courseSlug: x.courseSlug,
      item: toItem(x.ex, progress.ex[x.ex.id]?.n ?? 0, x.ov),
    }));
  }, [retryKey, coursesAsync.value]);

  if (!shuffled.length) {
    return (
      <Page title={t('practice.randomTitle')} back={{ to: href.practice(), label: t('practice.back') }}>
        <div className="state">{t('practice.randomEmpty')}</div>
        <div className="center"><a className="btn" href={href.home}>{t('back.home')}</a></div>
      </Page>
    );
  }

  return <RandomRunner key={retryKey} initialItems={shuffled} lang={lang} onRetry={() => setRetryKey((k) => k + 1)} />;
}

function RandomRunner({
  initialItems,
  lang,
  onRetry,
}: {
  initialItems: { courseSlug: string; item: Item }[];
  lang: string;
  onRetry: () => void;
}) {
  const { t } = useT();
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<{ ok: boolean }[]>([]);
  const [finished, setFinished] = useState(false);
  const entry = initialItems[idx];
  const ruShown = lang !== 'ru';

  const finish = (rs: { ok: boolean }[]) => {
    playFinish(rs.every((r) => r.ok) && rs.length > 0);
    setFinished(true);
  };

  const next = () => {
    setPick(null);
    setChecked(false);
    if (idx + 1 >= initialItems.length) finish(results);
    else setIdx(idx + 1);
  };

  const answer = (ok: boolean) => {
    if (!entry) return;
    setChecked(true);
    if (ok) playOk(); else playBad();
    setResults((r) => [...r, { ok }]);
    updateProgress((p) => recordAnswer(p, entry.item.exId ?? entry.item.key, entry.courseSlug, ok));
  };

  if (finished) {
    const ok = results.filter((r) => r.ok).length;
    const total = results.length;
    const pct = total ? Math.round((ok / total) * 100) : 0;
    const perfect = ok === total && total > 0;
    return (
      <Page title={t('practice.randomTitle')} back={{ to: href.practice(), label: t('practice.back') }}>
        <div className="end step-anim">
          {perfect && <Confetti />}
          <Mascot pose={perfect ? 'congrats' : 'joy'} size={118} anim={perfect ? 'cheer' : 'enter'} />
          <h1>{perfect ? t('review.endPerfect' as Key) : t('review.endTitle' as Key)}</h1>
          <div className="endstats">
            <div className="es acc"><b>{t('end.acc')}</b><span><Stars5 value={(ok / Math.max(1, total)) * 5} size={18} /></span></div>
          </div>
          <p>{t('end.result', { ok, total })} ({pct}%)</p>
          <p className="mut small">{t('practice.randomDone' as Key)}</p>
        </div>
        <div className="checkbar ok"><div className="in checkrow">
          <button className="go" type="button" onClick={onRetry}>{t('practice.again')}</button>
          <a className="btn alt" href={href.practice()}>{t('practice.back')}</a>
        </div></div>
      </Page>
    );
  }

  if (!entry) return null;
  const it = entry.item;
  const correct = pick !== null && it.opts[pick].correct;
  const check = () => { if (pick !== null) answer(it.opts[pick].correct); };
  const skip = () => answer(false);

  return (
    <main className={`lessonpad${checked ? ' checked' : ''}`}>
      <div className="lbar">
        <a className="x" href={href.practice()} aria-label={t('lesson.close')}>✕</a>
        <div className="prog"><i style={{ width: `${((idx + 1) / initialItems.length) * 100}%` }} /></div>
        <span className="mut small tabnum">{idx + 1}/{initialItems.length}</span>
      </div>
      <div className="lesson step-anim">
        <div className="kind">{t('practice.randomTitle')} · <StatusBadge status={it.status} small /></div>
        <div {...(ruShown && !it.translated ? { lang: 'ru' } : {})}>
          {it.kind === 'case' && <h2>{it.title}</h2>}
          <div className="q">{it.prompt}</div>
          <div role="radiogroup" aria-label={t('lesson.options')}>
            {it.opts.map((o, i) => {
              const cls = checked ? (o.correct ? 'ok' : pick === i ? 'bad' : '') : pick === i ? 'sel' : '';
              return (
                <button key={i} role="radio" aria-checked={pick === i} className={`opt ${cls}`} disabled={checked} onClick={() => { playTap(); setPick(i); }}>
                  <span className="opt-row">
                    <span className="opt-key" aria-hidden="true">{i + 1}</span>
                    <span className="opt-txt">{o.text}</span>
                  </span>
                  {checked && (pick === i || o.correct) && o.note && <span className="onote">{o.note}</span>}
                </button>
              );
            })}
          </div>
        </div>
        {!checked && <p className="mut small kb-hint">{t('lesson.kbHint')}</p>}
      </div>
      {!checked ? (
        <div className="checkbar"><div className="in checkrow"><button className="btn alt skip" onClick={skip}>{t('lesson.skip')}</button><button className="go" disabled={pick === null} onClick={check}>{t('lesson.check')}</button></div></div>
      ) : (
        <div className="checkbar ok"><div className="in checkbar-feedback">
          <div className="verdict">
            <span className="verdict-circle" aria-hidden="true"><StarBurst /><IconCheck size={32} /></span>
            <div className="verdict-body"><div className="verdict-title">{correct ? t('lesson.correct') : t('lesson.wrong')}</div></div>
          </div>
          <button className="go checkbar-next" type="button" onClick={() => { playTap(); next(); }}>{idx + 1 >= initialItems.length ? t('lesson.finish') : t('lesson.continue')}</button>
        </div></div>
      )}
    </main>
  );
}

function Runner({ trainerId }: { trainerId: string }) {
  const { t } = useT();
  const trainer = getTrainer(trainerId)!;
  const [s, setS] = useState<TrainerSession>(() => createTrainerSession(trainer));
  const [done, setDone] = useState(false);
  const c = trainer.cases[s.index];
  const pick = s.picks[s.index];
  const back = { to: href.practice(), label: t('practice.back') };

  const choose = (i: number) => {
    if (pick !== null) return;
    if (i === c.correctIndex) playOk(); else playBad();
    setS(selectTrainerOption(s, i));
  };

  const advance = () => {
    if (pick === null) return;
    playTap();
    if (s.index + 1 < trainer.cases.length) {
      setS(goToTrainerCase(s, s.index + 1));
    } else {
      const sum = summarizeTrainer(s);
      saveScore(trainer.id, sum.score);
      playFinish(sum.correct === sum.total);
      setDone(true);
    }
  };

  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (pick === null && ['1', '2', '3', '4'].includes(e.key)) {
        const n = Number(e.key) - 1;
        if (n < c.options.length) {
          e.preventDefault();
          choose(n);
        }
      } else if (pick !== null && e.key === 'Enter') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, s.index, pick, trainer.id]);

  if (done) {
    const sum = summarizeTrainer(s);
    const perfect = sum.correct === sum.total;
    return (
      <Page title={trainer.title} back={back} lang="ru">
        <div className="end step-anim">
          {perfect && <Confetti />}
          <Mascot pose={perfect ? 'congrats' : 'joy'} size={112} anim={perfect ? 'cheer' : 'enter'} />
          <h2>{t('practice.result', { n: sum.score })}</h2>
          <div className="endstats">
            <div className={`es acc${perfect ? ' full' : ''}`}><b>{t('end.acc')}</b><span><Stars5 value={sum.score / 20} size={18} /></span></div>
            <div className="es xp"><b>{t('practice.eyebrow')}</b><span><IconBolt size={18} />{sum.correct}/{sum.total}</span></div>
          </div>
          <p>{t('practice.score', { ok: sum.correct, total: sum.total })}</p>
          <p className="small mut">{getCompletionVerdict(sum.score, false)}</p>
        </div>
        {sum.mistakes.length > 0 && (
          <div className="cards-grid">
            {sum.mistakes.map((m) => (
              <div key={m.caseId} className="term">
                <b>{m.title}</b>
                <div className="small">{t('practice.chosen', { a: m.chosenLabel ?? '—', b: m.correctLabel })}</div>
                <div className="small mut">{m.summaryNote}</div>
              </div>
            ))}
          </div>
        )}
        <div className="row" style={{ marginTop: 18 }}>
          <button className="btn" type="button" onClick={() => { playTap(); setS(createTrainerSession(trainer)); setDone(false); }}>{t('practice.again')}</button>
        </div>
      </Page>
    );
  }

  const isOk = pick !== null && pick === c.correctIndex;
  return (
    <Page back={back} lang="ru">
      <div className="practice-pad">
        <div className="practice-head">
          <h1>{trainer.title}</h1>
          <div className="row tight" style={{ alignItems: 'center' }}>
            <Progress value={s.index + (pick !== null ? 1 : 0)} max={trainer.cases.length} />
            <span className="mut small tabnum">{s.index + 1}/{trainer.cases.length}</span>
          </div>
          <div className="mut small">{t('practice.eyebrow')} · {t('practice.meta', { i: s.index + 1, n: trainer.cases.length })} · <StatusBadge status="draft" small /></div>
        </div>
        <div className="practice-split step-anim" key={`${trainer.id}-${c.id}`}>
          <div className="practice-case">
            <h2 style={{ marginTop: 0 }}>{c.title}</h2>
            <TrainerDiagram id={c.diagram} caption={c.diagramCaption} />
            {TRAINER_DRAWINGS[c.diagram] && <p className="mut small">{t('lesson.aiDrawings')}</p>}
            <p><b>{t('practice.cue')}.</b> {c.observationCue}</p>
          </div>
          <div className="practice-choices">
            <div className="q" style={{ marginTop: 0 }}>{c.situation}</div>
            <h3>{t('practice.protocol')}</h3>
            <div role="radiogroup" aria-label={t('practice.protocol')}>
              {c.options.map((o, i) => {
                const cls = pick === null ? '' : i === c.correctIndex ? 'ok' : pick === i ? 'bad' : '';
                return (
                  <button key={o.id} role="radio" aria-checked={pick === i} className={`opt ${cls}`} disabled={pick !== null} onClick={() => choose(i)}>
                    <span className="opt-row">
                      <span className="opt-key" aria-hidden="true">{i + 1}</span>
                      <span className="opt-txt">{o.label}</span>
                    </span>
                    {pick !== null && (pick === i || i === c.correctIndex) && <span className="onote">{o.feedback}</span>}
                  </button>
                );
              })}
            </div>
            {pick === null && <p className="mut small kb-hint">{t('lesson.kbHint')}</p>}
          </div>
        </div>
        <div className={`checkbar practice-check${pick !== null ? (isOk ? ' ok' : ' bad') : ''}`} aria-live="polite">
          <div className="in">
            {pick === null ? (
              <button className="go" type="button" disabled>{t('practice.pick')}</button>
            ) : (
              <>
                <div className="verdict">
                  <Mascot pose={isOk ? 'explain' : 'sad'} size={48} anim={isOk ? 'cheer' : 'wobble'} />
                  <div className="verdict-body">
                    <div className="verdict-title">{isOk && <StarBurst />}{isOk ? t('practice.ok') : t('practice.bad')}</div>
                    <div className="mut small verdict-say">{t('practice.takeaway')}: {c.summaryNote}</div>
                  </div>
                </div>
                <button className={`go${isOk ? '' : ' bad'}`} type="button" onClick={advance}>
                  {s.index + 1 < trainer.cases.length ? t('practice.next') : t('practice.finish')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}
