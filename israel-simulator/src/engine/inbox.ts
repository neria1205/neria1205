import type { Contact } from './contactsRoster'
import type { DecisionState, GameState, InboxChoice, InboxTrigger, KnessetMember, Party } from '../types'
import { GameError } from '../types'
import { contactsOf, contactById, replaceContactWithFictionalSuccessor } from './contactsRoster'
import { trustOf } from './career61'
import { crmRel, recruitState } from './phase67'
import { addPledge, settleMine } from './pledges'
import { mergeParties, moveMember } from './members'
import { recruitContactToParty } from './recruit'
import { pairingPartner } from './realism1'
import { governanceOf } from './realism2'
import { recruitContactState } from './partylist'
import { getMkAxes } from './mkProfiles'
import { traitsOf } from './memory'
import p3 from '../../config/publicrecord3.json'
import type { CounterOfferKind } from '../types'
import { inCoalition } from './coalition'
import { openBills } from './parliament'
import { applyFx } from './delayed'
import { readStyle, DEC, effectOf } from './decision'
import { isSafe, SAFE_NOTE, blocked } from './safety'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'

/** STATE-DRIVEN CHARACTER INBOX. Every message comes from a named character that exists in the game state and is generated only while its precondition is true.
 *  Choices run real mutations (moves, merges, pledges, pairing, recruitment, funds, trust). No anonymous templates. */
const COOLDOWN = 6, COOLDOWN_MERGER = 12, MAX_PER_MONTH = 2
const TH = 3.25
/** primary-camp power a mutual primary alliance adds (design value, verified:false) */
const PRIMARY_ALLY_POWER = 4
export const INBOX_TRIGGERS: InboxTrigger[] = ['contact_primary_alliance', 'mk_defect_offer', 'mk_vote_reaction', 'mk_vote_trade', 'mk_pairing_offer', 'mk_faction_ultimatum', 'contact_slot_request', 'mayor_local_request', 'journalist_pre_2000', 'donor_strings_attached', 'union_civic_influencer_collab', 'advisor_crisis_alert', 'advisor_pledge_warning', 'advisor_opportunity', 'party_merger_offer', 'party_leader_merger_offer']
type Cand = { m: Omit<DecisionState, 'id' | 'month'>; score: number }

const myPartyId = (s: GameState) => s.career?.partyId ?? null
export const leaderOf = (s: GameState): Party | undefined => s.parties.find(p => p.leaderId === s.career?.personId && p.seats >= 0)
export const isPartyLeader = (s: GameState) => !!leaderOf(s)
const meMk = (s: GameState) => s.members.find(m => m.id === s.career?.personId)
const isActiveMk = (s: GameState) => meMk(s)?.status === 'active'
const pName = (p: Party) => p.shortName || p.hebrewName
const bump = (s: GameState, id: string, d: number) => { const k = s.career61!; k.trust[id] = clamp(round1(trustOf(s, id) + d)) }
const party = (s: GameState, id: string | null | undefined) => s.parties.find(p => p.id === id)
const polOf = (s: GameState, id: string) => s.politicians.find(p => p.id === id)
const mkReal = (m: KnessetMember) => m.dataSource === 'verified'
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
const news = (s: GameState, headline: string, summary: string, partyIds: string[] = [], severity: 'low' | 'moderate' | 'high' = 'moderate') => s.news.unshift({ id: uid('news'), date: s.currentDate, headline, summary, category: 'politics', severity, partyIds, outlet: 'הערכת מצב (בדיוני)' })
const mkRole = (s: GameState, m: KnessetMember) => `ח"כ · ${party(s, m.currentPartyId)?.shortName ?? ''}`
const ch = (id: string, label: string, hint: string, tone?: InboxChoice['tone'], costFunds?: number): InboxChoice => ({ id, label, hint, ...(tone ? { tone } : {}), ...(costFunds ? { costFunds } : {}) })
const mkBase = (s: GameState, m: KnessetMember) => ({ senderType: 'mk' as const, senderId: m.id, senderName: m.fullName, senderRole: mkRole(s, m), senderTrust: Math.round(trustOf(s, m.id)), isRealPerson: mkReal(m) })
const contactBase = (s: GameState, c: Contact) => ({ senderType: 'contact' as const, senderId: c.id, senderName: c.name, senderRole: c.role, senderOrg: c.outletName ?? c.outlet ?? c.city, senderTrust: Math.round(crmRel(s, c.id)), isRealPerson: !!c.isRealPerson })

