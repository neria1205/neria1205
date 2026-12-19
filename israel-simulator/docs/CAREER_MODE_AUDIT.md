# CAREER_MODE_AUDIT — "Political Career Mode: Complete Gameplay Expansion" (v3.1)

Phase 0 only (audit; no code changed). Source of truth: the repository at the commit after "ui: consolidate navigation into hubs". Read: `PROGRESS.md` and `docs/DECISIONS.md` (D1–D8; note they live at the repo root / `docs/`, not `docs/PROGRESS.md`), `docs/spec/*` (incl. spec 16), `PROJECT_AUDIT.md`, and the engine/UI code.

## 0. Corrections to the premises in the v3.1 brief
| Brief says | Reality in this repo |
|---|---|
| 52 passing tests | **163** tests in 16 files (`npx vitest run`), all passing — the regression bar is higher |
| 15 starting backgrounds exist | **No.** 61-A added **7** backgrounds (`config/career61.json`); the older staged career has no backgrounds. The 15 in the brief would be *new*; the 7 must be kept or mapped (see §4) |
| Weekly gameplay with action hours, energy | Engine ticks weekly; the **career** now uses a **monthly** budget (3 actions/month, `career61`, spec 16). The older staged career still has weekly AP (`career.apLeft`). Energy/stress does not exist |
| "Preserve weekly structure" | Conflicts with spec 16 (1 turn = 1 month in Career mode, engine runs 4 weekly ticks). Needs a decision (D-C1) |
| "Five fixed bottom tabs: Career / Politics / Government / Media / Events-Menu" | Spec 16 Part C (approved, built in 61-A) already defines a career shell: החודש שלי / אנשים / כנסת / מפלגה / חדשות. The new five-tab proposal **conflicts**; one of them must win (D-C2) |
| Existing party "branch" system, branch elections, MY BRANCH | Not present (only the word "סניף" in a few career action labels, e.g. `branch` action = +stats) |
| Primaries system "must remain central" | Exists only as a **career action** (`primaries`, gate in `config/progression.json`) — a stat check, not a voting simulation |
| Memory, relationships | Exist: `Politician.relationships`, `rivalries`, `memory[]` (`MemoryEntry`, kinds denied/promoted/dismissed/criticized/supported/betrayed/excluded) |

## 1. What exists and can be reused
| Brief area | Existing system | Reuse level |
|---|---|---|
| Career stages (§2) | `src/engine/career.ts`: 13 sub-stages 1.1…3.4, stat-gated (recognition, network, integrity, influence, localStanding, closeness, activity, reputation), tier-2/3 **derived from the world** by `refresh()`; `career61.ts` wraps it with openings/backgrounds/monthly loop | **High** — extend stages; do not replace |
| Autonomous characters (§5) | `Politician.autonomy` (`auto/directed/player` modes already exist), `ai.ts` utility AI with `reason` strings, party AI states, `memory.ts` | **High** — three control modes already modelled; directives and ambitions need depth |
| Relationships/memory (§6) | `relationships`, `rivalries`, memory entries with weight | Medium — single number per pair; no categories (ally/mentor/protégé…) |
| Party internals (§7) | `Party` (unity, loyalty, satisfaction, ambition, status), `InternalFaction` (`members.ts`), rebel MKs, `RebelsCard`, party leader changes via `challengeLeader` career action, `dissolve/split` ops | Medium — factions exist but without power centres/leadership-election rules |
| Advisors (§9) | `nation.ts` `advisors` (role, skill, loyalty, integrity, salary, ambition) with effects | **High** — extend to a personal office (roles list in §9) |
| Parliament (§10, 11) | `parliament.ts` (bill pipeline proposal→committee→final, committees, filibuster, votes per MK incl. rebels), `KnessetMember` (status replaced/resigned, entry elected/replacement), `settings.rules.norwegianLaw` flag (**currently no behavioural effect**, known gap) | Medium — Norwegian law needs real behaviour |
| Budget deadline (§11) | `economy.budgetOverdueMonths`, `rules.budgetDeadlineMonths`, no-confidence grace (D7), `approveBudget` | Medium — consequence "automatic dissolution" partly modelled in `consequences.ts`; small-party leverage missing |
| Coalition (§12) | `coalition.ts`, `formation.ts`, ministries, deputy ministers, `Coalition` page, rebels bring down government (earlier request) | Medium — **rotation agreements absent** (only an event template mentions it) |
| Courts/legal (§13) | Only event templates mentioning בג"ץ / immunity (`data/events*.ts`) and `highCourt`-like effects in `interpret.ts` | **Low** — no petitions, AG, investigations, indictments or immunity process |
| Elections (§14) | `campaign.ts`, `electorate.ts` (voter segments, poll firms, IPF election night), surplus-vote agreements, `ElectionNight.tsx` | **High** — add campaign choices/events on top |
| Finance (§15) | `nation.capital` (single political-capital number), `career61.funds` (single number) | Low — separate wallets, donation rules and audits missing |
| Media (§16, 18) | `Media` page, news generation, outlets, polls; real outlets list by orientation (just added) | Medium — no leaks/trial balloons/social network model |
| Local government (§19) | `nation.local` (municipal capital), `data/localities.json`, mayors in types, council career stage (`runCouncil`) | Medium — no municipal elections/coalitions yet |
| Explainability (§21) | Engine already records `reason` strings in the AI and consequences (`ReasonBag`, `Effect.reason`) and `TurnSummary.lines` | **High potential** — but calculations are not stored as weighted factor lists; needs a convention |
| Event log (§22) | Tagged log (`player/ai/system/architect/narrative`), `Severity` on events/news, `AutoPause` settings | Medium — add an importance field + filters/archival |
| Saves (§25) | IndexedDB saves, autosave, rolling backups, export/import, versioned migrations (now SCHEMA 9) | **High** |
| Determinism/Zod actions (§26) | `Rng` from `rngState`, `applyAction` Zod union, `checkConsistency`, sim invariants | **High** — all new systems must be actions |
| Mobile UI (§24) | Hubs-based nav (12 entries), career shell + HUD (61-A), Playwright at 360/393 | See conflict D-C2 |

