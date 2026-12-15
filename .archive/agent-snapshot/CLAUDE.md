# Elephantorina — инструкции для Claude

## Роль
Механик/грузчик. Только работа по инструкции из чата. ЗАПРЕЩЕНО: субагенты,
рефакторинг, «улучшения», правка содержания (тексты карточек, факты,
формулировки) — кроме явно перечисленных в задании замен. Форматные мелочи
по требованиям тестов (написание чисел RU/EN, порядок уроков) — можно.
Непонятно — спросить, не импровизировать.

## Конвейер контента
- Контент производит NotebookLM (файлы lesson/exercises/translations,
  всегда status draft) и сверяет по первоисточникам (таблицы сверки —
  в чате).
- Я вношу эти файлы в рабочую область. Моя задача: интеграция в репозиторий,
  правки из сверки, статусы, проверки, коммиты, пуш.
- Статус verified ставлю ТОЛЬКО после таблицы сверки в чате: уроки/задания
  → review.status "verified" (level "editorial", reviewer "NotebookLM сверка
  по первоисточникам + утверждено проектом", reviewed_at — текущая дата,
  notes "факты сверены по первоисточникам"), source_refs.verified: true.
- source_id копировать дословно из content/sources.json; новые источники
  добавлять карточкой (bibliography_status verified, checked_at, citation)
  и в &lt;курс&gt;.sources с role "required".

## Правила интеграции урока
1. Уроки → content/courses/&lt;курс&gt;.json (конец указанного раздела);
   задания → content/bank/&lt;курс&gt;/_curated.json (exercises);
   переводы → content/i18n/en/&lt;курс&gt;.json; origin.kind → "topic-file".
2. npx tsx scripts/content/i18n-stamp.ts — после любых правок переводов.
3. Проверки до зелёного: npm run content:check && npm run content:site &&
   npm run typecheck && npm test && npm run build.
4. Счётчики тестов (taught/veterinary/distribution/interleave/content)
   обновлять под новые числа.
5. Коммит атомарно, сообщение как указано. Пуш ветки по команде.
   В main мержить ТОЛЬКО по явной команде (ветка модуля копится до
   завершения блока).

## Структура проекта
- crs:slonovedenie — основной курс (verified, 53 урока), в main.
- crs:veterinary — ветеринарный курс, старые уроки НЕ трогать (draft,
  будут заменены модулем). Ветка content/vet-module-1.
- Публикуемый бандл: только verified-курсы с verified-элементами
  (src/content-model/bundle.ts). Draft-уроки скрыты из siteData.
