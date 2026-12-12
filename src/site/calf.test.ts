import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALF_FACT_KEYS, CALF_FEEDS, CALF_PLAY_GAIN, CALF_WASH_GAIN,
  applyCalfCare, calfPhase, calfStreak, decayCalf, defaultCalfState, isCalfSad, normalizeCalfState,
} from './calf';
import { CALF_CARE_XP, completeCalfCare, emptyProgress, parseProgress, syncCalfDecay } from './store';
import { xpToday } from './gamify';

const T0 = new Date('2026-12-01T10:00:00');
const hours = (h: number) => new Date(T0.getTime() + h * 3_600_000);
const days = (d: number) => new Date(T0.getTime() + d * 86_400_000);

test('убыль потребностей: плавно снижается со временем, при нуле слонёнок грустный и ничего не блокирует', () => {
  const s0 = defaultCalfState(T0);
  const s4 = decayCalf(s0, hours(4)); // 4 * 1.25 = 5
  assert.equal(s4.hunger, 65);
  assert.equal(s4.cleanliness, 65);
  assert.equal(s4.mood, 65);
  assert.equal(isCalfSad(s4), false);

  const sZero = decayCalf(s0, hours(100));
  assert.equal(sZero.hunger, 0);
  assert.equal(sZero.cleanliness, 0);
  assert.equal(sZero.mood, 0);
  assert.equal(isCalfSad(sZero), true);

  // При нуле уход всё равно доступен и не штрафует XP
  const p0 = { ...emptyProgress(), xp: 20, calf: sZero };
  const res = completeCalfCare(p0, 'feed', 'bamboo', hours(100));
  assert.equal(res.progress.calf!.hunger, 35);
  assert.equal(res.progress.xp, 20 + CALF_CARE_XP);
});

test('сценки: ужин, купание и игра повышают соответствующую потребность', () => {
  const base = { ...defaultCalfState(T0), hunger: 20, cleanliness: 20, mood: 20 };

  for (const f of CALF_FEEDS) {
    const fed = applyCalfCare(base, 'feed', f.id, T0).state;
    assert.equal(fed.hunger, 20 + f.gain);
    assert.equal(fed.cleanliness, 20);
    assert.equal(fed.mood, 20);
  }

  const washed = applyCalfCare(base, 'wash', undefined, T0).state;
  assert.equal(washed.cleanliness, 20 + CALF_WASH_GAIN);
  assert.equal(washed.hunger, 20);
  assert.equal(washed.mood, 20);

  const played = applyCalfCare(base, 'play', undefined, T0).state;
  assert.equal(played.mood, 20 + CALF_PLAY_GAIN);
  assert.equal(played.hunger, 20);
  assert.equal(played.cleanliness, 20);
});

test('фазы роста: 4 фазы зависят от суммарного числа ухаживаний', () => {
  assert.equal(calfPhase(0).index, 0);
  assert.equal(calfPhase(2).index, 0);
  assert.equal(calfPhase(3).index, 1);
  assert.equal(calfPhase(7).index, 1);
  assert.equal(calfPhase(8).index, 2);
  assert.equal(calfPhase(14).index, 2);
  assert.equal(calfPhase(15).index, 3);
  assert.equal(calfPhase(30).to, null);
  assert.equal(calfPhase(30).pct, 100);
});

test('стрик дней ухода подряд и циклирование факт-карточек', () => {
  let p = emptyProgress();
  const facts: number[] = [];
  for (let i = 0; i < CALF_FACT_KEYS.length + 2; i++) {
    const res = completeCalfCare(p, 'play', undefined, days(i));
    p = res.progress;
    facts.push(res.shownFactIndex);
  }
  assert.deepEqual(facts.slice(0, CALF_FACT_KEYS.length), [0, 1, 2, 3, 4, 5]);
  assert.equal(facts[CALF_FACT_KEYS.length], 0);
  assert.equal(calfStreak(p.calf!, days(CALF_FACT_KEYS.length + 1)), CALF_FACT_KEYS.length + 2);

  // Пропуск целого дня обрывает стрик ухода
  assert.equal(calfStreak(p.calf!, days(CALF_FACT_KEYS.length + 3)), 0);
});

test('персистентность и graceful migration в store.ts + общий XP цели дня', () => {
  // Старый прогресс без поля calf корректно мигрирует при первом syncCalfDecay
  const legacyRaw = JSON.stringify({ v: 1, lessons: {}, ex: {}, xp: 15 });
  const parsedLegacy = parseProgress(legacyRaw);
  assert.equal(parsedLegacy.calf, undefined);
  const synced = syncCalfDecay(parsedLegacy, T0);
  assert.ok(synced.calf);
  assert.equal(synced.calf!.hunger, 70);

  // Повреждённые поля calf мягко нормализуются
  const brokenRaw = JSON.stringify({
    v: 1, lessons: {}, ex: {},
    calf: { hunger: 150, cleanliness: -20, mood: 'bad', careCount: -5, careDays: ['bad', '2026-12-01'], factIndex: 99 },
  });
  const norm = normalizeCalfState(JSON.parse(brokenRaw).calf, T0);
  assert.equal(norm.hunger, 100);
  assert.equal(norm.cleanliness, 0);
  assert.equal(norm.mood, 70);
  assert.equal(norm.careCount, 0);
  assert.deepEqual(norm.careDays, ['2026-12-01']);
  assert.equal(norm.factIndex, 99 % CALF_FACT_KEYS.length);

  // Завершение сценки сохраняется через JSON и идёт в общую цель дня
  const { progress: afterCare, gained } = completeCalfCare(parsedLegacy, 'feed', 'banana', T0);
  assert.equal(gained, CALF_CARE_XP);
  assert.equal(xpToday(afterCare, T0), CALF_CARE_XP);
  const roundTrip = parseProgress(JSON.stringify(afterCare));
  assert.equal(roundTrip.calf?.hunger, 95);
  assert.equal(roundTrip.calf?.careCount, 1);
  assert.equal(xpToday(roundTrip, T0), CALF_CARE_XP);
});
