import { plenumClosed } from './calendar61'
import type { Bill, BillStage, BillTopic, Committee, Effect, GameState, KnessetMember, Politician, Stance } from '../types'
import { GameError } from '../types'
import { clamp, round1, uid } from '../utils/misc'
import { Rng } from './rng'
import { assertDirect } from './powers'
import { logEvent } from './log'
import { alignment } from './politics'
import { applyPledgesToTally, applyPlayerVote, recordPlayerVote, resolveBillPledges } from './pledges'
import { judicialTick, reviewOnPass } from './judicial'
import { runAction } from './action'
import { partyMembers, mkBillDelta } from './members'
import { remember, traitsOf, grievance } from './memory'
import { scandalTick } from './scandal'
import { afterRollCall, applyPairAndRoll, clearBillRequests, committeeForBill, enactLaw, lawTick, takeBias, coLean } from './law61'

/**
 * PARLIAMENT ENGINE – bills, readings, committees. Votes are computed from party positions, coalition discipline,
 * rebels and the sponsor; the player can let the simulation vote, or decide any vote (god mode). Bill texts are
 * generic FICTIONAL game proposals – they do not claim to describe real legislation.
 */
export const TOPIC_LABEL: Record<BillTopic, string> = { economy: 'כלכלה', security: 'ביטחון', religion: 'דת ומדינה', judiciary: 'משפט וממשל', society: 'חברה ורווחה' }
export const STAGE_LABEL: Record<BillStage, string> = { proposed: 'קריאה ראשונה', committee: 'בוועדה', final: 'קריאה שנייה ושלישית', passed: 'התקבל', failed: 'נפל', withdrawn: 'נמשך' }
import { applyLobbyToTally } from './lobby'
import { applyPlan, blocksBudget } from './realism3'
import { ensureGovernance, religionWeight } from './realism2'
import { isFreeVote, committeeLean, needsMinisterialReview, ministerialReview, ministerialDelay, norwegianTick } from './realism1'
import cfg61 from '../../config/career61.json'
const COALITION_BLOCK = (cfg61 as { bill: { coalitionBlock: number } }).bill.coalitionBlock
const E = (key: Effect['key'], delta: number, reason: string): Effect => ({ key, delta, reason })

