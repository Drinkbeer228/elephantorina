/**
 * Совместимость id: нормализация прогресса и Болюса по карте (content/id-aliases.json).
 * 18 случаев из docs/research/id-compat.md §6. Карта здесь выдуманная (old-…, new-…), настоящих id курсов нет.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALIASES_SCHEMA, resolveAliases, validateAliases, type AliasEntry, type AliasFile, type LiveIds } from '../content-model/aliases';
import { normalizeProgress, normalizeBolusAnchors } from './progressAliases';
import { dueForReview, emptyProgress, migrateLegacy, parseProgress, streak, type ExRecord, type LessonRecord, type Progress } from './store';
import { BOLUS_START_ID, getBolusPlacement, loadBolusAnchors, resolveBolusTransition, type BolusNodeRef } from './bolusLogic';
import { openCourses } from './header';
import { unlockedLessons } from './logic';
import { loadContent } from '../../scripts/content/lib';
import { checkAliases, loadAliasFile } from '../../scripts/content/aliases-check';

const T1 = '2026-12-01T10:00:00.000Z';
const T2 = '2026-12-02T10:00:00.000Z';
const T3 = '2026-12-03T10:00:00.000Z';

const E = (e: AliasEntry): AliasEntry => e;
const ENTRIES: AliasEntry[] = [
  E({ from: 'crs:old-course', to: 'crs:new-course', kind: 'course', type: 'rename' }),
  E({ from: 'unit:old-u1', to: 'unit:new-u1', kind: 'unit', type: 'rename', carry: 'full' }),
  E({ from: 'unit:old-u2', to: ['unit:new-u2a', 'unit:new-u2b'], kind: 'unit', type: 'split' }),
  E({ from: 'lsn:old-a', to: 'lsn:new-x', kind: 'lesson', type: 'merge', carry: 'all' }),
  E({ from: 'lsn:old-b', to: 'lsn:new-x', kind: 'lesson', type: 'merge', carry: 'all' }),
  E({ from: 'lsn:old-r', to: 'lsn:new-r', kind: 'lesson', type: 'rename', carry: 'full' }),
  E({ from: 'lsn:old-n', to: 'lsn:new-n', kind: 'lesson', type: 'merge' }),
  E({ from: 'lsn:old-d', to: null, kind: 'lesson', type: 'delete' }),
  E({ from: 'lsn:chain-a', to: 'lsn:chain-b', kind: 'lesson', type: 'rename', carry: 'full' }),
  E({ from: 'lsn:chain-b', to: 'lsn:chain-c', kind: 'lesson', type: 'rename', carry: 'full' }),
  E({ from: 'ex:old-1', to: 'ex:new-1', kind: 'exercise', type: 'rename', course: 'new-course' }),
  E({ from: 'ex:old-2', to: null, kind: 'exercise', type: 'delete' }),
  E({ from: 'ex:old-3', to: 'ex:new-3', kind: 'exercise', type: 'merge', course: 'new-course' }),
  E({ from: 'ex:old-4', to: 'ex:new-3', kind: 'exercise', type: 'merge', course: 'new-course' }),
];
const file = (entries: AliasEntry[] = ENTRIES, rev = 1): AliasFile => ({ schema: ALIASES_SCHEMA, rev, entries });
const MAP = resolveAliases(file());
const norm = (p: Progress): Progress => normalizeProgress(p, MAP);

const L = (done: boolean, best: number, n: number, at = T1): LessonRecord => ({ done, best, n, at });
const X = (c: string, n: number, ok: number, last: boolean, box: number, at: string): ExRecord => ({ c, n, ok, last, box, at });
const prog = (o: Partial<Progress>): Progress => ({ ...emptyProgress(), ...o });

/** Прогресс «до слияния»: уроки, задания, сундуки, курс. */
const pilotLike = (): Progress => prog({
  lessons: { 'lsn:old-a': L(true, 80, 2), 'lsn:old-b': L(true, 70, 1), 'lsn:old-r': L(true, 90, 3), 'lsn:old-d': L(true, 60, 1), 'lsn:keep': L(true, 50, 1) },
  ex: { 'ex:old-1': X('old-course', 3, 2, true, 2, T2), 'ex:old-2': X('old-course', 1, 0, false, 0, T1), 'ex:old-3': X('old-course', 2, 1, true, 1, T1), 'ex:old-4': X('old-course', 1, 1, true, 3, T2) },
  chests: ['unit:old-u1', 'unit:keep'],
  course: 'old-course',
  last: { lesson: 'lsn:old-r', course: 'old-course' },
  xp: 120, xpByDay: { '2026-12-01': 40 }, days: ['2026-11-30', '2026-12-01'], freezes: 1, frozen: ['2026-11-29'], freezeAt: '2026-11-28', questClaimed: { '2026-12-01': ['xp'] }, goal: 30,
});

