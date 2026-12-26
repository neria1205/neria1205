// ===== Core domain types for ISRAEL: THE POLITICAL SIMULATOR =====
// All entities use stable string IDs. State is plain JSON (serialisable).

export type Axis = 'security' | 'economy' | 'religion' | 'judiciary'
/** -100..100. security: dove→hawk, economy: welfare→free-market, religion: secular→religious, judiciary: court-defender→reformer */
export type Positions = Record<Axis, number>
export type Stance = Partial<Positions>

export type Phase = 'election' | 'campaign' | 'formation' | 'simulation'
export type TurnLength = 'week' | 'month' | 'quarter' | 'halfyear'
export type DataSource = 'verified' | 'assumption' | 'fictional' | 'player'

export type PartyStatus =
  | 'loyal' | 'supportive' | 'dissatisfied' | 'demanding' | 'threatening' | 'rebellion' | 'left'

export interface PartyHistoryEntry { knesset: number; seats: number; source: DataSource }
export interface ReasonEntry { date: string; text: string }

export type PartyAIState = 'GROW' | 'SURVIVE' | 'GOVERN' | 'OPPOSE' | 'MERGE'
export interface Party {
  id: string
  /** Realism phase 2: how the party picks its list and leader */
  governanceType?: GovernanceType
  name: string
  shortName: string
  hebrewName: string
  leaderId: string | null
  logo?: string
  color: string
  seats: number
  ideology: string
  /** 0 (left) .. 100 (right): ordering for charts / seat map */
  spectrum: number
  positions: Positions
  /** poll support, vote-share % (all parties sum ≈ 100) */
  popularity: number
  unity: number // 0-100
  loyalty: number // 0-100 loyalty to the government
  satisfaction: number // 0-100 satisfaction with coalition agreement
  ambition: number // 0-100 leadership ambition
  status: PartyStatus
  history: PartyHistoryEntry[]
  reasonLog: ReasonEntry[]
  source: DataSource
  /** 'list' = electoral party (runs in elections); 'faction' = parliamentary faction only */
  kind?: 'list' | 'faction'
  /** for splits/merges: the party this one came from */
  originId?: string
  platform?: string
  deputyId?: string | null
  secretaryGeneralId?: string | null
  /** Phase 2 party AI: strategy state, re-evaluated monthly, with the reason */
  aiState?: { state: PartyAIState; reason: string; since: string }
  strategy?: { electoral: string; coalition: string; opposition: string; messaging: string }
}

/** A sitting (or former) member of the Knesset. Verified facts and simulation attributes are kept apart. */
export interface KnessetMember {
  id: string // same id as the matching Politician
  fullName: string
  originalElectoralList: string // party id of the electoral list the member was elected on – never overwritten
  originalListPosition: number
  /** Phase 98: generated MKs / recruits carry a gender for titles and avatars */
  gender?: 'male' | 'female'
  /** slot (1-based) on the party list the MK sits on now; falls back to originalListPosition for older saves */
  listPosition?: number
  currentPartyId: string // current parliamentary faction (party id)
  currentFactionId: string // same as currentPartyId (parliamentary faction)
  /** Phase 98: 'candidate' = a recruit on the party list who holds no seat yet (promoted when the party's seats grow at an election) */
  status: 'active' | 'resigned' | 'replaced' | 'candidate'
  /** Realism phase 1 (Norwegian Law): the minister who gave up the seat, and the replacement who entered it */
  norwegianOut?: boolean; norwegianReplacementId?: string; norwegianFor?: string
  entry: 'elected' | 'replacement'
  isMinister: boolean
  governmentRole?: string
  committeeAssignments: string[]
  biography?: string
  politicalExperience?: number // years, only when verified
  /** A5: roster seniority enum (new = first term, out = served in the outgoing Knesset, ret = returning after a break, unk = not stated by the source) */
  seniority?: 'new' | 'out' | 'ret' | 'unk'
  // fictional simulation attributes (NOT facts about the real person)
  politicalInfluence: number
  leadershipAmbition: number
  loyaltyToLeader: number
  ideology: string[]
  internalFactionId?: string
  /** role label as recorded by the source (verified) */
  recordedRole?: string
  recordedFaction?: string
  dataSource: 'verified' | 'fictional'
  lastVerified?: string
  /** member of a coalition faction who openly does not support the government (votes against / abstains) */
  rebel?: boolean
}
export interface InternalFaction { id: string; partyId: string; name: string }

export interface Politician {
  id: string
  /** Phase 75: set only by the Architect/events for FICTIONAL characters; read by the PM-eligibility rule */
  indicted?: boolean
  /** A3: legal-trouble chain state (fictional characters only) */
  legal?: { stage: 'investigation' | 'recommended' | 'indicted' | 'cleared'; until: string }
  name: string
  partyId: string | null
  position: string
  ambitions: string
  loyalty: number
  popularity: number
  influence: number
  leadership: number
  personality: string
  relationships: Record<string, number> // politicianId → -100..100
  rivalries: string[]
  positions: Positions
  redLines: string[]
  history: ReasonEntry[]
  source: DataSource
  /** what this actor remembers (only things it could know); drives later behaviour */
  memory?: MemoryEntry[]
  /** autonomy of independent actions: 'auto' acts on its own (default), 'directed' follows player priorities, 'player' never acts alone, 'off' alias of frozen */
  autonomy?: 'auto' | 'directed' | 'player' | 'off'
  /** generated-character fields (Phase 6) */
  background?: string; birthYear?: number; traits?: Record<string, number>
  /** player-set attribute overrides (0-100) and standing restrictions / priorities */
  traitOverrides?: Record<string, number>
  blocked?: ('bills' | 'storylines')[]
  priority?: BillTopic
  objective?: string
  /** date of the last AI-driven party move (cooldown) */
  aiMovedAt?: string
}
export interface MemoryEntry { date: string; kind: 'denied' | 'promoted' | 'dismissed' | 'criticized' | 'supported' | 'betrayed' | 'excluded' | 'broken_promise'; otherId?: string; text: string; weight: number }
export type StorylineKind = 'coalition_ultimatum' | 'leadership_challenge' | 'opposition_campaign' | 'recession' | 'power_base' | 'minister_dissent' | 'custom'
export interface Storyline {
  id: string; kind: StorylineKind; title: string; background: string; trigger: string
  involved: string[]; partyIds: string[]; startDate: string
  stage: number; stages: string[]; pressure: number // 0-100; reaching 100 at the last stage resolves it badly
  status: 'active' | 'resolved' | 'scheduled' | 'cancelled'; outcome?: string; consequences?: string[]
  /** importance: minor / moderate / major / critical */
  severity?: 'minor' | 'moderate' | 'major' | 'critical'
  /** 'player' = never advances or resolves on its own */
  mode?: 'auto' | 'player'
  startAt?: string; linkedTo?: string
  customEffects?: { good: Effect[]; bad: Effect[] }
  log: { date: string; text: string }[]; interventions: string[]
}

