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