interface Tpl { title: string; topic: BillTopic; stance: Stance; effects: Effect[]; cost: number }
export const TEMPLATES: Tpl[] = [
  { title: 'הצעת חוק להפחתת מסים לעסקים קטנים', topic: 'economy', stance: { economy: 65 }, effects: [E('investment', 2, 'הקלה לעסקים'), E('deficit', 0.3, 'אובדן הכנסות')], cost: 0.3 },
  { title: 'הצעת חוק להעלאת שכר המינימום', topic: 'economy', stance: { economy: -55 }, effects: [E('socialCohesion', 1, 'שיפור מצב עובדים'), E('inflation', 0.2, 'לחץ שכר')], cost: 0.1 },
  { title: 'הצעת חוק לפיקוח על מחירי הדיור', topic: 'economy', stance: { economy: -35 }, effects: [E('housingIndex', -2, 'פיקוח על מחירים'), E('investment', -1, 'חשש יזמים')], cost: 0.1 },
  { title: 'הצעת חוק לשיפור תשתיות התחבורה', topic: 'economy', stance: { economy: -15 }, effects: [E('infrastructure', 2, 'השקעה בתשתיות'), E('deficit', 0.3, 'עלות')], cost: 0.4 },
  { title: 'הצעת חוק להגדלת תקציב הביטחון', topic: 'security', stance: { security: 70 }, effects: [E('securityCondition', 2, 'חיזוק הצבא'), E('deficit', 0.4, 'עלות')], cost: 0.5 },
  { title: 'הצעת חוק לחיזוק ההגנה האזרחית', topic: 'security', stance: { security: 40 }, effects: [E('securityCondition', 1.5, 'מוכנות אזרחית'), E('deficit', 0.2, 'עלות')], cost: 0.2 },
  { title: 'הצעת חוק להרחבת שירות המילואים', topic: 'security', stance: { security: 55, religion: -20 }, effects: [E('securityCondition', 1.5, 'כוח אדם'), E('socialCohesion', -0.5, 'מחלוקת')], cost: 0.2 },
  { title: 'הצעת חוק לגיוס כלל האוכלוסייה', topic: 'religion', stance: { religion: -60, security: 30 }, effects: [E('socialCohesion', -1, 'מתח סביב הגיוס'), E('securityCondition', 1, 'כוח אדם')], cost: 0.1 },
  { title: 'הצעת חוק להגנה על מעמד המוסדות הדתיים', topic: 'religion', stance: { religion: 65 }, effects: [E('socialCohesion', -0.6, 'פולמוס דת ומדינה')], cost: 0.2 },
  { title: 'הצעת חוק לפתיחת תחבורה ציבורית בשבת', topic: 'religion', stance: { religion: -55 }, effects: [E('socialCohesion', -0.8, 'מחלוקת'), E('infrastructure', 0.5, 'שירות נוסף')], cost: 0.1 },
  { title: 'הצעת חוק לשינוי הרכב ועדת המינויים', topic: 'judiciary', stance: { judiciary: 60 }, effects: [E('publicTrust', -1.5, 'מחלוקת חוקתית'), E('socialCohesion', -1, 'קיטוב')], cost: 0 },
  { title: 'הצעת חוק להרחבת השקיפות הממשלתית', topic: 'judiciary', stance: { judiciary: -30 }, effects: [E('publicTrust', 1.5, 'שקיפות')], cost: 0 },
  { title: 'הצעת חוק להגבלת כהונת ראש הממשלה ל-8 שנים', topic: 'judiciary', stance: { judiciary: -20 }, effects: [E('publicTrust', 1, 'רפורמה שלטונית')], cost: 0 },
  { title: 'הצעת חוק להרחבת שירותי הבריאות בפריפריה', topic: 'society', stance: { economy: -35 }, effects: [E('healthcare', 2.5, 'שירות בפריפריה'), E('deficit', 0.3, 'עלות')], cost: 0.4 },
  { title: 'הצעת חוק לחינוך חינם מגיל לידה', topic: 'society', stance: { economy: -40 }, effects: [E('education', 2.5, 'נגישות'), E('deficit', 0.4, 'עלות')], cost: 0.5 },
  { title: 'הצעת חוק לתוספת קצבאות לקשישים', topic: 'society', stance: { economy: -45 }, effects: [E('socialCohesion', 1.2, 'סיוע לקשישים'), E('deficit', 0.3, 'עלות')], cost: 0.3 },
  { title: 'הצעת חוק להורדת אחוז החסימה ל-2%', topic: 'judiciary', stance: { judiciary: -10 }, effects: [E('socialCohesion', 0.3, 'ייצוג רחב יותר')], cost: 0 },
  { title: 'הצעת חוק להעלאת אחוז החסימה ל-4%', topic: 'judiciary', stance: { judiciary: 15 }, effects: [E('socialCohesion', -0.3, 'פחות ייצוג למיעוטים')], cost: 0 },
  { title: 'הצעת חוק הנאשם: מניעת הרכבת ממשלה על ידי נאשם', topic: 'judiciary', stance: { judiciary: -35 }, effects: [], cost: 0 },
  { title: 'הצעת חוק פסקת ההתגברות', topic: 'judiciary', stance: { judiciary: 70 }, effects: [], cost: 0 },
  { title: 'הצעת חוק להרחבת הביקורת השיפוטית', topic: 'judiciary', stance: { judiciary: -60 }, effects: [], cost: 0 },
  { title: 'הצעת חוק לשילוב החברה הערבית בכלכלה', topic: 'society', stance: { economy: -30, security: -30 }, effects: [E('socialCohesion', 1.5, 'שילוב'), E('gdpGrowth', 0.2, 'פוטנציאל צמיחה')], cost: 0.3 },
]
const COMMITTEES: { name: string; topic: BillTopic | null }[] = [
  { name: 'ועדת הכספים', topic: 'economy' }, { name: 'ועדת הכלכלה', topic: 'economy' }, { name: 'ועדת החוץ והביטחון', topic: 'security' },
  { name: 'ועדת החוקה, חוק ומשפט', topic: 'judiciary' }, { name: 'ועדת הפנים', topic: 'society' }, { name: 'ועדת העבודה והרווחה', topic: 'society' },
  { name: 'ועדת החינוך', topic: 'society' }, { name: 'ועדת הבריאות', topic: 'society' }, { name: 'ועדת ביקורת המדינה', topic: null }, { name: 'ועדת הדת והמסורת (משחק)', topic: 'religion' },
]
const pol = (s: GameState, id: string | null) => s.politicians.find(p => p.id === id)
/** characters switched to 'player' or 'off' never initiate actions on their own */
export const canAct = (p: { autonomy?: string }) => p.autonomy !== 'off' && p.autonomy !== 'player'
const inCo = (s: GameState, id: string | null) => !!id && s.government.coalitionPartyIds.includes(id)