/** Phase 68: the 24-portfolio cabinet layer (domain scores, desk, proposals, PM tools) */
export interface CabProposal { id: string; domain: string; title: string; by: string; month: number; status: 'pending' | 'approved' | 'rejected' | 'pulled'; /** C4: brought by an AI minister (on the agenda at once; closed on the whip count at the next month turn) */ ai?: boolean }
export interface Cabinet24 {
  /** architect override: ministryId → domain id (survives renames) */
  map?: Record<string, string>
  scores: Record<string, number>; month: number
  desk?: { month: number; items: { domain: string; idx: number; picked?: number }[] }
  used: Record<string, number>; proposals: CabProposal[]; size: 'full' | 'merged'; sizeMonth?: number
  take?: { domain: string; month: number }; takeUsed?: number; reconUsed?: number; lever?: number; governorUsed?: number
  funds: Record<string, number>; fundsMonth: number; visits: Record<string, number>
  /** Phase 84: ministerial desk (budget points, local KPIs, delayed projects) - additive, optional */
  mdesk?: MDesk
  /** live cabinet meeting (additive): a multi-round deliberation on one pending proposal */
  live?: { propId: string; round: number; moved: boolean; stances: Record<string, 'for' | 'against' | 'abstain'>; notes: string[] }
}
export interface MDeskProject { id: string; unit: string; lever: number; label: string; left: number; total: number; fx: Record<string, number> }
export interface MDesk { budget: Record<string, number>; local: Record<string, number>; used: Record<string, number>; pipe: MDeskProject[]; inhDone: Record<string, boolean>; month: number
  /** generated desks of newly created ministries, keyed by ministry id (persisted so they stay stable) */
  gen?: Record<string, unknown>
  /** KPI values at the last month end, for the monthly delta */
  snap?: Record<string, number> }
export interface Ministry { id: string; /** A4: stable portfolio id (config/ministries24.json domain); names are display only */ domainId?: string; name: string; ministerId: string | null; deputyIds: string[]; /** Phase 83: deputies (also listed in deputyIds) holding "סגן שר במעמד שר" (additive, optional) */ ministerialDeputyIds?: string[]; active: boolean }
export type PositionKind = 'withoutPortfolio' | 'committeeChair' | 'whip' | 'coalitionChair' | 'govCommittee'
export interface ExtraPosition { id: string; kind: PositionKind; title: string; holderId: string | null }

export type AgreementCategory =
  | 'policy' | 'budget' | 'legislation' | 'religion' | 'security' | 'judiciary' | 'economy'
  | 'authority' | 'promise' | 'party'
export interface Agreement {
  id: string
  category: AgreementCategory
  text: string
  partyId: string | null
  /** engine tag used to match events, e.g. 'conscription', 'religious_budget' */
  tag: string
  fulfilled: boolean | null // null = pending
  signedDate: string
  /** C7: deadline for promise-type deals (additive, optional) */
  dueDate?: string
}

export interface Government {
  id: string
  primeMinisterId: string | null
  coalitionPartyIds: string[]
  externalSupportPartyIds: string[]
  ministries: Ministry[]
  extraPositions: ExtraPosition[]
  agreements: Agreement[]
  formationDate: string | null
  minorityAccepted: boolean
}

export type EventCategory =
  | 'security' | 'foreign' | 'economy' | 'religion' | 'society' | 'law' | 'coalition'
export type Severity = 'low' | 'moderate' | 'high' | 'critical'
export type OptionKind = 'firm' | 'negotiate' | 'alternative' | 'custom'
export type IndicatorKey =
  | 'coalitionStability' | 'publicSupport' | 'economyCondition' | 'securityCondition'
  | 'governmentPerformance' | 'coalitionTension' | 'publicTrust' | 'intlRelations'
  | 'healthcare' | 'education' | 'infrastructure' | 'socialCohesion'
export type EconKey =
  | 'gdpGrowth' | 'inflation' | 'unemployment' | 'deficit' | 'debt' | 'costOfLiving'
  | 'expenditure' | 'taxRevenue' | 'defenseSpend' | 'housingIndex' | 'investment'
export type EffectKey = IndicatorKey | EconKey

export interface Effect { key: EffectKey; delta: number; reason: string }

export interface DecisionOption {
  id: string
  kind: OptionKind
  title: string
  description: string
  stance: Stance
  effects: Effect[]
  /** tag of a coalition agreement this option fulfils */
  fulfills?: string
  /** Phase D-C: direct, explainable effects on the involved parties (`actors`) or the whole coalition */
  partyFx?: { who: 'actors' | 'coalition'; k: 'satisfaction' | 'loyalty' | 'unity'; d: number }[]
  /** probability the event ends with this decision (else it persists) */
  resolveChance: number
  volatility: number // 0..1
}

export interface EventHistoryEntry { date: string; text: string }
export type EventStatus = 'pending' | 'ongoing' | 'resolved'

export interface GameEvent {
  id: string
  templateId: string
  title: string
  category: EventCategory
  date: string
  background: string
  development: string
  actors: string[] // party ids
  interests: string
  publicImplications: string
  severity: Severity
  status: EventStatus
  history: EventHistoryEntry[]
  availableDecisions: DecisionOption[]
  possibleOutcomes: string[]
  persistent: boolean
  /** 'player'|'sim' source flags: sim events are fictional in-game */
  fictional: true
  /** Phase D-C: why this event happened now (derived from live state) and, for follow-ups, which earlier decision caused it */
  why?: string[]
  chain?: { parentId: string; parentTitle: string; because: string }
}

export interface IndicatorChange { key: EffectKey; label: string; before: number; after: number; reasons: string[] }
export interface PartyReaction {
  partyId: string
  coalition: boolean
  alignment: number // -1..1
  statusBefore: PartyStatus
  statusAfter: PartyStatus
  text: string
}
export interface GroupReaction { groupId: string; before: number; after: number; text: string }
export interface Headline { id: string; outlet: string; headline: string; tone: 'positive' | 'negative' | 'neutral' }

export interface ConsequenceReport {
  decisionId: string
  turn: number
  date: string
  eventTitle: string
  interpretation: string
  changes: IndicatorChange[]
  coalitionReactions: PartyReaction[]
  oppositionReactions: PartyReaction[]
  oppositionSummary: string
  groups: GroupReaction[]
  headlines: Headline[]
  economicNote: string
  intl?: { actorId: string; name: string; delta: number; note: string }[]
  longTerm: string[]
  departures: string[]
  overridden: boolean
}

export interface Decision {
  id: string
  eventId: string
  turn: number
  date: string
  optionKind: OptionKind
  title: string
  description: string
  customText?: string
  extraInstructions?: string
  consequenceSummary: string[]
  selectedByPlayer: true
}

