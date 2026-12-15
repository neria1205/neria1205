import type { GameState, Party, Stance } from '../types'
import { GameError } from '../types'
import { clone, uid, clamp, round1 } from '../utils/misc'
import { runAction } from './action'
import { interpretText } from './interpret'
import { startCampaign } from './campaign'
import { appointMinister, createPolitician, dismissMinister, setPrimeMinister, stripPosts } from './government'
import { leaveCoalition } from './politics'
import { isHexColor } from '../utils/partyColors'
import { newGame } from './init'
import { advanceTurn } from './turn'
import { majorityInfo } from './coalition'
import { moveMember, partyMembers, syncSeats } from './members'

/** Omnipotent commands. Each returns a NEW state; `simulate` controls whether consequences are simulated. */
function sim(s: GameState) { return s.settings.simulateOverrides }

export function dissolveKnesset(input: GameState, reason = 'פיזור הכנסת בהחלטת השחקן') {
  const s = clone(input)
  startCampaign(s, reason); return { state: s, message: 'הכנסת פוזרה. נפתח קמפיין בחירות.' }
}

export function replacePrimeMinister(input: GameState, politicianId: string) {
  const s = clone(input); const p = s.politicians.find(x => x.id === politicianId)
  if (!p) throw new GameError('המועמד לא נמצא.')
  const old = s.politicians.find(x => x.id === s.government.primeMinisterId)
  setPrimeMinister(s, politicianId)
  if (p.partyId && !s.government.coalitionPartyIds.includes(p.partyId) && s.phase === 'simulation') {
    s.government.coalitionPartyIds.push(p.partyId); s.government.externalSupportPartyIds = s.government.externalSupportPartyIds.filter(x => x !== p.partyId)
  }
  stripPosts(s, p.id)
  let report = null
  if (s.phase === 'simulation' && sim(s)) {
    report = runAction(s, { label: `החלפת ראש הממשלה: ${old?.name ?? '—'} → ${p.name}`, kind: 'command', stance: { ...p.positions }, strength: 0.9, effects: [{ key: 'publicTrust', delta: -1, reason: 'החלפת ראש ממשלה יוצרת אי-ודאות' }], overridden: true, actors: p.partyId ? [p.partyId] : [] })
    for (const q of s.parties) if (s.government.coalitionPartyIds.includes(q.id) && old?.partyId === q.id && q.id !== p.partyId) { q.loyalty = clamp(q.loyalty - 12); q.satisfaction = clamp(q.satisfaction - 10); q.reasonLog.unshift({ date: s.currentDate, text: 'ראש הממשלה מהמפלגה הוחלף' }) }
  } else s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `מונה ראש ממשלה: ${p.name}` })
  s.lastReport = report ?? s.lastReport
  return { state: s, message: `${p.name} מונה לראש ממשלה.`, report }
}

export function fireMinister(input: GameState, ministryId: string) {
  const s = clone(input); const m = s.government.ministries.find(x => x.id === ministryId)
  if (!m?.ministerId) throw new GameError('אין שר מכהן במשרד זה.')
  const pol = s.politicians.find(p => p.id === m.ministerId)
  dismissMinister(s, ministryId)
  const party = s.parties.find(p => p.id === pol?.partyId)
  if (party && s.government.coalitionPartyIds.includes(party.id) && sim(s)) {
    party.satisfaction = clamp(party.satisfaction - 8); party.loyalty = clamp(party.loyalty - 5)
    party.reasonLog.unshift({ date: s.currentDate, text: `השר ${pol?.name} פוטר ממשרד ${m.name}` })
  }
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `פיטורי השר ${pol?.name} (${m.name})` })
  return { state: s, message: `${pol?.name} פוטר/ה ממשרד ${m.name}.` }
}

export function appointMinisterCmd(input: GameState, ministryId: string, politicianId: string, allowOutside = false) {
  const s = clone(input)
  appointMinister(s, ministryId, politicianId, { allowOutsideCoalition: allowOutside || s.settings.omnipotent })
  const pol = s.politicians.find(p => p.id === politicianId)!; const m = s.government.ministries.find(x => x.id === ministryId)!
  const party = s.parties.find(p => p.id === pol.partyId)
  if (party && s.government.coalitionPartyIds.includes(party.id) && s.phase === 'simulation' && sim(s)) party.satisfaction = clamp(party.satisfaction + 4)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `מינוי ${pol.name} לשר ${m.name}` })
  return { state: s, message: `${pol.name} מונה/תה לשר/ה ${m.name}.` }
}

