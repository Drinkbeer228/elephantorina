import { LottieScene } from './LottieScene';
import { useState } from 'react';
import { TRAINERS, TRAINER_PROGRESS_KEY, createTrainerSession, getCompletionVerdict, getTrainer, goToTrainerCase, loadTrainerRecords, selectTrainerOption, summarizeTrainer, type TrainerSession } from '../practice/trainers';
import { TrainerDiagram } from '../ui/TrainerIllustrations';
import { useT } from './i18n';
import { href } from './logic';
import { Page, StatusBadge } from './ui';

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
  const trainer = getTrainer(id);
  if (!trainer) {
    const rec = loadTrainerRecords();
    return (
      <Page title={t('practice.title')} back={{ to: href.home, label: t('back.home') }}>
        <p className="mut">{t('practice.intro')}</p>
        <LottieScene src="anim/owl.json" size={170} />
        <div className="grid small-grid">
          {TRAINERS.map((x) => (
            <a key={x.id} className="course" href={href.practice(x.id)} lang="ru">
              <div className="ct">{x.title}</div><div className="small mut">{x.subtitle}</div>
              <div className="small" lang={undefined}>{t('practice.cases', { n: x.cases.length, w: tp('cases', x.cases.length) })}{rec[x.id] ? ` · ${t('practice.best', { n: rec[x.id]!.score })}` : ''}</div><StatusBadge status="draft" small />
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
  if (done) {
    const sum = summarizeTrainer(s);
    return (
      <Page title={trainer.title} back={back} lang="ru">
        <div className="end"><div className="big" aria-hidden>🐘</div><h2>{t('practice.result', { n: sum.score })}</h2><p>{t('practice.score', { ok: sum.correct, total: sum.total })}</p><p className="small mut">{getCompletionVerdict(sum.score, false)}</p></div>
        {sum.mistakes.map((m) => <div key={m.caseId} className="term"><b>{m.title}</b><div className="small">{t('practice.chosen', { a: m.chosenLabel ?? '—', b: m.correctLabel })}</div><div className="small mut">{m.summaryNote}</div></div>)}
        <div className="row"><button className="btn" onClick={() => { setS(createTrainerSession(trainer)); setDone(false); }}>{t('practice.again')}</button></div>
      </Page>
    );
  }
  return (
    <Page back={back} lang="ru">
      <h1>{trainer.title}</h1>
      <div className="mut small">{t('practice.eyebrow')} · {t('practice.meta', { i: s.index + 1, n: trainer.cases.length })} · <StatusBadge status="draft" small /></div>
      <h2>{c.title}</h2>
      <TrainerDiagram id={c.diagram} caption={c.diagramCaption} />
      <p><b>{t('practice.cue')}.</b> {c.observationCue}</p>
      <div className="q">{c.situation}</div>
      <h3>{t('practice.protocol')}</h3>
      {c.options.map((o, i) => {
        const cls = pick === null ? '' : i === c.correctIndex ? 'ok' : pick === i ? 'bad' : '';
        return <button key={o.id} className={`opt ${cls}`} disabled={pick !== null} onClick={() => setS(selectTrainerOption(s, i))}><span>{o.label}</span>{pick !== null && (pick === i || i === c.correctIndex) && <span className="onote">{o.feedback}</span>}</button>;
      })}
      {pick !== null && <div className={`fb ${pick === c.correctIndex ? 'ok' : 'bad'}`}><b>{pick === c.correctIndex ? t('practice.ok') : t('practice.bad')}</b><div>{t('practice.takeaway')}: {c.summaryNote}</div></div>}
      <div className="foot"><div className="in">
        {pick === null ? <button className="go" disabled>{t('practice.pick')}</button> : s.index + 1 < trainer.cases.length ? <button className="go" onClick={() => setS(goToTrainerCase(s, s.index + 1))}>{t('practice.next')}</button> : <button className="go" onClick={() => { saveScore(trainer.id, summarizeTrainer(s).score); setDone(true); }}>{t('practice.finish')}</button>}
      </div></div>
    </Page>
  );
}
