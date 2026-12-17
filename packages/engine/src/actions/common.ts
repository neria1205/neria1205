import { ARCHETYPES, AXES, BALANCE, SKILLS } from '../rules/balance';
import { ageAtWeek } from '../core/clock';
import type { Ctx, Effect } from '../core/ctx';
import type {
  ActionId,
  Axis,
  Character,
  Explained,
  GameState,
  Id,
  Party,
  SegmentId,
  SkillId,
} from '../core/types';
import { getRel, relScore } from '../systems/relations';
import type { Stream } from '../core/rng';

export type Tier = 'great' | 'success' | 'partial' | 'fail';
export interface RollResult {
  u: number;
  tier: Tier;
  glitch: boolean;
}
export interface Params {
  targetId?: Id;
  viaId?: Id;
  partyId?: Id;
  axis?: Axis;
  stance?: number;
  commitment?: number;
  kind?: string;
  offer?: string;
  favorId?: Id;
  ask?: string;
  pcSpend?: number;
}
export type Availability = { ok: true } | { ok: false; reasonHe: string };

export interface Outcome {
  type: string;
  actors: Id[];
  payload: Record<string, unknown>;
  effects: Effect[];
  visibility?: 'public' | 'player' | 'hidden';
  summaryHe: string;
  extra?: (ctx: Ctx) => void;
}

export interface ActionDef {
  id: ActionId;
  labelHe: string;
  descriptionHe: string;
  category: 'party' | 'people' | 'media' | 'resources' | 'campaign' | 'rest';
  needsTarget?: 'character' | 'party' | 'intro' | 'stance' | 'candidacy' | 'favor';
  cost(
    s: GameState,
    p: Params,
  ): {
    tu: number;
    energy: number;
    money?: number;
    campaignFunds?: number;
    politicalCapital?: number;
  };
  available(s: GameState, p: Params): Availability;
  chance(s: GameState, p: Params): Explained<number>;
  noRoll?: boolean;
  resolve(ctx: Ctx, p: Params, roll: RollResult): Outcome;
}

export const ok: Availability = { ok: true };
export const no = (reasonHe: string): Availability => ({ ok: false, reasonHe });

export function player(s: GameState): Character {
  const c = s.characters[s.playerId];
  if (!c) throw new Error('player missing');
  return c;
}

export function playerParty(s: GameState): Party | undefined {
  const p = player(s);
  return p.partyId ? s.parties[p.partyId] : undefined;
}

export function memberSince(s: GameState, c: Character): number | undefined {
  const pos = c.positions.filter(
    (x) =>
      (x.kind === 'member' || x.kind === 'branch_activist') &&
      x.partyId === c.partyId &&
      x.toWeek === undefined,
  );
  if (!pos.length) return undefined;
  return Math.min(...pos.map((x) => x.fromWeek));
}
export function seniority(s: GameState, c: Character): number {
  const f = memberSince(s, c);
  return f === undefined ? 0 : s.clock.week - f;
}

export function hasPosition(c: Character, kind: Character['positions'][number]['kind']): boolean {
  return c.positions.some((p) => p.kind === kind && p.toWeek === undefined);
}

export function ageOf(s: GameState, c: Character): number {
  return ageAtWeek(c.birthWeek, s.clock.week);
}

export function traitBonus(
  c: Character,
  id: ActionId,
  target?: Character,
): { label: string; delta: number }[] {
  const out: { label: string; delta: number }[] = [];
  const has = (t: string): boolean => (c.traits as string[]).includes(t);
  if (has('charismatic') && ['meet', 'interview', 'recruit_activists'].includes(id))
    out.push({ label: 'כריזמטי', delta: 0.08 });
  if (has('compromiser') && ['request_intro', 'ask_endorsement'].includes(id))
    out.push({ label: 'פשרן', delta: 0.08 });
  if (has('stubborn') && ['request_intro', 'ask_endorsement'].includes(id))
    out.push({ label: 'עקשן', delta: -0.1 });
  if (has('opportunist') && target?.loyaltyStyle === 'transactional')
    out.push({ label: 'אופורטוניסט', delta: 0.1 });
  if (
    has('pragmatic') &&
    target?.loyaltyStyle === 'transactional' &&
    ['ask_endorsement', 'request_intro'].includes(id)
  )
    out.push({ label: 'פרגמטי', delta: 0.05 });
  if (has('communicator') && ['social_post', 'interview'].includes(id))
    out.push({ label: 'תקשורתי', delta: 0.05 });
  return out;
}

