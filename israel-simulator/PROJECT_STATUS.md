# PROJECT_STATUS

_Last updated: after Phase 8 (polish & testing). Location: `israel-simulator/` (the sibling `english-command/` app is untouched)._

## Implemented (all wired to real engine code)
- **Shell**: Hebrew RTL layout, dark-navy design system, sidebar (desktop) / bottom bar + “more” sheet (mobile), 14 sections, toasts, hash routing, lazy-loaded pages.
- **Elections**: editable seats with live `n / 120` counter, validation (total, threshold with omnipotent override), auto-balance, add/remove/edit parties (name, colour, leader, ideology, 4 policy axes), results analysis (largest party, blocs, coalition options, bargaining power, PM candidates), election history, full campaign flow (polls, per-party strategy, proposal → editable result → confirm).
- **Knesset**: 120-seat hemicycle + proportional bar, click-to-inspect party, coalition/external rings.
- **Formation**: PM selection, per-party role (coalition / external / opposition), majority indicator (paper / reliable / rebels / conditional external), explicit minority-government confirmation, agreements editor (stored, referenced by later events), formation report.
- **Government**: org chart, appoint/dismiss, deputies, create/rename/merge/abolish ministries, extra positions, double-portfolio guard.
- **Simulation**: 157 event templates (incl. 8 context-driven) × 3 authored options + custom; consequence engine; persistent crises (≤5); turn lengths; coalition monitoring with reasons, rebellion/leave probabilities; departures; no-confidence & budget-failure → elections.
- **Economy**: interconnected model, 8 policies with benefits/costs/political cost/risks/short & long term, delayed effects, budget cycle. **Security**, **Media** (news, polls, public opinion, outlets), **History**, **Opposition**, **Politicians**, **Parties** pages.
- **Omnipotent commands**: dissolve, replace PM, appoint/fire, change coalition, create/merge/split party, legislation & free-text “change reality”, advance time, pause, restart; consequences simulated unless disabled.
- **Persistence**: IndexedDB autosave/manual save, rename/delete, JSON export/import, validation + migration.

## Test results (this build)
- `npm test`: 23/23 (event-library schema + variety checks, elections, coalition majority/minority, government ops, turn progression, custom decisions, persistent crises, determinism by seed, 12-seed × 40-turn fuzz with invariant checks, IndexedDB save/load, export/import, corrupt/duplicate/dangling-ref/missing-field rejection, v1 migration).
- `npm run e2e` (Playwright, Chromium): 31 checks pass – RTL, 120/120 counter and invalid-total blocking, minority guard, ministers, four options, custom decision, turn advance, reload persistence, dissolve→campaign→election→formation, all pages render, no runtime errors, no horizontal overflow at 320/390/768/1360/1920 px.
- `tsc` strict: clean. Grep check: no party colour hex outside `data/parties.ts`.

## Known limitations / not done
- **Real-world facts are unverified**: Dec-2026 seats/leaders are the spec's assumptions; a web search only returned pre-election polls. Verify before presenting as fact (`source` field marks provenance).
- **No LLM integration** (interface only). Custom-decision interpretation is a keyword-based Hebrew parser: unrecognised text gets a small “perceived indecision” effect and says so.
- Event library is finite (157 templates); long games will repeat themes (a recency penalty reduces repeats).
- Party-specific logos, minister photographs and MP-level names for all 120 seats are not modelled (seats are anonymous dots; ~3 fictional MPs per party).
- Mobile/tablet checked via automated overflow tests and screenshots at 390 px & desktop only; no manual screen-reader or keyboard-only audit beyond focus rings/ARIA labels.
- No unit tests for React components (UI covered by the e2e script).

## Architectural decisions
Derived indicators (stability, tension, support, performance) instead of authored deltas → every change explainable. Party coalition status lives only in `government.*PartyIds` (no duplicate field → cannot be both). Election edits use a local draft committed only when valid. Store actions run on clones and are consistency-checked before commit.

## Next steps
Server-side LLM narrative provider; more event templates & chained storylines; legislation-level rebellion votes; legislation vote simulation; tablet-specific layouts; component tests.


## Upgrade: mobile-first + Knesset-26 database + political intelligence
- **Save schema v3** (migrations 1→2→3, automatic backup row `<id>-backup-v<old>` before migrating older saves).
- **Knesset-26 roster** (`src/data/knesset26.ts`): 126 source records (120 active, 6 resigned). Sources retrieved: apolitit.co.il (names/lists/positions) and idi.org.il (list totals). The official Knesset site served only a JS challenge, so **official roles are not independently verified**; the source does not name every resignee. Each member keeps `originalElectoralList` / `originalListPosition` separate from the current faction. Sim attributes (influence, ambition, loyalty) are fictional and labelled as such. In-game replacements beyond the source are flagged "בדיוני".
- **Engine**: member moves, party create/rename/colour/merge/dissolve, faction vs list splits, internal factions, party roles/strategy, defection risk, internal elections, drafts/presets/review for cabinets, political-context analysis (15 public groups), international reactions (9 actors; start values are game assumptions).
- **UI**: bottom nav (5 + "more"), safe-area, full-screen sheets, per-member Knesset map/tiles/list with search+filters+profile, DB validation report, Party War Room (6 tabs) + split workspace, cabinet panel on the Government page, Politics page.
- **Tests**: 50 unit tests; `scripts/e2e.cjs` (desktop + mobile), `scripts/mobile.cjs` (360×800, 384×854, 393×873, 412×915, 440×956, desktop: no horizontal overflow on 8 pages, member sheet).
- **38th government scenario** (Government page → "טעינת הממשלה ה-38"): coalition (55), PM Eisenkot, ministers/deputies, rebels (5 who voted against), Zehut split, internal factions — all from the Hebrew Wikipedia article (read 2026-12-15, state ≈14 Dec). Not verified against official sites; "expected" renames/mergers and unlisted Norwegian-law resignations are not applied.
- **Not done / honest gaps**: party organization (branches/activists) is not simulated; ministers from outside the Knesset use the existing politician-creation flow rather than a dedicated picker; no confidence-vote readout.

