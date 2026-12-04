import { BALANCE } from '../rules/balance';
import {
  computeChance,
  hasPosition,
  no,
  ok,
  partySegments,
  player,
  playerParty,
  tierMult,
  type ActionDef,
} from './common';
import type { Effect } from '../core/ctx';

export const branchActivity: ActionDef = {
  id: 'branch_activity',
  labelHe: 'פעילות בסניף',
  category: 'party',
  descriptionHe: 'להופיע בסניף, לעזור, להכיר אנשים ולצבור הון פוליטי.',
  cost: () => BALANCE.actions.branch_activity,
  available(s) {
    const p = player(s);
    return p.partyId && (hasPosition(p, 'member') || hasPosition(p, 'branch_activist'))
      ? ok
      : no('צריך להיות מתפקד או פעיל במפלגה');
  },
  chance: (s, p) => computeChance(s, 'branch_activity', p),
  resolve(ctx, p, roll) {
    const s = ctx.s;
    const pl = player(s);
    const party = playerParty(s);
    const r = ctx.rng.fork('actions');
    const mates = Object.values(s.characters)
      .filter((c) => !c.isPlayer && c.active && c.partyId === pl.partyId && c.city === pl.city)
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    const n =
      roll.tier === 'fail'
        ? 0
        : r.int(BALANCE.effects.branchActivityRel[0], BALANCE.effects.branchActivityRel[1]);
    const picked = r.shuffle(mates).slice(0, n);
    const effects: Effect[] = [];
    const m = tierMult(roll.tier);
    for (const c of picked) {
      effects.push({
        k: 'rel',
        from: c.id,
        to: pl.id,
        field: 'affinity',
        delta: Math.round(4 * Math.max(0.5, m)),
      });
      effects.push({ k: 'rel', from: c.id, to: pl.id, field: 'trust', delta: 3 });
      effects.push({ k: 'info', from: pl.id, to: c.id, delta: 1 });
    }
    const pc = BALANCE.effects.branchActivityPC[roll.tier];
    if (pc) effects.push({ k: 'res', who: pl.id, field: 'politicalCapital', delta: pc });
    for (const sg of partySegments(s, party))
      effects.push({ k: 'recog', who: pl.id, seg: sg, delta: Math.round(2 * m) });
    return {
      type: 'branch_activity',
      actors: [pl.id, ...picked.map((x) => x.id)],
      payload: { tier: roll.tier },
      effects,
      summaryHe:
        roll.tier === 'fail'
          ? 'הגעת לסניף אבל אף אחד לא התייחס.'
          : `פעילות בסניף: הכרת ${picked.length} חברים ו-${pc} הון פוליטי.`,
    };
  },
};
