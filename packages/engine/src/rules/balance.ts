import type {
  ActionId,
  ArchetypeId,
  Axis,
  MemoryKind,
  SegmentId,
  SkillId,
  TraitId,
} from '../core/types';

/** Every balance number lives here. Values not given by SPEC are tagged D-xxx (docs/DECISIONS.md). */
export const BALANCE = {
  startDateISO: '2027-01-03',
  electionWeek: 96,
  electionEligible: 7_000_000,
  playerStartAge: 21,
  playerBaseSkill: 35,
  playerFreePoints: 20,
  earlyElectionHazard: 0.0034, // D-026 weekly hazard while eligible (target 10%-20% of seeds)
  earlyElectionLeadWeeks: 13, // D-010 gameplay stand-in; legal value is TODO_VERIFY
  electionCampaignWeeks: 12,
  centralCommitteeWeek: 30,
  branchChairWeek: 52,
  primariesLeadWeeks: 16, // D-011 primaries happen this many weeks before the election
  primariesRegOpenBefore: 8,
  primariesRegCloseBefore: 4,
  centralSeniorityWeeks: 12,
  centralMinPC: 6,
  centralSeats: 20, // D-012
  tu: {
    base: 10,
    full: 4,
    part: 2,
    fatigueMid: 1,
    fatigueLow: 3,
    staff: 2,
    min: 3,
    max: 14,
    staffCostMonthly: 3000,
  },
  energy: {
    weekly: 20,
    rest: 15,
    low: 25,
    mid: 40,
    lowChancePenalty: 0.1,
    burnoutChance: 0.05,
    max: 100,
  },
  income: { full: 3200, part: 1500, none: 0, livingWeekly: 700 }, // D-013
  difficultyBonus: { easy: 0.1, normal: 0, hard: -0.05, simulation: -0.1 } as Record<
    string,
    number
  >,
  outcome: { greatFactor: 0.2, partialMargin: 0.15, glitchRoll: 0.97, pMin: 0.05, pMax: 0.95 },
  recognitionDecay: 0.01,
  favorabilityDecay: 0.02, // D-014 per week toward 0
  memberDecayMonthly: 0.02,
  memberDecayNeglect: 0.05,
  neglectWeeks: 6,
  recruitedVoteProb: 0.75,
  recruitedVoteProbSwitched: 0.55,
  recruit: {
    base: 4,
    org: 0.12,
    act: 0.5,
    actExp: 0.7,
    saturationShare: 0.05,
    tier: { great: 1.5, success: 1, partial: 0.5, fail: 0 },
  },
  viral: { base: 0.03, media: 1 / 1000, controversy: 0.04 },
  stanceK: 6,
  inconsistencyGap: 40,
  accessMkPC: 15,
  accessLeaderPC: 35,
  actions: {
    join_party: { tu: 1, energy: 0, money: 100 },
    branch_activity: { tu: 2, energy: 10 },
    meet: { tu: 1, energy: 5 },
    request_intro: { tu: 1, energy: 3 },
    recruit_members: { tu: 3, energy: 15, moneyPer: 50 },
    recruit_activists: { tu: 2, energy: 10 },
    fundraise: { tu: 2, energy: 10 },
    social_post: { tu: 1, energy: 5 },
    interview: { tu: 2, energy: 10 },
    take_stance: { tu: 1, energy: 5 },
    ask_endorsement: { tu: 1, energy: 5, pc: 2 },
    do_favor: { tu: 2, energy: 10, money: 500 },
    call_in_favor: { tu: 1, energy: 3 },
    investigate: { tu: 2, energy: 5, money: 1500 },
    run_for_office: { tu: 1, energy: 5 },
    rest: { tu: 2, energy: 0 },
    canvass: { tu: 2, energy: 10 },
  } as Record<
    ActionId,
    { tu: number; energy: number; money?: number; pc?: number; moneyPer?: number }
  >,
  chanceBase: {
    branch_activity: {
      b: 0.75,
      w: { organizing: 0.15 } as Partial<Record<SkillId, number>>,
      r: 0.05,
    },
    meet: { b: 0.6, w: { rhetoric: 0.15 }, r: 0.2 },
    request_intro: { b: 0.55, w: { negotiation: 0.15 }, r: 0.2 },
    recruit_members: { b: 0.55, w: { organizing: 0.2 }, r: 0 },
    recruit_activists: { b: 0.55, w: { organizing: 0.15, rhetoric: 0.1 }, r: 0 },
    fundraise: { b: 0.5, w: { fundraising: 0.25 }, r: 0 },
    social_post: { b: 0.5, w: { media: 0.2 }, r: 0 },
    interview: { b: 0.45, w: { media: 0.25 }, r: 0 },
    take_stance: { b: 0.6, w: { rhetoric: 0.15 }, r: 0 },
    do_favor: { b: 0.65, w: { organizing: 0.1 }, r: 0.2 },
    investigate: { b: 0.6, w: { policy: 0.1 }, r: 0 },
    canvass: { b: 0.55, w: { organizing: 0.15 }, r: 0 },
  } as Record<string, { b: number; w: Partial<Record<SkillId, number>>; r: number }>,
  risky: { social_post: true, interview: true, take_stance: false } as Record<string, boolean>,
  effects: {
    branchActivityRel: [2, 4], // relations with branch members (count)
    branchActivityPC: { great: 3, success: 2, partial: 1, fail: 0 },
    meetInfo: { great: 1, success: 1, partial: 0, fail: 0 },
    meetAffinity: 6,
    fundraiseBase: 3000,
    fundraiseSkill: 80,
    activistsBase: 1,
    interviewRecognition: { great: 12, success: 8, partial: 4, fail: 1 },
    socialRecognition: { great: 5, success: 3, partial: 1, fail: 0 },
    glitchFav: [5, 15],
    investigateInfo: { great: 2, success: 1, partial: 1, fail: 0 },
    canvassMob: 0.02,
    canvassPC: 1,
    favorTrustGain: 6,
  },
  npcDecision: {
    threshold: 0.35,
    noise: 0.05,
    weights: {
      loyal: { r: 0.55, a: 0.2, p: 0.15, o: 0.15 },
      transactional: { r: 0.25, a: 0.1, p: 0.35, o: 0.45 },
      ideological: { r: 0.25, a: 0.55, p: 0.1, o: 0.15 },
    } as Record<string, { r: number; a: number; p: number; o: number }>,
    costRivalCamp: 0.3,
    costOwnGoal: 0.4,
    favorWeight: 0.15,
    rivalryWeight: 0.2,
    offer: { mutual: 0.3, role: 0.5, donation: 0.3 },
  },
  npcAi: {
    temperature: 0.3,
    strength: 0.6,
    actions: [
      'recruit',
      'media',
      'court_ally',
      'attack_rival',
      'support_leader',
      'shift_camp',
      'idle',
    ] as const,
  },
  relation: {
    trust: 0.35,
    affinity: 0.25,
    respect: 0.2,
    memory: 0.2,
    rivalry: -0.3,
    fear: 0.1,
    archiveBelow: 1,
  },
  memoryTable: {
    kept_promise: { weight: 25, half: 78, spread: 0 },
    broke_promise: { weight: -45, half: 156, spread: -10 },
    helped: { weight: 10, half: 52, spread: 0 },
    endorsed_rival: { weight: -20, half: 52, spread: 0 },
    attacked_publicly: { weight: -40, half: 104, spread: -5 },
    saved_in_crisis: { weight: 50, half: 260, spread: 0 },
    refused_favor: { weight: -15, half: 52, spread: 0 },
    joined_camp: { weight: 15, half: 52, spread: 0 },
    left_camp: { weight: -35, half: 104, spread: -10 },
    betrayed: { weight: -45, half: 156, spread: -10 },
    leaked_on: { weight: -30, half: 104, spread: 0 },
  } as Record<MemoryKind, { weight: number; half: number; spread: number }>,
  party: {
    cohesionTarget: 60,
    cohesionPull: 0.02,
    rivalryDrag: 0.05,
    leadershipChallengeBelow: 30,
    splitThreatBelow: 15,
    membersGrowthPrePrimaries: 0.01,
    membersGrowthWeeks: 12,
  },
  primaries: {
    tau: 0.08,
    endorseLeader: 0.1,
    endorseMk: 0.04,
    endorseMayor: 0.03,
    endorseCap: 0.2,
    scandalHalfLife: 12,
    camp: 0.6,
    noise: 0.04,
    slateProb: 0.6,
    incumbentMk: 1,
    incumbentChair: 0.5,
    poolSize: { metzuda: 60, maagal: 30, shorashim: 24 } as Record<string, number>,
    forecastBase: 8,
    forecastPerInfo: 2,
    forecastStrategic: 2,
    camBonus: 0.05, // D-015 campBonus added to A for candidates of the voter's camp bloc
  },
  voting: {
    beta: 3,
    gamma: 1,
    leader: 0.8,
    list: 0.3,
    momentumDecay: 0.1,
    epsilonPhi: 0.8,
    epsilonSigma: 0.03,
    turnoutMob: 0.15,
    turnoutAnti: 0.1,
    turnoutMin: 0.25,
    turnoutMax: 0.95,
    campSpendUnit: 50000,
    campLog: 0.25,
    invalidShare: 0.008,
  },
  polls: {
    sampleMin: 500,
    sampleMax: 800,
    houseMax: 1.5,
    monthlyUntilWeeks: 12,
    campaignPerWeekMin: 2,
    campaignPerWeekMax: 3,
    internalCost: 4000,
  },
  events: { poissonMean: 0.6, breakPromiseBoost: 3, boostWeeks: 8 },
  news: { headlinesPerWeek: 5 },
  save: { autoSlots: 3, manualSlots: 5, logLimit: 5000 },
} as const;

