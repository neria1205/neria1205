import { z } from 'zod';
import packRaw from './data/pack_israel2026.json';
import loyaltyIsraelRaw from './data/loyalty_israel2026.json';
import type { CharacterContent, LoyaltyContent, PartyContent, ScenarioContent } from './schemas';
import { loyaltySchema } from './schemas';

export type ScenarioId = 'fictional' | 'israel2026';
export interface Pack {
  id: ScenarioId;
  parties: PartyContent[];
  characters: CharacterContent[];
  loyalty: LoyaltyContent;
  memberMix: Record<string, Partial<Record<string, number>>>;
  generated: Record<string, { mks: number; chairs: number }>;
  poolSize: Record<string, number>;
  /** Primaries party whose branch chair in the player's city is a fixed key character. */
  mainKey: string;
  /** Parties that host the young activists in the player's city. */
  youngKeys: string[];
}

const mech = z.record(
  z.string(),
  z.object({
    type: z.enum(['primaries', 'leader', 'sectoral_council', 'new']),
    closed: z.boolean(),
    members: z.number(),
    treasury: z.number(),
    brand: z.number(),
    listRules: z.any(),
    camps: z.array(z.object({ key: z.string(), name: z.string(), leader: z.string() })),
    surplusPartner: z.string().nullable().optional(),
    memberMix: z.record(z.string(), z.number()),
    generated: z.object({ mks: z.number(), chairs: z.number() }),
    pool: z.number(),
  }),
);

/** Four-axis game ideology derived from the seven scenario axes (D-031, generic game assumption). */
const clamp = (v: number): number => Math.max(-100, Math.min(100, Math.round(v)));
export const gameIdeology = (i: Record<string, number>): PartyContent['ideology'] => ({
  security: clamp(i['security'] ?? 0),
  economy: clamp(i['economy'] ?? 0),
  religionState: clamp(i['religion'] ?? 0),
  judiciary: clamp((i['diplomatic'] ?? 0) * 0.8),
});

export function buildIsraelPack(
  sc: ScenarioContent,
  base: { characters: CharacterContent[] },
): Pack {
  const m = mech.parse((packRaw as { parties: unknown }).parties);
  const parties: PartyContent[] = [];
  const characters: CharacterContent[] = [];
  const memberMix: Pack['memberMix'] = {};
  const generated: Pack['generated'] = {};
  const poolSize: Pack['poolSize'] = {};
  for (const p of sc.parties) {
    const x = m[p.key];
    if (!x) throw new Error(`pack mechanics missing for ${p.key}`);
    const leaderKey = `leader_${p.key}`;
    parties.push({
      key: p.key,
      name: p.name,
      shortName: p.shortName,
      color: p.color,
      ballotLetters: '',
      type: x.type,
      closed: x.closed,
      ideology: gameIdeology(p.ideology),
      members: x.members,
      seatTarget: p.seats26,
      ...(x.surplusPartner ? { surplusPartner: x.surplusPartner } : {}),
      leader: leaderKey,
      treasury: x.treasury,
      brand: x.brand,
      listRules: x.listRules,
      camps: x.camps,
    });
    // Real leaders get generic, non-factual game traits and no secrets (D-029).
    characters.push({
      key: leaderKey,
      name: p.leader.collective ? `${p.leader.name} (${p.shortName})` : p.leader.name,
      gender: p.leader.gender,
      age: 55,
      role: p.leader.role,
      party: p.key,
      traits: ['ambitious', 'strategic'],
      style: 'transactional',
      goal: 'keep_seat',
      secret: '',
      skill: 'negotiation',
    });
    memberMix[p.key] = x.memberMix;
    generated[p.key] = x.generated;
    if (x.pool) poolSize[p.key] = x.pool;
  }
  for (const c of base.characters)
    if (c.key === 'orit_sagi' || c.key === 'gadi_rosen' || c.key === 'alon_mizrahi')
      characters.push(c);
  const shalom = base.characters.find((c) => c.key === 'shalom_ohayon');
  if (shalom) {
    const { camp: _camp, ...rest } = shalom;
    void _camp;
    characters.push({ ...rest, party: 'likud' });
  }
  const main = packRaw as { mainKey: string; youngKeys: string[] };
  return {
    id: 'israel2026',
    parties,
    characters,
    loyalty: loyaltySchema.parse(loyaltyIsraelRaw),
    memberMix,
    generated,
    poolSize,
    mainKey: main.mainKey,
    youngKeys: main.youngKeys,
  };
}
