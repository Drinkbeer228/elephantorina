/**
 * Перенос вопросов и терминов старого банка в общую схему `slonolingo.content/1`.
 *   npx tsx scripts/content/migrate.ts
 * Старый банк не меняется. Всё переносится со статусом `draft`; прежние id сохраняются в `legacy_ids`
 * и в таблице `content/id-map.json`. Результат детерминирован: повторный запуск даёт те же файлы.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildBank, termQuestions, testQuestions, type Catalog } from '../../src/bank/build';
import { COURSES_DATA } from '../../src/bank/legacy/coursesData';
import { QUIZ_QUESTIONS } from '../../src/bank/legacy/quizData';
import { LESSON_LINKS } from '../../src/bank/lessonLinks';
import type { Question, TopicFile } from '../../src/bank/types';
import { SCHEMA_VERSION, type BankFile, type CaseDecision, type Exercise, type IdMapEntry, type Origin, type Source, type SourceRef, type Term } from '../../src/content-model/types';
import { CONTENT, ROOT } from './lib';

if (!process.argv.includes('--confirm-legacy-overwrite')) {
  console.error(
    'ОСТАНОВЛЕНО: scripts/content/migrate.ts — одноразовый legacy-скрипт миграции старого банка src/bank/.\n' +
      'Запуск без защиты перезапишет content/sources.json, content/id-map.json и файлы банка!\n' +
      'Если вы действительно уверены, передайте флаг: --confirm-legacy-overwrite',
  );
  process.exit(1);
}

const out = (path: string, data: unknown) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
};

const catalog = JSON.parse(readFileSync(join(ROOT, 'src/bank/books.json'), 'utf8')) as Catalog;
const topicDir = join(ROOT, 'src/bank/topics');
const files: { path: string; topic: TopicFile }[] = [];
for (const f of readdirSync(topicDir).filter((x) => x.endsWith('.ts')).sort()) {
  files.push({ path: `src/bank/topics/${f}`, topic: (await import(pathToFileURL(join(topicDir, f)).href)).default });
}
const extraLoose = QUIZ_QUESTIONS.map((q) => ({
  origin: `общая викторина / ${q.category}`,
  question: { kind: 'choice' as const, id: q.id, prompt: q.question, options: q.options, answer: q.correctIndex, explanation: q.explanation },
}));
const bank = buildBank({ catalog, courses: COURSES_DATA, links: LESSON_LINKS, files, extraLoose });
if (bank.problems.length) throw new Error('В старом банке ошибки: ' + bank.problems.join('; '));

// Откуда каждый вопрос или термин: файл темы либо урок старого курса.
const fromFile = new Set(files.flatMap((f) => (f.topic.questions ?? []).map((q) => q.id)));
const fileOf = new Map(files.flatMap((f) => (f.topic.questions ?? []).map((q) => [q.id, f.path] as const)));
const stepLesson = new Map<string, string>();
for (const c of COURSES_DATA) for (const m of c.modules) for (const l of m.lessons) for (const s of l.steps) if (!stepLesson.has(s.id)) stepLesson.set(s.id, `${c.id}/${l.id}`);
const quizIds = new Set(QUIZ_QUESTIONS.map((q) => q.id));
const originOf = (id: string): Origin => {
  const stepId = id.split('#')[0];
  if (fromFile.has(id)) return { kind: 'topic-file', ref: fileOf.get(id)! };
  if (quizIds.has(id)) return { kind: 'legacy-quiz', ref: 'src/bank/legacy/quizData.ts' };
  return { kind: 'legacy-course', ref: stepLesson.get(stepId) ?? stepId };
};

const sourceId = (book: string) => `src:elephantology/${book}`;
const sources: Source[] = catalog.books.map((b) => ({
  id: sourceId(b.id),
  kind: 'article',
  title: b.title,
  rights: 'unknown',
  library_book_id: b.id,
  bibliography_status: 'unverified',
  discipline: b.discipline,
}));

const citationOf = (text: string): string | undefined => /Источники?:\s*([^\n]+)/u.exec(text)?.[1].trim();
const refsFor = (book: string | undefined, q: Question): SourceRef[] => {
  if (!book) return [];
  const text = q.kind === 'choice' ? q.explanation : q.options.map((o) => o.feedback).join(' ');
  const cite = citationOf(text);
  return [{ source_id: sourceId(book), ...(q.section ? { section: q.section } : {}), ...(q.anchor ? { anchor: q.anchor } : {}), ...(cite ? { citation_text: cite } : {}), verified: false }];
};

const idMap: IdMapEntry[] = [];
const toExercise = (q: Question, book?: string): Exercise => {
  const base = { id: `ex:${q.id}`, legacy_ids: [q.id], source_refs: refsFor(book, q), review: { status: 'draft' as const }, origin: originOf(q.id) };
  idMap.push({ legacy_id: q.id, new_id: base.id, kind: 'question', ...(book ? { book } : {}) });
  if (q.kind === 'choice') {
    return { ...base, type: 'single_choice', prompt: q.prompt, options: q.options, correct_index: q.answer, explanation: q.explanation, ...(q.optionNotes ? { option_notes: q.optionNotes.map((n) => n ?? null) } : {}) };
  }
  const c: CaseDecision = { ...base, type: 'case_decision', title: q.title, ...(q.subject ? { subject: q.subject } : {}), situation: q.situation, options: q.options.map((o) => ({ text: o.text, correct: o.correct, feedback: o.feedback })) };
  return c;
};

const toTerm = (t: { id: string; term: string; definition: string }, book: string): Term => {
  const id = `tm:${t.id}`;
  idMap.push({ legacy_id: t.id, new_id: id, kind: 'term', book });
  return { id, legacy_ids: [t.id], source_refs: [{ source_id: sourceId(book), verified: false }], review: { status: 'draft' }, origin: originOf(t.id), term: t.term, definition: t.definition };
};

for (const book of [...bank.topics.keys()].sort()) {
  const topic = bank.topics.get(book)!;
  const exercises = topic.questions.map((q) => toExercise(q, book));
  const terms = topic.terms.map((t) => toTerm(t, book));
  // Вопросы на термины приложение собирает само; их прежние id `term:<id>` ведут на карточку термина.
  const pool = [...bank.topics.values()].filter((x) => x.book !== book && bank.books.get(x.book)?.discipline === bank.books.get(book)?.discipline).flatMap((x) => x.terms);
  for (const tq of termQuestions(topic, pool)) {
    const termId = tq.id.slice('term:'.length);
    idMap.push({ legacy_id: tq.id, new_id: `tm:${termId}`, kind: 'term_question', book });
  }
  const file: BankFile = { schema: SCHEMA_VERSION, source_id: sourceId(book), exercises, terms };
  out(join(CONTENT, 'bank', `${book}.json`), file);
}
void testQuestions;

const loose: BankFile = { schema: SCHEMA_VERSION, exercises: bank.loose.map((l) => toExercise(l.question)), terms: [] };
out(join(CONTENT, 'bank', '_unassigned.json'), loose);

out(join(CONTENT, 'sources.json'), { schema: SCHEMA_VERSION, sources });
idMap.sort((a, b) => a.legacy_id.localeCompare(b.legacy_id) || a.kind.localeCompare(b.kind));
out(join(CONTENT, 'id-map.json'), { schema: SCHEMA_VERSION, entries: idMap });
console.log(`перенесено: источников ${sources.length}, книг с банком ${bank.topics.size}, без книги ${bank.loose.length}, записей в таблице соответствий ${idMap.length}`);
