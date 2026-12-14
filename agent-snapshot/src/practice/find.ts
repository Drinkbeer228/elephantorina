/** Игра «Найди азиатского слона»: места укрытия, тексты (только по-русски) и расчёты. Материал — черновик. */
export interface Slot { id: string; x: number; y: number; scale: number; flipX: boolean }

export const FIND = {
  background: 'img/find/savanna-herd.webp',
  target: 'img/find/asian-target.webp',
  /** Высота / ширина панорамы и вырезанного слона. */
  backgroundRatio: 1120 / 1500,
  targetRatio: 756 / 1007,
  /** x, y — середина слона в процентах панорамы; scale — его ширина в долях ширины панорамы. */
  slots: [
    { id: 'water', x: 52, y: 62, scale: 0.09, flipX: false },
    { id: 'front', x: 43.5, y: 85, scale: 0.11, flipX: false },
    { id: 'bushes', x: 81, y: 59, scale: 0.085, flipX: false },
    { id: 'zebras', x: 50, y: 33, scale: 0.075, flipX: false },
    { id: 'rock', x: 31, y: 73, scale: 0.1, flipX: false },
    { id: 'edge', x: 92, y: 66, scale: 0.09, flipX: false },
  ] as Slot[],
};

export const FIND_TEXT = {
  task: 'В стаде спрятался один азиатский слон. Найдите его и нажмите.',
  drawing: 'Стадо слонов в саванне',
  miss: 'Мимо! Ищите маленькое ухо и выпуклую спину.',
  foundTitle: 'Найдено!',
  found: 'Маленькое ухо, выпуклая спина и купол на макушке выдают азиатского слона (Elephas maximus).',
  again: 'Сыграть ещё',
  hint: 'Подсказка',
  zoomIn: 'Приблизить',
  zoomOut: 'Отдалить',
  reset: 'Сброс',
  edit: 'Расстановка: нажмите на панораму, чтобы переставить слона.',
  size: 'Размер',
  flip: 'Отразить',
  add: 'Запомнить место',
  copy: 'Копировать слоты',
  copied: 'Скопировано',
} as const;

export function nextSlot(count: number, previous: number, rnd: () => number = Math.random): number {
  if (count < 2) return 0;
  const i = Math.floor(rnd() * (previous < 0 ? count : count - 1));
  return previous >= 0 && i >= previous ? i + 1 : i;
}

/** Попадание с запасом для пальца: зона в 1,4 раза больше самого слона. */
export function hits(slot: Slot, p: { x: number; y: number }): boolean {
  const halfW = slot.scale * 50 * 1.4;
  const halfH = halfW * (FIND.targetRatio / FIND.backgroundRatio);
  return Math.abs(p.x - slot.x) <= halfW && Math.abs(p.y - slot.y) <= halfH;
}

export const quarter = (s: Slot) => ({ left: s.x < 50 ? 0 : 50, top: s.y < 50 ? 0 : 50 });