export function computeChance(s: GameState, id: ActionId, p: Params): Explained<number> {
  const c = player(s);
  const cb = BALANCE.chanceBase[id];
  const bd: Explained<number>['breakdown'] = [];
  if (!cb) return { value: 1, breakdown: [{ label: 'פעולה ודאית', delta: 1 }] };
  let v = cb.b;
  bd.push({ label: 'בסיס', delta: Math.round(cb.b * 100) });
  for (const sk of SKILLS) {
    const w = cb.w[sk as SkillId];
    if (w) {
      const d = (w * ((c.skills[sk] ?? 50) - 50)) / 50;
      v += d;
      bd.push({ label: `כישור ${sk}`, delta: Math.round(d * 100) });
    }
  }
  const tgt = p.targetId ? s.characters[p.targetId] : undefined;
  if (cb.r && tgt) {
    const d = (cb.r * relScore(s, tgt.id, c.id)) / 100;
    v += d;
    bd.push({ label: `יחסים עם ${tgt.name}`, delta: Math.round(d * 100) });
  }
  for (const t of traitBonus(c, id, tgt)) {
    v += t.delta;
    bd.push({ label: t.label, delta: Math.round(t.delta * 100) });
  }
  const diff = BALANCE.difficultyBonus[s.meta.difficulty] ?? 0;
  if (diff) {
    v += diff;
    bd.push({ label: 'קושי', delta: Math.round(diff * 100) });
  }
  if (c.resources.energy < BALANCE.energy.low) {
    v -= BALANCE.energy.lowChancePenalty;
    bd.push({ label: 'עייפות', delta: -10 });
  }
  if (
    c.archetype === 'elite_unit' &&
    s.clock.week < 52 &&
    ['branch_activity', 'recruit_members', 'recruit_activists', 'run_for_office'].includes(id)
  ) {
    v -= 0.1;
    bd.push({ label: 'חיסרון יוצא יחידה', delta: -10 });
  }
  const value = Math.max(BALANCE.outcome.pMin, Math.min(BALANCE.outcome.pMax, v));
  return { value, breakdown: bd };
}

export function rollTier(P: number, u: number, risky: boolean): RollResult {
  const o = BALANCE.outcome;
  let tier: Tier;
  if (u < o.greatFactor * P) tier = 'great';
  else if (u < P) tier = 'success';
  else if (u < P + o.partialMargin) tier = 'partial';
  else tier = 'fail';
  const glitch = risky && u > o.glitchRoll && (tier === 'fail' || tier === 'partial');
  return { u, tier, glitch };
}

export function tierMult(t: Tier): number {
  return BALANCE.recruit.tier[
    t === 'great' ? 'great' : t === 'success' ? 'success' : t === 'partial' ? 'partial' : 'fail'
  ];
}

export function chanceLabel(P: number, info: number): string {
  const width = Math.max(0, 20 - info * 7);
  const lo = Math.max(0, Math.round((P * 100 - width / 2) / 5) * 5);
  const hi = Math.min(100, lo + Math.max(5, Math.round(width / 5) * 5));
  const word =
    P >= 0.75 ? 'סיכוי גבוה' : P >= 0.55 ? 'סיכוי טוב' : P >= 0.35 ? 'סיכוי בינוני' : 'סיכוי נמוך';
  return info >= 3 ? `${word} (${Math.round(P * 100)}%)` : `${word} (${lo}–${hi}%)`;
}

export function partySegments(s: GameState, party?: Party): SegmentId[] {
  if (!party) return Object.keys(s.segments) as SegmentId[];
  const segs = (Object.keys(party.memberMix) as SegmentId[]).filter(
    (k) => (party.memberMix[k] ?? 0) > 0,
  );
  return segs.length ? segs : (Object.keys(s.segments) as SegmentId[]);
}

export function homeCityMix(
  s: GameState,
  cityMix: Record<string, number> | undefined,
): SegmentId[] {
  return cityMix ? (Object.keys(cityMix) as SegmentId[]) : (Object.keys(s.segments) as SegmentId[]);
}

export { AXES, ARCHETYPES, getRel };
export type { Stream };
