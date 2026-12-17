import { content } from '@ipg/content';
import { BALANCE } from '../rules/balance';
import { allocateSeats } from '../election/allocateSeats';
import { lawAt } from '../rules/electionLaw';
import { emit, type Ctx } from '../core/ctx';
import { applyEffects } from '../core/effects';
import { newId } from '../core/ids';
import { hydrateLight, nameFor } from '../world/generate';
import { surplusPairs, turnout, segmentShares } from './electorate';
import { runPrimaries } from './primaries';
import { relScore } from './relations';
import type {
  Character,
  ElectionRecord,
  GameState,
  Id,
  LightMk,
  Party,
  SegmentId,
} from '../core/types';

function memberStrength(s: GameState, c: Character, party: Party): number {
  const segs = (Object.keys(party.memberMix) as SegmentId[]).filter(
    (g) => (party.memberMix[g] ?? 0) > 0,
  );
  let rec = 0;
  let fav = 0;
  for (const g of segs) {
    rec += c.publicImage.recognition[g] ?? 0;
    fav += c.publicImage.favorability[g] ?? 0;
  }
  rec /= segs.length || 1;
  fav /= segs.length || 1;
  return (
    0.5 * (rec / 100) +
    0.3 * ((fav + 100) / 200) +
    c.resources.recruitedMembers / 400 +
    c.resources.activists / 60 +
    (c.endorsements ?? 0)
  );
}

export function internalElections(ctx: Ctx, kind: 'central_committee' | 'branch_chair'): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('internal');
  const pl = s.characters[s.playerId] as Character;
  for (const party of Object.values(s.parties).filter((p) => p.type === 'primaries')) {
    const entered = s.candidacies.some(
      (c) => c.characterId === pl.id && c.kind === kind && c.partyId === party.id,
    );
    if (kind === 'central_committee') {
      const field = Object.values(s.characters).filter(
        (c) =>
          c.partyId === party.id &&
          c.active &&
          !c.isPlayer &&
          c.positions.some(
            (p) => p.kind === 'branch_chair' || p.kind === 'mk' || p.kind === 'branch_activist',
          ),
      );
      const rows = field.map((c) => ({
        id: c.id,
        v: memberStrength(s, c, party) + rng.normal(0, 0.08),
      }));
      if (entered) rows.push({ id: pl.id, v: memberStrength(s, pl, party) + rng.normal(0, 0.08) });
      rows.sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1));
      const elected = rows.slice(0, BALANCE.centralSeats).map((r) => r.id);
      const ev = emit(
        ctx,
        'internal_election',
        [...(entered ? [pl.id] : [])],
        { kind, partyId: party.id, elected, playerElected: entered && elected.includes(pl.id) },
        entered ? 'public' : 'hidden',
      );
      for (const id of elected) {
        const c = s.characters[id];
        if (c)
          applyEffects(
            ctx,
            [
              {
                k: 'position',
                who: id,
                position: { kind: 'central_committee', partyId: party.id, fromWeek: s.clock.week },
              },
            ],
            ev.id,
          );
      }
      if (entered && elected.includes(pl.id))
        applyEffects(ctx, [{ k: 'res', who: pl.id, field: 'politicalCapital', delta: 4 }], ev.id);
    } else {
      // Branch chair: the player's own city branch only; other branches resolve by their incumbents.
      if (!entered || party.id !== pl.partyId) continue;
      const chair = Object.values(s.characters).find(
        (c) =>
          c.partyId === party.id &&
          c.positions.some(
            (p) => p.kind === 'branch_chair' && p.toWeek === undefined && p.branchCity === pl.city,
          ),
      );
      const me = memberStrength(s, pl, party) + rng.normal(0, 0.06);
      const inc = (chair ? memberStrength(s, chair, party) + 0.12 : 0.3) + rng.normal(0, 0.06);
      const won = me > inc;
      const ev = emit(
        ctx,
        'internal_election',
        [pl.id, ...(chair ? [chair.id] : [])],
        { kind, partyId: party.id, won },
        'public',
      );
      if (won) {
        applyEffects(
          ctx,
          [
            {
              k: 'position',
              who: pl.id,
              position: {
                kind: 'branch_chair',
                partyId: party.id,
                branchCity: pl.city,
                fromWeek: s.clock.week,
              },
            },
            { k: 'res', who: pl.id, field: 'politicalCapital', delta: 6 },
          ],
          ev.id,
        );
        if (chair)
          for (const p of chair.positions)
            if (p.kind === 'branch_chair' && p.toWeek === undefined) p.toWeek = s.clock.week;
      }
    }
  }
}