export interface Indicators {
  coalitionStability: number; publicSupport: number; economyCondition: number
  securityCondition: number; governmentPerformance: number; coalitionTension: number
  publicTrust: number; intlRelations: number; healthcare: number; education: number
  infrastructure: number; socialCohesion: number
}
export interface Economy {
  gdpGrowth: number; inflation: number; unemployment: number; deficit: number; debt: number
  costOfLiving: number; expenditure: number; taxRevenue: number; defenseSpend: number
  housingIndex: number; investment: number; creditScore: number // 0-100 → rating letter
  budgetApproved: boolean
  budgetOverdueMonths: number
  /** Phase 98: set when the State Budget Law vote failed (turn.ts then dissolves the Knesset) */
  budgetFailed?: boolean
  /** Realism phase 3: the coalition-funds / arrangements-law table of the open budget, and the last year a two-year budget covers */
  budgetPlan?: BudgetPlan; budgetCoversUntil?: number
}
export interface BudgetDemand { partyId: string; label: string; deficit: number; status: 'open' | 'granted' | 'trimmed' | 'rejected'; blocked?: boolean }
export interface BudgetPlan { year: number; demands: BudgetDemand[]; reforms: string[]; cycle: 'one' | 'two' }
export interface ScheduledEffect { id: string; dueDate: string; effects: Effect[]; label: string }

export interface GroupDef { id: string; name: string; positions: Positions; sensitivity: Partial<Record<EffectKey, number>>; coalitionAffinity: number }
export interface PublicOpinion { groups: Record<string, number> }

export interface Fiscal26 { interestRate: number; defenseBudgetBn: number; ratings: { fitch: string; sp: string; moodys: string }; budgetMode: string; submitBy: string; approveBy: string; dissolveOn: string }
export interface NewsItem {
  id: string; date: string; headline: string; summary: string
  category: 'politics' | 'security' | 'economy' | 'society' | 'foreign'
  severity: Severity; partyIds: string[]; outlet: string
}
export interface PollPoint { date: string; seats: Record<string, number>; support: Record<string, number> }
export interface IndicatorPoint { date: string; turn: number; values: Indicators; econ: Pick<Economy, 'gdpGrowth' | 'inflation' | 'unemployment' | 'deficit'> }
export interface ElectionRecord { id: string; knesset: number; date: string; results: Record<string, number>; names: Record<string, string>; colors: Record<string, string>; source: DataSource }
export interface TimelineEntry { id: string; date: string; kind: 'decision' | 'event' | 'coalition' | 'election' | 'command' | 'economy' | 'system'; text: string }

/** Realism phase 2: deals struck during the campaign */
export interface CampaignDeals { surplus: [string, string][]; blocs: { a: string; b: string; label: string }[]; gains?: Record<string, number>; split?: { label: string; seats: Record<string, number> }[] }
export type GovernanceType = 'primaries' | 'leader_party' | 'council_haredi'
export interface Campaign { deals?: CampaignDeals; weeksLeft: number; strategy: Record<string, CampaignStrategy>; log: string[]; proposal: Record<string, number> | null; reason: string }
export type CampaignFocus = 'security' | 'economy' | 'religion' | 'judiciary' | 'personal'
export interface CampaignStrategy { focus: CampaignFocus; spend: number }

export interface GameSettings {
  /** roster mode chosen at New Game (Phase 6) */
  rosterMode?: 'real' | 'fictional' | 'mixed'
  threshold: number // % of vote
  turnLength: TurnLength
  omnipotent: boolean
  /** Architect-editable world rules (override config/rules.json) */
  rules?: { termYears?: number; campaignWeeks?: number; budgetDeadlineMonths?: number; localElectionYears?: number; norwegianLaw?: boolean; basicLaws?: string[]; blockIndictedPM?: boolean; pmTermLimitYears?: number; overrideClause?: boolean; judicialReview?: boolean }
  /** player-scheduled election date (ISO); when the clock reaches it a campaign opens */
  electionDate?: string
  simulateOverrides: boolean
  paused: boolean
  difficulty: 'easy' | 'normal' | 'hard'
}

export type BillTopic = 'economy' | 'security' | 'religion' | 'judiciary' | 'society'
export type BillStage = 'proposed' | 'committee' | 'final' | 'passed' | 'failed' | 'withdrawn'
export interface Bill {
  id: string; title: string; topic: BillTopic; kind: 'government' | 'private'
  sponsorId: string | null; sponsorPartyId: string | null; committeeId: string | null
  stage: BillStage; stance: Stance; effects: Effect[]; cost: number // budget impact, % GDP-ish (+ = costs money)
  filibuster: boolean; delayTurns: number
  /** 'auto' = the simulation decides votes; 'player' = the player decides the next vote */
  mode: 'auto' | 'player'
  votes: { stage: string; date: string; for: number; against: number; abstain: number; passed: boolean; /** Phase 75 roll-call data */ parties?: [string, number, number, number][]; rebels?: string[]; mine?: 'for' | 'against' | 'abstain'; breaks?: boolean; paired?: boolean; roll?: boolean }[]
  history: { date: string; text: string }[]; createdDate: string
  /** Phase 61-C: written by the player in the wizard */
  author?: 'player'; content?: string; conflict?: number; review?: BillReview
  /** Phase 69: committee ripeness of the player's own bill */
  committee?: { ripe: number; won: string[]; invited: string[]; hearings: number }
  /** Phase 75: legislation extras (aide briefing, co-sponsor, committee tweaks, petition) */
  x?: BillX
  /** extra lean from a successful public petition on this topic */
  fieldBoost?: number
}
export type AgOpinion = { opinion: 'support' | 'reservations' | 'opposed'; text: string; conflict: number }
export interface Leak { id: string; date: string; kind: string; headline: string; partyId: string | null; fx: { popularity: number; tension: number; satisfaction: number }; status: 'new' | 'denied' | 'confirmed' | 'countered' | 'failed'; mine: boolean }
export interface BillX {
  /** Realism phase 4: the attorney general's opinion */ ag?: AgOpinion
  aide?: { byRole: string; fiscal: number; loophole: string; risk: number; riskLevel: 'low' | 'mid' | 'high'; rec: 'for' | 'against' | 'reserve'; recText: string }
  co?: { id: string; name: string; partyId: string }
  /** Phase 83: coalition-agreement flagship bill of a joining party */ deal?: { partyId: string }
  /** Phase 98: the State Budget Law of this year */ budget?: number
  bias?: number; reserved?: number; flooded?: boolean; petition?: 'filed' | 'joined'; acted?: string[]
  /** Realism phase 1: the Ministerial Committee for Legislation's position on a private bill, a declared free vote, delay rounds spent */
  govStance?: GovStance; govBy?: 'ai' | 'player'; govDelay?: number; compromised?: boolean; freeVote?: boolean
  /** Knesset rules pass: MKs who joined as co-sponsors (cross = across the bloc line), a repeal/amend reference, a citizen's public comment */
  joined?: { id: string; name: string; cross: boolean }[]; amends?: { id: string; title: string; mode: 'repeal' | 'amend' }; commented?: boolean
}
export type GovStance = 'support' | 'oppose' | 'delay' | 'free_vote'
export interface EnactedLaw { billId: string; title: string; date: string; topic: BillTopic; ruleKey?: string; ruleText?: string; prev?: number | boolean | string[]; effects: { label: string; delta: number }[]; struck?: boolean; /** Realism phase 4: rules snapshot while an interim order is in force */ frozen?: { threshold: number; rules: unknown } }
/** Judicial review (בג"ץ): decided by seeded probabilities; the factors are kept for "למה זה קרה?" */
export interface BillReview { status: 'pending' | 'dismissed' | 'struck'; filedOn: string; rulingOn: string; probability: number; factors: { label: string; value: number }[]; petitioner: string; /** Realism phase 4: interim order froze the law until the ruling */ interim?: boolean }
export interface Committee { id: string; name: string; topic: BillTopic | null; chairId: string | null; memberIds: string[]
  /** player-created special committee (additive, optional) */
  special?: { focus: 'fast' | 'oversight'; month: number; via: 'initiative' | 'coalition'; lastEmergency?: number } }

