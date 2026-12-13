/**
 * Каталог раздела «Практика»: 4 тематических направления
 * (Человек и слон, Поведение и ситуации, Исследования и эксперименты, Истории слонов).
 * Материалы поступают отдельно из проверенных пакетов NotebookLM.
 */
import {
  PRACTICE_DIRECTIONS,
  isPracticeDirectionId,
  type PracticeDirectionId,
  type PracticeMaterial,
} from '../content-model/practiceTypes';
import type { Key } from './i18n';

export { PRACTICE_DIRECTIONS, isPracticeDirectionId, type PracticeDirectionId, type PracticeMaterial };

export type PracticeFilter = 'all' | PracticeDirectionId;

export const PRACTICE_FILTERS: readonly PracticeFilter[] = ['all', ...PRACTICE_DIRECTIONS] as const;

export interface PracticeDirectionEntry {
  id: PracticeDirectionId;
  titleKey: Key;
  leadKey: Key;
  materials: readonly PracticeMaterial[];
}

const DIRECTION_META: Readonly<Record<PracticeDirectionId, { titleKey: Key; leadKey: Key }>> = {
  'human-elephant': {
    titleKey: 'practice.dir.humanElephant',
    leadKey: 'practice.dir.humanElephantLead',
  },
  'behavior-situations': {
    titleKey: 'practice.dir.behaviorSituations',
    leadKey: 'practice.dir.behaviorSituationsLead',
  },
  'research-experiments': {
    titleKey: 'practice.dir.researchExperiments',
    leadKey: 'practice.dir.researchExperimentsLead',
  },
  'elephant-stories': {
    titleKey: 'practice.dir.elephantStories',
    leadKey: 'practice.dir.elephantStoriesLead',
  },
};

/** Проверенные материалы Практики (пополняется из пакетов NotebookLM; пусто до загрузки). */
export const PRACTICE_MATERIALS: readonly PracticeMaterial[] = [];

export function buildPracticeCatalog(
  materials: readonly PracticeMaterial[] = PRACTICE_MATERIALS,
): PracticeDirectionEntry[] {
  return PRACTICE_DIRECTIONS.map((id) => ({
    id,
    titleKey: DIRECTION_META[id].titleKey,
    leadKey: DIRECTION_META[id].leadKey,
    materials: materials.filter((m) => m.direction === id),
  }));
}

export function filterPracticeDirections(
  directions: readonly PracticeDirectionEntry[],
  filter: PracticeFilter,
): PracticeDirectionEntry[] {
  if (filter === 'all') return [...directions];
  return directions.filter((d) => d.id === filter);
}

export function resolvePracticeFilter(routeId: string | undefined): PracticeFilter {
  return isPracticeDirectionId(routeId) ? routeId : 'all';
}