/** Create/refresh the standing committees. Chairs are spread over coalition parties by size; state-control goes to the largest opposition party. */
export function ensureCommittees(s: GameState) {
  if (s.committees.length) return
  const co = s.parties.filter(p => inCo(s, p.id) && p.seats > 0); const opp = s.parties.filter(p => !inCo(s, p.id) && p.seats > 0).sort((a, b) => b.seats - a.seats)
  const held = new Map<string, number>(); const taken = new Set<string>()
  const posts = new Set<string>([s.government.primeMinisterId, ...s.government.ministries.flatMap(m => [m.ministerId, ...(m.deputyIds ?? [])])].filter(Boolean) as string[])
  const leaders = new Set(s.parties.map(p => p.leaderId).filter(Boolean) as string[])
  /** permanent seats per MK: ministers/deputies 0, party and opposition leaders at most 1, everyone else at most 3 */
  const cap = (id: string) => posts.has(id) ? 0 : leaders.has(id) ? 1 : 3
  const used = new Map<string, number>(); const room = (id: string) => (used.get(id) ?? 0) < cap(id)
  const pick = (partyId: string) => partyMembers(s, partyId).filter(m => room(m.id) && !taken.has(m.id)).sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0) || b.politicalInfluence - a.politicalInfluence)[0]
  const total = s.parties.reduce((t, p) => t + p.seats, 0) || 1
  for (const c of COMMITTEES) {
    const pool = c.topic === null ? opp.slice(0, 1) : co
    const party = [...pool].sort((a, b) => (held.get(a.id) ?? 0) / a.seats - (held.get(b.id) ?? 0) / b.seats)[0]
    const chair = party ? pick(party.id) : undefined
    const memberIds: string[] = []
    if (chair) { taken.add(chair.id); held.set(party!.id, (held.get(party!.id) ?? 0) + 1); used.set(chair.id, (used.get(chair.id) ?? 0) + 1); memberIds.push(chair.id) }
    for (const p of s.parties.filter(x => x.seats > 0)) {
      const want = Math.max(0, Math.round((p.seats / total) * 11)); const here = new Set(memberIds)
      const cands = partyMembers(s, p.id).filter(m => room(m.id) && !here.has(m.id)).sort((x, y) => (used.get(x.id) ?? 0) - (used.get(y.id) ?? 0) || y.politicalInfluence - x.politicalInfluence)
      let have = memberIds.filter(id => s.members.find(m => m.id === id)?.currentPartyId === p.id).length
      for (const m of cands) { if (have >= want) break; memberIds.push(m.id); used.set(m.id, (used.get(m.id) ?? 0) + 1); have++ }
    }
    s.committees.push({ id: uid('cm'), name: c.name, topic: c.topic, chairId: chair?.id ?? null, memberIds })
  }
}
export function setCommitteeChair(s: GameState, committeeId: string, personId: string | null) {
  assertDirect(s, 'committees')
  const c = s.committees.find(x => x.id === committeeId); if (!c) throw new GameError('הוועדה לא נמצאה.')
  if (personId && !pol(s, personId)) throw new GameError('הפוליטיקאי לא נמצא.')
  const old = c.chairId; c.chairId = personId
  if (old && old !== personId) remember(s, old, { kind: 'dismissed', text: `הוחלף/ה בראשות ${c.name}`, weight: 0.5 })
  if (personId) { remember(s, personId, { kind: 'promoted', text: `מונה/תה ליו"ר ${c.name}`, weight: 0.5 }); if (!c.memberIds.includes(personId)) c.memberIds.push(personId) }
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `${c.name}: יו"ר ${pol(s, personId)?.name ?? 'לא מונה'}` })
}
export const committeeFor = (s: GameState, topic: BillTopic): Committee | undefined => s.committees.find(c => c.topic === topic) ?? s.committees.find(c => c.topic === null)

