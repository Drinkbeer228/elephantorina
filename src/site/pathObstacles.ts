/** Препятствия на тропе: расчищаются прохождением указанного урока.
 *  Ключ — id урока, после которого стоит препятствие. */
export const PATH_OBSTACLES = {
  'lsn:slon-7-4': 'log',
  'lsn:slon-7-3': 'rocks',
  'lsn:slon-2-6': 'log',
  'lsn:slon-2-7': 'rocks',
  'lsn:slon-3-1': 'log',
  'lsn:slon-4-1': 'rocks',
  'lsn:slon-5-4': 'log',
} as const;

export type ObstacleKind = (typeof PATH_OBSTACLES)[keyof typeof PATH_OBSTACLES];

/** Препятствия, анимация расчистки которых уже показана в этой сессии —
 *  чтобы не укатывались повторно при каждом возврате на карту. */
export const clearedSeen = new Set<string>();