/* ───────── candidate generators (each checks its exact precondition) ───────── */
function mkDefect(s: GameState): Cand[] {
  const me = leaderOf(s); if (!me) return []; const out: Cand[] = []
  for (const m of s.members) { if (m.status !== 'active') continue; const p = party(s, m.currentPartyId); if (!p || p.id === me.id || p.kind === 'faction' || p.leaderId === m.id) continue
    if (Math.abs(p.spectrum - me.spectrum) > 25 || m.loyaltyToLeader >= 45 || trustOf(s, m.id) < 55) continue
    out.push({ score: trustOf(s, m.id) + (45 - m.loyaltyToLeader), m: { ...mkBase(s, m), triggerType: 'mk_defect_offer', contextReason: `קרבה אידיאולוגית · נאמנות נמוכה ב${pName(p)}`, title: `${m.fullName} שוקל/ת לעבור אליכם`,
      body: `אני בסיעת ${pName(p)} כבר זמן, והקו שלנו התרחק ממני. הקרבה שלנו ל${pName(me)} ברורה, ואני מוכן/ה לעבור אליכם אם יהיה לי מקום ברשימה. מה תגידו?`,
      payload: { memberId: m.id, fromPartyId: p.id, toPartyId: me.id },
      choices: [ch('accept', 'קבל לסיעה ושריין מקום', `${m.fullName} עובר/ת ל${pName(me)}. אחדות המפלגה שלכם יורדת ב-4`, 'primary'), ch('talk', 'הצע שיחה מקדימה', 'אמון עולה ב-8, ללא התחייבות'), ch('decline', 'סרב בנימוס', 'ללא שינוי')] } }) }
  return out
}
function recentVotes(s: GameState) { const k = s.career61!; return (k.voteLog ?? []).filter(v => v.vote !== 'abstain' && dayDiff(v.date, s.currentDate) <= 35) }
function mkVoteReaction(s: GameState): Cand[] {
  const out: Cand[] = []
  for (const v of recentVotes(s)) { const b = s.bills.find(x => x.id === v.billId); const m = b && s.members.find(x => x.id === b.sponsorId && x.status === 'active' && x.id !== s.career?.personId); if (!b || !m) continue
    const kind = v.vote === 'for' ? 'praise' : 'critic'
    out.push({ score: 50 + (kind === 'critic' ? 10 : 0), m: { ...mkBase(s, m), triggerType: 'mk_vote_reaction', contextReason: `בעקבות ההצבעה שלך על ${b.title}`, title: kind === 'praise' ? `${m.fullName} מודה/ה לכם על ההצבעה` : `${m.fullName} כועס/ת על ההצבעה`,
      body: kind === 'praise' ? `הצבעתם בעד "${b.title}" והזכרתי את זה בסיעה שלי. לא שוכחים תמיכה כזו.` : `הצבעתם נגד "${b.title}", ההצעה שלי. לא ציפיתי לזה ממי שעבדנו יחד. אני רוצה להבין למה.`,
      payload: { memberId: m.id, billId: b.id, kind }, choices: [ch('closer', 'הדק שיתוף פעולה', kind === 'praise' ? 'אמון עולה ב-5' : 'אמון עולה ב-4, מוניטין יורד ב-0.5', 'primary'), ch('explain', 'הסבר את העמדה', 'אמון עולה ב-3'), ch('firm', 'עמוד בתקיפות על שלך', kind === 'praise' ? 'אמון עולה ב-1' : 'אמון יורד ב-4, מוניטין עולה ב-1', kind === 'critic' ? 'danger' : undefined)] } }) }
  return out
}
function mkVoteTrade(s: GameState): Cand[] {
  const out: Cand[] = []; const me = s.career?.personId
  for (const b of openBills(s)) { if (b.sponsorId === me || !b.sponsorId) continue; const m = s.members.find(x => x.id === b.sponsorId && x.status === 'active'); if (!m || trustOf(s, m.id) < 35) continue
    out.push({ score: trustOf(s, m.id) - 10, m: { ...mkBase(s, m), triggerType: 'mk_vote_trade', contextReason: `ההצעה "${b.title}" על השולחן`, title: `${m.fullName} מבקש/ת תמיכה בהצעה`,
      body: `ההצעה שלי "${b.title}" תלויה בקולות. אם תתמכו בה, אסדיר לכם את הקול שלי כשתצטרכו. נסגור דיל?`, payload: { memberId: m.id, billId: b.id },
      choices: [ch('deal', 'סגור דיל', 'נרשמת הבטחה, אמון עולה ב-10', 'primary'), ch('payback', 'דרוש תמורה מיידית', 'השפעה עולה ב-1, אמון יורד ב-3'), ch('decline', 'דחה את הבקשה', 'אמון יורד ב-3', 'danger')] } }) }
  return out
}
function mkPairing(s: GameState): Cand[] {
  if (!isActiveMk(s)) return []; const k = s.career61!; const mp = pairingPartner(s); if (!mp || trustOf(s, mp.id) < 40) return []
  const b = s.bills.find(x => (x.stage === 'proposed' || x.stage === 'final') && x.author !== 'player' && !k.pairs?.[x.id]); if (!b) return []
  return [{ score: 45, m: { ...mkBase(s, mp), triggerType: 'mk_pairing_offer', contextReason: `ההצבעה על ${b.title} מתקרבת`, title: `${mp.fullName} מציע/ה קיזוז`, body: `שנינו נעדרים מההצבעה על "${b.title}" ממילא. בואו נסכם קיזוז, אף אחד לא יפסיד.`, payload: { memberId: mp.id, billId: b.id },
    choices: [ch('accept', 'אשר קיזוז', 'נרשם קיזוז בהצבעה, אמון עולה ב-5', 'primary'), ch('decline', 'סרב', 'ללא שינוי')] } }]
}
function mkUltimatum(s: GameState): Cand[] {
  const me = leaderOf(s); if (!me) return []; const out: Cand[] = []
  for (const m of s.members) { if (m.status !== 'active' || m.currentPartyId !== me.id || m.id === s.career?.personId) continue
    if (m.isMinister || s.government.primeMinisterId === m.id || s.committees.some(c => c.chairId === m.id)) continue
    if (!(m.loyaltyToLeader < 45 || m.leadershipAmbition > 70)) continue
    out.push({ score: 60 + m.leadershipAmbition / 4, m: { ...mkBase(s, m), triggerType: 'mk_faction_ultimatum', contextReason: `${m.loyaltyToLeader < 45 ? 'נאמנות נמוכה' : 'שאיפה גבוהה'} בלי תפקיד`, title: `${m.fullName} מציב/ה אולטימטום`,
      body: `אני בסיעה מההתחלה ועדיין בלי ועדה ובלי תיק. אם לא יהיה לי תפקיד, אצטרך לשקול את צעדיי בסיעה.`, payload: { memberId: m.id },
      choices: [ch('promise', 'הבטח תפקיד בוועדה או בממשלה', 'נרשמת הבטחה, נאמנות עולה ב-20', 'primary'), ch('talk', 'שיחת פיוס', 'נאמנות עולה ב-8, אמון עולה ב-5'), ch('reject', 'דחה את האולטימטום', 'נאמנות יורדת ב-12, אחדות יורדת ב-3', 'danger')] } }) }
  return out
}
const SLOT_CATS = ['mayor', 'union_civic', 'orgLeader', 'influencer', 'former_mk', 'security', 'academia', 'business']
function contactSlot(s: GameState): Cand[] {
  const me = leaderOf(s); if (!me) return []
  return contactsOf(s).filter(c => SLOT_CATS.includes(c.cat) && !c.declineKnessetRecruitment && crmRel(s, c.id) >= 70 && Math.abs(me.spectrum - c.lean) <= 25 && recruitContactState(s, c.id) === 'open' && (c.isRealPerson || !['real', 'done'].includes(recruitState(s, c.id)))).map(c => ({ score: crmRel(s, c.id), m: { ...contactBase(s, c), triggerType: 'contact_slot_request' as const, contextReason: `קשר חזק עם ${c.name} · אתם עומדים בראש מפלגה`, title: `${c.name} מבקש/ת מקום ברשימה`,
    body: `עבדנו יחד הרבה זמן. אני רוצה להיכנס לפוליטיקה, ואין מפלגה שאני מאמין/ה בה יותר מ${pName(me)}. יש מקום ריאלי ברשימה?`, payload: { contactId: c.id, partyId: me.id },
    choices: [ch('slot', 'שריין ברשימת המפלגה', `${c.name} מצטרף/ת לרשימה. אחדות יורדת ב-4, פופולריות המפלגה עולה`, 'primary'), ch('staff', 'הצע תפקיד במטה במקום שריון', 'קשר עולה ב-5, ללא שריון'), ch('decline', 'סרב בנימוס', 'קשר יורד ב-2')] } }))
}
const byCat = (s: GameState, cat: string[], min: number) => contactsOf(s).filter(c => cat.includes(c.cat) && crmRel(s, c.id) >= min)
const mayorReq = (s: GameState): Cand[] => byCat(s, ['mayor'], 40).map(c => ({ score: crmRel(s, c.id), m: { ...contactBase(s, c), triggerType: 'mayor_local_request' as const, contextReason: `קשר עם ראש עיר · ${c.city ?? ''}`.trim(), title: `${c.name} מבקש/ת עזרה לעיר`,
  body: `בעיר ${c.city ?? 'שלנו'} יש בעיה דחופה במימון והממשלה מתעכבת. אני צריך/ה מישהו שיגבה אותי בפומבי. אפשר לסמוך עליכם?`, payload: { contactId: c.id, city: c.city ?? '' },
  choices: [ch('public', 'גבה פומבית וקדם מענה', 'קשר עולה ב-10, מעמד מקומי עולה', 'primary'), ch('soon', 'הבטח לטפל בחודש הבא', 'קשר עולה ב-3'), ch('ignore', 'התעלם', 'קשר יורד ב-8', 'danger')] } }))
