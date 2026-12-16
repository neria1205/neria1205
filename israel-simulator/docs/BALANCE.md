# BALANCE — Tunable Numbers

Every number that shapes gameplay lives in `config/*.json`. This file documents each value so the designer can tune the game without touching code.

**Claude Code:** whenever you add a config value, add a row here.

| File | Key | Default | Meaning | Effect if increased |
|---|---|---|---|---|
| `config/progression.json` | `activist.recognitionToAdvance` | TBD | Recognition needed to leave 1.1 | Slower early game |
| `config/voting.json` | `weights.coalitionDiscipline` | TBD | How strongly MKs follow the party line | Fewer rebels |
| `config/elections.json` | `electionDayNoise` | TBD | Random swing on election day | Less predictable results |
| `config/events.json` | `<eventType>.baseProbability` | TBD | Weekly base chance once conditions are met | More frequent events |
| `config/relationships.json` | `decayPerMonth` | TBD | How fast relationships fade | Grudges and favors fade faster |
| `config/economy.json` | `spendingMultiplier` | TBD | GDP effect of government spending | Stronger fiscal effects |

## Balance targets (check with many seeded sims)
- The average government lasts somewhere in Israel's historical range, not every year and not always a full term.
- Over 30 years there are several different PMs and parties in power.
- The bot player reaches PM in a minority of seeds. It should be hard, but possible.