function storeCharacter(s: GameState, id: Id, party: Party): void {
  const l = s.lightMks[id];
  if (!l) return;
  const c = hydrateLight(s.rng.seed, l, party.ideology);
  s.characters[c.id] = c;
  delete s.lightMks[id];
}

export function runAllPrimaries(ctx: Ctx): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('primaries');
  let any = false;
  for (const party of Object.values(s.parties).filter((p) => p.type === 'primaries')) {
    if (s.clock.primariesWeek[party.id] !== s.clock.week || s.elections[`prm_${party.key}`])
      continue;
    any = true;
    const rec = runPrimaries(s, party, rng);
    s.elections[rec.id] = rec;
    const list = rec.lists?.[party.id] ?? [];
    for (const id of list) storeCharacter(s, id, party);
    const pl = s.characters[s.playerId] as Character;
    const inList = list.indexOf(pl.id);
    const winner = s.characters[list[0] ?? ''];
    const ev = emit(
      ctx,
      'primaries_result',
      pl.partyId === party.id ? [list[1] ?? '', pl.id] : [],
      {
        party: party.name,
        winner: winner?.name ?? '',
        partyId: party.id,
        playerSlot: inList >= 0 ? inList + 1 : null,
        electionId: rec.id,
      },
      'public',
    );
    list.forEach((id, i) => {
      const c = s.characters[id];
      if (c)
        c.positions.push({
          kind: 'party_list_candidate',
          partyId: party.id,
          fromWeek: s.clock.week,
          listSlot: i + 1,
        });
    });
    if (
      pl.partyId === party.id &&
      s.candidacies.some((c) => c.characterId === pl.id && c.kind === 'primaries')
    ) {
      const slot = inList + 1;
      applyEffects(
        ctx,
        [
          { k: 'flag', key: 'primariesSlot', value: slot > 0 ? slot : 0 },
          {
            k: 'res',
            who: pl.id,
            field: 'politicalCapital',
            delta: slot > 0 && slot <= party.seatTarget ? 8 : 2,
          },
        ],
        ev.id,
      );
    }
  }
  if (
    any &&
    Object.keys(s.clock.primariesWeek).every((pid) => s.elections[`prm_${s.parties[pid]?.key}`])
  )
    s.flags['primariesDone'] = true;
}

function leaderListScore(s: GameState, party: Party, c: Character): number {
  const segs = (Object.keys(s.segments) as SegmentId[]).filter(
    (g) => (s.segments[g].partyLoyalty[party.id] ?? 0) >= 0.9,
  );
  const use = segs.length ? segs : (Object.keys(s.segments) as SegmentId[]);
  let pv = 0;
  for (const g of use)
    pv +=
      ((c.publicImage.recognition[g] ?? 0) / 100) *
      (((c.publicImage.favorability[g] ?? 0) + 100) / 200);
  pv /= use.length;
  const skills = Object.values(c.skills).reduce((a, b) => a + b, 0) / 6;
  const loyal = c.isPlayer ? Math.min(1, 0.7 + 0.1 * Number(s.flags['leaderTasks'] ?? 0)) : 0.7;
  return (
    0.4 * (relScore(s, party.leaderId, c.id) / 100) +
    0.3 * pv * 4 +
    0.2 * loyal +
    0.1 * (skills / 100)
  );
}

export function buildLeaderList(ctx: Ctx, party: Party): Id[] {
  const s = ctx.s;
  const rows: Array<{ id: Id; v: number }> = [];
  for (const c of Object.values(s.characters)) {
    if (c.partyId !== party.id || !c.active || c.id === party.leaderId) continue;
    if (
      c.isPlayer &&
      !s.candidacies.some((x) => x.characterId === c.id && x.kind === 'leader_list')
    )
      continue;
    if (
      !c.isPlayer &&
      !c.positions.some((p) => p.kind === 'mk' || p.kind === 'party_list_candidate')
    )
      continue;
    rows.push({ id: c.id, v: leaderListScore(s, party, c) });
  }
  for (const l of Object.values(s.lightMks))
    if (l.partyId === party.id)
      rows.push({
        id: l.id,
        v: leaderListScore(s, party, hydrateLight(s.rng.seed, l, party.ideology)),
      });
  rows.sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1));
  return [party.leaderId, ...rows.map((r) => r.id)];
}