const journalist = (s: GameState): Cand[] => byCat(s, ['journalist'], 45).map(c => ({ score: crmRel(s, c.id) - 5, m: { ...contactBase(s, c), triggerType: 'journalist_pre_2000' as const, contextReason: `לפני שידור 20:00 ב${c.outletName ?? c.outlet ?? 'ערוץ'}`, title: `${c.name} מחכה לתגובה`,
  body: `אני עובד/ת על כתבה לשידור של 20:00 ב${c.outletName ?? c.outlet ?? 'הערוץ'}. אני צריך/ה תגובה שלכם, או זווית לא רשמית שלא תיוחס לכם.`, payload: { contactId: c.id },
  choices: [ch('comment', 'תן תגובה רשמית', 'מוניטין עולה ב-0.5, קשר עולה ב-3', 'primary'), ch('leak', 'הדלף זווית על יריב', 'פגיעה ביריב, סיכון לדליפה חוזרת', 'danger'), ch('none', 'ללא תגובה', 'קשר יורד ב-2')] } }))
const donor = (s: GameState): Cand[] => openBills(s).some(b => b.topic === 'economy') ? byCat(s, ['donor', 'business'], 45).map(c => ({ score: crmRel(s, c.id), m: { ...contactBase(s, c), triggerType: 'donor_strings_attached' as const, contextReason: 'חוק כלכלי פתוח בכנסת', title: `${c.name} מציע/ה תרומה`,
  body: `אני רוצה לתמוך בכם. יש חוק כלכלי על השולחן שמשפיע על התחום שלי, ואשמח לדעת שאתם איתי בהצבעה.`, payload: { contactId: c.id, amount: 30 + Math.round(crmRel(s, c.id) * 0.5) },
  choices: [ch('commit', 'קבל את התרומה והתחייב', `כסף +₪${30 + Math.round(crmRel(s, c.id) * 0.5)}K, נרשמת הבטחה, יושרה יורדת ב-4`, 'danger'), ch('small', 'קבל תרומה קטנה ללא תנאים', 'כסף +₪15K'), ch('refuse', 'סרב', 'יושרה עולה ב-1, קשר יורד ב-3')] } })) : []
const collab = (s: GameState): Cand[] => byCat(s, ['union_civic', 'influencer'], 45).map(c => ({ score: crmRel(s, c.id) - 8, m: { ...contactBase(s, c), triggerType: 'union_civic_influencer_collab' as const, contextReason: `קשר עם ${c.cat === 'influencer' ? 'משפיען/ית' : 'מנהיג/ת אזרחי/ת'}`, title: `${c.name} מציע/ה שיתוף פעולה`,
  body: `יש לנו קהל משותף ואפשר לעשות יחד קמפיין. מה אתם אומרים?`, payload: { contactId: c.id }, choices: [ch('collab', 'שתף פעולה', 'כסף +₪15K, קשרים עולים ב-2, פופולריות המפלגה עולה', 'primary'), ch('quiet', 'תמוך בשקט', 'קשר עולה ב-4'), ch('skip', 'ותר הפעם', 'קשר יורד ב-1')] } }))
