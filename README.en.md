<div align="center">
  <img src="public/logo.svg" alt="ELEPHANTORINA" width="460" />

  <p>
    <a href="README.md">Русский</a> · English
  </p>

  <p>
    <strong>Open bilingual (RU / EN) web app with science-backed interactive courses about elephants</strong><br />
    Short illustrated lessons with engravings and study cards, quizzes with explanations for every choice, spaced repetition for mistakes, a glossary, and a primary-source library — no sign-up required, with local progress storage and export.
  </p>

  <p>
    <a href="https://drinkbeer228.github.io/elephantorina/"><img src="https://img.shields.io/badge/Demo-GitHub%20Pages-3E6342?style=flat-square" alt="Live Demo on GitHub Pages" /></a>
    <img src="https://img.shields.io/badge/Courses-2%20%7C%20120%20lessons-D66D4E?style=flat-square" alt="2 courses, 120 lessons" />
    <img src="https://img.shields.io/badge/Exercises-744%20%7C%20277%20sources-55785F?style=flat-square" alt="744 exercises, 277 sources" />
    <img src="https://img.shields.io/badge/Languages-RU%20%2F%20EN-3E6342?style=flat-square" alt="RU / EN" />
    <img src="https://img.shields.io/badge/React%2018-TypeScript%20%2B%20Vite%206-7B3A29?style=flat-square" alt="React 18 + TypeScript + Vite 6" />
    <img src="https://img.shields.io/badge/PWA-Offline-909E73?style=flat-square" alt="PWA Offline" />
  </p>
</div>

---

**Live site:** [https://drinkbeer228.github.io/elephantorina/](https://drinkbeer228.github.io/elephantorina/)

## Highlights

- **Two daytime biome courses** — 19 units, 120 lessons, 445 study cards, and 744 exercises:
  - **Elephantology** (*Слоноведение*) — savanna biome (9 units, 100 lessons)
  - **Veterinary Medicine and Pathology** (*Ветеринария и патологии*) — jungle biome (10 units, 20 lessons)
- **Refreshed lesson & quiz UI** — forest-green and parchment cards with terracotta accents, an in-lesson Notes drawer, a fullscreen engraving lightbox with localized EN captions, and a biome progress bar: a mini elephant walks toward acacia leaves in the savanna while bamboo grows in the jungle, with trail error markers that resolve smoothly during mistake review without resetting to the start.
- **Spaced repetition (`#/review`)** — Leitner-style review sessions and unit drills to reinforce missed questions.
- **Bilingual (RU / EN) & searchable library** — instant language switching for UI and content, search across 277 scientific sources and thematic articles, a 168-term glossary, and per-unit guidebooks.
- **Sound & ambience** — tactile UI audio cues and live savanna wind ambience (toggleable in Settings).
- **Full PWA & offline support** — installable app, live network status indicator, a **“Save for offline”** button in Settings, and a curated **“What's new”** changelog.
- **Mobile & desktop polish** — responsive layout verified from `390×844` to `1440×900`, wide desktop trail plaques, and keyboard shortcuts in quizzes (`1–4`, `Enter`, `Space`, `Esc`).

## Local Setup

Requires **Node.js 22+** and **npm**.

```bash
git clone https://github.com/drinkbeer228/elephantorina.git
cd elephantorina
npm install
npm run dev
```

`npm run dev` builds the up-to-date site JSON bundles (`public/content/` and `public/changelog.json`) and starts the Vite dev server.

To preview a production build locally:

```bash
npm run build
npm run preview
```

## Key Scripts

```bash
npm run dev            # generate site data and start the Vite dev server
npm run build          # generate site data and build production bundle into dist/
npm run preview        # preview the production build from dist/
npm run content:site   # build public/content/ and public/changelog.json
npm run content:check  # validate courses, exercise bank, sources, and translations
npm run lint           # run TypeScript typechecking (src and tsconfig.test.json)
npm run typecheck      # alias for tsc --noEmit across app and tests
npm test               # run all 357 unit tests (node scripts/run-tests.mjs)
```

Before every GitHub Pages deployment (`.github/workflows/deploy.yml`), CI automatically runs `content:site`, `lint`, `test`, `content:check`, `build`, and a Playwright browser smoke suite (`node scripts/smoke.mjs`) that walks through all 120 lessons in RU/EN and checks for zero 404s, zero console errors, and zero horizontal overflow at `390×844` and `1440×900`.

## Tech Stack

- **React 18** + **TypeScript** (strict)
- **Vite 6** + **Tailwind CSS v4**
- **vite-plugin-pwa** (Workbox precaching & offline mode)
- **Node.js test runner** (357 unit tests) + **Playwright** (CI smoke tests)
- **GitHub Pages** (automated CI/CD via GitHub Actions)

## Project Structure

| Directory | Purpose |
| --- | --- |
| `src/site/` | React UI, styles (`site.css`), RU/EN dictionaries (`messages.*.ts`), lesson runner, biome progress bar, audio, offline support, and review logic |
| `src/content-model/` | TypeScript content schemas, exercise types, and editorial review status helpers |
| `content/` | Canonical content: courses (`path/`), exercise bank (`bank/`), sources (`sources.json`), library articles (`articles/`, `articles-en/`), translations (`i18n/en/`), and curated `changelog.json` |
| `scripts/` | Site data builder (`content/build-site-data.ts`), content validator (`content/check.ts`), changelog builder (`content/changelog.mjs`), unit test runner (`run-tests.mjs`), and Playwright smoke test (`smoke.mjs`) |
| `public/` | Static assets: engravings & biome art (`public/img/`), audio (`public/audio/`), logo & PWA icons, plus generated `public/content/` and `public/changelog.json` |
| `workshop/` | Content workshop: authoring guidelines, templates, handbook, and archived reports (`workshop/reports/`) |

Where to start working with course materials: [`workshop/00-START-HERE.md`](workshop/00-START-HERE.md).
