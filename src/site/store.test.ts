import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_QUESTS_BONUS_XP, COMBO_BONUS, LEGACY_PROGRESS_KEY, LESSON_PASS_PCT, LESSON_XP, PERFECT_BONUS, PROGRESS_KEY, QUEST_XP_REWARD,
  REPEAT_PERFECT_BONUS, REPEAT_XP, TRAINER_PROGRESS_KEY,
  claimQuestRewards, clearAllLegacyProgress, clearLegacyTrainerProgress, completeLesson, completeReviewSession, createResetProgress,
  dayKey, dueForReview, emptyProgress, lessonXp, loadProgress, migrateLegacy, migrateTrainerProgress, mistakeCount, parseProgress,
  recordAnswer, recordTrainerScore, saveProgress, streak, visitLesson,
} from './store';
import { isDevToolEnabled, legacySearchToHash, optionOrder, parseHash, plural, termPairRounds, termQuestions } from './logic';
import type { Term } from '../content-model/types';

const T0 = new Date('2026-12-01T10:00:00Z');
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);

test('ошибка попадает в повторение сразу, верный ответ — через интервал коробки', () => {
  let p = recordAnswer(emptyProgress(), 'ex:a', 'anatomy', false, T0);
  assert.equal(mistakeCount(p), 1);
  assert.deepEqual(dueForReview(p, T0), ['ex:a']);
  p = recordAnswer(p, 'ex:a', 'anatomy', true, T0);
  assert.equal(p.ex['ex:a'].box, 1);
  assert.deepEqual(dueForReview(p, T0), []);
  assert.deepEqual(dueForReview(p, day(1)), ['ex:a']);
  p = recordAnswer(p, 'ex:a', 'anatomy', true, day(1));
  assert.deepEqual(dueForReview(p, day(2)), []);
  assert.deepEqual(dueForReview(p, day(4)), ['ex:a']);
});

test('внутриурочный повтор (isRetry=true) не затирает ошибку last:false и не повышает box до 1', () => {
  let p = recordAnswer(emptyProgress(), 'ex:a', 'slonovedenie', false, T0);
  assert.equal(p.ex['ex:a'].last, false);
  assert.equal(p.ex['ex:a'].box, 0);
  assert.equal(mistakeCount(p), 1);
  assert.deepEqual(dueForReview(p, T0), ['ex:a']);

  // Верный ответ на внутриурочном повторе не должен убирать задание из Лейтнера
  p = recordAnswer(p, 'ex:a', 'slonovedenie', true, T0, true);
  assert.equal(p.ex['ex:a'].last, false);
  assert.equal(p.ex['ex:a'].box, 0);
  assert.equal(p.ex['ex:a'].n, 2);
  assert.equal(p.ex['ex:a'].ok, 1);
  assert.equal(mistakeCount(p), 1);
  assert.deepEqual(dueForReview(p, T0), ['ex:a']);

  // Повторная ошибка на внутриурочном повторе также оставляет last:false и box:0
  p = recordAnswer(p, 'ex:a', 'slonovedenie', false, T0, true);
  assert.equal(p.ex['ex:a'].last, false);
  assert.equal(p.ex['ex:a'].box, 0);
  assert.equal(mistakeCount(p), 1);

  // Обычный верный ответ в следующем сеансе уже переводит задание в коробку 1
  p = recordAnswer(p, 'ex:a', 'slonovedenie', true, day(1), false);
  assert.equal(p.ex['ex:a'].last, true);
  assert.equal(p.ex['ex:a'].box, 1);
  assert.equal(mistakeCount(p), 0);
  assert.deepEqual(dueForReview(p, day(1)), []);
  assert.deepEqual(dueForReview(p, day(2)), ['ex:a']);
});

test('ошибка сбрасывает коробку; пройденный урок помнится вместе с лучшим результатом', () => {
  let p = recordAnswer(recordAnswer(emptyProgress(), 'ex:a', 'c', true, T0), 'ex:a', 'c', false, day(1));
  assert.equal(p.ex['ex:a'].box, 0);
  p = completeLesson(p, 'lsn:x', 'c', 60, T0);
  p = completeLesson(p, 'lsn:x', 'c', 40, day(1));
  assert.equal(p.lessons['lsn:x'].best, 60);
  assert.equal(p.lessons['lsn:x'].n, 2);
  assert.deepEqual(p.last, { lesson: 'lsn:x', course: 'c' });

  const fail = completeLesson(emptyProgress(), 'lsn:fail', 'c', LESSON_PASS_PCT - 1, T0);
  assert.equal(fail.lessons['lsn:fail'].done, false);
  assert.equal(fail.lessons['lsn:fail'].best, 0);
  assert.equal(fail.xp ?? 0, 0);
});

