import { markTask } from './tasks61'
import { lobbyMeetBonus } from './lobby'
import type { GameState, Intent61, MeetingResult } from '../types'
import { GameError } from '../types'
import { C61, publicTrust, trustOf } from './career61'
import { addPledge } from './pledges'
import { alignment } from './politics'
import { grievance } from './memory'
import { logEvent } from './log'
import { remember } from './memory'
import { Rng } from './rng'
import { bioMod, BIO, hasTrait } from './biographyTraits'
import { clamp, round1 } from '../utils/misc'

/** Phase 61-B: the meeting is the main verb. The outcome comes from a scored decision (factors are kept and shown),
 *  the Hebrew line is a template chosen after the outcome (an LLM could only voice it, never decide it). */
export const INTENT_LABEL: Record<Intent61, string> = { support: 'בקשת תמיכה בהצעת חוק', alliance: 'הצעת ברית', commitment: 'התחייבות', pressure: 'הפעלת לחץ' }
export const INTENT_HINT: Record<Intent61, string> = {
  support: 'מבקשים הצבעה בעד הצעה. בלי להציע דבר בתמורה.',
  alliance: 'ברית מחזקת אמון קבוע. דורשת אמון קודם.',
  commitment: 'מציעים טובה בתמורה לתמיכה (אתם מתחייבים להשיב טובה).',
  pressure: 'משתמשים במוניטין ובהשפעה. מצליח לעיתים, אך פוגע באמון.',
}
const LINES: Record<Intent61, Record<'yes' | 'maybe' | 'no', string[]>> = {
  support: { yes: ['"אני איתך בהצבעה הזו."', '"אני בפנים. אצביע בעד."'], maybe: ['"אשקול. תחזרו אליי כשיהיה יותר ברור."', '"לא סגור עדיין, אבל אני לא נגד."'], no: ['"זה לא בשבילי. אני מצטער."', '"הסיעה שלי לא תתמוך, ואני איתה."'] },
  alliance: { yes: ['"בואו נעבוד יחד. יש לנו אינטרסים משותפים."', '"סגרנו. ברית."'], maybe: ['"נתחיל בשיתוף פעולה נקודתי ונראה."', '"עוד מוקדם לדבר על ברית."'], no: ['"אין בינינו מספיק אמון לברית."', '"אני לא קושר את עצמי לאף אחד כרגע."'] },
  commitment: { yes: ['"עסקה. אני סומך על המילה שלך."', '"בסדר, ואתה חייב לי."'], maybe: ['"אני אחשוב על ההצעה."', '"זה לא מספיק, אבל זה התחלה."'], no: ['"ההצעה לא מעניינת אותי."', '"לא על בסיס הבטחות. אולי בפעם אחרת."'] },
  pressure: { yes: ['"בסדר, בסדר. אבל אל תחשוב שאשכח את זה."', '"אין לי ברירה. אצביע בעד."'], maybe: ['"אל תלחץ עליי. אענה בהמשך."', '"אתה מגזים, אבל אקח את זה בחשבון."'], no: ['"איומים? אל תנסה עליי."', '"סיימנו את השיחה הזו."'] },
}
export const OPEN_BILL_STAGES = ['proposed', 'committee', 'final']
export const openBills = (s: GameState) => s.bills.filter(b => OPEN_BILL_STAGES.includes(b.stage))

