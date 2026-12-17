import { BALANCE } from '../rules/balance';
import { hydrateLight } from '../world/generate';
import { getRel, memoryIndex, relScoreIdx } from './relations';
import type { Character, ElectionRecord, GameState, Id, Party, SegmentId } from '../core/types';
import type { Stream } from '../core/rng';

export interface Cand {
  id: Id;
  c: Character;
  light: boolean;
  incumbent: number;
  registeredPlayer: boolean;
}

const seg = (s: GameState): SegmentId[] => Object.keys(s.segments).sort() as SegmentId[];

export function candidatePool(s: GameState, party: Party): Cand[] {
  const out: Cand[] = [];
  const registeredNpc = new Set<Id>();
  for (const c of Object.values(s.characters)) {
    if (c.partyId !== party.id || !c.active) continue;
    if (c.isPlayer) continue;
    const isMk = c.positions.some((p) => p.kind === 'mk' && p.toWeek === undefined);
    const isChair = c.positions.some((p) => p.kind === 'branch_chair' && p.toWeek === undefined);
    const isLeader = c.id === party.leaderId;
    if (isLeader) continue;
    const aspires =
      c.goals.some((g) => g.kind === 'reach_slot' || g.kind === 'become_branch_chair') &&
      c.positions.some((p) => p.kind === 'branch_activist');
    if (isMk || isChair || aspires) {
      out.push({
        id: c.id,
        c,
        light: false,
        incumbent: isMk
          ? BALANCE.primaries.incumbentMk
          : isChair
            ? BALANCE.primaries.incumbentChair
            : 0,
        registeredPlayer: false,
      });
      registeredNpc.add(c.id);
    }
  }
  for (const l of Object.values(s.lightMks)) {
    if (l.partyId !== party.id) continue;
    const c = hydrateLight(s.rng.seed, l, party.ideology);
    out.push({
      id: l.id,
      c,
      light: true,
      incumbent: l.slot <= party.seatTarget ? 1 : 0,
      registeredPlayer: false,
    });
  }
  const pl = s.characters[s.playerId];
  if (
    pl &&
    pl.partyId === party.id &&
    s.candidacies.some(
      (x) => x.characterId === pl.id && x.kind === 'primaries' && x.partyId === party.id,
    )
  ) {
    out.push({ id: pl.id, c: pl, light: false, incumbent: 0, registeredPlayer: true });
  }
  out.sort((a, b) => (a.id < b.id ? -1 : 1));
  return out;
}

function alignCG(c: Character, g: SegmentId, s: GameState): number {
  const sg = s.segments[g];
  let d = 0;
  for (const a of ['security', 'economy', 'religionState', 'judiciary'] as const)
    d += Math.abs(c.ideology[a] - sg.ideology[a]);
  return 1 - d / 800;
}

export interface PrimariesCalc {
  votes: Record<Id, number>;
  turnoutMembers: number;
  slate: Record<Id, Id[]>;
}

function slateFor(s: GameState, party: Party, cands: Cand[], K: number): Record<Id, Id[]> {
  const slate: Record<Id, Id[]> = {};
  for (const cid of party.campIds) {
    const camp = s.camps[cid];
    if (!camp) continue;
    const inCamp = cands.filter((x) => x.c.campId === camp.id);
    inCamp.sort((a, b) => b.incumbent - a.incumbent || (a.id < b.id ? -1 : 1));
    slate[cid] = inCamp.slice(0, K).map((x) => x.id);
  }
  return slate;
}

