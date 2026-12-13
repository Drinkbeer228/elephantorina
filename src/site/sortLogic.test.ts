import test from 'node:test';
import assert from 'node:assert/strict';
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
} from './sortLogic';
import {
  SORT_DEMO_COURSE_SLUG,
  SORT_DEMO_EXERCISE,
  SORT_DEMO_INTRO_CARDS,
  SORT_DEMO_LESSON_ID,
  buildSortDemoRuntime,
} from '../content-model/sortDemoFixture';
import { locExercise } from './localize';
import { parseHash } from './logic';
import { completeLesson, emptyProgress, recordAnswer } from './store';
import type { CourseOverlay } from '../content-model/siteData';
import type { SortExercise } from '../content-model/types';

const CATS = SORT_DEMO_EXERCISE.categories;
const CARDS = SORT_DEMO_EXERCISE.cards;
const VALID_CATS = new Set(CATS.map((c) => c.id));

test('демо-фикстура: 4 вводные карточки, 3 категории, 8 карточек Sort без обязательных картинок', () => {
  assert.equal(SORT_DEMO_INTRO_CARDS.length, 4);
  assert.equal(CATS.length, 3);
  assert.equal(CARDS.length, 8);
  assert.ok(CARDS.every((c) => c.image === undefined && !!c.image_brief));
  const rt = buildSortDemoRuntime();
  assert.equal(rt.lesson.cards.length, 4);
  assert.equal(rt.lesson.exercises.length, 1);
  assert.equal(rt.lesson.exercises[0]?.type, 'sort');
});

test('состояние Sort: выбор, размещение, перенос между категориями и возврат в пул до проверки', () => {
  let s = createSortState(SORT_DEMO_EXERCISE.id, CARDS, 0);
  assert.equal(unassignedCards(s, CARDS).length, 8);
  assert.equal(placedCount(s, CARDS), 0);
  assert.equal(allCardsPlaced(s, CARDS), false);

  // Выбор и повторный клик (снятие выбора)
  s = selectCard(s, 'c1');
  assert.equal(s.selectedCardId, 'c1');
  s = selectCard(s, 'c1');
  assert.equal(s.selectedCardId, null);

  // Выбор и размещение в категорию
  s = selectCard(s, 'c1');
  s = assignCard(s, 'c1', 'forest', VALID_CATS);
  assert.equal(s.selectedCardId, null);
  assert.equal(s.placements['c1'], 'forest');
  assert.equal(unassignedCards(s, CARDS).length, 7);
  assert.equal(cardsInCategory(s, CARDS, 'forest').map((c) => c.id).includes('c1'), true);

  // Перенос между категориями до проверки
  s = assignCard(s, 'c1', 'savanna', VALID_CATS);
  assert.equal(s.placements['c1'], 'savanna');
  assert.equal(cardsInCategory(s, CARDS, 'forest').length, 0);
  assert.equal(cardsInCategory(s, CARDS, 'savanna').map((c) => c.id).includes('c1'), true);

  // Невалидная категория игнорируется
  const before = s;
  s = assignCard(s, 'c1', 'unknown_cat', VALID_CATS);
  assert.equal(s, before);

  // Возврат в пул и полный сброс
  s = unassignCard(s, 'c1');
  assert.equal(placedCount(s, CARDS), 0);
  s = assignCard(s, 'c2', 'forest', VALID_CATS);
  s = assignCard(s, 'c3', 'asian', VALID_CATS);
  assert.equal(placedCount(s, CARDS), 2);
  s = clearPlacements(s);
  assert.equal(placedCount(s, CARDS), 0);
});

test('проверка Sort: верное и частичное распределение, блокировка правок и повтор упражнения', () => {
  let s = createSortState(SORT_DEMO_EXERCISE.id, CARDS, 0);
  for (const c of CARDS) {
    // Намеренно ошибёмся в c1 и c4
    const cat = c.id === 'c1' ? 'forest' : c.id === 'c4' ? 'savanna' : c.category_id;
    s = assignCard(s, c.id, cat, VALID_CATS);
  }
  assert.equal(allCardsPlaced(s, CARDS), true);

  s = markChecked(s);
  // После проверки менять распределение нельзя
  assert.equal(assignCard(s, 'c1', 'savanna', VALID_CATS), s);
  assert.equal(unassignCard(s, 'c1'), s);
  assert.equal(selectCard(s, 'c1'), s);

  const g = gradeSort(s, CATS, CARDS);
  assert.equal(g.total, 8);
  assert.equal(g.correctCount, 6);
  assert.equal(g.wrongCount, 2);
  assert.equal(g.allCorrect, false);
  assert.equal(g.percent, 75);
  assert.equal(g.byCard['c1'].isCorrect, false);
  assert.equal(g.byCard['c1'].placedCategoryId, 'forest');
  assert.equal(g.byCard['c1'].correctCategoryId, 'savanna');
  assert.equal(g.byCard['c4'].isCorrect, false);
  assert.equal(g.byCard['c2'].isCorrect, true);

  // В правильной классификации все 8 карточек лежат в своих истинных категориях
  assert.equal(g.correctByCategory['savanna'].length, 3);
  assert.equal(g.correctByCategory['forest'].length, 3);
  assert.equal(g.correctByCategory['asian'].length, 2);

  // Повтор сбрасывает ответы и увеличивает attempt
  const retry = resetSortState(SORT_DEMO_EXERCISE.id, CARDS, s);
  assert.equal(retry.checked, false);
  assert.equal(retry.attempt, 1);
  assert.equal(placedCount(retry, CARDS), 0);

  // Идеальное распределение
  let perfectState = retry;
  for (const c of CARDS) perfectState = assignCard(perfectState, c.id, c.category_id, VALID_CATS);
  perfectState = markChecked(perfectState);
  const pg = gradeSort(perfectState, CATS, CARDS);
  assert.equal(pg.allCorrect, true);
  assert.equal(pg.correctCount, 8);
  assert.equal(pg.percent, 100);
});

