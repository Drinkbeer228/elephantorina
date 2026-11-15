import { useCallback, useEffect, useState } from 'react';
import { navigate } from '../app/router';
import {
  TRAINERS,
  createTrainerSession,
  formatMentorNote,
  formatOptionFeedback,
  getCompletionVerdict,
  getStandLabels,
  getTrainer,
  goToTrainerCase,
  loadTrainerRecords,
  saveTrainerCompletion,
  selectTrainerOption,
  sendTrainerCloseRequest,
  summarizeTrainer,
  type TrainerId,
  type TrainerProgressMap,
  type TrainerSession,
  type TrainerSpec,
  type TrainerSummary,
} from '../practice/trainers';
import { TrainerDiagram } from './TrainerIllustrations';
import { Icon, Link, plural } from './common';

export function TrainerView({ id, stationMode = false }: { id?: TrainerId; stationMode?: boolean }) {
  const trainer = id ? getTrainer(id) : undefined;
  const [records, setRecords] = useState<TrainerProgressMap>(() => loadTrainerRecords());
  const labels = getStandLabels(stationMode);

  const handleReturnToStation = useCallback(() => {
    sendTrainerCloseRequest(window.parent, window.location.origin);
    if (window.parent === window) {
      navigate({ kind: 'home', ...(stationMode ? { station: true as const } : {}) });
    }
  }, [stationMode]);

  if (!trainer) {
    return (
      <main className="stand-page">
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <Link
              to={{ kind: 'home', ...(stationMode ? { station: true as const } : {}) }}
              className="stand-btn"
            >
              <Icon name="arrow-left" size={16} />
              К книгам и тестам
            </Link>
            {stationMode && (
              <button type="button" onClick={handleReturnToStation} className="stand-btn accent">
                ← На станцию
              </button>
            )}
          </div>

          <section className="stand-surface p-6 sm:p-7">
            <div className="stand-eyebrow">{labels.eyebrow}</div>
            <h1 className="h1 mt-2">{labels.heading}</h1>
            <p className="mt-3 text-[15.5px] leading-relaxed stand-muted max-w-[600px]">
              Полевые ситуации у вольера, в шлюзовой камере и на утренней уборке: считывание поз, порядок перегона и копрологическая оценка рациона.
            </p>
            <div className="mt-6 grid gap-3">
              {TRAINERS.map((item) => {
                const rec = records[item.id];
                return (
                  <Link
                    key={item.id}
                    to={{ kind: 'practice', id: item.id, ...(stationMode ? { station: true as const } : {}) }}
                    className="stand-card stand-card-link"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="stand-eyebrow">{item.stage}</span>
                      {rec && (
                        <span className="num text-[13px] font-semibold" style={{ color: '#2E5A44' }}>
                          Завершено · {rec.score} / 100
                        </span>
                      )}
                    </div>
                    <div className="serif text-[19px] font-semibold leading-snug">{item.title}</div>
                    <p className="m-0 text-[14.5px] leading-relaxed stand-muted">{item.subtitle}</p>
                    <div className="flex items-center justify-between gap-3 pt-1 text-[13.5px] font-semibold" style={{ color: '#2E5A44' }}>
                      <span className="num">{plural(item.cases.length, 'ситуация', 'ситуации', 'ситуаций')}</span>
                      <span className="inline-flex items-center gap-1">
                        {rec ? 'Повторить разбор' : 'Открыть тренажёр'}
                        <Icon name="arrow-right" size={15} />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <ActiveTrainer
      key={trainer.id}
      trainer={trainer}
      stationMode={stationMode}
      onSaved={setRecords}
      onReturnToStation={handleReturnToStation}
    />
  );
}

function ActiveTrainer({
  trainer,
  stationMode,
  onSaved,
  onReturnToStation,
}: {
  trainer: TrainerSpec;
  stationMode: boolean;
  onSaved: (next: TrainerProgressMap) => void;
  onReturnToStation: () => void;
}) {
  const [session, setSession] = useState<TrainerSession>(() => createTrainerSession(trainer));
  const [summary, setSummary] = useState<TrainerSummary | null>(null);
  const labels = getStandLabels(stationMode);
  const listRoute = { kind: 'practice' as const, ...(stationMode ? { station: true as const } : {}) };

  const currentCase = trainer.cases[session.index]!;
  const picked = session.picks[session.index] ?? null;
  const revealed = picked !== null;
  const isLast = session.index === trainer.cases.length - 1;
  const isRight = picked === currentCase.correctIndex;
  const chosenOption = picked !== null ? currentCase.options[picked] : undefined;

  const finishTrainer = useCallback(() => {
    const result = summarizeTrainer(session);
    const updated = saveTrainerCompletion(trainer.id, result.score);
    onSaved(updated);
    setSummary(result);
    window.scrollTo({ top: 0 });
  }, [session, trainer.id, onSaved]);

  const handleNext = useCallback(() => {
    if (!revealed) return;
    if (!isLast) {
      setSession((prev) => goToTrainerCase(prev, prev.index + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    finishTrainer();
  }, [revealed, isLast, finishTrainer]);

  const handleRestart = useCallback(() => {
    setSummary(null);
    setSession(createTrainerSession(trainer));
    window.scrollTo({ top: 0 });
  }, [trainer]);

  useEffect(() => {
    if (summary) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < currentCase.options.length) {
          setSession((prev) => selectTrainerOption(prev, idx));
        }
      } else if (e.key === 'Enter' && revealed) {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' && session.index > 0) {
        setSession((prev) => goToTrainerCase(prev, prev.index - 1));
      } else if (e.key === 'ArrowRight' && revealed && !isLast) {
        setSession((prev) => goToTrainerCase(prev, prev.index + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [summary, currentCase.options.length, revealed, handleNext, session.index, isLast]);

  if (summary) {
    const verdict = getCompletionVerdict(summary.score, stationMode);

    return (
      <main className="stand-page">
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <Link to={listRoute} className="stand-btn">
              <Icon name="arrow-left" size={16} />
              К списку тренажёров
            </Link>
            {stationMode && (
              <button type="button" onClick={onReturnToStation} className="stand-btn accent">
                ← На станцию
              </button>
            )}
          </div>

          <section className="stand-surface p-6 sm:p-8">
            <div className="stand-eyebrow">{trainer.title} · итог разбора</div>
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-5">
              <div
                className="shrink-0 flex flex-col items-center justify-center rounded-2xl px-6 py-4"
                style={{ background: '#E8E4DA', border: '1.6px solid #2C302E', minWidth: '148px' }}
              >
                <div className="serif text-[38px] font-semibold leading-none num" style={{ color: '#2E5A44' }}>
                  {summary.score}
                </div>
                <div className="text-[12.5px] font-semibold mt-1 num stand-muted">из 100 баллов</div>
              </div>
              <div>
                <h1 className="h1 text-[28px]">
                  {summary.mistakes.length === 0 ? 'Все ситуации пройдены без ошибок' : 'Разбор ситуаций завершён'}
                </h1>
                <p className="mt-2 text-[15px] leading-relaxed num">
                  Верных решений: <strong>{summary.correct} из {summary.total}</strong>. Результат сохранён.
                </p>
              </div>
            </div>

            <div className="stand-feedback mt-5">
              <div className="font-semibold text-[15px] leading-relaxed">{verdict}</div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={handleRestart} className="stand-btn">
                <Icon name="repeat" size={16} />
                Пройти заново
              </button>
              {stationMode ? (
                <button type="button" onClick={onReturnToStation} className="stand-btn accent">
                  ← На станцию
                </button>
              ) : (
                <Link to={listRoute} className="stand-btn accent">
                  К списку тренажёров
                </Link>
              )}
            </div>
          </section>

          {summary.mistakes.length > 0 && (
            <section className="mt-8">
              <h2 className="h2 mb-4">Разбор допущенных ошибок ({summary.mistakes.length})</h2>
              <div className="grid gap-3">
                {summary.mistakes.map((m) => (
                  <article key={m.caseId} className="stand-surface p-5">
                    <div className="serif text-[18px] font-semibold leading-snug">{m.title}</div>
                    <div className="mt-3 grid gap-2 text-[14.5px]">
                      <div className="flex items-start gap-2">
                        <span className="shrink-0 mt-0.5" style={{ color: '#B85D42' }}>
                          <Icon name="x" size={16} />
                        </span>
                        <span>
                          <strong>Ваш выбор:</strong> {m.chosenLabel ?? 'решение не выбрано'}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="shrink-0 mt-0.5" style={{ color: '#2E5A44' }}>
                          <Icon name="check" size={16} />
                        </span>
                        <span>
                          <strong>Верный протокол:</strong> {m.correctLabel}
                        </span>
                      </div>
                    </div>
                    <p className="mt-3 mb-0 text-[14.5px] leading-relaxed stand-muted">{m.summaryNote}</p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="stand-page">
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <Link to={listRoute} className="stand-btn">
            <Icon name="arrow-left" size={16} />
            К списку тренажёров
          </Link>
          {stationMode && (
            <button type="button" onClick={onReturnToStation} className="stand-btn accent">
              ← На станцию
            </button>
          )}
        </div>

        <section className="stand-surface p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="stand-eyebrow">{trainer.title}</span>
            <span className="text-[13.5px] font-semibold num stand-muted">
              Ситуация {session.index + 1} / {trainer.cases.length}
            </span>
          </div>

          <div className="flex gap-1.5 mt-3" role="navigation" aria-label="Ход разбора ситуаций">
            {trainer.cases.map((c, i) => {
              const p = session.picks[i];
              const cls =
                p === null ? '' : p === c.correctIndex ? 'is-ok' : 'is-no';
              const locked = p === null && i > session.index;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`stand-step ${cls} ${i === session.index ? 'is-cur' : ''}`}
                  aria-label={`Ситуация ${i + 1}`}
                  disabled={locked}
                  onClick={() => setSession((prev) => goToTrainerCase(prev, i))}
                />
              );
            })}
          </div>

          <p className="mt-4 mb-0 text-[14px] leading-relaxed stand-muted">
            {formatMentorNote(trainer.mentorNote, stationMode)}
          </p>

          <article key={currentCase.id} className="mt-5">
            <div className="stand-eyebrow">{currentCase.stageTag}</div>
            <h1 className="serif text-[clamp(21px,3.6vw,26px)] font-semibold leading-snug mt-1.5 m-0">
              {currentCase.title}
            </h1>

            <div className="mt-4">
              <TrainerDiagram id={currentCase.diagram} caption={currentCase.diagramCaption} />
            </div>

            <div
              className="mt-4 rounded-xl p-4 text-[15px] leading-relaxed"
              style={{ background: '#E8E4DA', border: '1.2px solid rgba(44, 48, 46, 0.22)' }}
            >
              <div className="font-semibold text-[13.5px] mb-1" style={{ color: '#2E5A44' }}>
                {labels.cueLabel}: {currentCase.observationCue}
              </div>
              <p className="m-0">{currentCase.situation}</p>
            </div>

            <div className="stand-eyebrow mt-6 mb-2.5">{labels.protocolHeading}</div>
            <div className="grid gap-2.5" role="radiogroup" aria-label={labels.protocolHeading}>
              {currentCase.options.map((opt, idx) => {
                const isSelected = picked === idx;
                let stateClass = '';
                if (revealed) {
                  if (idx === currentCase.correctIndex) stateClass = 'is-right';
                  else if (isSelected) stateClass = 'is-wrong';
                  else stateClass = 'is-dim';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={revealed}
                    className={`stand-opt ${stateClass}`}
                    onClick={() => setSession((prev) => selectTrainerOption(prev, idx))}
                  >
                    <span className="stand-opt-key">
                      {revealed && idx === currentCase.correctIndex ? (
                        <Icon name="check" size={14} />
                      ) : revealed && isSelected ? (
                        <Icon name="x" size={14} />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {revealed && chosenOption && (
              <div className={`stand-feedback mt-5 ${isRight ? '' : 'is-wrong'}`} aria-live="polite">
                <div className="flex items-center gap-2 font-bold mb-1.5" style={{ color: isRight ? '#2E5A44' : '#B85D42' }}>
                  <Icon name={isRight ? 'check' : 'x'} size={17} />
                  <span>{isRight ? labels.feedbackOk : labels.feedbackWrong}</span>
                </div>
                <p className="m-0 text-[15px] leading-relaxed font-medium">
                  {formatOptionFeedback(chosenOption.feedback, stationMode)}
                </p>
                {!isRight && (
                  <p className="mt-2.5 mb-0 text-[14.5px] leading-relaxed">
                    <strong>{labels.takeawayLabel}:</strong> {currentCase.summaryNote}
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className="stand-btn"
                disabled={session.index === 0}
                onClick={() => setSession((prev) => goToTrainerCase(prev, prev.index - 1))}
              >
                <Icon name="arrow-left" size={16} />
                Назад
              </button>
              <button
                type="button"
                className="stand-btn accent"
                disabled={!revealed}
                onClick={handleNext}
              >
                {isLast ? 'Завершить разбор и подвести итог' : 'Следующая ситуация'}
                <Icon name="arrow-right" size={16} />
              </button>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
