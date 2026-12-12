import { Atlas } from './Atlas';
import { CalfArt } from './CalfArt';
import { CalfGame } from './CalfGame';
import { FindGame } from './FindGame';
import { LottieScene } from './LottieScene';
import { useEffect, useState } from 'react';
import { TRAINERS, TRAINER_PROGRESS_KEY, createTrainerSession, getCompletionVerdict, getTrainer, goToTrainerCase, loadTrainerRecords, selectTrainerOption, summarizeTrainer, type TrainerSession } from '../practice/trainers';
import { TRAINER_DRAWINGS, TrainerDiagram } from '../ui/TrainerIllustrations';
import { Confetti, StarBurst } from './fx';
import { useT } from './i18n';
import { IconBolt, Mascot, Stars5 } from './icons';
import { href } from './logic';
import { ReviewBlock } from './Pages';
import { playBad, playFinish, playOk, playTap } from './sound';
import { Page, Progress, StatusBadge } from './ui';
import { WhoGame } from './WhoGame';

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
  if (id === 'calf') return <CalfGame />;
  return <PracticeList id={id} t={t} tp={tp} />;
}

function PracticeList({ id, t, tp }: { id?: string } & Pick<ReturnType<typeof useT>, 't' | 'tp'>) {
  const trainer = getTrainer(id);
  if (!trainer) {
    const rec = loadTrainerRecords();
    return (
      <Page title={t('nav.practice')} hideTitleOn="all">
        <ReviewBlock />
        <div className="practice-intro-row">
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
        <a className="who-card" href={href.practice('calf')}>
          <span className="calf-card-thumb" aria-hidden="true"><CalfArt phase={1} size={112} /></span>
          <span><b>{t('calf.title')}</b><span className="small mut">{t('calf.sub')}</span></span>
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
