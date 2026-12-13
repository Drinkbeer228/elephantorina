import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALF_FACT_KEYS, CALF_FEEDS,
  applyCalfVisit, calfPhase, defaultCalfState, normalizeCalfState,
} from './calf';
import { en } from './messages.en';
import { ru } from './messages.ru';
import { completeCalfVisit, emptyProgress, parseProgress } from './store';

test('спокойное взросление: 4 фазы зависят от числа встреч и никогда не убывают', () => {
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

test('существующие 4 рациона сохранены без числовых шкал сытости', () => {
  assert.deepEqual(CALF_FEEDS.map((f) => f.id), ['acacia', 'banana', 'sugarcane', 'bamboo']);
  for (const f of CALF_FEEDS) {
    assert.doesNotMatch(ru[f.descKey], /\+\d+/);
    assert.doesNotMatch(en[f.descKey], /\+\d+/);
  }
});

test('завершение сценки продвигает взросление и факты без начисления XP и без влияния на серии', () => {
  let p = { ...emptyProgress(), xp: 20 };
  const facts: number[] = [];
  for (let i = 0; i < CALF_FACT_KEYS.length + 2; i++) {
    const res = completeCalfVisit(p);
    p = res.progress;
    facts.push(res.shownFactIndex);
  }
  assert.deepEqual(facts.slice(0, CALF_FACT_KEYS.length), [0, 1, 2, 3, 4, 5]);
  assert.equal(facts[CALF_FACT_KEYS.length], 0);
  assert.equal(p.calf?.careCount, CALF_FACT_KEYS.length + 2);
  assert.equal(p.xp, 20);
  assert.equal(p.xpByDay, undefined);
  assert.equal(p.days, undefined);
  assert.equal(p.freezes, undefined);
});

test('graceful migration: старое состояние тамагочи сохраняет careCount и factIndex и отбрасывает убывающие поля', () => {
  const legacyTamagotchi = JSON.stringify({
    v: 1,
    lessons: {},
    ex: {},
    calf: {
      hunger: 0,
      cleanliness: 15,
      mood: 0,
      careCount: 9,
      careDays: ['2026-12-01', '2026-12-02'],
      lastDecayAt: '2026-12-02T10:00:00.000Z',
      factIndex: 4,
    },
  });
  const parsed = parseProgress(legacyTamagotchi);
  assert.deepEqual(parsed.calf, { careCount: 9, factIndex: 4 });
  assert.equal(calfPhase(parsed.calf!.careCount).index, 2);

  // Повреждённые поля мягко нормализуются
  const broken = normalizeCalfState({ careCount: -5, factIndex: 99 });
  assert.deepEqual(broken, { careCount: 0, factIndex: 99 % CALF_FACT_KEYS.length });
  assert.deepEqual(normalizeCalfState(null), defaultCalfState());

  // applyCalfVisit идемпотентно и чисто обновляет только careCount и factIndex
  const next = applyCalfVisit(parsed.calf!);
  assert.equal(next.shownFactIndex, 4);
  assert.deepEqual(next.state, { careCount: 10, factIndex: 5 });
});

test('имя Болюса остаётся на Пути, а в Практике и уголке слонёнка оно не используется', () => {
  assert.match(ru['path.toBolus'], /Болюс/i);
  assert.match(en['path.toBolus'], /Bolus/i);

  const practiceAndCalfKeys = (Object.keys(ru) as (keyof typeof ru)[]).filter(
    (k) => k.startsWith('calf.') || k.startsWith('practice.'),
  );
  for (const k of practiceAndCalfKeys) {
    const ruVal = typeof ru[k] === 'string' ? ru[k] : Object.values(ru[k]).join(' ');
    const enVal = typeof en[k] === 'string' ? en[k] : Object.values(en[k]).join(' ');
    assert.doesNotMatch(ruVal, /болюс/i, `RU key "${k}" should not name the Practice calf Bolus`);
    assert.doesNotMatch(enVal, /bolus/i, `EN key "${k}" should not name the Practice calf Bolus`);
  }
});
