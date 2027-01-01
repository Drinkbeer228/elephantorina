import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { SortExercise } from '../content-model/types';
import type { Manifest, ShownStatus } from '../content-model/siteData';
import type { Loc, LocExercise } from './localize';
import { useT } from './i18n';
import { Markup } from './md';
import { playBad, playOk, playTap } from './sound';
import {
  allCardsPlaced,
  assignCard,
  cardsInCategory,
  clearPlacements,
  createSortState,
  gradeSort,
  markChecked,
  placedCount,
  resetSortState,
  selectCard,
  unassignCard,
  unassignedCards,
  type SortCardItem,
  type SortGradeResult,
} from './sortLogic';
import { IconCheck, IconCross } from './icons';

type SortLoc = Loc<Extract<LocExercise, { kind: 'sort' }>>;

function SortCardVisual({ card }: { card: SortCardItem }) {
  if (!card.image) return null;
  return (
    <span className="sort-thumb">
      <img src={`${import.meta.env.BASE_URL}${card.image.file}`} alt={card.image.alt} loading="lazy" />
    </span>
  );
}

export interface SortExerciseViewProps {
  exercise: SortExercise;
  loc: SortLoc;
  status: ShownStatus;
  retry?: boolean;
  initialAttempt: number;
  bar: ReactNode;
  leaveBox: ReactNode;
  theoryBox: ReactNode;
  withNotes: boolean;
  peekButton?: ReactNode;
  ruShown: boolean;
  head: ReactNode;
  footerNote?: ReactNode;
  sources: Map<string, Manifest['sources'][number]>;
  buttonLabel: string;
  onCheck: (grade: SortGradeResult) => void;
  onContinue: (grade: SortGradeResult) => void;
}

