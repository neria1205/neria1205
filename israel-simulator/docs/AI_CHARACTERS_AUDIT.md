# AI Political Characters — Phase 1 audit and plan (no code changed)

## 1. What exists today (inspected)
| Spec need | Existing system | Reuse / gap |
|---|---|---|
| Character model | `Politician` (id, party, stats, `relationships: Record<id,-100..100>`, `memory[≤25]`, `traitOverrides`) + `KnessetMember` (verified/fictional `dataSource`) + `traitsOf()` (deterministic ambition/charisma/negotiation/strategy/risk/media/experience) | Adapter only. **No duplicate politicians.** Gap: speech examples, red lines (derive from party positions: `voiceProfile` already exists). |
| Real vs fictional | `dataSource: verified/fictional`, `roster.realNames`, `safety.isSafe` + blocklist, disclaimer rules | Reuse. Rules are stricter than the spec (no criminal/health/etc. for real people) and stay. |
| Relationships | `relationships` (politician↔politician), career `trust` per MK, `pledges` (promises both ways, kept/broken → trust + media) | Proposed changes must go through these, not a new engine. |
| Memory | `remember()` engine memory (kind-based, 25 cap, 60-day dedupe) feeds AI scoring | Keep as the **engine-side** memory. Gap: free-text conversation memory (new, separate, capped). |
| Actions | `applyAction` Zod union; 61 meetings (`CAREER61_MEET` intents support/alliance/commitment/pressure), pledges, bills, `DIRECTOR_ACT`, Architect ops | Proposals map onto existing actions; AI never mutates state. |
| LLM | `src/narrative` (provider, Zod, `isSafe`, cache, template fallback), BYOK key in its own IndexedDB (D2), meeting voice (61-E, D19/D20: injection guard, context cap, voice profile) | Extend, don't replace. |
| Saves | IndexedDB rows of the whole `GameState`; `schemaVersion 11` + migrations; `copyGame` = deep JSON copy; Architect `branchFrom` | **Storing conversations/memory inside `GameState.ai` (optional, versioned) gives save/load, export, undo and branching for free**, with isolation between games and branches. Cost: save size → hard caps + summaries. |
| Modes | Director loop, Career 61, Architect | Chat available in all three; effects differ (career: evaluates by standing; director/architect: broader). |
| Offline | Template fallback everywhere | Chat shows a template reply ("אין חיבור למודל") and still works for proposals. |

## 2. Conflicts between the spec and current decisions (need your decision)
1. **API access (spec §11.3 vs D2).** The spec wants a secure backend/proxy and "no key in local storage". The game is static/offline with the user's own key in IndexedDB (not in saves/exports/bundle). A proxy means hosting, accounts and rate-limits.
2. **Scope.** The spec is a full product. Building it all at once is the risk named in the earlier review.
3. **Streaming + structured JSON** conflict; MVP uses one structured reply, no streaming.
4. **Real-world knowledge with sources** (live retrieval) is a project of its own; MVP uses game data + the verified roster only.

## 3. Proposed plan (each phase ends with tests, a commit and your approval)
- **AI-A — Characters + conversation (MVP).** `src/ai/`: character adapter + voice profile, context builder (token budget), conversation manager, Zod-validated response, injection/defamation guards (reuse), chat UI (RTL, mobile-first, "פתח בשיחה" from MK/party/government pages), template fallback, `GameState.ai` (optional, `schemaVersion` 12 + migration + test).
- **AI-B — Memory.** conversation summaries, importance/dedupe/relevance retrieval, promises recorded as real `pledges`, memory panel, caps, per-game/per-branch isolation tests.
- **AI-C — Proposals.** pending-proposal cards (accept/reject/negotiate), `stateVersion` check, mapping to existing actions (meeting/alliance/commitment/support; ministers/coalition in director), trust effects only through the existing engine with a per-conversation cap.
- **AI-D — Polish and regression.** search, history, retry, usage tracking, golden-conversation tests, Playwright 360/393, old-save and branch tests.
- Later (only if you want): proxy server, live sourced knowledge, background AI events, streaming.

## 4. Definition of done mapping
Items 1–16 of the spec's checklist are covered by AI-A…D; item 17 (no credentials in the browser) is satisfied today only in the "no key in code/saves/exports" sense, and fully only with a proxy (decision 1).