const advisors = (s: GameState, roles?: string[]) => (s.nation?.advisors ?? []).filter(a => a.status === 'active' && (!roles || roles.includes(a.role)))
const advBase = (_s: GameState, a: { id: string; name: string; role: string; loyalty: number }, label: string) => ({ senderType: 'advisor' as const, senderId: a.id, senderName: a.name, senderRole: label, senderTrust: Math.round(a.loyalty), isRealPerson: false })
function advCrisis(s: GameState): Cand[] {
  const k = s.career61!; const b = (k.brewing ?? []).find(x => x.kind === 'crisis' && !x.done && !x.intervened); const a = advisors(s, ['media', 'strategist'])[0]; if (!b || !a) return []
  return [{ score: 70, m: { ...advBase(s, a, a.role === 'media' ? 'דובר הצוות' : 'אסטרטג הצוות'), triggerType: 'advisor_crisis_alert', contextReason: `סכנה בכותרות: ${b.title}`, title: 'התראה מהצוות', body: `יש סיכון לכותרת: ${b.title}. ${b.blurb} אפשר לפעול עכשיו, לפני שזה מתפוצץ.`, payload: { brewId: b.id },
    choices: [ch('attack', 'תקוף מראש', 'ההתפתחות מנוטרלת, יושרה יורדת ב-1, הכרות עולה ב-1', 'primary'), ch('lowprofile', 'הורד פרופיל והתמקד בעשייה', 'ההתפתחות מנוטרלת, מוניטין עולה ב-0.5, הכרות יורדת ב-0.5'), ch('ignore', 'התעלם', 'ללא שינוי', 'danger')] } }]
}
function advPledge(s: GameState): Cand[] {
  const k = s.career61!; const a = advisors(s)[0]; if (!a) return []; const out: Cand[] = []
  for (const p of k.pledges) { if (p.dir !== 'mine' || p.status !== 'open') continue; const d = dayDiff(s.currentDate, p.dueDate); if (d < 0 || d > 35) continue
    const who = s.members.find(m => m.id === p.memberId)?.fullName ?? contactById(s, p.memberId)?.name ?? 'הצד השני'
    out.push({ score: 90 - d, m: { ...advBase(s, a, 'יועץ בצוות'), triggerType: 'advisor_pledge_warning', contextReason: `ההבטחה ל${who} פוקעת בעוד ${d} ימים`, title: 'הבטחה לפני פקיעה', body: `ההבטחה שנתתם ל${who}: "${p.text}" פוקעת בעוד ${d} ימים. אם לא תקיימו, ייפגע האמון.`, payload: { pledgeId: p.id, memberId: p.memberId },
      choices: [ch('keep', 'קיים עכשיו', 'ההבטחה מסומנת כמקוימת', 'primary'), ch('extend', 'בקש הארכה', 'המועד נדחה ב-30 יום, אמון יורד ב-2'), ch('ignore', 'התעלם', 'ההבטחה עלולה להישבר', 'danger')] } }) }
  return out
}
function advOpp(s: GameState): Cand[] {
  const a = advisors(s, ['strategist', 'parliament', 'chief'])[0]; if (!a) return []; const mine = myPartyId(s)
  const partner = s.parties.filter(p => p.id !== mine && inCoalition(s, p.id) && p.satisfaction < 42 && p.seats > 0).sort((x, y) => x.satisfaction - y.satisfaction)[0]
  const rival = s.parties.filter(p => p.id !== mine && p.kind !== 'faction' && p.seats > 0 && p.unity < 45).sort((x, y) => x.unity - y.unity)[0]
  const t = partner ?? rival; if (!t) return []
  return [{ score: 55, m: { ...advBase(s, a, 'יועץ פוליטי'), triggerType: 'advisor_opportunity', contextReason: partner ? `${pName(t)} לא מרוצה מההסכם הקואליציוני` : `אחדות נמוכה ב${pName(t)}`, title: `הזדמנות מול ${pName(t)}`,
    body: partner ? `שביעות הרצון של ${pName(t)} בקואליציה נמוכה (${Math.round(t.satisfaction)}). זה הזמן להתקרב ליו"ר שלה.` : `${pName(t)} שסועה מבפנים (אחדות ${Math.round(t.unity)}). אפשר לנצל את זה.`, payload: { partyId: t.id, mode: partner ? 'court' : 'exploit' },
    choices: [ch('act', partner ? 'פנה ליו"ר המפלגה' : 'הגבר את הלחץ הפנימי', partner ? 'אמון עם היו"ר עולה ב-8' : `אחדות ${pName(t)} יורדת ב-3`, 'primary'), ch('wait', 'המתן', 'ללא שינוי')] } }]
}
function mergerOffer(s: GameState): Cand[] {
  const c = s.career; if (!c || isActiveMk(s) || isPartyLeader(s) || c.recognition < 50) return []
  const base = party(s, c.partyId); const cand = s.parties.filter(p => p.kind !== 'faction' && p.leaderId && p.seats > 0 && p.id !== c.partyId).filter(p => !base || Math.abs(p.spectrum - base.spectrum) <= 30).sort((a, b) => trustOf(s, b.leaderId!) - trustOf(s, a.leaderId!) || b.seats - a.seats)[0]; if (!cand?.leaderId) return []
  const l = polOf(s, cand.leaderId); if (!l) return []
  return [{ score: 40, m: { senderType: 'party_leader', senderId: l.id, senderName: l.name, senderRole: `יו"ר מפלגה · ${pName(cand)}`, senderTrust: Math.round(trustOf(s, l.id)), isRealPerson: l.source !== 'fictional', triggerType: 'party_merger_offer', contextReason: `הכרות ציבורית ${Math.round(c.recognition)} · אין לכם מפלגה`, title: `${l.name} מציע/ה מקום ב${pName(cand)}`,
    body: `אנחנו עוקבים אחרי העבודה שלכם. ב${pName(cand)} יש מקום ריאלי ברשימה בשבילכם, אם תצטרפו עכשיו.`, payload: { partyId: cand.id, leaderId: l.id },
    choices: [ch('join', 'הצטרף למפלגה', `מצטרפים ל${pName(cand)}. השפעה עולה ב-6, קרבה ליו"ר עולה ב-12`, 'primary'), ch('upgrade', 'התנה מקום בכיר יותר', 'סיכוי להצלחה לפי הכרות ואמון; בכישלון אמון יורד ב-4'), ch('stay', 'הישאר עצמאי', 'ללא שינוי')] } }]
}
const monthsToElection = (s: GameState) => { const d = s.settings.electionDate; return d ? (Date.parse(d) - Date.parse(s.currentDate)) / (30.4 * 864e5) : 99 }
function leaderMerger(s: GameState): Cand[] {
  const me = leaderOf(s); if (!me || me.kind === 'faction') return []; const out: Cand[] = []
  for (const o of s.parties) { if (o.id === me.id || o.kind === 'faction' || o.seats <= 0 || !o.leaderId) continue; if (Math.abs(o.spectrum - me.spectrum) > 22) continue
    const near = me.popularity < 6 || o.popularity < 6; const sorted = [...s.parties].sort((a, b) => b.popularity - a.popularity); const comb = me.popularity + o.popularity
    const top2 = (monthsToElection(s) <= 6 || !!s.campaign) && sorted.filter(p => p.id !== me.id && p.id !== o.id).filter(p => p.popularity > comb).length < 2
    const closeBloc = trustOf(s, o.leaderId) >= 60 && inCoalition(s, me.id) === inCoalition(s, o.id)
    if (!(near || top2 || closeBloc)) continue
    const l = polOf(s, o.leaderId); if (!l) continue; const meLeads = me.popularity >= o.popularity * 0.85; const seats = me.seats + o.seats
    out.push({ score: 65 + (near ? 10 : 0), m: { senderType: 'party_leader', senderId: l.id, senderName: l.name, senderRole: `יו"ר מפלגה · ${pName(o)}`, senderTrust: Math.round(trustOf(s, l.id)), isRealPerson: l.source !== 'fictional', triggerType: 'party_leader_merger_offer',
      contextReason: near ? 'סכנת אחוז חסימה · מפלגה קרובה' : top2 ? 'הבחירות קרובות · רשימה משותפת בצמרת' : 'אמון גבוה ואותו גוש', title: `${l.name} מציע/ה איחוד ${pName(o)} ו${pName(me)}`,
      body: `${pName(o)} ו${pName(me)} קרובות מאוד בדרך. ביחד נגיע ל-${seats} מנדטים${comb >= TH && (me.popularity < TH || o.popularity < TH) ? ' ונעבור בביטחון את אחוז החסימה' : ''}. ${meLeads ? 'אני מוכן/ה שתובילו את הרשימה.' : `אני מציע/ה שאוביל, ואתם תהיו מספר שתיים (או רוטציה).`} מה אתם אומרים?`,
      payload: { otherPartyId: o.id, myPartyId: me.id, meLeads, seats },
      choices: [ch('merge', 'איחוד מלא למפלגה אחת', `${pName(me)} ו${pName(o)} הופכות למפלגה אחת (${seats} מנדטים)`, 'primary'), ch('bloc', 'בלוק טכני (ריצה משותפת בבחירות בלבד)', 'ריצה בטופס אחד והתפצלות אחרי ההשבעה, אמון עולה ב-8'),
        ...(!meLeads ? [ch('lead', 'דרוש להוביל את הרשימה (הצעה נגדית)', 'סיכוי לפי השפעה, הכרות ואמון. בכישלון אמון יורד ב-6')] : []), ch('refuse', 'סרב ושמור על עצמאות המפלגה', 'אחדות עולה ב-3, אמון יורד ב-3', 'danger')] } }) }
  return out
}
/** a public figure outside the Knesset who aims for the primaries of the player's own party asks for an endorsement or a mutual primary alliance (only while the precondition holds) */
const PA_CATS = ['former_mk', 'security', 'business', 'union_civic', 'influencer', 'academia']
function primaryAlliance(s: GameState): Cand[] {
  const k = s.career61; const pid = myPartyId(s); const p = party(s, pid); if (!k || !p || !isActiveMk(s) || governanceOf(p) !== 'primaries') return []
  const done = k.crm?.pAlliance ?? {}
  return contactsOf(s).filter(c => PA_CATS.includes(c.cat) && c.isRealPerson && !c.declineKnessetRecruitment && done[c.id] === undefined && crmRel(s, c.id) >= 20 && Math.abs(p.spectrum - c.lean) <= 20 && !(k.crm?.recruited ?? {})[c.id])
    .map(c => ({ score: crmRel(s, c.id) - 3, m: { ...contactBase(s, c), triggerType: 'contact_primary_alliance' as const, contextReason: `פריימריז ב${pName(p)} · קרבה אידיאולוגית`, title: `${c.name} מבקש/ת ברית בפריימריז`,
      body: `אני שוקל/ת לרוץ בפריימריז של ${pName(p)} וחושב/ת שאנחנו קרובים בדרך. מוצע ברית הדדית: אתם תומכים בי, אני תומך בכם, ונקיים יחד אירוע בחירות. מה אתם אומרים?`, payload: { contactId: c.id, partyId: p.id },
      choices: [ch('ally', 'ברית הדדית ואירוע משותף', 'קשר עולה ב-8, כוח המחנה בפריימריז עולה, נרשמת הברית', 'primary'), ch('endorse', 'תמוך בו/ה בלי התחייבות', 'קשר עולה ב-4'), ch('decline', 'סרב בנימוס', 'קשר יורד ב-2')] } }))
}
const GENS: [InboxTrigger, (s: GameState) => Cand[], number][] = [['mk_defect_offer', mkDefect, COOLDOWN], ['mk_vote_reaction', mkVoteReaction, COOLDOWN], ['mk_vote_trade', mkVoteTrade, COOLDOWN], ['mk_pairing_offer', mkPairing, COOLDOWN], ['mk_faction_ultimatum', mkUltimatum, COOLDOWN], ['contact_slot_request', contactSlot, COOLDOWN], ['contact_primary_alliance', primaryAlliance, COOLDOWN], ['mayor_local_request', mayorReq, COOLDOWN], ['journalist_pre_2000', journalist, COOLDOWN], ['donor_strings_attached', donor, COOLDOWN], ['union_civic_influencer_collab', collab, COOLDOWN], ['advisor_crisis_alert', advCrisis, COOLDOWN], ['advisor_pledge_warning', advPledge, COOLDOWN], ['advisor_opportunity', advOpp, COOLDOWN], ['party_merger_offer', mergerOffer, COOLDOWN], ['party_leader_merger_offer', leaderMerger, COOLDOWN_MERGER]]

