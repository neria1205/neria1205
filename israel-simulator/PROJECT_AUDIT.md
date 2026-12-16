# PROJECT_AUDIT — Phase 0

Audit of the existing project (`israel-simulator/`, 53 commits on the branch) against `docs/spec/`. No game code was changed in this phase.

## 1. What exists and works
- **Stack:** React 19 + TS strict + Vite + Tailwind 4 + Zustand + Recharts + Vitest (95 tests) + Playwright scripts. Hebrew RTL, mobile-first, tested on 6 phone widths.
- **Engine separate from UI** (`src/engine/*`, no React). Seeded PRNG (`rng.ts`, state stored in `GameState.rngState`); one fuzz test over many seeds; consistency checker (seats = 120, valid ids, coalition).
- **World:** 12+ parties, 120 MKs (`data/knesset26.ts`, with verified/fictional markers), politicians with traits, memory (capped), autonomy modes, government and ministries, coalition formation with minority acceptance.
- **Living world:** storylines (ultimatum, leadership challenge, minister dissent, opposition campaign, recession, power base, custom) with stages, interventions and consequences; ~9 event files of grounded events.
- **Knesset:** bills with stages, committees and chairs, per-bill vote projection from party positions, filibuster flag, force/withdraw.
- **Architect-like layer:** the Omnipotent Command Center (`omni.ts`, `nlcommand.ts`): direct control of seats, parties, governments, elections, time; Hebrew natural-language commands with preview and confirm.
- **Saves:** multiple worlds in IndexedDB, autosave settings, rolling backups, migrations (schema 5), import/export, home screen.
- **UI:** war-room design pass, bottom nav, Knesset plenum map with party labels.

## 2. Conflicts and gaps against the spec
| # | Spec | Current state | Severity |
|---|---|---|---|
| 1 | **Career mode** (`01-career.md`): the player is one person who climbs tiers | Not present. The player is the omnipotent architect from minute one. No `CareerState`, no sub-stages, no player character | **Major, new system** |
| 2 | **Bader-Ofer with surplus agreements**, unit-tested against 2 historical elections (`07`) | `seats.allocateSeats` uses **largest remainder**, no surplus agreements, no historical data | **Major, correctness** |
| 3 | `applyAction(world, action) => {world, events}` with Zod-validated Action objects (rule 2) | The store's `act()`/`mutate()` run closures; actions are not serializable data; no Zod | Major, architecture |
| 4 | Event log tagged `player\|ai\|system\|architect\|narrative`, replayable (rule 3) | A history list exists but untagged and not replayable | Major |
| 5 | Headless `npm run sim -- --years 30 --seed 42` with invariants (CLAUDE.md) | Missing (tests/fuzz only). No `sim` script | Major |
| 6 | Base tick = 1 week, Web Worker, daily sub-ticks for hot events | Turn length is selectable (week/month/…) but default is month; no Worker | Medium |
| 7 | No magic numbers: `config/*.json` + `docs/BALANCE.md` | Constants are inline in engine code; no `config/` | Major (broad refactor) |
| 8 | Determinism: no `Math.random`/`Date.now` in `/engine` | Two uses: `engine/init.ts:12` (random default seed) and `engine/members.ts:135` (id slug). Everything else uses the PRNG | Small, easy fix |
| 9 | Character model: 12 traits, 4 ideology axes -100..100, ambitions, directed relationships (-100..100, typed), knowledge sets | 7 traits, positions on 4 axes, memory yes; **no relationship graph**, no ambitions list, no incomplete-information model | Major |
| 10 | Utility AI with weighted scoring and stored `reason` | Probabilistic rules per storyline kind; reasons exist only as text on events/memory | Medium |
| 11 | Per-MK individual voting model with reasons and a vote map (`06`) | Bill votes are projected per party/aggregate, not per MK; no no-confidence/constructive motion in the bill engine | Medium |
| 12 | Autonomy: `AUTONOMOUS \| DIRECTED \| PLAYER_CONTROLLED`, only in Architect | We have `auto/directed/player/off`, available in the normal UI | Small, rename/gate |
| 13 | Architect injection **may not force outcomes**; consequence setting FREE/CONSEQUENTIAL; undo/redo; scenario editor; alternate timelines | Direct control exists, `simulateOverrides` ≈ CONSEQUENTIAL; but bills/storylines **can be force-resolved**, no undo/redo, no scenario editor, "duplicate world" is the only branching | Medium. Force-resolve conflicts with the "injection" rule and needs a decision |
| 14 | Real-person rules (disclaimer on Home and on every real character card; no criminal/sexual/violent/health content for real people) | Fictional/real markers exist; the exact disclaimer text and per-card display are missing; event generator not audited for these rules | **Must fix before more content** |
| 15 | `data/` files with `verified` flags (`roster_real.json`, `historical_elections.json`, `localities.json`, …) | Data lives in TS files (`knesset26.ts`, `parties.ts`); no JSON seed data, no historical elections | Medium |
| 16 | National systems: voter segments, local government and map, advisors, social networks, polling houses | Economy/security/media exist at a basic level; none of the others | Major, new systems |
| 17 | Narrative layer (LLM + template provider, Zod, cache) | `narrative.ts` is an interface with no provider; templates exist | Medium |
| 18 | Election night scene, campaign engine, primaries, local elections | Campaign exists in basic form; no election-night scene, primaries or municipal elections | Medium |
| 19 | Timeline: starts 2026, runs for decades, aging, retirement, talent pipeline | Starts Dec 2026; no aging/retirement/pipeline | Medium |

## 3. Things to preserve (do not break)
Existing saves (schema 5 + migrations), the Hebrew command interpreter, the home screen/multi-world saves, the mobile layouts and their Playwright checks, the 95 unit tests.

## 4. Decisions made
See `docs/DECISIONS.md`: keep the stack; **user-entered API key in Settings, no proxy**.

## 5. Proposed plan
The spec's phase order still fits, but several items are retrofits, not green-field:
- **Phase 1** should start by fixing the foundations: (a) replace largest-remainder with **Bader-Ofer + surplus agreements** and add the 2 historical-election tests (needs `data/historical_elections.json` from the designer); (b) introduce serializable **Action + `applyAction` + tagged event log** by wrapping the current `act()` closures rather than rewriting commands; (c) add **`npm run sim`** with the listed invariants; (d) remove the two non-deterministic calls; (e) start `config/` by moving the constants of one subsystem and documenting them in `BALANCE.md`.
- **Phase 2** reuses storylines/memory/bills; adds relationship graph, utility AI with reasons, per-MK voting.
- **Phase 3** (Career) is entirely new; the existing omnipotent UI becomes Architect mode (Phase 4) and should be hidden from Career play.
- Real-person rules (item 14) should be applied immediately in Phase 1.

## 6. Questions for the designer (spec ambiguities)
1. **Force-resolve:** the spec forbids forced outcomes for injected items. Keep our "force outcome" buttons (as direct control, logged as an override) or remove them?
2. **Autonomy visibility:** hide the autonomy panel and Command Center in Career mode, as the spec says? That changes the current default experience.
3. **Historical data:** can you provide `historical_elections.json` (two verified results)? Without it the Bader-Ofer tests cannot be verified.
4. **Roster:** keep the current Knesset-26 list (marked as game assumption) or will you supply `roster_real.json`?
5. **Start date:** the project starts at 15 Dec 2026 (38th government); the spec says "starting in 2026". Keep it?
6. **API key:** is a user-entered key acceptable (D2)?
