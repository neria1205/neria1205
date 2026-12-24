import { ensureCommittees } from './parliament'
import type { Bill, Committee, GameState } from '../types'
import { GameError } from '../types'
import { logEvent } from './log'
import { Rng } from './rng'
import { uid, clamp, round1 } from '../utils/misc'
import { withYou } from './career61'
import { SP } from './lobby'
import { CM, addRipe, ensureCommitteeState } from './committee61'
import { committeeAct } from './law61'
import { REAL_OUTLETS } from '../data/realMedia'

/** Special committees (ועדה מיוחדת): founded by the player (initiative) or demanded in coalition talks, with chair perks. */
const C = SP.committee
const need = (s: GameState) => {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק ח"כ מכהן/ת פועל/ת בוועדות.', 'NOT_MK')
  return { k, c }
}
export const specialCommittees = (s: GameState) => s.committees.filter(c => c.special)
export const mySpecial = (s: GameState) => specialCommittees(s).filter(c => c.chairId === s.career?.personId)
const hash = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0) / 4294967296 }

/** "chance the Knesset House Committee approves" - shown live in the UI; the roll itself uses the seeded Rng */
export function approvalOdds(s: GameState, focus: 'fast' | 'oversight'): { odds: number; parts: { label: string; value: number }[] } {
  const c = s.career; const O = C.odds; const inCo = !!c?.partyId && s.government.coalitionPartyIds.includes(c.partyId)
  const parts = [{ label: 'בסיס', value: O.base }, { label: 'המפלגה בקואליציה', value: inCo ? O.coalition : 0 }, { label: 'ח"כים איתך', value: round1(withYou(s).count * O.perMkWith) },
    { label: 'השפעה', value: round1((c?.influence ?? 0) * O.perInfluence) }, { label: focus === 'fast' ? 'חקיקה מהירה' : 'פיקוח ודיונים', value: focus === 'fast' ? O.fastPenalty : O.oversightBonus }]
  return { odds: Math.round(clamp(parts.reduce((a, x) => a + x.value, 0), O.min, O.max)), parts }
}
export function makeSpecial(s: GameState, name: string, topicId: string, focus: 'fast' | 'oversight', via: 'initiative' | 'coalition'): Committee {
  const T = SP.topics.find(x => x.id === topicId); if (!T) throw new GameError('נושא לא מוכר.', 'BAD_TOPIC')
  ensureCommittees(s); const me = s.career!.personId!
  const barred = new Set<string>([s.government.primeMinisterId, ...s.government.ministries.flatMap(x => [x.ministerId, ...(x.deputyIds ?? [])])].filter(Boolean) as string[])
  const members = s.members.filter(m => m.status === 'active' && m.id !== me && !barred.has(m.id)).map(m => ({ id: m.id, h: hash(m.id + name) })).sort((a, b) => a.h - b.h || a.id.localeCompare(b.id)).slice(0, C.size).map(x => x.id)
  const cm: Committee = { id: uid('cm'), name, topic: T.topic, chairId: me, memberIds: [me, ...members], special: { focus, month: s.career61?.month ?? 0, via } }
  s.committees.push(cm); return cm
}
const cleanName = (n: string) => { const v = n.trim().slice(0, C.nameMax); if (v.length < 3) throw new GameError('שם הוועדה קצר מדי.', 'BAD_NAME'); return v }

/** Path B: 1 action + influence; the House Committee decides by the displayed odds (seeded roll). */
export function proposeSpecial(s: GameState, a: { topicId: string; name: string; focus: 'fast' | 'oversight' }) {
  const { k, c } = need(s); const name = cleanName(a.name)
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (c.influence < C.influenceMin) throw new GameError(`צריך השפעה של ${C.influenceMin} לפחות.`, 'LOW_INFLUENCE')
  if (specialCommittees(s).length >= C.maxSpecial) throw new GameError(`אפשר להחזיק עד ${C.maxSpecial} ועדות מיוחדות.`, 'FULL')
  if (s.committees.some(x => x.name === name)) throw new GameError('כבר יש ועדה בשם הזה.', 'DUP')
  k.actionsLeft -= 1; c.influence = Math.max(0, c.influence - C.influenceCost)
  const { odds } = approvalOdds(s, a.focus)
  if (!new Rng(s).chance(odds / 100)) { logEvent(s, 'player', 'committee', `ועדת הכנסת דחתה את היוזמה להקים את ${name}`); k.committeeNote = `ועדת הכנסת דחתה את היוזמה (הסיכוי היה ${odds}%). אפשר לנסות שוב.`; return }
  makeSpecial(s, name, a.topicId, a.focus, 'initiative'); k.committeeNote = `הוועדה אושרה: ${name}`; logEvent(s, 'player', 'committee', `הוקמה ${name} בראשותך`)
}
/** Path A: save a demand for the next coalition talks */
export function setDemand(s: GameState, a: { topicId: string; name: string } | null) {
  const { k } = need(s)
  if (!a) { delete k.committeeDemand; return }
  if (!SP.topics.some(x => x.id === a.topicId)) throw new GameError('נושא לא מוכר.', 'BAD_TOPIC')
  k.committeeDemand = { topicId: a.topicId, name: cleanName(a.name) }
}
/** at the swearing-in: a coalition member with enough standing gets the demanded committee (mid-tier: above deputy, below minister) */
export function grantDemand(s: GameState): string | null {
  const k = s.career61; const c = s.career; const d = k?.committeeDemand; if (!k || !c || !d) return null
  const inCo = !!c.partyId && s.government.coalitionPartyIds.includes(c.partyId)
  delete k.committeeDemand
  if (!inCo || c.reputation < C.demandRep || specialCommittees(s).length >= C.maxSpecial || s.committees.some(x => x.name === d.name)) return 'הדרישה להקמת ועדה מיוחדת נדחתה במשא ומתן.'
  makeSpecial(s, d.name, d.topicId, 'fast', 'coalition'); logEvent(s, 'player', 'committee', `בהסכם הקואליציוני הוקמה ${d.name} בראשותך`)
  return `בהסכם הקואליציוני הוקמה ${d.name} ואתם עומדים בראשה.`
}

