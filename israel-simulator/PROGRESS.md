# PROGRESS

## Phase 2 — Living world, core (done)
**Built**
- `src/engine/ai.ts`: deterministic utility AI. Party strategy states GROW/SURVIVE/GOVERN/OPPOSE/MERGE re-scored every 28 days, each with a Hebrew `reason`; individual MK defection scoring (ambition, grievance memory, loyalty, rivalry with leader, party in danger, unity); faction splits (≥1/3 of a faction) and party mergers; relationships (directed, −100..100) updated on betrayal and decaying monthly; cooldown after a move.
- Individual voting model: each MK has a vote and a reason (rebels, grievance, low loyalty); close votes log the breaking MK with the reason. Readings already existed (first reading → committee → second/third).
- All decisions go to the event log as `ai` with reasons; new History tab "החלטות AI"; strategy badge on party cards (reason in tooltip).
- Sim summary now lists AI decisions and early elections; the bot player passes the budget most of the time.
- Fixed a real balance bug: polls snowballed so governing parties reached ~100 seats (now they drift around actual seats, capped).
- Event engine (lifecycle + escalation + ~100 templates) and memory existed from earlier work and are unchanged.

**Results:** typecheck clean; 108 tests; 30-year sims seeds 42/7/99: 0 violations, ~30–39 s; 7–8 early elections, ~50–60 defections, 4 mergers per run; PMs vary across seeds.

**Known issues**
- Coalitions built by the bot are sometimes large (80–99 seats) because it adds partners until 61 and big parties overshoot.
- Defections always go to the nearest-spectrum party; no "new party" founding by the AI yet.
- The bot's governments still pick the largest party's leader as PM; party leadership changes are rare.
- No dedicated "10–15 grounded event types" audit was done; existing templates were not changed.

**Next:** Phase 3 (awaiting approval).

---

## Phase 1 — Foundations (done)
**Built**
- Seeded PRNG in the world, no `Math.random`/`Date.now` in `src/engine` (grep = 0).
- `applyAction(world, action)` with Zod validation → `{world, events}`; actions: `ADVANCE_WEEK`, `CAREER_START`, `CAREER_ACT`. Input never mutated.
- Tagged event log (`player|ai|system|architect|narrative`), replayable (strict `seq`).
- Bader-Ofer with surplus agreements; reproduces Knesset 24 and 25 official results exactly (`data/historical_elections.json`).
- Scheduled term-end election; basic coalition formation (existing).
- Career sub-stage 1.1: 5 actions, action points, recognition/network/integrity, advance to 1.2.
- Headless `npm run sim`, with invariants (120 seats, PM exists, unique MKs, finite numbers, time monotonic, log replayable).
- Web Worker for fast-forward ("התקדם 12 שבועות"), with main-thread fallback.
- Mobile Career page; save/load via IndexedDB (schema v6, migration 5→6).
- Real-person disclaimer on Home and on every verified (real) MK sheet.
- `trimHistory` keeps long games fast.

**Files:** `src/engine/{baderofer,actions,career,log,sim,worker,tickClient}.ts`, `src/pages/Career.tsx`, `src/utils/disclaimer.ts`, `config/{rules,progression}.json`, `data/historical_elections.json`, `scripts/{sim.ts,career.cjs}`, `tests/{baderofer,phase1}.test.ts`, plus edits in `turn.ts`, `consequences.ts`, `seats.ts`, `init.ts`, `validate.ts`, store, nav/App.

**Run:** `npm run dev`; `npm run typecheck`; `npm test`; `npm run sim -- --years 30 --seed 42`.

**Results:** typecheck clean; 103 tests pass; 30-year sim seed 42: 1566 weekly ticks in 28 s, 0 invariant violations.

**Known issues / incomplete**
- The Career recognition decay (0.4/week) is stronger than a casual player's gains; needs balance tuning.
- Some magic numbers remain in the old event/economy code (listed in BALANCE.md).
- Career is a separate track from the existing sandbox/omnipotent mode; the Command Center is not yet hidden in Career mode (open question).
- One generic event ("חשדות שחיתות כלפי בכיר בממשלה") mentions a criminal investigation of an unnamed official; it never names a real person, but should be reviewed in Phase 2 against the real-person rules.
- "Always a government or a legal caretaker" invariant is checked only in the simulation phase.

**Next:** Phase 2 (awaiting approval).
