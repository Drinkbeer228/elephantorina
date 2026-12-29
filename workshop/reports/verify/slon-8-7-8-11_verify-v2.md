# Сверка волны «Экология азиатских слонов» (v2, `lsn:slon-8-7` … `lsn:slon-8-11`, 30 заданий)

По итогам дополнительной научной проверки обновлены три пакета (`v2`) с сохранением статуса `draft` и `verified: false`:
* **`lsn:slon-8-7`** → `lsn-slone-8-7.json` *(без изменений)*
* **`lsn:slon-8-8`** → **`lsn-slone-8-8-v2.json`** *(уточнены границы эксперимента McConkey et al., 2018)*
* **`lsn:slon-8-9`** → **`lsn-slone-8-9-v2.json`** *(разделены собственные данные и цитируемый фон Anoop et al., 2023)*
* **`lsn:slon-8-10`** → `lsn-slone-8-10.json` *(без изменений — оговорки о малой выборке и надёжности GPS уже учтены)*
* **`lsn:slon-8-11`** → **`lsn-slone-8-11-v2.json`** *(разделены первичные данные/модель и вторичное цитирование)*

---

## 1. Проверка соответствия всех 9 `source_id`

Все 9 идентификаторов проверены по полным текстам и библиографии загруженных источников:
1. `src:ecology/ong-2023-ecological-filters` — Ong, L., Tan, W. H., Davenport, L. C., McConkey, K. R., Mat Amin, M. K., Campos-Arceiz, A., & Terborgh, J. W. (2023). *Asian elephants as ecological filters in Sundaic forests*. *Frontiers in Forests and Global Change*, 6:1143633. DOI: `10.3389/ffgc.2023.1143633`.
2. `src:ecology/campos-arceiz-2011-dispersal` — Campos-Arceiz, A., & Blake, S. (2011). *Megagardeners of the forest – the role of elephants in seed dispersal*. *Acta Oecologica*, 37(6):542–553.
3. `src:ecology/mcconkey-2018-platymitra` — McConkey, K. R., Nathalang, A., Brockelman, W. Y., Saralamba, C., Santon, J., Matmoon, U., Somnuk, R., & Srinoppawan, K. (2018). *Different megafauna vary in their seed dispersal effectiveness of the megafaunal fruit Platymitra macrocarpa (Annonaceae)*. *PLOS ONE*, 13(7):e0198960. DOI: `10.1371/journal.pone.0198960`.
4. `src:ecology/thapa-2019-nepal-churia` — Thapa, K., Kelly, M. J., & Pradhan, N. M. B. (2019). *Elephant (Elephas maximus) temporal activity, distribution, and habitat use patterns on the tiger's forgotten trails across the seasonally dry, subtropical, hilly Churia forests of Nepal*. *PLOS ONE*, 14(5):e0216504. DOI: `10.1371/journal.pone.0216504`.
5. `src:ecology/fernando-2003-borneo-dna` — Fernando, P., Vidya, T. N. C., Payne, J., Stuewe, M., Davison, G., Alfred, R. J., Andau, P., Bosi, E., Kilbourn, A., & Melnick, D. J. (2003). *DNA Analysis Indicates That Asian Elephants Are Native to Borneo and Are Therefore a High Priority for Conservation*. *PLOS Biology*, 1(1):e6. DOI: `10.1371/journal.pbio.0000006`.
6. `src:ecology/alfred-2012-borneo-homerange` — Alfred, R., Ahmad, A. H., Payne, J., Williams, C., Ambu, L. N., How, P. M., & Goossens, B. (2012). *Home Range and Ranging Behaviour of Bornean Elephant (Elephas maximus borneensis) Females*. *PLOS ONE*, 7(2):e31400. DOI: `10.1371/journal.pone.0031400`.
7. `src:ecology/othman-2022-sabah-oilpalm` — Othman, N., Goossens, B., Cheah, C., et al. (2022). *Understanding barriers and benefits to adopting elephant coexistence practices in oil palm plantation landscapes in Lower Kinabatangan, Sabah*. *Frontiers in Conservation Science*, 3:989833. DOI: `10.3389/fcosc.2022.989833`.
8. `src:ecology/anoop-2023-wayanad-hec` — Anoop, N. R., Krishnan, S., & Ganesh, T. (2023). *Elephants in the farm – changing temporal and seasonal patterns of human-elephant interactions in a forest-agriculture matrix in the Western Ghats, India*. *Frontiers in Conservation Science*, 4:1142325. DOI: `10.3389/fcosc.2023.1142325`.
9. `src:ecology/wong-2021-malaysia-planning` — Wong, E. P., Campos-Arceiz, A., Zulaikha, N., et al. (2021). *Living With Elephants: Evidence-Based Planning to Conserve Wild Elephants in a Megadiverse South East Asian Country*. *Frontiers in Conservation Science*, 2:682590. DOI: `10.3389/fcosc.2021.682590`.