## 2. Missing (new systems)
Branch model and branch elections · political brokers & political-debt ledger · personal wallets and donation/legal-finance rules · delegation with power centres · personal office (beyond nation advisors) · career map with multiple paths · leadership-election rules per party · rotation agreements · working Norwegian law · High Court petitions, AG/legal advice, investigation→indictment lifecycle, immunity · campaign decisions/events/debates · leaks & trial balloons · energy/stress/burnout & retirement-and-return · municipal elections/coalitions · "Why did this happen?" panel · event importance/filter/archive · relationship categories.

## 3. Required data-model changes (all optional fields + migrations, SCHEMA 10…)
- `GameState.careerMode?` (extends `career`/`career61`): positions history, paths, retirement/legacy/comeback state, personal indicators (energy/stress/burnout/family).
- `branches[]` (id, locality, chair, members {registered, active, loyal}, budget, factions, rivals, brokers) and `BranchElection` records.
- `brokers[]` + `debts[]` (who/what/formal|informal/delivered/active/consequence) — linked to `memory`/relationships.
- `delegations[]` (area, delegate, authority, budget, objective, reporting, autonomy).
- `office` (positions + `Advisor` extensions: ambition, connections, cost).
- `wallets` {personal, branch, party, campaign, office, ministry}, `financeRules` (config by date/scenario).
- `agreements[]` (coalition + rotation) with date/conditions/intent tracking.
- `legal` {petitions[], investigations[], cases[], immunityRequests[], advice[]} + `rules.legal` config by date.
- `explain: Record<id, Factor[]>` — a bounded ring of the last N weighted decisions (factor, weight, sign).
- `LogEntry.importance` (critical/important/background) + compact archive for background events.
- Relationship **category** derived from numbers + memory (not stored) to keep migration trivial.

