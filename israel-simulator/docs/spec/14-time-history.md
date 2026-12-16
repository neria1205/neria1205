# 14 — Time and Long-Term History

## Ticks
- **Base tick: 1 week.** Each week runs character and party AI, the Knesset and event progression.
- **Daily sub-ticks** run only while a hot event is active (war, coalition collapse, election week).
- **Monthly:** polls, the economy, party strategy, minor-character AI.
- **Quarterly:** economic reports, strategic re-evaluation.
- **Yearly:** demographics, aging, the talent pipeline, the budget cycle.

## Speed controls
Pause, one week, play (continuous), and jump to the next selected event. Auto-pause triggers are configurable by the player: war, government collapse, an offer to the player, a threat to the player, elections.

## Generations
Characters age and retire, new politicians emerge, parties change, and the country builds a persistent historical record. The **timeline** shows all PMs, governments, elections, major laws and events, and can be filtered.

## Performance target
On a mid-range phone, a 30-year headless simulation should finish in a reasonable time. Measure it in `npm run sim` and record it in `PROGRESS.md`. One weekly tick must not block the UI: run the engine in a Web Worker.
