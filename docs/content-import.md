# Автоматический импорт учебного контента из NotebookLM

Инструмент `npm run content:import` переносит готовые JSON-пакеты из Google NotebookLM (формат `lesson` + `exercises` + `translations`, опционально `terms` и `placement`) в канонические файлы проекта (`content/`) и раскладывает изображения в `public/img/`.

> На первом этапе поддерживается импорт в основной курс `crs:slonovedenie`. Другие курсы не изменяются.

---

## 1. Куда положить JSON

Положите один или несколько `.json`-файлов пакетов в папку `content-inbox/`:

- либо прямо в корень `content-inbox/lsn-slon-1-8.json`;
- либо в подпапку для урока, например `content-inbox/slon-1-8/lsn-slon-1-8.json`.

Поддерживается существующий формат NotebookLM без переписывания под новую схему:

```json
{
  "placement": {
    "course_id": "crs:slonovedenie",
    "unit_id": "unit:slon-1",
    "after_lesson_id": "lsn:slon-1-4"
  },
  "lesson": {
    "id": "lsn:slon-1-8",
    "interleave": true,
    "title": "Название урока",
    "review": { "status": "draft", "notes": "..." },
    "intro_cards": [...],
    "source_ids": [...],
    "exercise_ids": [...],
    "exercise_support": {...}
  },
  "exercises": [...],
  "translations": [...]
}
```

Поле `"placement"` необязательно: старые пакеты без него полностью совместимы.

---

## 2. Куда положить изображения

Если в `lesson.intro_cards[].images[]` или в карточках упражнения `sort` (`cards[].image`) указаны изображения, положите файлы изображений в `content-inbox/`:

- рядом с JSON-файлом (в ту же папку, например `content-inbox/slon-1-8/my-pic.jpg`);
- в подпапку `images/` или `img/` внутри `content-inbox/` или рядом с JSON;
- либо по пути относительно `content-inbox/`, совпадающему со значением `file` (например `content-inbox/img/slonovedenie/slon-1-8/my-pic.jpg`).

При импорте:
- короткие пути (например `my-pic.jpg` или `images/my-pic.jpg`) автоматически копируются в `public/img/slonovedenie/<id-урока-без-lsn>/<имя-файла>`, а поле `file` в импортированном JSON обновляется на `"img/slonovedenie/<id-урока-без-lsn>/<имя-файла>"`;
- пути, уже начинающиеся с `img/`, копируются в `public/<file>` (если файл лежит в `content-inbox/`) или проверяются в `public/<file>` (если переиспользуется уже существующая иллюстрация проекта);
- если целевой файл уже существует в `public/`, когда вы приносите одноимённый файл из `content-inbox/`, импорт остановится с ошибкой конфликта и ничего не перезапишет.

---

## 3. Как указать курс, раздел и позицию вставки

Импортёр **никогда не угадывает** раздел по ID урока. Место вставки задаётся явно одним из двух способов:

1. **Внутри JSON-пакета** (блок `placement`):
   - вставка после конкретного урока:
     ```json
     "placement": {
       "course_id": "crs:slonovedenie",
       "unit_id": "unit:slon-1",
       "after_lesson_id": "lsn:slon-1-4"
     }
     ```
   - вставка в конец раздела:
     ```json
     "placement": {
       "course_id": "crs:slonovedenie",
       "unit_id": "unit:slon-1",
       "position": "end"
     }
     ```
2. **Через флаги командной строки** (подходит для старых пакетов без `placement`):
   - `--course crs:slonovedenie`
   - `--unit unit:slon-1`
   - `--after lsn:slon-1-4` **или** `--end`
   - дополнительно `--file <имя-файла.json>` — если в `content-inbox/` лежит несколько пакетов, а вы хотите импортировать один конкретный.

Если место вставки не задано ни в файле, ни флагами, импортёр остановится с понятной ошибкой и покажет список разделов и уроков курса `crs:slonovedenie`.

---

## 4. Предварительный просмотр (без записи)

По умолчанию команда запускается **только в режиме проверки и предпросмотра** — на диск ничего не записывается:

```bash
npm run content:import
```

Или с явным указанием места вставки для старого пакета:

```bash
npm run content:import -- --file lsn-slon-1-8.json --course crs:slonovedenie --unit unit:slon-1 --end
```

---

## 5. Реальный импорт

Чтобы записать изменения в `content/courses.json`, `content/bank/slonovedenie/_curated.json`, `content/i18n/en/slonovedenie.json` и скопировать изображения в `public/img/`, добавьте флаг `--apply`:

```bash
npm run content:import -- --apply
```

Или с указанием файла и места вставки:

```bash
npm run content:import -- --apply --file lsn-slon-1-8.json --course crs:slonovedenie --unit unit:slon-1 --after lsn:slon-1-4
```

### Что гарантируется при импорте

- Новые уроки, упражнения, термины и переводы всегда импортируются со статусом `draft` (`verified` никогда не ставится автоматически).
- Статусы проверки существующих курсов, уроков, упражнений и переводов не изменяются.
- При совпадении ID урока, упражнения, термина, перевода или пути изображения импорт останавливается с ошибкой конфликта. Повторный запуск уже импортированного пакета не создаёт дубликатов.
- Для новых переводов с пустым/отсутствующим `src_hash` отпечаток вычисляется по логике `scripts/content/i18n-stamp.ts`, не затрагивая остальные записи `content/i18n/`.
- Если у урока в `source_ids` указаны новые источники из `content/sources.json`, недостающие ссылки добавляются в `crs:slonovedenie.sources` с ролью `required`.

---

## 6. Как проверить результат

После `--apply` выполните стандартные проверки проекта:

```bash
npm run content:check
npm run content:site
npm run typecheck
npm test
npm run build
```

Чтобы убедиться, что в `content/i18n/` не осталось записей без отпечатка `src_hash`, можно также проверить:

```bash
npx tsx scripts/content/i18n-stamp.ts
```

Для новых только что импортированных переводов команда должна вывести `проставлено отпечатков: 0` (так как отпечатки уже проставлены при импорте).