test('повреждённое хранилище не ломает сайт', () => {
  assert.deepEqual(parseProgress('{не json'), emptyProgress());
  assert.deepEqual(parseProgress(null), emptyProgress());
  assert.deepEqual(parseProgress(JSON.stringify({ v: 2 })), emptyProgress());
  assert.deepEqual(parseProgress(JSON.stringify({ v: 1, lessons: null, ex: null })), emptyProgress());
  assert.deepEqual(parseProgress(JSON.stringify({ v: 1, lessons: [], ex: {} })), emptyProgress());
  const sanitized = parseProgress(
    JSON.stringify({ v: 1, lessons: {}, ex: {}, days: 'bad', frozen: 42, chests: null, xpByDay: [] }),
  );
  assert.deepEqual(sanitized.days, []);
  assert.deepEqual(sanitized.frozen, []);
  assert.deepEqual(sanitized.chests, []);
  assert.equal(sanitized.xpByDay, undefined);
});

test('перенос прежнего прогресса: вопросы по таблице id, термины и неизвестные пропускаются', () => {
  const legacy = JSON.stringify({ questions: { 'resp-vocal-01': { ok: true, n: 2, at: '2026-11-01T00:00:00Z' }, 'term:x': { ok: true, n: 1, at: 'x' }, 'нет-такого': { ok: false, n: 1, at: 'x' } }, topics: {} });
  const r = migrateLegacy(emptyProgress(), legacy, { 'resp-vocal-01': 'ex:resp-vocal-01', 'term:x': 'tm:x' }, { 'ex:resp-vocal-01': 'anatomy' });
  assert.equal(r.moved, 1);
  assert.equal(r.skipped, 2);
  assert.equal(r.progress.ex['ex:resp-vocal-01'].c, 'anatomy');
  assert.equal(r.progress.migrated, true);
  assert.equal(migrateLegacy(emptyProgress(), '{плохо', {}, {}).moved, 0);
});

test('порядок вариантов стабилен для попытки и меняется между попытками', () => {
  assert.deepEqual(optionOrder('ex:a', 4, 0), optionOrder('ex:a', 4, 0));
  assert.deepEqual([...optionOrder('ex:a', 4, 0)].sort(), [0, 1, 2, 3]);
  const seen = new Set(Array.from({ length: 12 }, (_, a) => optionOrder('ex:a', 4, a).join()));
  assert.ok(seen.size > 3);
});

test('вопросы на термины: определение верное, чужие определения — отвлекающие, без повторов', () => {
  const t = (id: string, term: string, definition: string): Term => ({ id, legacy_ids: [], source_refs: [], review: { status: 'draft' }, origin: { kind: 'topic-file', ref: '' }, term, definition });
  const pool = [t('tm:1', 'Альфа', 'Первая'), t('tm:2', 'Бета', 'Вторая'), t('tm:3', 'Гамма', 'Третья'), t('tm:4', 'Дельта', 'Четвёртая')];
  const qs = termQuestions(pool, pool);
  assert.equal(qs.length, 4);
  for (const q of qs) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.answer], pool.find((x) => x.id === q.termId)!.definition);
  }
  assert.equal(termQuestions([pool[0]], [pool[0]]).length, 0);
});

