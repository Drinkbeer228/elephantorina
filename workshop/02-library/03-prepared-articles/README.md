# Подготовленные статьи библиотеки (`03-prepared-articles`)

В Elephantorina есть два разных слоя материалов:
1. **Оригинальные публикации** (`workshop/02-library/01-originals/`) — PDF/книги первоисточников (не попадают на сайт).
2. **Подготовленные статьи для чтения на сайте** — лежат в:
   - `content/articles/` (63 статьи на русском, по 10 дисциплинам);
   - `content/articles-en/` (31 переводная статья на английском).

В `content/sources.json` такие статьи имеют вид `"kind": "article"` и поле `"library_book_id": "<дисциплина>/<имя-файла>"` (без расширения `.md`). Например, `anatomy/muscular-hydrostat-and-trunk-biomechanics` соответствует файлу `content/articles/anatomy/muscular-hydrostat-and-trunk-biomechanics.md`.

Раздел **«Библиотека» на сайте** читает именно `content/articles*` (через `public/content/articles/`), а сверки уроков с первоисточниками хранятся рядом в `../04-verification/`.