/** every message the state allows right now (before cooldowns) */
export function inboxCandidates(s: GameState): Cand[] {
  if (!s.career61 || !s.career || s.career.legacy) return []
  return GENS.flatMap(([t, g]) => g(s).map(c => ({ ...c, m: { ...c.m, triggerType: t } })))
}
export const cooldownKey = (t: string, sender: string) => `${t}|${sender}`
/** month turn: pick up to 2 messages; the first becomes the open decision, the rest wait in the queue */
export function inboxMonth(s: GameState) {
  const k = s.career61; if (!k || !s.career || s.career.legacy) return
  const cd = (k.inboxCd ??= {}); const cooldownOf = new Map(GENS.map(([t, , n]) => [t as string, n]))
  const all = inboxCandidates(s).filter(c => k.month - (cd[cooldownKey(c.m.triggerType!, c.m.senderId!)] ?? -99) >= (cooldownOf.get(c.m.triggerType!) ?? COOLDOWN))
  const seenType = new Set<string>(); const picks = all.sort((a, b) => b.score - a.score || a.m.senderId!.localeCompare(b.m.senderId!)).filter(c => (seenType.has(c.m.triggerType!) ? false : (seenType.add(c.m.triggerType!), true))).slice(0, MAX_PER_MONTH)
  if (!picks.length) { const a = advisors(s)[0]; if (a) logEvent(s, 'system', 'inbox', `${a.name}: אין עניינים חדשים שדורשים החלטה החודש`); return }
  const msgs = picks.map((c, i) => { cd[cooldownKey(c.m.triggerType!, c.m.senderId!)] = k.month; return { id: `ib-${k.month}-${i}-${c.m.triggerType}`, month: k.month, ...c.m } as DecisionState })
  k.decision = msgs[0]; k.inboxQueue = msgs.slice(1)
}

/* ───────── resolution: every choice runs real mutations ───────── */
const need = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }
const mkOf = (s: GameState, id: unknown) => { const m = s.members.find(x => x.id === id); if (!m) throw new GameError('הדמות כבר לא בכנסת.', 'GONE'); return m }
const fx = (s: GameState, f: Record<string, number>, lines: string[]) => { applyFx(s, f); for (const [k, v] of Object.entries(f)) lines.push(`${({ reputation: 'מוניטין', integrity: 'יושרה', recognition: 'הכרות', influence: 'השפעה', closeness: 'קרבה ליו"ר', network: 'קשרים', localStanding: 'מעמד מקומי', funds: 'כסף' } as Record<string, string>)[k] ?? k} ${k === 'funds' ? (v > 0 ? `+₪${v}K` : `-₪${-v}K`) : `${v > 0 ? (k === 'network' ? 'עולים' : 'עולה') : (['integrity', 'recognition', 'influence', 'closeness'].includes(k) ? 'יורדת' : k === 'network' ? 'יורדים' : 'יורד')} ב-${Math.abs(v)}`}`) }
const crmAdd = (s: GameState, id: string, d: number, lines?: string[]) => { const crm = s.career61!.crm!; const was = crmRel(s, id); crm.rel[id] = clamp(was + d); lines?.push(`קשר ${d > 0 ? 'עולה' : 'יורד'} ב-${Math.abs(d)}`) }
const trustLine = (s: GameState, id: string, d: number, lines: string[]) => { bump(s, id, d); lines.push(`אמון ${d > 0 ? 'עולה' : 'יורד'} ב-${Math.abs(d)}`) }
const myPopBoost = (s: GameState, d: number) => { const p = party(s, myPartyId(s)); if (p) p.popularity = clamp(round1(p.popularity + d), 0, 100) }

