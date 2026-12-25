# BALANCE — Tunable Numbers

Every number that shapes gameplay lives in `config/*.json`. This file documents each value so the designer can tune the game without touching code.

**Claude Code:** whenever you add a config value, add a row here.

| File | Key | Default | Meaning | Effect if increased |
|---|---|---|---|---|
| `config/progression.json` | `gates.1.1.recognition` | 70 | Recognition needed to leave 1.1 | Slower early game |
| `config/voting.json` | `weights.coalitionDiscipline` | TBD | How strongly MKs follow the party line | Fewer rebels |
| `config/elections.json` | `electionDayNoise` | TBD | Random swing on election day | Less predictable results |
| `config/events.json` | `<eventType>.baseProbability` | TBD | Weekly base chance once conditions are met | More frequent events |
| `config/relationships.json` | `decayPerMonth` | TBD | How fast relationships fade | Grudges and favors fade faster |
| `config/economy.json` | `spendingMultiplier` | TBD | GDP effect of government spending | Stronger fiscal effects |

## Balance targets (check with many seeded sims)
- The average government lasts somewhere in Israel's historical range, not every year and not always a full term.
- Over 30 years there are several different PMs and parties in power.
- The bot player reaches PM in a minority of seeds. It should be hard, but possible.

## Implemented in Phase 1
| File | Key | Value | Meaning | Raising it makes… |
|---|---|---|---|---|
| `config/rules.json` | `knessetSeats` | 120 | Seats in the Knesset | (fixed by law) |
| `config/rules.json` | `thresholdPct` | 3.25 | Electoral threshold, % of valid votes | Fewer small parties enter |
| `config/rules.json` | `termYears` | 4 | Knesset term before scheduled elections | Longer terms |
| `config/rules.json` | `campaignWeeks` | 12 | Weeks of campaign | Longer campaigns |
| `config/progression.json` | `actionPointsPerWeek` | 4 | Career action points refilled weekly | Faster career |
| `config/progression.json` | `gates.1.1.network` | 14 | Network needed to leave 1.1 | Slower early game |
| `config/progression.json` | `decay.recognitionPerWeek` | 0.4 | Recognition lost per idle week | Harder to keep fame |
| `config/progression.json` | `actions.<id>.{ap,recognition,network,integrityRisk}` | see file | Cost/effect of each career action | — |

Known leftover magic numbers (to move into config in later phases): history caps in `consequences.ts` `trimHistory` (KEEP), event-generator weights, economy coefficients.

## Implemented in Phase 2 (`config/ai.json`)
| Key | Value | Meaning | Raising it makes… |
|---|---|---|---|
| `intervalDays` | 28 | How often the party/MK AI runs | Slower politics |
| `strategy.survivalSeats` | 5 | Seats at/below which a party fears the threshold | More SURVIVE/MERGE |
| `strategy.mergeSpectrumDistance` | 22 | Max left-right distance for a merger partner | More mergers |
| `strategy.weights.*` | see file | Utility weights per strategy state | — |
| `defection.threshold` | 78 | Utility score needed for an MK to consider defecting | Fewer defections |
| `defection.perMonthChance` / `maxPerMonth` | 0.2 / 1 | Pace of defections once a candidate exists | More defections |
| `defection.cooldownYears` | 3 | After a move an MK will not move again | Fewer repeat movers |
| `defection.factionSplitMinShare` | 0.33 | Share of a faction defecting together to form a split group | Fewer splits |
| `defection.targetSeatsPenalty` | 0.6 | Defectors avoid joining big parties | Less concentration |
| `defection.weights.*` | see file | Factors: ambition, grievance, low loyalty, leader hostility, … | — |
| `merge.perMonthChance`, `merge.maxSeatsEach` | 0.25, 8 | Merger pace and partner size limit | More mergers |
| `relationships.decayPerMonth` | 0.04 | Relationships fade toward 0 | Faster forgetting |
| `relationships.betrayalToLeader` / `betrayalGroup` | −35 / −20 | Relationship hit after a defection / split | Longer grudges |
| `polls.reversionPerTurn` / `polls.max` | 0.03 / 40 | Polls drift toward actual seat share; hard cap | Less snowballing |

## Implemented in Phase 3 (`config/progression.json`)
| Key | Value | Meaning |
|---|---|---|
| `gates.1.2.influence` | 60 | Influence inside the party needed for 1.3 |
| `gates.council.*` | min 40 / base 0.2 | Council run: minimum local standing and win chance terms; cooldown 26 weeks |
| `gates.1.4.primariesRecognition/primariesCloseness` | 60 / 30 | Needed to enter primaries; `gates.primaries.*` = win chance |
| `gates.list.size / qualityWeight` | 40 / 0.9 | Realistic list length; how much personal quality moves you up the list |
| `gates.2.1.*`, `gates.2.2.*` | 30/25/50, 35/30 | Activity, closeness, reputation needed for committee, deputy |
| `gates.minister.*`, `gates.deputy.weeklyChance` | 50/40, 0.05/0.08 | Reputation/closeness and weekly chance of an appointment (party must be in the coalition) |
| `gates.challenge.*` | min influence 40 | Chance = base + (my score − leader score)/divisor |
| `gates.foundParty.*` | min recognition 50 | New party starts at recognition × 0.1 % in the polls (max 8) |
| `scandal.*` | 0.4 %/week | Weekly scandal chance (×5 when integrity is low) and its effects |
| `tier3.rally/media/pressure` | 0.12 / 0.08 / 3 | Poll points per action; coalition-stability hit |
| `actions.<id>.*` | see file | AP cost, stat effects, integrity risk, cooldown, allowed stages |

## Phase 5 (config/economy.json, config/nation.json)
All values are GAME ASSUMPTIONS, not statistics.
| Key | Value | Meaning |
|---|---|---|
| `economy.growth.*` | base 2.6, investment 0.025, security 0.012 | Growth target equation; threat/mobilization drag (`securityThreat`, `mobilization`) |
| `economy.inflation/unemployment/interest/investment/credit` | see file | The former hard-coded coefficients of `tickEconomy`, unchanged |
| `electorate.temperature / distanceWeight` | 14 / 0.55 | Softmax sharpness / how strongly ideological distance matters |
| `electorate.incumbentEcon / incumbentSecurity / incumbentPerformance` | 0.5 / 0.4 / 0.15 | Reward/punishment of coalition parties per z-unit (opposition gets `oppositionShare` 0.5 of the mirror) |
| `electorate.rallyWeight / blameWeight` | 0.9 / 2.4 | Security rally (0..1) and blame (0..100) effects |
| `electorate.pollBlend` | 0.22 | Monthly pull of published popularity toward the model |
| `electorate.electionNoise / pollNoiseCareer` | 0.05 / 0.06 | Seeded noise on election day / on polls in Career mode |
| `pollFirms[]` | 3 firms | House effect (right/left) and noise per firm |
| `security.*` | shock 7 %/month, size 12–30, `blameFloor` 58 | Shocks, front decay, readiness speed, confidence, blame threshold |
| `foreign.*` | negotiation 4 months, +8 relation on a deal | Foreign drift/pressure/negotiation |
| `media.*` | agenda event +18 | Agenda dynamics and spin gain |
| `local.*` | election cycle 5 years | Locality satisfaction, funding gain |
| `advisor.*` | slots 1/3/7, quit integrity 25, leak 4 % | Advisor behaviour |
| `organization.*` | capital base 4, max 12, per-building weights | Political capital regeneration and building costs |
| `actions.costs.*` | 1–4 | Political-capital cost of each national action |

