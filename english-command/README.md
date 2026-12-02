# ENGLISH COMMAND

**3 UNIT MATRICULATION TRAINING SYSTEM · TRAIN. ANALYZE. MASTER.**

A Progressive Web App for the Israeli 3-unit English matriculation (Module A, Module C and COBE). The interface is in Hebrew (RTL); English content is shown left-to-right in isolated blocks. Everything runs in the browser with no server, no account and no paid API, and it works offline once loaded.

## Features

| Area | What it does |
|---|---|
| **Dashboard** | Estimated readiness (with a confidence level), rank, XP, streak, exam countdown, daily mission, weakest domains, recommendations that give their reasons, 7-day chart. |
| **Daily Sprint** | An adaptive mixed session built from your data: mechanism terms, vocabulary reviews, a reading item and a COBE drill. Can be paused, resumed and survives a reload. |
| **Mechanism Arena** | 205 connectors, question words and exam terms in four formats (meaning, reverse, completion, context) plus question-type recognition. Adaptive item choice; a wrong answer adds the term to the review bank. |
| **Unseen Lab** | 10 original passages (150–250 words), each with paragraph briefings, multiple-choice and open questions, and a glossary. Three modes: guided, independent and timed exam. Includes a question-first option, an offline click-to-translate dictionary, and a template-based exercise generator for your own text. |
| **COBE Trainer** | 30 s preparation and 90 s speaking timer, in-memory recording and playback, optional browser transcription, a transparent self-check, a bank of personal answers (written by you) and phrase banks. |
| **Vocabulary Bank** | Spaced repetition (1/3/7/14/30/60/120 days), statuses New → Mastered, search/filter/sort, flashcard review. |
| **Statistics & Achievements** | Accuracy, trend, median response time and confidence for each domain; 14-day charts with a table view; weak skills; records; the readiness formula; 21 achievements; 6 ranks (Recruit → Examination Master). |
| **Settings** | Profile and exam date, daily target, font size, motion, sound, transcription, JSON backup/restore with preview and merge, typed-confirmation reset, privacy statement, PWA install. |

## Setup

Requires Node.js 20 or later.

```bash
cd english-command
npm install
npm run dev        # http://localhost:5173
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type-check + production build into `dist/` (with service worker) |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint (TypeScript, React hooks) |
| `npm test` | Unit tests (Vitest): scoring, XP anti-exploit, SRS, adaptive engine, readiness, backup validation/merge, migrations, content integrity, generators |
| `npm run e2e` | Browser smoke test against the build (Playwright/Chromium): navigation, RTL/LTR, every main flow, persistence, backup/restore/reset, offline, mobile layout. Run `npm run build` first. Screenshots go to `e2e-screenshots/`. |
| `npm run icons` | Regenerate the PNG app icons |

## Installing as an app (PWA)

Deploy `dist/` to any static HTTPS host (asset paths are relative, so a sub-path such as GitHub Pages works too). Then:
- **Android / Chrome / Edge:** use the "Install app" button in Settings, or menu ⋮ → *Install app*.
- **iPhone / iPad (Safari):** Share → *Add to Home Screen*.

After the first visit, the service worker caches the whole app and the app works fully offline. Updates install automatically on the next visit.

## Data, backup and privacy

- All data lives in `localStorage` under `english-command:data`, as a versioned schema (`schemaVersion`). Older versions are migrated on load; invalid records are repaired or dropped with a message, and corrupt data is kept in a quarantine copy, never silently discarded. Data from a *newer* app version opens read-only.
- **Backup:** Settings → *Export backup* downloads a JSON file. **Restore:** *Import backup* validates the file and shows a preview (counts, duplicates, conflicts), then lets you choose **merge** (safe; no duplicate records and no XP counted twice) or **replace**. Before any restore or reset, a backup of the current state is downloaded automatically and a copy is kept in the browser.
- Voice recordings exist only in memory during a drill and are never saved or uploaded. Browser speech recognition, if you turn it on, may send audio to the browser vendor's service. The app itself makes no network requests.

## Architecture

```
src/
  types/         domain types (AppData is the single persisted document)
  content/       original passages, mechanism terms, COBE prompts/phrases, offline dictionary
  engine/        pure logic: srs, xp (anti-exploit), adaptive, readiness, achievements,
                 sprint generator, question builders, text-exercise generator, actions
  storage/       schema defaults, migrations, validation/sanitising, backup/merge, StorageService
  state/         AppProvider (apply(pure transition) → persist), hash router
  ui/            design-system primitives, MCQ view, accessible bar chart, icons
  features/      dashboard, sprint, arena, unseen, cobe, vocab, stats, settings
  __tests__/     Vitest unit tests
scripts/         e2e.mjs (Playwright smoke test), make-icons.mjs
```

Every state change is a pure function `(data, now) → data | outcome` in `engine/actions.ts`. This keeps the logic testable without a browser, and each change is saved as soon as it happens.

**XP anti-exploit:** each item earns XP at most once a day; answers faster than 1.2 s earn nothing; answer XP is capped at 400 a day; session bonuses have daily limits and keys that can only be used once; unseen passages pay only for the first completion of each mode plus actual improvement.

**Readiness** = Σ weightᵢ × masteryᵢ × coverageᵢ (reading 35%, question logic 25%, vocabulary 20%, COBE 20%). Mastery is accuracy weighted toward recent answers and smoothed toward a prior; coverage is the evidence gathered relative to a target. It is an internal estimate, not an official score or a grade prediction.

## Honest limitations

- All passages, questions and COBE prompts are **original practice material**. None of it is official exam content, and scores do not predict the matriculation grade.
- No AI or language model is connected. Feedback, explanations and generated exercises come from built-in content and transparent rules. The custom-text generator only builds pattern-based questions (connector cloze, number cloze, paragraph locator, dictionary vocabulary); it cannot judge meaning.
- Open answers are self-graded against a model answer. The keyword check is a technical aid only.
- The COBE self-check is self-assessment. The app does not evaluate pronunciation or fluency. Transcription depends on browser support (mainly Chrome/Edge) and varies in accuracy.
- The offline dictionary covers every passage word and all mechanism terms, not general English. Missing words can be given a manual translation.
- Data is stored on one device and one browser. Clearing site data deletes it, so export backups regularly.
