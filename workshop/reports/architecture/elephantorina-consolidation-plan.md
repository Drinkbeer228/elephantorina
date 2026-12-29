# План консолидации контента Elephantorina («Слонолинго»)

> **Тип документа:** план подготовки консолидации (строго read-only). Никакие файлы приложения, `content/sources.json`, JSON-курсов, архивов, статусов или интерфейса не изменялись. Ничего не опубликовано и не удалено.
> **Основание:** `elephantorina-knowledge-map.md`, прямой разбор `content/sources.json`, `content/i18n/en/slonovedenie.json`, `public/content/courses/slonovedenie.json`, `public/content/i18n/en/courses/slonovedenie.json`, `content/bank/slonovedenie/_curated.json`, `src/content-model/taught.allowlist.json`, `scripts/content/{i18n-stamp,build-site-data}.ts`, всех 28 корневых `lsn-slone-*.json`, всех 14 verify-документов и выборочной веб-проверки недостающих DOI/URL.

---

## Главные находки этого этапа

1. **4 из 19 «незарегистрированных» источников — дубликаты уже существующих записей `verified` в `content/sources.json`.** Реально отсутствуют только **15 новых записей** (а не 19). Кроме того, обнаружен один старый внутренний дубликат: `src:byrne-2009` ↔ `src:ethology/byrne-bates-2009-cognition` (один DOI `10.3819/ccbr.2009.40009`).
2. **Все 17 канонических черновых уроков структурно валидны** по реальной схеме (`type`, `correct_index`, `source_refs`, `exercise_support`, 4 карточки, 6 заданий, 7 EN-записей, нет коллизий ID). Но во всех 28 файлах отсутствует `lesson.unit_id` и `tr.src_hash = null`, а у `2-13-v2` и `9-13` правильный ответ — **самый длинный во всех 6 из 6 заданий** (у `8-6-v2` и `9-12` — 5 из 6).
3. **В `lsn-slone-9-11-v2.json` найдены две явные синтаксические ошибки в `card[0]`** (одна в RU, одна в EN), поэтому публиковать `9-11-v2` «как есть» нельзя — сначала точечная правка текста.
4. **Все 20 опубликованных уроков «без EN» на самом деле уже имеют полные английские переводы (20/20 уроков и 120/120 заданий)** в `content/i18n/en/slonovedenie.json`. Они не попали в `public/content/i18n/en/courses/slonovedenie.json` исключительно из-за `src_hash: null` (у всех 65 опубликованных EN-уроков хэш проставлен, у всех 20 отсутствующих — `null`).
5. **Все 7 черновых заданий** (`ex:slon-1-11-04` и `ex:slon-6-12-01..06`) уже имеют EN-переводы в `content/i18n/en/slonovedenie.json`, но ссылаются на один вторичный обзор (`src:ethology/byrne-bates-2009-cognition`) с `verified: false` и `exercise_support: null`; в `ex:slon-6-12-04` есть опечатка `Yokayama` вместо `Yokoyama`.

---

## 1. Реестр источников (разбор всех 19 незарегистрированных `source_id`)

### 1.1. Конфликты и дубликаты (4 из 19 — НЕ добавлять повторно!)

| Незарегистрированный ID в черновиках | Существующая запись в `content/sources.json` | DOI (совпадает на 100%) | Затронутые черновые уроки | Требуемое действие (после одобрения) |
| --- | --- | --- | --- | --- |
| `src:cognition/plotnik-2011-cooperation` | **`src:plotnik-2011`** (`verified`, checked 2026-12-04) | `10.1073/pnas.1101765108` | `lsn:slon-6-13` (`6-13-v2`) | Перепривязать `lesson.source_ids` и `exercises[].source_refs` на `src:plotnik-2011` |
| `src:conservation/pecnerova-2026-genomics` | **`src:evolution/pecnerova-2026-connectivity`** (`verified`, checked 2026-12-11) | `10.1038/s41467-026-71262-w` | `lsn:slon-7-12`, `lsn:slon-8-6` (`8-6-v2`) | Перепривязать `lesson.source_ids` и `exercises[].source_refs` на `src:evolution/pecnerova-2026-connectivity` |
| `src:ecology/fernando-2003-borneo-dna` | **`src:fernando-2003`** (`verified`, checked 2026-12-04) | `10.1371/journal.pbio.0000006` | `lsn:slon-8-10` | Перепривязать `lesson.source_ids` и `exercises[].source_refs` на `src:fernando-2003` |
| `src:ethology/gravett-2017-wild-sleep` | **`src:gravett-2017`** (`verified`, checked 2026-12-04) | `10.1371/journal.pone.0171903` | `lsn:slon-3-10` (`3-10-v2`) | Перепривязать `lesson.source_ids` и `exercises[].source_refs` на `src:gravett-2017` |

**Бонусный найденный конфликт (вне этих 19, но важен для `1-11` и `6-12`):**
- `src:byrne-2009` и `src:ethology/byrne-bates-2009-cognition` в `content/sources.json` — оба `verified`, оба имеют DOI `10.3819/ccbr.2009.40009` (*Elephant cognition in primate perspective*). Не объединять автоматически; зафиксировано на решение пользователя.

---

### 1.2. Подготовленные записи для `content/sources.json` (15 действительно новых источников)

Схема строго соответствует существующим записям `content/sources.json` (`id`, `kind`, `title`, `authors`, `year`, `doi`/`url`, `rights`, `bibliography_status`, `citation`, `checked_via`, `checked_at`).

> **Важно о `bibliography_status`:** ни один из 15 не помечен здесь `verified` без прямой сверки издателя/Crossref (для 4 статей Frontiers, `Campos-Arceiz 2011`, `GFAS 2019` и `Olson 2004` выполнены контрольные веб-проверки названия/DOI/URL; перед установкой `verified` в `sources.json` рекомендуется финальная проверка через Crossref/PDF). Поле `checked_at` при внесении выставить фактической датой.