/* ───────── votes ───────── */
export type MemberVote = { memberId: string; vote: 'for' | 'against' | 'abstain'; breaksLine: boolean; reason: string }
export interface Tally { for: number; against: number; abstain: number; passes: boolean; members: MemberVote[]; byParty: { partyId: string; for: number; against: number; abstain: number }[] }
/** weight of an MK's personal axes (MK database) against loyalty points when choosing who breaks the party line */
const PERSONAL_WEIGHT = 40
/** Individual voting model: the party's counts are fixed by its line; WHO breaks the line is decided per MK
 *  (rebels first, then the least loyal to the leader), and each deviation carries a reason. */
function assignVotes(s: GameState, partyId: string, lean: number, pf: number, pa: number, pab: number, bill?: Bill): MemberVote[] {
  const party = s.parties.find(x => x.id === partyId); const lineFor = lean > 0
  /** MK database: an MK whose own axes disagree with the party line on THIS bill breaks it first (0 for MKs without a profile) */
  const personal = (m: KnessetMember) => { if (!bill || !party) return 0; const d = mkBillDelta(m, party, bill.stance); return lineFor ? d : -d }
  const mine = partyMembers(s, partyId).map(m => { const pol = s.politicians.find(x => x.id === m.id); return { m, key: (m.rebel ? -100 : 0) + m.loyaltyToLeader - (pol ? grievance(pol) * 10 : 0) + personal(m) * PERSONAL_WEIGHT } })
    .sort((x, y) => x.key - y.key || x.m.id.localeCompare(y.m.id))
  const line: MemberVote['vote'] = lean > 0 ? 'for' : 'against'
  const dev = line === 'for' ? pa + pab : pf + pab   // members who break the line, taken from the front of the loyalty ordering
  const out: MemberVote[] = []; let nAbs = pab
  mine.forEach(({ m }, i) => {
    if (i < dev) {
      const vote: MemberVote['vote'] = nAbs > 0 ? (nAbs--, 'abstain') : line === 'for' ? 'against' : 'for'
      const pol = s.politicians.find(x => x.id === m.id)
      const why = m.rebel ? 'מורד/ת בקואליציה' : pol && grievance(pol) > 0.4 ? 'תחושת קיפוח' : personal(m) < -0.25 ? 'עמדה אישית שונה מקו המפלגה' : `נאמנות נמוכה ליו"ר (${Math.round(m.loyaltyToLeader)})`
      out.push({ memberId: m.id, vote, breaksLine: true, reason: why })
    } else out.push({ memberId: m.id, vote: line, breaksLine: false, reason: 'קו המפלגה' })
  })
  return out
}
export function projectVote(s: GameState, bill: Bill, rng?: Rng): Tally {
  const byParty: Tally['byParty'] = []; const members: MemberVote[] = []; let f = 0, a = 0, ab = 0
  for (const p of s.parties.filter(x => x.seats > 0)) {
    let al = alignment(bill.stance, p.positions); if (bill.topic === 'religion') al = clamp(al * religionWeight(p), -1, 1); const co = inCo(s, p.id); const ext = s.government.externalSupportPartyIds.includes(p.id)
    let lean: number
    if (bill.x?.budget !== undefined) lean = (co || ext) && blocksBudget(s, p.id) ? -0.8 : co ? 0.9 : ext ? 0.25 : -0.85 // Phase 98: the opposition votes against the State Budget Law
    else if (co && committeeLean(bill) !== null) lean = committeeLean(bill)!
    else if (bill.kind === 'government') lean = co ? 0.85 : ext ? 0.25 + al * 0.4 : al - 0.3
    else if (bill.sponsorPartyId === p.id) lean = 0.9
    else if (inCo(s, bill.sponsorPartyId) && (co || ext)) lean = 0.6 + al * 0.2
    else lean = co ? al - 0.45 : al * 0.9 + (inCo(s, bill.sponsorPartyId) ? -0.3 : 0.05)
    if (bill.author === 'player' && co && !inCo(s, bill.sponsorPartyId)) lean -= COALITION_BLOCK
    if (bill.x?.co?.partyId === p.id) lean = Math.min(1, lean + coLean()) // Phase 75: a co-sponsor from this faction // the coalition blocks private bills of opposition MKs (Phase 61-C, config/career61.json → bill.coalitionBlock)
    if (bill.author === 'player' && bill.fieldBoost) lean = Math.min(1, lean + bill.fieldBoost) // petition bonus (config/field.json)
    const frac = clamp(0.5 + lean * 0.5, 0.03, 0.97)
    let pf = Math.round(p.seats * frac); const pab = Math.round(p.seats * (1 - Math.abs(lean)) * 0.12)
    if (co && !isFreeVote(bill)) { const rebels = partyMembers(s, p.id).filter(m => m.rebel).length; pf = lean > 0 ? Math.max(0, pf - rebels) : Math.min(p.seats - pab, pf + rebels) }
    if (rng) pf = clamp(pf + (rng.chance(0.3) ? rng.int(-1, 1) : 0), 0, p.seats)
    pf = Math.min(pf, p.seats - pab); const pa = p.seats - pf - pab
    byParty.push({ partyId: p.id, for: pf, against: pa, abstain: pab }); f += pf; a += pa; ab += pab
    members.push(...assignVotes(s, p.id, lean, pf, pa, pab, bill))
  }
  if (s.career61) { // Phase 61-B/C: promises to the player (seeded = the real vote; a forecast assumes they keep their word) and the player's own declared vote
    applyPledgesToTally(s, bill.id, members, byParty, !!rng)
    applyLobbyToTally(s, bill, members, byParty)
    applyPlayerVote(s, bill.id, members, byParty)
    applyPairAndRoll(s, bill.id, members, byParty)
    f = byParty.reduce((n, x) => n + x.for, 0); a = byParty.reduce((n, x) => n + x.against, 0); ab = byParty.reduce((n, x) => n + x.abstain, 0)
  }
  return { for: f, against: a, abstain: ab, passes: f > a, members, byParty }
}

