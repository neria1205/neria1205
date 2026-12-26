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

## D5 — National systems (Phase 5)
- The electorate model changes *published polls and elections* only through multiplicative condition factors on each party's representation anchor, so history is not overwritten and polls cannot snowball.
- Political capital (regenerates monthly, grows with the organization) is the single currency for national actions; it prevents button-mashing and gives organization/advisors real value.
- Security is abstract and non-graphic: threat levels, readiness, confidence, rally and blame.
- Foreign actors and localities are fictionalised design data (`verified:false`, mayors are placeholders); no real leaders or office holders are named.
- Polls: true values in Architect mode; firm house effects + noise otherwise.

## D6 — Roster and narrative (Phase 6)
- Fictional mode keeps ids and mechanics and replaces only identities, so every system keeps working; mixed mode replaces MKs one by one (never ministers/rebels/the player) so coalition structures are not broken.
- Safety filter = blocklist applied only when a real name appears in the text (names are stripped before matching). Everything else (fictional) may be dramatic.
- The narrative key and cache live in their own IndexedDB; the provider call is made from the browser (D2). If invalid, unsafe or failing, the template text is shown – the game never depends on the LLM.
- Open question for the designer: the real roster file location (`data/roster_real.json` per spec vs `src/data/knesset26.ts` now).

## D7 — Polish decisions (Phase 7)
- The Command Center (free-text omnipotence) is hidden while a career is active and Architect is off, so career progress cannot be bypassed; Architect remains the sanctioned way to edit the world.
- Auto-pause settings are device-local (localStorage), not part of a save.
- Newly formed governments get a no-confidence grace period (BALANCE.md) to avoid election loops.

## D8 — Monthly career loop (Phase 61-A)
- The staged career (`career`) is kept as is; `career61` wraps it: one "סיום החודש" = 4 weekly engine ticks, and the weekly action points are replaced by a monthly action budget (`actionsLeft`). Opening 3 (activist) is the original staged career.
- "ח"כים איתך" = the player + every active MK whose trust ≥ `withYouThreshold`. Own-party MKs start above it, others below; "שיחה" raises trust. Trust is stored per MK id in `career61.trust` (explicit values only).
- Backbench opening replaces the last name on an existing party's list (like a Knesset replacement). Founder opening creates a 0-seat party (the next election machinery decides whether it enters; full career-election flow is 61-D).
- Career UI vs Architect UI: Career shows a HUD + short bottom tabs (החודש שלי / אנשים / כנסת / מפלגה (unlocks as leader or minister) / חדשות) and "עוד"; Architect keeps the full navigation and hides the HUD. Time controls are hidden in Career (the month is the unit).
- Originality: only the gameplay structure of the reference game is used; no names, wording or art.
- SCHEMA 9 (optional `career61`).

