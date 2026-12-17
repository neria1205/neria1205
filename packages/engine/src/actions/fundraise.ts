import { BALANCE } from '../rules/balance';
import { computeChance, no, ok, player, playerParty, tierMult, type ActionDef } from './common';

export const fundraise: ActionDef = {
  id: 'fundraise',
  labelHe: 'גיוס תרומות',
  category: 'resources',
  descriptionHe: 'לגייס כסף לקופת הקמפיין. דורש מועמדות מוצהרת.',
  cost: () => BALANCE.actions.fundraise,
  available(s) {
    const p = player(s);
    return s.candidacies.some((c) => c.characterId === p.id)
      ? ok
      : no('צריך מועמדות מוצהרת (הגשת מועמדות)');
  },
  chance: (s, p) => computeChance(s, 'fundraise', p),
  resolve(ctx, _p, roll) {
    const pl = player(ctx.s);
    const party = playerParty(ctx.s);
    const cap = (party?.listRules.donationCapPerDonor ?? 2000) * 8;
    const raw =
      BALANCE.effects.fundraiseBase *
      (0.5 + (pl.skills.fundraising ?? 0) / BALANCE.effects.fundraiseSkill) *
      tierMult(roll.tier);
    const amt = Math.round(Math.min(cap, raw) / 100) * 100;
    return {
      type: 'fundraise',
      actors: [pl.id],
      payload: { amt },
      effects: [{ k: 'res', who: pl.id, field: 'campaignFunds', delta: amt }],
      summaryHe: amt ? `גייסת ${amt.toLocaleString('he-IL')} ₪ לקופת הקמפיין.` : 'הגיוס לא הצליח.',
    };
  },
};