/** a follow-up that a past decision schedules: it fires on `triggerMonth` and explicitly references the decision */
export interface PendingConsequence { id: string; triggerMonth: number; sourceEventId: string; choiceId: string; title: string; summary: string; effects: { key: string; delta: number }[]; career?: Record<string, number> }
/** Phase 2: a binding promise made in conversation; evaluated every month against what the player actually does */
export interface BindingPromise { id: string; charId: string; charName: string; kind: string; domain: string; label: string; text: string; madeOn: string; madeMonth: number; dueMonth: number; status: 'pending' | 'kept' | 'broken'; pledgeId?: string; note?: string }
export interface GameState {
  /** year of the last municipal elections that were run (every 5 years) */ municipalYear?: number
  /** Phase 2: binding conversation promises + a short record of the player's national actions they are judged by */
  promises?: BindingPromise[]; promiseActs?: { month: number; key: string }[]
  /** Phase 1: delayed consequences of earlier decisions */ pendingConsequences?: PendingConsequence[]
  /** Phase 75: the law book (laws enacted in this game) and PM tenure counters */
  enactedLaws?: EnactedLaw[]
  /** Inbox: technical blocs agreed with another party leader, registered when the campaign opens */ plannedBlocs?: [string, string][]
  /** Realism phase 4: 20:00 news leaks */ leaks?: Leak[]
  pmWeeks?: Record<string, number>
  architect?: ArchitectState
  /** Phase 94: black swan bookkeeping (additive, optional) */
  blackSwan?: { quiet: number; last: string | null; count: number; history: { date: string; kind: string; text: string }[] }
  aiLastRun?: string
  schemaVersion: number
  id: string
  name: string
  phase: Phase
  currentDate: string // ISO yyyy-mm-dd
  currentTurn: number
  currentKnesset: number
  seed: number
  rngState: number
  settings: GameSettings
  parties: Party[]
  politicians: Politician[]
  government: Government
  events: GameEvent[]
  currentEventId: string | null
  lastReport: ConsequenceReport | null
  economy: Economy
  indicators: Indicators
  publicOpinion: PublicOpinion
  scheduled: ScheduledEffect[]
  news: NewsItem[]
  /** opening fiscal context (scenario 19.12.2026); additive, optional */
  fiscal?: Fiscal26
  polls: PollPoint[]
  indicatorHistory: IndicatorPoint[]
  historicalDecisions: Decision[]
  electionHistory: ElectionRecord[]
  timeline: TimelineEntry[]
  campaign: Campaign | null
  /** Phase 3A: the player's scars and achievements; the debate of the running campaign */
  publicRecord?: PublicRecordEntry[]; activeDebate?: ActiveDebate | null
  /** Phase 5A */ activeCrisis?: EmergencyCrisis | null; lastCrisisMonth?: number; annualAspiration?: AnnualAspiration | null
  formationReport: FormationReport | null
  createdAt: string
  members: KnessetMember[]
  factions: InternalFaction[]
  govDraft: GovDraft | null
  /** latest government composition analysis + reaction readouts (derived, may be stale until recomputed) */
  govProfile: GovProfile | null
  intl: Record<string, IntlActor>
  /** scenario label shown on the home screen */
  scenario?: string
  /** persistent political narratives (living-world engine) */
  storylines: Storyline[]
  /** legislation + committees (parliament engine) */
  bills: Bill[]
  committees: Committee[]
  /** append-only, replayable log of significant changes, tagged by who caused them */
  log: LogEntry[]
  /** the player's own character in Career mode (absent in pure Architect play) */
  career?: CareerState
  /** Phase 61-A: monthly career loop wrapped around `career` (absent in Architect / free play) */
  career61?: Career61State
  /** Phase 68: 24-portfolio cabinet layer */
  cabinet24?: Cabinet24
  /** AI conversations + character memory (AI-A/B). Optional: old saves have none. Never changes game mechanics. */
  ai?: AiData
  /** Phase D-A: the monthly director loop (opt-in; absent in old saves and in careers) */
  director?: DirectorState
  /** national systems (Phase 5): security, foreign, electorate, media, local government, advisors, organization */
  nation?: NationState
}

