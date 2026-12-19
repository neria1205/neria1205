# 06 — Knesset

## Mechanics
Bills (private, government, committee) pass through preliminary, first, second and third readings. The Knesset also handles debates, committee meetings and appointments, coalition discipline, opposition coordination, no-confidence motions (constructive, if the rules say so), parliamentary questions, filibusters, boycotts, rebel MKs and legislative bargaining.

## Voting model
Every MK votes individually:
```
p(for) = f( coalitionDiscipline × partyLine
          + ideologyAlignment(bill, MK)
          + personalInterest(MK, bill)
          + publicPressure(MK constituency)
          + relationshipWithSponsor
          + deals/favors )
```
The weights live in `config/voting.json`. The result is deterministic given the seed. The UI shows a 120-seat plenum map with how each MK voted, and a short reason for every surprising vote.

## Configurable Israeli rules (`WorldRules`)
120 seats, electoral threshold, proportional representation, surplus-vote agreements, coalition formation deadlines, budget deadline, Norwegian Law, faction-split rules, government resignation, early elections, Basic Laws.

Never hardcode rules that may change. Use rules that are historically accurate for the selected scenario and date.