test('адреса: новые, прежние (книга, тест по книге) и ссылки из библиотеки станции', () => {
  assert.deepEqual(parseHash('#/'), { page: 'home' });
  assert.deepEqual(parseHash('#/course/anatomy?unit=unit%3Aanatomy%2Fx'), { page: 'course', slug: 'anatomy', unit: 'unit:anatomy/x' });
  assert.deepEqual(parseHash('#/guide/anatomy/unit%3Aanatomy%2Fx'), { page: 'guide', course: 'anatomy', unit: 'unit:anatomy/x' });
  assert.deepEqual(parseHash('#/lesson/anatomy/lsn%3Aanatomy/x-1'), { page: 'lesson', course: 'anatomy', id: 'lsn:anatomy/x-1' });
  assert.deepEqual(parseHash('#/test/book/anatomy/muscular-hydrostat-and-trunk-biomechanics?mode=exam'), { page: 'book', id: 'anatomy/muscular-hydrostat-and-trunk-biomechanics' });
  assert.deepEqual(parseHash('#/book/anatomy/x'), { page: 'book', id: 'anatomy/x' });
  assert.deepEqual(parseHash('#/station'), { page: 'home' });
  assert.deepEqual(parseHash('#/league'), { page: 'home' });
  assert.deepEqual(parseHash('#/quests'), { page: 'home' });
  assert.deepEqual(parseHash('#/review'), { page: 'review' });
  assert.deepEqual(parseHash('#/settings'), { page: 'settings' });
  assert.deepEqual(parseHash('#/profile'), { page: 'settings' });
  assert.deepEqual(parseHash('#/что-то'), { page: 'home' });
  assert.equal(legacySearchToHash('?book=anatomy/x'), '#/book/anatomy/x');
  assert.equal(legacySearchToHash('?book=%D0%B1%D0%B5%D0%B7'), null);
  assert.equal(legacySearchToHash('?course=a&lesson=b'), '#/');
  assert.equal(legacySearchToHash(''), null);
});

test('склонение', () => {
  assert.equal(plural(1, 'урок', 'урока', 'уроков'), 'урок');
  assert.equal(plural(3, 'урок', 'урока', 'уроков'), 'урока');
  assert.equal(plural(11, 'урок', 'урока', 'уроков'), 'уроков');
  assert.equal(plural(22, 'урок', 'урока', 'уроков'), 'урока');
});

test('опыт даётся за первое и повторное прохождение; серия считает дни подряд и не рвётся до конца следующего дня', () => {
  let p = completeLesson(emptyProgress(), 'lsn:a', 'c', 100, T0);
  assert.equal(p.xp, LESSON_XP);
  p = completeLesson(p, 'lsn:a', 'c', 50, day(1));
  assert.equal(p.xp, LESSON_XP + REPEAT_XP, 'повторное прохождение добавляет опыт повторения');
  p = recordAnswer(p, 'ex:a', 'c', true, day(2));
  assert.equal(streak(p, day(2)), 3);
  assert.equal(streak(p, day(3)), 3, 'вчера работали: серия жива');
  assert.equal(streak(p, day(4)), 0, 'пропущен целый день: серия сброшена');
  assert.equal(streak(emptyProgress(), T0), 0);
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
});

test('счётчик ошибок: с набором доступных заданий считает только их, история остаётся целой', () => {
  let p = recordAnswer(emptyProgress(), 'ex:shown', 'c', false, T0);
  p = recordAnswer(p, 'ex:hidden', 'c', false, T0);
  const shown = new Set(['ex:shown']);
  assert.equal(mistakeCount(p), 2, 'вся история');
  assert.equal(mistakeCount(p, shown), 1, 'только доступные');
  assert.equal(mistakeCount(p, new Set()), 0);
  assert.ok(p.ex['ex:hidden'], 'запись о скрытом задании не удалена');
  // тот же набор, что видит список повторения
  assert.deepEqual(dueForReview(p, T0).filter((id) => shown.has(id)), ['ex:shown']);
});

test('опыт за урок: полный при первом прохождении, уменьшенный при повторе, плюс комбо-бонус', () => {
  assert.equal(lessonXp(false, false), LESSON_XP);
  assert.equal(lessonXp(false, true), LESSON_XP + PERFECT_BONUS);
  assert.equal(lessonXp(true, false), REPEAT_XP);
  assert.equal(lessonXp(true, true), REPEAT_XP + REPEAT_PERFECT_BONUS);
  assert.equal(lessonXp(false, true, COMBO_BONUS), LESSON_XP + PERFECT_BONUS + COMBO_BONUS);
  const p = completeLesson(emptyProgress(), 'lsn:p', 'c', 100, T0, true, COMBO_BONUS);
  assert.equal(p.xp, LESSON_XP + PERFECT_BONUS + COMBO_BONUS);
});

