import { BALANCE } from '../rules/balance';
import { emit, type Ctx, type Effect } from '../core/ctx';
import { applyEffects } from '../core/effects';
import type { Character, Id, NpcGoal } from '../core/types';
import { getRel } from './relations';
import { buildList, computePrimaries } from './primaries';

type A = (typeof BALANCE.npcAi.actions)[number];
const FIT: Record<NpcGoal['kind'], Record<A, number>> = {
  keep_seat: {
    recruit: 0.5,
    media: 0.6,
    court_ally: 0.4,
    attack_rival: 0.3,
    support_leader: 0.7,
    shift_camp: 0,
    idle: 0.1,
  },
  reach_slot: {
    recruit: 0.8,
    media: 0.6,
    court_ally: 0.7,
    attack_rival: 0.5,
    support_leader: 0.4,
    shift_camp: 0.2,
    idle: 0,
  },
  become_branch_chair: {
    recruit: 0.8,
    media: 0.3,
    court_ally: 0.6,
    attack_rival: 0.5,
    support_leader: 0.3,
    shift_camp: 0.1,
    idle: 0,
  },
  topple_leader: {
    recruit: 0.5,
    media: 0.6,
    court_ally: 0.8,
    attack_rival: 0.9,
    support_leader: 0,
    shift_camp: 0.3,
    idle: 0,
  },
  grow_camp: {
    recruit: 0.9,
    media: 0.4,
    court_ally: 0.7,
    attack_rival: 0.3,
    support_leader: 0.2,
    shift_camp: 0,
    idle: 0,
  },
  keep_party: {
    recruit: 0.4,
    media: 0.6,
    court_ally: 0.5,
    attack_rival: 0.3,
    support_leader: 0.6,
    shift_camp: 0,
    idle: 0.2,
  },
  scoops: {
    recruit: 0,
    media: 1,
    court_ally: 0.5,
    attack_rival: 0.3,
    support_leader: 0,
    shift_camp: 0,
    idle: 0,
  },
  policy: {
    recruit: 0.2,
    media: 0.5,
    court_ally: 0.6,
    attack_rival: 0.2,
    support_leader: 0.4,
    shift_camp: 0,
    idle: 0.1,
  },
};

function personality(c: Character, a: A): number {
  let v = 0;
  if (c.loyaltyStyle === 'loyal' && a === 'support_leader') v += 0.3;
  if (c.loyaltyStyle === 'transactional') {
    if (a === 'court_ally') v += 0.3;
    if (a === 'shift_camp') v += 0.2;
  }
  if (c.loyaltyStyle === 'ideological') {
    if (a === 'media') v += 0.2;
    if (a === 'attack_rival') v += 0.2;
  }
  const t = c.traits as string[];
  if (t.includes('ambitious')) {
    if (a === 'attack_rival') v += 0.2;
    if (a === 'recruit') v += 0.1;
  }
  if (t.includes('introvert') && a === 'media') v -= 0.2;
  if (t.includes('communicator') && a === 'media') v += 0.2;
  return v;
}

export function softmaxPick(scores: number[], temp: number, u: number): number {
  const mx = Math.max(...scores);
  const ex = scores.map((x) => Math.exp((x - mx) / temp));
  const tot = ex.reduce((a, b) => a + b, 0);
  let r = u * tot;
  for (let i = 0; i < ex.length; i++) {
    r -= ex[i] as number;
    if (r < 0) return i;
  }
  return ex.length - 1;
}

