# Устройство проекта Elephantorina («Слонолинго»)

Этот документ описывает реальную файловую структуру репозитория после организации Мастерской (`workshop/`).

## 1. Главные папки репозитория

| Папка | Назначение | Кто правит / как используется |
|---|---|---|
| `workshop/` | **Мастерская проекта**: входящие уроки, научные PDF, входящие картинки, шаблоны, сверки и справочник | Автор и инструменты Мастерской (`workshop:ingest`, `workshop:library-check`) |
| `content/` | **Канонические данные** всего учебного контента (курсы, банк заданий, источники, переводы, статьи, таблицы ID) | `workshop:ingest --apply` и редакционные правки |
| `public/` | Статические файлы, отдаваемые сайтом: `public/content/` (собирается скриптом), `public/img/`, `public/mascot/`, `public/assets/` | Скрипт `npm run content:site` (не редактировать JSON в `public/content/` вручную!) |
| `src/content-model/` | Схема данных, валидаторы, раскладка, планировщик импорта, реестр курсов и автотесты | Код проекта + `npm test` |
| `src/site/` | React-приложение сайта («Путь», «Урок», «Повторение», «Тренажёры», «Библиотека», «Глоссарий», «О проверке») | Интерфейс сайта; читает `public/content/` и `manifest.json` |
| `scripts/` | CLI-скрипты проверки, импорта, сборки `public/content/`, штамповки переводов и нарезки маскота | `npm run ...` |
| `.archive/` | Законсервированные материалы прошлой версии (снимок агента, неиспользуемые макеты `aistudio-unused/`) | Архив внутри репо; в сборку сайта не входит |
| `src/bank/`, `src/app/` | Исторический банк и старый интерфейс до переноса на `content/` | Сохранены как эталон для `migrate.test.ts`; сайтом не используются (`src/site/Practice.tsx` импортирует только `TrainerIllustrations` из `src/ui/`) |

## 2. Что лежит в `content/`

| Путь | Содержимое |
|---|---|
| `content/course-registry.json` | Единый реестр курсов и шаблонов биомов (`savanna` / `jungle`), порядок отображения, пути к файлам курса/банка/переводов |
| `content/courses.json` | Основной курс `crs:slonovedenie` («Слоноведение») |
| `content/courses/<slug>.json` | Остальные 11 курсов (`veterinary`, `anatomy`, `ethogram`, `ecology`, `conservation`, `cognition`, `taxonomy`, `genomics`, `paleontology`, `culture`, `unassigned`) и будущие новые курсы |
| `content/bank/<slug>/*.json` | Задания (`exercises`) и термины (`terms`); новые материалы импортёр кладёт в `content/bank/<slug>/_curated.json` |
| `content/sources.json` | Единый каталог всех научных источников (`src:...`) |
| `content/articles/*.md`, `content/articles-en/*.md` | Подготовленные обзорные статьи раздела «Библиотека» на сайте (63 RU / 31 EN) |
| `content/i18n/en/*.json` | Переводы на английский по каждому курсу + `course-titles.json` |
| `content/id-map.json`, `content/id-aliases.json` | Таблица прежних ID (`elephantorina.progress.v2`) и карта переименований для сохранности прогресса |

## 3. Текущее состояние курсов на сайте

- **Видимые курсы в «Пути» (2):**
  1. `crs:slonovedenie` («Слоноведение») — **73 урока**, **462 упражнения** на сайте, биом **`savanna`**.
  2. `crs:veterinary` («Ветеринария и Патологии») — **20 уроков**, **120 упражнений** на сайте, биом **`jungle`**.
  - Итого в активной сборке: **93 урока** и **582 показанных упражнения**.
- **Скрытые курсы «Углубления» (10 курсов, 165 уроков):** `anatomy`, `ethogram`, `ecology`, `conservation`, `cognition`, `taxonomy`, `genomics`, `paleontology`, `culture`, `unassigned` — находятся в статусе `draft` без карточек/подтверждённых заданий и по правилам `buildSiteData` на сайт не выводятся.

## 4. Как связаны скрипты и сборка

1. **Правка/импорт** изменяет только `content/` и `public/img/` (а исходник уходит в `workshop/01-lessons/04-archive/`).
2. **`npm run content:site`** прогоняет `scripts/content/build-site-data.ts` и `changelog.mjs`: проверяет `taught`, отфильтровывает уроки без допущенных карточек/заданий и записывает итоговые JSON-файлы в `public/content/`.
3. **`npm run dev`** и **`npm run build`** автоматически вызывают `npm run content:site` перед запуском Vite.
4. **Регистрация нового курса в `content/course-registry.json`** автоматически даёт ему порядок, пути к файлам и визуальный шаблон биома (`savanna` или `jungle`) без правки React-компонентов в `src/site/`.