---

## 2. Итоги дополнительной научной проверки (по пунктам)

### А. `lsn:slon-8-9` — разбор фоновых оценок *Anoop et al. (2023)* (`v2`)
* **Выявленная неточность в v1:** в карточке 3 сокращение площади лесов округа Ваянад с `1 816,5` до `852,7 км²` за 1950–1980 гг. было объединено в скобках с оценкой «около 70% лесов плато», хотя `1 816,5 → 852,7 км²` — это снижение на **~53%** (в самой статье опечатка «113% reduction»), а «~70%» — более широкая оценка утраты лесов плато за последние десятилетия.
* **Разграничение источников в v2:**
  * `~8 500` слонов в Нилгири — перепись 2010 г. (*Gajah, 2010*, цитируется в *Anoop et al., 2023*).
  * Роль Ваянада как сухосезонного рефугиума — ссылки на *Nair et al. (1978)* и *Easa (1999)*.
  * Снижение площади лесов с `1 816,5` до `852,7 км²` (1950–1980, `~53%`) — неопубликованные данные *Anoop & Ganesh*, приведённые в разделе 2.1.
  * `~30%` инвазии *Senna spectabilis* в заповеднике Ваянад — более раннее исследование авторов (*Anoop et al., 2021*, *Biotropica*), цитируемое в разделе 4.1.

### Б. `lsn:slon-8-11` — первичные и вторичные показатели (`v2`)
* **`97%` (привыкание к петардам и фонарям):** **собственные первичные данные** анкетного опроса 156 хозяйств *Anoop et al. (2023)* (разд. 3.1). Уточнено, что это восприятие/оценка самих респондентов, а не инструментальный поведенческий тест.
* **`SROI = 18,96` (и `3,72`):** **собственная расчётная модель** *Wong et al. (2021)* (базовый SROI за 3 года при вложениях 3,92 млн и отдаче 14,59 млн ринггитов — `3,72`; проекция на 5 лет — `18,96`) с оговоркой авторов не переносить оценки за рамки контекста SROI.
* **`-70%` переходов через шоссе Восток–Запад и `68%` сокращения ареала:** **вторичные данные**, процитированные в матрице *Wong et al. (2021)* со ссылкой на *Wadey et al. (2018)* и *Tan (2016)*.
* **`99%` ущерба молодым пальмам (≤5 лет):** **вторичные данные**, процитированные в *Wong et al. (2021)* (Issue 9) со ссылкой на *Quilter (2019)*.

### В. `lsn:slon-8-8` — разделение уровней данных в *McConkey et al. (2018)* (`v2`)
В карточке 3 и задании `ex:slon-8-8-06` чётко разделены:
1. **Наблюдения за прорастанием:** семена найдены в `3` из `91` кучи навоза, до всходов отслежена лишь `1` куча (`75` семян; две другие лежали на дороге), прорастание через `10` месяцев в сезон дождей (против `4` месяцев и гибели всходов вдали от кроны).
2. **Выживаемость семян:** `16%` дожили до 2-месячного всхода в навозе (против `1%` вне навоза); именно этот показатель взят как **прокси** для медведей и гиббонов.
3. **Вклад слонов во всходы:** `37%` (`SDE = 0,0051`) — итоговый расчёт модели при `>40%` неразнесённых плодов.

### Г. `lsn:slon-8-10` — сохранение оговорок (`v1` без изменений)
В `lsn-slone-8-10.json` уже сохранены и явно отражены в карточках 1, 3 и задании `ex:slon-8-10-06`:
* малая выборка микросателлитов у *Fernando et al. (2003)* (`n = 15, 5 локусов`), снижающая мощность теста на недавнее «бутылочное горлышко»;
* небольшая выборка (*5 самок* за 1 год) и ограниченная надёжность спутниковых GPS-ошейников под пологом (*33,8–46,2%*) у *Alfred et al. (2012)*.

---

## 3. Технические метрики `v2`-пакетов
* `lsn-slone-8-8-v2.json`: RU карточки `[94, 73, 89, 71]` слов, EN `[88, 66, 85, 86]`, длины вариантов `<= 1.30x`.
* `lsn-slone-8-9-v2.json`: RU карточки `[83, 86, 78, 77]` слов, EN `[77, 80, 76, 81]`, длины вариантов `<= 1.30x`.
* `lsn-slone-8-11-v2.json`: RU карточки `[84, 92, 73, 79]` слов, EN `[72, 85, 76, 78]`, длины вариантов `<= 1.30x`.

основание для флипа: 30/30 подтверждено с разграничением первичных данных, прокси-оценок и вторичных ссылок