export type LogSource = 'player' | 'ai' | 'system' | 'architect' | 'narrative'
export interface LogEntry { seq: number; date: string; source: LogSource; kind: string; text: string }
/** Architect mode session state (Phase 4) */
export interface ArchitectState { active: boolean; enteredAt: string; wasPaused: boolean; ops: number; overrides: number }
export type SubStage = '1.1' | '1.2' | '1.3' | '1.4' | '1.5' | '2.1' | '2.2' | '2.3' | '2.4' | '3.1' | '3.2' | '3.3' | '3.4'
export interface CareerState {
  name: string; tier: 1 | 2 | 3; subStage: SubStage
  /** the player's Politician id (exists from 1.2 on); equals the KnessetMember id from 2.1 on */
  personId?: string; partyId?: string | null
  recognition: number; network: number; integrity: number
  influence: number // inside the party
  localStanding: number; closeness: number // closeness to the party leader
  activity: number; reputation: number // parliamentary activity / standing
  councilSeat: boolean; listOffer: boolean; committeeMember: boolean
  cooldowns: Record<string, number> // action id → week index when usable again
  peak: SubStage; fails: number
  apLeft: number; weeks: number
  history: { date: string; text: string }[]
  legacy?: { date: string; text: string }
}
export type Opening61 = 'backbench' | 'founder' | 'activist' | 'realMk' | 'publicFigure'
export type Background61 = 'military' | 'local' | 'media' | 'academia' | 'business' | 'activism' | 'law' | 'economist'
export type Difficulty61 = 'easy' | 'normal' | 'hard'
export interface ReportCard { kind: 'headline' | 'poll' | 'vote' | 'reaction' | 'opportunity' | 'threat' | 'stats' | 'delayed' | 'delegation' | 'allies' | 'movement'; title: string; lines: string[] }
/** C1: the short end-of-month summary shown first: 3 headlines, the poll change and what is coming next month */
export interface MonthlySummary { headlines: string[]; poll: string; next: string[] }
export interface MonthlyReport { month: number; date: string; cards: ReportCard[]; summary?: MonthlySummary }
export type Intent61 = 'support' | 'alliance' | 'commitment' | 'pressure'
export interface MeetingResult {
  targetId: string; name: string; intent: Intent61; billTitle?: string; outcome: 'yes' | 'maybe' | 'no'; line: string
  trustBefore: number; trustAfter: number; factors: { label: string; value: number }[]; total: number; needed: number; date: string
}
export type PledgeKind = 'vote' | 'favor'
/** dir 'theirs' = the character promised the player; 'mine' = the player promised the character */
export interface Pledge {
  id: string; memberId: string; dir: 'theirs' | 'mine'; kind: PledgeKind; billId?: string
  text: string; madeOn: string; dueDate: string; status: 'open' | 'kept' | 'broken' | 'void'
  /** decided when the promise is made (seeded); an unreliable promise is broken at the vote */
  reliable: boolean
  /** Phase 67: follow-up delegated to hired staff (advisor role); halves the breach penalty */
  delegated?: string
}
export type InboxTrigger = 'mk_defect_offer' | 'mk_vote_reaction' | 'mk_vote_trade' | 'mk_pairing_offer' | 'mk_faction_ultimatum' | 'contact_slot_request' | 'mayor_local_request' | 'journalist_pre_2000' | 'donor_strings_attached' | 'union_civic_influencer_collab' | 'advisor_crisis_alert' | 'advisor_pledge_warning' | 'advisor_opportunity' | 'party_merger_offer' | 'party_leader_merger_offer' | 'contact_primary_alliance'
export interface InboxChoice { id: string; label: string; hint: string; tone?: 'primary' | 'default' | 'danger'; costFunds?: number }
/** State-driven character inbox message: always from a named entity in the game state. A message of a no-win dilemma carries only id and month. */
/** Phase 3A: the player's public record (scars and achievements) and the pre-election debate built from it */
export type PublicRecordKind = 'scar' | 'achievement'
export type PublicRecordCategory = 'annual_aspiration' | 'pledge_broken' | 'flagship_bill' | 'party_defection' | 'coalition_collapse' | 'scandal_survived' | 'crisis_leadership' | 'architect_custom'
export interface PublicRecordEntry { id: string; kind: PublicRecordKind; category: PublicRecordCategory; title: string; quote: string; date: string; weight: 1 | 2 | 3; usedInDebate?: boolean }
export type DebateTactic = 'own_it' | 'counter_attack' | 'pivot_achievement'
export interface DebateRound { index: 0 | 1 | 2; recordId?: string; attackerName: string; attackerParty?: string; question: string; quoteRef?: string; options: { tactic: DebateTactic; label: string; hint: string }[]; chosen?: DebateTactic; outcomeText?: string; trustDelta?: number; popDelta?: number }
export interface ActiveDebate { id: string; electionDate: string; rounds: DebateRound[]; currentRound: number; completed: boolean; totalTrustDelta: number; totalPopDelta: number }
/** Phase 5A: Emergency Cabinet and annual aspirations */
export type CrisisKind = 'security_escalation' | 'national_strike' | 'coalition_scandal'
export interface CrisisDecisionOption { id: string; label: string; riskHint: string; severityDelta: number; coalitionDelta: number; trustDelta: number; fundsDelta?: number }
export interface EmergencyCrisis { id: string; kind: CrisisKind; title: string; stage: 0 | 1 | 2; severity: number; coalitionStrain: number; publicConfidence: number; briefing: string; options: CrisisDecisionOption[]; history: { stage: number; choiceLabel: string; resultText: string }[]; resolved: boolean; outcome?: 'triumph' | 'contained' | 'fallout' }
export interface AnnualAspiration { id: string; title: string; description: string; targetType: 'pass_bills' | 'reach_ministry' | 'recruit_contacts' | 'break_coalition' | 'grow_trust' | 'pass_budget'; targetValue: number; baselineValue: number; progress: number; startMonth: number; dueMonth: number; status: 'active' | 'completed' | 'missed' }
/** Phase 3C: counter-offers on inbox messages */
export type CounterOfferKind = 'soften_cost' | 'ask_committee_backing' | 'demand_endorsement'
export interface DecisionState {
  id: string; month: number; triggerType?: InboxTrigger; senderType?: 'mk' | 'contact' | 'advisor' | 'party_leader'; senderId?: string; senderName?: string; senderRole?: string; senderOrg?: string; senderTrust?: number
  isRealPerson?: boolean; contextReason?: string; title?: string; body?: string; payload?: Record<string, unknown>; choices?: InboxChoice[]
  /** Phase 3C: at most one counter-offer per message */ countered?: boolean; counterResult?: string
}
export interface Career61State {
  /** Phase 90: active nemeses (יריבים מושבעים) */
  nemesis?: import('../engine/nemesis').NemesisBook
  /** Phase 91: stored ticking clocks and the no-win dilemma log */
  clocks?: import('../engine/clocks').Clock[]
  /** Phase 92: delegation / auto-pilot stance per domain */
  delegation?: import('../engine/delegation').DelegationState
  dilemmaLog?: import('../engine/clocks').DilemmaResult[]
  /** field activity (שטח ופעילות ציבורית): petition, movement, bill boosts */
  field?: import('../engine/field61').FieldState
  /** C8: unlocked achievements (id -> career month) */
  achievements?: Record<string, number>
  /** cabinet role key at career start (realMk): suppresses a false first-turn appointment popup */
  lastCabinetKey?: string
  /** monthly personal popularity snapshots for the trend chart */
  /** monthly snapshots for the news hub trends: seats poll, public-opinion groups, macro KPIs */
  newsHist?: { month: number; seats: Record<string, number>; groups: Record<string, number>; eco: { infl: number; unemp: number; deficit: number; rate: number } }[]
  popHistory?: { month: number; recognition: number; trust: number }[]
  /** relation (0-100) with fictional party activists, by id */
  activists?: Record<string, number>
  /** month index in which each of the 3 monthly checklist tasks was last done (meeting / law-or-vote / post) */
  tasks?: Partial<Record<'meet' | 'law' | 'post', number>>
  /** month index of the last speech of each kind (phase 73) */
  speeches?: Partial<Record<'plenum' | 'convention' | 'activists' | 'recruit' | 'video' | 'article' | 'message', number>>
  /** the player's own biography (fictional characters; free text, local only) */
  bio?: { age?: string; city?: string; family?: string; education?: string; job?: string; why?: string }
  /** Phase 87: traits parsed from the biography text (fictional careers). Modifiers feed meetings, speeches, committees and the opening. */
  bioTraits?: BioTrait[]
  /** Phase 87: the party an outside-the-Knesset activist chose to work in (preference only) */
  prefPartyId?: string
  /** month index of the last free monthly social post */
  socialFree?: number
  opening: Opening61; background: Background61; difficulty: Difficulty61
  /** Phase 6: the player's own ideological axes (1-10: security, religion, economy, judiciary) and, for the publicFigure opening, the roster figure the player is (hidden from Contacts) */
  playerAxes?: { security: number; religion: number; economy: number; judiciary: number }; publicFigureId?: string; isRealPerson?: boolean
  /** completed months (0 = the first month is in progress) */
  month: number; actionsLeft: number; actionsMax: number; funds: number
  /** Schema 13: set when a legacy weekly career was converted on load */
  migratedFromWeekly?: boolean
  /** explicit trust of other MKs toward the player (0-100); unset = config default */
  trust: Record<string, number>
  startDate: string
  /** Phase 61-B: promises in both directions, meetings held this month (per character) and sealed alliances */
  pledges: Pledge[]; meets: Record<string, number>; allies: string[]
  lastMeeting?: MeetingResult
  /** Phase 61-C: the player's declared plenum votes and the log of how he/she actually voted */
  /** Phase 75: pairing (קיזוז) and roll-call (הצבעה שמית) requests per bill */ /** A2: the player's vote per bill per reading stage (locks the buttons until the bill reaches a new stage) */ playerVotes?: Record<string, Record<string, 'for' | 'against' | 'abstain'>>; pairs?: Record<string, true>; roll?: Record<string, true>
  votes: Record<string, 'for' | 'against' | 'abstain'>; voteLog: { date: string; billId: string; title: string; vote: 'for' | 'against' | 'abstain'; declared: boolean }[]
  /** Phase 66: bills the player filibustered this month (billId → previous mode), restored at month end */
  stalled?: Record<string, string>
  /** Phase 67: the player's gender (Hebrew titles) */
  gender?: 'm' | 'f'
  /** Phase 67: intra-party camp, contacts CRM, simmering storylines */
  camp?: { power: number; rallies: number; ultimatums: number; listProgress?: number; listMethod?: 'primaries' | 'committee'; listTarget?: 'primaries' | 'committee' }
  crm?: { rel: Record<string, number>; callsMonth: number; callsUsed: number; lastMeet: Record<string, number>; /** first in-person meeting month per contact */ met?: Record<string, number>; /** recent contact log (newest first) */ hist?: Record<string, { m: number; t: 'call' | 'meet' | 'recruit'; d: number }[]>; /** contacts placed on the party list (month) */ recruited?: Record<string, number>; /** refusal cooldown: month until which a public figure will not be asked again */ recruitCd?: Record<string, number>; /** primary alliances with outside public figures (month) */ pAlliance?: Record<string, number> }
  brewing?: { id: string; tplId: string; title: string; blurb: string; kind: 'crisis' | 'chance'; startMonth: number; eruptMonth: number; intervened: boolean; done?: 'erupted' | 'defused'; live?: boolean }[]
  report: MonthlyReport | null; reports: MonthlyReport[]
  /** Phase 61-D: the election cycle, the tracks reached (first month), the seat-loss streak and the ending */
  election?: DirElection; lastElection?: ElectionSummary; tracks?: Record<string, number>; founded?: boolean; wasMk?: boolean; outStreak?: number; ending?: Ending61
  /** Phase 61-E: the weekly challenge this career belongs to */
  weekly?: { week: string; months: number }
  /** number of Architect (director-mode) operations applied during this career: > 0 means the run is not a clean one */
  directed?: number
  /** Phase 63-A: relations with fictional outside bodies (optional; absent in older saves) */
  /** Phase 63-C: personal support earned by touring a group, the last tour and the player's own posts */
  groupBonus?: Record<string, number>; lastTour?: { month: number; segId: string }; posts?: { month: number; text: string; likes: number; net?: string }[]
  /** Phase 64-A: social networks and region visits */
  /** Phase 96: category payoffs of allied contacts (additive, no schema bump) */
  ally?: AllyState
  /** Phase 97: the civic movement (תנועה אזרחית) and a list slot reserved by a party after joining it */
  /** Phase 99: coalition negotiation – an open counter-offer from the PM and the latest mandate notice */
  neg?: { counter?: { demand: { ministryIds: string[]; newMinistry?: string; deputies?: { ministryId: string; ministerial: boolean }[]; committee?: string; sectoral?: boolean; flagship?: { billId?: string; topic?: BillTopic; template?: number } }; text: string; month: number }; mandate?: { partyId: string; date: string; days: number; reason: string }; last?: { status: string; text: string; month: number } }
  pressAt?: number; pressLast?: PressResult
  mov?: MovementState; reserved?: { partyId: string; slot: number }
  social?: { gained: Record<string, number>; last: Record<string, number>; visits: Record<string, number> }; regionBonus?: Record<string, number>
  /** Phase 63-D: a decision event waiting for an answer, and the log of past answers */
  decision?: DecisionState; /** further messages of the same month, shown one after another */ inboxQueue?: DecisionState[]; /** cooldowns: `trigger|sender` → month */ inboxCd?: Record<string, number>; decisionLog?: { id: string; month: number; style: string; text: string; lines: string[] }[]
  /** Phase 63-E: how the player's list is chosen, bought stars and merged parties */
  list?: { method: 'leader' | 'committee' | 'primaries'; changedMonth?: number; stars: string[]; merged: string[] }
  /** party-area pass: accumulated list-slot gain (lower slot = better), acts done this month, ex: `act` → month */ partyRank?: { slotGain: number; done: Record<string, number> }
  /** parties recruited for a motion: `constructive:<altPartyId>` or `dissolve` */ govCommit?: Record<string, string[]>
  /** party-area/extra systems: faction post month, chosen annual aspiration, attendance counters, debate flag, recess special session */ x?: { fpostMonth?: number; aspire?: { id: string; year: number; done?: boolean }; alloc?: Record<string, number>; debateDone?: number; specialMonth?: number; nemesisBills?: number; nemChal?: { id: string; name: string; month: number }; nemLast?: number; ms?: string[]; counter?: Record<string, number>; press?: Record<string, number>; leakMonth?: number; adviceMonth?: number; marks?: { month: number; label: string }[]; fu?: Record<string, number>; arc?: { id: string; step: number; branch: number; due: number; log: string[] }; arcsDone?: { id: string; title: string; outcome: string }[]; challenge?: { id: string; startMonth: number; done?: boolean; failed?: boolean; endMonth?: number } }
  /** long-term voter memory */ scars?: import('../engine/scars61').Scar[]
  /** consecutive months of rising (+) / falling (-) momentum */ streak?: number
  /** Phase 3B: split monthly budget. actionsLeft always equals strategicActionsLeft + routineActionsLeft */
  strategicActionsLeft?: number; strategicActionsMax?: number; routineActionsLeft?: number; routineActionsMax?: number
  /** Phase 3B: +n consecutive 'up' months / -n consecutive 'down' months (decays toward 0 when flat) and the effect it unlocked */
  momentumStreak?: number; activeMomentumEffect?: 'surge' | 'slump' | null
  /** Phase 5A hard mode: party seats at the last baseline, and the rival moves made against the player */ rivalBase?: { seats: number; month: number }; rivalMoves?: number
  /** monthly pools: strategic moves vs routine actions (lazy, reset each month) */ pools?: { strategic: number; routine: number }
  lobby?: import('../engine/lobby').LobbyState
  /** a special-committee demand to raise in the next coalition talks */
  /** Knesset rules pass: private bills submitted this month, one-vote committee substitutes, citizen-channel log (all additive) */
  billsSubmittedThisMonth?: number; substitutes?: { committeeId: string; month: number }[]; citizen?: { month: number; hearings: string[] }
  committeeDemand?: { topicId: string; name: string }; committeeNote?: string; /** month of the last feed reply */ feedReply?: number
  /** Phase C2: effects that land in a later month (additive; absent in older saves) */
  delayed?: { id: string; dueMonth: number; label: string; fx: Record<string, number> }[]
  outside?: { rel: Record<string, number>; lastMeet: Record<string, number>; lastAsk: Record<string, number> }
}
export interface Ending61 { date: string; reason: 'retire' | 'lostSeat' | 'weekly'; grade: string; points: number; peak: string; peakLabel: string; months: number; years: number; highlights: string[]; stats: { label: string; value: string }[]; seed: number; share: string; week?: string; score?: number; legacy?: { title: string; lines: string[]; achievements: string[] }; report?: { label: string; value: string }[]; arcLines?: string[] }
export interface GovDraft { savedAt: string; primeMinisterId: string | null; coalitionPartyIds: string[]; externalSupportPartyIds: string[]; ministries: Ministry[]; extraPositions: ExtraPosition[] }
export interface GovProfile {
  date: string
  labels: string[]
  traits: Record<'security' | 'economy' | 'religion' | 'judiciary', number>
  hasArabSupport: 'none' | 'external' | 'coalition'
  includesHaredi: boolean
  minority: boolean
  groupReactions: { groupId: string; name: string; approval: number; concern: string; protest: number }[]
  notes: string[]
}
export interface IntlActor { id: string; name: string; relations: number; stance: string; agreements: string[]; disagreements: string[] }