export function SortExerciseView({
  exercise,
  loc,
  retry,
  initialAttempt,
  bar,
  leaveBox,
  theoryBox,
  withNotes,
  peekButton,
  ruShown,
  head,
  footerNote,
  buttonLabel,
  onCheck,
  onContinue,
}: SortExerciseViewProps) {
  const { t } = useT();
  const categories = loc.text.categories;
  const cards = loc.text.cards;
  const validCatIds = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);
  const catLabelById = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  const [state, setState] = useState(() => createSortState(exercise.id, cards, initialAttempt));
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const reviewRef = useRef<HTMLElement>(null);

  const pool = useMemo(() => unassignedCards(state, cards), [state, cards]);
  const doneCount = useMemo(() => placedCount(state, cards), [state, cards]);
  const readyToCheck = useMemo(() => allCardsPlaced(state, cards), [state, cards]);
  const grade = useMemo(
    () => (state.checked ? gradeSort(state, categories, cards) : null),
    [state, categories, cards],
  );
  const selectedCard = useMemo(
    () => (state.selectedCardId ? cards.find((c) => c.id === state.selectedCardId) ?? null : null),
    [state.selectedCardId, cards],
  );
  const selectedIsPlaced = selectedCard ? selectedCard.id in state.placements : false;

  const handleSelectCard = (cardId: string) => {
    if (state.checked) return;
    playTap();
    setState((s) => selectCard(s, cardId));
  };

  const handleAssignToCategory = (cardId: string, categoryId: string) => {
    if (state.checked) return;
    playTap();
    setState((s) => assignCard(s, cardId, categoryId, validCatIds));
  };

  const handleCategoryClick = (categoryId: string) => {
    if (state.checked || !state.selectedCardId) return;
    handleAssignToCategory(state.selectedCardId, categoryId);
  };

  const handleUnassign = (cardId: string) => {
    if (state.checked) return;
    playTap();
    setState((s) => unassignCard(s, cardId));
  };

  const handleResetPlacements = () => {
    if (state.checked) return;
    playTap();
    setState((s) => clearPlacements(s));
  };

  const handleCheck = () => {
    if (state.checked || !readyToCheck) return;
    const nextState = markChecked(state);
    const result = gradeSort(nextState, categories, cards);
    setState(nextState);
    setDragCardId(null);
    setDragOverTarget(null);
    if (result.allCorrect) playOk();
    else playBad();
    onCheck(result);
  };

  const handleRetryExercise = () => {
    playTap();
    setDragCardId(null);
    setDragOverTarget(null);
    setState((s) => resetSortState(exercise.id, cards, s));
  };

  const onDragStart = (e: DragEvent, cardId: string) => {
    if (state.checked) return;
    setDragCardId(cardId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', cardId);
  };

  const onDragEnd = () => {
    setDragCardId(null);
    setDragOverTarget(null);
  };

  const onCategoryDragOver = (e: DragEvent, catId: string) => {
    if (state.checked) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTarget !== catId) setDragOverTarget(catId);
  };

  const onCategoryDrop = (e: DragEvent, catId: string) => {
    if (state.checked) return;
    e.preventDefault();
    const cardId = dragCardId ?? e.dataTransfer.getData('text/plain');
    setDragCardId(null);
    setDragOverTarget(null);
    if (cardId) handleAssignToCategory(cardId, catId);
  };

  const onPoolDragOver = (e: DragEvent) => {
    if (state.checked) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTarget !== '__pool__') setDragOverTarget('__pool__');
  };

  const onPoolDrop = (e: DragEvent) => {
    if (state.checked) return;
    e.preventDefault();
    const cardId = dragCardId ?? e.dataTransfer.getData('text/plain');
    setDragCardId(null);
    setDragOverTarget(null);
    if (cardId) handleUnassign(cardId);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape' && state.selectedCardId) {
        setState((s) => selectCard(s, null));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.selectedCardId]);

  useEffect(() => {
    if (!state.checked) return;
    const raf = window.requestAnimationFrame(() => {
      const el = reviewRef.current;
      if (!el) return;
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rect = el.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.65) {
        el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [state.checked]);

  const langAttr = ruShown && !loc.translated ? { lang: 'ru' as const } : {};

  return (
    <main className={`lessonpad sort-wide${state.checked ? ' checked' : ''}${withNotes ? ' with-notes' : ''}`}>
      {bar}
      {leaveBox}
      <div className={`lesson-split${withNotes ? ' with-notes' : ''}`}>
        <div className="lesson sort-lesson step-anim" key={`sort-${exercise.id}-${state.attempt}`}>
          {head}
          <div className="ex-head row tight">
            <span className="ex-kind">{t('lesson.kind.sort')}</span>
            {retry && <span className="ex-retry">{t('lesson.retryTag')}</span>}
          </div>
          {ruShown && !loc.translated && <p className="mut small fallback">{t('fallback.note')}</p>}

          <div className="q-stage sort-stage" {...langAttr}>
            <h1 className="q">{loc.text.prompt}</h1>
            {!state.checked && (
              <div className="sort-meta">
                <p className="mut small sort-hint">{t('lesson.sortHint')}</p>
                <div className="pairs-progress-row sort-prog-row">
                  <span className="sort-counter tabnum" data-testid="sort-counter">
                    {t('lesson.sortProgress', { done: doneCount, total: cards.length })}
                  </span>
                  {doneCount > 0 && (
                    <button type="button" className="sort-link-btn" onClick={handleResetPlacements}>
                      {t('lesson.sortReset')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {!state.checked && selectedCard && (
            <div className="sort-select-bar" role="region" aria-live="polite" data-testid="sort-select-bar">
              <div className="sort-select-head">
                <span className="small">{t('lesson.sortSelectedBanner')}</span>
                <button
                  type="button"
                  className="sort-link-btn"
                  onClick={() => handleSelectCard(selectedCard.id)}
                >
                  {t('lesson.sortCancelSelect')}
                </button>
              </div>
              <div className="sort-select-preview" {...langAttr}>{selectedCard.text}</div>
              <div className="sort-quick-cats">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className="sort-quick-btn"
                    onClick={() => handleAssignToCategory(selectedCard.id, cat.id)}
                    {...langAttr}
                  >
                    {cat.label}
                  </button>
                ))}
                {selectedIsPlaced && (
                  <button
                    type="button"
                    className="sort-quick-btn alt"
                    onClick={() => handleUnassign(selectedCard.id)}
                  >
                    {t('lesson.sortPoolReturn')}
                  </button>
                )}
              </div>
            </div>
          )}

          {!state.checked ? (
            <>
              <section
                className={`sort-pool${dragOverTarget === '__pool__' ? ' drag-over' : ''}`}
                aria-label={t('lesson.sortPoolTitle')}
                data-testid="sort-pool"
                onDragOver={onPoolDragOver}
                onDragLeave={() => setDragOverTarget((cur) => (cur === '__pool__' ? null : cur))}
                onDrop={onPoolDrop}
              >
                <div className="sort-pool-head">
                  <span className="small mut">{t('lesson.sortPoolTitle')}</span>
                  {selectedIsPlaced && (
                    <button
                      type="button"
                      className="sort-link-btn"
                      onClick={() => selectedCard && handleUnassign(selectedCard.id)}
                    >
                      {t('lesson.sortPoolReturn')}
                    </button>
                  )}
                </div>
                {pool.length > 0 ? (
                  <div className="sort-pool-grid" {...langAttr}>
                    {pool.map((card) => {
                      const isSel = state.selectedCardId === card.id;
                      const isDrag = dragCardId === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          draggable
                          data-testid={`sort-card-${card.id}`}
                          aria-pressed={isSel}
                          className={`sort-card${isSel ? ' sel' : ''}${isDrag ? ' dragging' : ''}`}
                          onClick={() => handleSelectCard(card.id)}
                          onDragStart={(e) => onDragStart(e, card.id)}
                          onDragEnd={onDragEnd}
                        >
                          <SortCardVisual card={card} />
                          <span className="sort-card-text">{card.text}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mut small sort-pool-empty">{t('lesson.sortPoolEmpty')}</p>
                )}
              </section>

              <div className="sort-cats" data-testid="sort-categories">
                {categories.map((cat) => {
                  const placed = cardsInCategory(state, cards, cat.id);
                  const isOver = dragOverTarget === cat.id;
                  const canTapPlace = !!state.selectedCardId;
                  return (
                    <section
                      key={cat.id}
                      data-testid={`sort-cat-${cat.id}`}
                      className={`sort-cat${isOver ? ' drag-over' : ''}${canTapPlace ? ' targetable' : ''}`}
                      onDragOver={(e) => onCategoryDragOver(e, cat.id)}
                      onDragLeave={() => setDragOverTarget((cur) => (cur === cat.id ? null : cur))}
                      onDrop={(e) => onCategoryDrop(e, cat.id)}
                    >
                      <button
                        type="button"
                        className="sort-cat-head"
                        disabled={!canTapPlace}
                        onClick={() => handleCategoryClick(cat.id)}
                      >
                        <span className="sort-cat-title" {...langAttr}>{cat.label}</span>
                        <span className="sort-cat-meta">
                          {canTapPlace && <span className="sort-cat-action">{t('lesson.sortPlaceHere')}</span>}
                          <span className="sort-cat-count tabnum">{placed.length}</span>
                        </span>
                      </button>

                      <div className="sort-cat-body">
                        {placed.length > 0 ? (
                          placed.map((card) => {
                            const isSel = state.selectedCardId === card.id;
                            const isDrag = dragCardId === card.id;
                            return (
                              <div
                                key={card.id}
                                draggable
                                data-testid={`sort-placed-${card.id}`}
                                className={`sort-card placed${isSel ? ' sel' : ''}${isDrag ? ' dragging' : ''}`}
                                onDragStart={(e) => onDragStart(e, card.id)}
                                onDragEnd={onDragEnd}
                              >
                                <button
                                  type="button"
                                  className="sort-card-main"
                                  aria-pressed={isSel}
                                  onClick={() => handleSelectCard(card.id)}
                                  {...langAttr}
                                >
                                  <SortCardVisual card={card} />
                                  <span className="sort-card-text">{card.text}</span>
                                </button>
                                <button
                                  type="button"
                                  className="sort-card-remove"
                                  aria-label={t('lesson.sortRemoveCard', { text: card.text.slice(0, 40) })}
                                  onClick={() => handleUnassign(card.id)}
                                >
                                  ×
                                </button>
                              </div>
                            );
                          })
                        ) : canTapPlace ? (
                          <button
                            type="button"
                            className="sort-cat-empty-btn"
                            onClick={() => handleCategoryClick(cat.id)}
                          >
                            {t('lesson.sortPlaceHere')}
                          </button>
                        ) : (
                          <div className="sort-cat-empty small mut">{t('lesson.sortCategoryEmpty')}</div>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </>
          ) : (
            grade && (
              <section ref={reviewRef} className="sort-review" data-testid="sort-review">
                <h2 className="sort-review-heading">{t('lesson.sortCorrectHeading')}</h2>
                <div className="sort-cats sort-cats-review">
                  {categories.map((cat) => {
                    const verdicts = grade.correctByCategory[cat.id] ?? [];
                    return (
                      <section key={cat.id} className="sort-cat checked" data-testid={`sort-result-cat-${cat.id}`}>
                        <div className="sort-cat-head static">
                          <span className="sort-cat-title" {...langAttr}>{cat.label}</span>
                          <span className="sort-cat-count tabnum">{verdicts.length}</span>
                        </div>
                        <div className="sort-cat-body">
                          {verdicts.map((v) => {
                            const wrongCat = v.placedCategoryId ? catLabelById.get(v.placedCategoryId) ?? v.placedCategoryId : '';
                            return (
                              <article
                                key={v.card.id}
                                data-testid={`sort-verdict-${v.card.id}`}
                                data-correct={v.isCorrect ? 'true' : 'false'}
                                className={`sort-card result ${v.isCorrect ? 'ok' : 'bad'}`}
                              >
                                <div className="sort-result-top">
                                  <SortCardVisual card={v.card} />
                                  <div className="sort-result-content">
                                    <span className={`sort-card-badge ${v.isCorrect ? 'ok' : 'bad'}`}>
                                      {v.isCorrect ? <IconCheck size={12} /> : <IconCross size={11} />}
                                      <span>{v.isCorrect ? t('lesson.sortCardOk') : t('lesson.sortCardWrong')}</span>
                                    </span>
                                    <div className="sort-card-text" {...langAttr}>{v.card.text}</div>
                                  </div>
                                </div>
                                {!v.isCorrect && wrongCat && (
                                  <div className="sort-wrong-note small">
                                    {t('lesson.sortYourChoice', { category: wrongCat })}
                                  </div>
                                )}
                                <div className="sort-feedback small" {...langAttr}>
                                  <Markup text={v.card.feedback} />
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </section>
            )
          )}
          {footerNote}
        </div>
        {theoryBox}
      </div>

      {!state.checked ? (
        <div className="checkbar">
          <div className="in checkrow">
            {peekButton}
            <button
              className="go"
              type="button"
              disabled={!readyToCheck}
              onClick={handleCheck}
            >
              {t('lesson.check')}
            </button>
          </div>
        </div>
      ) : (
        grade && (
          <div className={`checkbar checkbar-inflow ${grade.allCorrect ? 'ok' : 'bad'}`} aria-live="polite">
            <div className="in checkbar-feedback">
              <div className="verdict">
                <span className="verdict-circle" aria-hidden="true">
                  {grade.allCorrect ? <IconCheck size={18} /> : <IconCross size={16} />}
                </span>
                <div className="verdict-body">
                  <div className="verdict-title">
                    {grade.allCorrect ? t('lesson.correct') : t('lesson.wrong')}
                  </div>
                  <div className="verdict-say">
                    {grade.allCorrect
                      ? t('lesson.sortVerdictPerfect', { total: grade.total })
                      : t('lesson.sortVerdictScore', { ok: grade.correctCount, total: grade.total })}
                  </div>
                </div>
              </div>
              <div className="sort-checkbar-actions">
                {peekButton}
                <button className="btn alt" type="button" onClick={handleRetryExercise}>
                  {t('lesson.sortRetry')}
                </button>
                <button
                  className={`go checkbar-next${grade.allCorrect ? '' : ' bad'}`}
                  type="button"
                  onClick={() => { playTap(); onContinue(grade); }}
                >
                  {buttonLabel}
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </main>
  );
}