## Phase 6 (config/roster.json)
| Key | Value | Meaning |
|---|---|---|
| `mixed.mkRetirePerYear` | 0.08 | Yearly chance that a real, plain MK is replaced by a fictional one (mixed mode) |
| `mixed.leaderRetirePerYear / leaderHandoverYears` | 0.12 / 8 | Real leader hand-over chance; ×2 after 8 years, ×0.25 before |
| `traits.base / spread / backgroundBonus` | 50 / 22 / 14 | Generated trait distribution and the bonus for traits typical of a background |
| `backgrounds.*` | weights | Pipeline mix: military, academia, local government, media, business, activism, religious, law |
| `birth.minAge/maxAge` | 32 / 66 | Age range of generated people |

## Phase 7 (config/rules.json)
| Key | Value | Meaning |
|---|---|---|
| `noConfidenceGraceMonths` | 9 | Months after formation during which a no-confidence vote is unlikely to pass |
| `noConfidenceGraceFactor` | 0.15 | Multiplier on the failure probability inside that window |

## Phase 61-A (config/career61.json)
| Key | Value | Meaning |
|---|---|---|
| `ticksPerMonth` | 4 | Weekly engine ticks run for each "סיום החודש" |
| `withYouThreshold` | 60 | Trust (0-100) at which an MK counts toward "ח"כים איתך X/61" |
| `ownPartyBaseTrust / otherBaseTrust` | 66 / 25 | Default trust of own-party MKs / everyone else before any talk |
| `trustDecayPerMonth` | 1 | Monthly decay of explicit (earned) trust |
| `talk.trust / network / ownPartyBonus` | 9 / 1.5 / 3 | Effect of one "שיחה עם ח"כ" action |
| `difficulty.*.actionsPerMonth` | 4 / 3 / 3 | Actions per month (easy / normal / hard) |
| `difficulty.*.startFunds / monthlyIncome` | 60·6 / 40·4 / 25·3 | Starting funds and monthly income |
| `difficulty.*.harshness / forgiveness / aiAggression` | 0.7–1.4 | Reserved multipliers for event harshness / forgiveness / AI aggression (wired in later phases) |
| `backgrounds.*.start / funds / action` | per background | Starting stats, funds delta and the unique monthly action of each of the 7 backgrounds |
| `reportsKept` | 24 | Monthly reports kept in the save |

## Phase 61-B (config/career61.json → `meeting`)
| Key | Value | Meaning |
|---|---|---|
| `weights.trust` | 0.5 | Score per trust point above 50 |
| `weights.ideology` | 22 | Max score from bill/ideology alignment (−22…+22; alignment −1…1) |
| `weights.sameParty / campDivide` | +10 / −8 | Same party bonus; coalition↔opposition divide penalty |
| `weights.loyaltyPull` | 0.15 | Pull of a target's loyalty to their own leader (other parties only) |
| `weights.ambition / memory / publicTrust / influence` | 0.1 / −8 / 0.15 / 0.2 | Ambition, grievance memory toward the player, player's public trust and influence |
| `weights.fatigue` | −9 | Per earlier meeting with the same person this month |
| `weights.jitter / maybeBand` | 6 / 12 | Seeded random ±; score within `maybeBand` below the threshold = "maybe" |
| `intents.*.threshold` | 16 / 24 / 8 / 22 | Score needed: support / alliance / commitment / pressure |
| `intents.alliance.minTrust` | 40 | Trust required to propose an alliance |
| `intents.*.trustYes/Maybe/No` | see file | Trust change per outcome (pressure always costs trust) |
| `diminish` | 0.6 | Trust gain × 0.6^(earlier meetings this month) |
| `pledgeMonths` | 3 | Deadline of a promise |
| `reliableBase / reliablePerTrust / reliablePressurePenalty` | 0.5 / 0.004 / 0.25 | Seeded chance that a promise made to the player is kept at the vote |

## Phase 61-C (config/career61.json → `bill`, `judicial`, `public`)
| Key | Value | Meaning |
|---|---|---|
| `bill.effectPerPosition / costMax` | 0.03 / 1.0 | Effect size per point of |position| (capped at 3) and the highest cost (% GDP) in the wizard |
| `bill.coalitionBlock` | 0.55 | Lean reduction for coalition parties when an opposition MK's private bill is voted (without it nearly every player bill passed) |
| `bill.withdrawAfterMonths` | 6 | An unhandled player bill is withdrawn after six months (engine constant 6 × 30.4 days) |
| `judicial.topicWeight` | judiciary .55, religion .35, security .2, society .15, economy .1 | Sensitivity of each topic to judicial review |
| `judicial.positionBase` | 0.3 | Share of the topic weight that applies even to a mild bill |
| `judicial.basicLawBonus / Max` | 4 / 12 | Conflict added per Basic Law in the world (judiciary, religion, society) up to the cap |
| `judicial.petitionPerConflict / Min / Max` | 1.2 / .05 / .9 | Chance a petition is filed = conflict/100 × 1.2, clamped |
| `judicial.strikeFloor / Span / Min / Max` | 25 / 60 / .02 / .85 | Strike probability = (conflict − 25)/60, clamped |
| `judicial.overrideKeyword / overrideDamp` | "התגברות" / 0.35 | A Basic Law text containing the keyword (an override clause) multiplies the strike probability by 0.35. Game assumption, not real law (verified: false) |
| `judicial.rulingWeeks / strikeTrustHit` | 8 / 2 | Weeks from petition to ruling; reputation lost when the player's own bill is struck |
| `public.post/interview/tour.*` | see file | Stat gains and seeded backfire/gaffe/mishap chances of the three public actions; `charismaWeight` scales the media trait |

