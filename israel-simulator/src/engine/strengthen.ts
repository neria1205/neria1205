import type { GameState, Ministry, Party } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/strengthen.json'
import { addAgreement, appointMinister, dismissMinister, holdsAnyPost } from './government'
import { getPlayerCabinetRole } from './cabinet24'
import { inCoalition, isExternal, majorityInfo } from './coalition'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp } from '../utils/misc'

/** Phase 82: strengthening the coalition during the government's term — offer a party seats at the cabinet table. */
export const ST = cfgRaw as unknown as {
  base: number; alignWeight: number; portfolioBonus: number; maxPortfolios: number; minorityBonus: number; reassignPenalty: number; displacedSatisfactionPenalty: number
  chance: { min: number; max: number }; pm: { base: number; majorityBonus: number; perPmPortfolioPenalty: number; perPortfolioPenalty: number }; levels: { min: number; label: string }[]
}
const level = (p: number) => ST.levels.reduce((l, x) => (p >= x.min ? x.label : l), ST.levels[0].label)
const pmOf = (s: GameState) => s.politicians.find(p => p.id === s.government.primeMinisterId)

/** who may open the talks: the PM, a minister, or the chair of a coalition party (final say stays with the PM). Architect mode edits the coalition directly instead. */
export function canNegotiate(s: GameState): { ok: boolean; isPM: boolean } {
  if (!s.career61 || !s.career || s.architect?.active) return { ok: false, isPM: false }
  const role = getPlayerCabinetRole(s); const mine = s.parties.find(p => p.leaderId === s.career!.personId)
  return { ok: role.isPM || role.ministries.length > 0 || (!!mine && inCoalition(s, mine.id)), isPM: role.isPM }
}
export const strengthenTargets = (s: GameState): Party[] => {
  const pmParty = pmOf(s)?.partyId
  return s.parties.filter(p => p.seats > 0 && p.kind !== 'faction' && !inCoalition(s, p.id) && p.id !== pmParty).sort((a, b) => b.seats - a.seats)
}
/** cabinet seats that can be offered: vacant ones, or held by someone other than the PM (those are reassigned) */
export function offerablePortfolios(s: GameState): (Ministry & { holder: string | null; holderParty: string | null })[] {
  const pm = s.government.primeMinisterId
  return s.government.ministries.filter(m => m.active && m.ministerId !== pm).map(m => { const h = s.politicians.find(p => p.id === m.ministerId); return { ...m, holder: h?.name ?? null, holderParty: h?.partyId ?? null } })
}
export function strengthenChance(s: GameState, partyId: string, ministryIds: string[]) {
  const tg = s.parties.find(p => p.id === partyId); if (!tg) throw new GameError('המפלגה לא נמצאה.', 'BAD_TARGET')
  const ids = [...new Set(ministryIds)].slice(0, ST.maxPortfolios); const offerable = offerablePortfolios(s); const picked = ids.map(id => offerable.find(m => m.id === id)).filter(Boolean) as ReturnType<typeof offerablePortfolios>
  const lead = s.parties.find(p => p.id === pmOf(s)?.partyId)
  const diff = lead ? Math.abs(lead.positions.religion - tg.positions.religion) + Math.abs(lead.positions.security - tg.positions.security) : 100
  const f: { label: string; d: number }[] = [{ label: 'סיכוי בסיס', d: ST.base }, { label: 'קרבה אידיאולוגית', d: (0.5 - diff / 400) * ST.alignWeight * 2 }]
  if (picked.length) f.push({ label: `תיקים שהוצעו (${picked.length})`, d: picked.length * ST.portfolioBonus })
  const re = picked.filter(m => m.ministerId).length; if (re) f.push({ label: `תיקים שמועברים מהמחזיק/ה (${re})`, d: -re * ST.reassignPenalty })
  const before = majorityInfo(s); if (!before.hasMajority) f.push({ label: 'קואליציית מיעוט זקוקה לשותפים', d: ST.minorityBonus })
  const p = clamp(f.reduce((a, x) => a + x.d, 0), ST.chance.min, ST.chance.max)
  const after = before.paper + tg.seats; const gate = ST.pm
  const pmP = clamp(gate.base + (!before.hasMajority && after >= 61 ? gate.majorityBonus : 0) - picked.filter(m => m.holderParty === lead?.id).length * gate.perPmPortfolioPenalty - picked.length * gate.perPortfolioPenalty, ST.chance.min, ST.chance.max)
  return { p, label: level(p), factors: f, seats: tg.seats, paperAfter: after, majorityAfter: after >= 61, pmApproval: pmP, pmLabel: level(pmP), picked }
}
/** Seated: the offer is made, the PM gate is rolled (unless the player is the PM), then the party rolls. On success it joins and the offered seats pass to its senior members. */
export function strengthenCoalition(s: GameState, partyId: string, ministryIds: string[]) {
  const who = canNegotiate(s); if (!who.ok) throw new GameError('משא ומתן קואליציוני פתוח לראש הממשלה, לשר או ליו"ר מפלגה בקואליציה.', 'NO_ACCESS')
  const k = s.career61!; if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש.', 'NO_ACTIONS')
  if (!strengthenTargets(s).some(p => p.id === partyId)) throw new GameError('המפלגה אינה זמינה למשא ומתן.', 'BAD_TARGET')
  const tg = s.parties.find(p => p.id === partyId)!; const c = strengthenChance(s, partyId, ministryIds); const rng = new Rng(s)
  k.actionsLeft -= 1
  if (!who.isPM && rng.next() >= c.pmApproval) { logEvent(s, 'player', 'coalition', `משא ומתן עם ${tg.shortName}: ראש הממשלה לא אישר`); return { joined: false, text: 'ראש הממשלה לא אישר את ההצעה. הפעולה נוצלה.' } }
  if (rng.next() >= c.p) { remember(s, tg.leaderId, { kind: 'denied', text: 'הצעה לחיזוק הקואליציה נדחתה', weight: 0.3 }); tg.reasonLog.unshift({ date: s.currentDate, text: 'דחתה הצעה להצטרף לקואליציה' }); logEvent(s, 'player', 'coalition', `${tg.shortName} דחתה הצעה להצטרף לקואליציה`); return { joined: false, text: `${tg.shortName} דחתה את ההצעה.` } }
  const g = s.government; g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== tg.id); if (!g.coalitionPartyIds.includes(tg.id)) g.coalitionPartyIds.push(tg.id); tg.status = 'supportive'
  const changes: string[] = []
  for (const mi of c.picked) {
    const cand = s.politicians.filter(x => x.partyId === tg.id && !holdsAnyPost(s, x.id)).sort((a, b) => b.influence - a.influence || a.id.localeCompare(b.id))[0]
    if (!cand) continue
    const prevParty = s.parties.find(p => p.id === mi.holderParty)
    try {
      if (mi.ministerId) dismissMinister(s, mi.id)
      appointMinister(s, mi.id, cand.id); changes.push(`${mi.name}: ${cand.name}`)
      addAgreement(s, { category: 'authority', text: `${tg.shortName}: ${mi.name}`, partyId: tg.id }).fulfilled = true
      if (prevParty && prevParty.id !== tg.id) prevParty.satisfaction = clamp(prevParty.satisfaction - ST.displacedSatisfactionPenalty)
    } catch { /* ineligible: seat stays as it was */ }
  }
  remember(s, tg.leaderId, { kind: 'promoted', text: 'הצטרפה לקואליציה', weight: 0.5 })
  tg.reasonLog.unshift({ date: s.currentDate, text: 'הצטרפה לקואליציה' }); void isExternal
  logEvent(s, 'player', 'coalition', `${tg.shortName} הצטרפה לקואליציה (${changes.join(', ') || 'ללא תיקים'}). קואליציה: ${majorityInfo(s).paper} מנדטים`)
  return { joined: true, text: `${tg.shortName} הצטרפה לקואליציה${changes.length ? `: ${changes.join(' · ')}` : ''}.` }
}
