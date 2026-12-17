import type { AllocationAudit, AllocationRound, Id } from '../core/types';
import type { ElectionLaw } from '../rules/electionLaw';

export interface AllocateInput {
  votes: Record<Id, number>;
  agreements: Array<[Id, Id]>;
  law: ElectionLaw;
}
export interface AllocateResult {
  seats: Record<Id, number>;
  passed: Id[];
  threshold: number;
  quota: number;
  audit: AllocationAudit;
}

interface Unit {
  members: Id[];
  votes: number;
  seats: number;
  key: Id;
  extra: number;
}

/** a beats b if a.votes/(a.seats+1) > b.votes/(b.seats+1), by cross multiplication; ties: more votes, then id. */
function better(a: Unit, b: Unit): boolean {
  const l = a.votes * (b.seats + 1);
  const r = b.votes * (a.seats + 1);
  if (l !== r) return l > r;
  if (a.votes !== b.votes) return a.votes > b.votes;
  return a.key < b.key;
}

export function allocateSeats(input: AllocateInput): AllocateResult {
  const { votes, agreements, law } = input;
  const ids = Object.keys(votes).sort();
  const valid = ids.reduce((s, id) => s + (votes[id] ?? 0), 0);
  const passed = ids.filter(
    (id) => (votes[id] ?? 0) * 10000 >= valid * law.thresholdBp && (votes[id] ?? 0) > 0,
  );
  const thresholdVotes = Math.ceil((valid * law.thresholdBp) / 10000);
  const seats: Record<Id, number> = {};
  for (const id of ids) seats[id] = 0;
  const audit: AllocationAudit = {
    validVotes: valid,
    thresholdVotes,
    passed,
    quota: 0,
    firstAllocation: {},
    firstTotal: 0,
    rounds: [],
  };
  if (passed.length === 0) return { seats, passed, threshold: thresholdVotes, quota: 0, audit };

  const passedVotes = passed.reduce((s, id) => s + (votes[id] ?? 0), 0);
  const quota = Math.floor(passedVotes / law.seats);
  audit.quota = quota;
  const first: Record<Id, number> = {};
  for (const id of passed) first[id] = quota > 0 ? Math.floor((votes[id] ?? 0) / quota) : 0;
  // Degenerate tiny electorates: a floored quota can over-allocate. Fall back to the exact rational quota (D-030).
  if (passed.reduce((a, id) => a + (first[id] ?? 0), 0) > law.seats)
    for (const id of passed) first[id] = Math.floor(((votes[id] ?? 0) * law.seats) / passedVotes);
  audit.firstAllocation = { ...first };
  audit.firstTotal = passed.reduce((s, id) => s + (first[id] ?? 0), 0);

  // Build units.
  const inPair = new Set<Id>();
  const units: Unit[] = [];
  if (law.surplusAgreementsAllowed) {
    for (const [a, b] of agreements) {
      const bothPass = passed.includes(a) && passed.includes(b);
      if (law.surplusRequiresBothPass && !bothPass) continue;
      if (!bothPass || inPair.has(a) || inPair.has(b)) continue;
      inPair.add(a);
      inPair.add(b);
      units.push({
        members: [a, b],
        votes: (votes[a] ?? 0) + (votes[b] ?? 0),
        seats: (first[a] ?? 0) + (first[b] ?? 0),
        key: a < b ? a : b,
        extra: 0,
      });
    }
  }
  for (const id of passed) {
    if (inPair.has(id)) continue;
    units.push({ members: [id], votes: votes[id] ?? 0, seats: first[id] ?? 0, key: id, extra: 0 });
  }

  let allocated = units.reduce((s, u) => s + u.seats, 0);
  while (allocated < law.seats) {
    let best = units[0] as Unit;
    for (const u of units) if (u !== best && better(u, best)) best = u;
    audit.rounds.push({
      stage: 'surplus',
      winner: best.key,
      members: best.members,
      votes: best.votes,
      seatsBefore: best.seats,
    } satisfies AllocationRound);
    best.seats += 1;
    best.extra += 1;
    allocated += 1;
  }

  for (const u of units) {
    if (u.members.length === 1) {
      seats[u.key] = u.seats;
      continue;
    }
    const [a, b] = u.members as [Id, Id];
    const sub: Unit[] = [a, b].map((id) => ({
      members: [id],
      votes: votes[id] ?? 0,
      seats: first[id] ?? 0,
      key: id,
      extra: 0,
    }));
    for (let i = 0; i < u.extra; i++) {
      const [x, y] = sub as [Unit, Unit];
      const w = better(x, y) ? x : y;
      audit.rounds.push({ stage: 'split', winner: w.key, votes: w.votes, seatsBefore: w.seats });
      w.seats += 1;
    }
    for (const s of sub) seats[s.key] = s.seats;
  }
  return { seats, passed, threshold: thresholdVotes, quota, audit };
}

export function dHondt(votes: Record<Id, number>, total: number): Record<Id, number> {
  const ids = Object.keys(votes).sort();
  const seats: Record<Id, number> = {};
  for (const id of ids) seats[id] = 0;
  for (let i = 0; i < total; i++) {
    let best: Id | undefined;
    for (const id of ids) {
      if (best === undefined) best = id;
      else {
        const l = (votes[id] ?? 0) * ((seats[best] ?? 0) + 1);
        const r = (votes[best] ?? 0) * ((seats[id] ?? 0) + 1);
        if (l > r || (l === r && (votes[id] ?? 0) > (votes[best] ?? 0))) best = id;
      }
    }
    if (best !== undefined) seats[best] = (seats[best] ?? 0) + 1;
  }
  return seats;
}
