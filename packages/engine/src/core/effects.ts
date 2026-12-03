import { BALANCE } from '../rules/balance';
import { newId } from './ids';
import type { Ctx, Effect } from './ctx';
import type { Character, Id, MemoryKind } from './types';
import { clamp, ensureRel, getRel } from '../systems/relations';

function ch(ctx: Ctx, id: Id): Character | undefined {
  return ctx.s.characters[id];
}

export function applyEffects(ctx: Ctx, effects: Effect[], sourceEventId: Id): void {
  for (const e of effects) applyEffect(ctx, e, sourceEventId);
}

export function applyEffect(ctx: Ctx, e: Effect, src: Id): void {
  const s = ctx.s;
  switch (e.k) {
    case 'res': {
      const c = ch(ctx, e.who);
      if (!c) return;
      const r = c.resources;
      if (e.field === 'energy') r.energy = clamp(r.energy + e.delta, 0, BALANCE.energy.max);
      else if (e.field === 'politicalCapital')
        r.politicalCapital = clamp(r.politicalCapital + e.delta, 0, 100);
      else if (e.field === 'activists' || e.field === 'recruitedMembers')
        r[e.field] = Math.max(0, Math.round(r[e.field] + e.delta));
      else r[e.field] = r[e.field] + e.delta;
      return;
    }
    case 'rel': {
      const r = ensureRel(s, e.from, e.to);
      const lo = e.field === 'fear' || e.field === 'rivalry' || e.field === 'dependence' ? 0 : -100;
      r[e.field] = clamp(r[e.field] + e.delta, lo, 100);
      r.lastInteractionWeek = s.clock.week;
      return;
    }
    case 'info': {
      const r = ensureRel(s, e.from, e.to);
      r.information = clamp(r.information + e.delta, 0, 3) as 0 | 1 | 2 | 3;
      return;
    }
    case 'recog': {
      const c = ch(ctx, e.who);
      if (!c) return;
      const segs = e.seg === 'all' ? Object.keys(s.segments) : [e.seg];
      for (const sg of segs) {
        const k = sg as keyof Character['publicImage']['recognition'];
        c.publicImage.recognition[k] = clamp((c.publicImage.recognition[k] ?? 0) + e.delta, 0, 100);
      }
      return;
    }
    case 'fav': {
      const c = ch(ctx, e.who);
      if (!c) return;
      const segs = e.seg === 'all' ? Object.keys(s.segments) : [e.seg];
      for (const sg of segs) {
        const k = sg as keyof Character['publicImage']['favorability'];
        c.publicImage.favorability[k] = clamp(
          (c.publicImage.favorability[k] ?? 0) + e.delta,
          -100,
          100,
        );
      }
      return;
    }
    case 'memory': {
      const def = BALANCE.memoryTable[e.kind as MemoryKind];
      const weight = e.weight ?? def.weight;
      const id = newId('mem', ctx.ids);
      s.memories[id] = {
        id,
        holderId: e.holder,
        aboutId: e.about,
        week: s.clock.week,
        kind: e.kind,
        weight,
        halfLifeWeeks: def.half,
        sourceEventId: src,
      };
      if (def.spread !== 0) {
        const victim = e.victim ?? e.holder;
        if (e.kind === 'broke_promise') {
          for (const r of Object.values(s.relations)) {
            if (r.to === victim && r.from !== e.about && r.from !== victim && r.trust >= 30) {
              const mid = newId('mem', ctx.ids);
              s.memories[mid] = {
                id: mid,
                holderId: r.from,
                aboutId: e.about,
                week: s.clock.week,
                kind: e.kind,
                weight: def.spread,
                halfLifeWeeks: def.half,
                sourceEventId: src,
              };
            }
          }
        } else if (
          (e.kind === 'attacked_publicly' || e.kind === 'left_camp') &&
          ch(ctx, victim)?.campId
        ) {
          const camp = s.camps[ch(ctx, victim)?.campId ?? ''];
          for (const mid2 of camp?.memberIds ?? []) {
            if (mid2 === e.holder || mid2 === e.about) continue;
            const mid = newId('mem', ctx.ids);
            s.memories[mid] = {
              id: mid,
              holderId: mid2,
              aboutId: e.about,
              week: s.clock.week,
              kind: e.kind,
              weight: def.spread,
              halfLifeWeeks: def.half,
              sourceEventId: src,
            };
          }
        }
      }
      return;
    }
    case 'favor': {
      const id = newId('fav', ctx.ids);
      s.favors[id] = {
        id,
        debtorId: e.debtor,
        creditorId: e.creditor,
        size: e.size,
        createdWeek: s.clock.week,
        expiresWeek: s.clock.week + 104,
        redeemed: false,
      };
      return;
    }
    case 'favorRedeem': {
      const f = s.favors[e.favorId];
      if (f) f.redeemed = true;
      return;
    }
    case 'position': {
      const c = ch(ctx, e.who);
      if (!c) return;
      for (const p of c.positions)
        if (
          p.toWeek === undefined &&
          p.kind === e.position.kind &&
          p.partyId === e.position.partyId &&
          e.position.kind !== 'mk'
        )
          p.toWeek = s.clock.week;
      c.positions.push(e.position);
      return;
    }
    case 'party': {
      const c = ch(ctx, e.who);
      if (!c) return;
      if (e.partyId) c.partyId = e.partyId;
      else delete c.partyId;
      return;
    }
    case 'camp': {
      const c = ch(ctx, e.who);
      if (!c) return;
      const old = c.campId ? s.camps[c.campId] : undefined;
      if (old) old.memberIds = old.memberIds.filter((m) => m !== c.id);
      if (e.campId) {
        c.campId = e.campId;
        const nw = s.camps[e.campId];
        if (nw && !nw.memberIds.includes(c.id)) nw.memberIds.push(c.id);
      } else delete c.campId;
      return;
    }
    case 'partyStat': {
      const p = s.parties[e.partyId];
      if (!p) return;
      if (e.field === 'cohesion' || e.field === 'organization' || e.field === 'brand')
        p[e.field] = clamp(p[e.field] + e.delta, 0, 100);
      else if (e.field === 'momentum') p.momentum = clamp(p.momentum + e.delta, -0.5, 0.5);
      else p[e.field] = Math.max(0, p[e.field] + e.delta);
      return;
    }
    case 'flag':
      s.flags[e.key] = e.value;
      return;
    case 'mood': {
      const segs =
        e.seg === 'all'
          ? Object.values(s.segments)
          : [s.segments[e.seg as keyof typeof s.segments]];
      for (const sg of segs) if (sg) sg.mood[e.field] = clamp(sg.mood[e.field] + e.delta, 0, 100);
      return;
    }
    case 'employment': {
      const c = ch(ctx, e.who);
      if (c) c.resources.employment = e.value;
      return;
    }
    case 'scandal': {
      const c = ch(ctx, e.who);
      if (c) c.scandal = Math.min(0.25, (c.scandal ?? 0) + e.value);
      return;
    }
    case 'endorse': {
      const c = ch(ctx, e.who);
      if (c) c.endorsements = Math.min(0.2, (c.endorsements ?? 0) + e.delta);
      return;
    }
    case 'label': {
      const c = ch(ctx, e.who);
      if (c && !c.publicImage.labels.includes(e.label)) c.publicImage.labels.push(e.label);
      return;
    }
    case 'retire': {
      const c = ch(ctx, e.who);
      if (c) c.active = false;
      const l = s.lightMks[e.who];
      if (l) delete s.lightMks[e.who];
      return;
    }
  }
}

export { getRel };
