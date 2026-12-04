import { ARCHETYPES, BALANCE } from '../rules/balance';
import {
  computeChance,
  hasPosition,
  no,
  ok,
  player,
  playerParty,
  seniority,
  tierMult,
  type ActionDef,
} from './common';

export const recruitMembers: ActionDef = {
  id: 'recruit_members',
  labelHe: 'גיוס מתפקדים',
  category: 'party',
  descriptionHe: 'לגייס מתפקדים חדשים למפלגה שיצביעו לך בפריימריז. עלות 50 ₪ למתפקד.',
  cost: () => ({ ...BALANCE.actions.recruit_members, money: 0 }),
  available(s) {
    const p = player(s);
    const party = playerParty(s);
    if (!party || party.type !== 'primaries') return no('רק במפלגת פריימריז');
    if (!hasPosition(p, 'member')) return no('צריך להיות מתפקד');
    if (seniority(s, p) < 4) return no('צריך ותק של 4 שבועות');
    if (p.resources.money < 500) return no('אין מספיק כסף (500 ₪ לפחות)');
    return ok;
  },
  chance: (s, p) => computeChance(s, 'recruit_members', p),
  resolve(ctx, p, roll) {
    const s = ctx.s;
    const pl = player(s);
    const party = playerParty(s)!;
    const cityMembers = party.members * 0.08;
    const saturation = Math.min(
      1,
      pl.resources.recruitedMembers / (BALANCE.recruit.saturationShare * cityMembers),
    );
    const R = BALANCE.recruit;
    let n = Math.floor(
      (R.base +
        R.org * (pl.skills.organizing ?? 0) +
        R.act * Math.pow(pl.resources.activists, R.actExp)) *
        tierMult(roll.tier) *
        (1 - saturation),
    );
    if (pl.archetype === 'student_chair') n = Math.floor(n * 1.25);
    n = Math.max(
      0,
      Math.min(n, Math.floor(pl.resources.money / BALANCE.actions.recruit_members.moneyPer!)),
    );
    void ARCHETYPES;
    void p;
    return {
      type: 'recruit_members',
      actors: [pl.id],
      payload: { n, tier: roll.tier },
      effects: [
        { k: 'res', who: pl.id, field: 'recruitedMembers', delta: n },
        {
          k: 'res',
          who: pl.id,
          field: 'money',
          delta: -n * BALANCE.actions.recruit_members.moneyPer!,
        },
      ],
      summaryHe: n ? `גייסת ${n} מתפקדים חדשים (${n * 50} ₪).` : 'הגיוס לא הניב מתפקדים.',
    };
  },
};
