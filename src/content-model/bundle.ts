/**
 * Публикуемая сборка: только проверенное. Черновики в неё не попадают никогда.
 * Сборка нужна и сайту, и (позже) снимку для игры; она не содержит условий доступа.
 */
import { allExercises, allTerms, isVerified, validateContent } from './validate';
import { SCHEMA_VERSION, type ContentSet, type Course, type Exercise, type Source, type Term } from './types';

export interface Bundle {
  schema: typeof SCHEMA_VERSION;
  sources: Source[];
  exercises: Exercise[];
  terms: Term[];
  courses: Course[];
  /** Прежний id → новый id: прогресс старых приложений переносится по этой таблице. */
  id_map: Record<string, string>;
}

export function buildBundle(set: ContentSet): Bundle {
  const errors = validateContent(set).filter((x) => x.severity === 'error');
  if (errors.length) throw new Error(`Сборка невозможна: ${errors.length} ошибок проверки, первая — ${errors[0].where}: ${errors[0].message}`);
  const exercises = allExercises(set).filter(isVerified);
  const terms = allTerms(set).filter(isVerified);
  const exIds = new Set(exercises.map((e) => e.id));
  const tmIds = new Set(terms.map((t) => t.id));
  // Курс попадает в сборку, только если проверен он сам и все его задания и термины.
  const courses = set.courses
    .filter((c) => c.review.status === 'verified')
    .filter((c) => c.units.every((u) => u.lessons.every((l) => l.exercise_ids.every((id) => exIds.has(id)) && (l.term_ids ?? []).every((id) => tmIds.has(id)))));
  const usedSources = new Set<string>();
  for (const x of [...exercises, ...terms]) for (const r of x.source_refs) usedSources.add(r.source_id);
  for (const c of courses) for (const s of c.sources) usedSources.add(s.source_id);
  const kept = new Set([...exIds, ...tmIds]);
  const id_map: Record<string, string> = {};
  for (const m of set.idMap) if (kept.has(m.new_id)) id_map[m.legacy_id] = m.new_id;
  return { schema: SCHEMA_VERSION, sources: set.sources.filter((s) => usedSources.has(s.id)), exercises, terms, courses, id_map };
}
