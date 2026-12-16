# 13 — UI, Home Screen and Saves

## Visual identity
Dark navy, charcoal, white type, restrained gold highlights, professional Hebrew typography and a clear hierarchy. Nothing childish and no excessive effects. Architect mode uses a distinct accent color.

## Mobile-first (Samsung Galaxy S24 FE)
- Bottom navigation, touch-friendly controls, readable cards, full-screen dialogs.
- No horizontal scrolling. Tables become card lists on mobile.
- Complex desktop dashboards get **dedicated mobile layouts**, not compressed ones.
- Full RTL. All UI strings live in a strings file using the terms in `docs/GLOSSARY.md`.

**Verification:** Playwright tests at a phone viewport, with screenshots saved to `test-results/` for each main screen.

## Command center
Sections:
1. National overview
2. Government
3. Knesset
4. Parties
5. Political figures
6. Elections
7. Public opinion
8. Media
9. Economy
10. Security
11. Foreign relations
12. Local government
13. Events
14. Storylines
15. Historical timeline
16. Architect

In Career mode, a section appears only when the player's tier makes it relevant. For example, Party management unlocks at Tier 3, and read-only views are available earlier. Every visible section must support real interactions.

## Home screen
Continue, New Game, Saved Games, Scenarios, Settings, About (including the real-person disclaimer).

**New Game options:**
- scenario and start date;
- Career or Architect-only;
- roster mode: real, fictional or mixed;
- consequence setting: free or consequential;
- simulation rules;
- default autonomy;
- LLM on or off.

## Saves
- **Each save is an independent world.** Its metadata includes: name, scenario, sim date, current PM and government, the player's tier, last played, and a preview.
- **Operations:** save, save as, load, rename, duplicate, delete, export and import (JSON).
- **Autosave:** periodically, before major events and before elections. Keep multiple backups, recover corrupted saves, and support branching timelines.
- **Storage:** IndexedDB, versioned schema, migrations. Never keep the whole world only in React state or localStorage.
