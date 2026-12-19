# PHASES — Build Order

> **Existing project?** The game already has most systems built. Do **Phase 0**, then follow the phases **61-A → 61-E** in `docs/spec/16-61-style-career.md`. The phases below are the full plan for filling any gaps that the audit finds.

Build **vertical slices**. After every phase, the game must be playable end-to-end, even if it's shallow. At the end of each phase: typecheck, run the tests, run the 30-year sim, commit, update `PROGRESS.md`, **stop for approval**.

## Phase 0 — Audit (no major code changes)
- Read all existing code and docs. Map the existing systems, saves, UI and data structures.
- Compare the existing project against `docs/spec/`.
- Decide on the API-key approach (proxy or user key) and record it in `docs/DECISIONS.md`.
- **Deliverable:** `PROJECT_AUDIT.md` with what works, what's missing, conflicts and the plan.

## Phase 1 — Minimal playable slice
- Seeded PRNG, `World`, `applyAction`, event log, weekly tick (in a Web Worker).
- 120 seats, about 10 parties from `data/`, simple polls, one general election using Bader-Ofer (with tests against historical results), a basic coalition formation.
- Career sub-stage 1.1 only, with 4 or 5 actions.
- Headless `npm run sim` with invariants.
- Minimal mobile UI: dashboard, news, actions, advance week. Save and load in IndexedDB.
- **Done when:** a 30-year sim runs clean, and a person can play several weeks on a phone and save.

## Phase 2 — Living world, core
- Character model, relationships, memory, utility AI with reasons.
- Party AI and strategy states. Defections, splits and mergers.
- Knesset bills, readings and the individual voting model. Plenum map.
- Event engine with lifecycle and escalation, plus 10 to 15 grounded event types.
- **Done when:** with zero player input, the sim produces varied governments, defections and early elections across seeds, and decisions have readable reasons.

## Phase 3 — Full career
- All tiers and sub-stages from `01-career.md`, with transitions and risks.
- Government and ministries (from `05-government.md`), coalition stability, budget cycle.
- Party War Room at Tier 3.
- A test bot player that climbs and fails.
- **Done when:** the bot reaches PM in some seeds and fails in others, and a human can climb on a phone.

## Phase 4 — Architect mode
- Direct control, injection without control, the consequence setting, undo and redo.
- Autonomy controls, scenario editor, alternate timelines.
- **Done when:** every item in `02-architect.md` works, and injected laws and events are decided by the world.

## Phase 5 — National systems
- Economy, security, foreign relations, voter segments, media, social networks, local government and the map, advisors and organization.
- Full campaign engine and election-night scene.
- **Done when:** economic and security changes visibly affect polls and coalitions in the sim summaries.

## Phase 6 — Roster and narrative
- Real, fictional and mixed rosters. Character generator. Disclaimers and real-person rules.
- Narrative layer: Anthropic provider, template provider, prompts, cache.
- **Done when:** the game is fully playable offline, and LLM text appears when it's enabled.

## Phase 7 — Polish
- Home screen, full save management, autosave and backups, migrations.
- Mobile layouts for every section, Playwright screenshots, performance, accessibility, animations.
- Balance pass using `docs/BALANCE.md` and many seeded sims.
- **Done when:** everything in the spec has a working interaction and all checks pass.

## Phases 63-A … 63-E — "more of the 61-style loop" (own design, inspired by the user's screenshots)
- **63-A (done):** "בחוץ" — fictional outside bodies (meet, request support).
- **63-B (done):** cross-party lobbies (שדולות): join up to 2, recruit MKs, lobby members back the player's bill on the topic, meeting bonus.
- **63-C:** tour with a chosen target group (support per group) + a fictional social feed ("בשבילך" / "שלי").
- **63-D:** decision events with a free-text answer or a ready-made response (local template reading; LLM only if the user's key exists).
- **63-E:** primaries method (leader picks / selection committee), buying "star" candidates for the list, merging with small parties.

## 64-A — People and media restructure (done)
Social networks (4), big-channel interviews with tones, field tours by region / population / site.
