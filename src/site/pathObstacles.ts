/** Препятствия на тропе: расчищаются прохождением указанного урока.
 *  Ключ — id урока, после которого стоит препятствие. */
export const PATH_OBSTACLES = {
  'lsn:who-1-species': 'log',
  'lsn:who-2-kin': 'rocks',
  'lsn:who-3-trunk': 'log',
  'lsn:who-4-suction': 'rocks',
  'lsn:who-5-diet': 'log',
  'lsn:who-6-family': 'rocks',
  'lsn:who-7-life': 'log',
} as const;

export type ObstacleKind = (typeof PATH_OBSTACLES)[keyof typeof PATH_OBSTACLES];

/** Препятствия, анимация расчистки которых уже показана в этой сессии —
 *  чтобы не укатывались повторно при каждом возврате на карту. */
export const clearedSeen = new Set<string>();

