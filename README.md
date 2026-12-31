<div align="center">
  <img src="public/logo.svg" alt="ELEPHANTORINA" width="460" />

  <p>
    <strong>Открытое двуязычное (RU / EN) веб-приложение с научными учебными курсами о слонах</strong><br />
    Короткие уроки с гравюрами и карточками, задания с разбором вариантов, повторение ошибок, глоссарий и библиотека первоисточников — без регистрации, с локальным хранением и экспортом прогресса.
  </p>

  <p>
    <a href="https://drinkbeer228.github.io/elephantorina/"><img src="https://img.shields.io/badge/Demo-GitHub%20Pages-3E6342?style=flat-square" alt="Live Demo" /></a>
    <img src="https://img.shields.io/badge/Courses-2%20%7C%20120%20lessons-D66D4E?style=flat-square" alt="2 courses, 120 lessons" />
    <img src="https://img.shields.io/badge/Languages-RU%20%2F%20EN-55785F?style=flat-square" alt="RU / EN" />
    <img src="https://img.shields.io/badge/React%2018-TypeScript%20%2B%20Vite%206-7B3A29?style=flat-square" alt="React 18 + TypeScript + Vite 6" />
    <img src="https://img.shields.io/badge/PWA-Ready-909E73?style=flat-square" alt="PWA Ready" />
  </p>
</div>

---

## Стек

- React 18
- TypeScript (strict)
- Vite 6
- Tailwind CSS v4
- GitHub Pages (автоматическая сборка и деплой через GitHub Actions)

## Основные разделы

- **Карта биомов** — два опубликованных курса:
  - «Слоноведение» (биом саванны)
  - «Ветеринария и патологии» (биом джунглей)
- **Справочник раздела** — опорные материалы, схемы и термины к каждому разделу курса
- **Библиотека и глоссарий** — тематические статьи по дисциплинам и словарь терминов
- **Настройки** — язык (RU / EN), тема, звук, управление прогрессом, разделы **«Об источниках»** и **«Что нового»**

## Структура проекта

| Папка | Назначение |
| --- | --- |
| `src/site/` | React-интерфейс сайта, стили (`site.css`), переводы интерфейса (`messages.*.ts`), логика уроков и навигации |
| `content/` | Канонические данные: курсы, банк заданий, источники (`sources.json`), статьи и переводы (`i18n/en/`) |
| `scripts/` | Скрипты сборки данных сайта (`build-site-data.ts`), проверки контента (`check.ts`), генерации журнала изменений (`changelog.mjs`) и тестов |
| `public/` | Статические ресурсы: иллюстрации (`public/img/`), маскот (`public/mascot/`), `changelog.json` и генерируемый `public/content/` |
| `workshop/` | Мастерская проекта: входящие материалы, шаблоны, справочник и архив рабочих отчётов (`workshop/reports/`) |

С чего начать работу с материалами: [`workshop/00-START-HERE.md`](workshop/00-START-HERE.md).

## Основные команды

```bash
npm run dev            # пересборка данных сайта и запуск dev-сервера
npm run content:site   # генерация public/content/ и public/changelog.json
npm run lint           # проверка типов TypeScript (приложение и тесты)
npm run typecheck      # то же самое: tsc --noEmit для src и tsconfig.test.json
npm test               # запуск автотестов
npm run content:check  # валидация контента, источников и переводов
npm run build          # пересборка данных и production-сборка в dist/
```