export function computePrimaries(s: GameState, party: Party, noise: Stream | null): PrimariesCalc {
  const rules = party.listRules;
  const K = rules.votesPerMember;
  const T = rules.primariesTurnout;
  const cands = candidatePool(s, party);
  const P = BALANCE.primaries;
  const segs = seg(s).filter((g) => (party.memberMix[g] ?? 0) > 0);

  // Blocs and recruits.
  const slate = slateFor(s, party, cands, K);
  let recruitedTotal = 0;
  for (const x of cands) recruitedTotal += x.c.resources.recruitedMembers;
  const switchedProb = (c: Character): number =>
    c.isPlayer && s.flags['switchedCamp']
      ? BALANCE.recruitedVoteProbSwitched
      : BALANCE.recruitedVoteProb;
  let leftover = 0;
  for (const x of cands) leftover += x.c.resources.recruitedMembers * (1 - switchedProb(x.c));
  const blocSize: Record<Id, number> = {};
  let blocTotal = 0;
  for (const cid of party.campIds) {
    const camp = s.camps[cid];
    if (!camp) continue;
    const b = Math.round(party.members * 0.15 * (camp.strength / 100));
    blocSize[cid] = b;
    blocTotal += b;
  }
  const free = Math.max(0, party.members - blocTotal - recruitedTotal) + leftover;

  const votes: Record<Id, number> = {};
  for (const x of cands) votes[x.id] = 0;
  let totalMix = 0;
  for (const g of segs) totalMix += party.memberMix[g] ?? 0;
  for (const g of segs) {
    const F = (free * (party.memberMix[g] ?? 0)) / (totalMix || 1);
    const A = cands.map((x) => {
      const c = x.c;
      const e = Math.min(P.endorseCap, c.endorsements ?? 0);
      const camp = c.campId && slate[c.campId]?.includes(x.id) ? P.camBonus : 0;
      return (
        0.4 * ((c.publicImage.recognition[g] ?? 0) / 100) +
        0.3 * (((c.publicImage.favorability[g] ?? 0) + 100) / 200) +
        0.15 * alignCG(c, g, s) +
        0.1 * x.incumbent +
        e -
        (c.scandal ?? 0) * Math.pow(0.5, 0) +
        camp
      );
    });
    const mx = Math.max(...A);
    const ex = A.map((a) => Math.exp((a - mx) / P.tau));
    const tot = ex.reduce((a, b) => a + b, 0);
    cands.forEach((x, i) => {
      const share = (ex[i] as number) / tot;
      const pc = Math.min(0.95, K * share);
      votes[x.id] = (votes[x.id] ?? 0) + F * T * pc;
    });
  }
  for (const x of cands)
    votes[x.id] = (votes[x.id] ?? 0) + x.c.resources.recruitedMembers * switchedProb(x.c);
  for (const cid of party.campIds) {
    for (const id of slate[cid] ?? [])
      votes[id] = (votes[id] ?? 0) + P.slateProb * (blocSize[cid] ?? 0) * T;
  }
  for (const id of Object.keys(votes)) {
    const v = votes[id] as number;
    votes[id] = Math.max(0, Math.round(noise ? v * (1 + noise.normal(0, P.noise)) : v));
  }
  return { votes, turnoutMembers: Math.round(party.members * T), slate };
}

function seniorityOf(c: Character): number {
  const p = c.positions.filter((x) => x.partyId).map((x) => x.fromWeek);
  return p.length ? Math.min(...p) : 0;
}

export function buildList(s: GameState, party: Party, votes: Record<Id, number>): Id[] {
  const cands = candidatePool(s, party);
  const byId = new Map(cands.map((x) => [x.id, x]));
  const order = Object.keys(votes).sort(
    (a, b) =>
      (votes[b] ?? 0) - (votes[a] ?? 0) ||
      seniorityOf(byId.get(a)!.c) - seniorityOf(byId.get(b)!.c) ||
      (a < b ? -1 : 1),
  );
  const total = order.length + 1;
  const list: Array<Id | undefined> = new Array(total).fill(undefined);
  list[0] = party.leaderId;
  const placed = new Set<Id>([party.leaderId]);
  const leader = s.characters[party.leaderId];
  for (const r of [...party.listRules.reservedSlots].sort((a, b) => a.slot - b.slot)) {
    if (r.slot - 1 >= total || list[r.slot - 1]) continue;
    let pick: Id | undefined;
    if (r.kind === 'leader_pick') {
      const free = order.filter((id) => !placed.has(id));
      const mi = memoryIndex(s);
      const sc = new Map(
        free.map((id) => [id, leader ? relScoreIdx(s, mi, party.leaderId, id) : 0]),
      );
      pick = free.sort((a, b) => (sc.get(b) ?? 0) - (sc.get(a) ?? 0) || (a < b ? -1 : 1))[0];
    } else if (r.kind === 'woman')
      pick = order.find((id) => !placed.has(id) && byId.get(id)?.c.gender === 'f');
    else if (r.kind === 'young')
      pick = order.find(
        (id) => !placed.has(id) && (s.clock.week - (byId.get(id)?.c.birthWeek ?? 0)) / 52.18 < 35,
      );
    else pick = order.find((id) => !placed.has(id));
    if (pick) {
      list[r.slot - 1] = pick;
      placed.add(pick);
    }
  }
  const rest = order.filter((id) => !placed.has(id));
  let ri = 0;
  for (let i = 0; i < total; i++) if (!list[i]) list[i] = rest[ri++];
  return list.filter((x): x is Id => x !== undefined);
}

