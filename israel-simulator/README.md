# ישראל: הסימולטור הפוליטי · ISRAEL: THE POLITICAL SIMULATOR

משחק אסטרטגיה פוליטי בעברית (RTL): בחירות → הקמת ממשלה → סימולציית ממשלה מבוססת תורות, עם קואליציה, משרדים, כלכלה, דעת קהל, מדיה, בחירות חוזרות ופקודות כל-יכול. הכול רץ בדפדפן, ללא שרת וללא מפתחות API.

## Install / run
```bash
cd israel-simulator
npm install
npm run dev        # development server
npm run build      # typecheck + production build (dist/)
npm run preview    # serve the build
npm test           # engine/persistence tests (vitest)
npm run typecheck
npm run e2e        # Playwright smoke test against `vite preview` on :4173 (needs a Chromium)
```
Stack: React 19, TypeScript (strict), Vite, Tailwind CSS 4, Zustand, Recharts, lucide-react, IndexedDB.

## Architecture
```
src/
  types/        all domain types (Party, Politician, Government, GameEvent, GameState, SaveFile…)
  data/         default parties/politicians, ministries, public groups, fictional outlets, event templates (events.ts + events2.ts + events3.ts + events4.ts + events5.ts + events6.ts + events7.ts + events8.ts)
  engine/       PURE simulation – no React/DOM imports
    rng.ts            seeded PRNG (state stored in the save → reproducible)
    seats.ts          120-seat validation, threshold, largest-remainder allocation, hemicycle geometry
    coalition.ts      majority maths (paper / reliable / rebels / external), consistency invariants
    government.ts     ministers, deputies, ministries (create/rename/merge/abolish), agreements, extra posts
    politics.ts       alignment model, party + public-group reactions, derived indicators, departures
    consequences.ts   Stage B of a decision (processDecision) → new state + explained report
    interpret.ts      deterministic Hebrew free-text interpreter (offline fallback for custom decisions)
    eventgen.ts       weighted, context-aware event selection (exactly 4 options incl. custom)
    turn.ts           advanceTurn: date, economy tick, ongoing crises, drift, departures, new event
    economy.ts / policy.ts   interconnected economy + delayed-effect policies
    campaign.ts       campaigns, polls, election proposal and confirmation
    formation.ts      formation checks/report;  commands.ts  omnipotent commands
    validate.ts       save validation + versioned migrations
  store/        Zustand store (act/mutate: clone → apply → consistency check → commit or keep old state), IndexedDB persistence
  components/ pages/   UI only; calls engine functions, never contains simulation maths
  utils/partyColors.ts  CENTRAL party-colour registry (the only default colours live in data/parties.ts)
```
Design rules honoured: engine never imports UI; UI never computes outcomes; every failed action leaves the previous valid state untouched and shows a Hebrew error.

## How a turn works
1. **Event** – one main event is chosen from context (indicators, open crises, coalition tension, unfulfilled agreements, budget cycle, seeded RNG). Always exactly four options: firm / negotiate / alternative / custom free text (+ optional extra instructions).
2. **Stage A** – the player's input is captured (nothing changes yet). **Stage B** – `processDecision` computes consequences on a *clone*: authored effects with reasons, party reactions (ideology alignment × involvement × coalition agreements), opposition, 10 public groups, fictional headlines, departures, whether the crisis persists (max 5 ongoing). Only then is the state committed.
3. **Next turn** – date advances (week/month/quarter/half-year), economy ticks, scheduled policy effects land, ongoing crises evolve, moods drift, a new event is generated, polls/history are recorded.
Coalition stability/tension, public support and government performance are *derived* from party states and groups, so every number change has an explanation.

## Save system
IndexedDB (`israel-sim` / `saves`), autosave ~0.5 s after every committed action plus manual save; status shown in the top bar. Saves are validated before writing and on load/import (JSON syntax, required fields, duplicate IDs, broken party/politician references, seat total = 120, coalition/external conflicts, exactly four options on the live event). Export/import use a versioned envelope `{format:"israel-sim-save", schemaVersion, state}`; `engine/validate.ts` holds the migration chain (v1→v2 implemented).

## Data provenance (important)
Starting seats, leaders, positions and economic values are **configurable game assumptions**, not verified results. Only Knesset-25 seat counts for Likud/Shas/UTJ/Yisrael Beiteinu/Ra'am are marked `verified`. Party logos are not shipped (neutral placeholders). All events, headlines, outlets and "fictional MP" characters are invented; indicators are simulation scores, not statistics. No LLM is connected: `engine/narrative.ts` documents the hook (server-side only; never ship API keys in frontend code).
