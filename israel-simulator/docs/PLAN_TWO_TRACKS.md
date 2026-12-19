# Proposed migration plan: two tracks (awaiting approval; nothing below is implemented)

## Audit of today's overlap
| Today | State on `GameState` | Screen set |
|---|---|---|
| Free play / sandbox ("סקירה") | none (no `career`, no `director`) | Overview, TimeControls, weekly "התקדם תור" |
| Director (monthly) | `director` | "החודש" + milestone election screen |
| Legacy weekly career | `career` (no `career61`) | "קריירה" page + TimeControls |
| Career61 (monthly MK) | `career` + `career61` | month hub, NAV61 |
| Duplicated screens | `media` (outlets/spin) vs `news` (career feed) vs Nation "ארגון ותקשורת" outlets table | |

## Target: two tracks, one engine
1. **Government track (PM / Director):** a sandbox/PM game. Monthly Director loop is the default; weekly TimeControls remain as an "advanced" toggle (not a separate mode). Overview is merged into the Director month page.
2. **Career track (MK → PM):** Career61 only.
3. The legacy weekly `career` page is removed. A save with `career` but no `career61` is converted on load: add a `career61` block with defaults derived from `career` (tier, stats, party), `schemaVersion` 12 → 13, plus an automatic backup row `<id>-backup-v12` (this mechanism already exists in `loadGame`).
4. Free/overview saves (no `career`, no `director`) get `director` created on load with defaults (the Director already supports `sync`), no data is dropped.
5. `media` page becomes a tab inside the news hub (one "חדשות ותקשורת" entry); the Nation outlets table is removed in favour of it. Route `media` stays as an alias.

## Risk / what touches IndexedDB
Only step 3–4 (schema 13 migration). Both are additive, covered by a migration test with a v12 legacy-career fixture, and keep the automatic pre-migration backup. Routes `career`, `overview`, `media` stay as aliases so deep links do not break.

## Order of work
(a) migration + tests, (b) route aliases + nav, (c) remove legacy career page, (d) merge media/news, (e) regression (sim 30y, Playwright). Please confirm, or tell me which steps to skip.

**Status:** steps (a)-(d) done in phase 65-A except the free-play/Director merge (skipped on purpose, see PROGRESS.md).