export interface ArchetypeDef {
  id: ArchetypeId;
  nameHe: string;
  skills: Partial<Record<SkillId, number>>;
  activists: number;
  money: number;
  politicalCapital: number;
  recognitionAll: number;
  recognitionHome: number;
  employment: 'full' | 'part' | 'none';
  advantageHe: string;
  disadvantageHe: string;
  label?: string;
}

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = {
  student_chair: {
    id: 'student_chair',
    nameHe: 'יו"ר אגודת סטודנטים',
    skills: { organizing: 20, rhetoric: 10 },
    activists: 12,
    money: 8000,
    politicalCapital: 5,
    recognitionAll: 1,
    recognitionHome: 0,
    employment: 'part',
    advantageHe: '+25% לגיוס פעילים ומתפקדים צעירים',
    disadvantageHe: 'תווית "עסקן": −10 לכבוד ההתחלתי מבכירים',
    label: 'עסקן',
  },
  elite_unit: {
    id: 'elite_unit',
    nameHe: 'יוצא יחידה מובחרת',
    skills: { policy: 15, rhetoric: 10 },
    activists: 3,
    money: 20000,
    politicalCapital: 5,
    recognitionAll: 1,
    recognitionHome: 0,
    employment: 'part',
    advantageHe: '+10 אהדה בפלחים שמציבים ביטחון גבוה',
    disadvantageHe: '−10% לפעולות מפלגתיות בשנה הראשונה',
  },
  ex_journalist: {
    id: 'ex_journalist',
    nameHe: 'עיתונאי לשעבר',
    skills: { media: 25, rhetoric: 10 },
    activists: 0,
    money: 12000,
    politicalCapital: 5,
    recognitionAll: 6,
    recognitionHome: 0,
    employment: 'part',
    advantageHe: 'ראיונות זמינים מההתחלה',
    disadvantageHe: '−15 אמון התחלתי מפוליטיקאים',
  },
  political_prince: {
    id: 'political_prince',
    nameHe: 'נסיך פוליטי',
    skills: { negotiation: 15, fundraising: 10 },
    activists: 0,
    money: 60000,
    politicalCapital: 10,
    recognitionAll: 1,
    recognitionHome: 0,
    employment: 'none',
    advantageHe: 'קשרים משפחתיים פתוחים (3 בכירים)',
    disadvantageHe: 'תווית "נפוטיזם": −10 אהדה בקרב אנטי-ממסדיים',
    label: 'נפוטיזם',
  },
  academic: {
    id: 'academic',
    nameHe: 'אקדמאי או מומחה',
    skills: { policy: 25, negotiation: 5 },
    activists: 0,
    money: 15000,
    politicalCapital: 5,
    recognitionAll: 1,
    recognitionHome: 0,
    employment: 'part',
    advantageHe: '+15 כבוד מכל הדמויות',
    disadvantageHe: '−20% לגיוס פעילים',
  },
  local_activist: {
    id: 'local_activist',
    nameHe: 'פעיל חברתי או מוניציפלי',
    skills: { organizing: 15, fundraising: 5 },
    activists: 8,
    money: 10000,
    politicalCapital: 5,
    recognitionAll: 1,
    recognitionHome: 15,
    employment: 'part',
    advantageHe: 'בסיס מקומי נאמן',
    disadvantageHe: 'היכרות מחוץ לעיר עולה ב-30% פחות',
  },
};

