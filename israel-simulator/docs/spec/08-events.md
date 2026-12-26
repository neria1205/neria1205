# 08 — Events and Storylines

Events emerge from world state and affect multiple systems. Avoid meaningless random events: every event must have a trigger grounded in state.

## Categories
Government crises, leadership conflicts, defections, parliamentary confrontations, legislative controversies, economic developments, security emergencies, diplomatic developments, local disputes, media investigations, protests, social movements, elections.

## Lifecycle
1. Trigger (a condition on state, plus a probability from `config/events.json`)
2. Background
3. Involved entities
4. Interests of each entity
5. Public reaction
6. Possible player interventions (depending on career tier)
7. Escalation stages (a multi-week state machine)
8. Resolution (it can resolve without the player)
9. Long-term consequences

Events can last weeks or months and can spawn follow-up events, forming storylines.

## Player controls
- **Career:** intervene only through the actions the player's tier allows.
- **Architect, injection:** create or inject events and storyline seeds, set intensity and involved characters, delay or cancel *pending* events. Outcomes are **not** forced (see `02-architect.md`).
- **Architect, direct control:** edit the resulting world state after the fact, logged as an override.

## Example storylines
A coalition crisis that slowly becomes early elections. A leadership struggle that splits a faction. A reform that becomes a constitutional confrontation. An economic crisis that weakens the government. A mayor who rises nationally. A diplomatic breakthrough.
