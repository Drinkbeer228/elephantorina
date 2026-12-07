import type { Progress } from './store';

/** Картинки, из которых выбирают аватарку (public/avatar). Новое имя надо разрешить и в таблице slon_players. */
export const AVATARS = ['elephant', 'candle', 'chair', 'cat', 'cactus', 'toast', 'cup', 'owl', 'robot', 'fox', 'book', 'cheese', 'alien', 'apple', 'cloud', 'star'] as const;
/** Прежние аватарки — позы маскота: выбрать их больше нельзя, но у тех, кто выбрал раньше, они остаются. */
export const OLD_AVATARS = ['hello', 'joy', 'curious', 'congrats', 'surprise', 'thinking'] as const;
export type Avatar = (typeof AVATARS)[number] | (typeof OLD_AVATARS)[number];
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
