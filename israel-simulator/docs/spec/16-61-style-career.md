# 16 — "61-Style" Career: Make the Core Experience Play Like 61

> **Paste-ready prompt for Claude Code.** Read `CLAUDE.md` first. This file overrides earlier spec files wherever they conflict on the **Career experience**. Everything else stays.

## Goal
The designer wants the game to **play like "61: המשחק הפוליטי"** (https://play61.co.il), while keeping every system already built in this project.

61's strength is a simple, personal, focused loop: you are **one MK**, you have a few actions a month, you meet people, push bills, and watch the 61 count. Our game has a much deeper world underneath. The target is **61's feel on top, our engine underneath.**

**Legal / originality rule:** copy the *gameplay structure* only. Do not copy 61's name, logo, art, wording, character texts or UI design. Write all texts and visuals ourselves.

---

## Part A — What already exists (keep, don't rebuild)

This was inferred from the deployed build, so verify it against the source in Phase 0.

- **Command center.** Turn length is selectable (week, month, quarter, half-year). It has national indices and an active-event panel with decision options, free-text decisions and an LLM or template narrative.
- **Architect / omnipotent mode:**
  - set seats, world rules (threshold, term, campaign weeks, budget deadline, Norwegian Law), Basic Laws and election dates;
  - create, delete, merge or split parties; change a leader or ideology;
  - edit polls and indices; inject events (war, economic crisis, affair, disaster, protest, diplomatic breakthrough) with an intensity setting.
- **Natural-language command bar:** for example "dissolve the Knesset", "give X seats", "appoint X as minister of Y", "create a crisis between A and B", "change the threshold".
- **Elections:** campaign weeks, election night with regional counting and coalition math, an election-results editor, and the option to add fictional parties.
- **Coalition and government:** a cabinet builder, coalition templates, agreements and party roles; create, merge, rename or delete ministries; deputies; minister performance; an external public figure as minister.
- **Government stability:** rebel MKs, external support, no-confidence motions (61), an alternative government without elections, coalition principles and commitments.
- **Knesset:** private and government bills; preliminary reading, committee, then 2nd and 3rd readings; filibuster and delays; vote forecast by faction; "take control of the vote" or "return to simulation"; committees and chairs.
- **Party War Room:** leadership, members, internal wings, election, coalition and opposition strategies, messages, platform, defection risk, faction split vs party split, internal elections.
- **MK database:** 120 MKs, a verification report, the faction they sit in vs the list they were elected on, fictional simulation traits (influence, leadership ambition, loyalty to leader, wing), and the real-person disclaimer.
- **Economy:** indicators, trends, budget approval, policy tools with benefits, costs, political price, risks and short-/long-term effects, delayed scheduled effects.
- **Security and foreign relations:** indices and security policies.
- **Media and polls:** fictional outlets with leanings, fictional pollsters with house effects (true values shown in Architect), opinion by group.
- **Storylines, history and timeline:** AI decisions with reasons, an event log and trends.
- **Career (early version):** activist → party → council → list → Knesset → role → PM. It uses action points and stats (recognition, integrity, influence, closeness to the leader, reputation), plus a journal and legacy.
- **Narrative layer:** LLM prompts with real-person guardrails, a blocklist and template fallback.

**None of this may be deleted.** Most of it moves *behind* the career view (see Part C).

---

## Part B — What to add or change to get 61's feel

### B1. Start screen and New Game (simple, one screen)
- The home screen is centered on one big action: **"להתחיל קריירה"**. Show a 120-seat hemicycle graphic with a "61 / 120" label (our own design).
- The real-person disclaimer and a terms checkbox appear on the start card.
- Secondary entries: "Continue", "Saved careers", "Weekly challenge", "Architect / sandbox", and "With friends" (Phase 61-E).

**New Game choices:**

| Choice | Options |
|---|---|
| **Opening (פתיחה)** | (1) **MK at the bottom of an existing party's list**, which is the default and matches 61; (2) **found a new party** (you start as leader of a tiny list, before elections); (3) **long career from activist**, our existing staged career from `01-career.md` |
| **Background (רקע)** | military, local government, media, academia, business, activism, law. Each gives different starting stats and unique actions |
| **Party** (for opening 1) | any party in the current Knesset |
| **Difficulty (קושי)** | easy, normal, hard. Affects starting stats, AI aggressiveness, event harshness and how much the world forgives broken promises |
| **Period (תקופה)** | at least "the current Knesset". Future: historical starting points via scenarios |

### B2. The monthly turn: the core loop
- In Career mode, **1 turn = 1 month** by default. The engine can keep its weekly ticks internally and run 4 or 5 of them per month.
- Each month the player has a **limited action budget**: 3 actions on normal difficulty, all values in `config/career61.json`. Some backgrounds or roles add actions.
- A big **"סיום החודש"** button ends the month and opens the **Monthly Report**, a sequence of short cards:
  1. headlines about you;
  2. your polls and your party's polls;
  3. votes that happened (including how you voted, if you didn't act);
  4. reactions of characters to what you did;
  5. new opportunities and threats;
  6. changes to your stats.
- The report is the payoff of the loop. Make it fast, readable on a phone and satisfying.

### B3. Player stats (always visible)
A compact top bar (HUD):
- **אמון הציבור** (public trust)
- **השפעה** (influence inside the system)
- **קופת המפלגה / כסף** (funds: personal or campaign, and party funds when you're leader)
- **"ח"כים איתך: X / 61"**: the 61 counter. It counts MKs who currently align with you (your party plus allies whose trust and commitments are above a threshold). It shows "חסרים N ל-61". This is the signature of the game.
- Action points left this month.

Map the existing career stats (recognition, integrity, influence, closeness to leader, reputation) into this set, or show them in a "details" drawer. Keep them in the engine.

### B4. Meetings: the main verb
- **Meetings (פגישה):** choose any character: MK, minister, party leader, or a journalist or mayor later. Then choose an **intent**:
  - ask for support for a bill (בקשת תמיכה בהצעת חוק);
  - propose an alliance (הצעת ברית);
  - make a commitment (התחייבות), for example a vote, a list slot or a portfolio promise;
  - apply pressure (הפעלת לחץ), using leverage: votes, media, public trust.
- **The response** comes from the existing AI scoring (ideology, ambition, loyalty, relationship, memory, the player's stats). There are two text modes:
  - **template:** default, offline, prewritten Hebrew lines per intent and outcome;
  - **free-text AI conversation** (optional, LLM on): the player types what they say, and the LLM plays the character **within the engine's decision**. The engine decides the outcome first, then the LLM only voices it. The real-person rules apply.
- **Trust (אמון אישי):** each meeting changes a per-character trust value with the player. Repeated meetings build trust, with diminishing returns per month.
- **Commitments are tracked** in a "Promises" list (הבטחות). Keeping one raises trust. Breaking or missing one gives a memory of type `BROKEN_PROMISE` and a trust drop, and the media may pick it up.

### B5. Bills the player writes
- **"כתיבת הצעת חוק"** works as a short wizard: topic (economy, security, religion & state, judiciary, society, and so on) → a template or free text for the title and short content → its ideological position → its estimated cost.
- The bill uses the existing pipeline: preliminary reading → committee → 2nd and 3rd readings.
- **The player gathers votes** through meetings. The existing **vote forecast** is shown on the bill card: "X for / Y against, need Z".
- **New step: judicial review (בג"ץ).** After passing, a bill with a high constitutional-conflict score may be petitioned and struck down. The probability depends on the bill's content, the Basic Laws in `WorldRules`, and an existing override law if one exists. This is a world event, not something the player controls.
- The player can also **vote** on any bill in the plenum (counts as 0 actions; it's free each month), and can make a speech (counts as 1 action).

### B6. Public actions
**"פוסט"**, **"ראיון"** and **"סיור"** each cost 1 action:
- A post is cheap, risky and fast.
- An interview is bigger: it can be hostile or friendly depending on the outlet's leaning.
- A tour is slow and steady, and builds trust in a region or group.

All three affect public trust, polls among segments and media attention. They can backfire, with seeded risk.

### B7. Paths and endings (no single win condition)
Tracks open organically:
- **Lead the party:** challenge the leader in primaries, or split off and found your own.
- **Join the government and run a ministry:** you get offered a portfolio as part of coalition talks. The existing ministry gameplay then applies to you.
- **Build a strong opposition:** lead the opposition, file no-confidence motions, topple the government.
- **Build your own 61:** form a government as PM.

**Endings screen (סיום קריירה):** shown when the career ends (retire, lose your seat permanently, become PM and finish a term, get ousted, and so on). It shows a summary card, key moments from the timeline, a legacy grade, and a share button (an image or text with the result and the seed). Use the existing "legacy" data.

### B8. Elections inside the career
- Elections come periodically (by term, early dissolution, or a failed budget).
- **Before elections:** fight for your **list slot**, through primaries or a negotiation with the leader. As leader, you build the list.
- **The campaign** spans a few monthly turns with campaign actions (ads, tours, debates, messages, coalition promises), using the existing campaign engine.
- **Results** use the existing election night. Then come **coalition talks**, where you participate according to your role (see B9).

### B9. Coalition talks as the player experiences them
Talks happen as a sequence of **meetings with party leaders**, in the same meeting UI with extra intents: "offer a portfolio", "offer a policy commitment", "offer a committee chair". The 61 counter updates live. The existing coalition builder powers this underneath, and in Career mode the player only touches it through meetings.

### B10. Weekly challenge (אתגר השבוע)
- Every week the game generates a **fixed seed and opening** from the ISO week number, so everyone gets the same start. Our deterministic engine makes this nearly free.
- It runs for a fixed number of months, then shows a score: final role, 61 count, trust, laws passed. Plus a share card.
- A global leaderboard needs a server, so it's optional. Locally, keep a personal history.

### B11. Multiplayer (optional, last)
- **2–4 friends sharing one Knesset**, each as a different MK, in a room joined by link. This requires a server, for example a small Node + WebSocket server or a hosted realtime backend. The engine is deterministic, so the server only needs to sync the **action list** per month, and each client re-simulates (lockstep).
- **Only start this after everything else works.** Record the backend decision in `docs/DECISIONS.md`.

---

## Part C — How the two layers fit together

| | Career (61-style, default) | Architect (existing god mode) |
|---|---|---|
| Who you are | One person | Everyone and everything |
| Main screen | Your HUD, your month, your actions, the 61 counter | The existing command center |
| What's visible | Only what your character could plausibly know: noisy polls, rumors | True values, all panels |
| Ways to act | Action budget: meetings, bills, posts, votes, campaign | Direct control and injection (`02-architect.md`), the command bar, all editors |
| Existing deep screens (Economy, Security, Party War Room, Cabinet builder…) | Read-only, **unlocked by role**. For example, a finance minister can use economy tools; a party leader can use the War Room | Fully editable |

- **One world, one engine.** The player can jump to Architect at any moment and back; the career continues.
- The existing **natural-language command bar** belongs to Architect only. In Career, free text appears only inside meetings (if LLM is on) and in bill wording.

---

## Part D — Mobile UX (the 61 feeling)

- Career mode has **at most 4 or 5 bottom tabs**: **החודש שלי** (home: HUD, actions and agenda), **אנשים** (characters and meetings), **כנסת** (bills and votes), **מפלגה** (unlocks with role), **חדשות**.
- Everything else (economy, security, history, settings, Architect) sits behind a "more" menu.
- Large tap targets, card-based, one decision per screen, short texts.
- The 61 counter and the action count are always visible.
- The **"סיום החודש"** button is always reachable, and it warns if there are unspent actions.

---

## Part E — Build phases for this change

Run Phase 0 (audit) first if it hasn't been done. Then:

| Phase | Content | Done when |
|---|---|---|
| **61-A Core loop** | New Game (opening "MK at the bottom of the list", party, background, difficulty), monthly turn with action budget, HUD with the 61 counter, the "סיום החודש" monthly report, the Career/Architect split in the UI | A new player can start as a backbench MK on a phone and play 12 months; Architect is still fully usable |
| **61-B Meetings and trust** | Meeting UI, 4 intents, template responses, per-character trust, the promises tracker, memory hooks | Meetings change votes and the 61 counter in ways tests can verify |
| **61-C Bills, public actions, judicial review** | Bill wizard, vote gathering, the court step, post/interview/tour | A player-authored bill can pass, fail, or be struck down depending on state |
| **61-D Paths, elections, coalition talks, endings** | List-slot fight, primaries, campaign in months, coalition talks via meetings, ministry role for the player, opposition track, found-a-party opening, endings screen | A bot player reaches each track (PM, minister, opposition leader, new party leader) in some seeds |
| **61-E Challenge, AI conversations, multiplayer** | Weekly challenge and share card, optional LLM free-text meetings, then (after approval) multiplayer | All of the above, offline-capable except multiplayer |

At the end of each phase: typecheck, run the tests and the 30-year sim, commit, update `PROGRESS.md`, **stop for approval**.

## Config
All new numbers go in `config/career61.json`:
- actions per month by difficulty;
- trust gains and decay;
- the threshold for counting an MK as "with you";
- court strike-down weights;
- public-action risks;
- the length of the weekly challenge.

Document each one in `docs/BALANCE.md`.

## Glossary additions (`docs/GLOSSARY.md`)
סיום החודש · דוח חודשי · פגישה · בקשת תמיכה · הצעת ברית · התחייבות · הפעלת לחץ · אמון אישי · הבטחות · פוסט · ראיון · סיור · כתיבת הצעת חוק · בג"ץ · ח"כים איתך · חסרים ל-61 · פתיחה · רקע · רמת קושי · אתגר השבוע · סיום קריירה · עם חברים
