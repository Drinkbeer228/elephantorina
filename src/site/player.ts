import type { Progress } from './store';

/** Картинки, из которых выбирают аватарку (public/avatar). Новое имя надо разрешить и в таблице slon_players. */
export const AVATARS = ['elephant', 'candle', 'chair', 'cat', 'cactus', 'toast', 'cup', 'owl', 'robot', 'fox', 'book', 'cheese', 'alien', 'apple', 'cloud', 'star'] as const;
export type Avatar = (typeof AVATARS)[number];
/** Сохранённое значение может быть прежней, убранной аватаркой: вместо неё — первая из новых. */
export const toAvatar = (a: string | undefined): Avatar => AVATARS.find((x) => x === a) ?? AVATARS[0];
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