function logBill(b: Bill, s: GameState, text: string) { b.history.push({ date: s.currentDate, text }); if (b.history.length > 25) b.history.shift() }
function applyPassed(s: GameState, b: Bill) {
  b.stage = 'passed'; logBill(b, s, 'התקבל בקריאה שנייה ושלישית'); enactLaw(s, b)
  if (b.x?.budget !== undefined) { applyPlan(s); s.economy.budgetApproved = true; s.economy.budgetOverdueMonths = 0; s.economy.budgetFailed = false }
  const eff = b.effects.map(e => ({ ...e }))
  if (s.settings.simulateOverrides) { const r = runAction(s, { label: `חוק התקבל: ${b.title}`, kind: 'event', stance: b.stance, effects: eff, strength: 0.5, overridden: false, actors: b.sponsorPartyId ? [b.sponsorPartyId] : [] }); s.lastReport = r }
  else for (const e of eff) { if (e.key === 'deficit') s.economy.deficit = round1(s.economy.deficit + e.delta) }
  remember(s, b.sponsorId, { kind: 'supported', text: `ההצעה "${b.title}" התקבלה`, weight: 0.6 })
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'decision', text: `חוק התקבל: ${b.title}` })
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `הכנסת אישרה: ${b.title.replace('הצעת חוק', 'חוק')}`, summary: 'חקיקה (בדיונית).', category: 'politics', severity: 'moderate', partyIds: b.sponsorPartyId ? [b.sponsorPartyId] : [], outlet: 'הכנסת (בדיוני)' })
}
function applyFailed(s: GameState, b: Bill, why: string) {
  b.stage = 'failed'; logBill(b, s, why)
  if (b.x?.budget !== undefined) s.economy.budgetFailed = true
  if (b.kind === 'government') { s.indicators.coalitionStability = clamp(s.indicators.coalitionStability - 4); s.indicators.publicTrust = clamp(s.indicators.publicTrust - 1) }
  remember(s, b.sponsorId, { kind: 'denied', text: `ההצעה "${b.title}" נפלה`, weight: 0.4 })
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'event', text: `הצעת חוק נפלה: ${b.title}` })
}

