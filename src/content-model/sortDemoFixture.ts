/**
 * Демо-фикстура упражнения `sort` по теме «Как отличить три вида слонов».
 *
 * Научное содержание (4 вводные карточки, 3 категории, 8 карточек Sort, объяснения,
 * подтверждающие цитаты и `image_brief`) взято строго из приложенного материала NotebookLM
 * без дописывания фактов и без изменения опубликованных курсов.
 */
import { shownStatus } from './status';
import { taughtExercises } from './taught';
import type { Manifest, SiteCourse, SiteLesson } from './siteData';
import {
  SCHEMA_VERSION,
  type ContentSet,
  type IntroCard,
  type Lesson,
  type SortExercise,
  type Source,
} from './types';

export const SORT_DEMO_COURSE_ID = 'crs:demo-sort';
export const SORT_DEMO_COURSE_SLUG = 'demo-sort';
export const SORT_DEMO_UNIT_ID = 'unit:demo-sort-1';
export const SORT_DEMO_LESSON_ID = 'lsn:demo-sort-three-species';
export const SORT_DEMO_EXERCISE_ID = 'ex:demo-sort-three-species';

export const SORT_DEMO_SOURCES: Source[] = [
  {
    id: 'src:demo/fowler-mikota-2006',
    kind: 'book',
    title: 'Fowler & Mikota — Biology, Medicine, and Surgery of Elephants (2006)',
    year: 2006,
    rights: 'link_only',
    bibliography_status: 'unverified',
  },
  {
    id: 'src:demo/eaza-guidelines',
    kind: 'guideline',
    title: 'EAZA Best Practice Guidelines for Elephants',
    rights: 'link_only',
    bibliography_status: 'unverified',
  },
  {
    id: 'src:demo/elephant-husbandry-guide',
    kind: 'guideline',
    title: 'Elephant Husbandry Resource Guide',
    rights: 'link_only',
    bibliography_status: 'unverified',
  },
  {
    id: 'src:demo/mammals-of-africa-1',
    kind: 'book',
    title: 'Mammals of Africa, Vol. I — Proboscidea',
    rights: 'link_only',
    bibliography_status: 'unverified',
  },
  {
    id: 'src:demo/african-proboscidea-2023',
    kind: 'book',
    title: 'Evolution and Fossil Record of African Proboscidea (2023)',
    year: 2023,
    rights: 'link_only',
    bibliography_status: 'unverified',
  },
];

export const SORT_DEMO_INTRO_CARDS: IntroCard[] = [
  {
    heading: 'Три вида слонов: ареал и размеры',
    body: 'Сегодня на Земле живут три вида слонов. Африканский саванный слон (*Loxodonta africana*) — самый крупный: его высота в холке достигает 3–4 м, а масса — 4 000–7 000 кг; он населяет саванны и травянистые равнины Восточной и Южной Африки. Африканский лесной слон (*Loxodonta cyclotis*) заметно меньше (высота 2–3 м, масса 2 000–4 500 кг) и живёт в тропических лесах Центральной и Западной Африки. Азиатский слон (*Elephas maximus*) имеет высоту 2–3,5 м при массе 2 000–5 500 кг и обитает в лесах Южной и Юго-Восточной Азии.',
    image_brief: 'Три силуэта слонов в одном масштабе на нейтральном фоне слева направо: самый высокий и массивный саванный, более компактный лесной и средний по росту азиатский (без подписей).',
  },
  {
    heading: 'Голова, спина и кончик хобота',
    body: 'У азиатского слона на макушке заметны два выраженных бугра, лоб слегка вогнут, а спина выпуклая или ровная — поэтому самой высокой точкой тела служит макушка головы. Кроме того, на кончике хобота у азиатского слона есть только один хватательный вырост («палец») на верхнем крае. У обоих африканских видов (*Loxodonta*) голова образует один общий округлый купол без парных бугров, спина вогнутая (седловидная) с высшей точкой на плечах, а на кончике хобота расположены два выроста — сверху и снизу.',
    image_brief: 'Сравнительная схема без текста: слева — силуэт африканского слона с одним куполом головы, прогнутой спиной и двумя выростами на кончике хобота; справа — силуэт азиатского слона с двумя буграми на макушке, дугообразной спиной и одним верхним выростом на хоботе.',
  },
  {
    heading: 'Уши как главный ориентир',
    body: 'По форме и размеру ушей различаются все три вида. У африканского саванного слона уши самые крупные, треугольной или трапециевидной формы, и в спокойном положении они опускаются ниже линии шеи. У африканского лесного слона уши более округлые (отсюда его латинское название *cyclotis*), меньше по размеру и обычно не опускаются ниже линии шеи. У азиатского слона уши самые маленькие: они не превышают высоту шеи, а их верхний край загибается наружу (у африканских — внутрь).',
    image_brief: 'Три портрета головы и плеч слонов в профиль: саванный слон с огромным треугольным ухом ниже линии шеи, лесной слон с более округлым ухом в границах шеи и азиатский слон с маленьким прямоугольным ухом и отогнутой наружу верхней кромкой.',
  },
  {
    heading: 'Бивни и пятна депигментации',
    body: 'Форма и наличие бивней помогают уточнить вид. У африканского саванного слона бивни толстые, заметно изогнуты вперёд и наружу и встречаются у обоих полов. У африканского лесного слона бивни более тонкие, прямые и направлены вниз. У азиатского слона крупные бивни обычно носят только самцы, тогда как у самок бивни рудиментарны (почти не видны из-под губы) или отсутствуют. Ещё один признак только азиатских слонов — светлые пятна депигментации на коже головы, ушей и хобота.',
    image_brief: 'Детальные иллюстрации голов без подписей: толстые изогнутые вперёд бивни, тонкие прямые бивни вниз, самка без видимых бивней со светлыми розоватыми пятнами на лбу, ушах и основании хобота.',
  },
];

