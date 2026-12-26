import type { GameState } from '../types'
import { mediaTrustOf, AL as ALL_ } from './allies'
const ALMEDIA = ALL_.journalist
import { GameError } from '../types'
import cfgRaw from '../../config/career61.json'
import { OUTLETS } from '../data/world'
import { attitudeTo, MED } from './media'
import { REAL_OUTLETS } from '../data/realMedia'
import { traitsOf } from './memory'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { SOC } from './social'
import { FEED, segmentOf, groupSupport, postText } from './feed'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 61-C public actions: post / interview / tour (1 action each). A post is cheap and risky, an interview is bigger and depends on the outlet's leaning, a tour is slow and steady. */
const P = (cfgRaw as unknown as { public: { post: Record<string, number>; interview: Record<string, number>; tour: Record<string, number>; charismaWeight: number } }).public
export type PublicKind = 'post' | 'interview' | 'tour'
export const KIND_LABEL: Record<PublicKind, string> = { post: 'פוסט', interview: 'ראיון', tour: 'סיור' }

export function publicAction(s: GameState, a: { kind: PublicKind; outletId?: string; segmentId?: string; tone?: string }) {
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
    const mine = postText(s); (k.posts ??= []).unshift({ month: k.month, text: mine, likes: Math.round(10 + c.recognition * 1.5 + rng.range(0, 25)) }); if (k.posts.length > FEED.feed.myMax) k.posts.length = FEED.feed.myMax
  } else if (a.kind === 'interview') {
    const o = OUTLETS.find(x => x.id === a.outletId); if (!o) throw new GameError('בחרו כלי תקשורת לראיון.', 'NO_OUTLET')
    const ro = REAL_OUTLETS.find(x => x.id === o.id)!; const att = attitudeTo(s, ro); const friendly = att === 'friendly'; const hostile = att === 'hostile'; const oe = MED.interview[o.orientation]
    const reach = (o.reach / 100) * (1 + mediaTrustOf(s) * ALMEDIA.interviewReach)
    const tone = SOC.interview.tones[a.tone ?? 'calm']; if (!tone) throw new GameError('סגנון ראיון לא מוכר.', 'BAD_TONE')
    bump('recognition', (P.interview.recognition + skill) * reach * tone.recMult * (oe.recognitionMult ?? 1))
    const gaffe = (hostile ? P.interview.hostileGaffeChance : P.interview.friendlyGaffeChance) * tone.gaffeMult
    if (rng.chance(clamp(gaffe - skill * 0.05 - mediaTrustOf(s) * ALMEDIA.interviewGaffe, 0.02, 0.8))) { bump('reputation', P.interview.gaffeReputation); bump('integrity', P.interview.gaffeIntegrity); text = `ראיון ב${o.name}: פליטת פה שהפכה לכותרת` }
    else { bump('reputation', (P.interview.reputation + (friendly ? P.interview.friendlyBonus : 0) + tone.repBonus + (oe.reputation ?? 0)) * reach); const gb = (k.groupBonus ??= {}); for (const [gid, v] of Object.entries(oe.groups ?? {})) gb[gid] = round1(Math.min(FEED.tour.bonusCap, (gb[gid] ?? 0) + v * reach)); text = `ראיון ב${o.name}: ${friendly ? 'שיחה ידידותית' : hostile ? 'ראיון עוין שעבר בשלום' : 'ראיון מאוזן'}` }
  } else {
    const seg = a.segmentId ? segmentOf(a.segmentId) : undefined
    if (a.segmentId && !seg) throw new GameError('קבוצת יעד לא מוכרת.', 'NO_TARGET')
    const T = FEED.tour; const near = seg ? clamp(groupSupport(s, seg.id).party / 40, 0, 1) : 1 // 1 = a group already close to the party
    bump('localStanding', seg ? T.localStanding : P.tour.localStanding); bump('recognition', seg ? T.recognition : P.tour.recognition)
    if (seg) {
      const gain = round1(T.bonus * (1.3 - 0.6 * near) * rng.range(0.85, 1.15)); const gb = (k.groupBonus ??= {})
      gb[seg.id] = round1(Math.min(T.bonusCap, (gb[seg.id] ?? 0) + gain)); k.lastTour = { month: k.month, segId: seg.id }
      if (rng.chance(T.mishapChance * (1 + (1 - near)))) { bump('reputation', T.mishapReputation); text = `סיור אצל ${seg.name} שהשתבש: קהל קר ותקלה מביכה` }
      else { bump('reputation', T.fitReputation * (1.2 - near * 0.4)); text = `סיור אצל ${seg.name}: התמיכה בקבוצה עלתה ב-${gain}`; const party = s.parties.find(p => p.id === c.partyId); if (party) { party.popularity = round1(party.popularity + T.popularityPerGroup * seg.size / 20); normalizePopularity(s) } }
    } else if (rng.chance(P.tour.mishapChance)) { bump('reputation', P.tour.mishapReputation); text = 'סיור שהשתבש: תקלה מביכה מול המצלמות' }
    else { bump('reputation', P.tour.reputation); text = 'סיור בשטח שבנה אמון מקומי' }
    if (!seg) { const party = s.parties.find(p => p.id === c.partyId); if (party && !text.includes('השתבש')) { party.popularity = round1(party.popularity + P.tour.popularity); normalizePopularity(s) } }
  }
  k.actionsLeft -= 1
  logEvent(s, 'player', 'public', `${KIND_LABEL[a.kind]}: ${text}`)
}