test('1. пустой прогресс не меняется, кроме метки ревизии; пустая карта прогресс не трогает', () => {
  assert.deepEqual(norm(emptyProgress()), { ...emptyProgress(), aliasRev: 1 });
  const p = pilotLike();
  assert.equal(normalizeProgress(p, resolveAliases(file([], 0))), p);
});

test('2. прогресс «пилота»: курс и last переписаны, у всех заданий c = slug цели, xp на месте', () => {
  const p = pilotLike();
  p.ex['ex:keep'] = X('old-course', 2, 1, false, 1, T1);
  const r = norm(p);
  assert.equal(r.course, 'new-course');
  assert.deepEqual(r.last, { lesson: 'lsn:new-r', course: 'new-course' });
  assert.ok(Object.values(r.ex).every((e) => e.c === 'new-course'));
  assert.equal(r.ex['ex:keep'].n, 2);
  assert.equal(r.xp, 120);
  assert.deepEqual(Object.keys(r.lessons).sort(), ['lsn:keep', 'lsn:new-r', 'lsn:new-x']);
  assert.deepEqual(norm(r), r);
});

test('3. идемпотентность: norm(norm(p)) = norm(p) на фикстуре и на случайных прогрессах', () => {
  const once = norm(pilotLike());
  assert.deepEqual(norm(once), once);
  let seed = 7;
  const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const pick = <T,>(a: T[]): T => a[rnd(a.length)];
  const lessonIds = ['lsn:old-a', 'lsn:old-b', 'lsn:old-r', 'lsn:old-n', 'lsn:old-d', 'lsn:chain-a', 'lsn:chain-b', 'lsn:new-x', 'lsn:keep', 'review:unit:old-u1', 'review:unit:old-u2'];
  const exIds = ['ex:old-1', 'ex:old-2', 'ex:old-3', 'ex:old-4', 'ex:new-3', 'ex:keep'];
  for (let i = 0; i < 300; i++) {
    const p = prog({ lessons: {}, ex: {}, chests: [pick(['unit:old-u1', 'unit:old-u2', 'unit:new-u1', 'unit:keep'])] });
    for (const id of lessonIds) if (rnd(2)) p.lessons[id] = L(!!rnd(2), rnd(101), 1 + rnd(4), pick([T1, T2, T3]));
    for (const id of exIds) if (rnd(2)) p.ex[id] = X(pick(['old-course', 'new-course']), 1 + rnd(4), rnd(2), !!rnd(2), rnd(5), pick([T1, T2, T3]));
    const a = norm(p);
    assert.deepEqual(norm(a), a, `прогон ${i}`);
    // монотонность: «пройден» не пропадает у тех, кто остался под тем же id
    for (const [id, r] of Object.entries(p.lessons)) if (!MAP.byKind.lesson.has(id) && !id.startsWith('review:') && r.done) assert.ok(a.lessons[id]?.done);
  }
});

