import { BALANCE } from '../rules/balance';
import { accessible } from './access';
import { computeChance, no, ok, player, type ActionDef } from './common';

export const meet: ActionDef = {
  id: 'meet',
  labelHe: 'פגישה אישית',
  category: 'people',
  needsTarget: 'character',
  descriptionHe: 'פגישה עם דמות: מידע, חיבה ואולי בקשות.',
  cost: () => BALANCE.actions.meet,
  available(s, p) {
    const t = p.targetId ? s.characters[p.targetId] : undefined;
    if (!t) return no('בחר דמות');
    const a = accessible(s, t);
    return a.ok ? ok : no(a.reasonHe);
  },
  chance: (s, p) => computeChance(s, 'meet', p),
  resolve(ctx, p, roll) {
    const pl = player(ctx.s);
    const t = ctx.s.characters[p.targetId ?? ''];
    if (!t) throw new Error('target');
    const info = BALANCE.effects.meetInfo[roll.tier];
    const aff =
      roll.tier === 'fail'
        ? -2
        : Math.round(
            BALANCE.effects.meetAffinity *
              (roll.tier === 'great' ? 1.5 : roll.tier === 'success' ? 1 : 0.4),
          );
    return {
      type: 'meet',
      actors: [pl.id, t.id],
      payload: { tier: roll.tier },
      effects: [
        { k: 'info', from: pl.id, to: t.id, delta: info },
        { k: 'rel', from: t.id, to: pl.id, field: 'affinity', delta: aff },
        { k: 'rel', from: t.id, to: pl.id, field: 'respect', delta: roll.tier === 'great' ? 4 : 1 },
        { k: 'flag', key: `contact:${t.id}`, value: true },
      ],
      summaryHe:
        roll.tier === 'fail'
          ? `הפגישה עם ${t.name} לא הלכה טוב.`
          : `נפגשת עם ${t.name}${info ? ' ולמדת עליו/ה עוד' : ''}.`,
    };
  },
};
