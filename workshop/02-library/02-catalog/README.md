# Каталог публикаций и связей (`02-catalog`)

Основной канонический каталог научных источников проекта — файл **`content/sources.json`** (им пользуются сборка сайта и все валидаторы).

Файлы в этой папке дополняют его для работы в Мастерской:
- `originals-map.json` — таблица связей между `source_id` из `content/sources.json` и реальными файлами PDF/EPUB в `workshop/02-library/01-originals/`.
- `library-summary.json` (создаётся по команде `npm run workshop:library-check -- --write-summary`) — сводка: какие источники проверены, какие привязаны к файлам оригиналов и в каких уроках используются.

Проверять целостность библиотеки можно в любой момент:
```bash
npm run workshop:library-check
```
