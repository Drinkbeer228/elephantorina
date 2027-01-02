<div align="center">
  <img src="public/logo.svg" alt="ELEPHANTORINA" width="460" />

  <p>
    Русский · <a href="README.en.md">English</a>
  </p>

  <p>
    <strong>Открытое двуязычное (RU / EN) веб-приложение с научными учебными курсами о слонах</strong><br />
    Короткие уроки с гравюрами и карточками, задания с разбором каждого варианта, интервальное повторение ошибок, глоссарий и библиотека первоисточников — без регистрации, с локальным хранением и экспортом прогресса.
  </p>

  <p>
    <a href="https://drinkbeer228.github.io/elephantorina/"><img src="https://img.shields.io/badge/Demo-GitHub%20Pages-3E6342?style=flat-square" alt="Живой сайт на GitHub Pages" /></a>
    <img src="https://img.shields.io/badge/Курсы-2%20%7C%20120%20уроков-D66D4E?style=flat-square" alt="2 курса, 120 уроков" />
    <img src="https://img.shields.io/badge/Задания-744%20%7C%20277%20источников-55785F?style=flat-square" alt="744 задания, 277 источников" />
    <img src="https://img.shields.io/badge/Языки-RU%20%2F%20EN-3E6342?style=flat-square" alt="RU / EN" />
    <img src="https://img.shields.io/badge/React%2018-TypeScript%20%2B%20Vite%206-7B3A29?style=flat-square" alt="React 18 + TypeScript + Vite 6" />
    <img src="https://img.shields.io/badge/PWA-Офлайн-909E73?style=flat-square" alt="PWA Офлайн" />
  </p>
</div>

---

**Живой сайт:** [https://drinkbeer228.github.io/elephantorina/](https://drinkbeer228.github.io/elephantorina/)

## Что внутри

- **Два курса с дневными биомами** — 19 разделов, 120 уроков, 445 карточек теории и 744 задания:
  - **«Слоноведение»** — биом саванны (9 разделов, 100 уроков)
  - **«Ветеринария и патологии»** — биом джунглей (10 разделов, 20 уроков)
- **Обновлённый интерфейс уроков** — лесные зелёные и пергаментные карточки с терракотовыми акцентами, шторка «Материал» под рукой, просмотр гравюр во весь экран (лайтбокс с переведёнными подписями на EN) и биомный прогресс-бар: в саванне слонёнок шагает по тропе к ветке акации, в джунглях растёт бамбук, ошибки отмечаются на шкале и закрываются при повторе без отката в начало.
- **Интервальное повторение (`#/review`)** — отдельный тренажёр по алгоритму Лейтнера и повторение разделов для закрепления ошибок.
- **Двуязычность (RU / EN) и библиотека** — переключение языка интерфейса и контента, поиск по 277 научным источникам и тематическим статьям, словарь на 168 терминов и справочник к каждому разделу.
- **Звук и атмосфера** — тактильные звуки интерфейса и живой амбиент ветра саванны (включаются и отключаются в Настройках).
- **Полноценный PWA и офлайн-режим** — установка на устройство, индикатор состояния сети и кнопка **«Сохранить для офлайна»** в Настройках, а также курируемый раздел **«Что нового»**.
- **Адаптация под мобильные и ПК** — аккуратная вёрстка на экранах от `390×844` до `1440×900`, широкие таблички на карте и горячие клавиши в тестах (`1–4`, `Enter`, `Space`, `Esc`).

## Локальный запуск

Требуется **Node.js 22+** и **npm**.

```bash
git clone https://github.com/drinkbeer228/elephantorina.git
cd elephantorina
npm install
npm run dev
```

Команда `npm run dev` сначала собирает актуальные JSON-данные сайта (`public/content/` и `public/changelog.json`), а затем запускает dev-сервер Vite.

Для локальной проверки production-сборки:

```bash
npm run build
npm run preview
```

## Основные команды

```bash
npm run dev            # генерация данных сайта и запуск dev-сервера Vite
npm run build          # генерация данных и production-сборка в dist/
npm run preview        # локальный предпросмотр собранного dist/
npm run content:site   # генерация public/content/ и public/changelog.json
npm run content:check  # валидация курсов, банка заданий, источников и переводов
npm run lint           # проверка типов TypeScript (src и tsconfig.test.json)
npm run typecheck      # алиас для tsc --noEmit по приложению и тестам
npm test               # запуск 357 юнит-тестов (node scripts/run-tests.mjs)
```

Перед каждым деплоем в GitHub Pages (`.github/workflows/deploy.yml`) автоматически выполняются `content:site`, `lint`, `test`, `content:check`, `build` и браузерный Playwright smoke-тест (`node scripts/smoke.mjs`), проходящий все 120 уроков в RU/EN и проверяющий отсутствие 404, ошибок консоли и горизонтального переполнения на `390×844` и `1440×900`.

## Стек

- **React 18** + **TypeScript** (strict)
- **Vite 6** + **Tailwind CSS v4**
- **vite-plugin-pwa** (Workbox precaching и офлайн-работа)
- **Node.js test runner** (357 юнит-тестов) + **Playwright** (CI smoke-тест)
- **GitHub Pages** (автоматический CI/CD через GitHub Actions)

## Структура проекта

| Папка | Назначение |
| --- | --- |
| `src/site/` | React-интерфейс сайта, стили (`site.css`), словари `messages.*.ts`, раннер уроков, биомный прогресс-бар, звук, офлайн и логика повторения |
| `src/content-model/` | TypeScript-модели, типы упражнений и статусы редакционной проверки контента |
| `content/` | Канонические данные: курсы (`path/`), банк заданий (`bank/`), источники (`sources.json`), статьи (`articles/`, `articles-en/`), переводы (`i18n/en/`) и курируемый `changelog.json` |
| `scripts/` | Сборка данных сайта (`content/build-site-data.ts`), валидация (`content/check.ts`), журнал изменений (`content/changelog.mjs`), раннер юнит-тестов (`run-tests.mjs`) и Playwright smoke-тест (`smoke.mjs`) |
| `public/` | Статические ресурсы: гравюры и биомная графика (`public/img/`), аудио (`public/audio/`), логотип и иконки PWA, генерируемые `public/content/` и `public/changelog.json` |
| `workshop/` | Мастерская контента: регламент работы с материалами, шаблоны, справочник и архив рабочих отчётов (`workshop/reports/`) |

С чего начать работу с учебными материалами: [`workshop/00-START-HERE.md`](workshop/00-START-HERE.md).