export function setCoalition(input: GameState, partyId: string, join: boolean, opts: { external?: boolean } = {}) {
  const s = clone(input); const p = s.parties.find(x => x.id === partyId)
  if (!p) throw new GameError('המפלגה לא קיימת.')
  const g = s.government
  const pmParty = s.politicians.find(x => x.id === g.primeMinisterId)?.partyId
  if (!join && pmParty === partyId) throw new GameError('אי אפשר להוציא את מפלגת ראש הממשלה מהקואליציה. יש להחליף קודם את ראש הממשלה.')
  if (join) {
    g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== partyId)
    if (opts.external) g.externalSupportPartyIds.push(partyId)
    else if (!g.coalitionPartyIds.includes(partyId)) g.coalitionPartyIds.push(partyId)
    if (p.seats <= 0) throw new GameError('למפלגה אין מנדטים בכנסת.')
    p.status = 'supportive'
  } else {
    if (s.phase === 'simulation' && g.coalitionPartyIds.includes(partyId)) leaveCoalition(s, partyId, `${p.shortName} הוצאה מהקואליציה בהחלטת ראש הממשלה.`)
    else { g.coalitionPartyIds = g.coalitionPartyIds.filter(x => x !== partyId); for (const pol of s.politicians.filter(x => x.partyId === partyId)) stripPosts(s, pol.id) }
    g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== partyId)
  }
  if (s.phase === 'simulation' && sim(s)) {
    p.reasonLog.unshift({ date: s.currentDate, text: join ? 'הצטרפה לקואליציה' : 'הוצאה מהקואליציה' })
    for (const q of s.parties) if (s.government.coalitionPartyIds.includes(q.id) && q.id !== partyId) {
      const diff = Math.abs(q.positions.religion - p.positions.religion) + Math.abs(q.positions.security - p.positions.security)
      if (join && diff > 170) { q.satisfaction = clamp(q.satisfaction - 6); q.reasonLog.unshift({ date: s.currentDate, text: `מתנגדת להצטרפות ${p.shortName}` }) }
    }
  }
  const m = majorityInfo(s)
  return { state: s, message: `${p.shortName} ${join ? (opts.external ? 'תומכת מבחוץ' : 'הצטרפה לקואליציה') : 'אינה בקואליציה'}. קואליציה: ${m.paper} מנדטים.` }
}

export interface PartyDraft { name: string; shortName?: string; hebrewName: string; color: string; seats: number; leaderName?: string; spectrum?: number; positions?: Partial<Party['positions']>; ideology?: string; takeSeatsFrom?: string }
export function createParty(input: GameState, d: PartyDraft) {
  const s = clone(input)
  if (!d.hebrewName.trim()) throw new GameError('יש להזין שם למפלגה.')
  if (!isHexColor(d.color)) throw new GameError('צבע לא תקין (פורמט #RRGGBB).')
  if (s.parties.some(p => p.hebrewName === d.hebrewName.trim())) throw new GameError('כבר קיימת מפלגה בשם זה.')
  if (!Number.isInteger(d.seats) || d.seats < 0 || d.seats > 120) throw new GameError('מספר מנדטים לא תקין.')
  const id = uid('party')
  const positions = { security: 0, economy: 0, religion: 0, judiciary: 0, ...d.positions }
  const party: Party = {
    id, name: d.name.trim() || d.hebrewName.trim(), shortName: d.shortName?.trim() || d.hebrewName.trim(), hebrewName: d.hebrewName.trim(), leaderId: null, color: d.color,
    seats: 0, ideology: d.ideology ?? 'מפלגה חדשה', spectrum: d.spectrum ?? 50, positions, popularity: 0, unity: 70, loyalty: 60, satisfaction: 60, ambition: 50, status: 'supportive',
    history: [], reasonLog: [], source: 'player',
  }
  s.parties.push(party)
  if (d.leaderName?.trim()) { const l = createPolitician(s, { name: d.leaderName, partyId: id, position: 'יו"ר המפלגה' }); party.leaderId = l.id }
  if (d.seats > 0) {
    if (!d.takeSeatsFrom) throw new GameError('כדי להעניק מנדטים יש לבחור מפלגה שמהן יילקחו (הסכום חייב להישאר 120).')
    transferSeats(s, d.takeSeatsFrom, id, d.seats)
  }
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `נוצרה מפלגה: ${party.hebrewName}` })
  return { state: s, message: `המפלגה ${party.hebrewName} נוצרה.` }
}

