# BALANCE — Tunable Numbers

Every number that shapes gameplay lives in `config/*.json`. This file documents each value so the designer can tune the game without touching code.

**Claude Code:** whenever you add a config value, add a row here.

| File | Key | Default | Meaning | Effect if increased |
|---|---|---|---|---|
| `config/progression.json` | `activist.recognitionToAdvance` | 40 | Recognition needed to leave 1.1 | Slower early game |
| `config/voting.json` | `weights.coalitionDiscipline` | TBD | How strongly MKs follow the party line | Fewer rebels |
| `config/elections.json` | `electionDayNoise` | TBD | Random swing on election day | Less predictable results |
| `config/events.json` | `<eventType>.baseProbability` | TBD | Weekly base chance once conditions are met | More frequent events |
| `config/relationships.json` | `decayPerMonth` | TBD | How fast relationships fade | Grudges and favors fade faster |
| `config/economy.json` | `spendingMultiplier` | TBD | GDP effect of government spending | Stronger fiscal effects |

## Balance targets (check with many seeded sims)
- The average government lasts somewhere in Israel's historical range, not every year and not always a full term.
- Over 30 years there are several different PMs and parties in power.
- The bot player reaches PM in a minority of seeds. It should be hard, but possible.

## Implemented in Phase 1
| File | Key | Value | Meaning | Raising it makes… |
|---|---|---|---|---|
| `config/rules.json` | `knessetSeats` | 120 | Seats in the Knesset | (fixed by law) |
| `config/rules.json` | `thresholdPct` | 3.25 | Electoral threshold, % of valid votes | Fewer small parties enter |
| `config/rules.json` | `termYears` | 4 | Knesset term before scheduled elections | Longer terms |
| `config/rules.json` | `campaignWeeks` | 12 | Weeks of campaign | Longer campaigns |
| `config/progression.json` | `actionPointsPerWeek` | 4 | Career action points refilled weekly | Faster career |
| `config/progression.json` | `activist.networkToAdvance` | 6 | Network needed to leave 1.1 | Slower early game |
| `config/progression.json` | `decay.recognitionPerWeek` | 0.4 | Recognition lost per idle week | Harder to keep fame |
| `config/progression.json` | `actions.<id>.{ap,recognition,network,integrityRisk}` | see file | Cost/effect of each career action | — |

Known leftover magic numbers (to move into config in later phases): history caps in `consequences.ts` `trimHistory` (KEEP), event-generator weights, economy coefficients.
