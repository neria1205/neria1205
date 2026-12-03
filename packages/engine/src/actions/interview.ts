import { AXES, BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import {
  computeChance,
  no,
  ok,
  partySegments,
  player,
  playerParty,
  type ActionDef,
} from './common';

export const interview: ActionDef = {
  id: 'interview',
  labelHe: 'ראיון בתקשורת',
  category: 'media',
  descriptionHe: 'ראיון: השפעה גדולה על היכרות ואהדה, וסיכון לתקלה. נשמר כציטוט.',
  cost: () => BALANCE.actions.interview,
  available(s) {
    const p = player(s);
    const nat = Math.max(...Object.values(p.publicImage.recognition));
    return nat >= 15 || p.archetype === 'ex_journalist' || s.flags['interviewInvite'] === true
      ? ok
      : no('צריך היכרות ארצית של 15+ או הזמנה מאירוע');
  },
  chance: (s, p) => computeChance(s, 'interview', p),
  resolve(ctx, _p, roll) {
    const s = ctx.s;
    const pl = player(s);
    const r = ctx.rng.fork('actions');
    const segs = partySegments(s, playerParty(s));
    const effects: Effect[] = [];
    const rec =
      BALANCE.effects.interviewRecognition[roll.tier] *
      ((pl.traits as string[]).includes('communicator') ? 1.25 : 1);
    for (const g of segs) {
      effects.push({ k: 'recog', who: pl.id, seg: g, delta: Math.round(rec) });
      if (roll.tier !== 'fail')
        effects.push({
          k: 'fav',
          who: pl.id,
          seg: g,
          delta: roll.tier === 'great' ? 5 : roll.tier === 'success' ? 3 : 1,
        });
    }
    const axis = r.pick(AXES);
    if (roll.glitch) effects.push({ k: 'fav', who: pl.id, seg: 'all', delta: -r.int(5, 15) });
    effects.push({ k: 'flag', key: 'interviewInvite', value: false });
    return {
      type: roll.glitch ? 'gaffe' : 'quote_made',
      actors: [pl.id],
      payload: {
        axis,
        stance: pl.ideology[axis],
        commitment: 1,
        problem: roll.glitch,
        topic: axis,
      },
      effects,
      visibility: 'public',
      summaryHe: roll.glitch
        ? 'הראיון הסתיים בפליטת פה בעייתית.'
        : roll.tier === 'fail'
          ? 'ראיון לא מרשים.'
          : 'ראיון מוצלח שהעלה את ההיכרות שלך.',
    };
  },
};