export interface Forecast {
  slot: number;
  lo: number;
  hi: number;
  votes: number;
}

export function forecastPlayer(s: GameState): Forecast | undefined {
  const pl = s.characters[s.playerId];
  const party = pl?.partyId ? s.parties[pl.partyId] : undefined;
  if (!pl || !party || party.type !== 'primaries') return undefined;
  // Forecast always includes the player, as a hypothetical candidate.
  const had = s.candidacies.some((x) => x.characterId === pl.id && x.kind === 'primaries');
  const sim: GameState = had
    ? s
    : {
        ...s,
        candidacies: [
          ...s.candidacies,
          { characterId: pl.id, kind: 'primaries', partyId: party.id, week: s.clock.week },
        ],
      };
  const calc = computePrimaries(sim, party, null);
  const list = buildList(sim, party, calc.votes);
  const slot = list.indexOf(pl.id) + 1;
  const infos: number[] = Object.values(s.relations)
    .filter((r) => r.from === pl.id && s.characters[r.to]?.partyId === party.id)
    .map((r) => r.information);
  const avg = infos.length ? infos.reduce((a, b) => a + b, 0) / infos.length : 0;
  let w = BALANCE.primaries.forecastBase - BALANCE.primaries.forecastPerInfo * avg;
  if ((pl.traits as string[]).includes('strategic')) w -= BALANCE.primaries.forecastStrategic;
  const ip = s.flags['internalPollWeek'];
  if (typeof ip === 'number' && s.clock.week - ip <= 8) w -= 2;
  w = Math.max(1, Math.round(w));
  return { slot, lo: Math.max(1, slot - w), hi: slot + w, votes: calc.votes[pl.id] ?? 0 };
}

/** NPC estimate of the player's chance to win what they ask: from the latest forecast. */
export function estimatePlayerWin(s: GameState): number {
  const f = forecastPlayer(s);
  const pl = s.characters[s.playerId];
  const party = pl?.partyId ? s.parties[pl.partyId] : undefined;
  if (!f || !party) return 0.25;
  const target = Math.max(3, Math.round(party.seatTarget * 0.9));
  return Math.max(0.05, Math.min(0.95, 1 - (f.slot - 1) / (target * 1.6)));
}

export function runPrimaries(s: GameState, party: Party, noise: Stream): ElectionRecord {
  const calc = computePrimaries(s, party, noise);
  const list = buildList(s, party, calc.votes);
  const seats = party.seatTarget;
  const pl = s.characters[s.playerId];
  const rec: ElectionRecord = {
    id: `prm_${party.key}`,
    week: s.clock.week,
    kind: 'primaries',
    partyId: party.id,
    eligible: party.members,
    turnout: calc.turnoutMembers,
    validVotes: Object.values(calc.votes).reduce((a, b) => a + b, 0),
    invalidVotes: 0,
    votes: calc.votes,
    threshold: 0,
    passed: [],
    seats: {},
    lists: { [party.id]: list },
    elected: list.slice(0, seats),
    ...(pl && list.includes(pl.id) ? { playerSlot: list.indexOf(pl.id) + 1 } : {}),
  };
  return rec;
}

export { getRel };
