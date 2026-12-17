import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/career61.json'
import { OUTLETS } from '../data/world'
import { traitsOf } from './memory'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 61-C public actions: post / interview / tour (1 action each). A post is cheap and risky, an interview is bigger and depends on the outlet's leaning, a tour is slow and steady. */
const P = (cfgRaw as unknown as { public: { post: Record<string, number>; interview: Record<string, number>; tour: Record<string, number>; charismaWeight: number } }).public
export type PublicKind = 'post' | 'interview' | 'tour'
export const KIND_LABEL: Record<PublicKind, string> = { post: 'פוסט', interview: 'ראיון', tour: 'סיור' }

export function publicAction(s: GameState, a: { kind: PublicKind; outletId?: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const rng = new Rng(s); const pol = s.politicians.find(p => p.id === c.personId); const media = pol ? traitsOf(pol).media : 50
  const skill = (media - 50) * P.charismaWeight
  const bump = (key: 'recognition' | 'reputation' | 'localStanding' | 'integrity', d: number) => { c[key] = round1(clamp(c[key] + d)) }
  let text = ''
  if (a.kind === 'post') {
    bump('recognition', P.post.recognition + skill)
    if (rng.chance(P.post.backfireChance)) { bump('reputation', P.post.backfireReputation); bump('recognition', P.post.backfireRecognition); text = 'פוסט שהתפוצץ: ביקורת בטוקבקים וירידה במוניטין' }
    else { bump('reputation', P.post.reputation); text = 'פוסט שעבר טוב ברשת' }
  } else if (a.kind === 'interview') {
    const o = OUTLETS.find(x => x.id === a.outletId); if (!o) throw new GameError('בחרו כלי תקשורת לראיון.', 'NO_OUTLET')
    const inCo = !!c.partyId && s.government.coalitionPartyIds.includes(c.partyId)
    const friendly = inCo ? o.govBias > 0.1 : o.govBias < -0.1; const hostile = inCo ? o.govBias < -0.1 : o.govBias > 0.1
    const reach = o.reach / 100
    bump('recognition', (P.interview.recognition + skill) * reach)
    const gaffe = hostile ? P.interview.hostileGaffeChance : P.interview.friendlyGaffeChance
    if (rng.chance(clamp(gaffe - skill * 0.05, 0.02, 0.8))) { bump('reputation', P.interview.gaffeReputation); bump('integrity', P.interview.gaffeIntegrity); text = `ראיון ב${o.name}: פליטת פה שהפכה לכותרת` }
    else { bump('reputation', (P.interview.reputation + (friendly ? P.interview.friendlyBonus : 0)) * reach); text = `ראיון ב${o.name}: ${friendly ? 'שיחה ידידותית' : hostile ? 'ראיון עוין שעבר בשלום' : 'ראיון מאוזן'}` }
  } else {
    bump('localStanding', P.tour.localStanding); bump('recognition', P.tour.recognition)
    if (rng.chance(P.tour.mishapChance)) { bump('reputation', P.tour.mishapReputation); text = 'סיור שהשתבש: תקלה מביכה מול המצלמות' }
    else { bump('reputation', P.tour.reputation); text = 'סיור בשטח שבנה אמון מקומי' }
    const party = s.parties.find(p => p.id === c.partyId); if (party && !text.includes('השתבש')) { party.popularity = round1(party.popularity + P.tour.popularity); normalizePopularity(s) }
  }
  k.actionsLeft -= 1
  logEvent(s, 'player', 'public', `${KIND_LABEL[a.kind]}: ${text}`)
}