test('заморозка закрывает один пропущенный день и сохраняет серию', () => {
  let p = completeLesson(emptyProgress(), 'lsn:1', 'c', 100, day(0));
  p = completeLesson(p, 'lsn:2', 'c', 100, day(1));
  assert.equal(streak(p, day(1)), 2);
  p = { ...p, freezes: 1 };
  p = completeLesson(p, 'lsn:3', 'c', 100, day(3)); // пропущен день 2
  assert.equal(p.freezes, 0);
  assert.deepEqual(p.frozen, [dayKey(day(2))]);
  assert.equal(streak(p, day(3)), 3, 'пропущенный день не засчитан, но и серию не рвёт');
});

test('без заморозки серия рвётся; заморозки не хватает на несколько дней', () => {
  let p = completeLesson(emptyProgress(), 'lsn:1', 'c', 100, day(0));
  p = completeLesson(p, 'lsn:2', 'c', 100, day(2));
  assert.equal(streak(p, day(2)), 1);
  let q = completeLesson(emptyProgress(), 'lsn:1', 'c', 100, day(0));
  q = completeLesson({ ...q, freezes: 1 }, 'lsn:2', 'c', 100, day(3)); // пропущено два дня, заморозка одна
  assert.equal(streak(q, day(3)), 1);
  assert.equal(q.freezes, 1, 'заморозка не тратится зря');
});

test('каждые 7 дней серии дарят заморозку, но не больше двух', () => {
  let p = emptyProgress();
  for (let i = 0; i < 7; i++) p = completeLesson(p, `lsn:${i}`, 'c', 100, day(i));
  assert.equal(p.freezes, 1);
  for (let i = 7; i < 21; i++) p = completeLesson(p, `lsn:${i}`, 'c', 100, day(i));
  assert.equal(p.freezes, 2);
  const again = completeLesson(p, 'lsn:x', 'c', 100, day(20));
  assert.equal(again.freezes, 2);
});

test('опыт за день копится для дневной цели', () => {
  let p = completeLesson(emptyProgress(), 'lsn:a', 'c', 100, T0, true);
  p = completeLesson(p, 'lsn:b', 'c', 100, T0);
  assert.equal(p.xpByDay?.[dayKey(T0)], LESSON_XP + PERFECT_BONUS + LESSON_XP);
});

/** Реальный день занятий: сначала ответы на вопросы (они отмечают день), затем завершение урока. */
const study = (p: ReturnType<typeof emptyProgress>, n: number, when: Date, lesson = `lsn:${n}`) => {
  for (let i = 0; i < 3; i++) p = recordAnswer(p, `ex:${lesson}:${i}`, 'c', true, when);
  return completeLesson(p, lesson, 'c', 100, when);
};

test('заморозка за 7-й день выдаётся при обычном уроке (ответы, затем завершение)', () => {
  let p = emptyProgress();
  for (let i = 0; i < 6; i++) p = study(p, i, day(i));
  assert.equal(p.freezes ?? 0, 0, 'за 6 дней заморозки ещё нет');
  p = study(p, 6, day(6));
  assert.equal(streak(p, day(6)), 7);
  assert.equal(p.freezes, 1);
});

test('вторая заморозка за тот же день не выдаётся', () => {
  let p = emptyProgress();
  for (let i = 0; i < 7; i++) p = study(p, i, day(i));
  p = study(p, 100, day(6), 'lsn:again');
  p = study(p, 101, day(6), 'lsn:third');
  assert.equal(p.freezes, 1);
});

test('прогресс без поля freezeAt читается и работает', () => {
  const old = parseProgress(JSON.stringify({ v: 1, lessons: {}, ex: {}, days: [dayKey(day(0))], freezes: 1 }));
  assert.equal(old.freezeAt, undefined);
  const p = study(old, 1, day(1));
  assert.equal(p.freezes, 1);
});

test('в запасе не больше двух заморозок', () => {
  let p = emptyProgress();
  for (let i = 0; i < 21; i++) p = study(p, i, day(i));
  assert.equal(streak(p, day(20)), 21);
  assert.equal(p.freezes, 2);
});

