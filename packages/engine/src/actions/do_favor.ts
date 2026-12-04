import { BALANCE } from '../rules/balance';
import { accessible } from './access';
import { computeChance, no, ok, player, type ActionDef } from './common';

export const doFavor: ActionDef = {
  id: 'do_favor',
  labelHe: 'עשיית טובה',
  category: 'people',
  needsTarget: 'character',
  descriptionHe: 'לעשות טובה לדמות. היא תהיה חייבת לך טובה בגודל 1–3.',
  cost: () => BALANCE.actions.do_favor,
  available(s, p) {
    const t = p.targetId ? s.characters[p.targetId] : undefined;
    if (!t) return no('בחר דמות');
    const a = accessible(s, t);
    return a.ok ? ok : no(a.reasonHe);
  },
  chance: (s, p) => computeChance(s, 'do_favor', p),
  resolve(ctx, p, roll) {
    const pl = player(ctx.s);
    const t = ctx.s.characters[p.targetId!]!;
    const size = (
      roll.tier === 'great' ? 3 : roll.tier === 'success' ? 2 : roll.tier === 'partial' ? 1 : 0
    ) as 0 | 1 | 2 | 3;
    return {
      type: 'do_favor',
      actors: [pl.id, t.id],
      payload: { size },
      effects: size
        ? [
            { k: 'favor', debtor: t.id, creditor: pl.id, size: size as 1 | 2 | 3 },
            {
              k: 'rel',
              from: t.id,
              to: pl.id,
              field: 'trust',
              delta: BALANCE.effects.favorTrustGain,
            },
            { k: 'memory', holder: t.id, about: pl.id, kind: 'helped', weight: 10 * size },
          ]
        : [],
      summaryHe: size ? `${t.name} חייב/ת לך טובה (גודל ${size}).` : `הטובה ל${t.name} לא הועילה.`,
    };
  },
};
