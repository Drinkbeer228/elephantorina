# Визуалы и локализация (исследование, только чтение)

Данные: out/visuals.json. Дата: 2026-12-11.

## 1. Растры в public/
- 99 файлов, 12 468 КБ (12,2 МБ): jpg 38 (8 073 КБ), webp 46 (3 256 КБ), png 15 (1 139 КБ). SVG-файлов нет; ещё 33 json и 1 webmanifest.
- По папкам (файлов / КБ): assets/aistudio 9 / 5 982; img/slonovedenie 21 / 1 324 (jpg); img/atlas 8 / 1 476 (webp); mascot 16+3 / 561; img/articles 7 / 995 (jpg); img/keepers 4 / 625; practice 5 / 600 (jpg); find 2 / 557; nav 8 / 185 (png); avatar 16 / 158.
- Крупнейшие: 6 файлов aistudio (0,6-1,5 МБ каждый), затем find/savanna-herd.webp 482 КБ, atlas/inset-trunk 230 КБ, inset-foot 216 КБ.
- Мёртвые (нет ссылок в src, content, index.html, манифесте, скриптах): **25 файлов, 6 420 КБ = 51 % веса**:
  - assets/aistudio, 9 файлов, 5 982 КБ: макеты и скриншоты интерфейса (5 похожи на скриншоты стороннего приложения с русским текстом) и лист персонажей. В git закоммичены; .gitignore исключает только .aistudio/, не assets/aistudio.
  - mascot: 12 поз + icon.webp + 3 puppet = 16 файлов, 438 КБ. Mascot.tsx рисует инлайн-SVG; joy.webp читает только scripts/mascot/split-puppet.py.
- Используются динамически (grep по полному пути их не видит): avatar (Player.tsx), nav (icons.tsx), статьи (в md `.jpeg/.png`, article.tsx подменяет на `.jpg`).
- Конвертация jpg в WebP (q80, замер в scratch): 33 файла slonovedenie+practice+articles 2 920 КБ -> 1 907 КБ (-35 %). Слоноведение, практика и статьи сейчас JPEG, не WebP.

## 2. Подключение к урокам
- Поле `intro_cards[].images[] = {file, caption}` только в content/courses.json. Рендер: src/site/LessonPage.tsx:459 и Path.tsx:722/1017 (`alt={caption}` + `<figcaption>`), примечание `lesson.aiDrawings` (ru+en) под картинками.
- Слоноведение: 30 уроков, 90 карточек (по 3 на урок), картинки в 16 карточках, 12 уроков, 24 ссылки, 21 уникальный файл (все jpg 800 px, все файлы папки используются).
- С картинками (карточек с картинками из 3 / картинок): 1-1 (2/6), 1-2 (2/4), 1-3 (3/4), 1-4 (1/2); 2-1..2-5 (по 1/1); 3-1..3-3 (по 1/1).
- Caption **только русский**: в content/i18n/en/slonovedenie.json у карточек только heading/body, localize.ts:23 делает `{...ruCard, ...enCard}`, поэтому подписи и alt в EN остаются русскими. В EN-переведённой карточке обёртка не получает lang="ru". Переведено только `lesson.aiDrawings`.
- Курс «Кто такой слон?» (8 уроков, 24 карточки) и content/courses/*.json картинок не имеют.

## 3. Inline-SVG с русским текстом
- src/ui/TrainerIllustrations.tsx: 60 из 61 `<text>` с кириллицей, 15 диаграмм. Примеры: «Уши ~ 90°», «Слепой сектор сзади», «Радиус хобота ~2 м», «Волокна длиннее 20 мм». 4 диаграммы (alert-freeze, standing-rest, trunk-to-mouth, mock-vs-real-charge: 17 строк) недостижимы: TRAINER_DRAWINGS отдаёт растр; их надо удалять, не переводить. Живых 43 строки в 11 диаграммах.
- Ключи: `trainer.diagram.<id>.<n>` в messages.ru/en (напр. `trainer.diagram.long-fibers.scale20`, `...airlock-sequence.lead` и `.lead.abbr` для «В/О/С»), подписи — `trainer.diagram.<id>.caption` вместо trainers.ts `diagramCaption` (он же aria-label). Единицы через `{n} мм`.
- Весь модуль тренажёров и «Практика» (who.ts, find.ts, elephantAtlasData.json) русские; в messages.en пометка «(in Russian)». Вынос текста из SVG имеет смысл вместе с переводом тренажёров.
- JungleScene.tsx: 5 `<text>` берут kicker/title из t() и locUnitTitle(), кириллицы нет. Прочие SVG-файлы: кириллица только в комментариях; единственный литерал — aria-label `${n} из 5` в icons.tsx:118.

## 4. Встроенный текст в растрах (просмотр 99 из 99, контактные листы ~700 px, не OCR)
- Без текста: slonovedenie 21/21, atlas 8/8, keepers 4/4, find 2/2, practice 5/5, nav 8, avatar 16, mascot 19. Всего 84 файла чистые.
- С текстом: **articles 7/7** (английские подписи в пикселях: на тёмных инфографиках), aistudio 8/9 (интерфейс RU/EN).
- Дефекты текста: в deinotherium-cranial-morphology.jpg искажённая надпись «Recurved Muscle Liuvtrachment»; в proboscis-muscular-hydrostat... обрезанное «Radial musc».

## 5. Что требует переработки (факты)
- Стили: акварель на белом (14 файлов slonovedenie), тушь на плоском бежевом (7: african-side, asian-side, adult-old, forest-head, savanna-head, trunk-african, trunk-asian; уроки 1-1, 1-2), гравюра на бежевом (atlas 8, keepers 4, practice 5, find 2). В уроке 1-2 в одной карточке смешаны тушь и акварель. По заметкам проекта новые картинки — акварель.
- Статьи: 7 инфографик с английским текстом — перерисовать без текста + легенда отдельно (RU/EN).
- Белый фон у акварелей в JPEG (нет альфы); в тёмной теме только brightness(.88).
- width=800 height=597 зашиты во всех карточках, у savanna-pair, asian-male-wc, savanna-ear 800x447, у trunk-peanut-wc 800x600. Нет loading=lazy. alt = подпись (метка, не описание).
- Мусор: в корне репо отслеживаются Path.tsx, Bolus.tsx, JungleScene.tsx, bolusLogic.ts, site.css, отличающиеся от src/site/*.

## 6. Слоноведение без визуалов (18 из 30 уроков, 54 карточки)
Этапы 4-9 целиком: 4-1..4-5, 5-1..5-3, 6-1, 6-2, 7-1, 7-2, 8-1, 8-2, 9-1..9-4. Этапы 1-3 покрыты (по картинке минимум на урок).

## Не проверено
- Текст в растрах смотрел глазами на уменьшенных листах, не OCR и не полноразмерно.
- Мёртвость — статический grep; dist/ и подключение корневых копий (vite/tsconfig) не смотрел.
- Научная точность рисунков не оценивалась; качество WebP q80 визуально не проверено.
- Есть ли у всех RU-статей с картинками EN-пара в articles-en — проверено только для flehmen (EN-пары нет).
