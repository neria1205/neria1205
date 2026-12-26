# Gameplay overhaul — final report (phases D-A … D-G)

## 1. What was wrong (see `docs/DIRECTOR_LOOP_AUDIT.md`)
The game was a dashboard with a "next turn" button: time advanced in weekly ticks, most numbers moved by themselves, decisions were isolated events, other politicians were scenery, and nothing told the player what to do or why something happened. Elections and the editor tools were separate screens, not part of play.

## 2. Systems changed or added
- **Monthly loop** (`engine/director.ts`, `config/director.json`): month = 4 real weekly ticks; briefing → 5 actions → resolution → a report diffed from a month-start snapshot (nothing invented).
- **Meaningful actions**: 15 actions in six categories (influence, party, coalition, public, media, institutions), each with cost, chance, shown "why this chance" factors, and real effects on parties/indicators/memory.
- **Independent actors** (`engine/actors.ts`): each party leader has an agenda derived from state and from how the player treated them; they act every month on their own and remember.
- **State-driven events and consequences** (`engine/eventgen.ts`, `chains.ts`, `data/eventsDirector.ts`): the month's event follows the live tensions, shows why it happened, 12 consequence chains, quiet months, the five-response "coalition crumbling" crisis.
- **Objectives and achievements** (`engine/objectives.ts`): up to 7 objectives from the live state with progress, reasons, deadlines and shortcut actions; 12 achievements measured from real counters.
- **Election cycle** (`engine/dirElection.ts`, `config/election.json`): prep & primaries → campaign → debates → election night → government negotiation, with 11 campaign actions, rival moves, vetoes/signals that change coalition odds, goals and achievements.
- **Editor layer** (D-F): architect/commands are "פעולות במאי": free, marked in the log and in the monthly report, never counted as play; a direct override holds objective/achievement closing for that month.
- **Mobile dashboard** (D-G): collapsible secondary sections, jump chips, a bottom bar with the remaining action count, touch targets ≥40px (22 → 1 undersized targets), month page 5.3 → ~3 screens at 360px.

## 3. New mechanics (player-visible)
Chance with explained factors; political capital; quiet months that are worth something; consequences that arrive later and say "because of your decision"; actors who retaliate or support; objectives that appear because of a problem; campaign vetoes/signals/debate prep; negotiation with demands paid in capital; a summary card after each election cycle.

## 4. How the three-month loop works
Month 1: the briefing shows six national tiles, what is urgent, what the world did, suggested actions and objectives; the player spends up to 5 actions and decides the pending event; "end month" runs 4 ticks, lets actors move, raises the next event from the state (or a quiet month), updates objectives and writes the report. Months 2–3 repeat with consequences, memories and new objectives from the changed state. Covered by `tests/director*.test.ts` and the bot (`npm run sim`).

## 5. Preserved
Career mode (61-A…C), the simulation engine and determinism (no schema bump: the director state is an optional field), the Elections/Coalition/Architect/Commands pages (manual/advanced use), IndexedDB saves, Hebrew RTL, the real-person disclaimer and rules, optional LLM.

## 6. Still needs improvement
- Balance needs human playtesting (the bot unlocks achievements and finishes objectives fairly easily; campaign actions move results modestly; chained events are rare with a random bot).
- Primaries are one abstract action; negotiation has no per-portfolio detail.
- No separate notification for achievements/goal rewards (they appear in reports).
- Career elections/endings (61-D) and the career "path" content (61-E) are paused and not part of this overhaul.
- Not tested on a real Samsung S24 FE: all checks use emulated 360/393px viewports.
- The single-file HTML export is the pre-overhaul build and can be regenerated on request.