export interface FormationReport {
  date: string
  composition: string[]
  coalitionSeats: number
  oppositionSeats: number
  ministerial: { ministry: string; holder: string; party: string }[]
  stability: number
  disagreements: string[]
  expectedConflicts: string[]
  oppositionStrategy: string
  publicReaction: string
  assessment: string
}

export interface SaveMeta {
  id: string; name: string; updatedAt: string; date: string; turn: number; phase: Phase
  scenario?: string; pm?: string; government?: string; kind?: 'save' | 'backup' | 'scenario'
  /** career tier / stage of the player's character, when a career exists */
  career?: string
}
export interface SaveFile { format: 'israel-sim-save'; schemaVersion: number; exportedAt: string; state: GameState }

export class GameError extends Error {
  constructor(message: string, public code: string = 'GAME_ERROR') { super(message); this.name = 'GameError' }
}

// ===== Phase 5: national systems =====
export interface SecurityState {
  threat: number; readiness: number; reserves: number; confidence: number; cabinetUnity: number
  /** Realism phase 4: reserve fatigue 0-100 */ fatigue?: number; fatigueWarned?: boolean
  rally: number; blame: number; fronts: Record<string, number>; lastShock: string | null
}
export interface ForeignRel { relation: number; trade: number; coop: number; trust: number; pressure: number; agreement: boolean; dispute: boolean; negotiating: number }
export type AdvisorRole = 'media' | 'strategist' | 'chief' | 'campaign' | 'parliament' | 'legal' | 'economic'
export interface Advisor {
  id: string; role: AdvisorRole; name: string; skill: number; loyalty: number; integrity: number; salary: number; ambition: number
  hiredAt: string | null; status: 'candidate' | 'active' | 'quit' | 'leaked'; advice: { date: string; text: string; reason: string } | null
}
export interface LocalityState { id: string; mayor: string; satisfaction: number; budget: number; relGov: number; funded: number; nextElection: string; lastChange: string | null }
export interface VoteModel { date: string; shares: Record<string, number>; turnout: number; bySegment: Record<string, Record<string, number>> }
export interface NightLocal { id: string; name: string; pop: number; shares: Record<string, number> }
export interface ElectionNight { date: string; knesset: number; turnout: number; locals: NightLocal[]; order: string[] }
export interface ShockRecord { date: string; kind: string; text: string; coalitionPoll: number }
export interface NationState {
  capital: number
  security: SecurityState
  foreign: Record<string, ForeignRel>
  vote: VoteModel | null
  media: { agenda: Record<string, number>; credibility: Record<string, number>; platforms: Record<string, number>; spin: Record<string, number> }
  local: Record<string, LocalityState>
  advisors: Advisor[]
  org: Record<string, number>
  campaignBoost: Record<string, number>
  shocks: ShockRecord[]
  night: ElectionNight | null
}

