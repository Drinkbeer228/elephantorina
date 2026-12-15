# Elephantorina («Слонолинго») — инструкции для агентов

## Роль и границы
Работа строго по поставленной задаче. **ЗАПРЕЩЕНО:**
- самовольно менять тексты, научные факты, числа и формулировки в уже опубликованных уроках (за исключением явно заказанных правок);
- переводить материалы в `verified` (особенно в `expert`) без явной таблицы сверки и команды владельца проекта;
- изменять или удалять существующие ID в `content/`, `content/id-map.json` или нарушать append-only правило `content/id-aliases.json`;
- массово подключать или публиковать 165 черновых уроков «Углублений»;
- запускать старые legacy-скрипты `scripts/content/migrate.ts` и `scripts/content/distribute.ts` (защищены флагом `--confirm-legacy-overwrite`).

---

## Мастерская проекта (`workshop/`)

Главная точка входа — `workshop/00-START-HERE.md`, полный справочник — `workshop/04-handbook/`:
- `workshop/01-lessons/01-ready-notebooklm/` — 14 неинтегрированных черновых пакетов `slonovedenie` («Волна 4»);
- `workshop/01-lessons/02-inbox/` — входящие пакеты NotebookLM и картинки к ним;
- `workshop/01-lessons/03-templates/` — эталонные JSON-шаблоны урока и источника;
- `workshop/01-lessons/04-archive/` — архив обработанных пакетов (`veterinary/`, `slonovedenie/`, новые по датам);
- `workshop/02-library/` — оригинальные PDF (`01-originals/`, **не попадают в `public/`**), карта связей `02-catalog/originals-map.json`, описание статей `content/articles*` и таблицы сверок `04-verification/`;
- `workshop/03-images/` — входящие UI-картинки (`01-inbox/`), отложенные (`02-pending-integration/`), исходные листы персонажей (`03-sources-and-templates/`).

---

## Конвейер добавления уроков из NotebookLM
1. Поместить пакет (и картинки, если есть) в `workshop/01-lessons/02-inbox/`.
2. Прогнать предпросмотр: `npm run workshop:ingest` (без `--apply` на диск ничего не пишет).
3. Если нужен новый курс или раздел — указать `placement` в JSON или CLI-флаги (`--course`, `--unit`, `--after`, `--end`, `--create-unit`, `--create-course`, `--biome savanna|jungle`).
4. Применить: `npm run workshop:ingest -- --apply`.
   - Принудительно оставляет все новые уроки, упражнения, термины и переводы в статусе **`draft`**;
   - Автоматически регистрирует новый курс в `content/course-registry.json` (без правки React-компонентов);
   - Вычисляет `src_hash` для переводов с `src_hash: null`;
   - Копирует картинки урока/сортировки в `public/img/<course-slug>/<lesson-slug>/`;
   - Переносит пакеты в `workshop/01-lessons/04-archive/<course-slug>/<YYYY-MM-DD>/`;
   - Пересобирает `public/content/`.
5. Любой `source_id` должен существовать в `content/sources.json` до `--apply`.

## Интеграция UI-изображений (`workshop/03-images/01-inbox/`)
- Картинки, не входящие в JSON урока (сцены биомов, шапки, тренажёры, обложки), кладутся в `workshop/03-images/01-inbox/`.
- Агент оптимизирует их, переносит в `public/img/...` или `public/assets/...`, подключает в `src/site/*.tsx` / `site.css` и проверяет в браузере (или откладывает в `02-pending-integration/`).

---

## Текущее состояние данных и проверок
- **Опубликованные курсы (`public/content/`):** `crs:slonovedenie` (73 урока, биом `savanna`) и `crs:veterinary` (20 уроков, биом `jungle`) — всего **93 урока** и **582 показанных упражнения**.
- **Скрытые курсы «Углубления»:** 10 курсов, **165 уроков** в статусе `draft` (скрываются `buildSiteData`, не трогать без отдельной задачи).
- Обязательные проверки после изменений:
  ```bash
  npm run typecheck && npm run content:check && npm run content:site && npm run workshop:library-check && npm test && npm run build
  ```
- Если правился перевод вручную — сбросить `src_hash: null` у изменённой записи и выполнить `npx tsx scripts/content/i18n-stamp.ts`.
