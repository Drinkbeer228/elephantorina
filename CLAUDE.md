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
   - При необходимости регистрирует новый курс в `content/course-registry.json` (при работе с `content/path/` файл опционален и сейчас отсутствует; `scripts/content/lib.ts` читает его только если он есть);
   - Вычисляет `src_hash` для переводов с `src_hash: null`;
   - Копирует картинки урока/сортировки в `public/img/<course-slug>/<lesson-slug>/`;
   - Переносит пакеты в `workshop/01-lessons/04-archive/<course-slug>/<YYYY-MM-DD>/`;
   - Пересобирает `public/content/`.
5. Любой `source_id` должен существовать в `content/sources.json` до `--apply`.

## Интеграция UI-изображений (`workshop/03-images/01-inbox/`)
- Картинки, не входящие в JSON урока (сцены биомов, шапки, тренажёры, обложки), кладутся в `workshop/03-images/01-inbox/`.
- Агент оптимизирует их, переносит в `public/img/...` или `public/assets/...`, подключает в `src/site/*.tsx` / `site.css` и проверяет в браузере (или откладывает в `02-pending-integration/`).

---

## Архитектура слоёв маршрута (`src/site/`)
- **Загрузка и кэш (`data.ts`):** единый кэш `manifestPromise` + `cache` по URL с `?v=<manifest.version>`. `Path.tsx` использует `loadManifestCourses()` и `loadCourseOverlays(lang)` (для `ru` оверлеи не запрашиваются, при переключении языка сцена не размонтируется).
- **Сцена и сборка пути (`Path.tsx`, `unifiedPath.ts`, `JungleScene.tsx`):** `buildUnifiedPath` / `mergeAdjacentBiomeBands` собирают `BiomeBandView` / `NeutralBandView`. В SVG (`<svg class="jungle-svg">`) остаются ландшафт, река, берега, переходные полосы, пропсы и клиринги с виртуализацией окна (`data-band-height`, `data-svg-y0`, `data-svg-y1`, `prewarmScrollY`). `mergeAdjacentBiomeBands` не перепиливать без отдельной задачи со сменой схемы ID/координат.
- **Атмосферный Canvas-слой (`AtmosphereLayer.tsx`, `atmosphereState.ts`):** лёгкий sticky `<canvas>` поверх окна сцены (`pointer-events: none`, DPR ≤ 2, `prefers-reduced-motion`, пауза при `is-page-hidden` / `visibilitychange`). В него вынесены облака, воздушные вуали, птицы, ветер/пыльца, мягкие солнечные лучи и заготовка светлячков/лунного свечения для тёмной темы.
- **Навигатор курсов и разделов (`ModulePicker.tsx`, `modulePickerLogic.ts`):** модальное окно переключения курсов и разделов поверх пути; `.mpick-unit-list-wrap` использует тонкий скроллбар и затухание краёв (`computeListEdgeFades`).
- **Прыжки и контракт окон (`useSectionJump.ts`, `sceneWindowRegistry.ts`, `sectionJump.ts`):** предпрогрев `prewarmScrollY` под оверлеем `ModulePicker` и проверка готовности смонтированных окон через `SceneWindowRegistry` (с DOM-резервом по `data-svg-y0`/`data-svg-y1`).
- **Единый скролл-хаб (`activeUnit.ts`):** ref-counted `subscribeScrollSync` (один общий `setInterval(80ms)`) для `attachActiveUnitTracker`, виртуализации `JungleScene` и `AtmosphereLayer`.
- **Тема и поповеры (`theme.ts`, `path-popover-fix.css`, `site.css`):** `DAY_ONLY_THEME = true`, все токены и правила тёмной/сумеречной темы в `src/site/site.css` сохранены. `src/site/path-popover-fix.css` не менять.

---

## Текущее состояние данных и проверок
- **Опубликованные курсы (`public/content/manifest.json`, schema `slonolingo.site/1`, version `b85bb84e7b`):**
  - `crs:slonovedenie` — **9 разделов**, **100 уроков**, **624 показанных упражнения** (`draft: 57`, `editorial: 567`, `expert: 0`), **365 карточек**, **11 терминов** (`editorial`), биом `savanna`, статус курса `draft`.
  - `crs:veterinary` — **10 разделов**, **20 уроков**, **120 показанных упражнений** (`draft: 0`, `editorial: 120`, `expert: 0`), **80 карточек**, биом `jungle`, статус курса `editorial`.
  - **Итого:** **2 курса**, **19 разделов**, **120 уроков**, **744 показанных упражнения** (`draft: 57`, `editorial: 687`, `expert: 0`; `id-map.json shown = 744`), **445 карточек**, **277 источников**, **15 скрытых (`withheld`)** упражнений.
  - Термины (`manifest.stats.terms`): **168** (`draft: 157`, `editorial: 11`, `expert: 0`).
- **Английские переводы (`public/content/i18n/en/manifest.json`):** 12/12 курсов, 285/285 уроков, 168/168 терминов, 1209/1210 упражнений, `stale: []`.
- **Скрытые курсы «Углубления»:** 10 курсов (`anatomy`, `ethogram`, `ecology`, `conservation`, `cognition`, `taxonomy`, `genomics`, `paleontology`, `culture`, `unassigned`), **165 уроков** в статусе `draft` (скрываются `buildSiteData`, не трогать без отдельной задачи).
- Обязательные проверки после изменений:
  ```bash
  npm run typecheck && npm run content:check && npm run content:site && npm run workshop:library-check && npm test && npm run build
  ```
- Если правился перевод вручную — сбросить `src_hash: null` у изменённой записи и выполнить `npx tsx scripts/content/i18n-stamp.ts`.