test('4. merge 2→1: n — сумма, best и done по carry, источники удалены', () => {
  const base = (a: LessonRecord, b: LessonRecord) => prog({ lessons: { 'lsn:old-a': a, 'lsn:old-b': b, 'lsn:new-x': L(false, 0, 1, T1) } });
  // carry=all: пройден только один источник → «пройден» не переносится
  let r = norm(base(L(true, 80, 2, T2), L(false, 0, 1, T3))).lessons;
  assert.deepEqual(r['lsn:new-x'], { done: false, best: 0, n: 4, at: T3 });
  assert.equal('lsn:old-a' in r || 'lsn:old-b' in r, false);
  // оба пройдены → переносится, best = max
  r = norm(base(L(true, 80, 2, T2), L(true, 70, 1, T3))).lessons;
  assert.deepEqual(r['lsn:new-x'], { done: true, best: 80, n: 4, at: T3 });
  // carry=none: «пройден» не переносится, но n и at вливаются
  const n = norm(prog({ lessons: { 'lsn:old-n': L(true, 95, 2, T2) } })).lessons['lsn:new-n'];
  assert.deepEqual(n, { done: false, best: 0, n: 2, at: T2 });
  // цель уже пройдена: не ухудшается
  r = norm(prog({ lessons: { 'lsn:old-a': L(false, 0, 1), 'lsn:new-x': L(true, 60, 1) } })).lessons;
  assert.equal(r['lsn:new-x'].done, true);
  assert.equal(r['lsn:new-x'].best, 60);
});

test('5. конфликт заданий: берётся состояние последнего ответа; при равных at — min(box) и last = И', () => {
  let r = norm(prog({ ex: { 'ex:old-3': X('old-course', 2, 1, false, 0, T1), 'ex:old-4': X('old-course', 1, 1, true, 3, T2) } })).ex['ex:new-3'];
  assert.deepEqual(r, { c: 'new-course', n: 3, ok: 2, last: true, box: 3, at: T2 });
  r = norm(prog({ ex: { 'ex:old-3': X('old-course', 1, 1, true, 3, T2), 'ex:old-4': X('old-course', 1, 0, false, 1, T2) } })).ex['ex:new-3'];
  assert.equal(r.box, 1);
  assert.equal(r.last, false);
  assert.equal(r.at, T2);
});

test('6. старая и новая метка ревизии дают одинаковый результат', () => {
  const a = norm({ ...pilotLike(), aliasRev: 0 });
  const b = norm({ ...pilotLike(), aliasRev: 1 });
  const c = norm(pilotLike());
  assert.deepEqual(a, b);
  assert.deepEqual(b, c);
});

test('7. цепочка A→B→C сворачивается; вход с B и с A ведёт в C; цикл — ошибка', () => {
  assert.deepEqual(MAP.byKind.lesson.get('lsn:chain-a')?.to, ['lsn:chain-c']);
  assert.deepEqual(MAP.byKind.lesson.get('lsn:chain-b')?.to, ['lsn:chain-c']);
  const r = norm(prog({ lessons: { 'lsn:chain-a': L(true, 70, 1), 'lsn:chain-b': L(true, 90, 2) } })).lessons;
  assert.deepEqual(Object.keys(r), ['lsn:chain-c']);
  assert.deepEqual(r['lsn:chain-c'], { done: true, best: 90, n: 3, at: T1 });
  const cyc = file([E({ from: 'lsn:a', to: 'lsn:b', kind: 'lesson', type: 'rename' }), E({ from: 'lsn:b', to: 'lsn:a', kind: 'lesson', type: 'rename' })]);
  assert.throws(() => resolveAliases(cyc), /цикл/);
  assert.ok(validateAliases(cyc, LIVE).some((m) => /цикл/.test(m)));
});

