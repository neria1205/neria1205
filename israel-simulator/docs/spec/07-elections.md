# 07 — Elections and Campaigns

## Types
General, local (municipal), party primaries, leadership elections, internal party elections.

## Campaign management
Strategy, candidate selection, messaging, advertising, appearances, debates, regional focus, spending, coalition promises, digital campaigns. What the player controls depends on their career tier: their own campaign as a candidate, or the whole party as Leader.

## Voting simulation
Voter groups come from `10-opinion-media.md`. Each group's vote share is calculated from:
- previous results;
- party and leader popularity;
- campaign performance;
- turnout model;
- the economy and security situation;
- current events.

Seeded noise is added on election day, with its magnitude in config, so results are not fully predictable.

Seat allocation follows `WorldRules`: threshold, Bader-Ofer method, surplus agreements. **Bader-Ofer must have unit tests against at least two known historical results from `data/`.**

## Election night
A dedicated interactive scene with:
- counting progress;
- regional results;
- the seat allocation as it develops;
- coalition math (who can reach 61).

## Polls
Polling firms have different methodologies and house effects. The player sees noisy polls, and the true state stays hidden in Career mode. Architect mode shows the true values.
