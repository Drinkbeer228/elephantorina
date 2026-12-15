# Шаблоны оформления материалов

Здесь лежат эталонные JSON-шаблоны для создания новых уроков и научных источников:

- `lesson-package.template.json` — образец пакета урока из NotebookLM:
  - необязательный блок `placement` (указывает курс, раздел и место вставки — после урока или `"position": "end"`; для создания нового курса или раздела можно добавить `create_unit_title` и `create_course`);
  - объект `lesson` с карточками `intro_cards`, цитатами-подтверждениями `exercise_support` и ссылкой на изображения `images`;
  - массив `exercises` с примерами всех трёх типов (`single_choice`, `case_decision`, `sort`);
  - массив `translations` с `src_hash: null` (импортёр сам вычислит отпечаток при импорте).
- `source-card.template.json` — образец карточки источника для `content/sources.json` и записи связи для `workshop/02-library/02-catalog/originals-map.json`.

Подробное описание всех полей смотрите в справочнике:
- [`workshop/04-handbook/02-notebooklm-formats.md`](../../04-handbook/02-notebooklm-formats.md)
- [`workshop/04-handbook/03-ids-and-naming.md`](../../04-handbook/03-ids-and-naming.md)