export function meet(s: GameState, a: { targetId: string; intent: Intent61; billId?: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS')
  const m = s.members.find(x => x.id === a.targetId && x.status === 'active' && x.id !== c.personId); if (!m) throw new GameError('בחרו חבר/ת כנסת לפגישה.', 'NO_TARGET')
  const needsBill = a.intent !== 'alliance'
  const bill = needsBill ? s.bills.find(b => b.id === a.billId && OPEN_BILL_STAGES.includes(b.stage)) : undefined
  if (needsBill && !bill) throw new GameError('בחרו הצעת חוק פתוחה שעליה מדברים.', 'NO_BILL')
  const cfg = C61.meeting; const W = cfg.weights; const I = cfg.intents[a.intent]
  const trust = trustOf(s, m.id)
  if (I.minTrust && trust < I.minTrust) throw new GameError(`ברית דורשת אמון של ${I.minTrust} לפחות (כרגע ${trust}).`, 'LOW_TRUST')
  const rng = new Rng(s)
  const pol = s.politicians.find(x => x.id === m.id); const party = s.parties.find(p => p.id === m.currentPartyId); const mine = s.parties.find(p => p.id === c.partyId)
  const sameParty = !!c.partyId && m.currentPartyId === c.partyId
  const inCo = (id?: string) => !!id && s.government.coalitionPartyIds.includes(id)
  const count = k.meets[m.id] ?? 0
  const ideo = bill && party ? alignment(bill.stance, party.positions) * W.ideology : party && mine ? (20 - Math.abs(party.spectrum - mine.spectrum) / 2.5) : 0
  const factors: { label: string; value: number }[] = [
    { label: 'אמון אישי', value: (trust - 50) * W.trust },
    { label: bill ? 'התאמה אידיאולוגית להצעה' : 'קרבה אידיאולוגית', value: ideo },
    { label: 'אותה מפלגה', value: sameParty ? W.sameParty : 0 },
    { label: 'חלוקה קואליציה/אופוזיציה', value: party && mine && inCo(party.id) !== inCo(mine.id) ? W.campDivide : 0 },
    { label: 'נאמנות ליו"ר (מושכת לקו הסיעה)', value: sameParty ? 0 : -(m.loyaltyToLeader - 50) * W.loyaltyPull },
    { label: 'שאפתנות', value: pol ? (pol.leadership - 50) * W.ambition : 0 },
    { label: 'זיכרון מהאינטראקציות הקודמות', value: pol ? grievance(pol, c.personId) * W.memory : 0 },
    { label: 'אמון הציבור בך', value: (publicTrust(s) - 50) * W.publicTrust },
    { label: 'השפעתך', value: c.influence * W.influence },
    { label: 'שדולה משותפת', value: lobbyMeetBonus(s, m.id, bill?.topic) },
    { label: 'עייפות מפגישות חוזרות החודש', value: count * W.fatigue },
  ]
  // Phase 87: the player's written biography changes how this MK reads them
  let skeptic = false; let respect = false; let official = false
  { const yr = Number(s.currentDate.slice(0, 4)); const age = pol?.birthYear ? yr - pol.birthYear : 0; const isLeader = !!party && party.leaderId === m.id
    const vet = (age >= BIO.meeting.veteranAge || isLeader) ? bioMod(s, 'veteranMkTrustDelta') : 0
    if (vet) { factors.push({ label: vet < 0 ? 'רקע אישי: ותיקים ספקנים כלפי צעירים' : 'רקע אישי: ותיקים מעריכים ניסיון', value: vet * BIO.meeting.scale }); if (vet < 0) skeptic = true }
    const sp = party?.spectrum ?? -1; const def = sp >= BIO.meeting.defenseSpectrum[0] && sp <= BIO.meeting.defenseSpectrum[1] ? bioMod(s, 'defenseMkTrustDelta') : 0
    if (def) { factors.push({ label: 'רקע אישי: כבוד לרקע קרבי', value: def * BIO.meeting.scale }); respect = true }
    if (isLeader && hasTrait(s, 'former_senior_official')) { factors.push({ label: 'רקע אישי: יו"ר מפלגה מתייחס/ת מהר לבעל תפקיד בכיר', value: BIO.meeting.leaderOfficialBonus }); official = true } }
  if (a.intent === 'pressure') factors.push({ label: 'מינוף', value: (c.reputation + c.influence) * (I.leverage ?? 0) })
  if (a.intent === 'commitment') factors.push({ label: 'הצעת טובה בתמורה', value: 10 })
  const jitter = round1(rng.range(-W.jitter, W.jitter)); factors.push({ label: 'מזל (אקראי מוגרל)', value: jitter })
  const rounded = factors.map(f => ({ ...f, value: round1(f.value) }))
  const total = round1(rounded.reduce((t, f) => t + f.value, 0))
  const outcome: MeetingResult['outcome'] = total >= I.threshold ? 'yes' : total >= I.threshold - W.maybeBand ? 'maybe' : 'no'
  const dTrust = outcome === 'yes' ? I.trustYes : outcome === 'maybe' ? I.trustMaybe : I.trustNo
  const gain = dTrust > 0 ? Math.round(dTrust * Math.pow(cfg.diminish, count)) : dTrust
  const before = trust; const after = clamp(trust + gain)
  k.trust[m.id] = after; k.meets[m.id] = count + 1; k.actionsLeft -= 1; markTask(s, 'meet')
  const due = new Date(s.currentDate + 'T00:00:00Z'); due.setUTCMonth(due.getUTCMonth() + cfg.pledgeMonths); const dueDate = due.toISOString().slice(0, 10)
  if (outcome === 'yes') {
    if (a.intent === 'alliance') { if (!k.allies.includes(m.id)) k.allies.push(m.id); k.trust[m.id] = Math.max(k.trust[m.id], C61.withYouThreshold + 5) }
    else {
      const rel = clamp(cfg.reliableBase + after * cfg.reliablePerTrust - (a.intent === 'pressure' ? cfg.reliablePressurePenalty : 0), 0.05, 0.97)
      addPledge(s, { memberId: m.id, dir: 'theirs', kind: 'vote', billId: bill!.id, text: `יצביע/תצביע בעד "${bill!.title}"`, dueDate, reliable: rng.chance(rel) })
      if (a.intent === 'commitment') addPledge(s, { memberId: m.id, dir: 'mine', kind: 'favor', text: `להשיב טובה ל${m.fullName}`, dueDate, reliable: true })
    }
  }
  if (a.intent === 'pressure' && outcome !== 'yes') remember(s, m.id, { kind: 'criticized', otherId: c.personId, text: `${c.name} ניסה/תה ללחוץ`, weight: 0.5 })
  if (a.intent === 'pressure' && outcome === 'yes') remember(s, m.id, { kind: 'excluded', otherId: c.personId, text: `${c.name} כפה/תה הסכמה`, weight: 0.3 })
  const line0 = rng.pick(LINES[a.intent][outcome])
  const line = outcome !== 'yes' && skeptic ? BIO.meeting.skepticLine : outcome === 'yes' && official ? BIO.meeting.officialLine : outcome === 'yes' && respect ? BIO.meeting.respectLine : line0
  const result: MeetingResult = { targetId: m.id, name: m.fullName, intent: a.intent, billTitle: bill?.title, outcome, line, trustBefore: before, trustAfter: k.trust[m.id], factors: rounded, total, needed: I.threshold, date: s.currentDate }
  k.lastMeeting = result
  logEvent(s, 'player', 'meeting', `${INTENT_LABEL[a.intent]} – ${m.fullName}: ${outcome === 'yes' ? 'הסכים/ה' : outcome === 'maybe' ? 'פתוח/ה' : 'סירב/ה'} (אמון ${before}→${k.trust[m.id]})`)
}