function transferSeats(s: GameState, fromId: string, toId: string, n: number) {
  const from = s.parties.find(p => p.id === fromId); const to = s.parties.find(p => p.id === toId)
  if (!from || !to) throw new GameError('מפלגה לא קיימת.')
  if (from.seats < n) throw new GameError(`ל${from.hebrewName} אין מספיק מנדטים (${from.seats}).`)
  // members follow the seats: the lowest-ranked non-leader members of the source party move
  const movable = partyMembers(s, from.id).filter(m => m.id !== from.leaderId).sort((a, b) => b.originalListPosition - a.originalListPosition).slice(0, n)
  for (const m of movable) moveMember(s, m.id, to.id, false)
  if (movable.length < n) { from.seats -= n - movable.length; to.seats += n - movable.length }
  const mv = Math.min(from.popularity, (n / 120) * 100); from.popularity = round1(from.popularity - mv); to.popularity = round1(to.popularity + mv)
  if (from.seats === 0) s.government.coalitionPartyIds = s.government.coalitionPartyIds.filter(x => x !== from.id)
}

export function mergeParties(input: GameState, aId: string, bId: string, name: string, color: string) {
  const s = clone(input)
  const a = s.parties.find(p => p.id === aId); const b = s.parties.find(p => p.id === bId)
  if (!a || !b || a.id === b.id) throw new GameError('יש לבחור שתי מפלגות שונות.')
  if (!isHexColor(color)) throw new GameError('צבע לא תקין.')
  if (!name.trim()) throw new GameError('יש להזין שם למפלגה המאוחדת.')
  const tot = a.seats + b.seats
  const wa = a.seats || 1, wb = b.seats || 1
  const mixPos = (k: keyof Party['positions']) => Math.round((a.positions[k] * wa + b.positions[k] * wb) / (wa + wb))
  for (const m of partyMembers(s, b.id)) moveMember(s, m.id, a.id, false)
  a.hebrewName = name.trim(); a.name = name.trim(); a.shortName = name.trim(); a.color = color; a.seats = tot
  a.positions = { security: mixPos('security'), economy: mixPos('economy'), religion: mixPos('religion'), judiciary: mixPos('judiciary') }
  a.spectrum = Math.round((a.spectrum * wa + b.spectrum * wb) / (wa + wb)); a.popularity = round1(a.popularity + b.popularity); a.unity = clamp(Math.min(a.unity, b.unity) - 8)
  a.ideology = `${a.ideology} + ${b.ideology}`
  for (const p of s.politicians) if (p.partyId === b.id) p.partyId = a.id
  const g = s.government
  if (g.coalitionPartyIds.includes(b.id) && !g.coalitionPartyIds.includes(a.id)) g.coalitionPartyIds.push(a.id)
  g.coalitionPartyIds = g.coalitionPartyIds.filter(x => x !== b.id); g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== b.id && x !== a.id || (x === a.id && false))
  for (const ag of g.agreements) if (ag.partyId === b.id) ag.partyId = a.id
  s.parties = s.parties.filter(p => p.id !== b.id)
  syncSeats(s)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `איחוד מפלגות: ${name.trim()}` })
  return { state: s, message: `המפלגות אוחדו ל"${name.trim()}" (${tot} מנדטים).` }
}