export const SORT_DEMO_EXERCISE: SortExercise = {
  id: SORT_DEMO_EXERCISE_ID,
  legacy_ids: [],
  type: 'sort',
  prompt: 'Распределите карточки по трём видам слонов.',
  categories: [
    { id: 'savanna', label: 'Африканский саванный слон' },
    { id: 'forest', label: 'Африканский лесной слон' },
    { id: 'asian', label: 'Азиатский слон' },
  ],
  cards: [
    {
      id: 'c1',
      text: 'Крупнейший слон (высота в холке 3–4 м, масса 4 000–7 000 кг), живущий в саваннах Восточной и Южной Африки.',
      category_id: 'savanna',
      feedback: 'Именно саванный слон — самый крупный среди современных слонов, и его основной ареал — открытые саванны Восточной и Южной Африки.',
      image_brief: 'Силуэт очень крупного слона на фоне открытой африканской саванны с редкими акациями.',
    },
    {
      id: 'c2',
      text: 'Компактный африканский слон (высота 2–3 м), обитающий в тропических лесах Центральной и Западной Африки.',
      category_id: 'forest',
      feedback: 'В отличие от саванного, лесной слон меньше по размерам (2–3 м) и населяет густые леса Центральной и Западной Африки.',
      image_brief: 'Невысокий слон, идущий через густой тёмно-зелёный тропический лес.',
    },
    {
      id: 'c3',
      text: 'Два выраженных бугра на макушке, слегка вогнутый лоб и выпуклая или ровная спина.',
      category_id: 'asian',
      feedback: 'Парные бугры на темени и выпуклая или прямая спина (с высшей точкой на голове) характерны только для азиатского слона.',
      image_brief: 'Профиль и полуанфас слона с чётко видимой дугообразной спиной и двумя буграми на темени.',
    },
    {
      id: 'c4',
      text: 'На кончике хобота расположен только один хватательный вырост («палец») на верхнем крае.',
      category_id: 'asian',
      feedback: 'Один верхний «палец» на кончике хобота отличает азиатского слона от обоих африканских видов, у которых таких выростов два.',
      image_brief: 'Крупный план кончика хобота в профиль: отчётливо виден один верхний пальцевидный вырост и ровная нижняя кромка.',
    },
    {
      id: 'c5',
      text: 'Самые крупные уши треугольной (трапециевидной) формы, опускающиеся ниже линии шеи.',
      category_id: 'savanna',
      feedback: 'Огромные треугольные (трапециевидные) уши, заходящие ниже линии шеи, — отличительный признак африканского саванного слона.',
      image_brief: 'Вид слона сбоку-спереди с акцентом на огромное треугольное ухо, прикрывающее шею и опускающееся ниже её контура.',
    },
    {
      id: 'c6',
      text: 'Более округлые по форме уши, которые меньше по размеру и не опускаются ниже линии шеи.',
      category_id: 'forest',
      feedback: 'Округлые уши, не выходящие за нижнюю линию шеи, отражены даже в видовом названии лесного слона *cyclotis*.',
      image_brief: 'Профиль головы слона с аккуратным округлым ухом, край которого остаётся в пределах контура шеи.',
    },
    {
      id: 'c7',
      text: 'Толстые бивни, изогнутые вперёд и наружу, которые могут расти как у самцов, так и у самок.',
      category_id: 'savanna',
      feedback: 'Толстые, изогнутые вперёд и наружу бивни у обоих полов отличают саванного слона от лесного (с прямыми тонкими бивнями вниз) и от азиатского (где самки обычно без крупных бивней).',
      image_brief: 'Крупный план головы слона в три четверти с толстыми белыми бивнями, плавно изогнутыми вперёд и в стороны.',
    },
    {
      id: 'c8',
      text: 'Тонкие и прямые бивни, направленные прямо вниз.',
      category_id: 'forest',
      feedback: 'Прямые, тонкие и направленные вниз бивни — характерный внешний признак африканского лесного слона.',
      image_brief: 'Портрет слона сбоку и спереди с двумя узкими, почти прямыми бивнями, направленными вертикально вниз вдоль хобота.',
    },
  ],
  source_refs: [
    {
      source_id: 'src:demo/fowler-mikota-2006',
      section: 'гл. 1, с. 6–7, табл. 1.2, 1.3; гл. 22',
      citation_text: 'Fowler & Mikota (2006), гл. 1, с. 6–7, табл. 1.2, 1.3; гл. 22',
      verified: false,
    },
    {
      source_id: 'src:demo/eaza-guidelines',
      section: 'разд. 1.2 Morphology, рис. 21, с. 76',
      citation_text: 'EAZA Best Practice Guidelines for Elephants, разд. 1.2 Morphology',
      verified: false,
    },
    {
      source_id: 'src:demo/mammals-of-africa-1',
      section: 'глава Proboscidea, табл. 7',
      citation_text: 'Mammals of Africa, Vol. I, глава Proboscidea, табл. 7',
      verified: false,
    },
    {
      source_id: 'src:demo/african-proboscidea-2023',
      section: 'гл. 7',
      citation_text: 'Evolution and Fossil Record of African Proboscidea (2023), гл. 7',
      verified: false,
    },
  ],
  review: { status: 'draft' },
  origin: { kind: 'topic-file', ref: 'demo-sort/three-species' },
};