test('8. delete: задание без пары уходит из ex в retired; повторение его не видит', () => {
  const r = norm(pilotLike());
  assert.equal('ex:old-2' in r.ex, false);
  assert.deepEqual(r.retired?.ex?.['ex:old-2'], X('old-course', 1, 0, false, 0, T1));
  assert.equal(dueForReview(r, new Date('2027-01-01')).includes('ex:old-2'), false);
  assert.equal('lsn:old-d' in r.lessons, false);
  assert.deepEqual(r.retired?.lessons?.['lsn:old-d'], L(true, 60, 1));
});

test('9. опыт, серия, заморозки и награды дня не меняются', () => {
  const p = pilotLike();
  const r = norm(p);
  for (const k of ['xp', 'xpByDay', 'days', 'frozen', 'freezes', 'freezeAt', 'questClaimed', 'goal'] as const) assert.deepEqual(r[k], p[k], k);
  const now = new Date(2026, 11, 2);
  assert.equal(streak(r, now), streak(p, now));
});

test('10. сундуки: обе стороны открыты → один элемент без XP; split → открыт в каждой цели', () => {
  const r = norm(prog({ chests: ['unit:old-u1', 'unit:new-u1', 'unit:old-u2', 'unit:keep'], xp: 50 }));
  assert.deepEqual(r.chests, ['unit:new-u1', 'unit:new-u2a', 'unit:new-u2b', 'unit:keep']);
  assert.equal(r.xp, 50);
  assert.deepEqual(r.retired?.chests, ['unit:old-u1', 'unit:old-u2']);
});

test('11. review:<раздел> переписывается и сливается с существующей записью', () => {
  const r = norm(prog({ lessons: { 'review:unit:old-u1': L(true, 85, 2, T2), 'review:unit:new-u1': L(false, 0, 1, T1) } })).lessons;
  assert.equal('review:unit:old-u1' in r, false);
  assert.deepEqual(r['review:unit:new-u1'], { done: true, best: 85, n: 3, at: T2 });
});

test('12. Болюс: якорь переносится; у цели уже есть якорь — он сохраняется; прыжка нет', () => {
  assert.deepEqual(normalizeBolusAnchors({ 'old-course': 'lsn:old-r' }, MAP).anchors, { 'new-course': 'lsn:new-r' });
  assert.deepEqual(normalizeBolusAnchors({ 'old-course': 'lsn:old-r', 'new-course': 'lsn:new-x' }, MAP).anchors, { 'new-course': 'lsn:new-x' });
  assert.deepEqual(normalizeBolusAnchors({ 'new-course': 'lsn:new-x', 'old-course': 'lsn:old-r' }, MAP).anchors, { 'new-course': 'lsn:new-x' });
  assert.deepEqual(normalizeBolusAnchors({ other: 'review:unit:old-u1' }, MAP).anchors, { other: 'review:unit:new-u1' });
  const stored = { getItem: () => JSON.stringify({ 'old-course': 'lsn:old-r' }) };
  const anchors = loadBolusAnchors(stored, MAP);
  const nodes: BolusNodeRef[] = [{ id: 'lsn:new-x', kind: 'lesson', done: true }, { id: 'lsn:new-r', kind: 'lesson', done: false, locked: false }];
  const d = resolveBolusTransition(nodes, anchors['new-course'], getBolusPlacement(nodes));
  assert.equal(d.jump, null);
  assert.equal(anchors['new-course'], 'lsn:new-r');
  assert.notEqual(anchors['new-course'], BOLUS_START_ID);
});

test('13. код переноса: старый код нормализуется при разборе; нормализованный принимается как v:1', () => {
  const code = JSON.stringify({ ...pilotLike(), player: { id: 'p1', name: 'Аня' } });
  const a = parseProgress(code, MAP);
  assert.equal(a.course, 'new-course');
  assert.ok(a.player?.id);
  const b = parseProgress(JSON.stringify(a), MAP);
  assert.deepEqual(b, a);
  assert.equal(b.v, 1);
});