export function npcAiTick(ctx: Ctx): void {
  const s = ctx.s;
  const pl = s.characters[s.playerId] as Character;
  const strength = BALANCE.npcAi.strength;
  // Who is ahead of the player in the primaries picture (drives rivalry).
  let ahead = new Set<Id>();
  const pparty = pl.partyId ? s.parties[pl.partyId] : undefined;
  if (
    pparty?.type === 'primaries' &&
    s.candidacies.some((c) => c.characterId === pl.id && c.kind === 'primaries')
  ) {
    const calc = computePrimaries(s, pparty, null);
    const list = buildList(s, pparty, calc.votes);
    const idx = list.indexOf(pl.id);
    ahead = new Set(list.slice(Math.max(0, idx - 6), Math.max(0, idx)));
  }
  const rivalCount = new Map<Id, number>();
  for (const r of Object.values(s.relations))
    if (r.rivalry > 40) rivalCount.set(r.from, (rivalCount.get(r.from) ?? 0) + 1);
  const npcs = Object.values(s.characters)
    .filter((c) => !c.isPlayer && c.active && c.partyId)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const c of npcs) {
    const rng = ctx.rng.fork(`npc:${c.id}`);
    const goals = c.goals.length ? c.goals : [{ kind: 'keep_seat' as const }];
    const rivals = rivalCount.get(c.id) ?? 0;
    const scores = BALANCE.npcAi.actions.map((a) => {
      const g = goals.reduce((m, gl) => Math.max(m, FIT[gl.kind]?.[a] ?? 0), 0);
      const opp =
        a === 'attack_rival'
          ? rivals > 0 || ahead.has(c.id)
            ? 0.2
            : -0.1
          : a === 'idle'
            ? 0.1
            : 0;
      return 0.8 * g + personality(c, a) + opp;
    });
    const a = BALANCE.npcAi.actions[
      softmaxPick(scores, BALANCE.npcAi.temperature, rng.next())
    ] as A;
    const effects: Effect[] = [];
    const mates = Object.values(s.characters).filter(
      (x) => x.id !== c.id && x.active && x.partyId === c.partyId && !x.isPlayer,
    );
    let involvesPlayer = false;
    let payload: Record<string, unknown> = { action: a };
    let type = 'npc_action';
    let vis: 'public' | 'player' | 'hidden' = 'hidden';
    let actors: Id[] = [c.id];
    if (a === 'recruit') {
      const n = Math.round(2 * strength * (1 + (c.skills.organizing ?? 40) / 50));
      if (s.parties[c.partyId as Id]?.type === 'primaries')
        effects.push({ k: 'res', who: c.id, field: 'recruitedMembers', delta: n });
    } else if (a === 'media') {
      for (const sg of Object.keys(s.segments))
        effects.push({ k: 'recog', who: c.id, seg: sg, delta: Math.round(strength * 2 * 10) / 10 });
    } else if (a === 'court_ally' && mates.length) {
      const t = rng.pick(mates);
      effects.push({
        k: 'rel',
        from: t.id,
        to: c.id,
        field: 'affinity',
        delta: Math.round(3 * strength),
      });
      effects.push({ k: 'rel', from: t.id, to: c.id, field: 'trust', delta: 2 });
    } else if (a === 'attack_rival') {
      const cand = [...mates, ...(ahead.has(c.id) ? [pl] : [])].filter(
        (x) => x.campId !== c.campId || x.isPlayer,
      );
      if (cand.length) {
        const t = rng.pick(cand);
        involvesPlayer = t.isPlayer || (!!pl.campId && t.campId === pl.campId);
        effects.push({ k: 'rel', from: t.id, to: c.id, field: 'rivalry', delta: 4 });
        effects.push({ k: 'rel', from: t.id, to: c.id, field: 'affinity', delta: -3 });
        if (rng.chance(0.4)) {
          effects.push({
            k: 'memory',
            holder: t.id,
            about: c.id,
            kind: 'attacked_publicly',
            victim: t.id,
          });
          type = 'npc_attack';
          vis = 'public';
          actors = [c.id, t.id];
        }
        payload = { ...payload, target: t.id };
      }
    } else if (a === 'support_leader') {
      const lead = s.parties[c.partyId as Id]?.leaderId;
      if (lead && lead !== c.id)
        effects.push({ k: 'rel', from: lead, to: c.id, field: 'trust', delta: 2 });
    } else if (a === 'shift_camp') {
      const party = s.parties[c.partyId as Id];
      const camps = (party?.campIds ?? [])
        .map((id) => s.camps[id])
        .filter((x) => x && x.id !== c.campId && x.leaderId !== c.id);
      if (camps.length && c.campId && s.camps[c.campId]?.leaderId !== c.id) {
        const best = camps.sort((x, y) => (y?.strength ?? 0) - (x?.strength ?? 0))[0];
        const cur = s.camps[c.campId];
        if (best && cur && best.strength > cur.strength + 8) {
          effects.push({ k: 'camp', who: c.id, campId: best.id });
          for (const m of cur.memberIds)
            if (m !== c.id)
              effects.push({ k: 'memory', holder: m, about: c.id, kind: 'left_camp', victim: m });
          type = 'camp_shift';
          vis = 'public';
          involvesPlayer = !!pl.campId && (pl.campId === cur.id || pl.campId === best.id);
          payload = { ...payload, from: cur.id, to: best.id };
        }
      }
    }
    // Rivalry for those ahead of the player.
    if (ahead.has(c.id))
      effects.push({
        k: 'rel',
        from: c.id,
        to: pl.id,
        field: 'rivalry',
        delta: Math.round((c.ambition / 50) * 10) / 10,
      });
    if (involvesPlayer) vis = vis === 'hidden' ? 'player' : vis;
    const ev = emit(ctx, type, actors, payload, vis);
    applyEffects(ctx, effects, ev.id);
  }
  void getRel;
}
