export type Id = string;
export type Week = number;
export type SegmentId =
  | 'secular_center'
  | 'secular_left'
  | 'traditional_periphery'
  | 'secular_right'
  | 'religious_zionist'
  | 'haredi_ashkenazi'
  | 'haredi_sephardi'
  | 'russian_speaking'
  | 'arab_secular'
  | 'arab_religious'
  | 'young_first_time'
  | 'kibbutz_moshav';
export type Axis = 'security' | 'economy' | 'religionState' | 'judiciary';
export type SkillId =
  'rhetoric' | 'organizing' | 'negotiation' | 'policy' | 'media' | 'fundraising';
export type TraitId =
  | 'charismatic'
  | 'strategic'
  | 'statesmanlike'
  | 'ideological'
  | 'pragmatic'
  | 'ambitious'
  | 'suspicious'
  | 'compromiser'
  | 'stubborn'
  | 'communicator'
  | 'introvert'
  | 'opportunist';
export type ArchetypeId =
  | 'student_chair'
  | 'elite_unit'
  | 'ex_journalist'
  | 'political_prince'
  | 'academic'
  | 'local_activist'
  | 'branch_head'
  | 'central_committee_member'
  | 'party_adviser'
  | 'parliamentary_assistant'
  | 'youth_leader'
  | 'spokesperson'
  | 'commentator'
  | 'businessperson'
  | 'civil_servant';
export type LoyaltyStyle = 'loyal' | 'transactional' | 'ideological';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'simulation';
export type ActionId =
  | 'join_party'
  | 'branch_activity'
  | 'meet'
  | 'request_intro'
  | 'recruit_members'
  | 'recruit_activists'
  | 'fundraise'
  | 'social_post'
  | 'interview'
  | 'take_stance'
  | 'ask_endorsement'
  | 'do_favor'
  | 'call_in_favor'
  | 'investigate'
  | 'run_for_office'
  | 'rest'
  | 'canvass';
export type MemoryKind =
  | 'kept_promise'
  | 'broke_promise'
  | 'helped'
  | 'endorsed_rival'
  | 'attacked_publicly'
  | 'saved_in_crisis'
  | 'refused_favor'
  | 'joined_camp'
  | 'left_camp'
  | 'betrayed'
  | 'leaked_on';

export interface Explained<T> {
  value: T;
  breakdown: Array<{ label: string; delta: number }>;
}

export interface EngineError {
  code: string;
  reasonHe: string;
}

export interface NpcGoal {
  kind:
    | 'keep_seat'
    | 'reach_slot'
    | 'become_branch_chair'
    | 'topple_leader'
    | 'grow_camp'
    | 'keep_party'
    | 'scoops'
    | 'policy';
  slot?: number;
}
export interface Secret {
  id: Id;
  text: string;
}

export interface PlayerResources {
  tu: number;
  energy: number;
  money: number;
  campaignFunds: number;
  politicalCapital: number;
  activists: number;
  recruitedMembers: number;
  employment: 'full' | 'part' | 'none';
}

export interface Position {
  kind:
    | 'member'
    | 'branch_activist'
    | 'central_committee'
    | 'branch_chair'
    | 'party_list_candidate'
    | 'mk'
    | 'party_leader';
  partyId?: Id;
  branchCity?: string;
  fromWeek: Week;
  toWeek?: Week;
  listSlot?: number;
}

export interface Character {
  id: Id;
  name: string;
  gender: 'm' | 'f';
  birthWeek: Week;
  city: string;
  isPlayer: boolean;
  alive: boolean;
  active: boolean;
  archetype?: ArchetypeId;
  traits: TraitId[];
  skills: Record<SkillId, number>;
  ideology: Record<Axis, number>;
  ambition: number;
  loyaltyStyle: LoyaltyStyle;
  partyId?: Id;
  campId?: Id;
  positions: Position[];
  resources: PlayerResources;
  publicImage: {
    recognition: Record<SegmentId, number>;
    favorability: Record<SegmentId, number>;
    labels: string[];
  };
  goals: NpcGoal[];
  secrets: Secret[];
  hidden: { integrity: number; riskTolerance: number };
  scandal?: number;
  endorsements?: number;
  /** Represents a real public figure: never bound to invented events or headlines (D-029). */
  real?: boolean;
}

export interface Relation {
  from: Id;
  to: Id;
  trust: number;
  respect: number;
  affinity: number;
  fear: number;
  rivalry: number;
  dependence: number;
  information: 0 | 1 | 2 | 3;
  lastInteractionWeek?: Week;
}

export interface Memory {
  id: Id;
  holderId: Id;
  aboutId: Id;
  week: Week;
  kind: MemoryKind;
  weight: number;
  halfLifeWeeks: number;
  sourceEventId: Id;
}
export interface Favor {
  id: Id;
  debtorId: Id;
  creditorId: Id;
  size: 1 | 2 | 3;
  createdWeek: Week;
  expiresWeek: Week;
  redeemed: boolean;
}
export interface PromiseRecord {
  id: Id;
  promiserId: Id;
  promiseeId?: Id;
  text: string;
  kind: 'endorse' | 'vote_for' | 'position' | 'policy' | 'public';
  dueWeek?: Week;
  status: 'open' | 'kept' | 'broken' | 'void';
  quoteId?: Id;
  targetId?: Id;
}
export interface Quote {
  id: Id;
  speakerId: Id;
  week: Week;
  topic: Axis | string;
  stance: number;
  text: string;
  audience: SegmentId[] | 'national';
  commitment: 0 | 1 | 2 | 3;
  promiseId?: Id;
}