test('14. неизвестные id без записи в карте не трогаются', () => {
  const p = prog({ lessons: { 'lsn:unknown': L(true, 10, 1) }, ex: { 'ex:unknown': X('zzz', 1, 1, true, 1, T1) }, chests: ['unit:unknown'], course: 'zzz', last: { lesson: 'lsn:unknown', course: 'zzz' } });
  const r = norm(p);
  assert.deepEqual(r.lessons, p.lessons);
  assert.deepEqual(r.ex, p.ex);
  assert.deepEqual(r.chests, p.chests);
  assert.equal(r.course, 'zzz');
  assert.deepEqual(r.last, p.last);
  assert.equal(r.retired, undefined);
});

test('15. v:2 и битый JSON — как раньше', () => {
  assert.deepEqual(parseProgress('{не json', MAP), emptyProgress());
  assert.deepEqual(parseProgress(null, MAP), emptyProgress());
  assert.deepEqual(parseProgress(JSON.stringify({ v: 2 }), MAP), emptyProgress());
});

test('16. прогресс старого приложения: порядок «перенос, нормализация» не важен', () => {
  const legacy = JSON.stringify({ questions: { 'q-1': { ok: true, n: 2, at: T2 } } });
  const idMap = { 'q-1': 'ex:old-1' };
  const courseOf = { 'ex:old-1': 'old-course' };
  const base = prog({ lessons: { 'lsn:old-r': L(true, 90, 1) } });
  const a = norm(migrateLegacy(base, legacy, idMap, courseOf).progress);
  const b = norm(migrateLegacy(norm(base), legacy, idMap, courseOf).progress);
  assert.deepEqual(norm(b), a);
  assert.equal(a.ex['ex:new-1'].c, 'new-course');
});

test('17. после слияния «островки» пройденного не открывают следующий курс раньше времени', () => {
  const courses = [{ slug: 'new-course', lessons: 3, lesson_ids: ['lsn:new-r', 'lsn:new-x', 'lsn:new-n'] }, { slug: 'next', lessons: 1, lesson_ids: ['lsn:next-1'] }];
  const r = norm(prog({ lessons: { 'lsn:old-r': L(true, 90, 1) } }));
  assert.deepEqual([...openCourses(courses, r)].sort(), ['new-course']);
  const course = { units: [{ lessons: [{ id: 'lsn:new-r' }, { id: 'lsn:new-x' }, { id: 'lsn:new-n' }] }] };
  const { open, next } = unlockedLessons(course, (id) => !!r.lessons[id]?.done);
  assert.deepEqual([...open], ['lsn:new-r', 'lsn:new-x']);
  assert.equal(next, 'lsn:new-x');
  // пройдена только середина (остальное не пройдено): следующий курс по-прежнему закрыт
  const island = norm(prog({ lessons: { 'lsn:old-r': L(false, 0, 2) } }));
  assert.deepEqual([...openCourses(courses, island)], ['new-course']);
});

const LIVE: LiveIds = {
  course: new Set(['crs:new-course']),
  unit: new Set(['unit:new-u1']),
  lesson: new Set(['lsn:new-r', 'lsn:new-x']),
  exercise: new Set(['ex:new-1']),
  exerciseCourse: new Map([['ex:new-1', 'new-course']]),
};

