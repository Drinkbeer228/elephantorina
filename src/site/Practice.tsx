import { useState } from 'react';
import { TRAINERS, TRAINER_PROGRESS_KEY, createTrainerSession, formatOptionFeedback, getCompletionVerdict, getStandLabels, getTrainer, goToTrainerCase, loadTrainerRecords, selectTrainerOption, summarizeTrainer, type TrainerSession } from '../practice/trainers';
import { TrainerDiagram } from '../ui/TrainerIllustrations';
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

export function Practice({ id }: { id?: string }) {
  const trainer = getTrainer(id);
  if (!trainer) {
    const rec = loadTrainerRecords();
    return (
      <Page title="Практические ситуации" back={{ to: href.home, label: 'На главную' }}>
        <p className="mut">Три тренажёра по полевым ситуациям из старого приложения: выбор тактики кипера и разбор каждого решения. Материал перенесён без изменений и пока не сверен с источниками.</p>
        <div className="grid small-grid">
          {TRAINERS.map((t) => (
            <a key={t.id} className="course" href={href.practice(t.id)}>
              <div className="ct">{t.title}</div><div className="small mut">{t.subtitle}</div>
              <div className="small">{t.cases.length} ситуаций{rec[t.id] ? ` · лучший результат ${rec[t.id]!.score}%` : ''}</div><StatusBadge status="draft" small />
            </a>
          ))}
        </div>
      </Page>
    );
  }
  return <Runner key={trainer.id} trainerId={trainer.id} />;
}

function Runner({ trainerId }: { trainerId: string }) {
  const trainer = getTrainer(trainerId)!;
  const [s, setS] = useState<TrainerSession>(() => createTrainerSession(trainer));
  const [done, setDone] = useState(false);
  const labels = getStandLabels(false);
  const c = trainer.cases[s.index];
  const pick = s.picks[s.index];
  if (done) {
    const sum = summarizeTrainer(s);
    return (
      <Page title={trainer.title} back={{ to: href.practice(), label: 'Все ситуации' }}>
        <div className="end"><div className="big" aria-hidden>🐘</div><h2>Результат: {sum.score}%</h2><p>Верно {sum.correct} из {sum.total}.</p><p className="small mut">{getCompletionVerdict(sum.score, false)}</p></div>
        {sum.mistakes.map((m) => <div key={m.caseId} className="term"><b>{m.title}</b><div className="small">Выбрано: {m.chosenLabel ?? '—'}. Верно: {m.correctLabel}.</div><div className="small mut">{m.summaryNote}</div></div>)}
        <div className="row"><button className="btn" onClick={() => { setS(createTrainerSession(trainer)); setDone(false); }}>Пройти ещё раз</button></div>
      </Page>
    );
  }
  return (
    <Page title={trainer.title} back={{ to: href.practice(), label: 'Все ситуации' }}>
      <div className="mut small">{labels.eyebrow} · ситуация {s.index + 1} из {trainer.cases.length} · <StatusBadge status="draft" small /></div>
      <h2>{c.title}</h2>
      <TrainerDiagram id={c.diagram} caption={c.diagramCaption} />
      <p><b>{labels.cueLabel}.</b> {c.observationCue}</p>
      <div className="q">{c.situation}</div>
      <h3>{labels.protocolHeading}</h3>
      {c.options.map((o, i) => {
        const cls = pick === null ? '' : i === c.correctIndex ? 'ok' : pick === i ? 'bad' : '';
        return <button key={o.id} className={`opt ${cls}`} disabled={pick !== null} onClick={() => setS(selectTrainerOption(s, i))}><span>{o.label}</span>{pick !== null && (pick === i || i === c.correctIndex) && <span className="onote">{formatOptionFeedback(o.feedback, false)}</span>}</button>;
      })}
      {pick !== null && <div className={`fb ${pick === c.correctIndex ? 'ok' : 'bad'}`}><b>{pick === c.correctIndex ? labels.feedbackOk : labels.feedbackWrong}</b><div>{labels.takeawayLabel}: {c.summaryNote}</div></div>}
      <div className="foot"><div className="in">
        {pick === null ? <button className="go" disabled>Выберите вариант</button> : s.index + 1 < trainer.cases.length ? <button className="go" onClick={() => setS(goToTrainerCase(s, s.index + 1))}>Дальше</button> : <button className="go" onClick={() => { saveScore(trainer.id, summarizeTrainer(s).score); setDone(true); }}>Завершить</button>}
      </div></div>
    </Page>
  );
}