test('после обрыва новая семидневная серия снова даёт заморозку', () => {
  let p = emptyProgress();
  for (let i = 0; i < 7; i++) p = study(p, i, day(i)); // заморозка 1
  p = { ...p, freezes: 0 };
  for (let i = 0; i < 7; i++) p = study(p, 200 + i, day(30 + i)); // пропуск 22 дней, новая серия
  assert.equal(streak(p, day(36)), 7);
  assert.equal(p.freezes, 1);
});

test('6 активных дней, 7-й закрыт заморозкой, возвращение на 8-й: серия 7 и новая заморозка', () => {
  let p: ReturnType<typeof emptyProgress> = { ...emptyProgress(), freezes: 1 };
  for (let i = 0; i < 6; i++) p = study(p, i, day(i));
  assert.equal(p.freezes, 1);
  p = study(p, 7, day(7)); // день 6 пропущен
  assert.deepEqual(p.frozen, [dayKey(day(6))]);
  assert.equal(streak(p, day(7)), 7, 'замороженный день серию не рвёт, но и рубеж не засчитывает');
  assert.equal(p.freezes, 1, 'потрачена одна заморозка, выдана новая за седьмой занятый день');
});

test('visitLesson идемпотентна: повтор для того же урока ничего не меняет', () => {
  const p = visitLesson(emptyProgress(), 'lsn:a', 'c');
  assert.equal(visitLesson(p, 'lsn:a', 'c'), p);
  assert.notEqual(visitLesson(p, 'lsn:b', 'c'), p);
});

test('тренировка повторения даёт XP и отмечает день, а награды за задания выдаются один раз в сутки', () => {
  const res = completeReviewSession(emptyProgress(), 5, 5, T0, COMBO_BONUS);
  assert.equal(res.gained, 10 + 3 + COMBO_BONUS);
  assert.equal(res.progress.xp, res.gained);
  assert.equal(streak(res.progress, T0), 1);

  const q1 = claimQuestRewards(res.progress, ['xp', 'answers', 'repeat'], T0);
  assert.equal(q1.xp, QUEST_XP_REWARD * 3);
  assert.equal(q1.freezes, 1, 'за все 3 задания даётся заморозка, если запас не полон');
  const q2 = claimQuestRewards(q1.progress, ['xp', 'answers', 'repeat'], T0);
  assert.equal(q2.xp, 0, 'повторно в тот же день награда не выдаётся');
  assert.equal(q2.freezes, 0);

  const fullStock = { ...emptyProgress(), freezes: 2 };
  const qFull = claimQuestRewards(fullStock, ['xp', 'answers', 'repeat'], T0);
  assert.equal(qFull.freezes, 0);
  assert.equal(qFull.xp, QUEST_XP_REWARD * 3 + ALL_QUESTS_BONUS_XP);
});

test('разбиение терминов на раунды пар и маршрут #/review/session', () => {
  assert.deepEqual(parseHash('#/review/session'), { page: 'review-session' });
  assert.equal(termPairRounds([{ id: '1', term: 'А', definition: '1' }]).length, 0);
  const five = Array.from({ length: 5 }, (_, i) => ({ id: String(i), term: `T${i}`, definition: `D${i}` }));
  const rounds = termPairRounds(five, 4);
  assert.deepEqual(rounds.map((r) => r.length), [3, 2]);
});

test('dev-редакторы (?calibrate=1, ?editSlots=1) включаются только в dev-режиме', () => {
  assert.equal(isDevToolEnabled('calibrate', false, '?calibrate=1#/atlas'), false);
  assert.equal(isDevToolEnabled('editSlots', false, '#/find?editSlots=1'), false);
  assert.equal(isDevToolEnabled('calibrate', true, '?calibrate=1#/atlas'), true);
  assert.equal(isDevToolEnabled('calibrate', true, '?lang=ru&calibrate=1#/atlas'), true);
  assert.equal(isDevToolEnabled('editSlots', true, '#/find?editSlots=1&x=2'), true);
  assert.equal(isDevToolEnabled('calibrate', true, '?calibrate=10#/atlas'), false);
  assert.equal(isDevToolEnabled('calibrate', true, '?calibrate=0#/atlas'), false);
});

