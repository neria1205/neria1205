import type { GameState, KnessetMember } from '../types'
import { GameError } from '../types'
import cfg from '../../config/recruit.json'
import { contactById } from './contactsRoster'
import { createPolitician } from './government'
import { baseMember, listSlot, syncSeats } from './members'
import { BACKGROUND_LABEL, type Background } from './roster'
import { logEvent } from './log'
import { clamp, round1 } from '../utils/misc'

/** PHASE 98 – recruiting a contact onto the list: the contact becomes a full Politician + Knesset member with their exact name, gender and a role-based profile. */
const RC = cfg as unknown as { loyaltyBase: number; loyaltyPerTrust: number; influencePerTrust: number; byCat: Record<string, { background: string; influence: number; popularity: number; label: string }> }
/** the party's roster as the UI shows it: seated members plus list candidates (recruits), by list position */
export const rosterSize = (s: GameState, partyId: string) => s.members.filter(m => (m.status === 'active' || m.status === 'candidate') && m.currentPartyId === partyId).length
export function recruitContactToParty(s: GameState, contactId: string, targetPartyId: string, trust: number): KnessetMember {
  const ct = contactById(s, contactId); if (!ct) throw new GameError('איש קשר לא מוכר.', 'NO_TARGET')
  const party = s.parties.find(p => p.id === targetPartyId); if (!party) throw new GameError('המפלגה לא קיימת.', 'NO_PARTY')
  if (s.members.some(m => m.fullName === ct.name && m.status === 'candidate' && m.currentPartyId === party.id)) throw new GameError('כבר ברשימה.', 'ALREADY')
  const prof = RC.byCat[ct.cat] ?? RC.byCat.default
  const pos = Math.max(0, ...s.members.filter(m => m.currentPartyId === party.id && (m.status === 'active' || m.status === 'candidate')).map(m => listSlot(m))) + 1 // next sequential list position
  const pol = createPolitician(s, { name: ct.name, partyId: party.id, position: 'חבר/ת כנסת' })
  pol.source = ct.isRealPerson ? 'assumption' : 'fictional'; pol.autonomy = 'auto'; pol.loyalty = round1(clamp(RC.loyaltyBase + trust * RC.loyaltyPerTrust)); pol.popularity = prof.popularity
  pol.influence = round1(clamp(prof.influence + trust * RC.influencePerTrust)); pol.personality = `${prof.label}. ${ct.role}`; pol.ambitions = 'קידום במפלגה'
  pol.history = [{ date: s.currentDate, text: `גויס/ה מרשימת הקשרים (${prof.label})${ct.isRealPerson ? ' · דמות ציבורית אמיתית, הצגה סאטירית לצורכי סימולציה' : ''}` }]
  const m = baseMember(pol.id, ct.name, party.id, pos, 'replacement', false); m.status = 'candidate'
  m.gender = ct.g === 'f' ? 'female' : 'male'; m.listPosition = pos; m.originalListPosition = pos
  m.politicalInfluence = pol.influence; m.loyaltyToLeader = pol.loyalty
  m.biography = `${ct.role}. ${BACKGROUND_LABEL[prof.background as Background] ?? ''}`.trim()
  s.members.push(m); syncSeats(s) // a candidate holds no seat: the 120-seat invariant is untouched
  logEvent(s, 'player', 'crm', `${ct.name} נכנס/ת לרשימת ${party.hebrewName} במקום ${pos}`)
  return m
}
