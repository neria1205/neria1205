import { BALANCE } from '../rules/balance';
import { computeChance, no, ok, player, type ActionDef } from './common';

export const joinParty: ActionDef = {
  id: 'join_party',
  labelHe: 'התפקדות למפלגה',
  category: 'party',
  needsTarget: 'party',
  descriptionHe: 'להצטרף למפלגה. הוותק נספר מהשבוע הזה.',
  cost: (s, p) => ({
    ...BALANCE.actions.join_party,
    money: s.parties[p.partyId ?? '']?.type === 'primaries' ? 100 : 0,
  }),
  available(s, p) {
    const pl = player(s);
    if (pl.partyId) return no('אתה כבר חבר במפלגה');
    const party = p.partyId ? s.parties[p.partyId] : undefined;
    if (!party) return no('בחר מפלגה');
    if (party.closed)
      return no('המפלגה הזו סגורה בפרוסה הזו (רשימה של מועצת חכמים/ציבור סקטוריאלי)');
    return ok;
  },
  chance: (s, p) => computeChance(s, 'join_party', p),
  noRoll: true,
  resolve(ctx, p) {
    const s = ctx.s;
    const pl = player(s);
    const party = s.parties[p.partyId ?? ''];
    if (!party) throw new Error('party');
    const asMember = party.type === 'primaries';
    const effects: import('../core/ctx').Effect[] = [
      { k: 'party', who: pl.id, partyId: party.id },
      {
        k: 'position',
        who: pl.id,
        position: {
          kind: asMember ? 'member' : 'branch_activist',
          partyId: party.id,
          branchCity: pl.city,
          fromWeek: s.clock.week,
        },
      },
    ];
    if (asMember) effects.push({ k: 'res', who: pl.id, field: 'money', delta: -100 });
    // The mirror peer joins the same party in the player's city.
    const alon = Object.values(s.characters).find((c) => c.name === 'אלון מזרחי');
    const chair = Object.values(s.characters).find(
      (c) =>
        c.partyId === party.id &&
        c.positions.some(
          (x) => x.kind === 'branch_chair' && x.toWeek === undefined && x.branchCity === pl.city,
        ),
    );
    return {
      type: 'join_party',
      actors: [pl.id],
      payload: { partyId: party.id },
      effects,
      visibility: 'player',
      summaryHe: `הצטרפת ל${party.name}${asMember ? ' כמתפקד' : ' כפעיל'}.`,
      extra: (c) => {
        if (alon && !alon.partyId) {
          alon.partyId = party.id;
          alon.positions.push({
            kind: asMember ? 'member' : 'branch_activist',
            partyId: party.id,
            branchCity: pl.city,
            fromWeek: s.clock.week,
          });
          const camp = party.campIds.length ? c.s.camps[party.campIds[0] as string] : undefined;
          if (camp) {
            alon.campId = camp.id;
            camp.memberIds.push(alon.id);
          }
        }
        void chair;
      },
    };
  },
};
