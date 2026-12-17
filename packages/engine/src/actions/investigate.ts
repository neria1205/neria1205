import { BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import { computeChance, no, ok, player, type ActionDef } from './common';
import { getRel } from '../systems/relations';

export const investigate: ActionDef = {
  id: 'investigate',
  labelHe: 'בירור רקע',
  category: 'people',
  needsTarget: 'character',
  descriptionHe: 'לבדוק דמות: מידע על נתונים נסתרים. ברמה 3 נחשף סוד. עולה כסף.',
  cost: (s, p) => ({
    ...BALANCE.actions.investigate,
    money: 500 + 500 * (p.targetId ? getRel(s, s.playerId, p.targetId).information + 1 : 1),
  }),
  available(s, p) {
    const pl = player(s);
    const t = p.targetId ? s.characters[p.targetId] : undefined;
    if (!t || t.isPlayer) return no('בחר דמות');
    if (pl.resources.money < 1000) return no('אין מספיק כסף');
    return ok;
  },
  chance: (s, p) => computeChance(s, 'investigate', p),
  resolve(ctx, p, roll) {
    const pl = player(ctx.s);
    const t = ctx.s.characters[p.targetId!]!;
    const delta = BALANCE.effects.investigateInfo[roll.tier];
    const cur = getRel(ctx.s, pl.id, t.id).information;
    const after = Math.min(3, cur + delta);
    const effects: Effect[] = [{ k: 'info', from: pl.id, to: t.id, delta }];
    let secret: string | undefined;
    if (after >= 3 && t.secrets[0]) {
      secret = t.secrets[0].text;
      effects.push({ k: 'flag', key: `secretKnown:${t.secrets[0].id}`, value: true });
    }
    return {
      type: 'investigate',
      actors: [pl.id, t.id],
      payload: { level: after, secret },
      effects,
      summaryHe: delta
        ? `למדת על ${t.name} (רמת מידע ${after})${secret ? `. סוד נחשף: ${secret}` : ''}.`
        : `הבירור על ${t.name} לא העלה דבר.`,
    };
  },
};