```json
[
  {
    "id": "src:cognition/li-2021-cooperation-competition",
    "kind": "paper",
    "title": "Cooperating elephants mitigate competition until the stakes get too high",
    "authors": ["Li L.-L.", "Plotnik J. M.", "Xia S.-W.", "Meaux E.", "Quan R.-C."],
    "year": 2021,
    "doi": "10.1371/journal.pbio.3001391",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Li L.-L., Plotnik J. M., Xia S.-W., Meaux E., Quan R.-C. (2021). Cooperating elephants mitigate competition until the stakes get too high. PLOS Biology, 19(9), e3001391. https://doi.org/10.1371/journal.pbio.3001391",
    "checked_via": "Локальный slon-wave2_verify.md; требуется финальная сверка Crossref"
  },
  {
    "id": "src:cognition/smet-byrne-2013-pointing",
    "kind": "paper",
    "title": "African Elephants Can Use Human Pointing Cues to Find Hidden Food",
    "authors": ["Smet A. F.", "Byrne R. W."],
    "year": 2013,
    "doi": "10.1016/j.cub.2013.08.037",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Smet A. F., Byrne R. W. (2013). African Elephants Can Use Human Pointing Cues to Find Hidden Food. Current Biology, 23(20), 2033–2037. https://doi.org/10.1016/j.cub.2013.08.037",
    "checked_via": "Локальный slon-wave2_verify.md; требуется финальная сверка Crossref"
  },
  {
    "id": "src:cognition/plotnik-2013-visual-cues",
    "kind": "paper",
    "title": "Visual Cues Given by Humans Are Not Sufficient for Asian Elephants (Elephas maximus) to Find Hidden Food",
    "authors": ["Plotnik J. M.", "Pokorny J. J.", "Keratimanochaya T.", "Webb C.", "Beronja H. F.", "Hennessy A.", "et al.", "Clayton N. S."],
    "year": 2013,
    "doi": "10.1371/journal.pone.0061174",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Plotnik J. M., Pokorny J. J., Keratimanochaya T. et al. (2013). Visual Cues Given by Humans Are Not Sufficient for Asian Elephants (Elephas maximus) to Find Hidden Food. PLOS ONE, 8(4), e61174. https://doi.org/10.1371/journal.pone.0061174",
    "checked_via": "Локальный slon-wave2_verify.md; дополнить полный список авторов и сверить Crossref"
  },
  {
    "id": "src:cognition/jim-2021-reputation",
    "kind": "paper",
    "title": "Investigating Indirect and Direct Reputation Formation in Asian Elephants (Elephas maximus)",
    "authors": ["Jim H.-L.", "Plooij L. J.", "Plotnik J. M."],
    "year": 2021,
    "doi": "10.3389/fpsyg.2020.604372",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Jim H.-L., Plooij L. J., Plotnik J. M. (2021). Investigating Indirect and Direct Reputation Formation in Asian Elephants (Elephas maximus). Frontiers in Psychology, 11, 604372. https://doi.org/10.3389/fpsyg.2020.604372",
    "checked_via": "Локальный slon-wave2_verify.md (уточнить год публикации онлайн/тома: 2020 vs 2021 по Crossref)"
  },
  {
    "id": "src:ethology/holdgate-2016-zoo-recumbence",
    "kind": "paper",
    "title": "Recumbence Behavior in Zoo Elephants: Determination of Patterns and Frequency of Recumbent Rest and Associated Environmental and Social Factors",
    "authors": ["Holdgate M. R.", "Meehan C. L.", "Hogan J. N.", "Miller L. J.", "Soltis J.", "Andrews J.", "Shepherdson D. J."],
    "year": 2016,
    "doi": "10.1371/journal.pone.0153301",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Holdgate M. R., Meehan C. L., Hogan J. N., Miller L. J., Soltis J., Andrews J., Shepherdson D. J. (2016). Recumbence Behavior in Zoo Elephants: Determination of Patterns and Frequency of Recumbent Rest and Associated Environmental and Social Factors. PLOS ONE, 11(7), e0153301. https://doi.org/10.1371/journal.pone.0153301",
    "checked_via": "Локальный slon-wave2_verify.md; требуется финальная сверка Crossref"
  },
  {
    "id": "src:ecology/ong-2023-ecological-filters",
    "kind": "paper",
    "title": "Asian elephants as ecological filters in Sundaic forests",
    "authors": ["Ong L.", "Tan W. H.", "Davenport L. C.", "McConkey K. R.", "Mat Amin M. K.", "Campos-Arceiz A.", "Terborgh J. W."],
    "year": 2023,
    "doi": "10.3389/ffgc.2023.1143633",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Ong L., Tan W. H., Davenport L. C., McConkey K. R., Mat Amin M. K., Campos-Arceiz A., Terborgh J. W. (2023). Asian elephants as ecological filters in Sundaic forests. Frontiers in Forests and Global Change, 6, 1143633. https://doi.org/10.3389/ffgc.2023.1143633",
    "checked_via": "slon-8-7-8-11_verify-v2.md + контрольный веб-поиск DOI (подтверждён)"
  },
  {
    "id": "src:ecology/campos-arceiz-2011-dispersal",
    "kind": "paper",
    "title": "Megagardeners of the forest – the role of elephants in seed dispersal",
    "authors": ["Campos-Arceiz A.", "Blake S."],
    "year": 2011,
    "doi": "10.1016/j.actao.2011.01.014",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Campos-Arceiz A., Blake S. (2011). Megagardeners of the forest – the role of elephants in seed dispersal. Acta Oecologica, 37(6), 542–553. https://doi.org/10.1016/j.actao.2011.01.014",
    "checked_via": "slon-8-7-8-11_verify-v2.md + веб-поиск DOI (в verify-доке DOI отсутствовал; найден 10.1016/j.actao.2011.01.014)"
  },
  {
    "id": "src:ecology/mcconkey-2018-platymitra",
    "kind": "paper",
    "title": "Different megafauna vary in their seed dispersal effectiveness of the megafaunal fruit Platymitra macrocarpa (Annonaceae)",
    "authors": ["McConkey K. R.", "Nathalang A.", "Brockelman W. Y.", "Saralamba C.", "Santon J.", "Matmoon U.", "Somnuk R.", "Srinoppawan K."],
    "year": 2018,
    "doi": "10.1371/journal.pone.0198960",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "McConkey K. R. et al. (2018). Different megafauna vary in their seed dispersal effectiveness of the megafaunal fruit Platymitra macrocarpa (Annonaceae). PLOS ONE, 13(7), e0198960. https://doi.org/10.1371/journal.pone.0198960",
    "checked_via": "slon-8-7-8-11_verify-v2.md; требуется финальная сверка Crossref"
  },
  {
    "id": "src:ecology/thapa-2019-nepal-churia",
    "kind": "paper",
    "title": "Elephant (Elephas maximus) temporal activity, distribution, and habitat use patterns on the tiger's forgotten trails across the seasonally dry, subtropical, hilly Churia forests of Nepal",
    "authors": ["Thapa K.", "Kelly M. J.", "Pradhan N. M. B."],
    "year": 2019,
    "doi": "10.1371/journal.pone.0216504",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Thapa K., Kelly M. J., Pradhan N. M. B. (2019). Elephant (Elephas maximus) temporal activity, distribution, and habitat use patterns on the tiger's forgotten trails across the seasonally dry, subtropical, hilly Churia forests of Nepal. PLOS ONE, 14(5), e0216504. https://doi.org/10.1371/journal.pone.0216504",
    "checked_via": "slon-8-7-8-11_verify-v2.md; требуется финальная сверка Crossref"
  },
  {
    "id": "src:ecology/alfred-2012-borneo-homerange",
    "kind": "paper",
    "title": "Home Range and Ranging Behaviour of Bornean Elephant (Elephas maximus borneensis) Females",
    "authors": ["Alfred R.", "Ahmad A. H.", "Payne J.", "Williams C.", "Ambu L. N.", "How P. M.", "Goossens B."],
    "year": 2012,
    "doi": "10.1371/journal.pone.0031400",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Alfred R. et al. (2012). Home Range and Ranging Behaviour of Bornean Elephant (Elephas maximus borneensis) Females. PLOS ONE, 7(2), e31400. https://doi.org/10.1371/journal.pone.0031400",
    "checked_via": "slon-8-7-8-11_verify-v2.md; требуется финальная сверка Crossref"
  },
  {
    "id": "src:ecology/othman-2022-sabah-oilpalm",
    "kind": "paper",
    "title": "Understanding barriers and benefits to adopting elephant coexistence practices in oil palm plantation landscapes in Lower Kinabatangan, Sabah",
    "authors": ["Othman N.", "Goossens B.", "Cheah C.", "et al."],
    "year": 2022,
    "doi": "10.3389/fcosc.2022.989833",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Othman N., Goossens B., Cheah C. et al. (2022). Understanding barriers and benefits to adopting elephant coexistence practices in oil palm plantation landscapes in Lower Kinabatangan, Sabah. Frontiers in Conservation Science, 3, 989833. https://doi.org/10.3389/fcosc.2022.989833",
    "checked_via": "slon-8-7-8-11_verify-v2.md + контрольный веб-поиск DOI (подтверждён; дополнить полный список авторов)"
  },
  {
    "id": "src:ecology/anoop-2023-wayanad-hec",
    "kind": "paper",
    "title": "Elephants in the farm – changing temporal and seasonal patterns of human-elephant interactions in a forest-agriculture matrix in the Western Ghats, India",
    "authors": ["Anoop N. R.", "Krishnan S.", "Ganesh T."],
    "year": 2023,
    "doi": "10.3389/fcosc.2023.1142325",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Anoop N. R., Krishnan S., Ganesh T. (2023). Elephants in the farm – changing temporal and seasonal patterns of human-elephant interactions in a forest-agriculture matrix in the Western Ghats, India. Frontiers in Conservation Science, 4, 1142325. https://doi.org/10.3389/fcosc.2023.1142325",
    "checked_via": "slon-8-7-8-11_verify-v2.md + контрольный веб-поиск DOI (подтверждён)"
  },
  {
    "id": "src:ecology/wong-2021-malaysia-planning",
    "kind": "paper",
    "title": "Living With Elephants: Evidence-Based Planning to Conserve Wild Elephants in a Megadiverse South East Asian Country",
    "authors": ["Wong E. P.", "Campos-Arceiz A.", "Zulaikha N.", "et al."],
    "year": 2021,
    "doi": "10.3389/fcosc.2021.682590",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Wong E. P., Campos-Arceiz A., Zulaikha N. et al. (2021). Living With Elephants: Evidence-Based Planning to Conserve Wild Elephants in a Megadiverse South East Asian Country. Frontiers in Conservation Science, 2, 682590. https://doi.org/10.3389/fcosc.2021.682590",
    "checked_via": "slon-8-7-8-11_verify-v2.md + контрольный веб-поиск DOI (подтверждён; дополнить полный список авторов)"
  },
  {
    "id": "src:guide/gfas-2019-sanctuaries",
    "kind": "report",
    "title": "Standards for Elephant Sanctuaries (Version: December 2019)",
    "authors": ["Global Federation of Animal Sanctuaries (GFAS)"],
    "year": 2019,
    "url": "https://sanctuaryfederation.org/wp-content/uploads/2020/02/ElephantStandard2019.pdf",
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Global Federation of Animal Sanctuaries (2019, December). Standards for Elephant Sanctuaries. https://sanctuaryfederation.org/wp-content/uploads/2020/02/ElephantStandard2019.pdf",
    "checked_via": "slon-9-13_verify.md + веб-поиск прямой ссылки PDF (проверить доступность ссылки при внесении)"
  },
  {
    "id": "src:guide/ehrg-2004",
    "kind": "book",
    "title": "Elephant Husbandry Resource Guide",
    "authors": ["Olson D. (ed.)"],
    "year": 2004,
    "rights": "link_only",
    "bibliography_status": "unverified",
    "citation": "Olson D. (ed.) (2004). Elephant Husbandry Resource Guide. Allen Press, Lawrence, KS (при участии AZA Elephant TAG, EMA и IEF).",
    "checked_via": "slon-9-13_verify.md, slon-wave-abc-integration-guide.md + веб-поиск (издатель Allen Press подтверждён; ISBN не подтверждён — оставить пустым)"
  }
]
```

