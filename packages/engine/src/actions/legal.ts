import { ACTIONS } from './index';
import { candidacyKinds } from './run_for_office';
import { introOptions, targetsFor } from './access';
import { AXES } from '../rules/balance';
import type { ActionId, GameState, Id } from '../core/types';
import type { Params } from './common';

export interface LegalAction {
  actionId: ActionId;
  params: Params;
  label?: string;
}

/** Enumerate concrete, currently-legal player actions (used by bots and by the UI action picker). */
export function legalActions(s: GameState, opts: { budgetOnly?: boolean } = {}): LegalAction[] {
  const out: LegalAction[] = [];
  const pl = s.characters[s.playerId];
  if (!pl) return out;
  const push = (actionId: ActionId, params: Params): void => {
    const def = ACTIONS[actionId];
    if (!def.available(s, params).ok) return;
    if (opts.budgetOnly !== false) {
      const c = def.cost(s, params);
      const r = pl.resources;
      if (
        c.tu > r.tu ||
        c.energy > r.energy ||
        (c.money ?? 0) > r.money ||
        (c.campaignFunds ?? 0) > r.campaignFunds ||
        (c.politicalCapital ?? 0) > r.politicalCapital
      )
        return;
    }
    out.push({ actionId, params });
  };
  const targets = targetsFor(s);
  for (const def of Object.values(ACTIONS)) {
    switch (def.needsTarget) {
      case 'party':
        for (const p of Object.values(s.parties).sort((a, b) => (a.id < b.id ? -1 : 1)))
          push(def.id, { partyId: p.id });
        break;
      case 'character':
        for (const t of targets) {
          if (def.id === 'ask_endorsement')
            for (const offer of ['none', 'mutual', 'role'])
              push(def.id, { targetId: t.id, offer, pcSpend: 2 });
          else push(def.id, { targetId: t.id });
        }
        break;
      case 'intro':
        for (const t of Object.values(s.characters)) {
          if (t.isPlayer || targets.some((x) => x.id === t.id)) continue;
          for (const v of introOptions(s, t.id)) push(def.id, { targetId: t.id, viaId: v.id });
        }
        break;
      case 'stance':
        for (const axis of AXES)
          for (const stance of [-60, 0, 60]) push(def.id, { axis, stance, commitment: 1 });
        break;
      case 'candidacy':
        for (const k of candidacyKinds(s)) if (k.ok) push(def.id, { kind: k.kind });
        break;
      case 'favor':
        for (const f of Object.values(s.favors))
          if (f.creditorId === pl.id && !f.redeemed)
            push(def.id, { favorId: f.id, ask: 'endorse' });
        break;
      default:
        push(def.id, {});
    }
  }
  return out;
}
export type { Id };