test('18. сборка: цель есть в контенте, источник мёртв, kind совпадает, карта только растёт', () => {
  const ok = file([E({ from: 'lsn:gone', to: 'lsn:new-r', kind: 'lesson', type: 'rename' })]);
  assert.deepEqual(validateAliases(ok, LIVE), []);
  assert.ok(validateAliases(file([E({ from: 'lsn:new-r', to: 'lsn:new-x', kind: 'lesson', type: 'rename' })]), LIVE).some((m) => /ещё существует/.test(m)));
  assert.ok(validateAliases(file([E({ from: 'lsn:gone', to: 'lsn:nowhere', kind: 'lesson', type: 'rename' })]), LIVE).some((m) => /нет в контенте/.test(m)));
  assert.ok(validateAliases(file([E({ from: 'lsn:gone', to: 'unit:new-u1', kind: 'lesson', type: 'rename' })]), LIVE).some((m) => /другого вида/.test(m)));
  assert.ok(validateAliases(file([E({ from: 'ex:gone', to: 'ex:new-1', kind: 'exercise', type: 'rename', course: 'wrong' })]), LIVE).some((m) => /не совпадает/.test(m)));
  assert.ok(validateAliases(file([E({ from: 'lsn:gone', to: 'lsn:new-r', kind: 'lesson', type: 'rename', carry: 'all' })]), LIVE).some((m) => /carry=all/.test(m)));
  // цепочка через мёртвый промежуточный id допустима: gone → mid → new-r
  const chain = file([E({ from: 'lsn:gone', to: 'lsn:mid', kind: 'lesson', type: 'rename' }), E({ from: 'lsn:mid', to: 'lsn:new-r', kind: 'lesson', type: 'rename' })], 2);
  assert.deepEqual(validateAliases(chain, LIVE), []);
  // append-only
  assert.ok(validateAliases(file([], 2), LIVE, ok).some((m) => /удалена/.test(m)));
  const redirected = file([E({ from: 'lsn:gone', to: 'lsn:new-x', kind: 'lesson', type: 'rename' })], 2);
  assert.ok(validateAliases(redirected, LIVE, ok).some((m) => /изменена/.test(m)));
  const grown = file([...ok.entries, E({ from: 'lsn:gone2', to: 'lsn:new-x', kind: 'lesson', type: 'rename' })], 2);
  assert.deepEqual(validateAliases(grown, LIVE, ok), []);
  assert.ok(validateAliases({ ...grown, rev: 1 }, LIVE, ok).some((m) => /ревизия не выросла/.test(m)));
  // настоящая карта проекта (rev 2) согласована с настоящим контентом и корректно переносит прогресс пилота
  assert.deepEqual(checkAliases(loadContent(), false).errors, []);
  const realMap = resolveAliases(loadAliasFile());
  assert.equal(realMap.rev, 2);
  const realPilot = prog({
    course: 'who-is-the-elephant',
    last: { lesson: 'lsn:who-1-species', course: 'who-is-the-elephant' },
    chests: ['unit:who-u1'],
    lessons: { 'lsn:who-1-species': L(true, 100, 2, T1), 'lsn:who-5-diet': L(true, 90, 3, T2), 'review:unit:who-u1': L(true, 80, 1, T1) },
    ex: {
      'ex:who-1-species-01': X('who-is-the-elephant', 2, 2, true, 2, T2),
      'ex:who-1-species-02': X('who-is-the-elephant', 1, 1, true, 1, T1),
      'ex:who-5-diet-04': X('who-is-the-elephant', 1, 0, false, 0, T1),
    },
  });
  const migrated = normalizeProgress(realPilot, realMap);
  assert.equal(migrated.course, 'slonovedenie');
  assert.deepEqual(migrated.last, { lesson: 'lsn:slon-7-4', course: 'slonovedenie' });
  assert.equal(migrated.lessons['lsn:slon-7-4']?.done, true);
  assert.equal(migrated.lessons['lsn:slon-3-1']?.done, false);
  assert.equal(migrated.lessons['lsn:slon-3-1']?.n, 3);
  assert.equal(migrated.ex['ex:slon-1-1-01']?.c, 'slonovedenie');
  assert.equal(migrated.ex['ex:who-1-species-02']?.c, 'slonovedenie');
  assert.equal('ex:who-5-diet-04' in migrated.ex, false);
  assert.ok(migrated.retired?.ex?.['ex:who-5-diet-04']);
  assert.deepEqual(normalizeProgress(migrated, realMap), migrated);
});
