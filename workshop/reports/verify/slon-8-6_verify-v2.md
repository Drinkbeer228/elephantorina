# Сверка пакета `lsn:slon-8-6` (v2, этап 8 «Слоны и природа», 6 заданий)

> **Примечание по интеграции:** файл `lsn-slone-8-6-v2.json` заменяет черновик `lsn-slone-8-6.json` в качестве канонической версии урока.

Источники (физически загружены в блокнот):
- `src:evolution/sanders-2023-fossil` — *Sanders, W. J. (2023). Evolution and Fossil Record of African Proboscidea*, гл. 7.
- `src:evolution/kingdon-2013-proboscidea` — *Mammals of Africa, Vol. I — Proboscidea* (2013).
- `src:ethology/moss-2011-amboseli` — *The Amboseli Elephants* (2011), гл. 17.
- `src:vet/fowler-mikota-2006-bms` — *Fowler & Mikota (2006)*, гл. 5.
- `src:guide/eaza-2020-bpg` — *EAZA Best Practice Guidelines for Elephants* (2020).
- `src:conservation/pecnerova-2026-genomics` — *Pečnerová et al. (2026)*, *Nature Communications*, 17:3223.

| задание | статус подтверждения | источник, раздел и дословная цитата |
| :--- | :--- | :--- |
| **`ex:slon-8-6-01`** | **частично** *(вторичное цитирование Blake et al., 2009 и Tchamba & Seme, 1993 в загруженных сводках)* | *Sanders (2023), гл. 7:* *«Additionally, forest elephants are more frugivorous in feeding adaptations than are savanna elephants, with seasonal adjustments away from consuming fruit to eating bark and leaves... In addition, African elephants play a major role as seed dispersers and in cycling nutrients throughout their habitats (Hawthorne and Parren, 2000; Blake et al., 2009; Beaune et al., 2013).»* *Fowler & Mikota (2006), гл. 5:* *«Using spoor analysis, Tchamba and Seme found the diet of forest elephants in Cameroon to consist mainly of grasses and fruits.»* |
| **`ex:slon-8-6-02`** | **частично** *(вторичное цитирование Berzaghi et al., 2019 в Sanders 2023)* | *Sanders (2023), гл. 7, с. 285:* *«In Central African forests, forest elephants also have a major impact on their ecosystems, leading to a loss of diversity of smaller tree species and an increase in numbers of larger trees with higher wood density... (Berzhagi et al., 2019).»* |
| **`ex:slon-8-6-03`** | **частично** *(качественный вывод модели Berzaghi et al., 2019 в пересказе Sanders 2023; числовые параметры исключены)* | *Sanders (2023), гл. 7, с. 285:* *«...increase in numbers of larger trees with higher wood density and aboveground biomass... (Berzhagi et al., 2019).»* Оригинальная статья *Berzaghi et al. (2019)* в блокнот не загружена; в обзоре не раскрыты участки и параметры модели, поэтому числовая оценка `26–60 т/га` удалена из `v2`, а вывод подан строго как качественный результат модели без обобщения на все тропические леса. |
| **`ex:slon-8-6-04`** | **частично** *(геофагия и bais — в Moss 2011 и Kingdon 2013; размер групп 2–4 — вторично по Turkalo & Fay, 1995 в EAZA 2020)* | *Moss et al. (2011), гл. 17:* *«Forest elephant females, for example, aggregate at bais (salt pans...) or along coastal strips... where social relationships can be maintained.»* *Kingdon (2013):* *«Elephants also utilized local concentrations of water-soluble sodium in the soil (a practice termed geophagia, the eating of saline or calcareous soils).»* *EAZA (2020), Social behaviour:* *«Forest elephant groups are reported to be smaller, averaging two to four individuals (Turkalo and Fay, 1995).»* |
| **`ex:slon-8-6-05`** | **частично** *(вторичное цитирование Dublin et al., 1990 в Kingdon 2013 и Sanders 2023)* | *Kingdon (2013):* *«Dublin et al. (1990) proposed that elephants and fire interact in woodlands to drive the change in state to grasslands, while elephants alone can maintain the grassland state.»* *Sanders (2023), гл. 7:* *«Although by themselves elephants appear unable to transform woodlands into savannas, this can be achieved with the added effects of natural fires...»* |
| **`ex:slon-8-6-06`** | **да / частично** *(статус Critically Endangered — напрямую в Pečnerová 2026; темп прироста — вторично по Turkalo et al., 2017 в Sanders 2023)* | *Pečnerová et al. (2026), Intro:* *«According to the 2020 Red List assessment... the forest elephant is listed as “Critically Endangered”»*. *Sanders (2023), гл. 7, с. 286:* *«The IUCN Red List for threatened species lists it as “critically endangered”... (Gobush et al., 2021).»* |

## Что исправлено в v2
1. **Исключена цифра `26–60 т/га`:** в обзоре *Sanders (2023)* не указаны плотность слонов, параметры и конкретные участки модели *Berzaghi et al. (2019)*, поэтому точная оценка удалена, а задание `ex:slon-8-6-03` перестроено на корректную трактовку качественного модельного вывода.
2. **Убрано неподтверждённое прозвище:** фраза «лесопосадчики Конго» заменена на точную передачу *Sanders (2023)* со ссылкой на *Blake et al. (2009)*.
3. **Уточнён состав источников:** в `source_ids` и `ex:slon-8-6-04` добавлен `src:guide/eaza-2020-bpg` для подтверждения размера групп (2–4 особи по *Turkalo & Fay, 1995*).
4. **Метрики `lsn-slone-8-6-v2.json`:** карточки RU `[85, 70, 70, 79]` слов, EN `[78, 76, 68, 71]` слов; `correct_index = [1, 2, 3, 0, 1, 0]`; соотношение длин вариантов: RU `1.06x–1.30x`, EN `1.09x–1.24x`; все статусы — `draft`, `verified: false`, `src_hash: null`.
