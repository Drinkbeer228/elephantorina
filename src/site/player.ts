import type { Progress } from './store';

/** Позы маскота, из которых выбирают аватарку. */
export const AVATARS = ['hello', 'joy', 'curious', 'congrats', 'surprise', 'thinking'] as const;
export type Avatar = (typeof AVATARS)[number];
export const NAME_MAX = 20;

export interface Player {
  name: string;
  avatar: Avatar;
  /** Секретный ключ своей строки в таблице друзей; появляется при первой отправке. */
  id?: string;
}

export function setPlayer(p: Progress, patch: Partial<Player>): Progress {
  const next: Player = { name: '', avatar: AVATARS[0], ...p.player, ...patch };
  return { ...p, player: { ...next, name: next.name.slice(0, NAME_MAX) } };
}
