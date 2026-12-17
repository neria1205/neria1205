import { BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import type { GameState, Quote } from '../core/types';
import { computeChance, no, ok, player, type ActionDef, type Params } from './common';

export function inconsistency(
  s: GameState,
  speakerId: string,
  axis: string,
  stance: number,
): number {
  let worst = 0;
  const c = s.characters[speakerId];
  const forgiving = c && (c.traits as string[]).includes('compromiser');
  for (const q of Object.values(s.quotes) as Quote[]) {
    if (q.speakerId !== speakerId || q.topic !== axis || q.commitment === 0) continue;
    const gap = Math.abs(stance - q.stance);
    if (gap <= BALANCE.inconsistencyGap) continue;
    let v = ((gap - BALANCE.inconsistencyGap) / 60) * q.commitment;
    if (forgiving && gap < 60) v *= 0.5;
    worst = Math.max(worst, v);
  }
  return worst;
}

export const takeStance: ActionDef = {
  id: 'take_stance',
  labelHe: 'הצהרת עמדה',
  category: 'media',
  needsTarget: 'stance',
  descriptionHe:
    'להצהיר עמדה בציר מרכזי. האהדה זזה לפי ההתאמה לכל פלח, וסתירה לעמדה קודמת עולה ביוקר.',
  cost: () => BALANCE.actions.take_stance,
  available(_s, p: Params) {
    return p.axis && typeof p.stance === 'number' ? ok : no('בחר ציר ועמדה');
  },
  chance: (s, p) => computeChance(s, 'take_stance', p),
  resolve(ctx, p, roll) {
    const s = ctx.s;
    const pl = player(s);
    const axis = p.axis!;
    const stance = Math.max(-100, Math.min(100, p.stance ?? 0));
    const commitment = Math.max(0, Math.min(3, p.commitment ?? 2));
    const t = (x: string): boolean => (pl.traits as string[]).includes(x);
    let inc = inconsistency(s, pl.id, axis, stance);
    if (t('ideological')) inc *= 2;
    if (t('pragmatic')) inc *= 0.5;
    const effects: Effect[] = [];
    const k =
      BALANCE.stanceK *
      (t('ideological') ? 1.3 : 1) *
      (roll.tier === 'fail' ? 0.3 : roll.tier === 'partial' ? 0.7 : 1);
    for (const sg of Object.values(s.segments)) {
      const rec = pl.publicImage.recognition[sg.id] ?? 0;
      const fit = 1 - Math.abs(stance - sg.ideology[axis]) / 100;
      const d = k * sg.salience[axis] * (fit * 2 - 1) * (rec / 100) * 3 - k * 0.5 * inc;
      effects.push({ k: 'fav', who: pl.id, seg: sg.id, delta: Math.round(d * 10) / 10 });
    }
    return {
      type: 'quote_made',
      actors: [pl.id],
      payload: { axis, stance, commitment, inconsistency: inc, topic: axis, problem: inc > 0.5 },
      effects,
      visibility: 'public',
      summaryHe:
        inc > 0
          ? `הצהרת עמדה, אבל היא סותרת עמדה קודמת (סתירה ${inc.toFixed(1)}).`
          : 'הצהרת עמדה פורסמה.',
    };
  },
};
