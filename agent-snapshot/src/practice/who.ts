/** Игра «Кто это?»: вид слона по рисунку. Объяснения опираются на признаки из уроков 1.1; материал — черновик. */
export const WHO_SPECIES = ['Африканский саванный', 'Африканский лесной', 'Азиатский'] as const;

export interface WhoRound { image: string; answer: 0 | 1 | 2; why: string }

export const WHO_ROUNDS: WhoRound[] = [
  { image: 'img/practice/savanna-side.jpg', answer: 0, why: 'Крупное ухо закрывает плечо, спина вогнутая, выше всего — плечи.' },
  { image: 'img/practice/savanna-front.jpg', answer: 0, why: 'Очень большие уши: такие у саванного слона.' },
  { image: 'img/practice/savanna-no-tusks.jpg', answer: 0, why: 'Бивней нет, но это не делает слона азиатским: уши крупные, спина вогнутая. Африканские слоны без бивней тоже встречаются.' },
  { image: 'img/slonovedenie/savanna-head.jpg', answer: 0, why: 'Огромные уши и изогнутые бивни.' },
  { image: 'img/practice/forest-side.jpg', answer: 1, why: 'Уши меньше и круглее, спина почти прямая, бивни тонкие и смотрят вниз.' },
  { image: 'img/slonovedenie/forest-head.jpg', answer: 1, why: 'Округлое ухо и тонкие прямые бивни, направленные вниз.' },
  { image: 'img/practice/asian-female.jpg', answer: 2, why: 'Маленькое ухо, выпуклая спина, выше всего — голова. Бивней у азиатской самки нет.' },
  { image: 'img/slonovedenie/asian-side.jpg', answer: 2, why: 'Маленькое ухо и выпуклая спина.' },
];

/** Раунды в случайном порядке. */
export function shuffled<T>(items: readonly T[], rnd: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export const WHO_ALT = 'Рисунок слона';
export const whoVerdict = (right: boolean, answer: WhoRound['answer']): string => (right ? 'Верно.' : `Это ${WHO_SPECIES[answer].toLowerCase()} слон.`);