/** after a merger the combined list loses a little in the polls, unless the merger carries a small party over the threshold */
function mergeFriction(s: GameState, keepId: string, aPop: number, bPop: number) {
  const k = party(s, keepId); if (!k) return; const sum = aPop + bPop
  k.popularity = clamp(round1(sum - (aPop < TH || bPop < TH ? -0.5 + sum * 0.02 : sum * 0.04)), 0, 100)
}
function doMerge(s: GameState, meLeads: boolean, me: Party, other: Party, lines: string[]) {
  const aPop = me.popularity, bPop = other.popularity; const keep = meLeads ? me : other; const gone = meLeads ? other : me; const c = s.career!
  const name = `${pName(keep)} + ${pName(gone)}`
  mergeParties(s, keep.id, gone.id, { name })
  mergeFriction(s, keep.id, aPop, bPop)
  if (!meLeads) { c.partyId = keep.id; keep.deputyId = c.personId ?? null; lines.push(`אתם מספר שתיים ב${name}`) } else lines.push(`אתם מובילים את ${name}`)
  const merged = party(s, keep.id)!
  news(s, `איחוד: ${pName(me)} ו${pName(other)} מתאחדות ל${name}`, `${merged.seats} מנדטים בכנסת. ${meLeads ? 'יו"ר המפלגה נשאר/ת בתפקיד' : 'המפלגה הגדולה מובילה'}.`, [keep.id], 'high')
  lines.push(`${name}: ${merged.seats} מנדטים`)
}
function doJoin(s: GameState, p: Party, bonus: number, lines: string[]) {
  const c = s.career!; c.partyId = p.id; const pol = c.personId ? polOf(s, c.personId) : undefined; if (pol) pol.partyId = p.id; c.listOffer = true
  fx(s, { influence: 6 + bonus, closeness: 12 }, lines); logEvent(s, 'player', 'inbox', `הצטרפתם ל${p.hebrewName}`); news(s, `${c.name} מצטרף/ת ל${pName(p)}`, 'הצטרפות לרשימה במקום ריאלי.', [p.id])
}
function applyChoice(s: GameState, d: DecisionState, choice: string, rng: Rng): string[] {
  const { k, c } = need(s); const pl = d.payload ?? {}; const lines: string[] = []; const me = leaderOf(s)
  switch (d.triggerType) {
    case 'mk_defect_offer': { const m = mkOf(s, pl.memberId)
      if (choice === 'accept' && me) { const from = party(s, m.currentPartyId)!; moveMember(s, m.id, me.id); m.listPosition = Math.max(0, ...s.members.filter(x => x.currentPartyId === me.id && x.status === 'active').map(x => x.listPosition ?? 0)) + 1; trustLine(s, m.id, 10, lines); me.unity = clamp(me.unity - 4); lines.push('אחדות המפלגה יורדת ב-4'); news(s, `${m.fullName} עוזב/ת את ${pName(from)} ומצטרף/ת ל${pName(me)}`, `מעבר סיעתי: ${from.seats} מנדטים נשארים ב${pName(from)}.`, [from.id, me.id], 'high') }
      else if (choice === 'talk') trustLine(s, m.id, 8, lines)
      break }
    case 'mk_vote_reaction': { const m = mkOf(s, pl.memberId); const praise = pl.kind === 'praise'
      if (choice === 'closer') { trustLine(s, m.id, praise ? 5 : 4, lines); if (!praise) fx(s, { reputation: -0.5 }, lines) }
      else if (choice === 'explain') trustLine(s, m.id, 3, lines)
      else { trustLine(s, m.id, praise ? 1 : -4, lines); if (!praise) fx(s, { reputation: 1 }, lines) } break }
    case 'mk_vote_trade': { const m = mkOf(s, pl.memberId); const b = s.bills.find(x => x.id === pl.billId)
      if (choice === 'deal') { addPledge(s, { memberId: m.id, dir: 'mine', kind: 'vote', billId: b?.id, text: `לתמוך ב"${b?.title ?? 'ההצעה'}" של ${m.fullName}`, dueDate: addDays(s.currentDate, 90), reliable: true }); trustLine(s, m.id, 10, lines); lines.push('נרשמה הבטחה') }
      else if (choice === 'payback') { fx(s, { influence: 1 }, lines); trustLine(s, m.id, -3, lines) } else trustLine(s, m.id, -3, lines); break }
    case 'mk_pairing_offer': { const m = mkOf(s, pl.memberId)
      if (choice === 'accept') { const b = s.bills.find(x => x.id === pl.billId); if (b && !k.pairs?.[b.id]) { k.pairs = { ...(k.pairs ?? {}), [b.id]: true }; delete k.votes[b.id]; if (k.playerVotes?.[b.id]) delete k.playerVotes[b.id][b.stage]; logEvent(s, 'player', 'bill', `הסכם קיזוז בהצבעה על ${b.title} (${m.fullName})`); lines.push(`קיזוז נרשם: ${b.title}`) } trustLine(s, m.id, 5, lines) } break }
    case 'mk_faction_ultimatum': { const m = mkOf(s, pl.memberId)
      if (choice === 'promise') { addPledge(s, { memberId: m.id, dir: 'mine', kind: 'favor', text: `לשבץ את ${m.fullName} בוועדה או בממשלה`, dueDate: addDays(s.currentDate, 120), reliable: true }); m.loyaltyToLeader = clamp(m.loyaltyToLeader + 20); lines.push('נאמנות עולה ב-20', 'נרשמה הבטחה') }
      else if (choice === 'talk') { m.loyaltyToLeader = clamp(m.loyaltyToLeader + 8); trustLine(s, m.id, 5, lines); lines.push('נאמנות עולה ב-8') }
      else { m.loyaltyToLeader = clamp(m.loyaltyToLeader - 12); if (me) me.unity = clamp(me.unity - 3); lines.push('נאמנות יורדת ב-12', 'אחדות יורדת ב-3') } break }
    case 'contact_slot_request': { const ct = contactById(s, String(pl.contactId)); if (!ct) throw new GameError('איש הקשר לא נמצא.', 'GONE')
      if (choice === 'slot' && me) { recruitContactToParty(s, ct.id, me.id, crmRel(s, ct.id)); ;(k.crm!.recruited ??= {})[ct.id] = k.month; me.unity = clamp(me.unity - 4); myPopBoost(s, 0.3); fx(s, { localStanding: 1 }, lines); lines.push(`${ct.name} ברשימה`, 'אחדות יורדת ב-4', 'פופולריות המפלגה עולה'); news(s, `${ct.name} נכנס/ת לרשימת ${pName(me)}`, ct.role, [me.id]); replaceContactWithFictionalSuccessor(s, ct.id, 'entered_politics') }
      else if (choice === 'staff') crmAdd(s, ct.id, 5, lines); else crmAdd(s, ct.id, -2, lines); break }
    case 'contact_primary_alliance': { const ct = contactById(s, String(pl.contactId)); if (!ct) throw new GameError('איש הקשר לא נמצא.', 'GONE')
      if (choice === 'ally') { crmAdd(s, ct.id, 8, lines); const camp = (k.camp ??= { power: 0, rallies: 0, ultimatums: 0, listProgress: 0 }); camp.power = round1(clamp(camp.power + PRIMARY_ALLY_POWER)); fx(s, { network: 1 }, lines); ;((k.crm!.pAlliance ??= {}))[ct.id] = k.month; lines.push(`כוח המחנה בפריימריז +${PRIMARY_ALLY_POWER}`, 'הברית נרשמה'); logEvent(s, 'player', 'crm', `ברית פריימריז הדדית עם ${ct.name}`) }
      else if (choice === 'endorse') crmAdd(s, ct.id, 4, lines); else crmAdd(s, ct.id, -2, lines); break }
    case 'mayor_local_request': { const ct = contactById(s, String(pl.contactId))!
      if (choice === 'public') { crmAdd(s, ct.id, 10, lines); fx(s, { localStanding: 2 }, lines); myPopBoost(s, 0.15); news(s, `${c.name} מגבה/ת את ${ct.name} בעניין ${ct.city ?? 'העיר'}`, 'תמיכה פומבית בראש העיר.', myPartyId(s) ? [myPartyId(s)!] : []) }
      else if (choice === 'soon') crmAdd(s, ct.id, 3, lines); else crmAdd(s, ct.id, -8, lines); break }
    case 'journalist_pre_2000': { const ct = contactById(s, String(pl.contactId))!
      if (choice === 'comment') { fx(s, { reputation: 0.5 }, lines); crmAdd(s, ct.id, 3, lines) }
      else if (choice === 'leak') { const rival = s.parties.filter(p => p.id !== myPartyId(s) && p.kind !== 'faction' && p.seats > 0).sort((a, b) => b.popularity - a.popularity)[0]; if (rival) { rival.popularity = clamp(round1(rival.popularity - 0.6), 0, 100); lines.push(`${pName(rival)} יורדת ב-0.6 בסקר`); news(s, `דליפה ל-20:00 פוגעת ב${pName(rival)}`, `${ct.name} פרסם/ה זווית שלא לייחוס.`, [rival.id]) } myPopBoost(s, 0.3); crmAdd(s, ct.id, 4, lines)
        if (rng.chance(0.25)) { fx(s, { integrity: -2 }, lines); news(s, `נחשף: מי הדליף על ${rival ? pName(rival) : 'היריב'}`, 'הדליפה יוחסה לצוות שלכם.', []) } }
      else crmAdd(s, ct.id, -2, lines); break }
    case 'donor_strings_attached': { const ct = contactById(s, String(pl.contactId))!; const amt = Number(pl.amount) || 30
      if (choice === 'commit') { fx(s, { funds: amt, integrity: -4 }, lines); addPledge(s, { memberId: ct.id, dir: 'mine', kind: 'favor', text: `לתמוך בעמדת ${ct.name} בחקיקה הכלכלית`, dueDate: addDays(s.currentDate, 120), reliable: true }); lines.push('נרשמה הבטחה'); if (rng.chance(0.2)) news(s, `דליפה: תרומה של ${ct.name} לקמפיין`, 'שאלות על תנאים נלווים.', myPartyId(s) ? [myPartyId(s)!] : []) }
      else if (choice === 'small') fx(s, { funds: 15 }, lines); else { fx(s, { integrity: 1 }, lines); crmAdd(s, ct.id, -3, lines) } break }
    case 'union_civic_influencer_collab': { const ct = contactById(s, String(pl.contactId))!
      if (choice === 'collab') { fx(s, { funds: 15, network: 2 }, lines); myPopBoost(s, 0.2); crmAdd(s, ct.id, 4, lines) } else if (choice === 'quiet') crmAdd(s, ct.id, 4, lines); else crmAdd(s, ct.id, -1, lines); break }
    case 'advisor_crisis_alert': { const b = (k.brewing ?? []).find(x => x.id === pl.brewId)
      if (choice === 'attack') { if (b) b.intervened = true; fx(s, { integrity: -1, recognition: 1 }, lines) } else if (choice === 'lowprofile') { if (b) b.intervened = true; fx(s, { reputation: 0.5, recognition: -0.5 }, lines) } break }
    case 'advisor_pledge_warning': { const p = k.pledges.find(x => x.id === pl.pledgeId)
      if (p && p.status === 'open') { if (choice === 'keep') { settleMine(s, p, true); lines.push('ההבטחה קוימה') } else if (choice === 'extend') { p.dueDate = addDays(p.dueDate, 30); if (s.members.some(m => m.id === p.memberId)) trustLine(s, p.memberId, -2, lines); lines.push('המועד נדחה ב-30 יום') } } break }
    case 'advisor_opportunity': { const t = party(s, String(pl.partyId))
      if (choice === 'act' && t) { if (pl.mode === 'court' && t.leaderId) { trustLine(s, t.leaderId, 8, lines); t.satisfaction = clamp(t.satisfaction + 4); lines.push(`${pName(t)}: שביעות רצון עולה ב-4`) } else { t.unity = clamp(t.unity - 3); lines.push(`אחדות ${pName(t)} יורדת ב-3`) } } break }
    case 'party_merger_offer': { const p = party(s, String(pl.partyId)); if (!p) throw new GameError('המפלגה כבר לא קיימת.', 'GONE')
      if (choice === 'join') doJoin(s, p, 0, lines)
      else if (choice === 'upgrade') { const odds = clamp(0.3 + c.recognition / 250 + trustOf(s, String(pl.leaderId)) / 300, 0.1, 0.85); if (rng.chance(odds)) { lines.push('המקום הבכיר אושר'); doJoin(s, p, 6, lines) } else { trustLine(s, String(pl.leaderId), -4, lines); lines.push('ההצעה נסוגה') } } break }
    case 'party_leader_merger_offer': { const o = party(s, String(pl.otherPartyId)); const mine = leaderOf(s); if (!o || !mine) throw new GameError('אחת המפלגות כבר לא קיימת.', 'GONE'); const lid = o.leaderId ?? ''
      if (choice === 'merge') doMerge(s, !!pl.meLeads, mine, o, lines)
      else if (choice === 'bloc') { (s.plannedBlocs ??= []).push([mine.id, o.id]); trustLine(s, lid, 8, lines); lines.push(`בלוק טכני נרשם: ${pName(mine)} + ${pName(o)}`); news(s, `${pName(mine)} ו${pName(o)} יתמודדו ברשימה משותפת`, 'הסכמה על בלוק טכני: ריצה יחד והתפצלות אחרי ההשבעה.', [mine.id, o.id]) }
      else if (choice === 'lead') { const odds = clamp(0.25 + c.influence / 250 + c.recognition / 300 + trustOf(s, lid) / 300, 0.1, 0.85); if (rng.chance(odds)) { lines.push('המו"מ הצליח: אתם בראש הרשימה'); doMerge(s, true, mine, o, lines) } else trustLine(s, lid, -6, lines) }
      else { mine.unity = clamp(mine.unity + 3); lines.push('אחדות עולה ב-3'); trustLine(s, lid, -3, lines) } break }
    default: throw new GameError('סוג הודעה לא מוכר.', 'NO_DECISION')
  }
  return lines
}
/** answer the open inbox message with a choice or (when AI is configured) free text read locally into a style */
export function decideInbox(s: GameState, a: { choiceId?: string; text?: string }) {
  const { k } = need(s); const d = k.decision; if (!d?.triggerType) throw new GameError('אין הודעה שמחכה להחלטה.', 'NO_DECISION')
  const cid = d.payload?.contactId
  if (typeof cid === 'string' && !contactById(s, cid)) { // legacy save: the sender was one of the removed fictional contacts (c-*) - close the message quietly
    const nx = (k.inboxQueue ?? []).shift(); k.decision = nx; if (!k.inboxQueue?.length) k.inboxQueue = undefined
    return { id: d.id, month: d.month, style: 'closed', text: `${d.senderName}: ההודעה נסגרה (איש הקשר כבר לא ברשימה)`, lines: [] }
  }
  const rng = new Rng(s); let lines: string[]; let said: string; let style = 'choice'
  if (a.choiceId !== undefined) {
    const chc = d.choices?.find(x => x.id === a.choiceId); if (!chc) throw new GameError('בחירה לא מוכרת.', 'NO_TARGET')
    if (chc.costFunds && k.funds < chc.costFunds) throw new GameError('אין מספיק כסף.', 'NO_FUNDS')
    if (chc.costFunds) k.funds -= chc.costFunds
    lines = applyChoice(s, d, chc.id, rng); said = chc.label; style = chc.id
  } else {
    const text = (a.text ?? '').trim(); if (text.length < 2) throw new GameError('כתבו תגובה או בחרו אחת מהאפשרויות.', 'EMPTY'); if (text.length > DEC.maxText) throw new GameError(`עד ${DEC.maxText} תווים.`, 'TOO_LONG')
    if (!isSafe(text, s) || blocked(text).length) throw new GameError(SAFE_NOTE, 'UNSAFE')
    const st = readStyle(text).style; applyFx(s, effectOf({}, st)); lines = [`נקרא כסגנון: ${DEC.styleLabel[st]}`]; said = text; style = st
    if (d.senderType === 'mk' && d.senderId && s.members.some(m => m.id === d.senderId)) bump(s, d.senderId, st === 'attack' ? -3 : st === 'conciliatory' || st === 'generous' ? 3 : 1)
  }
  const res = { id: d.id, month: d.month, style, text: `${d.senderName}: ${said}`, lines }
  ;(k.decisionLog ??= []).unshift(res); if (k.decisionLog.length > DEC.logMax) k.decisionLog.length = DEC.logMax
  logEvent(s, 'player', 'inbox', `${d.senderName} (${d.title}): ${said}${lines.length ? ` (${lines.join(', ')})` : ''}`)
  const next = (k.inboxQueue ?? []).shift(); k.decision = next; if (!k.inboxQueue?.length) k.inboxQueue = undefined
  return res
}

