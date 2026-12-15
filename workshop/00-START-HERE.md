# Мастерская Elephantorina («Слонолинго») — с чего начать

Добро пожаловать в **Мастерскую** (`workshop/`). Это рабочая зона проекта для добавления новых уроков из NotebookLM, научных публикаций и иллюстраций без путаницы и риска сломать уже работающий сайт.

---

## Куда что положить и что запустить

### 1. Добавить новый урок (или целый курс) из NotebookLM
1. Положите `.json`-пакет (и его картинки, если есть) в папку **`workshop/01-lessons/02-inbox/`**.
2. Запустите безопасную проверку **без изменений на диске**:
   ```bash
   npm run workshop:ingest
   ```
3. Проверьте отчёт. Если всё в порядке, запишите урок и пересоберите данные сайта:
   ```bash
   npm run workshop:ingest -- --apply
   ```
- Новые уроки всегда приходят в статусе **`draft`** и не попадают в публичный режим до проверки.
- Готовый пакет после `--apply` автоматически уходит в **`workshop/01-lessons/04-archive/`**.
- 14 уже подготовленных пакетов ждут очереди в **`workshop/01-lessons/01-ready-notebooklm/`**.

### 2. Добавить научную книгу, статью (PDF) или источник
1. Положите оригинальный PDF/EPUB в **`workshop/02-library/01-originals/`** (`books/`, `papers/` или `guidelines/`). **Никогда не кладите PDF в `public/`!**
2. Добавьте описание источника в **`content/sources.json`** (шаблон — в `workshop/01-lessons/03-templates/source-card.template.json`).
3. Привяжите файл оригинала к `source_id` в **`workshop/02-library/02-catalog/originals-map.json`**.
4. Проверьте библиотеку:
   ```bash
   npm run workshop:library-check -- --write-summary
   ```

### 3. Добавить изображение
- **Для карточки урока или задания `sort`**: положите файл рядом с JSON в `workshop/01-lessons/02-inbox/` — импортёр сам перенесёт его в `public/img/<курс>/<урок>/`.
- **Для интерфейса, шапки, тренажёра или биома**: положите картинку в **`workshop/03-images/01-inbox/`** и попросите AI-агента встроить её (агент оптимизирует файл, пропишет TSX/CSS и проверит в браузере).

---

## Карта Мастерской
- `workshop/01-lessons/` — пакеты уроков (`01-ready-notebooklm/`, `02-inbox/`, `03-templates/`, `04-archive/`).
- `workshop/02-library/` — научные источники (`01-originals/`, `02-catalog/`, `03-prepared-articles/`, `04-verification/`).
- `workshop/03-images/` — входящие и исходные изображения (`01-inbox/`, `02-pending-integration/`, `03-sources-and-templates/`).
- `workshop/04-handbook/` — подробный справочник проекта:
  - [`01-project-structure.md`](04-handbook/01-project-structure.md) — как устроен весь проект;
  - [`02-notebooklm-formats.md`](04-handbook/02-notebooklm-formats.md) — формат JSON-пакетов NotebookLM;
  - [`03-ids-and-naming.md`](04-handbook/03-ids-and-naming.md) — правила ID, реестр курсов и совместимость прогресса;
  - [`04-review-and-publishing.md`](04-handbook/04-review-and-publishing.md) — проверка источников, статусы и публикация;
  - [`05-images-and-i18n.md`](04-handbook/05-images-and-i18n.md) — работа с картинками и английским переводом.