test('локализация Sort: перевод, фолбэк и отсутствие image_brief в данных для интерфейса', () => {
  const withImg: SortExercise = {
    ...SORT_DEMO_EXERCISE,
    id: 'ex:sort-img',
    cards: SORT_DEMO_EXERCISE.cards.slice(0, 2).map((c, i) => ({
      ...c,
      ...(i === 0 ? { image: { file: 'img/demo/savanna.webp', alt: 'Саванный слон' } } : {}),
    })),
    categories: SORT_DEMO_EXERCISE.categories.slice(0, 2),
  };

  const orig = locExercise(withImg, null);
  assert.equal(orig.translated, false);
  assert.equal(orig.text.kind, 'sort');
  if (orig.text.kind === 'sort') {
    assert.equal(orig.text.cards[0].image?.file, 'img/demo/savanna.webp');
    assert.equal(orig.text.cards[1].image, undefined);
    assert.equal('image_brief' in orig.text.cards[0], false);
  }

  const ov: CourseOverlay = {
    lang: 'en',
    units: {},
    lessons: {},
    terms: {},
    exercises: {
      'ex:sort-img': {
        status: 'draft',
        text: {
          prompt: 'Sort the cards by species.',
          categories: [
            { id: 'savanna', label: 'African savanna elephant' },
            { id: 'forest', label: 'African forest elephant' },
          ],
          cards: [
            { id: 'c1', text: 'Largest elephant.', feedback: 'Savanna elephant.', image_alt: 'Savanna elephant' },
            { id: 'c2', text: 'Compact forest elephant.', feedback: 'Forest elephant.' },
          ],
        },
      },
    },
  };
  const tr = locExercise(withImg, ov);
  assert.equal(tr.translated, true);
  assert.equal(tr.text.kind, 'sort');
  if (tr.text.kind === 'sort') {
    assert.equal(tr.text.prompt, 'Sort the cards by species.');
    assert.equal(tr.text.categories[0].label, 'African savanna elephant');
    assert.equal(tr.text.cards[0].image?.alt, 'Savanna elephant');
    assert.equal(tr.text.cards[0].image?.file, 'img/demo/savanna.webp');
  }
});

test('маршрут демо-урока Sort и сохранение статистики в Progress', () => {
  assert.deepEqual(parseHash('#/demo/sort'), { page: 'demo-sort' });
  let p = emptyProgress();
  p = recordAnswer(p, SORT_DEMO_EXERCISE.id, SORT_DEMO_COURSE_SLUG, false);
  assert.equal(p.ex[SORT_DEMO_EXERCISE.id]?.n, 1);
  assert.equal(p.ex[SORT_DEMO_EXERCISE.id]?.ok, 0);
  assert.equal(p.ex[SORT_DEMO_EXERCISE.id]?.last, false);
  p = recordAnswer(p, SORT_DEMO_EXERCISE.id, SORT_DEMO_COURSE_SLUG, true);
  assert.equal(p.ex[SORT_DEMO_EXERCISE.id]?.n, 2);
  assert.equal(p.ex[SORT_DEMO_EXERCISE.id]?.ok, 1);
  assert.equal(p.ex[SORT_DEMO_EXERCISE.id]?.last, true);
  p = completeLesson(p, SORT_DEMO_LESSON_ID, SORT_DEMO_COURSE_SLUG, 100, new Date('2026-12-12T12:00:00Z'), true);
  assert.equal(p.lessons[SORT_DEMO_LESSON_ID]?.done, true);
  assert.equal(p.lessons[SORT_DEMO_LESSON_ID]?.best, 100);
  assert.ok((p.xp ?? 0) >= 15);
});