/** Run the vote of the bill's current stage. `forced` = the player decides the outcome. */
export function holdVote(s: GameState, id: string, rng: Rng, forced?: boolean) {
  const b = s.bills.find(x => x.id === id); if (!b || (b.stage !== 'proposed' && b.stage !== 'final')) throw new GameError('אין הצבעה בשלב הנוכחי.')
  const t = projectVote(s, b, rng); const passed = forced ?? t.passes
  if (s.career61) { recordPlayerVote(s, b, t.members); resolveBillPledges(s, b.id, t.members) }
  const stageName = STAGE_LABEL[b.stage]
  const me = s.career?.personId; const mv = me ? t.members.find(x => x.memberId === me) : undefined
  const rebels = t.members.filter(x => x.breaksLine && /מורד|קיפוח/.test(x.reason)).slice(0, 6).map(x => s.members.find(y => y.id === x.memberId)?.fullName ?? '').filter(Boolean)
  b.votes.push({ stage: stageName, date: s.currentDate, for: t.for, against: t.against, abstain: t.abstain, passed, parties: t.byParty.map(r => [r.partyId, r.for, r.against, r.abstain] as [string, number, number, number]), rebels, mine: mv?.vote, breaks: mv?.breaksLine, paired: !!s.career61?.pairs?.[b.id], roll: !!s.career61?.roll?.[b.id] })
  if (s.career61) { afterRollCall(s, b, passed); clearBillRequests(s, b.id) }
  logBill(b, s, `${stageName}: ${t.for} בעד, ${t.against} נגד, ${t.abstain} נמנעו – ${passed ? 'אושר' : 'נדחה'}${forced !== undefined ? ' (בהכרעת השחקן)' : ''}`)
  const breakers = Math.abs(t.for - t.against) > 12 ? [] : t.members.filter(x => x.breaksLine && (x.reason === 'מורד/ת בקואליציה' || x.reason === 'תחושת קיפוח')).slice(0, 1)
  for (const x of breakers) { const mm = s.members.find(y => y.id === x.memberId); if (mm) logEvent(s, 'ai', 'vote', `${mm.fullName} הצביע/ה ${x.vote === 'for' ? 'בעד' : x.vote === 'against' ? 'נגד' : 'נמנע/ה'} בניגוד לקו המפלגה בהצבעה על "${b.title}". סיבה: ${x.reason}`) }
  if (!passed) return applyFailed(s, b, `נדחה ב${stageName}`)
  if (b.stage === 'proposed') { b.stage = 'committee'; ensureCommittees(s); const c = committeeForBill(s, b); b.committeeId = c?.id ?? null; b.delayTurns = 0; logBill(b, s, `הועבר ל${c?.name ?? 'ועדה'}`) }
  else { applyPassed(s, b); reviewOnPass(s, b, rng) }
}

