/**
 * Раскладывает перенесённый банк (content/bank) и теорию старых уроков по курсам, разделам и урокам.
 *   npx tsx scripts/content/distribute.ts
 * Курс — дисциплина каталога; раздел — книга (статья); урок — до 5–6 упражнений с вводными карточками из теории
 * старого курса; отдельный урок — термины книги. Всё — черновики. Материал без книги — курс «Материал без книги».
 * Пилотный курс не трогается. Результат детерминирован и пишется в content/courses/*.json.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COURSES_DATA } from '../../src/bank/legacy/coursesData';
import { LESSON_LINKS } from '../../src/bank/lessonLinks';
import type { Catalog } from '../../src/bank/build';
import { checkSupport } from '../../src/content-model/taught';
import { SCHEMA_VERSION, type Course, type Exercise, type IntroCard, type Lesson, type Term, type Unit } from '../../src/content-model/types';
import { CONTENT, ROOT, loadContent } from './lib';

if (!process.argv.includes('--confirm-legacy-overwrite')) {
  console.error(
    'ОСТАНОВЛЕНО: scripts/content/distribute.ts — legacy-скрипт первичной раскладки старого банка src/bank/.\n' +
      'Для добавления новых уроков из NotebookLM используйте: npm run workshop:ingest\n' +
      'Если нужен именно принудительный legacy-пересбор, передайте флаг: --confirm-legacy-overwrite',
  );
  process.exit(1);
}

const set = loadContent();
/**
 * Курсы, написанные вручную (карточки по источникам, подтверждения, свой порядок уроков). Раскладка их не пересобирает:
 * файл курса остаётся как есть. Без этого повторный запуск вернул бы курс к автоматической нарезке по 5 заданий.
 */
const CURATED = new Set(['anatomy', 'ethogram', 'culture', 'ecology', 'conservation', 'cognition', 'taxonomy', 'veterinary', 'genomics', 'paleontology', 'unassigned']);
const catalog = JSON.parse(readFileSync(join(ROOT, 'src/bank/books.json'), 'utf8')) as Catalog;
const bankOf = new Map(set.banks.map((b) => [b.path, b.file]));
const DRAFT = { status: 'draft' as const };
const CHUNK = 5;

// Теория старых уроков: по книге и по уроку. Повторные уроки (25–28 в двух треках) берём один раз.
const linkOf = new Map(LESSON_LINKS.map((l) => [l.lesson, l.book]));
interface OldLesson { id: string; title: string; trackCourse: string; cards: IntroCard[]; stepIds: string[] }
const oldLessons: OldLesson[] = [];
const seen = new Set<string>();
for (const c of COURSES_DATA) for (const m of c.modules) for (const l of m.lessons) {
  if (seen.has(l.id)) continue;
  seen.add(l.id);
  oldLessons.push({
    id: l.id, title: l.title, trackCourse: c.id,
    cards: l.steps.filter((s) => s.type === 'THEORY').map((s) => ({ heading: s.title.trim(), body: (s as { content: string }).content.trim(), legacy_id: s.id })),
    stepIds: l.steps.map((s) => s.id),
  });
}
const byBook = new Map<string, OldLesson[]>();
const unlinked: OldLesson[] = [];
for (const l of oldLessons) {
  const b = linkOf.get(l.id);
  if (b) byBook.set(b, [...(byBook.get(b) ?? []), l]); else unlinked.push(l);
}

const split = <T>(xs: T[], n: number): T[][] => {
  const out: T[][] = [];
  let at = 0;
  for (let i = 0; i < n; i++) { const size = Math.floor(xs.length / n) + (i < xs.length % n ? 1 : 0); out.push(xs.slice(at, at + size)); at += size; }
  return out;
};
const trim = (s: string, n = 64) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const stripTitle = (s: string) => s.replace(/^(Урок|Модуль)\s*[\d.]+\s*[:.]\s*/i, '').trim();

function makeLessons(idBase: string, exercises: Exercise[], terms: Term[], cards: IntroCard[], opts: { sourceIds: string[]; legacy: string[]; originRef: string }): Lesson[] {
  const lessons: Lesson[] = [];
  const base = { review: { ...DRAFT }, origin: { kind: 'legacy-course' as const, ref: opts.originRef } };
  const n = exercises.length ? Math.ceil(exercises.length / CHUNK) : 0;
  if (n) {
    const exChunks = split(exercises, n);
    const cardChunks = cards.length ? split(cards, Math.min(n, cards.length)) : [];
    let from = 1;
    exChunks.forEach((ex, i) => {
      const cs = cardChunks[i] ?? [];
      const title = cs[0] ? trim(cs[0].heading) : `Вопросы ${from}–${from + ex.length - 1}`;
      lessons.push({ id: `lsn:${idBase}-${i + 1}`, title, ...(cs[0] ? {} : { auto_title: { kind: 'questions' as const, from, to: from + ex.length - 1 } }), ...base, ...(opts.legacy.length ? { legacy_lesson_ids: opts.legacy } : {}), ...(cs.length ? { intro_cards: cs } : {}), ...(opts.sourceIds.length ? { source_ids: opts.sourceIds } : {}), exercise_ids: ex.map((e) => e.id) });
      from += ex.length;
    });
    // карточек больше, чем уроков: остаток разошёлся по ним выше; если карточек меньше — часть уроков без карточек
  } else if (cards.length) {
    lessons.push({ id: `lsn:${idBase}-1`, title: trim(cards[0].heading), ...base, ...(opts.legacy.length ? { legacy_lesson_ids: opts.legacy } : {}), intro_cards: cards, ...(opts.sourceIds.length ? { source_ids: opts.sourceIds } : {}), exercise_ids: [] });
  }
  if (terms.length) lessons.push({ id: `lsn:${idBase}-terms`, title: 'Термины', auto_title: { kind: 'terms' as const }, review: { ...DRAFT }, origin: { kind: 'legacy-course', ref: opts.originRef }, ...(opts.sourceIds.length ? { source_ids: opts.sourceIds } : {}), exercise_ids: [], term_ids: terms.map((t) => t.id) });
  return lessons;
}

