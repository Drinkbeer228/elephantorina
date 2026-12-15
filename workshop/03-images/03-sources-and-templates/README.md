# Исходные визуальные материалы и листы (`03-sources-and-templates`)

Здесь хранятся оригинальные исходники персонажей и общих визуальных ресурсов, которые **не должны** попадать в финальную сборку `public/` напрямую:

- `mascot-sheet.jpg` — лист с позами слонёнка-маскота (из него скриптом нарезаются прозрачные WebP-файлы в `public/mascot/`).
- `bolus-character-sheet.png` — лист-справочник персонажа Болюса.

Команда нарезки маскота:
```bash
python3 scripts/make-mascot.py workshop/03-images/03-sources-and-templates/mascot-sheet.jpg public/mascot
```
