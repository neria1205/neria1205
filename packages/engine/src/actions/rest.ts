import { BALANCE } from '../rules/balance';
import { ok, player, type ActionDef } from './common';

export const rest: ActionDef = {
  id: 'rest',
  labelHe: 'מנוחה ומשפחה',
  category: 'rest',
  descriptionHe: '+15 אנרגיה בסוף השבוע ופחות סיכוי לשחיקה.',
  cost: () => BALANCE.actions.rest,
  available: () => ok,
  chance: () => ({ value: 1, breakdown: [{ label: 'ודאי', delta: 100 }] }),
  noRoll: true,
  resolve(ctx) {
    const pl = player(ctx.s);
    return {
      type: 'rest',
      actors: [pl.id],
      payload: {},
      effects: [{ k: 'flag', key: 'rested', value: true }],
      visibility: 'player',
      summaryHe: 'ניצלת זמן למשפחה. האנרגיה תתחדש בסוף השבוע.',
    };
  },
};
