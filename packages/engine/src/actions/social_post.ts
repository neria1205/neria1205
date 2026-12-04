import { AXES, BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import { computeChance, ok, partySegments, player, playerParty, type ActionDef } from './common';

export const socialPost: ActionDef = {
  id: 'social_post',
  labelHe: 'פוסט ברשתות',
  category: 'media',
  descriptionHe: 'פוסט לקהל: היכרות, סיכוי ויראלי וסיכון לפליטת פה. נשמר כציטוט.',
  cost: () => BALANCE.actions.social_post,
  available: () => ok,
  chance: (s, p) => computeChance(s, 'social_post', p),
  resolve(ctx, _p, roll) {
    const s = ctx.s;
    const pl = player(s);
    const r = ctx.rng.fork('actions');
    const segs = partySegments(s, playerParty(s));
    const trait = (t: string): boolean => (pl.traits as string[]).includes(t);
    const mult = (trait('communicator') ? 1.25 : 1) * (trait('statesmanlike') ? 1 : 1);
    const base = BALANCE.effects.socialRecognition[roll.tier] * mult;
    const effects: Effect[] = [];
    for (const g of segs) effects.push({ k: 'recog', who: pl.id, seg: g, delta: Math.round(base) });
    const pViral =
      (BALANCE.viral.base +
        (pl.skills.media ?? 0) * BALANCE.viral.media +
        0.3 * BALANCE.viral.controversy) *
      (trait('statesmanlike') ? 0.7 : 1);
    const viral = r.chance(pViral);
    if (viral)
      for (const g of segs) effects.push({ k: 'recog', who: pl.id, seg: g, delta: r.int(4, 10) });
    const axis = r.pick(AXES);
    const glitchFav = r.int(BALANCE.effects.glitchFav[0], BALANCE.effects.glitchFav[1]);
    const glitch = roll.glitch && !(trait('statesmanlike') && r.chance(0.4));
    if (glitch) effects.push({ k: 'fav', who: pl.id, seg: 'all', delta: -glitchFav });
    return {
      type: viral ? 'social_post_viral' : glitch ? 'gaffe' : 'quote_made',
      actors: [pl.id],
      payload: {
        axis,
        stance: pl.ideology[axis],
        viral,
        glitch,
        problem: glitch,
        commitment: 0,
        topic: axis,
      },
      effects,
      visibility: viral || glitch ? 'public' : 'player',
      summaryHe: glitch
        ? 'פליטת פה: הפוסט עורר גל תגובות שליליות.'
        : viral
          ? 'הפוסט הפך ויראלי!'
          : 'פורסם פוסט.',
    };
  },
};