export const SORT_DEMO_LESSON: Lesson = {
  id: SORT_DEMO_LESSON_ID,
  title: 'Как отличить три вида слонов',
  review: { status: 'draft' },
  intro_cards: SORT_DEMO_INTRO_CARDS,
  source_ids: SORT_DEMO_SOURCES.map((s) => s.id),
  exercise_ids: [SORT_DEMO_EXERCISE_ID],
  exercise_support: {
    [SORT_DEMO_EXERCISE_ID]: [
      {
        card_id: 'c1',
        card: 0,
        quote: 'Африканский саванный слон (*Loxodonta africana*) — самый крупный: его высота в холке достигает 3–4 м, а масса — 4 000–7 000 кг; он населяет саванны и травянистые равнины Восточной и Южной Африки.',
      },
      {
        card_id: 'c2',
        card: 0,
        quote: 'Африканский лесной слон (*Loxodonta cyclotis*) заметно меньше (высота 2–3 м, масса 2 000–4 500 кг) и живёт в тропических лесах Центральной и Западной Африки.',
      },
      {
        card_id: 'c3',
        card: 1,
        quote: 'У азиатского слона на макушке заметны два выраженных бугра, лоб слегка вогнут, а спина выпуклая или ровная — поэтому самой высокой точкой тела служит макушка головы.',
      },
      {
        card_id: 'c4',
        card: 1,
        quote: 'на кончике хобота у азиатского слона есть только один хватательный вырост («палец») на верхнем крае.',
      },
      {
        card_id: 'c5',
        card: 2,
        quote: 'У африканского саванного слона уши самые крупные, треугольной или трапециевидной формы, и в спокойном положении они опускаются ниже линии шеи.',
      },
      {
        card_id: 'c6',
        card: 2,
        quote: 'У африканского лесного слона уши более округлые (отсюда его латинское название *cyclotis*), меньше по размеру и обычно не опускаются ниже линии шеи.',
      },
      {
        card_id: 'c7',
        card: 3,
        quote: 'У африканского саванного слона бивни толстые, заметно изогнуты вперёд и наружу и встречаются у обоих полов.',
      },
      {
        card_id: 'c8',
        card: 3,
        quote: 'У африканского лесного слона бивни более тонкие, прямые и направлены вниз.',
      },
    ],
  },
};