const mine = (s: GameState, id: string) => {
  const { k, c } = need(s); ensureCommittees(s); const cm = s.committees.find(x => x.id === id && x.special); if (!cm) throw new GameError('הוועדה לא נמצאה.', 'NO_COMMITTEE'); if (cm.chairId !== c.personId) throw new GameError('רק יו"ר הוועדה המיוחדת יכול/ה לעשות זאת.', 'NOT_CHAIR')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  return { k, c, cm }
}
const bill = (s: GameState, cm: Committee, id: string | undefined): Bill => {
  const b = s.bills.find(x => x.id === id); if (!b || b.stage !== 'committee' || (b.committeeId !== cm.id && b.topic !== cm.topic)) throw new GameError('ההצעה לא נמצאת בוועדה הזו.', 'NOT_IN_COMMITTEE')
  return b
}
/** chair perk: 2× ripeness for a matching bill of yours (once per bill); for others' bills it is a committee "support" push */
export function accelerate(s: GameState, committeeId: string, billId?: string) {
  const { k, cm } = mine(s, committeeId); const b = bill(s, cm, billId)
  if (b.author !== 'player') { committeeAct(s, b.id, 'support'); return }
  const x = (b.x ??= {}); x.acted ??= []; if (x.acted.includes('accel')) throw new GameError('כבר זירזתם את ההצעה הזו.', 'DONE')
  const st = ensureCommitteeState(s, b); x.acted.push('accel'); k.actionsLeft -= 1
  addRipe(s, b, Math.min(CM.needed, st.ripe * C.perks.accelerateMult) - st.ripe); logEvent(s, 'player', 'committee', `זירוז דיון ב${cm.name}: ${b.title}`)
}
/** chair perk: delay (bury) someone else's bill for a couple of months at a small coalition/media cost */
export function bury(s: GameState, committeeId: string, billId?: string) {
  const { k, c, cm } = mine(s, committeeId); const b = bill(s, cm, billId)
  if (b.author === 'player') throw new GameError('אין טעם לקבור הצעה שלכם.', 'OWN_BILL')
  const x = (b.x ??= {}); x.acted ??= []; if (x.acted.includes('bury')) throw new GameError('כבר עיכבתם את ההצעה הזו.', 'DONE')
  x.acted.push('bury'); k.actionsLeft -= 1; b.delayTurns += C.perks.buryMonths
  c.reputation = Math.max(0, round1(c.reputation - C.perks.buryRepHit)); c.closeness = Math.max(0, round1(c.closeness - C.perks.buryCoalitionHit))
  b.history.push({ date: s.currentDate, text: `נקברה בוועדה בידי יו"ר ${cm.name}` }); logEvent(s, 'player', 'committee', `עיכוב בוועדה: ${b.title}`)
}
/** chair perk: an open emergency hearing the media covers (real outlet headline); cooldown per committee */
export function emergency(s: GameState, committeeId: string) {
  const { k, c, cm } = mine(s, committeeId); const sp = cm.special!
  if (sp.lastEmergency !== undefined && k.month - sp.lastEmergency < C.perks.emergencyCooldown) throw new GameError(`דיון חירום אפשר רק פעם ב-${C.perks.emergencyCooldown} חודשים.`, 'COOLDOWN')
  sp.lastEmergency = k.month; k.actionsLeft -= 1
  const outlet = new Rng(s).pick(REAL_OUTLETS).name
  c.recognition = Math.min(100, c.recognition + C.perks.emergencyRecognition); c.reputation = Math.min(100, c.reputation + C.perks.emergencyReputation)
  for (const id of cm.memberIds) if (k.trust[id] !== undefined) k.trust[id] = Math.min(100, k.trust[id] + C.perks.emergencyTrust)
  logEvent(s, 'player', 'committee', `דיון חירום פתוח ב${cm.name} סוקר ב${outlet}`)
}
