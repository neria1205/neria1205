import { BALANCE } from '../rules/balance';
import { introOptions } from './access';
import { computeChance, no, ok, player, type ActionDef } from './common';

export const requestIntro: ActionDef = {
  id: 'request_intro',
  labelHe: 'בקשת היכרות',
  category: 'people',
  needsTarget: 'intro',
  descriptionHe: 'לבקש ממכר שיפגיש אותך עם דמות אחרת. נוצרת טובה קטנה כלפיו.',
  cost: () => BALANCE.actions.request_intro,
  available(s, p) {
    if (!p.targetId || !p.viaId) return no('בחר יעד ומכר מתווך');
    return introOptions(s, p.targetId).some((c) => c.id === p.viaId)
      ? ok
      : no('למתווך אין אמון מספיק (20+) או שהוא לא מכיר את היעד');
  },
  chance: (s, p) => computeChance(s, 'request_intro', p),
  resolve(ctx, p, roll) {
    const pl = player(ctx.s);
    const t = ctx.s.characters[p.targetId ?? ''];
    const via = ctx.s.characters[p.viaId ?? ''];
    if (!t || !via) throw new Error('target');
    const good = roll.tier !== 'fail';
    return {
      type: 'request_intro',
      actors: [pl.id, via.id, t.id],
      payload: { tier: roll.tier },
      effects: good
        ? [
            { k: 'flag', key: `intro:${t.id}`, value: true },
            { k: 'favor', debtor: pl.id, creditor: via.id, size: 1 },
            { k: 'info', from: pl.id, to: t.id, delta: 1 },
          ]
        : [{ k: 'rel', from: via.id, to: pl.id, field: 'respect', delta: -2 }],
      summaryHe: good
        ? `${via.name} הציג אותך ל${t.name}.`
        : `${via.name} לא הצליח לסדר פגישה עם ${t.name}.`,
    };
  },
};
