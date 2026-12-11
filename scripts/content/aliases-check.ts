// Проверка карты совместимости id (content/id-aliases.json) для сборки и content:check. Сама логика — в src/content-model/aliases.ts.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { slugOf, validateAliases, type AliasFile, type LiveIds } from '../../src/content-model/aliases';
import type { ContentSet } from '../../src/content-model/types';
import { CONTENT, ROOT } from './lib';

export const loadAliasFile = (): AliasFile => JSON.parse(readFileSync(join(CONTENT, 'id-aliases.json'), 'utf8')) as AliasFile;

export function liveIds(set: ContentSet): LiveIds {
  const live: LiveIds = { course: new Set(), unit: new Set(), lesson: new Set(), exercise: new Set(), term: new Set(), exerciseCourse: new Map() };
  for (const c of set.courses) {
    (live.course as Set<string>).add(c.id);
    for (const u of c.units) {
      (live.unit as Set<string>).add(u.id);
      for (const l of u.lessons) {
        (live.lesson as Set<string>).add(l.id);
        for (const t of l.term_ids ?? []) (live.term as Set<string>).add(t);
        for (const e of l.exercise_ids) { (live.exercise as Set<string>).add(e); (live.exerciseCourse as Map<string, string>).set(e, slugOf(c.id)); }
      }
    }
  }
  return live;
}

/** Прежняя ревизия карты из git (ветка, с которой сравниваем; по умолчанию origin/main). null — взять её негде. */
export function previousAliasFile(ref = process.env.ALIASES_BASE_REF ?? 'origin/main'): AliasFile | null {
  try {
    return JSON.parse(execFileSync('git', ['show', `${ref}:content/id-aliases.json`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })) as AliasFile;
  } catch {
    return null;
  }
}

export function checkAliases(set: ContentSet, withBase: boolean): { errors: string[]; note?: string } {
  const prev = withBase ? previousAliasFile() : null;
  const errors = validateAliases(loadAliasFile(), liveIds(set), prev ?? undefined);
  return { errors, ...(withBase && !prev ? { note: 'карта id: прежней ревизии (git origin/main) нет, правило «только добавлять» не проверено' } : {}) };
}