/* ───────── player actions ───────── */
export function proposeBill(s: GameState, d: { title?: string; topic: BillTopic; sponsorId?: string | null; kind?: 'government' | 'private'; template?: number }): Bill {
  const pool = TEMPLATES.filter(t => t.topic === d.topic); const tpl = pool[(d.template ?? 0) % pool.length]
  const sponsor = pol(s, d.sponsorId ?? null)
  const b: Bill = { id: uid('bill'), title: d.title?.trim() || tpl.title, topic: d.topic, kind: d.kind ?? (sponsor && sponsor.id === s.government.primeMinisterId ? 'government' : 'private'), sponsorId: sponsor?.id ?? null, sponsorPartyId: sponsor?.partyId ?? null, committeeId: null, stage: 'proposed', stance: { ...tpl.stance }, effects: tpl.effects.map(e => ({ ...e })), cost: tpl.cost, filibuster: false, delayTurns: 0, mode: 'auto', votes: [], history: [], createdDate: s.currentDate }
  logBill(b, s, `הוגשה${sponsor ? ` על ידי ${sponsor.name}` : ''}`); s.bills.push(b)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'event', text: `הוגשה הצעת חוק: ${b.title}` })
  return b
}
export function forceBillOutcome(s: GameState, id: string, pass: boolean) {
  assertDirect(s, 'bills')
  const b = s.bills.find(x => x.id === id); if (!b || ['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('ההצעה כבר הסתיימה.')
  if (!pass) return applyFailed(s, b, 'נדחתה בהכרעת השחקן')
  logBill(b, s, 'הוכרעה בהוראת השחקן'); applyPassed(s, b)
}
/** Push the bill one stage forward right now (vote decided by the simulation unless forced). */
export function advanceBillNow(s: GameState, id: string, rng: Rng, forced?: boolean) {
  const b = s.bills.find(x => x.id === id); if (!b) throw new GameError('ההצעה לא נמצאה.')
  if (b.stage === 'committee') { b.stage = 'final'; b.delayTurns = 0; logBill(b, s, 'הוועדה סיימה בהוראת השחקן'); return }
  holdVote(s, id, rng, forced)
}
export function withdrawBill(s: GameState, id: string) { const b = s.bills.find(x => x.id === id); if (!b) throw new GameError('ההצעה לא נמצאה.'); b.stage = 'withdrawn'; logBill(b, s, 'נמשכה') }
export function setBillMode(s: GameState, id: string, mode: 'auto' | 'player') { const b = s.bills.find(x => x.id === id); if (!b) throw new GameError('ההצעה לא נמצאה.'); b.mode = mode }

/* ───────── per-turn simulation ───────── */
export const openBills = (s: GameState) => s.bills.filter(b => !['passed', 'failed', 'withdrawn'].includes(b.stage))

/** a character's own agenda picks the bill: best alignment with their positions (+noise), limited to the player-set priority when 'directed' */
function pickTemplate(who: { positions: Politician['positions']; autonomy?: string; priority?: BillTopic }, rng: Rng): Tpl {
  const pool = who.autonomy === 'directed' && who.priority ? TEMPLATES.filter(t => t.topic === who.priority) : TEMPLATES
  return pool.map(t => ({ t, a: alignment(t.stance, who.positions) + rng.range(-0.22, 0.22) })).sort((x, y) => y.a - x.a)[0].t
}
export function parliamentTick(s: GameState, rng: Rng): string[] {
  const out: string[] = []; ensureCommittees(s); lawTick(s); scandalTick(s, rng); norwegianTick(s); ensureGovernance(s)
  judicialTick(s, rng)
  // 1) existing bills progress
  for (const b of openBills(s)) {
    if (b.mode === 'player') continue
    if ((b.stage === 'proposed' || b.stage === 'final') && plenumClosed(s, b)) { if (!b.history.some(h => h.text === 'הכנסת בפגרה: ההצבעה תתקיים עם חזרת המליאה')) logBill(b, s, 'הכנסת בפגרה: ההצבעה תתקיים עם חזרת המליאה'); continue }
    if (b.stage === 'proposed') { if (needsMinisterialReview(b)) ministerialReview(s, b); if (ministerialDelay(b)) { out.push(`${b.title}: ועדת השרים דוחה את הקריאה הטרומית`); continue } holdVote(s, b.id, rng); out.push(`${b.title}: ${(b.stage as BillStage) === 'committee' ? 'עברה קריאה טרומית' : 'נדחתה'}`) }
    else if (b.stage === 'committee') {
      const c = s.committees.find(x => x.id === b.committeeId); const chair = pol(s, c?.chairId ?? null)
      const hostile = chair?.partyId ? alignment(b.stance, s.parties.find(p => p.id === chair.partyId)?.positions ?? { security: 0, economy: 0, religion: 0, judiciary: 0 }) < -0.15 : false
      const oppSeats = s.parties.filter(p => !inCo(s, p.id) && !s.government.externalSupportPartyIds.includes(p.id)).reduce((t, p) => t + p.seats, 0)
      if (!b.filibuster && b.kind === 'government' && oppSeats >= 40 && rng.chance(0.25)) { b.filibuster = true; logBill(b, s, 'האופוזיציה פתחה בפיליבסטר בוועדה') ; out.push(`פיליבסטר נגד ${b.title}`) }
      if (hostile && b.delayTurns < 3 && rng.chance(0.55)) { b.delayTurns++; logBill(b, s, `יו"ר הוועדה ${chair?.name ?? ''} מעכב/ת את הדיון`); continue }
      if (b.filibuster && b.delayTurns < 4 && rng.chance(0.5)) { b.delayTurns++; continue }
      const bias = takeBias(b)
      if (b.author !== 'player' && rng.chance(Math.max(0.05, Math.min(0.95, 0.6 + bias)))) { b.stage = 'final'; logBill(b, s, 'הוועדה אישרה לקריאה שנייה ושלישית'); if (s.career61) logEvent(s, 'ai', 'bill', `הוועדה אישרה את "${b.title}" לקריאה שנייה ושלישית`) }
      else if (b.author === 'player' && rng.chance(0.6)) { b.stage = 'final'; logBill(b, s, 'הוועדה אישרה לקריאה שנייה ושלישית') }
    } else if (b.stage === 'final') { holdVote(s, b.id, rng); out.push(`${b.title}: ${(b.stage as BillStage) === 'passed' ? 'התקבל' : 'נפל'}`) }
  }
  // 2) new proposals (bounded): independent actors act on their own interests
  if (openBills(s).length >= 6) return out
  const ministers = s.government.ministries.filter(m => m.active && m.ministerId && s.politicians.find(p => p.id === m.ministerId && canAct(p) && !(p.blocked ?? []).includes('bills')))
  if (ministers.length && rng.chance(0.35)) {
    const m = rng.pick(ministers); const who = pol(s, m.ministerId)!
    const al = pickTemplate(who, rng)
    const b = proposeBill(s, { topic: al.topic, sponsorId: who.id, kind: who.id === s.government.primeMinisterId ? 'government' : 'government', template: TEMPLATES.filter(x => x.topic === al.topic).indexOf(al) })
    out.push(`השר ${who.name} הגיש/ה: ${b.title}`)
  }
  const mks = s.members.filter(m => m.status === 'active' && !m.isMinister).map(m => pol(s, m.id)).filter((p): p is NonNullable<typeof p> => !!p && canAct(p) && !(p.blocked ?? []).includes('bills'))
  if (mks.length && openBills(s).length < 6 && rng.chance(0.45)) {
    const who = rng.weighted(mks.map(p => ({ item: p, weight: traitsOf(p).ambition / 50 + (s.members.find(m => m.id === p.id)?.rebel ? 1.5 : 0) + (inCo(s, p.partyId) ? 0 : 0.8) })))
    if (who) { const al = TEMPLATES.map(t => ({ t, a: alignment(t.stance, who.positions) + rng.range(-0.25, 0.25) })).sort((x, y) => y.a - x.a)[0].t
      const b = proposeBill(s, { topic: al.topic, sponsorId: who.id, kind: 'private', template: TEMPLATES.filter(x => x.topic === al.topic).indexOf(al) }); out.push(`ח"כ ${who.name} הגיש/ה הצעת חוק פרטית: ${b.title}`) }
  }
  return out
}
