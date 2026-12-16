# Форматы файлов NotebookLM и схема пакета

Универсальный импортёр (`npm run workshop:ingest`) принимает JSON-пакеты одного урока. Базовая схема данных — `slonolingo.content/1` (`src/content-model/types.ts`).

## 1. Верхнеуровневая структура пакета

```json
{
  "placement": { ... },
  "lesson": { ... },
  "exercises": [ ... ],
  "terms": [ ... ],
  "translations": [ ... ]
}
```

- `placement` *(необязательно)* — куда вставить урок. Старые пакеты без `placement` тоже принимаются (место указывается флагами CLI).
- `lesson` *(обязательно)* — объект урока `lsn:...`.
- `exercises` *(обязательно, может быть пустым массивом только если есть `terms`)* — задания урока.
- `terms` *(необязательно)* — карточки-термины `tm:...` для глоссария.
- `translations` *(необязательно, но рекомендуется)* — переводы EN для урока, упражнений, терминов (и при создании нового курса/раздела — их названий).

Готовый минимальный файл для копирования лежит в `workshop/01-lessons/03-templates/lesson-package.template.json`.

---

## 2. Блок `placement` (куда положить урок)

### Вариант А: добавить в существующий курс и раздел
```json
"placement": {
  "course_id": "crs:slonovedenie",
  "unit_id": "unit:slon-6",
  "after_lesson_id": "lsn:slon-6-4"
}
```
Чтобы вставить в самый конец раздела, вместо `after_lesson_id` укажите `"position": "end"`.

### Вариант Б: создать новый раздел (или новый курс) прямо из пакета
```json
"placement": {
  "course_id": "crs:ecology",
  "unit_id": "unit:eco-1",
  "position": "end",
  "create_unit_title": "Ключевая роль в экосистемах",
  "create_unit_title_en": "Keystone Ecosystem Engineering",
  "create_course": {
    "title": "Экология и Среда обитания",
    "title_en": "Ecology & Habitat",
    "biome": "savanna",
    "level": "intermediate"
  }
}
```
- `create_course` нужен только если такого `course_id` ещё нет в проекте и в `content/course-registry.json`.
- `biome` может быть `"savanna"` или `"jungle"`.
- `unit_source_ids` *(необязательно)* — массив `src:...` ID, который привязывает научные публикации и подготовленные статьи к разделу `unit_id` (для блока «Научная библиотека» внутри уровня). То же можно передать из CLI флагом `--unit-source <src:...>`.
- Запрещён импорт в служебный `crs:unassigned` (`allow_ingest: false`).

---

## 3. Урок (`lesson`) и правило «чему учили» (`exercise_support`)

Ключевые поля `lesson`:
- `id`: `"lsn:<префикс>-..."` (уникальный).
- `title`: понятное ученику название.
- `interleave`: `true` (включает чередование карточки и вопросов по ней).
- `review`: обязательно `{ "status": "draft", ... }` (при импорте всегда переводится в `draft`).
- `intro_cards`: массив `{ "heading", "body", "images"?: [{ "file", "caption" }], "image_brief"?: "..." }`.
- `source_ids`: все ID источников из `content/sources.json`, на которых основаны карточки.
- `exercise_ids`: точный список ID из `exercises` (именно в том порядке, в котором задания должны идти в уроке).
- `exercise_support`: **критическое правило проекта (`src/content-model/taught.ts`)**.

Для каждого `ex:...` нужно указать хотя бы одну опору `{ "card": <номер с 0>, "quote": "<дословная цитата>" }`:
1. Цитата должна встречаться **дословно** в `heading` или `body` указанной карточки (с учётом типографических тире и пробелов).
2. Длина цитаты — не менее **20 символов**.
3. **Все числа**, фигурирующие в правильном ответе задания, должны присутствовать в привязанных цитатах.
4. Для задания `sort` рекомендуется указывать `"card_id": "<id карточки>"` для каждой сортируемой карточки.

---

## 4. Типы упражнений (`exercises[]`)

У каждого упражнения обязательны поля: `id`, `legacy_ids` (`[]`), `source_refs` (`verified: false` у нового черновика), `review` (`status: "draft"`), `origin` (`{ "kind": "topic-file", "ref": "..." }`), `type`.

1. **`single_choice`**:
   - `prompt`, `options` (3–5 вариантов, без повторов; правильный ответ не должен быть длиннее самого длинного неверного > чем в 1.3 раза), `correct_index` (0..N-1), `explanation`, `option_notes` (массив длины `options`, у правильного `null`, у неверных — короткое пояснение, почему вариант неверен).
2. **`case_decision`**:
   - `title`, `subject` *(необязательно `{ name, age?, role? }`)*, `situation`, `options`: массив `{ text, correct: boolean, feedback }`.
3. **`sort`**:
   - `prompt`, `categories`: массив `{ id, label }`, `cards`: массив `{ id, text, category_id, feedback, image?: { file, alt }, image_brief? }`, `explanation?`.

---

## 5. Источники в `content/sources.json`

Любой `source_id`, на который ссылаются `lesson.source_ids` или `exercise.source_refs[].source_id`, **должен существовать** в `content/sources.json` до применения `--apply`.
Если нового источника ещё нет в каталоге — сначала добавьте его карточку в `content/sources.json` (по шаблону `workshop/01-lessons/03-templates/source-card.template.json`), и только затем запускайте импорт урока.
При успешном импорте недостающие ссылки на источники урока автоматически добавляются в `course.sources` с ролью `"required"`, а источники из `placement.unit_source_ids` (или `--unit-source`) — в `unit.source_ids` раздела. Если раздел ещё не привязан к источникам, на уровне показывается пустое состояние «Материалы для этого уровня пока не назначены».

---

## 6. Переводы (`translations[]`)

Формат записи — `TranslationEntry` (`src/content-model/i18n.ts`):
- `id`: ID переводимой сущности (`crs:...`, `unit:...`, `lsn:...`, `ex:...`, `tm:...`).
- `src_hash`: у новых пакетов ставьте `null` — при `workshop:ingest` хеш русского текста вычислится автоматически (по стандарту `scripts/content/i18n-stamp.ts`).
- `review`: `{ "status": "draft" }`.
- `text`:
  - для курса/раздела/термина: `{ "kind": "course" | "unit", "title", "subtitle"? }` или `{ "kind": "term", "term", "definition" }`;
  - для урока: `{ "kind": "lesson", "title", "cards"?: [{ "heading", "body" }] }`;
  - для упражнений: `{ "kind": "choice" | "case" | "sort", ... }` с тем же числом и порядком вариантов/карточек, что в русском оригинале.