export interface TraitDef {
  id: TraitId;
  nameHe: string;
  descHe: string;
}
export const TRAITS: Record<TraitId, TraitDef> = {
  charismatic: {
    id: 'charismatic',
    nameHe: 'כריזמטי',
    descHe: '+0.08 לפגישות, ראיונות וגיוס פעילים',
  },
  strategic: {
    id: 'strategic',
    nameHe: 'אסטרטגי',
    descHe: 'מידע 1 על כל דמות במפלגה; תחזית פריימריז מדויקת יותר',
  },
  statesmanlike: { id: 'statesmanlike', nameHe: 'ממלכתי', descHe: 'תקלות ×0.6, ויראליות ×0.7' },
  ideological: {
    id: 'ideological',
    nameHe: 'אידיאולוגי',
    descHe: '+30% אהדה מהצהרת עמדה, קנס סתירה כפול',
  },
  pragmatic: {
    id: 'pragmatic',
    nameHe: 'פרגמטי',
    descHe: 'קנס סתירה ×0.5; +0.05 לבקשות מדמויות עסקיות',
  },
  ambitious: {
    id: 'ambitious',
    nameHe: 'שאפתן',
    descHe: '+1 שעת פעולה בשבוע; יריבות מתפתחת מהר יותר',
  },
  suspicious: { id: 'suspicious', nameHe: 'חשדן', descHe: 'מזהה איומי בגידה; −10 חיבה התחלתית' },
  compromiser: {
    id: 'compromiser',
    nameHe: 'פשרן',
    descHe: '+0.08 למשא ומתן; סתירות קטנות נסלחות',
  },
  stubborn: { id: 'stubborn', nameHe: 'עקשן', descHe: 'אמון מהבטחות שקוימו ×1.5; −10% למשא ומתן' },
  communicator: { id: 'communicator', nameHe: 'תקשורתי', descHe: '+25% היכרות מכל פעולת תקשורת' },
  introvert: {
    id: 'introvert',
    nameHe: 'מופנם',
    descHe: '+5 אנרגיה שבועית; פעולות קהל עולות +3 אנרגיה',
  },
  opportunist: {
    id: 'opportunist',
    nameHe: 'אופורטוניסט',
    descHe: '+0.10 עם דמויות עסקיות; פחות אמון מאידיאולוגיות',
  },
};

export const AXES: Axis[] = ['security', 'economy', 'religionState', 'judiciary'];
export const SKILLS: SkillId[] = [
  'rhetoric',
  'organizing',
  'negotiation',
  'policy',
  'media',
  'fundraising',
];
export const SKILL_HE: Record<SkillId, string> = {
  rhetoric: 'רטוריקה',
  organizing: 'ארגון',
  negotiation: 'משא ומתן',
  policy: 'מדיניות',
  media: 'תקשורת',
  fundraising: 'גיוס כספים',
};
export const AXIS_HE: Record<Axis, string> = {
  security: 'ביטחון',
  economy: 'כלכלה',
  religionState: 'דת ומדינה',
  judiciary: 'מערכת משפט',
};
export type { SegmentId };