export function splitParty(input: GameState, partyId: string, seatsToNew: number, newName: string, color: string, leaderName?: string) {
  const s = clone(input); const p = s.parties.find(x => x.id === partyId)
  if (!p) throw new GameError('המפלגה לא קיימת.')
  if (!Number.isInteger(seatsToNew) || seatsToNew < 1 || seatsToNew >= p.seats) throw new GameError(`מספר המנדטים לפלג חייב להיות בין 1 ל-${p.seats - 1}.`)
  const r = createParty(s, { name: newName, hebrewName: newName, color, seats: 0, leaderName, positions: { ...p.positions }, spectrum: clamp(p.spectrum + 6), ideology: `פלג של ${p.shortName}` })
  const np = r.state.parties[r.state.parties.length - 1]
  transferSeats(r.state, p.id, np.id, seatsToNew)
  const split = r.state
  split.parties.find(x => x.id === p.id)!.unity = clamp(p.unity - 15)
  split.timeline.push({ id: uid('tl'), date: split.currentDate, kind: 'command', text: `פיצול ${p.shortName}: ${newName}` })
  return { state: split, message: `${newName} פרשה מ${p.shortName} עם ${seatsToNew} מנדטים (המפלגה החדשה מחוץ לקואליציה).` }
}

export function renameParty(input: GameState, id: string, patch: Partial<Pick<Party, 'hebrewName' | 'shortName' | 'name' | 'color' | 'ideology'>>) {
  const s = clone(input); const p = s.parties.find(x => x.id === id); if (!p) throw new GameError('המפלגה לא קיימת.')
  if (patch.color && !isHexColor(patch.color)) throw new GameError('צבע לא תקין (#RRGGBB).')
  if (patch.hebrewName !== undefined && !patch.hebrewName.trim()) throw new GameError('השם לא יכול להיות ריק.')
  Object.assign(p, patch)
  return { state: s, message: 'הפרטים עודכנו.' }
}

export function removeParty(input: GameState, id: string) {
  const s = clone(input); const p = s.parties.find(x => x.id === id); if (!p) throw new GameError('המפלגה לא קיימת.')
  if (p.seats > 0 && s.phase !== 'election' && s.phase !== 'campaign') throw new GameError('אפשר להסיר מפלגה עם מנדטים רק בשלב הבחירות. העבירו קודם את המנדטים.')
  for (const m of s.members) if (m.currentPartyId === id && m.status === 'active') m.status = 'replaced'
  s.parties = s.parties.filter(x => x.id !== id)
  const g = s.government; g.coalitionPartyIds = g.coalitionPartyIds.filter(x => x !== id); g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== id)
  g.agreements = g.agreements.filter(a => a.partyId !== id)
  for (const pol of s.politicians) if (pol.partyId === id) { stripPosts(s, pol.id); if (g.primeMinisterId === pol.id) g.primeMinisterId = null; pol.partyId = null }
  return { state: s, message: 'המפלגה הוסרה.' }
}

/** Free-text "change political reality" / "pass legislation": interpreted, applied, consequences optional. */
export function changeReality(input: GameState, text: string, kind: 'reality' | 'legislation') {
  if (text.trim().length < 3) throw new GameError('יש לנסח את הפקודה.')
  const s = clone(input); const it = interpretText(text)
  const label = kind === 'legislation' ? `חקיקה: ${text.trim().slice(0, 70)}` : `שינוי מציאות: ${text.trim().slice(0, 70)}`
  const stance: Stance = sim(s) ? it.stance : {}
  const report = runAction(s, { label, kind: 'command', stance, effects: it.effects, strength: kind === 'legislation' ? 1 : 0.8, overridden: true, volatility: it.volatility })
  if (!sim(s)) report.interpretation = 'פקודה ללא סימולציית השלכות (כבוי בהגדרות).'
  report.interpretation += ` · ${it.notes.join(' · ')}`
  s.lastReport = report
  return { state: s, message: `הפקודה בוצעה. ${it.notes[0] ?? ''}`, report }
}

export function togglePause(input: GameState) { const s = clone(input); s.settings.paused = !s.settings.paused; return { state: s, message: s.settings.paused ? 'הסימולציה הושהתה.' : 'ההשהיה בוטלה.' } }
export function forceAdvance(input: GameState) { const r = advanceTurn(input, { force: true }); return { state: r.state, message: 'הזמן התקדם. ' + r.summary.lines[0], summary: r.summary } }
export function restartSimulation(input: GameState) { return { state: newGame(input.name, input.seed), message: 'המשחק אותחל.' } }