## Phase D-A — monthly director loop (`config/director.json`, all game-design assumptions, verified:false)
| Key | Value | Meaning |
|---|---|---|
| actionsPerMonth | 5 | monthly action budget (brief's suggested start) |
| ticksPerMonth | 4 | weekly ticks per month; only the last may raise a decision event |
| chance.min/max | 0.05/0.95 | clamp of any success chance |
| chance.grievanceWeight | 0.012 | −chance per grievance point of the target leader (memory) |
| chance.advisorWeight | 0.08 | + chance at advisor skill 100 (chief for influence/coalition, media for media) |
| chance.repeatPenalty | 0.15 | per repeat of same action+target in a month |
| chance.tensionWeight | 0.002 | −chance per point of coalition tension above 40 (tension-flagged actions) |
| significant.* | 0.3 / 4 / 1 / 4 | thresholds for what the resolution report lists |
| opportunity.* | 42 / 55 / 45 / 45 / 3 | thresholds that turn state into "worth considering" suggestions |
Catalog: 15 actions in 6 categories; each effect list is in the JSON. Costs: 1 action + capital (0–3). Wrapper actions (`narrative`, `localFund`, `infra`, `cabinet`) reuse `nationAct` and its costs. Indicators that are *derived* each tick (coalition stability/tension) are never edited directly: actions change party satisfaction/loyalty/unity instead so effects persist.

## Phase D-B — independent actors (`config/director.json` → `actors`; assumptions, verified:false)
| Key | Value | Meaning |
|---|---|---|
| maxActors / maxMoves | 12 / 4 | party leaders with an agenda; actor moves per month |
| recentFactor | 0.35 | weight multiplier for an actor who moved within 45 days (rotation) |
| hostileGrievance / friendlyGrievance | 5 / −4 | grievance (memory) above which a leader retaliates / below which they back the government |
| thresholds.* | 45/50/4/45/60/1 | low satisfaction, low unity, small party seats, weak government, strong satisfaction, polling-vs-seats gap used to pick a goal |
| moveChance | 0.45 + risk/250 + ambition/300 | chance a drawn actor acts |
| success | 0.5 + (trait−50)×0.004, clamp 0.15–0.85 | trait per goal in `actors.trait` |
| relationStep | 4 | relationship change toward rival/ally after a successful move |
Goals: bargain, topple, consolidate, expand, survive, support, retaliate (each has ok/fail effects and 1–3 text variants in the JSON). External supporters bargain, they do not topple.

## Phase D-C — events from state, chains, quiet months (`config/director.json` → `events`, `chains`; assumptions)
| Key | Value | Meaning |
|---|---|---|
| events.quiet.base / perPoint / max | 0.7 / 0.012 / 0.6 | chance of a quiet month = base − tensionScore × perPoint (clamped); never before month 2 and never when a follow-up is due |
| events.quiet.capital | 1 | political capital gained in a quiet month ("quiet has strategic value") |
| events.tensionWeights | 0.4 / 0.3 / 0.2 / 5 / 6 | tension score = 0.4·coalition tension + 0.3·(100−stability) + 0.2·(100−support) + 5·ongoing events + 6·hostile actor agendas |
| events.boost | coalition +0.2×/pt above 50; economy ×1.8 <40; security ×1.8 <40; society ×1.5 when support <42 | category weight multipliers on the template weights |
| chains | 12 rules | decision (template + option number) → follow-up template after N months, with a stored reason; same follow-up never queued twice |
New templates (data/eventsDirector.ts): coalition-crumbling (5 responses), leader-revenge, kingmaker-party, local-goes-national. Options may carry `partyFx` (satisfaction/loyalty/unity on the involved parties or the coalition).

## Phase D-D — objectives and achievements (`config/objectives.json`; assumptions, verified:false)
| Key | Value | Meaning |
|---|---|---|
| slots | short 3 / medium 2 / long 2 | active objectives per tier |
| rewardCapital | 1 / 2 / 3 | political capital on completion (once) |
| cooldownMonths | 3 | an expired/completed short objective is not re-offered for 3 months; finished medium/long are never re-offered |
| stableStabilityThreshold | 55 | stability that counts toward the "consecutive stable months" streak |
| localHappyThreshold | 60 | municipal satisfaction counted as "happy" |
Objectives (17 templates) are offered only when the live state shows the problem (`when`), carry the reason, a deadline, and recommended actions; relative ones (`+=`) measure change from the baseline at creation. Achievements (10) are computed from counters (`director.stats`: dealsMade, negotiationsWon, partyWork, mediaWins, legislateOk, localFunds, crisesResolved, noConfSurvived, monthsStable, longDone) and live state — never from opening screens or clicking.

## Phase D-E — election cycle as a milestone (`config/election.json`; assumptions, verified:false)
| Key | Value | Meaning |
|---|---|---|
| actionsPerMonth / weeksPerMonth | 5 / 4 | campaign budget per month; a month runs 4 real campaign weeks (`runCampaign`); months = ceil(campaignWeeks / 4) = 3 by default: prep & primaries → campaign → debates & decision |
| chance.min / max | 0.10 / 0.92 | clamp of any action chance |
| chance.supportWeight | 0.002 | ± per point of public support away from 50 |
| chance.repeatPenalty | 0.12 | per repeat of the same action in the same month |
| chance.distanceWeight | 0.3 | ideological-proximity term for partner actions: (0.5 − distance/400)·0.3·2 |
| chance.courtedBonus / vetoPenalty / refusedBonus | 0.2 / 0.5 / 0.08 | formation: signal sent in the campaign / party vetoed in the campaign / persistence after a refusal |
| debate.base / perPrep / noise / swing | 0.5 / 0.12 / 0.25 / 1.2 | debate score = base + prep×perPrep ± noise; popularity swing = (score − base − perPrep)·swing·2 |
| rivalMoves | 2 per month: surge +0.3–0.9, scandal −0.3–0.8, attack on you −0.2–0.6 (weights 3/2/3) | AI parties act every month regardless of the player |
| actions (11) | see JSON | primaries, funding, message (sets the real campaign focus), rally, adBlitz, attack, surplus agreement, court partner, veto, debatePrep, turnout; each is gated to campaign stages |
| formation.rounds / actionsPerRound / weeksPerRound | 2 / 5 / 3 | negotiation rounds; when they run out the coalition is completed by ideological proximity (vetoed last) and the fallback is reported |
| formation.joinRatio | 0.6 | of a successful invitation, 60% join cheaply and 40% join only with demands (accept for 1 capital + a recorded agreement) |
| formation.externalBonus / concedeCapital | +0.15 / 1 | external support is easier; conceding costs capital |
| goals | largest +1 / beatPoll +1 / majority +2 capital | election goals paid once at government formation |
Achievements added: electionWinner (largest list), kingmaker (PM from a party that is not the largest). Poll values are fictional model output, not predictions of real results.

## Phase 61-D — career elections, tracks, endings (`config/career61.json`)
| Key | Value | Meaning |
|---|---|---|
| election.fundsPerCapital | 1 | campaign funds per unit of "capital" in election costs (career only) |
| election.mandateRatio | 0.8 | a leader's party needs this share of the largest party's seats to get the mandate |
| election.slotSpread | 1.4 | list position ≈ (1 − score/100) × party seats × spread; score = (influence+recognition+closeness)/3 + slot bonus |
| election.qualityDivisor | 250 | profile quality (−50..+50) shifts a list action's chance by quality/250 |
| election.listActions | listFight 55% (+10 slot), personalCampaign 70% (2 funds, +6), partyRally 75% (1 fund, +3), leaderPledge 60% (+7) | slot bonus and stat effects on success/failure |
| ending.maxOutElections | 2 | elections without a seat (after having been an MK) that end the career |
| ending.stagePoints | 2 (1.1) … 80 (3.4) | ending points by peak stage; + 2/bill passed (cap 5), +5 integrity ≥70, +3/track |
| ending.grades | ≥85 / 65 / 45 / 25 / 0 | grade labels |
All values are fictional game tuning, not real-world data.

## Phase 61-E — weekly challenge (`config/career61.json` → `weekly`)
| Key | Value | Meaning |
|---|---|---|
| weekly.months | 12 | length of the challenge in career months (then the ending screen with a score) |
| weekly.openingWeights | backbench 6 / founder 2 / activist 2 | the ISO week's seeded RNG picks the opening by these weights; background uniformly; party by seed |
| weekly.score | stage ×1, with-you ×1, trust ×0.5, bill ×5 | score = peak-stage points (ending.stagePoints) + MKs with you (0-61) + public trust/2 + 5 per passed bill |
| weekly.historyKept | 20 | personal runs kept on this device (localStorage); there is no global leaderboard |

## Phase AI-A+B — conversation memory (`config/aichat.json`; no gameplay effect)
Caps only: turnsKept 16 / turnsFolded 8, summaryMax 480, memoriesPerCharacter 40, memoriesPerTurn 3, retrieve 6, keepImportance 4, dedupeSimilarity 0.7, promiseMonths 6, maxCharacters 80. Memory score = importance×2 + recency(365d)×1.5 + keyword overlap + promise bonus. Assumptions (verified:false); chat does not change trust or any mechanic.

## Phase AI-C — proposals (`config/aichat.json` → `proposals`)
maxPendingTotal 3, maxPerMonthPerChar 2, keep 30; the alliance offer needs the existing meeting minTrust (40). No new effects: all outcomes come from the meeting engine.

## Phase 62-A — regions (`config/regions.json`, verified:false)
sigma 16, religiousWeight 0.35; area leans north 58, haifa 42, center 50, telaviv 28, judea 78, south 64. Display only: no gameplay effect.

## Phase 62-C — access (`config/access.json`, verified:false)
Leader power = 0.4 influence + 0.4 unity + 0.2 reputation. Needs: roles 35, ideology 55, structure 75.

## Phase 63-A — outside bodies (`config/outside.json`, verified:false)
startRel 30, meetGain 9 (scaled 0.6–1.4 by fit), askNeed 45, askRelCost 14, cooldown 2 months, decay 1.5/month (floor 20), backfire 18% × (1.4 − fit). Support payouts per kind in `gain`.

## Phase 63-B — lobbies (`config/lobbies.json`, verified:false)
initialSize 12, maxJoined 2, recruitNeed 45 (else 50% fail), flipShare 0.65, meetBonus 12, monthlyTrust 0.5.

## Phase 63-C — tour groups and feed (`config/feed.json`, verified:false)
bonus 6 (×1.3→0.7 by closeness), cap 25, decay 1/month, popularityPerGroup 0.5 × size/20, mishap 8% × (1+distance). Feed: 8 posts/month, my posts capped at 30.

## Phase 63-D — decisions (`config/decisions.json`, verified:false)
chance 0.55/month, avoidRepeat 3, ignore penalty reputation −1, max text 200. Style effects in `defaults` (e.g. honest: integrity +2, reputation +1) with per-scenario `override`. Lexicon = keyword lists per style.

## Phase 63-E — list (`config/partylist.json`, verified:false)
Method: leader unity −3 / influence +3; committee unity +3 / influence −3; cooldown 3 months. Stars: max 3, price 9–16, poll +0.6…1.2, unity −1. Merge: ≤7 seats, chance 38 + (30 − spectrum gap)·0.6 + (influence − 50)·0.15, clamped 8–85, +0.5 poll on success.

## Phase 64-A — social (`config/social.json`, verified:false)
Per network: recognition/reputation/localStanding base, `variance`, `backfire` chance and `backfireRep`, `hotBonus` (media agenda), TikTok `viralChance`, YouTube `needRecognition` 15, 3 formats (mult, risk). Interview: `bigReach` 60; tones calm/sharp/personal with recMult/gaffeMult/repBonus. Visit: cooldown 2 months, regionBonus 5 (cap 20, decay 1/month), mishap 0.1, site mishap 0.12; defence sites need 35/35.

## Phase 64-B — advisors (`config/nation.json` advisor)
slotsByTier 1/3/7 (public figure / MK / leader), slotsMinister 5, fields: politics [parliament, chief, legal, economic], media [media], strategy [strategist, campaign]. verified:false.

## Polish 1 — media
`media.platformAgendaWeight` 0.04: monthly pull of each platform toward the news agenda ((security+economy)/2 − 50) × weight, on top of drift to 50. verified:false.

## Phase 66 (config/draftbill.json)
`positionPerHit` 18 / `positionMax` 70 (stance per keyword hit), `costPerHit` 0.12 / `costMax` 0.9 (% of GDP), `voteOverlay` dotMs 14 / maxMs 2600 / resultHoldMs 900 (animation only). Filibuster costs 1 action and freezes one bill for the current month.

## Phase 67 (config/phase67.json)
camp: start 20, rally ₪30K +8..12, align trust 55, minister power 55, ultimatum power 45; crm: 3 calls/month, call +4, meet +11, favor at 60; brewing: max 3, 2-4 months; delegated pledge penalty ×0.5. All `verified:false` design assumptions.

## Phase 68 (config/cabinet24.json)
startScore 55, indicatorPerScore 0.06, NPC drift weights, take-over party satisfaction −6 / minister loyalty −5, 11 finance levers, visit cooldown, size merge list [tourism, culture, heritage, agri]. All `verified:false` design assumptions.

## Phase 69 (config/committee61.json)
needed 60; init 8 (+10 if member, ±20·support); monthly +4; hearing base 4 + 6/invitee ± 10·alignment, max 35; persuade 4 + 0.1·trust, max 14 (×0.5 if the member is against). `verified:false` design assumptions; invitees are fictional roles.

## Phase 75 — legislation pipeline (config/law61.json, all assumptions, verified:false)
- `committeeRules`: keyword → standing committee (Finance, Economy, Draft special committee, National Security, Foreign & Defense, Constitution, Health, Education, Labor & Welfare, Interior); missing committees are created lazily (old saves).
- `rules`: pattern → world rule (threshold, indicted-PM block, PM term limit, override clause, judicial review up/down); `thresholdMin/Max`, default step sizes, `reviewStrikeUp/Down` multiply the High Court strike probability; `lawEffects` are one-off indicator deltas.
- `committeeAct`: support (+3 ripeness or +0.25 monthly chance), delay (−0.45 chance, +1 delay turn), reserve (effects ×0.75, cost ×0.8, stance ×0.8; with aide ×0.6/×0.65), flood (+2 delay turns, −0.5 chance, −1 reputation); `persuadeAideBonus`.
- `aide`: roles parliament/legal; hidden fiscal cost and risk thresholds; bonus applies to reservations, support and persuasion.
- `cosponsor`: min trust 40, +0.3 lean for the co-sponsor's faction, +2.5 initial committee ripeness. `pairing`, `rollcall` (pressure on 2 wavering rebels, +1.5 recognition), `petition` (min conflict 25, +8% strike probability).

## Phase A3 — scandal chain (config/scandal.json)
Weekly start chance 0.0012 for eligible fictional office-holders; stage durations and conviction/acquittal odds in config. Real-roster people are excluded by design.

## Phase C2 — delayed effects (config/delayed.json)
`decision.<style>.share/months`: share of each stat effect delayed (honest/generous 0.5 × 3 months, firm/conciliatory 0.5 × 2, humor 0.4 × 1, attack/evasive 0). `background`: 0.4 × 2 months. Totals unchanged; all values are tuning assumptions (verified:false).

## Phase C4/C6 (config/cabinet24.json `meeting`, config/election.json `formation.offer`)
Meeting: 1–2 AI proposals/month, whip thresholds forAbove 0.05 / againstBelow −0.05, support +2 / pull −1 party satisfaction. Formation: 10 rounds × 4 days; portfolio +6%, rotation +8%, commitment +3% (max 4), speech +4% (1 capital); levels at 0/30/55/80%. All tuning assumptions (verified:false).

## Phase C7/C8 (config/promises.json, config/progress.json)
Coalition deals: deadline 12 months (rotation 18); kept +6 satisfaction; broken −14 satisfaction, −6 loyalty, −2 integrity. Commitment→bill-topic map is a design assumption, not fact. Progress: law ladder 1/3/5/10, pledge ladder 1/3/5, trust target 70, ≤3 goals; achievements thresholds in the file (veteran 36 months, clean 10 months).

## Field activity (config/field.json)
All verified:false. Each move = 1 monthly action. demo +3 recognition (8% risk −3 integrity); ngo network +1.2, reputation +1.5; houseMeeting +4 regional support (cap 20), −1 funds; petition target 100 signatures over 2 months, pace 24 + 0.9·recognition + 1.2·network per month, success = +0.12 lean on the player's bill in that topic for 12 months; solidarity crisis recognition +3.5 vs calm +1; court (coalition) closeness −4, trust −3; fundraiser +6 funds (12% risk); conference +2 reputation per panel for the minister gate only; movement momentum +2/month (+0.03·recognition, cap 30) then influence ×0.2 and list progress ×0.5 on joining a party.

## Media outlets (config/media.json)
All verified:false. Orientation positions right 75 / center 50 / left 25 on the party spectrum (0 left .. 100 right); attitude friendly within 15, hostile beyond 32; govBias = clamp((22 - distance)/30); interview: right outlet +2 to religious-zionist and +1.2 traditional groups, left +2 secular-urban and +1.2 young, center recognition x1.15, unaffiliated reputation +0.8.

## Month focus, momentum, headline risks (config/focus.json)
- `momentum.lookbackMonths` (3): months back in `popHistory` to compare public trust with; `upAt` (+2) and `downAt` (-2) trust points decide the up / flat / down badge.
- `risk.*`: thresholds for the "headline risk" chips: integrity below 40, public trust below 35, reputation below 35, funds below 0, 1+ broken pledges, 1+ overdue pledges. All assumptions, read-only (no state change).
- `messages.max` (6) / `collapsed` (3): inbox bubbles built from advisor advice and open pledges.

## Parliament upgrade: founded lobbies and special committees (config/special61.json, all verified:false)
- `lobby.influenceMin` 8: influence needed to found a lobby; costs 1 action and 1 of `maxJoined` (2) slots. `size` 14 members (co-chair included first).
- `lobby.flipBonus` 0.12 (+`coChairFlipBonus` 0.05 with a cross-party co-chair) is added to `flipShare` (0.65) for bills of the lobby's topic. UI shows it as `חוקי <נושא> +12%`.
- `lobby.monthlyInfluence` +1 per founded lobby per month. `convene*`: once per 3 months, 1 action, trust +4 for the lobby's members, recognition +2, reputation +1.5, a real outlet (REAL_OUTLETS, seeded pick) covers it in the log.
- `committee.influenceMin` 10 and `influenceCost` 3; `maxSpecial` 2; odds = base 20 + coalition 35 + 0.35 per MK with you + 0.4 per influence point (+5 oversight / -5 fast), clamped 5..95, rolled with the seeded Rng. Rejection still costs the action and the influence.
- Coalition demand: `demandRep` 40 (above deputy minister, below the minister gate of 50); granted when the government forms, only if the player's party is in the coalition.
- Chair perks: accelerate = ripeness x2 (capped) once per own bill; bury = +2 delay turns, -1.5 reputation, -1 closeness, once per bill; emergency hearing: cooldown 3 months, recognition +3, reputation +1, trust +2 for members.

## People & media upgrade (config/tour61.json, verified:false)
- Tour modifier (applies to region, audience and site tours): quiet = local standing +1.5, reputation +0.5; with a media crew = recognition +3 and a 20% chance of a negative headline (reputation -1.5); the outlet named in the log is a seeded pick from the real outlets list.
- Field missions (1 action each): emergency tour (reputation +4, recognition +3, integrity +1, 25% mishap -3), tour with a mayor (CRM relation +15, regional support +8 in a region derived from the mayor id, local standing +2), town hall (reputation +3, recognition +4, 30% hard question -2/-1), business roundtable (costs 2000, influence +4, network +3, reputation +1).
- Feed reply: once per month, recognition +0.8, reputation +0.2, no action.
- Regional support now reads the full regional poll (`all`) instead of the top five, which had shown 0% for parties outside a region's top five.
- New tour sites (market, hospital, hi-tech park, campus, light-rail): effects are model values, not facts.

## Field & briefing upgrade (verified:false)
- New field acts (config/field.json): digital (recognition +5, funds -4K), crowdfund (reputation +1.5, funds +4K), policyForum (reputation +2.5, influence +1, funds -3K, statesman +1), movementLink (MK only; recognition +3, network +1; 15% risk of closeness -2), students (MK only; young segment +4), volunteers (MK only; network +1.5, camp power +2).
- Briefing (config/tour61.json `brief`): bill goal influence +2 and a 6-month +0.06 bill boost; pressure influence +1, reputation -0.5; image reputation +2; 20% exposure: integrity -3, reputation -1.

## Party voice upgrade (config/speech61.json, verified:false)
- video: recognition +3..5, funds -3K, base 0.65. article: reputation +2..3, recognition +0.5..1, base 0.6. message: network +0.5..1, camp power +1..2, free (no action), once a month, base 0.8. Flop factors 0.5/0.4/0.6.

## קשרים: recruitment (config/contacts61.json, verified:false)
- recruit.trust 45 (gold tick), support 50 (emerald), ally 75 (violet); capital 3 + 1 action; fx reputation +2, network +1.5, localStanding +1; noCats: journalist. recommend window [40,50). histMax 8 entries per contact.
- Real media figures use lean 50 and generic want/persuade; no recruitment.

## News hub trends
- No tunables: `career61.newsHist` is a display snapshot (max 24 months); opinion colour bands 40/55 and stance/severity colours are UI constants only.

## מוקדי קרב (config/regions.json `battle`, verified:false)
- gapPct 5 (swing when top-2 gap is below it), multiplier 1.5 (regional tour support in swing/tension regions), tensionSeverity high/critical (region has such a pinned headline), per-region issue labels are neutral topic tags.

## Government screens thresholds (config/cabinet24.json `ui`, game assumptions)
- National metrics: emerald ≥ 60, amber 45–59, red < 45. Protest (inverted): red ≥ 50, amber 35–49, emerald < 35.
- Country relations: emerald ≥ 65, sky 50–64, amber 35–49, red < 35. `urgentBrewMonths` = 2 (a crisis erupting within 2 months is "דחוף").
- Foreign actors (data/foreign.json): 18 states, all relation/trade/coop/trust/weight values and status tags are gameplay assumptions (verified:false). Weighted average drives `indicators.intlRelations` as before.


## Legal split (config/legalsplit.json, Phase 77, game assumptions, verified:false)
- `fractionDen` 3 and `minMks` 2: a split needs max(2, ceil(seats/3)) MKs (Knesset Law s.59(1), as modelled). `newColor`, `nameMin` 2, `nameMax` 40. Costs 1 monthly action; at least one MK must stay in the mother faction.

## Coalition strengthening offers (Phase 82, `config/strengthen.json`)
- `base` 0.30 acceptance + ideology term (`alignWeight` 0.3 x closeness to the PM party) + `portfolioBonus` 0.10 per offered portfolio (max 3) - `reassignPenalty` 0.04 per portfolio taken from a holder + `minorityBonus` 0.08 when the coalition lacks 61. Clamped to 0.05–0.92.
- PM approval (non-PM negotiator): `pm.base` 0.55 + 0.25 if the deal creates a majority - 0.12 per portfolio taken from the PM's own party - 0.05 per portfolio.
- A displaced minister's party loses `displacedSatisfactionPenalty` (8) satisfaction.

## Phase 83 — coalition concessions (`config/strengthen.json`)
- `newMinistry`: bonus 0.14, deficit 0.05, trust 1.5, nameMax 40, pmPenalty 0.08, 3 presets.
- `deputy`: bonus 0.06, max 2 total, pmPenalty 0.02. `ministerialDeputy`: bonus 0.09, trust 0.5, friction 2, pmPenalty 0.04.
- `committee`: bonus 0.07, nameMax 40, memberCount 9, pmPenalty 0.02, 3 presets.
- `flagship`: bonus 0.12, pmPenalty 0.05, templates 3, alignWeight 0.01.

## Phase 84 — ministerial desk (`config/ministryDesk.json`)
- `budgetRefillPct` 0.5 (of the ministry's base budget per month), `budgetCapMult` 2 (savings cap), `scoreBoostPerCost` 0.08 (ministry score per budget point spent), `riskScoreHit` 3, `localRevert` 0.05 (desk-local KPIs drift back to start), `inheritChance` 0.5 and `inheritMinDelay` 6 (a predecessor's project, derived from the seed).
- Per ministry: `budget`, `kpis[]` (4; Finance 6), `levers[]` (4; Finance 9) each with `cost`, `delay` (months), `fx` (KPI deltas), `pol` (deficit/trust/coalition) and optional `risk` {chance, pol}.

## Phase 85 — desk templates (`config/ministryDesk.json` → `templates`)
13 themes (tech, housing, transport, health, edu, security, economy, social, env, periphery, heritage, culture), each with `kw` (Hebrew keywords matched against the ministry name), a budget of 20–30 points, 4 KPIs and 4 levers (one immediate, two medium-delay, one long-delay with a political risk). Unmatched names use `fallback`. Locked levers show the wait: `ceil(missing / (budget × budgetRefillPct))` months, or "מעל תקרת התקציב" when the cost exceeds `budget × budgetCapMult`.

## Phase 87 — biography traits (`config/biography.json`)
`traits[].mods` are the per-trait modifiers (viral, security/economy speech, legislation, committee, field, fundraising, veteran/defense MK trust, start stats/funds). `startMap` converts start modifiers into career stats (with factor); `fundsPerShekel` converts shekels to the K-shekel funds unit; `meeting.scale` converts MK-trust deltas into meeting-score points (`veteranAge` 50, `defenseSpectrum` 35–70, `leaderOfficialBonus` 4); `speech.chanceScale`, `committee.*`, `field.effectScale` scale the in-game effects; `maxTraits` 4, `maxChars` 280; `orientations` map the new-party orientation to spectrum.

## Contacts roster & municipal cycle (Phase 89 — `config/contactsRoster.json` → `municipal`)
`startYear` 2028, `cycle` 4 years, `month` 10; `loseChance` 0.4 (0.28 when trust >= `trustBoostFrom` 60); `successorTrust` [20,30]; `regionBonusTrust` 50, `regionBonusPerMonth` 0.25, `regionBonusCap` 6; `headlineCities` 2 named in the recap.

## Nemesis (Phase 90 — `config/nemesis.json`)
`maxActive` 2; `promoteAt` 1.5 / `reconcileAt` 0.5 (net grievance toward the player); `levelAt` [1.5,3,5]; `decayPerMonth` 0.04 (bad memories vs the player); `promoteCooldownMonths` 6; `actionCooldownMonths` 2; `actionChanceBase` 0.3 + `actionChancePerLevel` 0.15; action `weights` (leak 1, media 1.2, rally 1.3, block 0.8) and per-level effects (`leak`, `media`, `rally`, `block`); `grudges.dismissed` 1.1 / `replaced` 1.0 (weights of new grievance memories); `chat.maxGrudges` 3.

## Ticking clocks (Phase 91 — `config/clocks.json`)
`urgentAt` 1 (red) / `warnAt` 2 (amber) months; `maxShown` 4; `derived.pledgeWindowMonths` 3, `termWindowMonths` 6; `spawn`: no-confidence clock when coalition stability < 30 with chance 0.25/month, 2-3 months; `coalitionCrisis`: partner satisfaction -22, stability -6 on expiry; `noConfidence.survivedStability` +3.
## No-win dilemmas (Phase 91 — `config/dilemmas.json`)
`chance` 0.3 per month (government phase, role-filtered), `avoidRepeat` 3. Per option: `fx` (career stats/funds), `partner` / `coalition` (party satisfaction), `poll` (own-party popularity), `ind`, `grudge` {who, w (1.6-1.7 > nemesis promoteAt), kind, text}, `clock`, `defuse`. Rule (tested): every option prints >= 2 lines with at least one cost.

## Delegation (Phase 92 — `config/delegation.json`)
`stances.{conservative,balanced,aggressive}`: `eff` (0.7 / 0.9 / 1.2, multiplies positive gains), `mishap` (0.03 / 0.10 / 0.22 per action), `fee` (1 / 2 / 3 funds-K per domain per month), `actions` (1 / 2 / 3 per month), `hit` (integrity/reputation loss on friction). `advisorBonus`: +0.04 eff per active advisor, max 0.12. `domains.field.acts`: action lists per stance. `grudgeOnPressure`: committee pressure creates a 0.6 grudge. `summaryMaxLines` 2.

## Sound effects (Phase 93 — `config/sfx.json`)
`volume` 0.5 (master), `throttleMs` 70 (min gap per cue), `tickEvery` 12 (a tick every 12 revealed seats in a vote), `closeMargin` 3 (a drum roll when the vote is within 3 seats of 61). `cues`: per cue a list of tones {t start, f/f2 Hz, d duration, type, g gain, noise}; `drumroll` = taps (14) from `start` to `end` spacing, gain `gFrom`->`gTo`.

## Black swans (Phase 94 — `config/blackswan.json`)
All values are tuning assumptions (`verified:false`). `baseChancePerWeek` 0.006; `pityStartWeeks` 40, `pityPerWeek` 0.0015, `maxChancePerWeek` 0.05; `cooldownWeeks` 26; `minSeatsParty` 4; `realLeaderWeight` 0.35; per-kind weights 1; `secret_bloc_deal` (satisfaction −12, loyalty −10, unity −3, opposition +1pt, coalition stability −3); `leader_resignation` (unity −5, ambition +4, public support −0.5); `leaked_recording` (unity −8, popularity −1.2, public trust −1). The Architect "מה אם?" drawer uses fixed in-code ranges (poll shake ±3, crisis intensity 1–3) on top of the existing event presets.

## Meeting room (Phase 95 — `config/meetingroom.json`)
Tuning assumptions (`verified:false`). `maxTurns` 4; first message costs 1 monthly action (opening/leaving costs 0); `trustDelta` clamped to [-10, +12]; outcome needs trust ≥ 60 and delta ≥ +1, once per meeting, only for categories listed per outcome (money only for fictional characters); outcome effects: bill_support (network +0.5, influence +0.3), alliance (network +1.2), donation_unlocked (funds +12K), interview_booked (recognition +2), regional_support (local standing +2, recognition +0.8). Local fallback scoring (`local`): greeting +1, topic +3, wants overlap +3, commitment/promise +2, pressure −3 (−1 when trust ≥ 70), insult −8, very short −1, biography +1. Contact meetings add network +0.8. Commitment pledges (MKs) are due in 4 months.

## Ally payoffs (Phase 96 — `config/allies.json`)
Tuning assumptions (`verified:false`). Tiers 50 / 75. Mayor: region +1.5/+3 (cap 20), party-MK warmth +1/+2 (cap 65). Journalist: audience segments +0.4/+0.8 (cap 20), media trust +0.6/+1.2 (cap 40), interview reach +1% and gaffe −0.2% per media-trust point. Donor: ₪3K/₪7K; intro ≥60, cooldown 3, donor +12 / MK +10. Business: trust ×0.75, ₪8K/₪18K, demand every 3 months (expires after 2), accept public trust −2..−4 (integrity ×0.5, trust +3), refuse −8, big donation ₪60K (75+, cooldown 6, integrity −2). Union/civic: members +40/+90 (0.02 camp power each), field +10%/+20% (cap 30%), small donors ₪2K/₪4K, followers +150/+400. Influencer: followers +500/+1500, public trust +1/+2, small donors ₪1.5K/₪3.5K.

## Civic movement (Phase 97 — `config/movement.json`)
Money in thousands. Found: ₪80K + recognition 45 (seed treasury ₪10K, start members 300 + 6/recognition). Party: ₪120K total + recognition 55; start poll 1.0 + 0.35×size (max 6). Size = members/1000 + 0.8/branch + 0.5/leader + 0.02×momentum + 0.03×recognition. Slot = 26.5 − 2.3×size + (1−compat)×3, clamped 3..25, range ±2. Chance = 8 + 0.0075×members + 4.5/branch + 0.3×recognition + 2.5/leader + 0.25×momentum (1..95). Monthly growth: 20 + 45/branch + 20/leader + 25/allied union_civic + 3×recognition + 1.5×momentum (±10%). Actions: crowdfunding 4 + 0.0025×members + 0.0003×followers; petition 120 + 0.35×members + 6×recognition (milestones 500/1500/3500/7000); rally region +3, members +60; branch ₪15K, members +80, region +2.

## Phase 98 (budget / recruit / pollguard / press) — all `verified:false` design assumptions
Budget (`config/budget.json`): majority 61, AI submits 1 month before the deadline (3 months), external support counts. Recruit (`config/recruit.json`): loyalty 40+0.5·trust, influence by category + 0.15·trust. Pollguard (`config/pollguard.json`): drift ±2.5 seats/month (1 seat = 0.833pp), soft cap 32 seats (gains ×0.4), cap 35 seats, 45 with trust ≥75 & stability ≥60; collapse penalty PM party −15..−25%, partners −5..−10%. Press (`config/pressconf.json`): trust cap ±3, media cap ±2.5, poll cap ±0.8, gaffe chance by tone 5/10/25%.

## Phase 99 – coalition negotiation (`config/negotiation.json`, verified:false)
Senior ministries (fin, defense, foreign, justice, interior): +6% to the party's acceptance, −5% to the PM's approval, weight ×2 in partner asks. Sectoral budget: +5% acceptance, −3% PM approval, deficit +0.2, trust −1, weight 0.5. Ask weights: ministry 1, new ministry 1.4, deputy 0.4, ministerial deputy 0.7, committee 0.6, flagship 0.5. Partner chance: leader = 0.18 + 4.5%/seat + alignment − 16%/weight (+10% if joining); MK = 0.10 + 35%·camp rank + 20%·trust − 16%/weight; counter-offer when ≥15%, lightened to 60% of the weight. Minority swearing-in from 50 seats.

## Phase 100 – recommendations round (`config/negotiation.json` → `recs`, verified:false)
`rounds` 3 (4 days each) before the President decides; `holderRounds` 7 (28 days); `aiJoinPerRound` 2 parties the AI holder recruits per round; `abstainDistance` 150: an AI party farther than this from both candidates recommends nobody; `rotationMaxScale` 2.5: the rotation bonus (`formation.rotationBonus`) is multiplied by 1 + (seat gap / own seats), capped.

## Leader turnover (verified:false)
Leadership challenge: unity < 42 and leader popularity < 28, 4%/month, 36-month cooldown; ouster probability 0.18 + 0.006*(50-unity) + 0.005*(challenger pop - leader pop), clamped 0.10-0.50. Roster: leaderRetirePerYear 0.03, leaderHandoverYears 12, retirement from age 68 only.

## Realism phase 1 (`config/realism1.json`, verified:false)
Ministerial committee: support if the PM party's alignment >= 0.35, oppose if <= -0.35, else delay (max 2 rounds); coalition lean +/-0.85. Compromise chance 0.40 + 0.30*trust; softens stance x0.7, conflict -10. Free vote on religion/society, unity -2 per coalition party. Pairing needs trust >= 25. Norwegian: unity +6, loyalty +8; the displaced replacement loses 25 loyalty. Dissolution needs 61; coalition parties join if satisfaction < 45 or threatening/demanding.

## Realism phase 2 (`config/realism2.json`, verified:false)
Surplus: AI pairs lists within distance 70, max 4 agreements, one per party. Technical bloc: both lists under 6% in the poll, AI blocs within distance 90 when the sum clears the threshold. Governance: primaries contact bonus 2 per allied mayor/civic/business contact (relationship >= 55) x1.4, cap 14, rally x1.4; leader_party closeness weight 2, coup x0.25; council_haredi religion weight 1.8, coup x0.1.

## Realism phase 3 (`config/realism3.json`, verified:false)
Demand size per partner: Shas 0.40, UTJ 0.30, others 0.025 x seats clamped to 0.10-0.35 (% of GDP). Grant +8 satisfaction, trim +1 (half cost, 25% still blocks), reject -10. Reforms: monopolies (growth +0.3, inflation -0.3, support -1, stability -1), wage freeze (deficit -0.3, support -2, stability -2), defense (deficit +0.3, security +3). Deficit jump >= 0.6: credit -2, investment -1. Two-year budget: credit -3, investment -3.

## Realism phase 4 (`config/realism4.json`, verified:false)
AG: conflict >= 30 reservations, >= 55 opposed; petition x0.7/1/1.3 and strike x0.65/1/1.35. Interim order: 0.35 x conflict/100 (+0.2 if opposed), only for conflict >= 40. Leaks: 12% per week, max 6 kept, 35% aimed at the player's party; deny holds 55% and refunds half. Fatigue: +9/month at full mobilization, -6/month otherwise, warning at 50 (confidence -3, support -0.8, tension +1.2 per month at the top). Rally: tension relief 3 x rally, blame x(1-0.2 x rally), extra decay 0.25 x fatigue/100.

## Character inbox (`src/engine/inbox.ts`, game assumptions)
Cooldown 6 months per (trigger, sender), 12 for party-leader merger offers; max 2 messages per month. Thresholds: defect offer loyalty < 45 and trust >= 55 and spectrum distance <= 25; merger spectrum distance <= 22 and a party under 6% (threshold 3.25%), or elections within 6 months with a top-2 list, or trust >= 60 in the same bloc; counter-offer odds 0.25 + influence/250 + recognition/300 + trust/300 (10-85%); donor amount 30 + 0.5 x relationship (K shekels). Merger friction: -4% of combined polls, or +0.5 momentum + 2% when a small party crosses the threshold.

## Party screens polish (career mode)
| Key | Value | Meaning |
|---|---|---|
| `nation.organization.buildingFunds` | 25 | Career mode: build/upgrade cost of a party institution in thousands of shekels x (level + 1), plus one monthly action. Director mode keeps `buildingCost` in political capital. |
| `nation.organization.fundsPerPoint` | 8 | Career mode: monthly party-funds income (K) per weighted institution level (hq 1, region 0.5, volunteers 0.6, policy 0.8). |
| `progression.actions.meetLeader.ap / ally.ap` | 2 -> 1 | A party-leader meeting and alliance building cost one action, like the PR actions. |
Institutions can be built only by the party chair (`partyAccess.open`). Game assumptions, not real-world data.


## Phase 1 — `config/phase1.json` (game assumptions, not real-world facts)
- `results`: minDelta 0.1 (smaller changes hidden), maxRows 6, autoHideMs 9000, list of major action types.
- `missions.showMonths` 4: the starter tracker stays visible through month 4 unless all done/dismissed.
- `recs`: max 3; lowUnity 40; lowFunds 10 (K); electionMonths 6; manyActions 2.
- `coalitionRepair`: maxDistance 42 (spectrum points a recruited party may be from the PM), departureDamp 0.25 (departure probability multiplier when it would topple a 61+ majority), minSeats 61.
- `consequences`: 10 entries `{on, delay[min,max] months (2-6), effects, career}`; delay picked deterministically by hash of (id, month, seed).


## Phase 2 — `config/phase2.json` (game assumptions)
- `bands`: party axis value <= -25 = low, >= 25 = high, else mid (axes: -100..100).
- `domains`: 6 domains mapped to an axis (security, economy, religion, judiciary; foreign -> security, social -> economy) with 2 template lines per band. `topicDomain` maps chat topics to a domain.
- `opinion`: verdict thresholds (score >= 60 warm, < 35 cold), grievanceBad 3, ideological distance close <= 30, far >= 70.
- `promises`: max 12 pending, 40 recorded actions; 6 kinds with detection regex, label, due 6 months (same as aichat `promiseMonths`); break/keep triggers by NATION_ACT key, a vote for, or a later meeting.


## Phase 3 — `config/phase3.json`
- `front`: windowDays 40 (a story older than that never makes the front page), minSeverity high, subHeadlines 2, openDelayMs 900 (wait so overlays/ceremonies open first).
- The front page never auto-opens in month 1 (opening-scenario news); the month-screen card still opens it by hand.


## Phase 4 — `config/balanceTargets.json`
Design-goal bands checked by `npm run sim:balance` (100 games x 60 months): reachedMkPct 40-95, endedEarlyPct 0-35, pmPct 0-25, fundsBrokePct 0-25, violations 0, trustMedian 25-75. Latest run and analysis: `docs/BALANCE_REPORT.md`. Bundle budget (`npm run size`): entry chunk <= 320 KB raw, initial payload <= 620 KB gzip, lazy chunks <= 900 KB raw.


## Knesset rules pass (`config/knesset61.json`, all `verified:false` game numbers)
- `quota`: private bills per month: stages 2.1-2.2 = 1; 2.3-3.1 = 2 (3 when chairing a committee or holding Defense/Finance/Foreign/Justice/Interior); 3.2-3.4 or a coalition party leader with 10+ seats = unlimited. Government bills are outside the quota.
- `join`: 1 action; passage boost +0.05 (same bloc) / +0.09 (cross-bloc); +6 trust with the author; cross-bloc +1.2 reputation; -2 faction satisfaction if the faction mostly opposes the bill.
- `citizen`: 1 action per channel; adopting needs trust 40+ and a fit with the MK's faction line.
- `committee`: base size 11 (faction quota = max(1, round(11 x seats / 120))); swap needs influence 25 and costs 2 actions; powers cost 1 action each.

## Party area pass (`config/party61.json`, `config/partylist.json`, all `verified:false`)
- `slot`: estimated list slot = 40 - min(18, power x 0.3 + recognition x 0.1) - accumulated act gains; realistic if slot <= 0.8 x projected seats, borderline up to 1.25x. Projected seats for seats === 0 = poll % x 1.2.
- `rank`: mid acts need internal power 35 or top half of the list; senior acts need 55 or a top-5 slot.
- `acts`: entry acts give +0.6..1.2 recognition and 1-2 slots (cost 1-3K); vote deal: 3 slots, integrity -2, 30% bad headline (-2 reputation); demand reserved slot: 5 slots, unity -2.
- `challenge`: chance = 12 + power x 0.7 + camp power x 0.25 (5..75%). Win: unity -8, influence +6. Fail: unity -4, influence -4, reputation -1.
- `discipline`: sanction pushes list position +10, loyalty -10, unity -1; reconcile costs 1.5 influence, loyalty +8.
- `primaries` list method: unity +2, influence -4, polls +0.6, reputation +0.8. Star reservation unity hit -1 -> -6.
- `merge`: alignment <= 22 or (leader trust >= 65 and distance <= 35); trust adds (trust-50) x 0.25 to the acceptance chance; technical bloc adds +20 points and +0.3 poll.

## Government-change consent (`config/govchange61.json`, `verified:false`)
- constructive: ally distance 18, persuadable 32, refuse 38, mutual veto 45, ally trust 50, extraordinary trust 85, low coalition satisfaction 40.
- dissolve: refuse if projected seats (poll x 1.2) < 65% of current, persuadable < 80%; satisfied external support (>= 50) refuses; coalition partner persuadable below satisfaction 55.
- recruit chance = 20 + influence x 0.3 + leader trust x 0.25 - distance x 0.6 + (50 - satisfaction) x 0.15, clamped 5..85; failure costs 0.5 influence.
- committee seeding: permanent seats per MK capped 3 (leaders 1, cabinet 0).

## Action pools, streaks, scars, anti-monopoly (`config/momentum61.json`, `config/antimonopoly.json`, `verified:false`)
- strategic moves per month: 2 (constant `STRATEGIC_MOVES`); routine actions use the remaining budget.
- streak: every 3rd consecutive positive month +10K funds and +1.5 influence; every 3rd negative month -2 reputation, -3 faction unity. Hard difficulty: from a 2-month streak, rivals cost (aiAggression-1) x 3 reputation.
- scars: reputation drag 0.15/month fading over 24 months; resurfacing at 12 and 18 months (-0.8 reputation and a headline).
- difficulty: losses in reputation/influence/integrity/recognition/network/localStanding x harshness, gains x forgiveness (0.7/1.0/1.4 and 1.3/1.0/0.7).
- anti-monopoly: PM party loses 2.5% of raw support per year in office (max 20%); shares above 27% are compressed x0.45; a party with 40+ seats splits off 35% of its MKs with 12% monthly chance; below 9 parties a 3-5 MK list is founded with 10% monthly chance.

## Extras (`config/extras61.json`, `config/arcs61.json`, all `verified:false`)
- faction post: unity +2.5 / -1 / +1 and leak chance 12% / 25% / 5% by tone; once a month.
- aspiration bonus: +4 influence, +3 reputation. Attendance: no plenum month -2 unity, no field -1.5 local standing, no committee -0.8 influence.
- recess months 4, 8, 9; special session needs influence 40 and one action. Red-line violation: -10 coalition-partner satisfaction. Debate in the last 2 campaign weeks.
- story arcs start from month 6 (then every ~3 steps x 2 months); choices move reputation/influence/unity/funds/local standing by at most 3.

## שלב 1: גיוס אישי (25.12.2026, verified:false)
`config/partylist.json > recruit`: בסיס 10%, 0.45 לנקודת אמון, קרבה אידיאולוגית עד +20, בונוס מדרגה (צמרת +22, ריאלי +10, רשימה 0), בונוס/קנס סקרים (-10/+3/+8), תקרה 3-95. `PERSONAL_WEIGHT=40` בהצבעות; `PRIMARY_ALLY_POWER=4` בברית פריימריז.

## שלב 3 (verified:false)
`config/publicrecord3.json`: תקרת רשומה 20, כפילות 60 יום; עימות: אמון -5..+6, סקרים -1.2..+1.5 לסבב; מומנטום surge/slump ב-+3/-3; הצעת נגד: בסיס 25 + 0.35*אמון + 0.25*(מו"מ-50) - 0.3*מרחק.

## שלב 5A (verified:false)
`config/emergency5.json`: משבר 4% בסיס + 0.4% לנקודה מתחת ל-50 (תקרה 35%), קולדאון 8 חודשים; ניצחון מציון 65, תוצאות קשות מתחת ל-45; שאיפה: +6 השפעה, +5 מוניטין; קשה: חסימה 25% + 6% לכל מנדט מעל הסף (עד 70%).