/* ───────── Phase 3C: counter-offers ───────── */
const CO = p3.counter as { triggers: string[]; base: number; perRel: number; perNegotiation: number; perDistance: number; min: number; max: number; walkAwayBelow: number; kinds: Record<CounterOfferKind, { label: string; mod: number; refundShare?: number; flatFunds?: number; influence?: number; network?: number; reputation?: number; recognition?: number }>; frictionMin: number; frictionMax: number }
export const COUNTER_KINDS = Object.keys(CO.kinds) as CounterOfferKind[]
export const COUNTER_LABEL = Object.fromEntries(COUNTER_KINDS.map(k => [k, CO.kinds[k].label])) as Record<CounterOfferKind, string>
function findMsg(s: GameState, msgId: string): { d: DecisionState; inQueue: boolean } | undefined {
  const k = s.career61; if (!k) return undefined
  if (k.decision?.id === msgId) return { d: k.decision, inQueue: false }
  const q = (k.inboxQueue ?? []).find(x => x.id === msgId); return q ? { d: q, inQueue: true } : undefined
}
/** ideological distance 0..100 between the sender and the player's party: MK profile axes (1-10) vs the party's positions, otherwise contact lean vs party spectrum */
function counterDistance(s: GameState, d: DecisionState): number {
  const p = party(s, myPartyId(s)); if (!p) return 25
  const m = d.senderType === 'mk' ? s.members.find(x => x.id === d.senderId) : undefined
  const ax = m ? getMkAxes(m.fullName) : undefined
  if (ax) { const f = (v: number) => v * 4.5 / 100 + 5.5; const q = p.positions; const diff = (Math.abs(ax.security - f(q.security)) + Math.abs(ax.economy - f(q.economy)) + Math.abs(ax.religion - f(q.religion)) + Math.abs(ax.judiciary - f(q.judiciary))) / 4; return Math.round(diff / 9 * 100) }
  const ct = d.senderType === 'contact' && d.senderId ? contactById(s, d.senderId) : undefined
  if (ct) return Math.abs(p.spectrum - ct.lean)
  const o = d.senderType === 'mk' && m ? party(s, m.currentPartyId) : undefined; return o ? Math.abs(o.spectrum - p.spectrum) : 25
}
/** Pure, deterministic acceptance chance of a counter-offer on an open inbox message */
export function counterOfferChance(s: GameState, msgId: string, kind: CounterOfferKind): { pct: number; summary: string } {
  const f = findMsg(s, msgId); const K = CO.kinds[kind]
  if (!f || !K || !CO.triggers.includes(String(f.d.triggerType))) return { pct: 0, summary: 'אי אפשר להגיש הצעת נגד להודעה הזו' }
  const rel = f.d.senderType === 'mk' && f.d.senderId ? trustOf(s, f.d.senderId) : f.d.senderId ? crmRel(s, f.d.senderId) : 40
  const pol = polOf(s, s.career?.personId ?? ''); const neg = pol ? traitsOf(pol).negotiation : 50; const dist = counterDistance(s, f.d)
  const pct = Math.round(clamp(CO.base + rel * CO.perRel + (neg - 50) * CO.perNegotiation - dist * CO.perDistance + K.mod, CO.min, CO.max))
  return { pct, summary: `${K.label}: אמון ${Math.round(rel)}, כושר מו"מ ${Math.round(neg)}, מרחק אידיאולוגי ${Math.round(dist)} → ${pct}%` }
}
/** CAREER61_INBOX_COUNTER: one counter-offer per message. Success resolves the deal on better terms; failure costs 3-5 trust and the other side may walk away. */
export function counterInbox(s: GameState, a: { msgId: string; kind: CounterOfferKind }) {
  const { k } = need(s); const f = findMsg(s, a.msgId); if (!f) throw new GameError('ההודעה לא נמצאה.', 'NO_MSG')
  const d = f.d; if (!CO.triggers.includes(String(d.triggerType))) throw new GameError('אי אפשר להגיש הצעת נגד להודעה הזו.', 'NO_COUNTER')
  if (d.countered) throw new GameError('כבר הגשתם הצעת נגד להודעה הזו.', 'ALREADY_COUNTERED')
  const K = CO.kinds[a.kind]; if (!K) throw new GameError('סוג הצעת נגד לא מוכר.', 'BAD_COUNTER')
  const { pct } = counterOfferChance(s, d.id, a.kind); const rng = new Rng(s); d.countered = true
  if (f.inQueue) { k.inboxQueue = (k.inboxQueue ?? []).filter(x => x.id !== d.id); if (k.decision) (k.inboxQueue ??= []).unshift(k.decision); k.decision = d }
  const primary = d.choices?.find(c => c.tone === 'primary') ?? d.choices?.[0]
  if (rng.chance(pct / 100) && primary) {
    const cost = primary.costFunds ?? 0; const lines: string[] = []
    if (a.kind === 'soften_cost') { if (cost) { const cut = Math.round(cost * (K.refundShare ?? 0.5)); primary.costFunds = Math.max(0, cost - cut); lines.push(`העלות ירדה ב-${cut}`) } else { k.funds += K.flatFunds ?? 0; lines.push(`תנאים טובים יותר: +${K.flatFunds ?? 0} לקופה`) } }
    else if (a.kind === 'ask_committee_backing') { fx(s, { influence: K.influence ?? 0, network: K.network ?? 0 }, lines); lines.push('הצד השני מתחייב לגיבוי בוועדה') }
    else { fx(s, { reputation: K.reputation ?? 0, recognition: K.recognition ?? 0 }, lines); lines.push('הצד השני מצהיר בפומבי על תמיכתכם') }
    d.counterResult = `הצעת הנגד התקבלה (${pct}%): ${lines.join(', ')}`
    const res = decideInbox(s, { choiceId: primary.id }); res.lines.unshift(...lines); logEvent(s, 'player', 'inbox', `הצעת נגד מצליחה מול ${d.senderName}: ${lines.join(', ')}`); return { accepted: true, pct, result: d.counterResult }
  }
  const fr = CO.frictionMin + Math.floor(rng.next() * (CO.frictionMax - CO.frictionMin + 1)); const lines: string[] = []
  if (d.senderType === 'mk' && d.senderId) trustLine(s, d.senderId, -fr, lines); else if (d.senderId) crmAdd(s, d.senderId, -fr, lines)
  const walk = pct < CO.walkAwayBelow && rng.chance(0.5)
  d.counterResult = walk ? `הצעת הנגד נדחתה (${pct}%): ${d.senderName} פורש/ת מהעסקה. ${lines.join(', ')}` : `הצעת הנגד נדחתה (${pct}%): ${d.senderName} מחזיק/ה בעמדה. ${lines.join(', ')}`
  logEvent(s, 'player', 'inbox', d.counterResult)
  if (walk) { const nx = (k.inboxQueue ?? []).shift(); k.decision = nx; if (!k.inboxQueue?.length) k.inboxQueue = undefined }
  return { accepted: false, pct, result: d.counterResult }
}
