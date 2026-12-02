/** Состояние проверки в том виде, как его показывает сайт. Без зависимостей: используется и в браузере. */
import type { Review } from './types';

export type ShownStatus = 'draft' | 'editorial' | 'expert';

export const shownStatus = (r: Review | undefined): ShownStatus => (!r || r.status !== 'verified' ? 'draft' : r.level === 'expert' ? 'expert' : 'editorial');
