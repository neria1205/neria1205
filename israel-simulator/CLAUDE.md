# CLAUDE.md — ISRAEL: THE POLITICAL GAME

Claude Code reads this file automatically in every session. Keep it short. Detailed system specs live in `docs/spec/`. Read only the spec files the current phase needs.

## What this project is

A Hebrew, RTL, mobile-first political simulation of Israel, starting in 2026 and running for decades.
- **Career:** the player climbs from unknown activist to Prime Minister through staged progression. There are 3 tiers (Public Figure, Member of Knesset, Leader), each with sub-stages, plus Legacy.
- **Architect:** a pausable mode the player can enter at any time to edit the world directly (seats, governments, parties, characters, rules), or to *inject* laws, events and characters whose outcome the world decides.
- **Living world:** everything the player does not control runs on its own.

**Principle:** one world, one deterministic engine. The modes differ only in how much of the world the player controls.

Target device: Samsung Galaxy S24 FE, plus modern desktop browsers.

## Where things are

| Need | Read |
|---|---|
| Vision and modes | `docs/spec/00-vision.md` |
| Career stages | `docs/spec/01-career.md` |
| Architect mode | `docs/spec/02-architect.md` |
| Characters, relationships, real/fictional roster | `docs/spec/03-characters.md` |
| Parties | `docs/spec/04-parties.md` |
| Government and ministries | `docs/spec/05-government.md` |
| Knesset | `docs/spec/06-knesset.md` |
| Elections and campaigns | `docs/spec/07-elections.md` |
| Events and storylines | `docs/spec/08-events.md` |
| Economy, security, foreign relations | `docs/spec/09-national-systems.md` |
| Public opinion, media, social networks | `docs/spec/10-opinion-media.md` |
| Local government | `docs/spec/11-local-government.md` |
| Advisors and organization | `docs/spec/12-advisors.md` |
| UI, saves, home screen | `docs/spec/13-ui-saves.md` |
| Time and history | `docs/spec/14-time-history.md` |
| Narrative layer (LLM) | `docs/spec/15-narrative.md` |
| **61-style career (overrides Career parts above)** | `docs/spec/16-61-style-career.md` |
| Build order | `docs/PHASES.md` |
| Hebrew UI terms | `docs/GLOSSARY.md` |
| Tunable numbers | `docs/BALANCE.md` and `config/` |
| Seed data rules | `data/README.md` |

## Stack

Preserve the existing stack if the repo already has one. If you change it, document why in `docs/DECISIONS.md` first.

Default stack:
- TypeScript, React, Vite and Tailwind.
- Pure TS engine in `/engine`.
- IndexedDB storage in `/storage`.
- Vitest for tests, plus Playwright for mobile UI checks.
- Zod for validating LLM output.

## Mandatory engineering rules

1. **Determinism inside `/engine`:**
   - Never use `Math.random()` or `Date.now()`.
   - Use a seeded PRNG whose state is stored in `World`, and use simulation time only.
   - The same seed and the same actions must always produce the same world.
2. **All state changes go through `applyAction(world, action) => { world, events }`.** The UI, the LLM and Architect mode never mutate `World` directly. Every action is validated with Zod.
3. **Event log:** every significant change is logged, tagged `player | ai | system | architect | narrative`.
4. **No magic numbers.** Every coefficient, threshold, probability and weight lives in `config/*.json` and is documented in `docs/BALANCE.md`.
5. **AI:** use deterministic utility scoring. Every important AI decision stores a short `reason` string.
6. **Ticks:** the base tick is one week. Daily sub-ticks are allowed only while a hot event is active. Never run the full world every frame.
7. **The LLM is optional.** The game must be fully playable offline with template text. LLM text never creates state changes.
8. **Never expose an API key in browser code.** Use the approach chosen in `docs/DECISIONS.md`: either a small proxy server, or a key the user enters in Settings.
9. **Real people:** follow `docs/spec/03-characters.md` §Real-person rules. They are not optional.
10. **Never invent real-world facts** such as election results, real MKs' positions or real statistics. Use `data/` files. Anything unverified gets `"verified": false`.

## Headless simulation runner (required from Phase 1)

```
npm run sim -- --years 30 --seed 42 [--scenario 2026] [--log summary|full]
```

This runs the world with no UI and prints a summary of:
- each Prime Minister and government;
- each election, with its seat results;
- major events;
- invariant violations.

Use it to verify your own work. You can't see the phone, but you can read this output.

**Invariants the runner checks every tick:**
- There are exactly 120 seats.
- There is always a government or a legal caretaker government.
- No character is in two parties at once.
- Ages only increase.
- Budget numbers are finite.
- The event log is replayable.

## How to work

- **Before any code in a new phase:** use Plan mode, read the relevant spec files, inspect the existing code, and write a short plan.
- **Do not overwrite working features.** Do not delete save data. Any schema change needs a migration plus a test.
- **If the spec conflicts with existing code,** explain the conflict before making destructive changes.
- **Build vertical slices,** not empty screens. A placeholder screen is not a feature.
- **At the end of every phase:**
  1. Run `npm run typecheck`, `npm test` and `npm run sim -- --years 30 --seed 42`.
  2. Commit to git with the message `phase N: <summary>`.
  3. Update `PROGRESS.md` with: what was built, files changed, how to run it, test results, known bugs, what's incomplete, and the next phase.
  4. Stop and report briefly. Do not start the next phase without approval.
- **Never claim a phase is done** if tests, typecheck or sim invariants fail.
- **If anything in the spec is ambiguous,** ask. Don't guess.
