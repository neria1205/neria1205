import { AXES, BALANCE } from '../rules/balance';
import type { Character, GameState, Id, Party, SegmentId, VoterSegment } from '../core/types';

const SEG_IDS = (s: GameState): SegmentId[] => Object.keys(s.segments).sort() as SegmentId[];
const parties = (s: GameState): Party[] =>
  Object.values(s.parties).sort((a, b) => (a.id < b.id ? -1 : 1));

function pull(c: Character | undefined, seg: SegmentId): number {
  if (!c) return 0;
  return (
    ((c.publicImage.recognition[seg] ?? 0) / 100) * ((c.publicImage.favorability[seg] ?? 0) / 100)
  );
}

export function listPull(s: GameState, party: Party, seg: SegmentId): number {
  const slots = Object.values(s.characters).filter(
    (c) =>
      c.partyId === party.id &&
      c.positions.some(
        (p) => p.kind === 'mk' && (p.listSlot ?? 99) >= 2 && (p.listSlot ?? 99) <= 10,
      ),
  );
  if (slots.length === 0) return 0.01;
  return slots.reduce((a, c) => a + pull(c, seg), 0) / slots.length;
}

export function utility(s: GameState, seg: VoterSegment, p: Party): number {
  const { beta, gamma, leader, list } = BALANCE.voting;
  let dist = 0;
  for (const a of AXES) dist += seg.salience[a] * (Math.abs(seg.ideology[a] - p.ideology[a]) / 100);
  const camp =
    BALANCE.voting.campLog *
    Math.log(1 + (seg.spend[p.id] ?? 0) / (BALANCE.voting.campSpendUnit * seg.share * 100));
  return (
    -beta * dist +
    gamma * (seg.partyLoyalty[p.id] ?? 0) +
    leader * pull(s.characters[p.leaderId], seg.id) +
    list * listPull(s, p, seg.id) +
    camp +
    p.momentum +
    p.epsilon
  );
}

export function segmentShares(s: GameState, seg: VoterSegment): Record<Id, number> {
  const ps = parties(s);
  const us = ps.map((p) => utility(s, seg, p));
  const mx = Math.max(...us);
  const ex = us.map((u) => Math.exp(u - mx));
  const tot = ex.reduce((a, b) => a + b, 0);
  const out: Record<Id, number> = {};
  ps.forEach((p, i) => (out[p.id] = (ex[i] as number) / tot));
  return out;
}

export function turnout(seg: VoterSegment): number {
  const v = BALANCE.voting;
  const t =
    seg.baseTurnout *
    (1 + v.turnoutMob * seg.mob - v.turnoutAnti * ((seg.mood.antiEstablishment - 50) / 50));
  return Math.max(v.turnoutMin, Math.min(v.turnoutMax, t));
}

/** Expected (noise-free) votes per party, fractional. */
export function trueVotes(s: GameState): Record<Id, number> {
  const out: Record<Id, number> = {};
  for (const p of parties(s)) out[p.id] = 0;
  for (const id of SEG_IDS(s)) {
    const seg = s.segments[id];
    const sh = segmentShares(s, seg);
    const base = BALANCE.electionEligible * seg.share * turnout(seg);
    for (const p of parties(s)) out[p.id] = (out[p.id] ?? 0) + base * (sh[p.id] ?? 0);
  }
  return out;
}

export function surplusPairs(s: GameState): Array<[Id, Id]> {
  const pairs: Array<[Id, Id]> = [];
  for (const p of parties(s)) {
    const q = p.surplusPartnerId;
    if (q && s.parties[q]?.surplusPartnerId === p.id && p.id < q) pairs.push([p.id, q]);
  }
  return pairs;
}

/** Weekly electorate update (mutates draft). */
export function electorateTick(s: GameState): void {
  const week = s.clock.week;
  const totalSpend: Record<SegmentId, number> = {} as Record<SegmentId, number>;
  for (const id of SEG_IDS(s)) {
    const seg = s.segments[id];
    const cv = s.flags[`canvass:${id}`];
    if (typeof cv === 'number') {
      seg.canvass += cv;
      delete s.flags[`canvass:${id}`];
    }
    let sum = 0;
    for (const k of Object.keys(seg.spend)) {
      seg.spend[k] = (seg.spend[k] ?? 0) * 0.75;
      sum += seg.spend[k] ?? 0;
    }
    totalSpend[id] = sum;
    seg.canvass *= 0.85;
    const spendTerm = 0.7 * (1 - Math.exp(-sum / (seg.share * 40_000_000)));
    seg.mob = Math.max(0, Math.min(1, 0.3 + spendTerm + seg.canvass));
    for (const m of ['economyAnxiety', 'securityAnxiety', 'antiEstablishment'] as const)
      seg.mood[m] += (50 - seg.mood[m]) * 0.05;
    // Salience follows anxiety.
    const base = { security: 0.2, economy: 0.2, religionState: 0.2, judiciary: 0.2 };
    const lead = AXES.find((a) => seg.salience[a] >= 0.4);
    if (lead) base[lead] = 0.4;
    const w: Record<string, number> = { ...base };
    w['security'] = (w['security'] as number) * (1 + (seg.mood.securityAnxiety - 50) / 200);
    w['economy'] = (w['economy'] as number) * (1 + (seg.mood.economyAnxiety - 50) / 200);
    const tot = AXES.reduce((a, x) => a + (w[x] as number), 0);
    for (const a of AXES) seg.salience[a] = (w[a] as number) / tot;
  }
  void week;
}

export function partyMomentumTick(s: GameState, normal: () => number): void {
  for (const p of parties(s)) {
    p.momentum *= 1 - BALANCE.voting.momentumDecay;
    p.momentum = Math.max(-0.5, Math.min(0.5, p.momentum));
    p.epsilon = BALANCE.voting.epsilonPhi * p.epsilon + normal() * BALANCE.voting.epsilonSigma;
  }
}
