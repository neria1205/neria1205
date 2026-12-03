import { BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import { accessible } from './access';
import { chanceLabel, no, ok, player, type ActionDef } from './common';
import { decideRequest } from '../systems/npcDecision';
import { getRel } from '../systems/relations';

export const askEndorsement: ActionDef = {
  id: 'ask_endorsement',
  labelHe: 'בקשת תמיכה',
  category: 'people',
  needsTarget: 'character',
  descriptionHe:
    'לבקש מדמות לתמוך בך. הדמות מחליטה לפי יחסים, אידאולוגיה, סיכוייך וההצעה שלך (אפשר להצמיד הבטחה).',
  cost: (_s, p) => ({
    ...BALANCE.actions.ask_endorsement,
    politicalCapital: Math.max(2, Math.min(10, p.pcSpend ?? 2)),
  }),
  available(s, p) {
    const t = p.targetId ? s.characters[p.targetId] : undefined;
    if (!t) return no('בחר דמות');
    const pl = player(s);
    if (!pl.partyId || t.partyId !== pl.partyId) return no('אפשר לבקש תמיכה רק מדמות באותה מפלגה');
    if (
      getRel(s, pl.id, t.id).information < 0 ||
      (!s.relations[`${pl.id}>${t.id}`] && !s.relations[`${t.id}>${pl.id}`])
    )
      return no('צריך יחסים קיימים עם הדמות');
    const a = accessible(s, t);
    if (!a.ok) return no(a.reasonHe);
    if (pl.resources.politicalCapital < 2) return no('צריך לפחות 2 הון פוליטי');
    return ok;
  },
  chance(s, p) {
    const pl = player(s);
    if (!p.targetId) return { value: 0.5, breakdown: [] };
    const d = decideRequest(s, p.targetId, pl.id, { offer: (p.offer as 'none') ?? 'none' }, null);
    const v = Math.max(0.05, Math.min(0.95, 0.5 + (d.U.value - BALANCE.npcDecision.threshold)));
    return {
      value: v,
      breakdown: d.U.breakdown.map((x) => ({ label: x.label, delta: Math.round(x.delta * 100) })),
    };
  },
  noRoll: true,
  resolve(ctx, p) {
    const s = ctx.s;
    const pl = player(s);
    const t = s.characters[p.targetId!]!;
    const offer = (p.offer as 'none' | 'mutual' | 'role' | 'donation') ?? 'none';
    const d = decideRequest(s, t.id, pl.id, { offer }, ctx.rng.fork(`npc:${t.id}`));
    const isLeader = Object.values(s.parties).some((x) => x.leaderId === t.id);
    const isMk = t.positions.some((x) => x.kind === 'mk' && x.toWeek === undefined);
    const weight = isLeader
      ? BALANCE.primaries.endorseLeader
      : isMk
        ? BALANCE.primaries.endorseMk
        : 0.02;
    const effects: Effect[] = [];
    if (d.accept) {
      effects.push({ k: 'endorse', who: pl.id, delta: weight });
      effects.push({ k: 'rel', from: t.id, to: pl.id, field: 'trust', delta: 3 });
    } else effects.push({ k: 'rel', from: t.id, to: pl.id, field: 'affinity', delta: -2 });
    return {
      type: d.accept ? 'npc_endorse' : 'endorse_refused',
      actors: [t.id, pl.id],
      payload: { accept: d.accept, U: d.U, reasonHe: d.reasonHe, offer, weight },
      effects,
      visibility: d.accept ? 'public' : 'player',
      extra: (c) => {
        if (d.accept && (offer === 'role' || offer === 'mutual')) {
          const id = `prm_${c.ids.int(100000, 999999).toString(36)}`;
          c.s.promises[id] = {
            id,
            promiserId: pl.id,
            promiseeId: t.id,
            targetId: t.id,
            text: offer === 'role' ? `הבטחת תפקיד ל${t.name}` : `הבטחת תמיכה הדדית ל${t.name}`,
            kind: offer === 'role' ? 'position' : 'endorse',
            dueWeek: c.s.clock.week + 40,
            status: 'open',
          };
        }
      },
      summaryHe: d.accept ? `${t.name} הסכים/ה לתמוך בך.` : `${t.name} דחה/תה: ${d.reasonHe}`,
    };
  },
};
export { chanceLabel };
