# 01 — Career Progression

## Rules
- Promotion depends on achievements and circumstances, **never** on a fixed number of turns.
- Every sub-stage defines four things: **entry conditions**, **available actions**, **risks** (ways to drop down) and **exit paths**.
- The player can fail, lose, leave a party, quit, return and rebuild. Dropping down moves the player back a sub-stage but keeps their history, relationships and reputation.
- Thresholds live in `config/progression.json`. Never hardcode them.
- Alternative paths are first-class: local government, party apparatus, journalism, activism, advisory roles and security or academic careers can all lead into politics.

## Tier 1 — Public Figure (איש ציבור)

| Sub-stage | Key actions | Advance when (examples, configurable) |
|---|---|---|
| 1.1 Activist (פעיל) | Demonstrations, posts, NGO work, op-eds, joining movements | Recognition ≥ threshold and a network of N relationships |
| 1.2 Organizer / Party member (פעיל מפלגה) | Join a party, recruit members, organize a branch, internal struggles | Influence inside the party ≥ threshold, or wins a local position |
| 1.3 Local figure (דמות מקומית) | Council run, neighborhood committee, local alliances | Elected to a council, or leads a recognized public struggle |
| 1.4 National figure / Mayor (דמות ארצית / ראש עיר) | Media appearances, a book, a mayoral run, meetings with party leaders | Offered a realistic list slot, or wins primaries for one |
| 1.5 Candidate (מועמד) | Primaries, list negotiations, campaign, debates | Party passes the threshold and the player's slot is inside the seats won |

**Risks:** scandal, irrelevance, lost local election, being pushed down the party list.

## Tier 2 — Member of Knesset (ח"כ)

| Sub-stage | Key actions | Advance when |
|---|---|---|
| 2.1 Backbencher (ח"כ מן השורה) | Private bills, votes, speeches, parliamentary questions, alliances | Activity record, plus loyalty to the leader or an independent base |
| 2.2 Committee member → chair (חבר ועדה ← יו"ר ועדה) | Run hearings, advance or bury bills, expose failures | Reputation, closeness to the leader, results |
| 2.3 Deputy minister (סגן שר) | Manage a domain, a small budget, media | Performance and personal polling |
| 2.4 Minister, junior → senior portfolio (שר) | Policy, budget, crises in the ministry, cabinet influence | Power base in the party, personal polling |

**Entering Tier 3:** win the leadership primary, split a party, found a new party, or succeed a leader who resigns or falls.

**Risks:** dropped from the list, losing a portfolio, investigation, faction revolt, the party wiped out in an election.

## Tier 3 — Leader (מנהיג)

| Sub-stage | Key actions | Advance when |
|---|---|---|
| 3.1 Small party leader (יו"ר מפלגה קטנה) | Build the list, campaign, mergers, negotiations | Pass the threshold and grow |
| 3.2 Opposition leader (ראש האופוזיציה) | No-confidence motions, public campaigns, building an alternative bloc | A credible path to 61 |
| 3.3 Senior coalition partner (שותף בכיר בקואליציה) | Portfolios, coalition demands, threats to leave | A large enough party, or a political opening |
| 3.4 Prime Minister (ראש ממשלה) | Form a government, budget, security, foreign policy, manage partners, survive | — (goal: survive and leave a legacy) |

**Risks:** coalition collapse, no-confidence vote, election loss, internal ouster.

## Legacy (מורשת)
Retire, act as kingmaker, back successors, found institutions, return to politics. The game shows a historical evaluation of the player's career.

## Implementation notes
- Implement as a **state machine**: `CareerState { tier, subStage, history[] }`. Transitions are triggered only by engine events, such as `ELECTED`, `APPOINTED`, `DISMISSED` or `WON_PRIMARY`.
- Each sub-stage exposes an `availableActions(world, player)` list. The UI shows only those actions.
- Tests: an automated "bot player" must be able to climb from 1.1 to 3.4 in a seeded world within N simulated years, and must be able to fail.
