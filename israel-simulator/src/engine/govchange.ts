import type { GameState } from '../types'
import { GameError } from '../types'
import { formAlternativeGovernment, tallyNoConfidence, type ConfidenceTally } from './members'
import { autoAllocate, leaderOf } from './dirElection'
import { confirmGovernment } from './formation'
import { setPrimeMinister } from './government'
import { inCoalition } from './coalition'
import { startCampaign } from './campaign'
import { logEvent } from './log'
import { R1 } from './realism1'

/** REALISM PHASE 1 – two different ways to end a government. A CONSTRUCTIVE no-confidence names the alternative PM and a ready 61-seat coalition and takes over
 *  without elections; the DISSOLUTION BILL needs a majority too, but ends in elections. */
export interface DissolutionTally extends ConfidenceTally { willing: string[] }
/** coalition parties that would vote to dissolve: dissatisfied or threatening ones (the rest back the government) */
export const willingCoalition = (s: GameState): string[] => s.parties.filter(p => p.seats > 0 && inCoalition(s, p.id) && (p.satisfaction < R1.dissolution.coalitionWillingSatisfaction || p.status === 'threatening' || p.status === 'demanding')).map(p => p.id)
export function dissolutionTally(s: GameState, votingFor: string[], committed: string[] = []): DissolutionTally {
  const willing = [...willingCoalition(s), ...committed.filter(id => s.government.coalitionPartyIds.includes(id))]; const co = new Set(s.government.coalitionPartyIds)
  const ok = votingFor.filter(id => !co.has(id) || willing.includes(id))
  const opp = ok.filter(id => !co.has(id)); const t = tallyNoConfidence(s, opp)
  const coFor = s.parties.filter(p => ok.includes(p.id) && co.has(p.id)).reduce((n, p) => n + p.seats - s.members.filter(m => m.rebel && m.status === 'active' && m.currentPartyId === p.id).length, 0)
  const f = t.for + coFor; const a = Math.max(0, t.against - coFor)
  return { ...t, for: f, against: a, needed: R1.dissolution.needed, passes: f >= R1.dissolution.needed, willing }
}
export function dissolveKnesset(s: GameState, votingFor: string[], committed: string[] = []): DissolutionTally {
  if (s.phase !== 'simulation') throw new GameError('אפשר להציע חוק פיזור רק כשיש ממשלה מכהנת.', 'BAD_PHASE')
  const t = dissolutionTally(s, votingFor, committed)
  logEvent(s, 'player', 'coalition', `חוק פיזור הכנסת: ${t.for} בעד מתוך ${t.needed} נדרשים`)
  if (!t.passes) throw new GameError(`לחוק הפיזור ${t.for} קולות בלבד, נדרשים ${t.needed}.`, 'NO_MAJORITY')
  startCampaign(s, 'חוק פיזור הכנסת'); return t
}
/** the alternative PM must head one of the parties of the new coalition; the government is sworn in directly */
/** The constructive vote needs BOTH an alternative PM (the leader of a party that backs the alternative government) and at least 61 MKs behind it. */
export function constructiveStatus(s: GameState, votingFor: string[], altPartyId: string | null | undefined, defectors: string[] = []) {
  const t = tallyNoConfidence(s, votingFor.filter(id => !s.government.coalitionPartyIds.includes(id) || defectors.includes(id)), defectors)
  const hasAlt = !!altPartyId && votingFor.includes(altPartyId) && s.parties.some(p => p.id === altPartyId && p.seats > 0 && !s.government.coalitionPartyIds.includes(p.id))
  const shortfall = Math.max(0, t.needed - t.for)
  const reason = !hasAlt ? 'נדרש מועמד חלופי לראשות הממשלה ותמיכה של 61 ח"כים לפחות' : shortfall > 0 ? `חסרים ${shortfall} ח"כים לתמיכה בממשלה החלופית` : ''
  return { ...t, hasAlt, shortfall, ok: hasAlt && shortfall === 0, reason }
}
export function constructiveNoConfidence(s: GameState, votingFor: string[], altPartyId: string, defectors: string[] = []): ConfidenceTally {
  if (!constructiveStatus(s, votingFor, altPartyId, defectors).hasAlt) throw new GameError('נדרש מועמד חלופי לראשות הממשלה ותמיכה של 61 ח"כים לפחות.', 'NO_ALT_PM')
  const t = tallyNoConfidence(s, votingFor, defectors)
  if (!t.passes) throw new GameError(`לאי-אמון קונסטרוקטיבי נדרשים ${t.needed} קולות לממשלה חלופית מוכנה (יש ${t.for}).`, 'NO_MAJORITY')
  if (!votingFor.includes(altPartyId) && !s.parties.some(p => p.id === altPartyId && p.seats > 0)) throw new GameError('בחרו מפלגה שראשה יהיה ראש הממשלה החלופי.', 'NO_ALT_PM')
  formAlternativeGovernment(s, votingFor, defectors)
  const alt = s.parties.find(p => p.id === altPartyId && s.government.coalitionPartyIds.includes(p.id))
  if (alt) setPrimeMinister(s, leaderOf(s, alt).id)
  autoAllocate(s); s.government.minorityAccepted = false
  confirmGovernment(s)
  logEvent(s, 'player', 'government', `אי-אמון קונסטרוקטיבי: ממשלה חלופית בראשות ${s.politicians.find(p => p.id === s.government.primeMinisterId)?.name ?? '-'} הושבעה בלי בחירות`)
  return t
}
