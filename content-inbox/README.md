# Входящая папка для импорта уроков (`content-inbox/`)

Сюда складываются готовые JSON-пакеты из Google NotebookLM и относящиеся к ним изображения перед импортом в проект.

Подробная инструкция: [`docs/content-import.md`](../docs/content-import.md).

## Быстрый старт

1. Положите JSON-пакет урока в `content-inbox/` (например, `content-inbox/lsn-slon-1-8.json` или в подпапку `content-inbox/slon-1-8/`).
2. Положите изображения для карточек/сортировки туда же (рядом с JSON или в подпапку `images/` / `img/` внутри `content-inbox/`).
3. Предварительный просмотр без записи файлов:
   ```bash
   npm run content:import -- --course crs:slonovedenie --unit unit:slon-1 --end
   ```
   Если в JSON уже есть блок `"placement"`, флаги `--course`, `--unit`, `--after`/`--end` можно не указывать:
   ```bash
   npm run content:import
   ```
4. Реальный импорт:
   ```bash
   npm run content:import -- --apply
   ```
5. Проверка после импорта:
   ```bash
   npm run content:check && npm run content:site && npm run typecheck && npm run build
   ```