test('результаты практикумов киперов сохраняются в Progress с защитой лучшего балла', () => {
  const t1 = new Date('2026-12-01T10:00:00.000Z');
  const t2 = new Date('2026-12-02T10:00:00.000Z');
  const t3 = new Date('2026-12-03T10:00:00.000Z');

  let p = recordTrainerScore(emptyProgress(), 'ethogram-body-signals', 80, t1);
  assert.deepEqual(p.trainers?.['ethogram-body-signals'], { score: 80, at: t1.toISOString() });

  // Более слабая попытка не перезаписывает лучший результат
  p = recordTrainerScore(p, 'ethogram-body-signals', 40, t2);
  assert.deepEqual(p.trainers?.['ethogram-body-signals'], { score: 80, at: t1.toISOString() });

  // Более сильная попытка обновляет лучший результат и дату
  p = recordTrainerScore(p, 'ethogram-body-signals', 100, t3);
  assert.deepEqual(p.trainers?.['ethogram-body-signals'], { score: 100, at: t3.toISOString() });

  // Ограничение диапазона 0..100 и поддержка 0%
  p = recordTrainerScore(p, 'pc-rotation-safety', 0, t1);
  assert.equal(p.trainers?.['pc-rotation-safety']?.score, 0);
  p = recordTrainerScore(p, 'coprology-diet-diagnostics', 140, t1);
  assert.equal(p.trainers?.['coprology-diet-diagnostics']?.score, 100);
});

test('безопасная миграция elephantorina.trainers.v1 в slonolingo.progress.v1 и перенос профиля', () => {
  const storeMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => storeMap.get(k) ?? null,
    setItem: (k: string, v: string) => { storeMap.set(k, v); },
    removeItem: (k: string) => { storeMap.delete(k); },
  };

  const existing = completeLesson(emptyProgress(), 'lsn:a', 'c', 100, T0);
  const existingWithTrainer = recordTrainerScore(existing, 'pc-rotation-safety', 60, T0);
  storeMap.set(PROGRESS_KEY, JSON.stringify({ ...existingWithTrainer, player: { id: 'p1', name: 'Test', avatar: 0 } }));
  storeMap.set(
    TRAINER_PROGRESS_KEY,
    JSON.stringify({
      'ethogram-body-signals': { score: 80, at: '2026-11-20T12:00:00.000Z' },
      'pc-rotation-safety': { score: 40, at: '2026-11-19T12:00:00.000Z' },
      'unknown-trainer': { score: 99, at: '2026-11-19T12:00:00.000Z' },
    }),
  );

  const loaded = loadProgress(mockStorage);
  assert.equal(loaded.trainersMigrated, true);
  assert.equal(loaded.lessons['lsn:a']?.done, true, 'прогресс уроков не потерян');
  assert.equal(loaded.xp, LESSON_XP, 'XP не потерян');
  assert.equal(loaded.trainers?.['ethogram-body-signals']?.score, 80, 'старый результат перенесён');
  assert.equal(loaded.trainers?.['pc-rotation-safety']?.score, 60, 'более высокий новый результат не перезаписан старым');
  assert.equal(Object.keys(loaded.trainers ?? {}).length, 2, 'неизвестные id отфильтрованы');

  // Перенесённое состояние сохранено в slonolingo.progress.v1 и переживает перенос профиля (parseProgress)
  const persistedRaw = storeMap.get(PROGRESS_KEY) ?? null;
  assert.ok(persistedRaw);
  const transferred = parseProgress(persistedRaw);
  assert.deepEqual(transferred.trainers, loaded.trainers);
  assert.equal(transferred.trainersMigrated, true);

  // Повреждённый JSON в старом ключе не ломает загрузку и сохраняет trainersMigrated: true в localStorage,
  // чтобы миграция не перезапускалась на каждой последующей загрузке
  for (const rawLegacy of ['', '{}', '{не json']) {
    const emptyMap = new Map<string, string>([[TRAINER_PROGRESS_KEY, rawLegacy]]);
    let writes = 0;
    let legacyReads = 0;
    const trackingStorage = {
      getItem: (k: string) => {
        if (k === TRAINER_PROGRESS_KEY) legacyReads += 1;
        return emptyMap.get(k) ?? null;
      },
      setItem: (k: string, v: string) => {
        writes += 1;
        emptyMap.set(k, v);
      },
    };
    const first = loadProgress(trackingStorage);
    assert.equal(first.trainersMigrated, true);
    assert.equal(writes, 1, `trainersMigrated должен сохраняться при moved=0 (${JSON.stringify(rawLegacy)})`);
    assert.equal(parseProgress(emptyMap.get(PROGRESS_KEY) ?? null).trainersMigrated, true);

    const second = loadProgress(trackingStorage);
    assert.equal(second.trainersMigrated, true);
    assert.equal(writes, 1, 'повторная загрузка не перезаписывает прогресс');
    assert.equal(legacyReads, 1, 'повторная загрузка не читает legacy-ключ повторно');
  }

  // Повреждённый JSON в migrateTrainerProgress напрямую
  const broken = migrateTrainerProgress(emptyProgress(), '{не json');
  assert.equal(broken.moved, 0);
  assert.equal(broken.progress.trainersMigrated, true);

  // Сброс очищает старый ключ и не воскрешает удалённый прогресс после перезагрузки
  clearLegacyTrainerProgress(mockStorage);
  storeMap.set(PROGRESS_KEY, JSON.stringify({ v: 1, lessons: {}, ex: {}, migrated: true, trainersMigrated: true }));
  const afterReset = loadProgress(mockStorage);
  assert.equal(afterReset.trainers, undefined);
});

