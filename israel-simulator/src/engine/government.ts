import type { GameState, Ministry, Politician, ExtraPosition, PositionKind, Agreement, AgreementCategory } from '../types'
import { remember } from './memory'
import { GameError } from '../types'
import { domainOfMinistry } from './cabinet24'
import { uid } from '../utils/misc'
import { inCoalition } from './coalition'

/** All functions here mutate the (already cloned) draft state and throw GameError on invalid input. */

const pol = (s: GameState, id: string): Politician => {
  const p = s.politicians.find(x => x.id === id)
  if (!p) throw new GameError('הפוליטיקאי לא נמצא במאגר.', 'MISSING_POLITICIAN')
  return p
}
const ministry = (s: GameState, id: string): Ministry => {
  const m = s.government.ministries.find(x => x.id === id)
  if (!m) throw new GameError('המשרד לא נמצא.', 'MISSING_MINISTRY')
  return m
}
export const ministriesOf = (s: GameState, politicianId: string) =>
  s.government.ministries.filter(m => m.active && m.ministerId === politicianId)

export function holdsAnyPost(s: GameState, politicianId: string): boolean {
  const g = s.government
  return g.primeMinisterId === politicianId || g.ministries.some(m => m.ministerId === politicianId || m.deputyIds.includes(politicianId))
    || g.extraPositions.some(e => e.holderId === politicianId)
}

export function setPrimeMinister(s: GameState, politicianId: string) {
  const p = pol(s, politicianId)
  s.government.primeMinisterId = p.id
  p.history.push({ date: s.currentDate, text: 'מונה לראש ממשלה' })
}

/** Appoint a minister. A person may only hold a second portfolio with allowMultiple (explicit override). */
export function appointMinister(s: GameState, ministryId: string, politicianId: string, opts: { allowMultiple?: boolean; allowOutsideCoalition?: boolean } = {}) {
  const m = ministry(s, ministryId); const p = pol(s, politicianId)
  if (!m.active) throw new GameError('המשרד אינו פעיל.')
  if (p.partyId && !inCoalition(s, p.partyId) && !opts.allowOutsideCoalition)
    throw new GameError(`${p.name} שייך/ת למפלגה שאינה בקואליציה. אפשר למנות רק בהרשאת כל-יכול.`, 'OUTSIDE_COALITION')
  const held = ministriesOf(s, p.id).filter(x => x.id !== m.id)
  if (held.length && !opts.allowMultiple)
    throw new GameError(`${p.name} כבר מכהן/ת כשר/ה ב${held.map(h => h.name).join(', ')}. כדי למנות לשני תיקים יש לאשר במפורש.`, 'DOUBLE_PORTFOLIO')
  m.ministerId = p.id
  remember(s, p.id, { kind: 'promoted', text: `מונה לשר ${m.name}`, weight: 0.6 })
  m.deputyIds = m.deputyIds.filter(d => d !== p.id)
  const mk = s.members?.find(x => x.id === p.id); if (mk) mk.rebel = false // appointment ends a rebellion
  p.history.push({ date: s.currentDate, text: `מונה לשר ${m.name}` })
}

export function dismissMinister(s: GameState, ministryId: string) {
  const m = ministry(s, ministryId)
  if (!m.ministerId) throw new GameError('אין שר מכהן במשרד זה.')
  const p = s.politicians.find(x => x.id === m.ministerId)
  p?.history.push({ date: s.currentDate, text: `פוטר/התפטר מתפקיד שר ${m.name}` })
  remember(s, p?.id, { kind: 'dismissed', text: `הוצא מתפקיד שר ${m.name}`, weight: 0.8 })
  m.ministerId = null
}

export function appointDeputy(s: GameState, ministryId: string, politicianId: string) {
  const m = ministry(s, ministryId); pol(s, politicianId)
  if (m.ministerId === politicianId) throw new GameError('השר לא יכול לשמש גם סגן במשרדו.')
  if (!m.deputyIds.includes(politicianId)) m.deputyIds.push(politicianId)
}
export function removeDeputy(s: GameState, ministryId: string, politicianId: string) {
  const m = ministry(s, ministryId); m.deputyIds = m.deputyIds.filter(d => d !== politicianId)
}

