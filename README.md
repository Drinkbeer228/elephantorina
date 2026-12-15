# Слонолинго (Elephantorina)

Самостоятельный двуязычный сайт (RU / EN) с учебными курсами о слонах: короткие уроки с вводными карточками, задания выбора ответа, клинические разборы и сортировка карточек, глоссарий, повторение ошибок, интервальные повторы (1/3/7/21 день), библиотека научных источников и полевые тренажёры. Работает без регистрации; прогресс хранится локально в браузере.

С чего начать работу с материалами, источниками и картинками: **[`workshop/00-START-HERE.md`](workshop/00-START-HERE.md)**

---

## Что на сайте

- **Опубликованная программа (2 курса, 93 урока, 582 показанных упражнения):**
  - **«Слоноведение»** (`crs:slonovedenie`) — 9 этапов, 73 урока, 462 упражнения, биом «Саванна и пески»;
  - **«Ветеринария и Патологии»** (`crs:veterinary`) — 10 разделов, 20 уроков, 120 упражнений, биом «Джунгли и река».
- **«Углубления» (в разработке, скрыты на сайте):** 10 дисциплин (`anatomy`, `ethogram`, `ecology`, `conservation`, `cognition`, `taxonomy`, `genomics`, `paleontology`, `culture`, `unassigned`) — 165 черновых уроков без опубликованных карточек и подтверждённых заданий.
- **Честные статусы проверки:** на сайте у каждого элемента показан его статус (`draft` / `editorial` / `expert`).
- **Научная библиотека:** 63 подготовленные статьи на русском (`content/articles/`), 31 на английском (`content/articles-en/`) и каталог первоисточников `content/sources.json`.
- **Совместимость ID и прогресса:** старые ссылки `?book=<id>` и `#/test/book/<id>`, а также прогресс `elephantorina.progress.v2` переносятся через `content/id-map.json` и `content/id-aliases.json`.

---

## Устройство репозитория

| Путь | Назначение |
|---|---|
| `workshop/` | **Мастерская проекта**: входящие уроки из NotebookLM (`01-lessons/`), научные оригиналы и сверки (`02-library/`), входящие картинки (`03-images/`), справочник (`04-handbook/`) |
| `content/` | Канонические данные: курсы (`courses.json`, `courses/*.json`), реестр курсов и биомов (`course-registry.json`), банк заданий (`bank/`), источники (`sources.json`), переводы (`i18n/en/`), статьи и карты ID |
| `public/` | Файлы сайта: собираемые данные (`public/content/`), иллюстрации (`public/img/`) и позы маскота (`public/mascot/`) |
| `src/content-model/` | Схема данных, валидаторы, планировщик импорта, реестр курсов и автотесты |
| `src/site/` | React-интерфейс сайта (читает `public/content/`) |
| `scripts/` | Инструменты Мастерской и сборки (`workshop:ingest`, `workshop:library-check`, `content:site`, `content:check`, `make-mascot.py`) |
| `.archive/` | Консервированные исторические материалы (`agent-snapshot/`, неиспользованные макеты) |

Подробная карта и регламенты: [`workshop/04-handbook/01-project-structure.md`](workshop/04-handbook/01-project-structure.md).

---

## Основные команды

```bash
# Работа в Мастерской
npm run workshop:ingest          # предпросмотр импорта пакетов из workshop/01-lessons/02-inbox/ (ничего не пишет)
npm run workshop:ingest -- --apply   # применить импорт, скопировать картинки, перенести в архив и пересобрать public/content/
npm run workshop:library-check   # проверить связи оригиналов в workshop/02-library/ с content/sources.json

# Проверка и сборка проекта
npm run typecheck                # проверка типов TypeScript
npm run content:check            # валидация всех данных, источников, taught-опор, id-aliases и переводов
npm run content:site             # пересборка public/content/ (также вызывается внутри dev и build)
npm test                         # запуск автотестов src/**/*.test.ts
npm run dev                      # запуск локального сервера разработки
npm run build                    # пересборка данных сайта + сборка в dist/
npm run content:review-page      # HTML-отчёт курса для чтения в workshop/.cache/review-<slug>.html
npx tsx scripts/content/i18n-stamp.ts   # проставить src_hash в новых или обновлённых переводах
```

Сквозная проверка собранного сайта (при наличии Playwright): `node scripts/smoke.mjs` с запущенным `vite preview --port 4318`.
