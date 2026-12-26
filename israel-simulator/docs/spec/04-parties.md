# 04 — Political Parties (Party War Room)

Each party is an independent organization with its own AI.

## Structure
Leader, parliamentary faction, executive, senior officials, regional branches, local representatives, advisors, campaign organization, internal ideological factions.

```ts
Party {
  id, name, shortName, color, founded
  leaderId, ideology, factions: Faction[]
  list: personId[], seats, pollAvg
  funds, organization (0..100), brand (0..100), membership
  internalRules: { primaries: boolean, leaderReservedSlots: number, leadershipElection: 'members'|'council'|'appointed' }
  branches: Branch[]
}
```

## Actions (available to a Leader-tier player, and to party AI)
Appoint officials, organize primaries, change the list, change ideology or priorities, recruit figures, expel members, merge, split, found new parties, open branches, run campaigns.

## Internal politics
- Members pursue their own ambitions. Leadership challenges, rivalries and faction alliances emerge from AI scoring, not from scripts.
- A party can grow, decline, transform ideologically or collapse.
- Splits and mergers follow Israeli rules for faction splits, which are configurable in `WorldRules`.
- Each party's AI has a strategy state (`GROW`, `SURVIVE`, `GOVERN`, `OPPOSE`, `MERGE`) that is re-evaluated monthly.