export function createMinistry(s: GameState, name: string): Ministry {
  const n = name.trim()
  if (!n) throw new GameError('יש להזין שם למשרד.')
  if (s.government.ministries.some(m => m.active && m.name === n)) throw new GameError('כבר קיים משרד בשם זה.')
  const m: Ministry = { id: uid('min'), domainId: domainOfMinistry(n)?.id, name: n, ministerId: null, deputyIds: [], active: true }
  s.government.ministries.push(m); return m
}
export function renameMinistry(s: GameState, id: string, name: string) {
  const n = name.trim(); if (!n) throw new GameError('יש להזין שם למשרד.')
  if (s.government.ministries.some(m => m.active && m.name === n && m.id !== id)) throw new GameError('כבר קיים משרד בשם זה.')
  ministry(s, id).name = n
}
export function abolishMinistry(s: GameState, id: string) {
  const m = ministry(s, id)
  if (m.ministerId) pol(s, m.ministerId).history.push({ date: s.currentDate, text: `המשרד ${m.name} בוטל` })
  m.active = false; m.ministerId = null; m.deputyIds = []
}
/** Merge `fromId` into `intoId`; the target keeps its minister (or inherits the source's if vacant). */
export function mergeMinistries(s: GameState, fromId: string, intoId: string, newName?: string) {
  if (fromId === intoId) throw new GameError('לא ניתן לאחד משרד עם עצמו.')
  const from = ministry(s, fromId); const into = ministry(s, intoId)
  if (!into.ministerId && from.ministerId) into.ministerId = from.ministerId
  for (const d of from.deputyIds) if (d !== into.ministerId && !into.deputyIds.includes(d)) into.deputyIds.push(d)
  if (newName?.trim()) into.name = newName.trim()
  from.active = false; from.ministerId = null; from.deputyIds = []
}

export function addExtraPosition(s: GameState, kind: PositionKind, title: string, holderId: string | null): ExtraPosition {
  if (!title.trim()) throw new GameError('יש להזין כותרת לתפקיד.')
  if (holderId) pol(s, holderId)
  const e = { id: uid('pos'), kind, title: title.trim(), holderId }
  s.government.extraPositions.push(e); return e
}
export function setExtraHolder(s: GameState, id: string, holderId: string | null) {
  const e = s.government.extraPositions.find(x => x.id === id); if (!e) throw new GameError('התפקיד לא נמצא.')
  if (holderId) pol(s, holderId)
  e.holderId = holderId
}
export function removeExtraPosition(s: GameState, id: string) {
  s.government.extraPositions = s.government.extraPositions.filter(e => e.id !== id)
}

import { dueFor } from './commitments'
export function addAgreement(s: GameState, a: { category: AgreementCategory; text: string; partyId: string | null; tag?: string }): Agreement {
  if (!a.text.trim()) throw new GameError('יש להזין נוסח להסכם.')
  const ag: Agreement = { id: uid('agr'), category: a.category, text: a.text.trim(), partyId: a.partyId, tag: a.tag ?? a.category, fulfilled: null, signedDate: s.currentDate }
  const due = dueFor({ category: a.category, tag: a.tag }, s.currentDate); if (due) ag.dueDate = due
  s.government.agreements.push(ag); return ag
}
export function removeAgreement(s: GameState, id: string) { s.government.agreements = s.government.agreements.filter(a => a.id !== id) }

/** Remove every government post held by a politician (used when a party leaves / PM replaced). */
export function stripPosts(s: GameState, politicianId: string) {
  for (const m of s.government.ministries) {
    if (m.ministerId === politicianId) m.ministerId = null
    m.deputyIds = m.deputyIds.filter(d => d !== politicianId)
  }
  for (const e of s.government.extraPositions) if (e.holderId === politicianId) e.holderId = null
}
export function stripPartyPosts(s: GameState, partyId: string) {
  for (const p of s.politicians.filter(x => x.partyId === partyId)) stripPosts(s, p.id)
}

export function createPolitician(s: GameState, data: { name: string; partyId: string | null; position?: string }): Politician {
  if (!data.name.trim()) throw new GameError('יש להזין שם.')
  if (data.partyId && !s.parties.some(p => p.id === data.partyId)) throw new GameError('המפלגה לא קיימת.')
  const party = s.parties.find(p => p.id === data.partyId)
  const p: Politician = {
    id: uid('p'), name: data.name.trim(), partyId: data.partyId, position: data.position ?? (data.partyId ? 'חבר כנסת' : 'מועמד עצמאי'),
    ambitions: 'לא הוגדר', loyalty: 60, popularity: 35, influence: 30, leadership: 50, personality: 'דמות שנוצרה על ידי השחקן',
    relationships: {}, rivalries: [], positions: party ? { ...party.positions } : { security: 0, economy: 0, religion: 0, judiciary: 0 },
    redLines: [], history: [{ date: s.currentDate, text: 'נוצר/ה על ידי השחקן' }], source: 'player',
  }
  s.politicians.push(p); return p
}
