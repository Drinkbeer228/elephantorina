# Оригинальные научные публикации (`01-originals`)

Здесь хранятся исходные файлы книг, научных статей и руководств (PDF, EPUB, DOCX).
Эта папка **никогда не публикуется** в `public/` и на сайт (по причинам авторского права и размера файлов).

## Разделы
- `books/` — монографии и главы книг (например, Shoshani, Moss, Fowler & Mikota).
- `papers/` — научные статьи из журналов (`<первый-автор>-<год>-<тема>.pdf`).
- `guidelines/` — клинические протоколы, отчёты IUCN/CITES/AZA и методические руководства.

## Как добавить оригинал
1. Положите файл в нужную подпапку (`books/`, `papers/` или `guidelines/`).
2. Убедитесь, что в `content/sources.json` есть карточка этого источника с `src:...` ID (см. шаблон `workshop/01-lessons/03-templates/source-card.template.json`).
3. Свяжите файл с `source_id` в `workshop/02-library/02-catalog/originals-map.json`.
4. Запустите проверку библиотеки:
   ```bash
   npm run workshop:library-check -- --write-summary
   ```