- **Default start** is now the 38th government already formed (Settings → New game offers blank start from elections; test hook: localStorage `israel-start=blank`). A passed no-confidence motion can form an **alternative government** (rebels become a bloc "מורדי הקואליציה") instead of dissolving the Knesset; the Government page can **clear everything and re-arrange**.

## Omnipotent Command Center (design correction)
The player is the omnipotent political architect, not a politician. `src/engine/omni.ts` = direct-control layer (never refuses on political grounds; throws only on malformed input): exact seats / full distribution, threshold, election date (opens a campaign when the clock reaches it) / start / cancel, time shift, party create/dissolve/leader/ideology/popularity, instant government formation (any PM, any coalition, minority accepted), replace all ministers, coalition roles, public support, crises, scandals, international developments. After each command `react()` simulates the world's response (coalition friction, trust, media) and never reverses the order (toggle: simulate reactions).
`src/engine/nlcommand.ts` = deterministic Hebrew interpreter (seats, split, move all MKs, merge, dissolve, government formation, replace all ministers, elections in N months/now/cancel, crises between roles/persons, threshold, time, PM/minister/leader appointments, create party, support). Ambiguity → short clarifying question; unrecognised text is reported; every plan gets a dry-run preview (seat diff, coalition seats) and a confirm.
UI: `/commands` = "מרכז פיקוד כל-יכול" with 6 categories. Tests: `tests/omni.test.ts`, `scripts/omni.cjs`.
Known gaps: interpreter is keyword/regex based (not an LLM); "set voting results"/committee composition not modelled; time reversal only moves the clock (no state rollback).

## Living World – Phase 1 (Part II spec)
Schema v4 (migration adds `storylines`). `engine/memory.ts`: deterministic fictional character traits (7 attributes) + political memory (denied/promoted/dismissed/criticized/supported/betrayed/excluded; de-duplicated, capped; recorded on appointments/dismissals and storyline events). `engine/world.ts`: `worldTick` runs once per turn from `advanceTurn`; storylines (coalition ultimatum, leadership challenge, opposition campaign, recession, power base) arise only from real conditions (satisfaction, unity, ambition + grievance memory, economy, performance), max 3 active, overlapping storylines feed each other and can chain (power base → leadership challenge). Stages/pressure/interventions (concede/mediate/confront), resolution with consequences, god mode (start / force-resolve). UI: `/storylines`, overview card, traits + memory on politician page. Tests: `tests/world.test.ts` (determinism, 120-turn stability, memory, intervention, migration), `scripts/storylines.cjs`.
Not yet done from Part II (later phases): demographic/poll-house model, media & social networks, local government, bills/committees/filibusters, world-editor undo/redo + scenario versions, party branches/primaries, decade-scale simulation, the 5-tab mobile bottom navigation.

## Parliament + Home screen + saves (Part II/III)
Schema v5: `bills`, `committees`. `engine/parliament.ts`: 17 fictional bill templates, readings (preliminary → committee → final), votes from party positions + coalition discipline + rebels + sponsor, committee chairs (spread over coalition parties; state-control to largest opposition party), hostile-chair delays, opposition filibuster, per-bill player vote control (force pass/fail, push stage, withdraw), MKs/ministers propose bills on their own (unless autonomy is 'player'/'off'). UI `/legislation`.
Home screen (`pages/Home.tsx`) opens on launch (no URL hash): continue card (scenario, date, PM, government, last save, situation), new-world wizard (3 scenarios, start date, difficulty, turn length, character autonomy), saved worlds (load, duplicate, rename, export, delete w/ confirmation, import – imports never overwrite another world), rolling backups. Persistence: IndexedDB + `navigator.storage.persist()`, configurable autosave (delay, rolling backups, backups before elections/major events/interventions), save-as. Scripts: `scripts/home.cjs`, `scripts/legislation.cjs`.
Part III status: character autonomy panel (3 modes, restrictions, priority, objective, attribute overrides, forced/cancelled actions) and Event Control Center (create custom multi-stage events, edit, delay, cancel, delete, link follow-ups, player-controlled mode, importance levels, minister-dissent storyline) are done. Still open: mayors/journalists/local-government actors, scenario creator with undo/redo + versions, 5-tab mobile bottom nav, demographic polling and media model.
