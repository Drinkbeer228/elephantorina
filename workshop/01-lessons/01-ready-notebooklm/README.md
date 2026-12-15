# Готовые материалы NotebookLM (ожидают очереди на импорт)

Здесь хранятся готовые JSON-пакеты уроков из NotebookLM, которые ещё **не импортированы** в `content/`.

Сейчас в `slonovedenie/` лежат 14 подготовленных пакетов («Волна 4», этапы 1, 3, 6, 7, 8 — статус `draft`):
- `lsn-slone-1-6.json`, `lsn-slone-1-7.json`
- `lsn-slone-3-5.json`, `lsn-slone-3-6.json`
- `lsn-slone-6-5.json` .. `lsn-slone-6-10.json`
- `lsn-slone-7-8.json`, `lsn-slone-7-9.json`
- `lsn-slone-8-4.json`, `lsn-slone-8-5.json`

## Как импортировать любой из этих пакетов
1. Скопируйте (или перенесите) выбранный `.json`-файл в `../02-inbox/`.
2. Запустите предварительный просмотр и укажите курс, раздел и позицию вставки (у старых пакетов нет блока `placement`):
   ```bash
   npm run workshop:ingest -- --course crs:slonovedenie --unit unit:slon-6 --end
   ```
3. Если предпросмотр прошёл без ошибок, примените изменения:
   ```bash
   npm run workshop:ingest -- --apply --course crs:slonovedenie --unit unit:slon-6 --end
   ```
4. После успешного `--apply` файл из `02-inbox/` автоматически перенесётся в `../04-archive/`.

См. также: `workshop/04-handbook/04-review-and-publishing.md`.