const courses: Course[] = [];
const disciplines = [...catalog.disciplines].sort((a, b) => a.order - b.order);
for (const d of disciplines) {
  const units: Unit[] = [];
  const sources: Course['sources'] = [];
  for (const book of catalog.books.filter((b) => b.discipline === d.id)) {
    const file = bankOf.get(`bank/${book.id}.json`);
    if (!file) throw new Error(`нет банка для книги ${book.id}`);
    const sid = `src:elephantology/${book.id}`;
    sources.push({ source_id: sid, role: 'required' });
    const olds = byBook.get(book.id) ?? [];
    const lessons = makeLessons(book.id, file.exercises, file.terms, olds.flatMap((o) => o.cards), { sourceIds: [sid], legacy: olds.map((o) => o.id), originRef: olds.length ? olds.map((o) => `${o.trackCourse}/${o.id}`).join(', ') : 'src/bank/topics' });
    units.push({ id: `unit:${book.id}`, title: book.shortTitle || book.title, library_book_id: book.id, lessons });
  }
  courses.push({ id: `crs:${d.id}`, title: d.name, subtitle: d.description, discipline: d.id, level: d.id === 'veterinary' ? 'clinical' : 'intermediate', sources, units, review: { ...DRAFT } });
}

// Материал без книги.
const allEx = new Map(set.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
const un = bankOf.get('bank/_unassigned.json')!;
const unitsU: Unit[] = [];
const used = new Set<string>();
for (const l of unlinked) {
  const ex = l.stepIds.map((s) => allEx.get(`ex:${s}`)).filter((e): e is Exercise => !!e);
  ex.forEach((e) => used.add(e.id));
  unitsU.push({ id: `unit:${l.id}`, title: stripTitle(l.title), lessons: makeLessons(l.id, ex, [], l.cards, { sourceIds: [], legacy: [l.id], originRef: `${l.trackCourse}/${l.id}` }) });
}
const quiz = un.exercises.filter((e) => !used.has(e.id));
unitsU.push({ id: 'unit:general-quiz', title: 'Общая викторина', lessons: makeLessons('general-quiz', quiz, [], [], { sourceIds: [], legacy: [], originRef: 'src/bank/legacy/quizData.ts' }) });
courses.push({ id: 'crs:unassigned', title: 'Материал без книги', subtitle: 'Вопросы и теория старого курса, которым ещё не нашлась книга библиотеки. Источников у них нет.', level: 'beginner', sources: [], units: unitsU, review: { ...DRAFT } });

mkdirSync(join(CONTENT, 'courses'), { recursive: true });
// Вручную написанные курсы берём из прежнего файла целиком.
for (const id of CURATED) {
  const path = join(CONTENT, 'courses', `${id}.json`);
  const kept = (JSON.parse(readFileSync(path, 'utf8')) as { courses: Course[] }).courses[0]!;
  const at = courses.findIndex((c) => c.id === `crs:${id}`);
  if (at < 0) throw new Error(`курс ${id} не найден в раскладке`);
  courses[at] = kept;
}
// Подтверждения «этому учили в уроке» (taught.ts) ставит человек; раскладка их не теряет. Остаются только те, что и в новой раскладке верны.
const prevSupport = new Map<string, NonNullable<Lesson['exercise_support']>>();
for (const f of readdirSync(join(CONTENT, 'courses'))) {
  const old = JSON.parse(readFileSync(join(CONTENT, 'courses', f), 'utf8')) as { courses: Course[] };
  for (const l of old.courses.flatMap((c) => c.units.flatMap((u) => u.lessons))) if (l.exercise_support) prevSupport.set(l.id, l.exercise_support);
}
for (const l of courses.flatMap((c) => c.units.flatMap((u) => u.lessons))) {
  const old = prevSupport.get(l.id);
  if (!old) continue;
  const bad = new Set(checkSupport({ ...l, exercise_support: old }, allEx).map((x) => x.exerciseId));
  const kept = Object.fromEntries(Object.entries(old).filter(([id]) => !bad.has(id) && l.exercise_ids.includes(id)));
  if (Object.keys(kept).length) l.exercise_support = kept;
}
for (const f of readdirSync(join(CONTENT, 'courses'))) rmSync(join(CONTENT, 'courses', f));
for (const c of courses) writeFileSync(join(CONTENT, 'courses', `${c.id.replace('crs:', '')}.json`), JSON.stringify({ schema: SCHEMA_VERSION, courses: [c] }, null, 2) + '\n');
const L = courses.flatMap((c) => c.units.flatMap((u) => u.lessons));
console.log(`курсов ${courses.length}, разделов ${courses.reduce((a, c) => a + c.units.length, 0)}, уроков ${L.length}, упражнений в уроках ${L.reduce((a, l) => a + l.exercise_ids.length, 0)}, терминов ${L.reduce((a, l) => a + (l.term_ids?.length ?? 0), 0)}, карточек теории ${L.reduce((a, l) => a + (l.intro_cards?.length ?? 0), 0)}`);