## 4. Conflicts and risks
1. **Spec 16 vs this brief** (monthly loop & career shell vs weekly actions & new five tabs). Proposal: keep the monthly loop (D8 already approved and built); map this brief's actions/energy onto the monthly budget; keep the 61-A shell (4–5 tabs) and place "My Branch / Brokers / Delegation / Office / Legal" as sections *inside* the existing tabs (אנשים, מפלגה, כנסת, חדשות) rather than a second nav. **Needs the user's decision.**
2. **Backgrounds**: 7 exist (61-A) vs 15 requested. Plan: extend `config/career61.json` to 15 (keep the 7 ids), each with relationships/skills/resources/opportunities.
3. **Bottom-of-list MK loses seat at first election** (61-A known gap) — must be solved by branch/primaries before this track starts (61-D overlaps).
4. **Performance**: sim is ≈23 s per 30 years; per-branch/broker/delegate simulation across hundreds of entities can double it. Mitigation: aggregate non-player branches (statistical), simulate only the player's region in detail; event archive compaction.
5. **Real-person rules**: legal/investigation/immunity content must stay generic/fictional and must never attach criminal allegations to real people (project rule + brief §13). Investigations should only target generated or player characters; real MKs excluded from the pipeline (config flag).
6. **Legal accuracy**: all rules configurable by date; anything not confirmed is `verified:false` and listed in `docs/DECISIONS.md`. Political finance/broker content must remain gameplay-abstract (no real-world evasion instructions) — noted for design review.
7. **Existing tests** (163) and Playwright suites depend on current nav labels/routes; hubs keep old routes alive, so keep that convention.
8. **Explainability** must come from the real calculations: requires refactoring primaries/branch/vote code to return factor lists, so build them in from the start (don't retrofit).
9. **Balance**: no silent changes; all numbers in new `config/*.json` + `docs/BALANCE.md`.

## 5. Mapping of the brief's phases to this repo, with complexity (S/M/L/XL)
| Brief phase | Content | Depends on | Complexity | Notes |
|---|---|---|---|---|
| 1 Career foundation | position history, stages/paths, requirements, dashboard, context actions, 15 backgrounds | 61-A | **M** | Reuse `career`/`career61`; add career-map UI |
| 2 Branch + brokers + debts | branch model/UI, membership, branch elections, brokers, debt ledger | 1 | **XL** | Largest new subsystem; explainability convention first |
| 3 Network & party politics | factions with power, ambitions, directives, relationship categories, party leadership elections, delegation | 2 | **L** | `autonomy` modes exist |
| 4 Office & parliament | advisors → office, MK dashboard, committees, legislative actions | 61-C overlaps | **M** | Overlaps spec-16 phase 61-C (bill wizard); merge |
| 5 Government | ministries, rotation, budget leverage, Norwegian law, PM play | 3,4 | **L** | |
| 6 Legal | petitions, AG, investigations, immunity | 5 | **L** | Real-person safeguards |
| 7 Campaign/finance/media | campaign choices, wallets, leaks/balloons, social | 2 | **L** | |
| 8 Local & personal | municipal elections, burnout | 3 | **M** | |
| 9 Explain/events/polish | WHY panel, importance, filters, nav | all | **M** | Start the WHY data model in phase 1–2 |

Overlap with the approved spec-16 track: 61-B (meetings), 61-C (bill wizard/vote gathering/judicial review), 61-D (paths/elections/endings) cover roughly brief phases 1, 4 and parts of 5–6. **Recommendation: do not run two tracks; merge them into one ordered plan.**

## 6. Recommended implementation order and first milestone
1. Finish spec-16 **61-B** (meetings → trust, promises tracker, `BROKEN_PROMISE` memory). This is the seed of the debt ledger and relationship consequences.
2. **Milestone M1 (first of this brief):** *Career foundation + explainability core* — `positions history`, 15 backgrounds, career map UI, `Factor[]` explain convention with a first "למה זה קרה?" panel for the monthly report and for 61 counter changes. Small, testable, no new subsystem.
3. **M2:** My Branch (model + membership actions + branch election with full factor list), then brokers + debt ledger.
4. Then in brief order: 3 → 4 (merged with 61-C) → 5 → 6 → 7 → 8 → 9; fix the first-election seat problem in M2 via primaries/list placement.

## 7. Decisions needed from the user before Phase 1
- **D-C1:** Confirm career time unit = **month with action budget** (keep 61-A) rather than weekly hours.
- **D-C2:** Navigation: keep the 61-A career shell (recommended) or adopt the brief's five tabs (Career / Politics / Government / Media / Events-Menu) as the career-mode shell.
- **D-C3:** Merge this brief with the spec-16 61-B…61-E phases into one roadmap (recommended), and which comes first.
- **D-C4:** Real MKs excluded from investigation/immunity storylines (recommended).

*Awaiting approval; no implementation started.*