export interface ListRules {
  voteSeniorityWeeks: number;
  runSeniorityWeeks: number;
  votesPerMember: number;
  primariesTurnout: number;
  reservedSlots: Array<{
    slot: number;
    kind: 'leader_pick' | 'young' | 'woman' | 'region';
    region?: string;
  }>;
  candidacyFee: number;
  spendingCap: number;
  donationCapPerDonor: number;
}

export interface Party {
  id: Id;
  key: string;
  name: string;
  shortName: string;
  color: string;
  ballotLetters: string;
  type: 'primaries' | 'leader' | 'sectoral_council' | 'new';
  leaderId: Id;
  ideology: Record<Axis, number>;
  members: number;
  memberMix: Record<SegmentId, number>;
  cohesion: number;
  organization: number;
  treasury: number;
  brand: number;
  listRules: ListRules;
  campIds: Id[];
  surplusPartnerId?: Id;
  seatTarget: number;
  closed: boolean;
  momentum: number;
  epsilon: number;
}

export interface Camp {
  id: Id;
  partyId: Id;
  name: string;
  leaderId: Id;
  memberIds: Id[];
  strength: number;
  agenda: Partial<Record<Axis, number>>;
}

export interface VoterSegment {
  id: SegmentId;
  label: string;
  share: number;
  baseTurnout: number;
  ideology: Record<Axis, number>;
  salience: Record<Axis, number>;
  partyLoyalty: Record<Id, number>;
  mood: { economyAnxiety: number; securityAnxiety: number; antiEstablishment: number };
  mob: number;
  spend: Record<Id, number>;
  canvass: number;
}

export interface Poll {
  id: Id;
  week: Week;
  pollster: string;
  sampleSize: number;
  results: Record<Id, number>;
  seats: Record<Id, number>;
  houseEffect: Record<Id, number>;
}

export interface AllocationRound {
  stage: 'surplus' | 'split';
  winner: Id;
  members?: Id[];
  votes: number;
  seatsBefore: number;
}
export interface AllocationAudit {
  validVotes: number;
  thresholdVotes: number;
  passed: Id[];
  quota: number;
  firstAllocation: Record<Id, number>;
  firstTotal: number;
  rounds: AllocationRound[];
}

export interface ElectionRecord {
  id: Id;
  week: Week;
  kind: 'knesset' | 'primaries';
  partyId?: Id;
  eligible: number;
  turnout: number;
  validVotes: number;
  invalidVotes: number;
  votes: Record<Id, number>;
  threshold: number;
  passed: Id[];
  seats: Record<Id, number>;
  lists?: Record<Id, Id[]>;
  elected?: Id[];
  audit?: AllocationAudit;
  playerSlot?: number;
  forecast?: Record<Id, number>;
  /** Knesset only: cumulative counted votes at 25/50/75/100% of ballot boxes (early boxes skew; the last stage equals `votes`). */
  countStages?: Array<{ pct: number; votes: Record<Id, number> }>;
}

export interface GameEvent {
  id: Id;
  week: Week;
  type: string;
  actors: Id[];
  payload: Record<string, unknown>;
  visibility: 'public' | 'player' | 'hidden';
  causedBy?: Id;
}

export interface ActiveEvent {
  id: Id;
  templateId: string;
  week: Week;
  bindings: Record<string, Id>;
}
export interface PendingDecision {
  id: Id;
  templateId: string;
  week: Week;
  bindings: Record<string, Id>;
}
export interface NewsItem {
  id: Id;
  week: Week;
  headline: string;
  eventId: Id;
  importance: number;
  outlet: string;
}

export interface LightMk {
  id: Id;
  name: string;
  gender: 'm' | 'f';
  partyId: Id;
  slot: number;
}

export interface CandidacyEntry {
  characterId: Id;
  kind: 'central_committee' | 'branch_chair' | 'primaries' | 'leader_list';
  partyId: Id;
  week: Week;
}

export interface GameState {
  schemaVersion: number;
  meta: {
    createdAt: string;
    difficulty: Difficulty;
    lawVersionId: string;
    startDateISO: string;
    scenarioId: 'fictional' | 'israel2026';
  };
  rng: { seed: number; cursors: Record<string, number> };
  clock: {
    week: Week;
    dateISO: string;
    electionWeek: Week;
    primariesWeek: Record<Id, Week>;
    electionAnnounced?: boolean;
  };
  playerId: Id;
  characters: Record<Id, Character>;
  lightMks: Record<Id, LightMk>;
  parties: Record<Id, Party>;
  camps: Record<Id, Camp>;
  relations: Record<string, Relation>;
  memories: Record<Id, Memory>;
  favors: Record<Id, Favor>;
  promises: Record<Id, PromiseRecord>;
  quotes: Record<Id, Quote>;
  segments: Record<SegmentId, VoterSegment>;
  polls: Poll[];
  elections: Record<Id, ElectionRecord>;
  candidacies: CandidacyEntry[];
  activeEvents: Record<Id, ActiveEvent>;
  pendingDecisions: Record<Id, PendingDecision>;
  eventCooldowns: Record<string, Week>;
  news: NewsItem[];
  log: GameEvent[];
  flags: Record<string, boolean | number | string>;
  pollsters: Array<{ id: string; name: string; houseEffect: Record<Id, number> }>;
  outlets: Array<{ id: string; name: string; axis: Axis; lean: number }>;
  done: boolean;
}
