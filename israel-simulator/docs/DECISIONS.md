# DECISIONS

## D1 — Stack (Phase 0)
Keep the existing stack (React 19, TypeScript strict, Vite, Tailwind 4, Zustand, Vitest, Playwright, IndexedDB). It already matches the default in `CLAUDE.md`. Zod is not installed yet and will be added in Phase 1 for `applyAction` validation.

## D2 — API key for the optional LLM narrative layer (Phase 0)
**Decision: the user enters their own key in Settings. No proxy server.**
- The game is a static, offline-first PWA with no backend, so a proxy would add hosting, cost and an attack surface for a feature that is optional.
- The key is stored only on the user's device (IndexedDB, never in a save file, never in exports, never in the repo or the bundle) and sent directly from the browser to the provider.
- The LLM stays optional (rule 7): with no key, template text is used. LLM output is validated with Zod and never creates state changes.
- Revisit only if the game is distributed publicly: then add a small proxy with per-user rate limits.
- Open question for the designer: is a user-supplied key acceptable for the target audience? If not, choose the proxy option before Phase 6.

## D3 — Deterministic ids and seeded RNG (Phase 1)
- Engine has no `Math.random`/`Date.now`/`new Date`. The PRNG state is stored in the world (`rngState`).
- `uid()` = prefix + salt + counter. The salt is set once by the store (`setIdSalt`) so ids from separate sessions never collide; the engine/sim use the default salt so runs are reproducible.
- Old history is trimmed (`trimHistory`) to keep a 30-year world fast (28 s headless).

## D4 — Architect mode (Phase 4)
- Architect operations are Zod-validated `ARCHITECT_OP` actions through `applyAction`, tagged `architect` in the log; direct ops are logged as `override`, injections as `inject`.
- Consequence setting FREE/CONSEQUENTIAL = the existing `settings.simulateOverrides` flag.
- Injection ops have no outcome parameter by design; the world (parliament vote, storyline simulation, character AI) decides.
- Undo/redo are session-scoped and kept in memory (not in saves) to avoid bloating IndexedDB; any mutation made while Architect is active is undoable, including the legacy Command Center tab.
- Scenarios are saves with an id prefix `scn-` (kind `scenario`), hidden from the normal saves list.
- Alternate timelines branch from the current world or from any undo point of the current session (not from arbitrary old log entries: the log is not a full replay source).
- Known gaps: Knesset size stays 120 (many invariants), the Norwegian-law flag is recorded but has no seat effect yet, "Basic Laws" are free-text records.
