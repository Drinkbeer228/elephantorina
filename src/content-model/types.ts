/**
 * Общая схема учебного содержимого Слонолинго: `slonolingo.content/1`.
 *
 * Сущности: Источник → (много-ко-многим) → Курс → Раздел → Урок → Упражнение; Термин — отдельная карточка.
 * Содержимое ничего не знает про доступ: ни про допуски игры, ни про открытие книг. Это решает платформа
 * (см. `docs/content-model.md`). Поэтому лишних полей в данных быть не должно: проверка отвергает неизвестные ключи.
 */

export const SCHEMA_VERSION = 'slonolingo.content/1';

/** Состояние проверки. В публикуемую сборку попадает только `verified`. */
export type ReviewStatus = 'draft' | 'verified';

/**
 * Уровень проверки (обязателен для `verified`):
 *  - `editorial` — редакционная сверка: разработчик сопоставил утверждения с указанными источниками.
 *    Это не независимая рецензия и не гарантия научной точности.
 *  - `expert` — независимая экспертная рецензия специалиста по теме (имя и заметки обязательны).
 */
export type ReviewLevel = 'editorial' | 'expert';

export interface Review {
  status: ReviewStatus;
  level?: ReviewLevel;
  /** Кто и когда проверил утверждения по источникам (обязательно для `verified`). */
  reviewer?: string;
  reviewed_at?: string; // YYYY-MM-DD
  notes?: string;
}

/** Откуда пошёл материал (для переноса и отчётов). */
export interface Origin {
  kind: 'topic-file' | 'legacy-course' | 'legacy-quiz';
  ref: string;
}

/** Происхождение материала урока (для дисклеймера на сайте; обязательно для опубликованных уроков). */
export type LessonOrigin = 'notebooklm' | 'legacy';

/** Ссылка на источник. `verified` — человек сверил именно это утверждение с этим источником. */
export interface SourceRef {
  source_id: string;
  /** Глава или раздел источника. */
  section?: string;
  /** Якорь главы (`h` из каталога библиотеки). */
  anchor?: string;
  /** Литература, на которую ссылается разбор («Источники: …»). Не проверена, пока `verified: false`. */
  citation_text?: string;
  /** На чём сверено: полный текст, аннотация, текст оценки или пресс-релиз. */
  basis?: 'full_text' | 'abstract' | 'assessment' | 'press_release';
  /** Что именно подтверждено и где (своими словами). Обязательно для `verified: true`. */
  evidence_note?: string;
  verified: boolean;
}

export type SourceKind = 'article' | 'book' | 'guideline' | 'paper' | 'report' | 'video' | 'own_notes';
export type Rights = 'unknown' | 'open' | 'link_only' | 'own_notes_only';

export interface Source {
  id: string; // src:…
  kind: SourceKind;
  title: string;
  authors?: string[];
  year?: number;
  doi?: string;
  isbn?: string;
  url?: string;
  /** Что можно использовать: свободный текст, только ссылку или только собственные конспекты. */
  rights: Rights;
  /** Для статей библиотеки — id книги каталога (`anatomy/…`). */
  library_book_id?: string;
  /** Проверены ли выходные данные источника (автор, год, DOI). */
  bibliography_status: 'unverified' | 'verified';
  /** Готовая запись для списка литературы. */
  citation?: string;
  /** Чем и когда проверены выходные данные (для `verified`). */
  checked_via?: string;
  checked_at?: string; // YYYY-MM-DD
  discipline?: string;
}

interface Base {
  id: string;
  /** Прежние id: по ним хранился прогресс. Полная таблица — `content/id-map.json`. */
  legacy_ids: string[];
  source_refs: SourceRef[];
  concept_ids?: string[];
  /** Черновики старого банка, которые это задание заменяет (оно написано заново по источникам). */
  replaces?: string[];
  review: Review;
  origin: Origin;
}

export interface SingleChoice extends Base {
  type: 'single_choice';
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
  /** Разбор каждого варианта (той же длины, что `options`). */
  option_notes?: (string | null)[];
}

export interface CaseOption {
  text: string;
  correct: boolean;
  feedback: string;
}

export interface CaseDecision extends Base {
  type: 'case_decision';
  title: string;
  subject?: { name: string; age?: number; role?: string };
  situation: string;
  options: CaseOption[];
}

export interface SortCategory {
  id: string;
  label: string;
}

export interface SortCardImage {
  /** Путь к иллюстрации внутри `public/`. */
  file: string;
  /** Описание изображения для атрибута `alt`. */
  alt: string;
}

export interface SortCard {
  id: string;
  text: string;
  /** id правильной категории из `categories`. */
  category_id: string;
  /** Объяснение правильного отнесения карточки. */
  feedback: string;
  /** Необязательная иллюстрация карточки (если нет — интерфейс показывает нейтральную заглушку). */
  image?: SortCardImage;
  /** Авторская заметка для будущей иллюстрации; пользователю в упражнении не показывается. */
  image_brief?: string;
}

