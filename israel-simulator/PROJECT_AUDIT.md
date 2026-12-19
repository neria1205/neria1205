# PROJECT_AUDIT — Phase 0 for the 61-style career (docs/spec/16)

Audit of the existing project against Part A of `docs/spec/16-61-style-career.md`, done against the source (not the deployed build). Status: ✅ exists · 🟡 partial · ❌ missing.

## Part A inventory
| Area | Status | Where / note |
|---|---|---|
| Command center, selectable turn length (week/month/quarter/half-year), indices, event panel with decisions, free-text decision, narrative text | ✅ | `pages/Overview`, `components/EventPanel`, `src/narrative/` |
| Architect / omnipotent: seats, rules, Basic Laws, election date, parties create/merge/split, polls/indices, event injection with intensity | ✅ | `engine/architect.ts` (~37 ops), `pages/Architect.tsx` |
| Natural-language command bar | ✅ | `engine/nlcommand.ts`, `pages/Commands.tsx` (hidden during a career, D7) |
| Elections: campaign weeks, election night (regional counting, coalition math to 61), results editor, fictional parties | ✅ | `engine/campaign.ts`, `components/ElectionNight.tsx`, `pages/Elections.tsx` |
| Coalition/government: cabinet builder, templates, agreements, ministries create/merge/rename/delete, deputies, external figure as minister | ✅ (external figure 🟡: politician without a seat can be appointed, no dedicated UI flow) | `engine/government.ts`, `cabinet.ts`, `pages/GovernmentPage.tsx` |
| Stability: rebel MKs, external support, no-confidence (61), alternative government, coalition commitments | ✅ | `engine/coalition.ts`, `components/RebelsCard.tsx`, `consequences.ts` |
| Knesset: bills (private/government), readings, committees, filibuster/delays, vote forecast by faction, take-control-of-vote | ✅ | `engine/parliament.ts`, `pages/Legislation.tsx` |
| Party War Room | ✅ | `components/WarRoom.tsx`, `pages/Parties.tsx` |
| MK database: 120 MKs, verification, list vs faction, simulation traits, disclaimer | ✅ | `engine/members.ts`, `data/knesset26.ts` |
| Economy (indicators, trends, budget, policy tools, delayed effects) | ✅ | `engine/economy.ts`, `config/economy.json`, `policy.ts` |
| Security & foreign relations | ✅ | `engine/nation.ts`, `pages/Nation.tsx`, `Security.tsx` |
| Media & polls (fictional outlets/pollsters, house effects, true values in Architect) | ✅ | `engine/electorate.ts`, `pages/Media.tsx` |
| Storylines, history, timeline, AI decisions with reasons | ✅ | `engine/world.ts`, `narrative.ts`, `pages/HistoryPage.tsx` |
| Career (early version): staged 1.1→3.4, action points, stats, journal, legacy | ✅ | `engine/career.ts`, `pages/Career.tsx`, `config/progression.json` |
| Narrative layer + guardrails + fallback | ✅ | `src/narrative/`, `engine/safety.ts` |

## What the 61-style spec needs that does NOT exist
| Spec | Status | Gap |
|---|---|---|
| B1 Start screen centred on **"להתחיל קריירה"**, hemicycle + 61/120, terms checkbox; opening / background / party / difficulty | 🟡 | Home has a generic New World wizard (scenario, career toggle, roster…). No *opening* choice (backbench MK / found party / activist), no *background*, no career-difficulty effects |
| B2 Monthly turn with action budget, **"סיום החודש"**, monthly report cards | ❌ | Career runs on **weekly** action points (`cfg.actionPointsPerWeek`) and tiers; no monthly report |
| B3 HUD: trust, influence, funds, **"ח"כים איתך X/61"**, actions left | ❌ | Career stats exist (recognition, network, integrity, influence, closeness, reputation); no funds, no 61-counter |
| B4 Meetings (4 intents), per-character trust, promises tracker, `BROKEN_PROMISE` memory | ❌ | Politician `relationships` and `memory` exist and can back it |
| B5 Bill wizard for the player, vote gathering, **judicial review (בג"ץ)** | 🟡 | Bills + vote forecast exist (`parliament.ts`); no player-authored wizard, **no court step** |
| B6 Post / interview / tour | ❌ | Tier-3 `rally`/`partyMedia` actions are the nearest |
| B7 Paths + **endings screen** (share card, legacy grade) | 🟡 | `legacy` text exists; no grade, no share |
| B8–B9 Career elections (list slot, primaries, campaign in months), coalition talks via meetings | 🟡 | Primaries/list/challenge exist in stages 1.4–2.x; coalition talks are the Architect-style builder |
| B10 Weekly challenge | ❌ | Engine is deterministic: seed from ISO week is cheap |
| B11 Multiplayer | ❌ | Needs a server; last, after approval |
| Part C/D Career-vs-Architect UI split, 5 bottom tabs (החודש שלי / אנשים / כנסת / מפלגה / חדשות), role-unlocked deep screens | ❌ | Today the same 20-section nav serves both; only Command Center is hidden in a career |
| `config/career61.json` | ❌ | To be created per spec |

## Decisions / conflicts to resolve before 61-A
1. **API key:** already decided (D2): user-entered key in Settings, no proxy. Unchanged (needed for B4 free-text meetings in 61-E).
2. **Existing career vs 61-style career:** the staged career (activist → … → PM, weekly AP) must stay. Proposal: keep it as opening (3) "long career from activist"; add the **monthly mode** as the default for openings (1) and (2) using a new `career61` state that wraps `CareerState` (shared stats, monthly action budget, HUD). One engine, two pacings — no deletion, schema bump 9 + migration.
3. **Turn length:** career 61 runs 4–5 weekly engine ticks per "סיום החודש" (spec allows); the existing Web Worker fast-forward is reused.
4. **61 counter definition:** MKs whose `loyaltyToLeader`/relationship with the player (trust) ≥ threshold, plus own party; computed from `members` + new per-character `trust` (stored in `career61.trust`, threshold in config).
5. **Legal/originality:** only the gameplay structure is reused; names, texts, UI are our own (already the case).

## Proposed plan for 61-A (needs approval)
- `config/career61.json` (+ BALANCE rows), `src/engine/career61.ts`: state (opening, background, difficulty, month actions, funds, trust map), `endMonth()` (4–5 ticks via `advanceTurn`, monthly report cards), the 61 counter.
- Wizard: "להתחיל קריירה" home card with hemicycle; opening/background/party/difficulty; terms checkbox.
- Career UI shell: HUD + 5 tabs (החודש שלי, אנשים, כנסת, מפלגה, חדשות) + "more" menu; Architect keeps the existing full nav.
- Tests (monthly loop determinism, action budget, 61 counter) + Playwright at 360/393 for 12 playable months.
- Migration 8→9 + test; sim `--career61 bot`.