test('полный сброс удаляет elephantorina.progress.v2 и elephantorina.trainers.v1 и не даёт миграции воскресить прогресс', () => {
  const storeMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => storeMap.get(k) ?? null,
    setItem: (k: string, v: string) => { storeMap.set(k, v); },
    removeItem: (k: string) => { storeMap.delete(k); },
  };

  // На устройстве есть активный прогресс и оба старых ключа миграции
  const active = completeLesson(recordAnswer(emptyProgress(), 'ex:resp-vocal-01', 'slonovedenie', false, T0), 'lsn:slon-1-1', 'slonovedenie', 100, T0);
  saveProgress({ ...active, migrated: true, trainersMigrated: true }, mockStorage);
  storeMap.set(
    LEGACY_PROGRESS_KEY,
    JSON.stringify({ questions: { 'resp-vocal-01': { ok: true, n: 3, at: '2026-11-01T00:00:00Z' } }, topics: {} }),
  );
  storeMap.set(
    TRAINER_PROGRESS_KEY,
    JSON.stringify({ 'ethogram-body-signals': { score: 90, at: '2026-11-20T12:00:00.000Z' } }),
  );

  // Обычная загрузка без сброса сохраняет весь текущий прогресс
  const beforeReset = loadProgress(mockStorage);
  assert.equal(beforeReset.lessons['lsn:slon-1-1']?.done, true);
  assert.equal(beforeReset.ex['ex:resp-vocal-01']?.n, 1);

  // Выполняем полный сброс так же, как SettingsPage.confirmReset
  clearAllLegacyProgress(mockStorage);
  saveProgress(createResetProgress(), mockStorage);

  assert.equal(storeMap.has(LEGACY_PROGRESS_KEY), false, 'elephantorina.progress.v2 должен быть удалён');
  assert.equal(storeMap.has(TRAINER_PROGRESS_KEY), false, 'elephantorina.trainers.v1 должен быть удалён');

  const afterReset = loadProgress(mockStorage);
  assert.deepEqual(afterReset.lessons, {});
  assert.deepEqual(afterReset.ex, {});
  assert.equal(afterReset.trainers, undefined);
  assert.equal(afterReset.migrated, true);
  assert.equal(afterReset.trainersMigrated, true);

  // Даже если основной ключ позже сотрётся или повредится, повторная миграция не воскресит сброшенное
  storeMap.delete(PROGRESS_KEY);
  const reloadedFresh = loadProgress(mockStorage);
  const remigrated = migrateLegacy(
    reloadedFresh,
    mockStorage.getItem(LEGACY_PROGRESS_KEY),
    { 'resp-vocal-01': 'ex:resp-vocal-01' },
    { 'ex:resp-vocal-01': 'slonovedenie' },
  );
  assert.equal(remigrated.moved, 0);
  assert.deepEqual(remigrated.progress.ex, {});
  assert.equal(remigrated.progress.trainers, undefined);
});