## D9 — Meetings and promises (Phase 61-B)
- A meeting costs 1 action. The outcome is a scored decision (trust, ideology/bill alignment, party, camp divide, loyalty, ambition, memory, player's trust/influence, fatigue, a seeded jitter); the factor list is stored in `career61.lastMeeting` and shown by "למה זה קרה?" — the explanation is the real calculation, not a story told afterwards. Template lines are chosen after the outcome (an LLM may only voice it in 61-E).
- Promises (`career61.pledges`): "theirs" (a character promised to vote for a bill) and "mine" (a favor I owe). Whether a promise to the player is reliable is decided with the seeded RNG when it is made; the vote forecast (no rng) assumes it is kept, the real vote (with rng) may break it — so a forecast can be wrong. A promise by a character counts toward "ח"כים איתך" while open.
- Breaking or missing a promise made by the player: trust −22, integrity −3, reputation −2, a `broken_promise` memory on the character, sometimes a news item. Keeping one: trust +8.
- List-slot and portfolio commitments are deferred to 61-D (they need elections/coalition talks to be verifiable).
- SCHEMA 10 (pledges/meets/allies, with migration).

## D10 — Bills, plenum vote, judicial review, public actions (Phase 61-C)
- A player-written bill (`Bill.author = 'player'`) is held in `mode: 'player'`: the weekly parliament tick skips it, the player brings it to its next stage (1 action) after gathering votes by meetings; unhandled bills are withdrawn after 6 months. Position/cost/topic from the wizard produce a one-axis stance and simple effects; no free-text content is interpreted by the engine (it is stored, never decides anything).
- The plenum vote is free (0 actions): the declared vote overrides the party line for the player's seat in forecasts and in the real vote; without it the player follows the line (shown in the monthly report); voting against the line costs 2 closeness to the leader. A "vote" promise made by the player is kept only if the player voted for the bill.
- Judicial review is a WORLD event (career worlds only, so Architect/free worlds are unchanged): at passage a petition is filed with probability from the bill's conflict score (topic sensitivity × position + Basic Laws); the ruling comes 8 weeks later with a seeded strike probability; a strike reverses the effects, marks the bill failed and costs the author reputation. The factors are stored on the bill and shown by "למה בג"ץ?". The override-clause handling is a game assumption.
- Opposition MKs' private bills face a coalition block (`bill.coalitionBlock`) — documented balance change that only applies to player bills.
- SCHEMA 11 (voting state; bills may carry author/review).

## D11 — Director monthly loop (Phase D-A)
- **Opt-in state** `GameState.director` created by `DIRECTOR_START` (auto on opening the "החודש" page in a simulation-phase non-career game). Old saves and tests without it behave exactly as before, so **no schema bump** (optional field, backward compatible; test asserts migrate leaves it undefined).
- Month = 4 forced weekly ticks (`advanceTurn(force, noEvent)`; `noEvent` skips decision-event generation except on the last tick, so a month yields at most one new decision). A pending decision left undecided turns ongoing (existing rule).
- While active, `NATION_ACT` also costs one monthly action; the weekly time controls are hidden unless "advanced mode" is on. Crisis decisions (`processDecision`) are free, as they are the month's urgent matter.
- Report is **diffed from a month-start snapshot** (indicators, party fields, events, memory) — nothing in it is invented. Chance of each action is shown with its factor list.
- Real-person rule: effects touch only party-level fields and memory; no scandal/criminal content (leaks are generic and affect party polling only).

## D12 — Actors (Phase D-B)
- Agendas live in `director.agendas` (re-derived every month from live state + the leader's memory, never stored as a script). A move applies real effects to party fields/indicators, writes the leader's history and, for competitive moves, the rival's memory + relationship. Texts have 1–3 variants; recent movers are down-weighted so the same four don't act every month.
- Actors are party leaders, including real-person roster entries. Only political stances/tactics are modelled (no criminal/sexual/racist/violence/health content). The actors card shows the standard satirical disclaimer.

## D13 — Events from state (Phase D-C)
- The month's event is raised **after** the four weekly ticks (`advanceTurn(noEvent)`), in this order: a due consequence (chain) → possibly a quiet month → a template drawn with weights boosted by the live tensions. Every such event stores `why` (reasons) and follow-ups store `chain` (parent decision + because).
- **Option count rule changed:** events now have 3–5 authored options plus the custom one (was exactly 3+1) so the brief's five-response coalition crisis fits. `validate.ts` and two tests were updated accordingly (last option must be `custom`).
- Real-person rule: no new template involves criminal/sexual/racist/violent/health content; actors are named only through existing roster fields.

## D14 — Objectives and achievements (Phase D-D)
- Progress is computed live from state/counters (`progressOf`); completion and expiry are resolved once at month end (`objectivesTick`), the reward is paid once, and every result is listed in the month report. Failing an objective has no penalty besides losing the reward (no artificial difficulty).
- "Kingmaker" is deliberately not among the ten achievements yet: it needs real government-formation outcomes, so it comes with D-E (elections). Achievement and objective text avoid any content about real people.

## D15 — The election cycle in the director loop (Phase D-E)
- The existing engine stays the single source of truth: `startCampaign` / `runCampaign` / `holdElection` / `confirmElection` / `confirmGovernment` do the real work. The milestone (`director.election`) only holds the player's choices (vetoes, signals, debate prep, goals, negotiation state) and is created/cleared from the game phase by `syncElection`, so the stage is *derived* (campaign → night → formation) and cannot desync when the manual Elections/Coalition pages are used.
- The player's list is the party of the PM at campaign start. The election is decided by the same voter model; the player's actions only move popularity and relationships, never the result directly. The bot and tests drive it through one Zod action `DIRECTOR_ELECTION {op,...}`. No schema bump (optional field).
- Formation is a short negotiation (2 rounds × 5 actions). Vetoes and signals from the campaign change the odds; demands can be accepted for capital. No dead end: when rounds run out a government is completed automatically and the fallback is reported.
- Real-person rule: party leaders appear only through political stances/tactics; the disclaimer is shown on the election milestone pages; scandal text is generic.

## D16 — Editor (architect/command) operations are marked and are not play (Phase D-F)
- "Director/editor" operations (Architect ops and Command Center commands) stay a separate layer from the monthly game actions: no action/capital cost, no chance, and they are never counted toward objectives or achievements. They are identified from the existing tagged log (`source: architect`, kinds `override | inject | command`) since the month snapshot, so nothing is stored twice and nothing can be forged by the UI. A helper's own `command` line is folded into the architect operation that follows it.
- Rule: a month containing a *direct override or command* closes no objective and unlocks no achievement (progress is kept; a goal reached in such a month gets one more month so it is not lost to its deadline; the stable-months streak is neither extended nor reset). Injections (the world decides the outcome) do not hold anything. The month report lists the operations and states the hold, so the player always knows why.
- Naming: "כלי במאי" (architect + commands) in navigation, banner, hub tabs and page titles; the month page has a separate card explaining the difference. No engine/schema change (optional report fields only).

## D17 — Dashboard/mobile polish (Phase D-G)
- Secondary month-page sections (objectives, actors, schedule/settings, editor note) are collapsible with a one-line summary; urgent info, the pending decision and the actions stay open. A jump-chip row and a bottom bar with the remaining action count replace scrolling. State is local UI state only (no save impact).
- Touch targets: the global `main button { min-height: 32px }` rule beat Tailwind utilities (inline `min-h-*` was ignored); it is now `:where()` (zero specificity) with 40px on coarse pointers, so component-level sizes apply. Checkboxes are 20px on touch.

## D18 — Career elections reuse the D-E election engine (Phase 61-D)
- `dirElection.ts` works for both holders: `getEl(s) = (s.director ?? s.career61).election`; capital is abstracted (`capOf/spendCap/gainCap`: political capital for the director, campaign funds for the career). No schema bump (all new fields optional).
- Role decides the cycle: leader → full campaign actions and, only with at least `mandateRatio` of the largest party's seats, the negotiation UI; otherwise the world forms a government by proximity and a line reports coalition/opposition. A non-leader MK/candidate fights for a list slot (4 actions) and the slot is converted to a list position before results (rank-based, so the player may lose the seat).
- Tracks are derived from the world (never stored as flags except "first month reached"). Ending = retire or `maxOutElections` elections without a seat after having been an MK; grade from config points.

## D19 — Weekly challenge, LLM-voiced meetings, multiplayer deferred (Phase 61-E)
- Weekly challenge: the seed and opening are a pure function of the ISO week string (`weeklySetup`); the clock is read only by the UI, never by the engine. Local history in localStorage; a global leaderboard needs a server and is not built.
- LLM meetings: a new narrative kind `meeting`. The engine decides the outcome first; the LLM only voices it (context = NPC, intent, outcome, engine line, the player's optional typed line). The typed line is checked with `isSafe`; the output is Zod-validated, safety-checked and falls back to the engine line. Text lives in UI state only, so it can never change the world. Needs the user's own key in Settings (D2).
- Multiplayer (spec B11) is **not built**: it needs a server and an explicit approval. Recommended when approved: lockstep over a small Node WebSocket room that relays each month's action list (the engine is deterministic), no accounts, rooms by link. The home button stays disabled.

## D20 — Hardening the LLM-voiced meetings after an external spec review
Applied from the review (what fits a client-only game): prompt-injection guard on the player's line (`sanitizePlayerLine`: control/markup stripped, 200 chars, instruction-like phrases rejected, player text framed as in-character speech in the prompt rules); hard context budget (`capContext`: 300 chars per string, 8 list items); deterministic voice profile + red lines derived from the party's positions; extended real-person blocklist (corruption, private conversation, secret intent, personal inclination); stale-answer guard (an answer is dropped if the game, date or meeting changed meanwhile); privacy note that the typed text goes to the chosen provider; golden tests (`tests/narrativeGolden.test.ts`).
Not applied (does not fit the current design, or needs a server/decision): a persistent free chat with memory candidates, pending action proposals with `stateVersion`, a rate-limited proxy, live external knowledge. Our trust/outcome changes stay 100% engine-side, so the ±3 trust cap is moot.

## D21 — AI characters: conversations and memory live in the save, BYOK only
Chosen with the user: no proxy server; the player's own key (Settings, device-local IndexedDB) is used directly from the browser (D2 unchanged). Conversations and character memory are stored in `GameState.ai` (optional, schema 12) so save/load/export/undo/branching isolation come for free; cost = save size, so everything is capped (`config/aichat.json`: 16 turns kept + summary, 40 memories per character, 80 conversations). The model only voices: it never writes state. A promise is created only from the player's own line and goes through the existing pledge system. Safety: injection guard, real-person blocklist on input/reply/memories, disclaimer + "AI Simulation – Fictional Conversation" badge on every chat.

## D22 — AI proposals are meeting offers, confirmed by the player
A character's offer maps to exactly one existing action (CAREER61_MEET). The engine, not the model, decides if an offer exists; the model may only hint. Confirmation is explicit and states that the result is not guaranteed. `stateVersion` prevents running a stale offer. Ministers/coalition offers were left out on purpose (they change the government, so they need their own review).

## D23 — Usage cap and real-speaker blocklist
The player's own key can cost money, so model calls are capped per device per day (config) with a visible counter; over the cap the game degrades to templates, never blocks. For a real-person speaker the blocklist is applied to the whole first-person reply, not only when a name is mentioned.

## D24 — Career hub structure and schematic map
The month page is a hub of three tasks and six topic rows (own design, same information architecture the user asked for; nothing copied from another product). End-of-month moved to a fixed bar above the nav. The map is a stylised model: regional shares re-weight the national poll by distance of each party's spectrum from the area's lean (config, verified:false). It is labelled as a model on screen.

## D25 — Architect as a studio inside the career, and the "directed" mark
The Architect stays one engine pipeline (ARCHITECT_OP). Inside a career it gets a topic-based studio UI. Because it can rewrite the world, a career that used it is marked (`directed`) and is excluded from the weekly challenge (which also refuses entry), so clean and directed runs are never mixed. News injection is filtered like all text about real people.

## D26 — Access by role
Party office and government levers are gated by the player's real role (party leader; minister/PM) rather than by confirmation dialogs. Architect mode and non-career games stay fully open. Enforced in the engine (`assertGovern`), not only the UI. The home confirmation checkbox was removed by user request; the disclaimer remains visible text.

## D27 — "בחוץ": fictional outside bodies
The outside world is a fixed set of fictional bodies (config/outside.json) so no real organisation is portrayed. It is a player-side relationship layer (like meetings): it never changes the simulated world directly, only the career's own stats and funds.

## D28 — Lobbies are deterministic groups
Lobby membership comes from a per-MK hash, not the world RNG, so opening the page or projecting a vote never changes the simulation seed. Effects reach the world only through the player's own bills and meetings.

## D29 — The feed is derived, not stored
The citizens' feed is a pure function of (month, seed, world mood), so it never changes the world RNG or the save size. Only the player's own posts are stored (capped at 30). Posts use templates, not free text, so nothing the player writes can name a real person.

## D30 — Free-text answers are read locally
Even with an API key, free-text answers go through a local keyword reader and a safety check; the resulting style (not any text) changes state. This keeps the feature deterministic, offline and free of real-person content. An optional LLM "style suggestion" can be added later behind the same function without touching the effects table.

## D31 — List tools belong to the leader
Method, stars and mergers are leader powers, gated by `leaderParty` (and `partyAccess`), enforced in the engine. Stars are fictional list assets that move the party's poll number once; they are not added to the member roster, so no persistent characters are invented.

## D32 — Social networks as structured actions
Four networks, each with its own config-driven mechanism (variance, viral chance, group bonuses, formats). Posts are format x topic, never free text, so real-person rules hold and the engine stays deterministic. Site visits to defence and port bodies use generic names and no factual claims.

## Phase 66
The drafter is evaluated by keywords only (deterministic, offline); an LLM may never decide the result. Filibuster reuses the bill `mode:'player'` freeze and restores it at month end (no schema bump).

## Phase 67
Schema 14 holds camp/crm/brewing. Faction chat and the newspaper are derived views (no stored state). Brewing uses a side rng stream. Contacts, channels and storylines are fictional to respect the real-person and no-invented-facts rules.

## Phase 68
A 24-domain layer maps the dynamic ministry list (aliases) instead of replacing it, so merges/events/saves keep working. Foreign visits use the 7 fictional actors. Cabinet month uses a side rng stream. Desk reads are non-mutating (`deskView`).