/* ───────── Phase D-A: monthly director loop ───────── */
export type DirCat = 'influence' | 'party' | 'coalition' | 'public' | 'media' | 'institution'
export interface DirDone { act: string; label: string; cat: DirCat; target?: string; targetLabel?: string; ok: boolean | null; chance: number | null; text: string; month: number; changes: string[] }
export interface DirSnap { date: string; turn: number; ind: Record<string, number>; parties: Record<string, { pop: number; sat: number; loy: number; unity: number; seats: number; status: string }>; capital: number; eventIds: string[]; logSeq: number }
export interface DirectorReport {
  month: number; from: string; to: string; headline: string; actions: DirDone[]
  indicators: { key: string; label: string; before: number; after: number }[]
  benefited: { id: string; name: string; text: string }[]; harmed: { id: string; name: string; text: string }[]
  events: { title: string; severity: Severity; kind: 'new' | 'closed' | 'open' }[]
  relations: string[]; carry: string[]; world: string[]; stopped?: string; moves?: ActorMove[]
  quiet?: boolean; event?: { title: string; why: string[]; chained: boolean }; objectives?: ObjectiveReport
  /** Phase D-F: editor (architect/command) operations made during the month, derived from the log */
  directorOps?: DirectorOp[]
}
export interface DirectorState {
  month: number; actionsLeft: number; actionsMax: number; done: DirDone[]; snap: DirSnap
  report: DirectorReport | null; reports: DirectorReport[]; advanced: boolean; startDate: string
  /** Phase D-B: per-actor agendas, re-derived monthly from live state */
  agendas?: Record<string, Agenda>
  /** Phase D-C: scheduled consequences of earlier decisions */
  chains?: ChainItem[]
  /** Phase D-D */
  objectives?: Objective[]; objDone?: { id: string; title: string; tier: ObjTier; month: number; status: 'done' | 'expired' }[]
  stats?: Record<string, number>; achievements?: Record<string, { month: number; date: string }>
  /** Phase D-E: the election cycle as a milestone (stage is derived from the game phase) */
  election?: DirElection; lastElection?: ElectionSummary
}
export type ElStage = 'campaign' | 'night' | 'formation'
export interface ElPoll { id: string; name: string; before: number; after: number }
export interface ElMonthReport { month: number; stage: string; lines: string[]; polls: ElPoll[]; actions: DirDone[]; rivals: string[] }
export interface ElGoal { id: 'largest' | 'beatPoll' | 'majority'; title: string; capital: number; state: 'open' | 'done' | 'failed' }
export interface DirElection {
  partyId: string; month: number; months: number; actionsLeft: number; actionsMax: number; done: DirDone[]
  pollStart: number; seatsStart: number; debate: number; vetoes: string[]; courted: string[]; refused: string[]; demands: string[]
  reports: ElMonthReport[]; goals: ElGoal[]; round: number; roundsMax: number
  result?: { seats: Record<string, number>; partySeats: number; largestId: string; knesset: number }
  /** Phase 61-D (career): the player's role in the cycle and the estimated list slot */
  role?: 'leader' | 'member' | 'candidate'; slot?: { bonus: number; est: number }; mandate?: boolean
  /** Phase 100: the recommendations-to-the-President round (a leader of a party that is not the largest) and, after it, the parallel talks while another leader holds the mandate */
  recs?: ElRecs
}
export interface DealSnap { mode: 'join' | 'external'; portfolios: string[]; rotation: boolean; commitments: string[]; speech: boolean; extra?: { ministryIds: string[]; newMinistry?: string; deputies?: { ministryId: string; ministerial: boolean }[]; committee?: string; sectoral?: boolean; flagship?: { billId?: string; topic?: BillTopic; template?: number } } }
export interface ElRecs {
  stage: 'recommend' | 'holder'; /** the AI party that holds the mandate (holder stage) */ holder: string | null; /** party → the candidate it recommends / backs */ pledges: Record<string, string>
  /** agreements the player signed with parties (applied when the mandate reaches the player) */ deals: Record<string, DealSnap>; noSit: boolean; second: boolean; rival: string; rounds: number
}
export interface ElectionSummary { knesset: number; lines: string[]; goals: ElGoal[]; reward: number; pm: string; coalitionSeats: number }
export interface DirectorOp { kind: 'override' | 'inject' | 'command'; text: string }
export type ObjTier = 'short' | 'medium' | 'long'
export interface Objective { id: string; tmpl: string; tier: ObjTier; title: string; why: string; metric: string; op: '>=' | '+='; target: number; baseline: number; startMonth: number; deadlineMonth: number; helpers: string[] }
export interface ObjectiveReport { held?: string; done: { title: string; tier: ObjTier; reward: number }[]; expired: { title: string; tier: ObjTier }[]; created: { title: string; tier: ObjTier }[]; achievements: { id: string; title: string; desc: string }[] }
export interface ChainItem { id: string; templateId: string; dueMonth: number; because: string; parentId: string; parentTitle: string }
export type Goal = 'bargain' | 'topple' | 'consolidate' | 'expand' | 'survive' | 'support' | 'retaliate'
export interface Agenda { personId: string; partyId: string; goal: Goal; reason: string; since: string; rivalId?: string; allyId?: string; lastMove?: { date: string; text: string; ok: boolean } ; moves: number }
export interface ActorMove { personId: string; partyId: string; goal: Goal; ok: boolean; text: string }

