# data/ — Seed Data Rules

The game depends on real-world starting data. **Claude Code must not invent real facts.**

## Files
| File | Contents | Source |
|---|---|---|
| `roster_real.json` | Current parties and MKs: name, party, list position, basic public role | Provided by the designer, or created with `"verified": false` on every entry |
| `historical_elections.json` | At least two past Knesset election results (votes per list, threshold, surplus agreements) | For the Bader-Ofer unit tests. Must be verified. |
| `localities.json` | Major cities and regional councils: name, region, population (approximate), leanings | `"verified": false` until checked |
| `voter_segments.json` | Voter segment definitions and starting distributions | Design data, not fact. Can be generated. |
| `foreign.json` | States and organizations with starting relationship values | Design data |
| `names.json` | Hebrew and Arabic first and last names for the character generator | Generated |
| `scenarios/2026.json` | The starting scenario: rules, date, initial state | Built from the files above |

## Rules
- Every entry that represents a real-world fact has a `"verified": boolean` field.
- In Architect mode, the UI shows a small "unverified" marker on unverified real data.
- Design data (segments, starting relationship values, traits for real people) is a game interpretation, not fact. Label it that way in the file header.
- Real people's traits are kept neutral and generic, following the real-person rules in `docs/spec/03-characters.md`.
