import { BALANCE } from '../rules/balance';
import { content } from '@ipg/content';
import type { Effect } from '../core/ctx';
import { computeChance, no, ok, player, tierMult, type ActionDef } from './common';

export const canvass: ActionDef = {
  id: 'canvass',
  labelHe: 'סיור שטח (קמפיין)',
  category: 'campaign',
  descriptionHe: 'בתקופת הקמפיין: להניע מצביעים בעיר שלך לפי מספר הפעילים. מעלה הון פוליטי.',
  cost: () => BALANCE.actions.canvass,
  available(s) {
    const p = player(s);
    if (!p.partyId) return no('צריך להיות חבר במפלגה');
    return s.clock.week >= s.clock.electionWeek - BALANCE.electionCampaignWeeks &&
      s.clock.week < s.clock.electionWeek
      ? ok
      : no('זמין רק ב-12 השבועות שלפני הבחירות');
  },
  chance: (s, p) => computeChance(s, 'canvass', p),
  resolve(ctx, _p, roll) {
    const pl = player(ctx.s);
    const city = content.cities.find((c) => c.id === pl.city);
    const effects: Effect[] = [];
    const power =
      BALANCE.effects.canvassMob *
      (1 + Math.sqrt(pl.resources.activists) / 2) *
      tierMult(roll.tier);
    for (const [sg, w] of Object.entries(city?.mix ?? {}))
      effects.push({ k: 'flag', key: `canvass:${sg}`, value: Math.round(power * w * 1000) / 1000 });
    effects.push({
      k: 'res',
      who: pl.id,
      field: 'politicalCapital',
      delta: roll.tier === 'fail' ? 0 : BALANCE.effects.canvassPC,
    });
    return {
      type: 'canvass',
      actors: [pl.id],
      payload: { power },
      effects,
      summaryHe:
        roll.tier === 'fail' ? 'הסיור לא הועיל.' : 'סיור שטח עם הפעילים הגדיל את ההצבעה בעיר.',
    };
  },
};