export interface SortExercise extends Base {
  type: 'sort';
  prompt: string;
  categories: SortCategory[];
  cards: SortCard[];
  /** Общее необязательное пояснение к упражнению. */
  explanation?: string;
}

export type Exercise = SingleChoice | CaseDecision | SortExercise;
export type ExerciseType = Exercise['type'];

export interface Term extends Base {
  term: string;
  definition: string;
}

export interface IntroCard {
  heading: string;
  /** Текст в простой разметке: абзацы, `###` заголовки, списки, таблицы, `**жирный**`, `*курсив*`. */
  body: string;
  /** Рисунки под текстом: путь внутри `public/` и подпись. */
  images?: { file: string; caption: string }[];
  /** Авторская заметка для будущей иллюстрации; пользователю не показывается. */
  image_brief?: string;
  /** id шага теории старого курса, из которого карточка перенесена. */
  legacy_id?: string;
}

/** Где в карточках урока сказано то, что нужно для правильного ответа. Цитата дословная (см. `taught.ts`). */
export interface TaughtRef {
  /** Номер карточки в `intro_cards`, с нуля. */
  card: number;
  quote: string;
  /** Для упражнений из нескольких независимых карточек (`sort`): id карточки из `cards`. */
  card_id?: string;
}

export interface Lesson {
  id: string; // lsn:…
  title: string;
  /** Название создано раскладкой, а не взято из материала («Вопросы 1–4», «Термины»): сайт показывает его на языке интерфейса. */
  auto_title?: { kind: 'questions'; from: number; to: number } | { kind: 'terms' };
  /** Состояние проверки карточек и урока в целом; без поля действует состояние курса. */
  review?: Review;
  /** Происхождение материала: "notebooklm" | "legacy" (обязательно для опубликованных уроков; в скрытых черновиках также допускается объект Origin). */
  origin?: LessonOrigin | Origin;
  /** Уроки старого курса, из которых собран этот урок. */
  legacy_lesson_ids?: string[];
  intro_cards?: IntroCard[];
  /** Источники вводных карточек (обязательны, если карточки есть). */
  source_ids?: string[];
  exercise_ids: string[];
  /**
   * Подтверждение «этому учили в уроке»: id задания → места в карточках. В тест на сайте идут только задания
   * с подтверждением. Остальные остаются в `exercise_ids`, пока для них не появится карточка.
   */
  exercise_support?: Record<string, TaughtRef[]>;
  /** Показывать карточки вперемежку с заданиями: перед заданием — карточки до той, на которой держится ответ. */
  interleave?: boolean;
  term_ids?: string[];
}

export interface Unit {
  id: string; // unit:…
  title: string;
  /** id книги каталога, если раздел собран по одной книге. */
  library_book_id?: string;
  /** Научные источники и статьи библиотеки, привязанные к этому разделу/уровню. */
  source_ids?: string[];
  lessons: Lesson[];
}

export interface CourseSourceLink {
  source_id: string;
  /** Основной источник курса или дополнительный. Правило открытия курса — не здесь. */
  role: 'required' | 'supporting';
}

export interface Course {
  id: string; // crs:…
  title: string;
  subtitle?: string;
  discipline?: string;
  level: 'beginner' | 'intermediate' | 'advanced' | 'clinical';
  order?: number;
  theme?: import('./pathLayout').SectionTheme;
  sources: CourseSourceLink[];
  units: Unit[];
  review: Review;
}

/** Один файл банка: упражнения и термины одной статьи (или «без книги»). */
export interface BankFile {
  schema: typeof SCHEMA_VERSION;
  /** id источника-статьи; у файла «без книги» его нет. */
  source_id?: string;
  exercises: Exercise[];
  terms: Term[];
}

export interface SourcesFile {
  schema: typeof SCHEMA_VERSION;
  sources: Source[];
}

export interface CoursesFile {
  schema: typeof SCHEMA_VERSION;
  courses: Course[];
}

export type IdMapKind = 'question' | 'term' | 'term_question';

export interface IdMapEntry {
  legacy_id: string;
  new_id: string;
  kind: IdMapKind;
  /** id книги каталога, если известна. */
  book?: string;
}

export interface IdMapFile {
  schema: typeof SCHEMA_VERSION;
  entries: IdMapEntry[];
}

/** Всё содержимое, прочитанное с диска. */
export interface ContentSet {
  /** Переводы: файлы `content/i18n/<язык>/*.json`; путь — для сообщений об ошибках. */
  translations?: { path: string; file: import('./i18n').TranslationFile }[];
  sources: Source[];
  banks: { path: string; file: BankFile }[];
  courses: Course[];
  idMap: IdMapEntry[];
  /** Карта совместимости id (`content/id-aliases.json`): записи delete закрывают «висящие» цели id-map. */
  aliases?: { from: string; to: string | string[] | null; kind: string; type: string }[];
  /** Единый реестр курсов, порядка показа и биомов (`content/course-registry.json`). */
  courseRegistry?: import('./courseRegistry').CourseRegistryFile;
}
