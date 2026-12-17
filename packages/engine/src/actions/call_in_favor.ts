import { BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import { no, ok, player, type ActionDef } from './common';
import { decideRequest } from '../systems/npcDecision';

export const callInFavor: ActionDef = {
  id: 'call_in_favor',
  labelHe: 'פדיון טובה',
  category: 'people',
  needsTarget: 'favor',
  descriptionHe: 'לממש טובה פתוחה. בונוס גדול, אבל דחייה פוגעת קשות באמון.',
  cost: () => BALANCE.actions.call_in_favor,
  available(s, p) {
    const pl = player(s);
    const f = Object.values(s.favors).find(
      (x) => x.creditorId === pl.id && !x.redeemed && x.id === p.favorId,
    );
    return f ? ok : no('אין טובה פתוחה');
  },
  chance: (s, p) => {
    const f = s.favors[p.favorId ?? ''];
    return {
      value: Math.min(0.95, 0.55 + 0.1 * (f?.size ?? 1)),
      breakdown: [{ label: 'גודל הטובה', delta: (f?.size ?? 1) * 10 }],
    };
  },
  noRoll: true,
  resolve(ctx, p) {
    const s = ctx.s;
    const pl = player(s);
    const f = s.favors[p.favorId!]!;
    const t = s.characters[f.debtorId]!;
    const d = decideRequest(
      s,
      t.id,
      pl.id,
      { favorSize: f.size + 1, offer: 'none' },
      ctx.rng.fork(`npc:${t.id}`),
    );
    const effects: Effect[] = [{ k: 'favorRedeem', favorId: f.id }];
    if (d.accept) {
      const ask = p.ask === 'pc' ? 'pc' : 'endorse';
      if (ask === 'pc')
        effects.push({ k: 'res', who: pl.id, field: 'politicalCapital', delta: 2 + f.size });
      else effects.push({ k: 'endorse', who: pl.id, delta: 0.04 });
      effects.push({ k: 'info', from: pl.id, to: t.id, delta: 1 });
    } else {
      effects.push({ k: 'rel', from: t.id, to: pl.id, field: 'trust', delta: -20 });
      effects.push({ k: 'memory', holder: t.id, about: pl.id, kind: 'refused_favor' });
    }
    return {
      type: 'call_in_favor',
      actors: [pl.id, t.id],
      payload: { accept: d.accept, reasonHe: d.reasonHe, size: f.size },
      effects,
      summaryHe: d.accept ? `${t.name} מימש/ה את הטובה.` : `${t.name} סירב/ה לפדיון: ${d.reasonHe}`,
    };
  },
};