*(Заметка: `kind` ограничен принятыми в `content/sources.json` значениями `paper` / `book` / `report` — проверьте, допускает ли схема значение `guide`, прежде чем менять.)*

---

## 2. Таблица готовности всех 17 уникальных черновых уроков

Общая техническая особенность всех 17 канонических файлов:
- JSON синтаксически корректен; везде **4 карточки**, **6 заданий** (`single_choice`, по 4 уникальных варианта, валидный `correct_index`), у всех 6 заданий есть `source_refs` и `exercise_support`, у всех 7 переводимых элементов есть EN-текст (с совпадающим числом карточек и вариантов).
- **Общие недостающие поля перед публикацией:** отсутствует `lesson.unit_id` (нужен при импорте в этап) и у всех 7 EN-записей `src_hash: null` (заполняется скриптом `scripts/content/i18n-stamp.ts`).
- **Индикатор качества тестов (`longest`):** сколько раз из 6 правильный вариант является самым длинным по символам (сигнал для возможной редактуры дистракторов, не жёсткий блокер).
- Старые `v1`-файлы **не удалять и не объединять автоматически**.

| ID | Целевой этап | Канонический файл | v1 (сохранить) | RU / EN | Источники (в реестре / дубль / новый) | Научная сверка | JSON / задания (`longest`) | Что мешает интеграции |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lsn:slon-2-13` | `unit:slon-2` | `lsn-slone-2-13-v2.json` | `2-13.json` | RU ✓ / EN (draft, hash=null) | 6 / 0 / **0** (все есть) | `slon-2-13_verify-v2.md` (снята «40 км/ч») | OK (**6/6**!) | `unit_id`, `src_hash`; желательна правка длины ответов (**6/6** самых длинных!) |
| `lsn:slon-2-14` | `unit:slon-2` | `lsn-slone-2-14.json` | — | RU ✓ / EN (draft, hash=null) | 7 / 0 / **0** (все есть) | `slon-2-13-2-14_verify.md` | OK (4/6) | `unit_id`, `src_hash` (технически почти готов!) |
| `lsn:slon-3-9` | `unit:slon-3` | `lsn-slone-3-9-v2.json` | `3-9.json` | RU ✓ / EN (draft, hash=null) | 5 / 0 / **0** (все есть) | `slon-3-9_verify-v2.md` (сняты Wright & Luck; уточнён Lueders 2019) | OK (4/6) | `unit_id`, `src_hash` (технически почти готов!) |
| `lsn:slon-3-10` | `unit:slon-3` | `lsn-slone-3-10-v2.json` | `3-10.json` | RU ✓ / EN (draft, hash=null) | 0 / **1 дубль** (`gravett-2017`) / 0 | `slon-wave2_verify.md` + прямой diff v1→v2 (6 RU, 2 TR) | OK (4/6) | Замена дубля на `src:gravett-2017`, `unit_id`, `src_hash`; нет отдельного `v2`-verify |
| `lsn:slon-3-11` | `unit:slon-3` | `lsn-slone-3-11-v2.json` | `3-11.json` | RU ✓ / EN (draft, hash=null) | 0 / 0 / **1 новый** (`holdgate-2016`) | `slon-wave2_verify.md` + прямой diff v1→v2 (18 RU) | OK (2/6) | Регистрация `holdgate-2016`, `unit_id`, `src_hash`; нет отдельного `v2`-verify |
| `lsn:slon-6-13` | `unit:slon-6` | `lsn-slone-6-13-v2.json` | `6-13.json` | RU ✓ / EN (draft, hash=null) | 0 / **1 дубль** (`plotnik-2011`) / **1 новый** (`li-2021`) | `slon-wave2_verify.md` + прямой diff v1→v2 (3 RU, 2 TR) | OK (2/6) | Замена дубля на `src:plotnik-2011`, регистрация `li-2021`, `unit_id`, `src_hash` |
| `lsn:slon-6-14` | `unit:slon-6` | `lsn-slone-6-14-v2.json` | `6-14.json` | RU ✓ / EN (draft, hash=null) | 0 / 0 / **3 новых** (`smet-byrne-2013`, `plotnik-2013`, `jim-2021`) | `slon-wave2_verify.md` + прямой diff v1→v2 (6 RU, 1 TR) | OK (1/6) | Регистрация 3 источников (сверить год `jim-2021`: 2020/2021), `unit_id`, `src_hash` |
| `lsn:slon-7-12` | `unit:slon-7` | `lsn-slone-7-12.json` | — | RU ✓ / EN (draft, hash=null) | 0 / **1 дубль** (`pecnerova-2026-connectivity`) / 0 | `slon-7-12-8-6_verify.md` | OK (3/6) | Замена дубля на `src:evolution/pecnerova-2026-connectivity`, `unit_id`, `src_hash` |
| `lsn:slon-8-6` | `unit:slon-8` | `lsn-slone-8-6-v2.json` | `8-6.json` | RU ✓ / EN (draft, hash=null) | 5 / **1 дубль** (`pecnerova-2026-connectivity`) / 0 | `slon-8-6_verify-v2.md` (сняты 26–60 т/га) | OK (**5/6**) | Замена дубля на `src:evolution/pecnerova-2026-connectivity`, `unit_id`, `src_hash`; длина ответов 5/6 |
| `lsn:slon-8-7` | `unit:slon-8` | `lsn-slone-8-7.json` | — | RU ✓ / EN (draft, hash=null) | 0 / 0 / **2 новых** (`ong-2023`, `campos-arceiz-2011`) | `slon-8-7-8-11_verify-v2.md` | OK (4/6) | Регистрация 2 источников (включая найденный DOI `10.1016/j.actao.2011.01.014`), `unit_id`, `src_hash` |
| `lsn:slon-8-8` | `unit:slon-8` | `lsn-slone-8-8-v2.json` | `8-8.json` | RU ✓ / EN (draft, hash=null) | 0 / 0 / **2 новых** (`campos-arceiz-2011`, `mcconkey-2018`) | `slon-8-7-8-11_verify-v2.md` (малая выборка McConkey: 3/91, n=75) | OK (4/6) | Регистрация 2 источников, `unit_id`, `src_hash` |
| `lsn:slon-8-9` | `unit:slon-8` | `lsn-slone-8-9-v2.json` | `8-9.json` | RU ✓ / EN (draft, hash=null) | 0 / 0 / **2 новых** (`thapa-2019`, `anoop-2023`) | `slon-8-7-8-11_verify-v2.md` (исправлено ~53% за 1950–1980; часть данных — неопубл. Anoop & Ganesh) | OK (4/6) | Регистрация 2 источников, `unit_id`, `src_hash`; перепроверить опору на неопубл. оценки |
| `lsn:slon-8-10` | `unit:slon-8` | `lsn-slone-8-10.json` | — | RU ✓ / EN (draft, hash=null) | 0 / **1 дубль** (`fernando-2003`) / **2 новых** (`alfred-2012`, `othman-2022`) | `slon-8-7-8-11_verify-v2.md` | OK (4/6) | Замена дубля на `src:fernando-2003`, регистрация 2 источников, `unit_id`, `src_hash` |
| `lsn:slon-8-11` | `unit:slon-8` | `lsn-slone-8-11-v2.json` | `8-11.json` | RU ✓ / EN (draft, hash=null) | 0 / 0 / **2 новых** (`anoop-2023`, `wong-2021`) | `slon-8-7-8-11_verify-v2.md` (отделён первичный опрос от вторичных цитат) | OK (4/6) | Регистрация 2 источников, `unit_id`, `src_hash` |
| `lsn:slon-9-11` | `unit:slon-9` *(уже опубл. v1)* | `lsn-slone-9-11-v2.json` | `9-11.json` (=опубл.) | RU ✓ / EN (опубл. + v2 draft) | 2 / 0 / **0** (все есть) | `slon-9-11_verify-v2.md` | OK (4/6) | **Две опечатки/обрыва фразы в `card[0]` (RU и EN)!** Подробно — в Разделе 3 |
| `lsn:slon-9-12` | `unit:slon-9` *(уже опубл.)* | `lsn-slone-9-12.json` | — | RU ✓ / EN (опубл.) | 1 / 0 / **0** (все есть) | `slon-9-11-9-12_verify.md` | OK (**5/6**) | Уже опубликован; лишь косметическая разница числительных (`5–7` vs `пятью–семью`, `2000` vs `два тысячелетия`) |
| `lsn:slon-9-13` | `unit:slon-9` | `lsn-slone-9-13.json` | — | RU ✓ / EN (draft, hash=null) | 2 / 0 / **2 новых** (`gfas-2019`, `ehrg-2004`) | `slon-9-13_verify.md` | OK (**6/6**!) | Регистрация 2 источников, `unit_id`, `src_hash`; желательна правка длины ответов (**6/6** самых длинных!) |

---

## 3. Обновление опубликованного `lsn:slon-9-11` (`v1` → `v2`)

### 3.1. Все содержательные различия между опубликованным `9-11` (`v1`) и `lsn-slone-9-11-v2.json`

| Элемент | Опубликованный `9-11` (`v1`) | Подготовленный `9-11-v2` | Оценка |
| --- | --- | --- | --- |
| `title`, `source_ids`, `id` | Идентичны | Идентичны | Без изменений |
| **RU `card[0]`** (начало) | «Четыре тысячи лет назад дикие азиатские слоны обитали даже в районе будущего Пекина…» | «**По данным Вэня Хуаньжаня (в изложении Элвина, 2004),** четыре тысячи лет назад дикие азиатские слоны обитали…» | **Полезное научное уточнение** (снято утверждение без атрибуции) |
| **RU `card[0]`** (3-е предложение) | «**Позднее Вэнь Хуаньжань** по 90 точкам находок и хроник восстановил карту…» | «По 90 точкам находок и хроник **восстановил** карту…» | **ОШИБКА (потеряно подлежащее!)** — исправить на «По 90 точкам находок и хроник **он восстановил** карту…» |
| **RU `card[3]`** | «…(168–400 особей **по оценкам конца XX века**)…» | «…(168–400 особей **по приведённым Траутманном оценкам Вэня Хуаньжаня**)…» | **Полезное научное уточнение** (прозрачная вторичная атрибуция) |
| **RU `card[1]`, `card[2]`** | Без изменений | Без изменений | — |
| **RU `exercises[0..5]`** | Идентичны (`0` отличий по `prompt`, `options`, `correct_index`, `explanation`, `option_notes`) | Идентичны | **0 изменений** |
| **EN `card[0]`** (начало + 3-е предл.) | «Four thousand years ago… **Later, Wen Huanran mapped** 90 historical and fossil records to trace their retreat:» | «**According to Wen Huanran (cited in Elvin, 2004),** four thousand years ago… Mapping 90 historical and fossil records, **Wen to trace** their retreat:» | **ОШИБКА (сломан глагол в EN!)** — исправить на «…**Wen traced** their retreat:» |
| **EN `card[3]`** | «…(168–400 animals **by late-twentieth-century estimates**)…» | «…(168–400 animals **per Wen Huanran's estimates cited by Trautmann**)…» | **Корректно** |
| **EN `exercises[0..5]`** | Идентичны | Идентичны | **0 изменений** |
| `exercise_support` | В `public/content/courses/slonovedenie.json` вырезается сборщиком (`[]`) | Присутствует для всех 6 заданий | Сохранится в исходнике `content/path/` |
| `review.status` | `verified / editorial` (2026-12-21) | `draft` | При переносе обновить `notes` и `reviewed_at`, не роняя статус в `draft` |

### 3.2. Проверка влияния на ID, прогресс пользователей и ссылки
- **ID урока и заданий:** `lsn:slon-9-11` и `ex:slon-9-11-01..06` **полностью совпадают**. Прогресс пользователей, ключи `localStorage`, закладки и история ответов **не нарушатся**.
- **Связанные файлы в репозитории (все ссылки идут по стабильным ID):**
  - `src/content-model/taught.allowlist.json` (`ex:slon-9-11-01..06` — без изменений);
  - `content/bank/slonovedenie/_curated.json` (6 записей — без изменений);
  - `content/path/01-slonovedenie/levels/09-slon-9.json` (исходник урока — **точка правки**);
  - `content/i18n/en/slonovedenie.json` (EN-запись урока — **точка правки + перештамповка `src_hash`**);
  - `content/id-map.json` (0 строк с `slon-9-11` — затронуто не будет);
  - `src/content-model/taught.test.ts` и `src/site/interleave.test.ts` (используют стабильный ID).

### 3.3. Безопасный план обновления `9-11` (НЕ выполнять до одобрения)
1. Исправить **2 опечатки в `card[0]`** (RU: «он восстановил», EN: «Wen traced») — либо в копии, либо прямо при переносе в исходник `09-slon-9.json` (сохраняя оригинальный `lsn-slone-9-11-v2.json` как архив или создав `v3`/исправление по решению пользователя).
2. Обновить `cards[0]` и `cards[3]` (и `review.notes`/`reviewed_at`) в `content/path/01-slonovedenie/levels/09-slon-9.json`, не трогая `exercises[]`, `id`, `unit_id`, `status`.
3. Обновить `text.cards[0]` и `text.cards[3]` для `lsn:slon-9-11` в `content/i18n/en/slonovedenie.json` и сбросить/пересчитать `src_hash` скриптом `npx tsx scripts/content/i18n-stamp.ts`.
4. Пересобрать `public/content/` (через штатный `build-site-data.ts`) и прогнать тесты (`taught.test.ts`, `interleave.test.ts`, `check.ts`).
5. Оставить `lsn-slone-9-11.json` и `lsn-slone-9-11-v2.json` в архиве без удаления.

---

## 4. Разбор 7 черновых заданий в опубликованных уроках

Все 7 заданий имеют: `review.status = "draft"`, `review.level = "editorial"`, `reviewed_at = "2026-12-14"`, `source_refs[0].source_id = "src:ethology/byrne-bates-2009-cognition"`, `basis = "full_text"`, **`verified = false`**, `exercise_support = null`, **EN-перевод уже есть в `content/i18n/en/slonovedenie.json` (`src_hash: null`)**.

| ID задания | Урок | Краткая суть и проверка фактов | Найденные замечания | Рекомендация |
| --- | --- | --- | --- | --- |
| `ex:slon-1-11-04` | `lsn:slon-1-11` (остальные 5 заданий — `verified`) | Намиб: частота посещения водопоев >60 км друг от друга (~раз в 4 дня, ссылка на Viljoen 1989 через Byrne & Bates 2009) | Карточка `card[2]` («Слоны пустыни: Намиб и Мали») **уже раскрывает тему**, цитата есть в `evidence_note`, но `verified: false`, `support: null` и ссылка вторичная | **Проверить цитату Viljoen (1989) в полном тексте Byrne & Bates (2009), добавить `exercise_support` на `card[2]` и довести до `verified/editorial`** (не удалять!) |
| `ex:slon-6-12-01` | `lsn:slon-6-12` (6 из 6 заданий — `draft`!) | Плотник (2006): ложное мечение (*sham marking*), 1 из 3 самок отошла на 7 мин от зеркала | Утверждение о «7 мин» и «отличии от обезьян» передано **через вторичный обзор** (в `sources.json` есть первоисточник `src:plotnik-2006`!) | **Проверить по первоисточнику `src:plotnik-2006`**, привязать к `card[0]`, затем перевести в `verified/editorial` |
| `ex:slon-6-12-02` | `lsn:slon-6-12` | Повинелли (1989): критика краткого привыкания к зеркалу (несколько дней против недель/месяцев) | Вторичная ссылка на Byrne & Bates (2009); хорошо сформулирована методологическая оговорка | **Проверить точность цитаты в Byrne & Bates (2009), добавить `exercise_support` и перевести в `verified/editorial`** |
| `ex:slon-6-12-03` | `lsn:slon-6-12` | Ириэ-Сугимото (2008): счёт без эффектов диспарности (6:5 vs 5:1) и величины (до 12); точность 67–89% / 72–82% | Точные числовые проценты переданы **через вторичный обзор**, стоит сверить с исходным текстом (или первоисточником Irie-Sugimoto et al., 2008) | **Оставить `draft` до сверки цифр**; при подтверждении — довести до `verified/editorial` |
| `ex:slon-6-12-04` | `lsn:slon-6-12` | Бейтс (2007): разделение запаха (красные ткани масаи/камба/чистая) и цвета (белая/красная), дихромазия (Yokoyama, 2005) | **Опечатка в `evidence_note`**: `Yokayama 2005` → правильно **`Yokoyama`**; в `sources.json` уже есть **`src:bates-2007`!** | **Исправить опечатку `Yokoyama`, сверить с `src:bates-2007`**, добавить `exercise_support` и перевести в `verified/editorial` |
| `ex:slon-6-12-05` | `lsn:slon-6-12` | Примеры орудий: мухогонки (Hart et al., 2001) и метание грязи в носорога (Wickler & Seibt, 1997) | Вторичная ссылка на Byrne & Bates (2009); фактура классическая, но требуется проверка `verified: true` по обзору/первоисточникам | **Проверить формулировку и довести до `verified/editorial`** (также отметить пересечение темы с `lsn:slon-6-8`) |
| `ex:slon-6-12-06` | `lsn:slon-6-12` | Бейтс (2008b): отслеживание ≥17 родственниц по запаху мочи (впереди/позади/отсутствует) | В `sources.json` уже есть **`src:bates-2008`!** Сейчас ссылка идёт только на вторичный обзор | **Сверить с `src:bates-2008`**, добавить `exercise_support` на `card[3]` и перевести в `verified/editorial` |

**Итого по 7 заданиям:** удалять ничего не нужно — все 7 содержательны и соответствуют карточкам своих уроков, но для `6-12` (где сейчас 100% заданий в `draft`) желательна прямая сверка 3 чисел/фактов с уже имеющимися в `sources.json` первоисточниками (`src:plotnik-2006`, `src:bates-2007`, `src:bates-2008`) и исправление опечатки `Yokoyama`.

---

## 5. Английские переводы (20 опубликованных уроков без EN-оверлея)

**Главный результат проверки:** все **20 из 20** уроков и **120 из 120** их заданий **уже переведены на английский язык** и лежат в **`content/i18n/en/slonovedenie.json`** (все со статусом `review.status: "draft"` и **`src_hash: null`**). В `public/content/i18n/en/courses/slonovedenie.json` они не попали именно из-за `src_hash: null`.

*(Дополнительно: `lsn:slon-5-5` и `lsn:slon-5-6` также имеют архивные копии в `workshop/01-lessons/04-archive/slonovedenie/` и verify-файл `workshop/02-library/04-verification/slon-5-5-5-6_verify.md`.)*

| Приоритет | Этап | ID урока | Название | EN в `content/i18n/en/slonovedenie.json` | Другие копии / примечание |
| --- | --- | --- | --- | --- | --- |
| **P0** *(начало курса + 60% Этапа 5)* | `unit:slon-1` | `lsn:slon-1-10` | Карта мира слонов: где живут три вида | Урок + 6/6 зад. (`hash: null`) | — |
| **P0** | `unit:slon-1` | `lsn:slon-1-11` | Дома слонов: саванна, лес, пустыня и парки | Урок + 6/6 зад. (`hash: null`) | `ex:slon-1-11-04` в `draft` |
| **P0** | `unit:slon-5` | `lsn:slon-5-5` | Муст: химия, гормоны и поведение | Урок + 6/6 зад. (`hash: null`) | Архив `04-archive/slonovedenie/lsn-slone-5-5.json` |
| **P0** | `unit:slon-5` | `lsn:slon-5-6` | Беременность и роды: 22 месяца ожидания | Урок + 6/6 зад. (`hash: null`) | Архив `04-archive/slonovedenie/lsn-slone-5-6.json` |
| **P0** | `unit:slon-5` | `lsn:slon-5-7` | Эстральный цикл самки: гормоны и овуляция | Урок + 6/6 зад. (`hash: null`) | — |
| **P0** | `unit:slon-5` | `lsn:slon-5-8` | Детство слонёнка: отлучение, алломатери и уход самцов | Урок + 6/6 зад. (`hash: null`) | — |
| **P0** | `unit:slon-5` | `lsn:slon-5-9` | Спаривание: поведение в эструсе и уход за самкой | Урок + 6/6 зад. (`hash: null`) | — |
| **P0** | `unit:slon-5` | `lsn:slon-5-10` | Половое созревание: первый эструс и возраст первых родов | Урок + 6/6 зад. (`hash: null`) | — |
| **P1** *(ключевые уроки середины)* | `unit:slon-2` | `lsn:slon-2-11` | Хобот как рука: ловкость и захваты | Урок + 6/6 зад. (`hash: null`) | — |
| **P1** | `unit:slon-2` | `lsn:slon-2-12` | День еды: сколько и как ест слон | Урок + 6/6 зад. (`hash: null`) | Кандидат на перенос в Этап 3 |
| **P1** | `unit:slon-3` | `lsn:slon-3-7` | Слух слона: от гигантских ушей к инфразвуку | Урок + 6/6 зад. (`hash: null`) | Кандидат на перенос в Этап 2 |
| **P1** | `unit:slon-3` | `lsn:slon-3-8` | Глаза и обоняние: как слон видит мир | Урок + 6/6 зад. (`hash: null`) | Кандидат на перенос в Этап 2 |
| **P1** | `unit:slon-6` | `lsn:slon-6-11` | Эмпатия и прощание: как слоны относятся к смерти | Урок + 6/6 зад. (`hash: null`) | — |
| **P1** | `unit:slon-6` | `lsn:slon-6-12` | Я и другие: зеркало, числа и понимание людей | Урок + 6/6 зад. (`hash: null`) | Все 6/6 заданий в `draft` |
| **P2** *(завершающие этапы)* | `unit:slon-4` | `lsn:slon-4-10` | Социальная сеть стада: роли и связи | Урок + 6/6 зад. (`hash: null`) | — |
| **P2** | `unit:slon-4` | `lsn:slon-4-11` | Старение матриархов и коллективная память стада | Урок + 6/6 зад. (`hash: null`) | — |
| **P2** | `unit:slon-7` | `lsn:slon-7-10` | Родословная слонов: от фосфатерия до мастодонтов | Урок + 6/6 зад. (`hash: null`) | — |
| **P2** | `unit:slon-7` | `lsn:slon-7-11` | Зубы в эволюции: как появился шестой моляр | Урок + 6/6 зад. (`hash: null`) | — |
| **P2** | `unit:slon-9` | `lsn:slon-9-9` | Слоны и масаи: как дикие слоны учатся жить рядом с людьми | Урок + 6/6 зад. (`hash: null`) | — |
| **P2** | `unit:slon-9` | `lsn:slon-9-10` | Коридоры, транслокации и туризм: мирные инструменты охраны | Урок + 6/6 зад. (`hash: null`) | — |

**Техническое действие для публикации (после одобрения и быстрой вычитки EN):** запустить штатный `npx tsx scripts/content/i18n-stamp.ts`, затем `build-site-data.ts` — это закроет **все 20 EN-пробелов сразу** (без нового перевода с нуля!).

---

## 6. Сводная группировка задач

### А. Готово к интеграции (после простановки `unit_id` и `src_hash`)
- **2 новых урока с уже зарегистрированными источниками:** `lsn-slone-2-14.json`, `lsn-slone-3-9-v2.json` *(и `lsn-slone-2-13-v2.json`, если принять `longest=6/6` или после быстрой правки дистракторов)*.
- **4 урока после простой замены дубликатного `source_id` на существующий в `content/sources.json`:** `lsn-slone-3-10-v2.json` (`→ src:gravett-2017`), `lsn-slone-7-12.json` и `lsn-slone-8-6-v2.json` (`→ src:evolution/pecnerova-2026-connectivity`).
- **20 опубликованных EN-переводов в `content/i18n/en/slonovedenie.json`** — достаточно проставить `src_hash` (после выборочной вычитки).
- **`lsn-slone-9-12.json`** — уже опубликован (отдельных действий не требуется).

### Б. Нужны точечные исправления (до интеграции)
- **`lsn-slone-9-11-v2.json`:** исправить **2 обрыва текста в `card[0]`** (RU: «он восстановил»; EN: «Wen traced»), затем безопасно обновить `09-slon-9.json` и `content/i18n/en/slonovedenie.json`.
- **15 новых записей для `content/sources.json`:** добавить после финальной проверки метаданных (`jim-2021` год 2020/2021, полные списки авторов у `plotnik-2013`, `othman-2022`, `wong-2021`, `kind` для `gfas-2019`/`ehrg-2004`, живая проверка PDF-ссылки GFAS). После этого разблокируются **9 уроков**: `3-11-v2`, `6-13-v2` (+ замена дубля `plotnik-2011`), `6-14-v2`, `8-7`, `8-8-v2`, `8-9-v2`, `8-10` (+ замена дубля `fernando-2003`), `8-11-v2`, `9-13`.
- **Опечатка и поддержка в черновых заданиях:** `ex:slon-6-12-04` (`Yokayama → Yokoyama`), добавление `exercise_support` ко всем 7 заданиям (`1-11-04`, `6-12-01..06`).
- **Баланс длины правильного ответа (`longest`):** `2-13-v2` (6/6), `9-13` (6/6), `8-6-v2` (5/6) — при желании удлинить дистракторы перед публикацией.
- **Простановка `lesson.unit_id`** во всех интегрируемых корневых файлах и пересчёт `src_hash` для их EN-переводов.

### В. Нужна дополнительная научная проверка
- **7 черновых заданий** (`ex:slon-1-11-04` и `ex:slon-6-12-01..06`): прямая сверка фактов и процентов с первоисточниками (`src:plotnik-2006`, `src:bates-2007`, `src:bates-2008`, исходник *Irie-Sugimoto 2008*, *Viljoen 1989* в *Byrne & Bates 2009*) вместо статуса `verified: false` по вторичному обзору.
- **`lsn-slone-8-9-v2.json`:** перепроверить долю неопубликованных оценок Anoop & Ganesh (процитированных через обзор Anoop et al., 2023), чтобы пометить степень уверенности.
- **Отдельные verify-отчёты для `v2` волны 2 (`3-10-v2`, `3-11-v2`, `6-13-v2`, `6-14-v2`):** сейчас пофайловый лог `v1 → v2` есть только в этом плане (прямой JSON-diff), а не в `slon-wave2_verify.md`.
- **78 существующих `unverified`-записей** в `content/sources.json` и **0 `expert`-ревизий** во всём опубликованном корпусе (особенно критично для ветеринарии перед 3-й волной).

### Г. Требуют вашего решения
1. **Слить или оставить оба дубликата в `content/sources.json`:** старая пара `src:byrne-2009` ↔ `src:ethology/byrne-bates-2009-cognition` (и подтвердить выбранные канонические ID для 4 новых пар: `src:plotnik-2011`, `src:evolution/pecnerova-2026-connectivity`, `src:fernando-2003`, `src:gravett-2017`).
2. **Обновлять ли `lsn:slon-9-11` (`v1` → исправленный `v2`)** и синхронизировать ли косметические числительные в `9-12`.
3. **Запускать ли массовую штамповку `src_hash` (`i18n-stamp.ts`) для всех 20 опубликованных EN-переводов сразу** или сначала провести их редакционную вычитку (и отдельно переводить `draft` → `editorial`?).
4. **Править ли дистракторы там, где правильный ответ самый длинный 5–6 раз из 6** (`2-13-v2`, `9-13`, `8-6-v2`).
5. **Переносить ли уроки между этапами** (`2-12` → Этап 3; `3-7`, `3-8` → Этап 2) во время этой консолидации или оставить на потом.
6. **Порядок выполнения:** одобряете ли запуск консолидации строго в порядке **«исправление опечаток и дублей источников → регистрация 15 новых источников → штамповка EN для 20 уроков → интеграция 15 новых уроков + обновление `9-11` → проверка 7 черновых заданий»**?
