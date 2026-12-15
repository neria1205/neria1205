# PROJECT_STATUS

_Last updated: after Phase 8 (polish & testing). Location: `israel-simulator/` (the sibling `english-command/` app is untouched)._

## Implemented (all wired to real engine code)
- **Shell**: Hebrew RTL layout, dark-navy design system, sidebar (desktop) / bottom bar + “more” sheet (mobile), 14 sections, toasts, hash routing, lazy-loaded pages.
- **Elections**: editable seats with live `n / 120` counter, validation (total, threshold with omnipotent override), auto-balance, add/remove/edit parties (name, colour, leader, ideology, 4 policy axes), results analysis (largest party, blocs, coalition options, bargaining power, PM candidates), election history, full campaign flow (polls, per-party strategy, proposal → editable result → confirm).
- **Knesset**: 120-seat hemicycle + proportional bar, click-to-inspect party, coalition/external rings.
- **Formation**: PM selection, per-party role (coalition / external / opposition), majority indicator (paper / reliable / rebels / conditional external), explicit minority-government confirmation, agreements editor (stored, referenced by later events), formation report.
- **Government**: org chart, appoint/dismiss, deputies, create/rename/merge/abolish ministries, extra positions, double-portfolio guard.
- **Simulation**: 149 event templates × 3 authored options + custom; consequence engine; persistent crises (≤5); turn lengths; coalition monitoring with reasons, rebellion/leave probabilities; departures; no-confidence & budget-failure → elections.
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
- Event library is finite (149 templates); long games will repeat themes (a recency penalty reduces repeats).
- Party-specific logos, minister photographs and MP-level names for all 120 seats are not modelled (seats are anonymous dots; ~3 fictional MPs per party).
- Mobile/tablet checked via automated overflow tests and screenshots at 390 px & desktop only; no manual screen-reader or keyboard-only audit beyond focus rings/ARIA labels.
- No unit tests for React components (UI covered by the e2e script).

## Architectural decisions
Derived indicators (stability, tension, support, performance) instead of authored deltas → every change explainable. Party coalition status lives only in `government.*PartyIds` (no duplicate field → cannot be both). Election edits use a local draft committed only when valid. Store actions run on clones and are consistency-checked before commit.

## Next steps
Server-side LLM narrative provider; more event templates & chained storylines; MP-level seat roster and rebellion votes; legislation vote simulation; tablet-specific layouts; component tests.
