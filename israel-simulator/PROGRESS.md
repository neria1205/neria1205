# PROGRESS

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