export const SORT_DEMO_CONTENT_SET: ContentSet = {
  sources: SORT_DEMO_SOURCES,
  banks: [
    {
      path: 'demo/sort-three-species.json',
      file: {
        schema: SCHEMA_VERSION,
        exercises: [SORT_DEMO_EXERCISE],
        terms: [],
      },
    },
  ],
  courses: [
    {
      id: SORT_DEMO_COURSE_ID,
      title: 'Демо-урок: Sort',
      subtitle: 'Как отличить три вида слонов',
      level: 'beginner',
      sources: SORT_DEMO_SOURCES.map((s) => ({ source_id: s.id, role: 'supporting' as const })),
      review: { status: 'draft' },
      units: [
        {
          id: SORT_DEMO_UNIT_ID,
          title: 'Три вида слонов',
          lessons: [SORT_DEMO_LESSON],
        },
      ],
    },
  ],
  idMap: [],
};

/** Собирает структуры SiteCourse/SiteLesson/Manifest для запуска демо-урока в стандартном движке `LessonPage`. */
export function buildSortDemoRuntime(): { course: SiteCourse; lesson: SiteLesson; unitId: string; manifest: Manifest } {
  const exById = new Map([[SORT_DEMO_EXERCISE.id, SORT_DEMO_EXERCISE]]);
  const exercises = taughtExercises(SORT_DEMO_LESSON, exById);
  const review = SORT_DEMO_LESSON.review ?? { status: 'draft' as const };
  const status = shownStatus(review);
  const lesson: SiteLesson = {
    id: SORT_DEMO_LESSON.id,
    title: SORT_DEMO_LESSON.title,
    status,
    review,
    cards: SORT_DEMO_INTRO_CARDS,
    source_ids: SORT_DEMO_LESSON.source_ids ?? [],
    legacy_lesson_ids: [],
    exercises,
    terms: [],
  };
  const course: SiteCourse = {
    id: SORT_DEMO_COURSE_ID,
    slug: SORT_DEMO_COURSE_SLUG,
    title: 'Демо-урок: Sort',
    subtitle: 'Как отличить три вида слонов',
    level: 'beginner',
    biome: 'savanna',
    status,
    review,
    sources: SORT_DEMO_SOURCES.map((s) => ({ source_id: s.id, role: 'supporting' as const })),
    units: [
      {
        id: SORT_DEMO_UNIT_ID,
        title: 'Три вида слонов',
        source_ids: [],
        lessons: [lesson],
      },
    ],
  };
  const manifest: Manifest = {
    schema: 'slonolingo.site/1',
    version: 'demo-sort',
    courses: [],
    sources: SORT_DEMO_SOURCES.map((s) => ({
      ...s,
      used_in: [{ course: SORT_DEMO_COURSE_ID, unit: SORT_DEMO_UNIT_ID, lesson: SORT_DEMO_LESSON_ID, lessonTitle: SORT_DEMO_LESSON.title }],
    })),
    stats: {
      courses: 1,
      units: 1,
      lessons: 1,
      exercises: { draft: exercises.length, editorial: 0, expert: 0 },
      terms: { draft: 0, editorial: 0, expert: 0 },
      cards: SORT_DEMO_INTRO_CARDS.length,
      sources: SORT_DEMO_SOURCES.length,
      withheld: 0,
    },
    legacyBooks: {},
  };
  return { course, lesson, unitId: SORT_DEMO_UNIT_ID, manifest };
}