// ── AI political characters (AI-A/B) ──
export type AiMemoryKind = 'personal' | 'political' | 'relationship' | 'strategic'
export interface AiMemory { id: string; kind: AiMemoryKind; text: string; importance: 1 | 2 | 3 | 4 | 5; confidence: number; date: string; promiseId?: string }
export interface AiTurn { role: 'player' | 'char'; text: string; date: string; source?: 'llm' | 'template' }
export interface AiConversation { charId: string; turns: AiTurn[]; summary: string; lastDate: string; count: number }
export type AiProposalKind = 'alliance' | 'support' | 'commitment'
/** A meeting the character is willing to hold. Executing it is the existing CAREER61_MEET action; nothing else. */
export interface AiProposal { id: string; charId: string; kind: AiProposalKind; billId?: string; text: string; version: string; createdOn: string; status: 'pending' | 'accepted' | 'rejected' | 'expired' }
export interface AiData { v: 1; convos: Record<string, AiConversation>; memories: Record<string, AiMemory[]>; proposals?: AiProposal[] }

/** Phase 87: a biography-derived trait with its numeric modifiers (see config/biography.json) */
export interface BioTrait { id: string; label: string; mods: Record<string, number>; tag?: string }

/** Phase 96: ally bookkeeping on career61.ally */
export interface AllySummary { month: number; allies: number; cash: number; region: number; warmth: number; followers: number; members: number; media: number; segment: number; publicTrust: number; field: number; network?: number; reputation?: number; reported?: boolean }
export interface AllyState { mediaTrust: number; partyMembers: number; fieldBoost: number; carry: number; introAt: Record<string, number>; bigAt: Record<string, number>; demandLast: Record<string, number>; demands: Record<string, { id: string; text: string; month: number }>; last?: AllySummary }

export interface MovementState {
  name: string; ideology: string; goals: string[]; founded: number
  members: number; delta: number; treasury: number; branches: string[]; leaders: string[]; momentum: number
  used: Record<string, number>; petition: Record<string, number>; carry: number
  last?: MovementSummary
}
export interface MovementSummary { month: number; members: number; cash: number; followers: number; region: number; recognition: number; reported?: boolean }
export interface PressResult { month: number; topic: string; tone: string; trust: number; media: number; poll: number; gaffe: boolean; headline: string }