function padList(ctx: Ctx, party: Party, list: Id[], need: number): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('fillers');
  const used = new Set<string>([
    ...Object.values(s.characters).map((c) => c.name),
    ...Object.values(s.lightMks).map((l) => l.name),
  ]);
  const segs = (Object.keys(s.segments) as SegmentId[]).filter(
    (g) => (s.segments[g].partyLoyalty[party.id] ?? 0) >= 0.9,
  );
  while (list.length < need) {
    const gender: 'm' | 'f' = rng.chance(0.4) ? 'f' : 'm';
    const l: LightMk = {
      id: newId('chr', ctx.ids),
      name: nameFor(
        rng,
        rng.pick(segs.length ? segs : (Object.keys(s.segments) as SegmentId[])),
        gender,
        used,
      ),
      gender,
      partyId: party.id,
      slot: list.length + 1,
    };
    s.lightMks[l.id] = l;
    list.push(l.id);
  }
}

export function electionNight(ctx: Ctx): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('election');
  const law = lawAt(s.clock.dateISO);
  const votesF: Record<Id, number> = {};
  for (const p of Object.values(s.parties)) votesF[p.id] = 0;
  let eligible = 0;
  let turnoutTotal = 0;
  for (const seg of Object.values(s.segments)) {
    const sh = segmentShares(s, seg);
    const base = BALANCE.electionEligible * seg.share * turnout(seg);
    eligible += BALANCE.electionEligible * seg.share;
    turnoutTotal += base;
    for (const p of Object.values(s.parties))
      votesF[p.id] = (votesF[p.id] ?? 0) + base * (sh[p.id] ?? 0);
  }
  const votes: Record<Id, number> = {};
  for (const p of Object.values(s.parties).sort((a, b) => (a.id < b.id ? -1 : 1)))
    votes[p.id] = Math.max(1000, Math.round((votesF[p.id] ?? 0) * (1 + rng.normal(0, 0.012))));
  const valid = Object.values(votes).reduce((a, b) => a + b, 0);
  const countRng = ctx.rng.fork('count');
  const skew: Record<Id, number> = {};
  for (const id of Object.keys(votes).sort()) skew[id] = countRng.normal(0, 0.08);
  const countStages: NonNullable<ElectionRecord['countStages']> = [];
  for (const pct of [25, 50, 75, 100]) {
    const prev = countStages[countStages.length - 1]?.votes ?? {};
    const sv: Record<Id, number> = {};
    for (const id of Object.keys(votes).sort()) {
      const f = pct / 100;
      const raw =
        pct === 100
          ? (votes[id] ?? 0)
          : Math.round((votes[id] ?? 0) * f * (1 + (skew[id] ?? 0) * (1 - f)));
      sv[id] = Math.max(prev[id] ?? 0, Math.min(votes[id] ?? 0, raw));
    }
    countStages.push({ pct, votes: sv });
  }
  const res = allocateSeats({ votes, agreements: surplusPairs(s), law });
  const lists: Record<Id, Id[]> = {};
  const elected: Id[] = [];
  const pl = s.characters[s.playerId] as Character;
  let playerSlot: number | undefined;
  for (const p of Object.values(s.parties)) {
    const seats = res.seats[p.id] ?? 0;
    const list: Id[] = s.elections[`prm_${p.key}`]?.lists?.[p.id]
      ? [...(s.elections[`prm_${p.key}`]?.lists?.[p.id] as Id[])]
      : buildLeaderList(ctx, p);
    padList(ctx, p, list, seats + 5);
    lists[p.id] = list;
    list.slice(0, seats).forEach((id, i) => {
      if (id === pl.id) playerSlot = i + 1;
      storeCharacter(s, id, p);
      elected.push(id);
      const c = s.characters[id];
      if (c)
        c.positions.push({ kind: 'mk', partyId: p.id, fromWeek: s.clock.week, listSlot: i + 1 });
    });
    if (pl.partyId === p.id && !list.includes(pl.id)) playerSlot = playerSlot ?? undefined;
  }
  const rec: ElectionRecord = {
    id: 'knesset',
    week: s.clock.week,
    kind: 'knesset',
    eligible: Math.round(eligible),
    turnout: Math.round(turnoutTotal),
    validVotes: valid,
    invalidVotes: Math.round(valid * BALANCE.voting.invalidShare),
    votes,
    countStages,
    threshold: res.threshold,
    passed: res.passed,
    seats: res.seats,
    lists,
    elected,
    audit: res.audit,
    ...(playerSlot ? { playerSlot } : {}),
  };
  s.elections['knesset'] = rec;
  const top = Object.values(s.parties).sort(
    (a, b) => (res.seats[b.id] ?? 0) - (res.seats[a.id] ?? 0),
  )[0];
  emit(
    ctx,
    'election_result',
    [pl.id],
    { winner: top?.name ?? '', electionId: 'knesset', playerElected: playerSlot !== undefined },
    'public',
  );
  s.done = true;
  void content;
}
