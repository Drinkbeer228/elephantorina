\<div align="center">   \<img src="public/logo.svg" alt="ELEPHANTORINA" width="460" />

&#x20; \<p>\<a href="README.md">Русский\</a> · English\</p>

&#x20; \<p>     \<strong>An open bilingual web app with science-based educational courses about elephants\</strong>\<br />     Short lessons, engravings, interactive exercises with answer explanations, spaced repetition, a glossary, and a library of scientific sources.   \</p>

&#x20; \<p>     \<a href="[https://drinkbeer228.github.io/elephantorina/](https://drinkbeer228.github.io/elephantorina/)">       \<img src="[https://img.shields.io/badge/Open%20app-GitHub%20Pages-3E6342?style=flat-square](https://img.shields.io/badge/Open%20app-GitHub%20Pages-3E6342?style=flat-square)" alt="Open the app" />     \</a>     \<img src="[https://img.shields.io/badge/Languages-RU%20%2F%20EN-55785F?style=flat-square](https://img.shields.io/badge/Languages-RU%20%2F%20EN-55785F?style=flat-square)" alt="Russian and English" />     \<img src="[https://img.shields.io/badge/PWA-Offline-909E73?style=flat-square](https://img.shields.io/badge/PWA-Offline-909E73?style=flat-square)" alt="PWA and offline support" />   \</p> \</div>

---

## About

**Elephantorina** is an educational project about elephant anatomy, behaviour, ecology, and veterinary medicine. It combines science-oriented learning materials with a structured learning path.

The app is available in Russian and English. No account is required: progress is stored locally on the device and can be exported.

## Courses

The app currently includes two courses: **19 units, 120 lessons, 445 study cards, and 744 exercises**.

- **Elephantology** (*Слоноведение*) — a course covering elephant biology, behaviour, and ecology. Savanna biome. 9 units, 100 lessons.
- **Veterinary Medicine and Pathology** (*Ветеринария и патологии*) — a course about elephant health, diseases, and veterinary care. Jungle biome. 10 units, 20 lessons.

## Features

- **Lessons and exercises.** Multiple exercise formats, answer explanations, and mistake review. Theory cards are accompanied by scientific engravings.
- **Spaced repetition.** A separate review trainer based on the Leitner system, with mistake review and section reviews.
- **Knowledge library.** Search across 277 scientific sources and thematic articles, a 168-term glossary, and reference materials for each section.
- **Bilingual interface.** Switch between Russian and English for both the interface and learning content.
- **PWA and offline mode.** Install the app on a device, save materials for offline use, and check network status.
- **Sound and ambience.** Interface sound effects and savanna wind ambience, with sound controls in Settings.
- **Responsive interface.** Support for mobile devices and desktop screens. Exercises also support keyboard shortcuts: `1–4`, `Enter`, `Space`, and `Esc`.

## Local Setup

Requires **Node.js 22+** and **npm**.

```bash
git clone https://github.com/drinkbeer228/elephantorina.git
cd elephantorina
npm install
npm run dev
```

The `npm run dev` command first generates the latest site data (`public/content/` and `public/changelog.json`), then starts the Vite development server.

To build and preview the production version locally:

```bash
npm run build
npm run preview
```

## Key Commands

| Command                 | Description                                                   |
| ----------------------- | ------------------------------------------------------------- |
| `npm run dev`           | Generate site data and start the development server           |
| `npm run build`         | Generate site data and build the production bundle in `dist/` |
| `npm run preview`       | Preview the production build locally                          |
| `npm run content:site`  | Generate site data and the changelog                          |
| `npm run content:check` | Validate courses, exercises, sources, and translations        |
| `npm run lint`          | Run TypeScript checks for the app and tests                   |
| `npm run typecheck`     | Run the same TypeScript checks                                |
| `npm test`              | Run the unit test suite                                       |

`lint` and `typecheck` currently perform the same TypeScript checks.

### Continuous Integration

GitHub Actions runs the project checks before deployment to GitHub Pages. The workflow can also be started manually.

The pipeline generates site content, checks TypeScript, runs unit tests, validates learning materials, builds the production app, and runs a browser smoke test with Playwright.

## Tech Stack

- **React 18** — user interface.
- **TypeScript** — application and learning-content types.
- **Vite 6** — development server and build tooling.
- **Tailwind CSS v4** — styling.
- **vite-plugin-pwa and Workbox** — app installation and offline caching.
- **Node.js test runner** — unit tests.
- **Playwright** — browser smoke tests.
- **GitHub Actions and GitHub Pages** — automated checks and deployment.

## Project Structure

| Directory            | Purpose                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `src/site/`          | React interface, styles, translations, lesson runner, review system, and application logic |
| `src/content-model/` | Content models, exercise types, and editorial review status                                |
| `content/`           | Source data for courses, exercises, scientific sources, articles, and translations         |
| `scripts/`           | Data generation, content validation, tests, and browser smoke tests                        |
| `public/`            | Static assets, engravings, audio, PWA icons, and generated site data                       |
| `workshop/`          | Documentation and tools for preparing and reviewing learning materials                     |

### Working with Learning Content

Guidelines for preparing, reviewing, and adding educational content are collected in the project workshop.

Start with [`workshop/00-START-HERE.md`](workshop/00-START-HERE.md).
