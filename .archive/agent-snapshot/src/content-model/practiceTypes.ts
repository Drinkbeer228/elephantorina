/**
 * Типовая схема материалов раздела «Практика».
 *
 * Практика объединяет реальные кейсы, исследования и истории взаимодействия
 * человека со слонами. Научное содержание поступает отдельно из проверенных
 * пакетов NotebookLM и не придумывается в коде.
 */

export type PracticeDirectionId =
  | 'human-elephant'
  | 'behavior-situations'
  | 'research-experiments'
  | 'elephant-stories';

export const PRACTICE_DIRECTIONS: readonly PracticeDirectionId[] = [
  'human-elephant',
  'behavior-situations',
  'research-experiments',
  'elephant-stories',
] as const;

export type PracticeMaterialKind = 'case' | 'study' | 'story' | 'guide';

export type PracticeReviewStatus = 'draft' | 'editorial' | 'expert';

export interface PracticeQuote {
  text: string;
  sourceId: string;
  location?: string;
}

export interface PracticeMaterial {
  id: string;
  direction: PracticeDirectionId;
  kind: PracticeMaterialKind;
  title: string;
  summary: string;
  sources: string[];
  quotes: PracticeQuote[];
  reviewStatus: PracticeReviewStatus;
}

const VALID_DIRECTIONS = new Set<string>(PRACTICE_DIRECTIONS);
const VALID_KINDS = new Set<string>(['case', 'study', 'story', 'guide']);
const VALID_STATUSES = new Set<string>(['draft', 'editorial', 'expert']);

export function isPracticeDirectionId(value: string | undefined): value is PracticeDirectionId {
  return typeof value === 'string' && VALID_DIRECTIONS.has(value);
}

/** Проверяет структурную полноту и опору на источники для единицы материала Практики. */
export function validatePracticeMaterial(material: PracticeMaterial): string[] {
  const errors: string[] = [];
  if (!material.id.trim()) errors.push('missing id');
  if (!VALID_DIRECTIONS.has(material.direction)) errors.push(`unknown direction: ${material.direction}`);
  if (!VALID_KINDS.has(material.kind)) errors.push(`unknown kind: ${material.kind}`);
  if (!material.title.trim()) errors.push('missing title');
  if (!material.summary.trim()) errors.push('missing summary');
  if (!VALID_STATUSES.has(material.reviewStatus)) errors.push(`unknown reviewStatus: ${material.reviewStatus}`);
  if (!Array.isArray(material.sources) || material.sources.length === 0) {
    errors.push('at least one source is required');
  }
  if (!Array.isArray(material.quotes)) {
    errors.push('quotes must be an array');
  } else {
    for (const q of material.quotes) {
      if (!q.text.trim()) errors.push('empty quote text');
      if (!q.sourceId.trim()) errors.push('quote missing sourceId');
    }
  }
  return errors;
}
