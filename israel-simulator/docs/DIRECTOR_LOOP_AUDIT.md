# Director-mode gameplay overhaul — Phase 0 audit and plan

Source: user brief "GAMEPLAY OVERHAUL — CORE GAMEPLAY RECONSTRUCTION". Audit only; no gameplay code was changed.
Method: reading the engine/config structure and my own record of phases 1–7 and 61-A..C. Items I could not confirm without playing are marked (unverified).

## 1. What exists
| Area | State |
|---|---|
| Time | Director mode: `ADVANCE_WEEK` (weekly tick, fast-forward in worker). Career-61 layer: monthly loop with 3 actions/month, but **only for a career**. |
| Actions | `nationAct` (≈20 acts: economy/security/foreign/local/media/org/advisor) paid in **political capital**; `commands` (omnipotent commands); `architect` ops (editor). |
| Events | `eventgen` templates + `processDecision` (options → effects, ReportBag reasons). Events appear as a queue/panel. |
| Actors | `ai.ts` party AI states + defection score; `memory.ts` person memory; `members`, `roster` with traits. |
| Elections | Full engine (Bader-Ofer, formation, campaign, ElectionNight). |
| Missing | Achievements/objectives for director mode (only career has legacy text); monthly briefing; per-month action budget in director mode; resolution report across a month; event chains driven by actor agendas. |

## 2. Diagnosis against the brief
1. **No reason to act** in director mode: capital regenerates passively, weekly advance is free, nothing is due. The weekly rhythm also makes "what happened this month" hard to read.
2. **Systems are reachable but not tied together:** nation acts change indicators; party AI changes parties; events apply effects — but a player action rarely appears as a cause in later events, and actors' agendas are not shown (unverified degree of memory use in `eventgen` weights).
3. **No objectives or achievements** → no progression signal.
4. **Elections** are a strong milestone already but are not connected to monthly objectives.
5. **Complexity without guidance:** 12 nav entries/hubs, many stats; nothing says "do this now".
6. **Reusable as-is:** Rng/applyAction/validation, nation acts + capital, event templates + processDecision, party AI, memory, elections, 61 monthly-loop pattern (`endMonth` = 4 forced weekly ticks), explainability factor lists.

## 3. Proposed plan (incremental, each phase ends with tsc/vitest/sim/commit and stops for approval)
- **D-A Core loop (Priority 1).** New `director` layer (like `career61`, no new simulation duplicated): month = 4 weekly ticks; configurable action budget (default 5, `config/director.json`); *briefing* built from state (stability, economy, security, satisfaction, coalition, opposition + top 3 developments + urgent items); actions = existing nation acts/commands regrouped into the six categories with cost = 1 action + capital and a shown success probability where one exists; *resolution report* (what happened, who gained/lost, relationship changes, carry-over). Week-by-week advance stays available as "advanced" mode. Save migration v11→v12, old saves open with director loop off/defaulted.
- **D-B Actors (P2).** Agenda per important actor (ambition, short/long goal, rival/ally) derived from existing traits + AI state; monthly "actor moves" that appear in the briefing; memory entries that cite causes.
- **D-C Events from state (P3).** Weight templates by tensions (coalition margin, scandal pressure, protest level…), add chains (follow-ups scheduled with causes), 5-option crisis template like the brief's coalition example.
- **D-D Objectives and achievements (P4).** Short/medium/long objective generator from state; achievements with measurable conditions only.
- **D-E Election cycle (P5).** Calendar, primaries/campaign actions feeding existing election engine.
- **D-F Director/editor labelling (P6).** Mark architect/commands as "פעולת במאי" and keep them separate from normal actions.
- **D-G Dashboard/mobile (P7).**
- **Three-month prototype** = D-A + a seeded crisis starter scenario using D-B/D-C hooks; validated by a headless test that plays 3 months and asserts consequences/memory carry over.

## 4. Decisions needed from the user
1. **Relation to the existing career mode (61-A..C):** keep both (director loop = default for world mode, career = separate mode), or fold? Recommended: keep both; career stays as is.
2. **Priority vs 61-D:** pause 61-D (career elections/endings) and do D-A first? Recommended: yes — the brief says gameplay loop first.
3. **Weekly tick:** hide behind "advanced" toggle (recommended) vs remove.
4. **Action budget:** 5/month as the brief suggests (config-tunable)?
5. **Real people:** actors' agendas/scandals for real MKs follow existing safety rules (no criminal/sexual/etc. content about real people; scandals only for fictional actors). OK?

## 5. Risks
Balance of a new action budget against capital economy; save migration; keeping the 30-year sim invariant-clean when months become the unit; scope — hence the phased approach.
