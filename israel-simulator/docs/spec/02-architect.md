# 02 — Architect Mode

Architect mode is entered from a persistent button. The simulation pauses while the player is inside. When leaving, the player chooses to resume immediately or stay paused.

The visual theme must be clearly distinct from Career mode, so the player always knows which mode they're in.

## A. Direct control (applied immediately)
- **Seats:** set seats per party, and override election results.
- **Governments:** form, dissolve or reshuffle; replace the Prime Minister; assign any minister; change portfolios; create, merge, rename or dissolve ministries.
- **Parties:** create, delete, merge or split; change the leader, list or ideology.
- **Characters:** create, edit any attribute, move between parties, remove. Change ambitions, loyalty, relationships and priorities.
- **Character autonomy:** set any character to `AUTONOMOUS`, `DIRECTED` (acts alone but within player-set goals or restrictions) or `PLAYER_CONTROLLED`. These controls exist **only** in Architect mode. In Career mode the player controls only themselves.
- **World rules:** electoral system, threshold, Knesset size, election dates, Basic Laws, Norwegian Law, budget deadlines.
- **World state:** public opinion, the economy, demographics, international relations.

## B. Injection without control (the world decides)
- **Law:** enters as a bill at a chosen reading. The Knesset votes by its own logic, and the player cannot force the result.
- **Event:** war, economic crisis, scandal, natural disaster, protest, diplomatic breakthrough. The player sets the type, intensity, duration and involved entities. Escalation and resolution are simulated.
- **Character:** enters the world and acts by their own traits and ambitions.
- **Storyline seed:** a chain of linked events whose development is simulated.

> **Rule:** injected items may **not** have forced outcomes. If the player wants a specific result, they must use Direct control on the resulting state (for example, editing seats after an election), and that is logged as an override.

## C. Consequence setting
Chosen at game start and changeable at any time:
- `FREE`: direct changes have no simulated reaction.
- `CONSEQUENTIAL` (default): changes apply, and then the world reacts according to interests. For example, unexplained extra seats lower public trust and trigger media investigations, and a forced minister angers people who were passed over.

## D. Rules
- Every architect operation is a validated Action, tagged `architect` in the event log.
- Undo and redo work for all operations made in the current Architect session.
- **Scenario editor:** save the current world as a reusable starting scenario.
- **Alternate timelines:** branch a new save from any save or point in the log.
