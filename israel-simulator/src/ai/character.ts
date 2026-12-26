import type { GameState } from '../types'
import { voiceProfile } from '../narrative/guard'
import { traitsOf } from '../engine/memory'
import { realNames } from '../engine/roster'

/** Character adapter: a read-only view over the existing Politician / KnessetMember. No second politician model (docs/AI_CHARACTERS_AUDIT.md). */
export interface CharacterCard {
  id: string; name: string; party: string; partyId: string | null; role: string; voice: string; redLines: string[]
  trust: number; real: boolean; traits: string[]; engineMemories: string[]
  ideology: string; wants: string[]; positions?: import('../types').Positions
}
const trait = (v: number, hi: string, lo: string) => (v >= 66 ? hi : v <= 34 ? lo : '')

export function characterCard(s: GameState, id: string): CharacterCard | null {
  const m = s.members.find(x => x.id === id); const p = s.politicians.find(x => x.id === id)
  if (!m && !p) return null
  const name = m?.fullName ?? p!.name; const partyId = m?.currentPartyId ?? p?.partyId ?? null
  const party = s.parties.find(x => x.id === partyId)
  const { voice, redLines } = voiceProfile(party)
  const t = p ? traitsOf(p) : null
  const traits = t ? [trait(t.ambition, 'שאפתן/ית', 'צנוע/ה'), trait(t.charisma, 'כריזמטי/ת', 'מופנם/ת'), trait(t.negotiation, 'נוטה להתפשר', 'עקשן/ית'), trait(t.risk, 'מוכן/ה לסכן', 'זהיר/ה')].filter(Boolean) : []
  const trust = s.career61 ? (s.career61.trust[id] ?? 25) : Math.max(0, Math.min(100, Math.round(50 + (p?.relationships[s.career?.personId ?? ''] ?? 0) / 2)))
  const role = m?.governmentRole ?? (m?.isMinister ? 'שר/ה' : p?.position) ?? 'חבר/ת כנסת'
  return {
    id, name, party: party?.hebrewName ?? 'ללא מפלגה', partyId, role, voice, redLines, trust, traits,
    real: realNames(s).has(name), engineMemories: (p?.memory ?? []).slice(-3).map(x => x.text),
    ideology: party?.ideology ?? '', positions: party?.positions,
    wants: [p?.ambitions ? `שאיפה: ${p.ambitions}` : '', partyId && s.government.coalitionPartyIds.includes(partyId) ? 'מפלגתו/ה בקואליציה: רוצה להראות הישגים לבוחרים' : 'מפלגתו/ה באופוזיציה: רוצה להציג חלופה ולהשיג משהו מוחשי', m?.isMinister ? 'מחזיק/ה בתיק ומגן/ה עליו' : 'מחפש/ת קידום, תפקיד או השפעה'].filter(Boolean),
  }
}
/** Characters the player can talk to: Knesset members first, then other politicians; capped list for the picker. */
export function talkable(s: GameState): { id: string; name: string; party: string }[] {
  const pn = (id: string | null) => s.parties.find(p => p.id === id)?.shortName ?? ''
  const seen = new Set<string>()
  const out: { id: string; name: string; party: string }[] = []
  for (const m of s.members) if (m.status === 'active' && m.id !== s.career?.personId && !seen.has(m.id)) { seen.add(m.id); out.push({ id: m.id, name: m.fullName, party: pn(m.currentPartyId) }) }
  for (const p of s.politicians) if (!seen.has(p.id) && p.id !== s.career?.personId) { seen.add(p.id); out.push({ id: p.id, name: p.name, party: pn(p.partyId) }) }
  return out
}
