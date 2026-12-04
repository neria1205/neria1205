import { z } from 'zod';

const axes = z.object({
  security: z.number(),
  economy: z.number(),
  religionState: z.number(),
  judiciary: z.number(),
});

export const segmentSchema = z.object({
  id: z.string(),
  label: z.string(),
  share: z.number().min(0).max(1),
  baseTurnout: z.number().min(0).max(1),
  ideology: axes,
  lead: z.enum(['security', 'economy', 'religionState', 'judiciary']),
});

const listRules = z.object({
  voteSeniorityWeeks: z.number(),
  runSeniorityWeeks: z.number(),
  votesPerMember: z.number(),
  primariesTurnout: z.number(),
  reservedSlots: z.array(
    z.object({
      slot: z.number(),
      kind: z.enum(['leader_pick', 'young', 'woman', 'region']),
      region: z.string().optional(),
    }),
  ),
  candidacyFee: z.number(),
  spendingCap: z.number(),
  donationCapPerDonor: z.number(),
});

export const partySchema = z.object({
  key: z.string(),
  name: z.string(),
  shortName: z.string(),
  color: z.string(),
  ballotLetters: z.string(),
  type: z.enum(['primaries', 'leader', 'sectoral_council', 'new']),
  closed: z.boolean(),
  ideology: axes,
  members: z.number(),
  seatTarget: z.number(),
  surplusPartner: z.string().optional(),
  leader: z.string(),
  treasury: z.number(),
  brand: z.number(),
  listRules,
  camps: z.array(z.object({ key: z.string(), name: z.string(), leader: z.string() })),
});

export const characterSchema = z.object({
  key: z.string(),
  name: z.string(),
  gender: z.enum(['m', 'f']),
  age: z.number(),
  role: z.string(),
  party: z.string().optional(),
  camp: z.string().optional(),
  traits: z.array(z.string()),
  style: z.enum(['loyal', 'transactional', 'ideological']),
  goal: z.string(),
  slot: z.number().optional(),
  secret: z.string(),
  skill: z.string(),
  playerCity: z.boolean().optional(),
  branchChair: z.boolean().optional(),
  mirror: z.boolean().optional(),
});

const nameGroup = z.object({
  m: z.array(z.string()),
  f: z.array(z.string()),
  last: z.array(z.string()),
});
export const namesSchema = z.object({
  groups: z.record(z.string(), nameGroup),
  segmentGroup: z.record(z.string(), z.string()),
});

export const citySchema = z.object({
  id: z.string(),
  name: z.string(),
  region: z.string(),
  mix: z.record(z.string(), z.number()),
});

const fnCall = z.object({ fn: z.string(), args: z.record(z.string(), z.unknown()).default({}) });
const optionSchema = z.object({
  id: z.string(),
  label: z.string(),
  cost: z.record(z.string(), z.number()).optional(),
  effects: z.array(fnCall).optional(),
  chance: z.object({ base: z.number(), skill: z.string(), w: z.number() }).optional(),
  onSuccess: z.array(fnCall).optional(),
  onFailure: z.array(fnCall).optional(),
});
export const eventSchema = z.object({
  id: z.string(),
  category: z.enum(['political', 'media', 'personal', 'national', 'legal']),
  weight: z.number(),
  cooldownWeeks: z.number(),
  blocking: z.boolean(),
  conditions: z.array(fnCall),
  title: z.string(),
  body: z.string(),
  options: z.array(optionSchema).min(1),
  headlines: z.array(z.string()).min(1),
  bind: z.record(z.string(), fnCall).optional(),
});

export const headlinesSchema = z.record(z.string(), z.array(z.string()).min(1));

export type SegmentContent = z.infer<typeof segmentSchema>;
export type PartyContent = z.infer<typeof partySchema>;
export type CharacterContent = z.infer<typeof characterSchema>;
export type NamesContent = z.infer<typeof namesSchema>;
export type CityContent = z.infer<typeof citySchema>;
export type EventTemplate = z.infer<typeof eventSchema>;
export type FnCall = z.infer<typeof fnCall>;

export const loyaltySchema = z.record(z.string(), z.record(z.string(), z.number()));
export type LoyaltyContent = z.infer<typeof loyaltySchema>;

const axis100 = z.number().min(-100).max(100);
export const scenarioSchema = z.object({
  id: z.string(),
  nameHe: z.string(),
  source: z.string(),
  verified: z.boolean(),
  axes: z.array(z.string()),
  parties: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      shortName: z.string(),
      color: z.string(),
      leader: z.object({
        name: z.string(),
        role: z.string(),
        gender: z.enum(['m', 'f']),
        collective: z.boolean(),
      }),
      kind: z.enum(['party', 'joint_list', 'faction']),
      bloc: z.string(),
      seats26: z.number().int().min(0),
      ideology: z.record(z.string(), axis100),
      coreSegments: z.array(z.string()),
      partners: z.array(z.string()),
      rivals: z.array(z.string()),
    }),
  ),
  historical: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      note: z.string(),
      foundedYear: z.number().nullable(),
      endedYear: z.number().nullable(),
    }),
  ),
  notes: z.array(z.string()),
});
export type ScenarioContent = z.infer<typeof scenarioSchema>;

export const coalitionDataSchema = z.object({
  axes: z.array(z.string()),
  portfolios: z.array(
    z.object({
      id: z.string(),
      nameHe: z.string(),
      weight: z.number(),
      axes: z.record(z.string(), z.number()),
      segments: z.array(z.string()),
    }),
  ),
  guidelines: z.array(
    z.object({ id: z.string(), nameHe: z.string(), axes: z.record(z.string(), z.number()) }),
  ),
});
export type CoalitionData = z.infer<typeof coalitionDataSchema>;
