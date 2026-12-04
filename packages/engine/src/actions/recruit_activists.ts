import { BALANCE } from '../rules/balance';
import { computeChance, no, ok, player, tierMult, type ActionDef } from './common';

export const recruitActivists: ActionDef = {
  id: 'recruit_activists',
  labelHe: 'גיוס פעילים',
  category: 'party',
  descriptionHe: 'לגייס פעילי שטח. דורש היכרות מינימלית בפלח כלשהו.',
  cost: () => BALANCE.actions.recruit_activists,
  available(s) {
    const p = player(s);
    return Object.values(p.publicImage.recognition).some((v) => v >= 5)
      ? ok
      : no('צריך היכרות של 5+ בפלח כלשהו');
  },
  chance: (s, p) => computeChance(s, 'recruit_activists', p),
  resolve(ctx, _p, roll) {
    const pl = player(ctx.s);
    let n = Math.floor(
      (BALANCE.effects.activistsBase +
        (pl.skills.organizing ?? 0) / 25 +
        (pl.skills.rhetoric ?? 0) / 40) *
        tierMult(roll.tier),
    );
    if (pl.archetype === 'student_chair') n = Math.floor(n * 1.25);
    if (pl.archetype === 'academic') n = Math.floor(n * 0.8);
    return {
      type: 'recruit_activists',
      actors: [pl.id],
      payload: { n },
      effects: [{ k: 'res', who: pl.id, field: 'activists', delta: n }],
      summaryHe: n ? `גייסת ${n} פעילים.` : 'לא הצלחת לגייס פעילים השבוע.',
    };
  },
};
