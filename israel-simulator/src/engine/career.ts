import { addScar } from './scars61'
import { gnd, type Gender } from '../utils/gender'
import type { CareerState, GameState, KnessetMember, Party, SubStage } from '../types'
import { reservedSlot, MV as MVC } from './movement'
import { GameError } from '../types'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import cfg from '../../config/progression.json'
import { appointDeputy, appointMinister, createPolitician, dismissMinister } from './government'
import { baseMember, createParty, partyMembers, setPartyLeader, syncSeats } from './members'
import { proposeBill } from './parliament'
import { normalizePopularity } from './campaign'
import { remember } from './memory'

/** Career state machine (docs/spec/01-career.md). Tier 1 stages are earned and stored; tier 2/3 stages are DERIVED
 *  from the world every tick (posts held, party leadership, coalition), so losing a portfolio or a seat drops the player naturally. */
export const careerConfig = cfg
export type CareerActionId = keyof typeof cfg.actions
export const STAGE_ORDER: SubStage[] = ['1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2', '2.3', '2.4', '3.1', '3.2', '3.3', '3.4']
export const STAGE_LABEL: Record<SubStage, string> = {
  '1.1': 'פעיל/ה', '1.2': 'פעיל/ת מפלגה', '1.3': 'דמות מקומית', '1.4': 'דמות ארצית', '1.5': 'מועמד/ת',
  '2.1': 'ח"כ מן השורה', '2.2': 'חבר/ת ועדה', '2.3': 'סגן/ית שר', '2.4': 'שר/ה',
  '3.1': 'יו"ר מפלגה קטנה', '3.2': 'ראש/ת האופוזיציה', '3.3': 'שותף/ה בכיר/ה בקואליציה', '3.4': 'ראש/ת הממשלה',
}
/** The stage title in the player's own gender ("חברת ועדה", "סגנית שר", "שרה", "ראשת הממשלה"); without a gender the slash form is kept. */
export const stageLabel = (sub: SubStage, gender?: Gender): string => gnd(STAGE_LABEL[sub], gender)
export const CAREER_ACTIONS: { id: CareerActionId; label: string; hint: string }[] = [
  { id: 'post', label: 'פוסט ברשת', hint: 'זול ומהיר, מעט חשיפה' },
  { id: 'demo', label: 'הפגנה', hint: 'חשיפה גבוהה, מעט סיכון' },
  { id: 'ngo', label: 'פעילות בעמותה', hint: 'בונה קשרים ומוניטין' },
  { id: 'oped', label: 'מאמר דעה', hint: 'חשיפה בינונית-גבוהה' },
  { id: 'joinMovement', label: 'הצטרפות לתנועה', hint: 'מרחיב את רשת הקשרים' },
  { id: 'joinParty', label: 'הצטרפות למפלגה', hint: 'בוחרים מפלגה ומתחילים לפעול בתוכה' },
  { id: 'recruit', label: 'גיוס חברים', hint: 'מגדיל השפעה בתוך המפלגה' },
  { id: 'branch', label: 'הקמת סניף', hint: 'השפעה וקשרים מקומיים' },
  { id: 'struggle', label: 'מאבק פנימי', hint: 'השפעה גבוהה, אבל מסוכן ליושרה ולקרבה ליו"ר' },
  { id: 'localAlliance', label: 'ברית מקומית', hint: 'מחזק מעמד מקומי' },
  { id: 'committee', label: 'ועד שכונה', hint: 'מעמד מקומי והכרות' },
  { id: 'runCouncil', label: 'התמודדות למועצה', hint: 'דורש מעמד מקומי; הצלחה פותחת את 1.4' },
  { id: 'media', label: 'הופעה תקשורתית', hint: 'חשיפה ארצית' },
  { id: 'book', label: 'כתיבת ספר', hint: 'חשיפה גדולה; פעם בחצי שנה' },
  { id: 'meetLeader', label: 'פגישה עם יו"ר המפלגה', hint: 'מגדיל קרבה ליו"ר' },
  { id: 'primaries', label: 'התמודדות בפריימריז', hint: 'דורש הכרות וקרבה; הצלחה = מקום ברשימה' },
  { id: 'listCampaign', label: 'קמפיין אישי ברשימה', hint: 'משפר את מקומך ברשימה' },
  { id: 'speech', label: 'נאום במליאה', hint: 'פעילות פרלמנטרית והכרות' },
  { id: 'question', label: 'שאילתה', hint: 'פעילות פרלמנטרית' },
  { id: 'privateBill', label: 'הצעת חוק פרטית', hint: 'פעילות גבוהה; ההצעה נכנסת להליך החקיקה' },
  { id: 'ally', label: 'בניית בריתות', hint: 'קרבה ליו"ר וקשרים' },
  { id: 'hearing', label: 'דיון בוועדה', hint: 'מוניטין פרלמנטרי' },
  { id: 'expose', label: 'חשיפת כשל', hint: 'מוניטין והכרות, בסיכון' },
  { id: 'ministryWork', label: 'עבודת משרד', hint: 'מוניטין כסגן/שר' },
  { id: 'challengeLeader', label: 'אתגור יו"ר המפלגה', hint: 'הצלחה = כניסה ל-Tier 3; כישלון פוגע בהשפעה' },
  { id: 'foundParty', label: 'הקמת מפלגה חדשה', hint: 'דורש הכרות גבוהה; מפלגה של אדם אחד שצריכה להגיע לאחוז החסימה' },
  { id: 'rally', label: 'כנס תמיכה', hint: 'מעלה את המפלגה בסקרים' },
  { id: 'partyMedia', label: 'קמפיין תקשורתי', hint: 'מעלה את המפלגה והכרות' },
  { id: 'pressure', label: 'לחץ על הממשלה', hint: 'מערער יציבות קואליציה (ראש האופוזיציה)' },
  { id: 'retire', label: 'פרישה', hint: 'מסיים את הקריירה ומציג הערכה היסטורית' },
]

const idx = (st: SubStage) => STAGE_ORDER.indexOf(st)
const stats = ['recognition', 'network', 'influence', 'localStanding', 'closeness', 'activity', 'reputation'] as const
type Stat = typeof stats[number]
const cap = (k: Stat, v: number) => (k === 'network' ? Math.max(0, v) : clamp(v))

export function startCareer(s: GameState, name: string) {
  const n = name.trim(); if (n.length < 2) throw new GameError('יש להזין שם לדמות.', 'BAD_NAME')
  s.career = {
    name: n, tier: 1, subStage: '1.1', recognition: 2, network: 0, integrity: 80, influence: 0, localStanding: 0, closeness: 0, activity: 0, reputation: 0,
    councilSeat: false, listOffer: false, committeeMember: false, cooldowns: {}, peak: '1.1', fails: 0, apLeft: cfg.actionPointsPerWeek, weeks: 0,
    history: [{ date: s.currentDate, text: `${n} מתחיל/ה את הדרך כפעיל/ה (1.1).` }],
  }
  logEvent(s, 'player', 'career', `${n} מתחיל/ה קריירה ציבורית`)
}

function note(s: GameState, text: string, source: 'player' | 'system' = 'system') {
  const c = s.career!; c.history.unshift({ date: s.currentDate, text }); c.history.length = Math.min(c.history.length, 60); logEvent(s, source, 'career', text)
}
export function setStage(s: GameState, st: SubStage, why: string) {
  const c = s.career!; if (c.subStage === st) return
  const up = idx(st) > idx(c.subStage)
  c.subStage = st; c.tier = Number(st[0]) as 1 | 2 | 3
  if (idx(st) > idx(c.peak)) c.peak = st
  note(s, `${up ? 'התקדמות' : 'ירידה'}: ${STAGE_LABEL[st]} (${st}) – ${why}`)
}
const polOf = (s: GameState) => s.politicians.find(p => p.id === s.career?.personId)
const mkOf = (s: GameState): KnessetMember | undefined => s.members.find(m => m.id === s.career?.personId && m.status === 'active')
const partyOf = (s: GameState): Party | undefined => s.parties.find(p => p.id === s.career?.partyId)
const isMk = (s: GameState) => !!mkOf(s)

/** Why an action cannot be used right now ('' = usable). */
export function blockedReason(s: GameState, act: CareerActionId, params: { partyId?: string } = {}): string {
  const c = s.career; if (!c) return 'אין דמות קריירה'
  const a = cfg.actions[act]; if (!a) return 'פעולה לא מוכרת'
  if (c.legacy) return 'הקריירה הסתיימה'
  if (!(a.stages as string[]).includes(c.subStage)) return `לא זמינה בשלב ${c.subStage}`
  if (c.apLeft < a.ap) return 'אין מספיק נקודות פעולה'
  const cd = c.cooldowns[act]; if (cd !== undefined && cd > c.weeks) return `זמינה שוב בעוד ${cd - c.weeks} שבועות`
  const g = cfg.gates
  switch ((a as { special?: string }).special) {
    case 'joinParty': if (params.partyId !== undefined && !s.parties.some(p => p.id === params.partyId && p.seats > 0 && p.kind !== 'faction')) return 'בחרו מפלגה פעילה'; if (c.partyId) return 'כבר חבר/ת במפלגה'; break
    case 'runCouncil': if (c.localStanding < g.council.minLocalStanding) return `נדרש מעמד מקומי ${g.council.minLocalStanding}`; break
    case 'primaries': if (c.recognition < g.primaries.base * 0 + g['1.4'].primariesRecognition) return `נדרשת הכרות ${g['1.4'].primariesRecognition}`; if (c.closeness < g['1.4'].primariesCloseness) return `נדרשת קרבה ליו"ר ${g['1.4'].primariesCloseness}`; break
    case 'privateBill': if (s.phase !== 'simulation') return 'רק כשיש ממשלה מכהנת'; break
    case 'challengeLeader': if (!isMk(s)) return 'דורש ח"כ מכהן'; if (partyOf(s)?.leaderId === c.personId) return 'את/ה כבר היו"ר'; if (c.influence < g.challenge.minInfluence) return `נדרשת השפעה ${g.challenge.minInfluence}`; break
    case 'foundParty': if (!isMk(s)) return 'דורש ח"כ מכהן'; if (partyOf(s)?.leaderId === c.personId) return 'את/ה כבר יו"ר'; if (c.recognition < g.foundParty.minRecognition) return `נדרשת הכרות ${g.foundParty.minRecognition}`; if (s.career61 && s.career61.funds < MVC.party.funds) return `נדרשים ₪${MVC.party.funds}K בקופה`; break
    case 'pressure': if (s.phase !== 'simulation') return 'רק כשיש ממשלה מכהנת'; break
  }
  return ''
}
export function availableActions(s: GameState) {
  const c = s.career; if (!c) return []
  return CAREER_ACTIONS.filter(x => (cfg.actions[x.id].stages as string[]).includes(c.subStage)).map(x => ({ ...x, ap: cfg.actions[x.id].ap, blocked: blockedReason(s, x.id, x.id === 'joinParty' ? {} : {}) }))
}

export function careerAct(s: GameState, act: CareerActionId, params: { partyId?: string } = {}) {
  const c = s.career; if (!c) throw new GameError('אין דמות קריירה. התחילו קריירה תחילה.', 'NO_CAREER')
  const a = cfg.actions[act] as Record<string, unknown> & { ap: number; special?: string; integrityRisk?: number; cooldownWeeks?: number }
  if (!a) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (act === 'joinParty' && !params.partyId) throw new GameError('בחרו מפלגה.', 'NO_PARTY')
  const why = blockedReason(s, act, params); if (why) throw new GameError(why, 'BLOCKED')
  const rng = new Rng(s); const label = CAREER_ACTIONS.find(x => x.id === act)!.label
  c.apLeft -= a.ap
  if (a.cooldownWeeks) c.cooldowns[act] = c.weeks + a.cooldownWeeks
  const parts: string[] = []
  for (const k of stats) { const v = a[k] as number | undefined; if (v) { const d = round1(v * (v > 0 ? rng.range(0.8, 1.2) : 1)); c[k] = round1(cap(k, c[k] + d)); parts.push(`${k === 'recognition' ? 'הכרות' : k === 'network' ? 'קשרים' : k === 'influence' ? 'השפעה' : k === 'localStanding' ? 'מעמד מקומי' : k === 'closeness' ? 'קרבה ליו"ר' : k === 'activity' ? 'פעילות' : 'מוניטין'} ${d > 0 ? '+' : ''}${d}`) } }
  let text = `${label}${parts.length ? ': ' + parts.join(', ') : ''}`
  if (a.integrityRisk && rng.chance(a.integrityRisk)) { c.integrity = round1(clamp(c.integrity - 8)); c.recognition = round1(Math.max(0, c.recognition - 2)); text += ' · פעולה שנויה במחלוקת פגעה במוניטין.' }
  const g = cfg.gates
  switch (a.special) {
    case 'joinParty': {
      const party = s.parties.find(p => p.id === params.partyId)!
      const pol = createPolitician(s, { name: c.name, partyId: party.id, position: 'פעיל/ת מפלגה' })
      pol.autonomy = 'player'; pol.loyalty = 70; c.personId = pol.id; c.partyId = party.id
      text += ` · הצטרפת ל${party.hebrewName}`; break
    }
    case 'runCouncil': {
      const p = clamp(g.council.base + c.localStanding * g.council.perLocal + c.recognition * g.council.perRecognition, 0.1, 0.9)
      if (rng.chance(p)) { c.councilSeat = true; text += ' · נבחרת למועצה המקומית!' }
      else { c.localStanding = round1(Math.max(0, c.localStanding - g.council.failLocalHit)); c.cooldowns[act] = c.weeks + g.council.cooldownWeeks; c.fails++; text += ' · לא נבחרת למועצה.' }
      break
    }
    case 'primaries': {
      const p = clamp(g.primaries.base + (c.influence + c.closeness + c.recognition) / g.primaries.divisor, 0.1, 0.85)
      if (rng.chance(p)) { c.listOffer = true; text += ' · זכית במקום ריאלי ברשימה!' }
      else { c.closeness = round1(Math.max(0, c.closeness - g.primaries.failClosenessHit)); c.cooldowns[act] = c.weeks + g.primaries.cooldownWeeks; c.fails++; text += ' · הפריימריז נכשלו.' }
      break
    }
    case 'privateBill': {
      const topic = rng.pick(['economy', 'security', 'society', 'religion', 'judiciary'] as const)
      const b = proposeBill(s, { topic, sponsorId: c.personId, kind: 'private', template: rng.int(0, 3) }); text += ` · הוגשה: ${b.title}`; break
    }
    case 'challengeLeader': {
      const party = partyOf(s)!; const leader = s.members.find(m => m.id === party.leaderId)
      const me = c.influence * 0.5 + c.closeness * 0.2 + c.recognition * 0.3
      const them = (leader?.politicalInfluence ?? 50) * 0.6 + (leader?.loyaltyToLeader ?? 50) * 0.2 + party.unity * 0.2
      const p = clamp(g.challenge.base + (me - them) / g.challenge.divisor, 0.05, 0.9)
      c.cooldowns[act] = c.weeks + g.challenge.cooldownWeeks
      if (rng.chance(p)) {
        const old = party.leaderId; setPartyLeader(s, party.id, c.personId!); party.unity = Math.max(party.unity, 70) // a primary win rallies the faction
        if (old) remember(s, old, { kind: 'betrayed', otherId: c.personId!, text: `${c.name} הדיח/ה אותך מהיו"ר`, weight: 1 })
        text += ` · ניצחת בפריימריז על ההנהגה של ${party.hebrewName}!`
      } else { c.influence = round1(Math.max(0, c.influence - g.challenge.failInfluenceHit)); c.closeness = round1(Math.max(0, c.closeness - 10)); c.fails++; text += ' · האתגור נכשל.' }
      break
    }
    case 'foundParty': {
      const old = partyOf(s)!
      const np = createParty(s, { name: uniqueName(s, `מפלגת ${c.name}`), color: '#a855f7', ideology: old.ideology, memberIds: [c.personId!], leaderId: c.personId!, kind: 'list', coalition: 'opposition' })
      np.spectrum = old.spectrum; np.positions = { ...old.positions }
      np.popularity = round1(clamp(c.recognition * g.foundParty.popularityPerRecognition, 0.5, g.foundParty.maxPopularity)); np.ambition = 80
      normalizePopularity(s); c.partyId = np.id; c.closeness = 0
      text += ` · הוקמה ${np.hebrewName}`; break
    }
    case 'rally': { const p = partyOf(s); if (p) p.popularity = round1(p.popularity + cfg.tier3.rallyPopularity); break }
    case 'partyMedia': { const p = partyOf(s); if (p) p.popularity = round1(p.popularity + cfg.tier3.mediaPopularity); break }
    case 'pressure': s.indicators.coalitionStability = clamp(s.indicators.coalitionStability - cfg.tier3.pressureStability); text += ' · יציבות הקואליציה נפגעה'; break
    case 'retire': {
      c.apLeft = 0; c.legacy = { date: s.currentDate, text: legacyText(c) }; text = `פרשת. ${c.legacy.text}`; break
    }
  }
  note(s, text, 'player')
  refresh(s)
}
const uniqueName = (s: GameState, base: string) => { let n = base, i = 2; while (s.parties.some(p => p.hebrewName === n || p.shortName === n)) n = `${base} ${i++}`; return n }
export function legacyText(c: CareerState) {
  const w = Math.round(c.weeks / 52 * 10) / 10
  return `${c.name}: שיא הקריירה – ${STAGE_LABEL[c.peak]} (${c.peak}), ${w} שנים בפוליטיקה, ${c.fails} כישלונות. ${c.peak === '3.4' ? 'הגיע/ה לראשות הממשלה.' : idx(c.peak) >= idx('2.1') ? 'עבר/ה לכנסת.' : 'לא הגיע/ה לכנסת.'}`
}

/** Re-derive the stage from the world. Tier 1 stages are stored (earned); tier 2/3 follow posts and leadership. */
export function refresh(s: GameState) {
  const c = s.career; if (!c || c.legacy) return
  if (c.partyId && !s.parties.some(p => p.id === c.partyId)) { c.partyId = null; if (idx(c.subStage) < idx('2.1') && idx(c.subStage) > idx('1.2')) setStage(s, '1.2', 'המפלגה פורקה') }
  const mk = mkOf(s)
  if (mk) {
    c.partyId = mk.currentPartyId; const party = partyOf(s)!
    const gov = s.government
    const leader = party.leaderId === c.personId
    let st: SubStage
    if (leader) {
      const largestOpp = s.parties.filter(p => p.seats > 0 && !gov.coalitionPartyIds.includes(p.id)).sort((a, b) => b.seats - a.seats)[0]
      st = gov.primeMinisterId === c.personId ? '3.4' : s.phase === 'simulation' && gov.coalitionPartyIds.includes(party.id) ? '3.3' : s.phase === 'simulation' && largestOpp?.id === party.id && party.seats >= 6 ? '3.2' : '3.1'
    } else if (gov.ministries.some(m => m.active && m.ministerId === c.personId)) st = '2.4'
    else if (gov.ministries.some(m => m.active && m.deputyIds.includes(c.personId!))) st = '2.3'
    else st = c.committeeMember ? '2.2' : '2.1'
    setStage(s, st, st.startsWith('3') ? (leader ? `יו"ר ${party.hebrewName}` : '') : 'לפי התפקידים בפועל')
  } else if (c.tier >= 2 && s.career61?.opening === 'realMk' && s.government.ministries.some(m => m.active && m.ministerId === c.personId)) {
    setStage(s, '2.4', 'שר/ה ללא מושב בכנסת')
  } else if (c.tier >= 2) {
    c.committeeMember = false; c.listOffer = false; c.fails++
    setStage(s, '1.4', 'לא נבחרת מחדש / איבדת את המושב. ההיסטוריה והקשרים נשמרים.')
  }
  const pol = polOf(s); if (pol) { pol.influence = Math.round(c.influence + c.reputation / 2); pol.popularity = Math.round(c.recognition) }
  if (mk) { mk.politicalInfluence = Math.round(clamp(c.influence + c.reputation / 2)); mk.loyaltyToLeader = clamp(Math.round(60 + c.closeness / 3)) }
}

/** Weekly: refill AP, decay, scandals, gates and appointments. */
export function careerTick(s: GameState, weeks: number) {
  const c = s.career; if (!c || weeks <= 0 || c.legacy) return
  const rng = new Rng(s); const g = cfg.gates
  c.weeks += weeks; c.apLeft = cfg.actionPointsPerWeek
  c.recognition = round1(Math.max(0, c.recognition - cfg.decay.recognitionPerWeek * weeks))
  c.closeness = round1(Math.max(0, c.closeness - cfg.decay.closenessPerWeek * weeks))
  c.activity = round1(Math.max(0, c.activity - cfg.decay.activityPerWeek * weeks))
  // scandal risk (higher when integrity is already low)
  const sc = cfg.scandal
  if (rng.chance((sc.weeklyChanceBase + (c.integrity < sc.lowIntegrityBelow ? sc.weeklyChanceBase * 4 : 0)) * weeks) && c.recognition > 10) {
    c.integrity = round1(clamp(c.integrity - sc.integrityHit)); c.recognition = round1(Math.max(0, c.recognition - sc.recognitionHit))
    note(s, 'פרשה פוליטית (בדיונית וכללית) פגעה במוניטין שלך.'); addScar(s, 'major_scandal', 'פרשה פוליטית בדיונית')
  } else if (c.integrity < 85) c.integrity = round1(Math.min(85, c.integrity + 0.05 * weeks))
  if (c.integrity < sc.dropBelowIntegrity) {
    c.integrity = 45
    if (c.tier === 1 && idx(c.subStage) > idx('1.1')) { const prev = STAGE_ORDER[idx(c.subStage) - 1]; if (c.subStage === '1.5') c.listOffer = false; if (c.subStage === '1.4') c.councilSeat = false; setStage(s, prev, 'משבר אמון בעקבות פרשה'); c.fails++ }
    else if (c.tier >= 2) { c.committeeMember = false; c.closeness = round1(Math.max(0, c.closeness - 20)); for (const m of s.government.ministries) { if (m.ministerId === c.personId) dismissMinister(s, m.id); m.deputyIds = m.deputyIds.filter(d => d !== c.personId) }; note(s, 'חקירה והשעיה מתפקידים בעקבות הפרשה.') }
  }
  // tier-1 gates
  const st = c.subStage
  if (st === '1.1' && c.recognition >= g['1.1'].recognition && c.network >= g['1.1'].network) setStage(s, '1.2', 'הכרות ורשת קשרים מספיקות')
  else if (st === '1.2' && c.partyId && c.influence >= g['1.2'].influence) setStage(s, '1.3', 'השפעה בתוך המפלגה')
  else if (st === '1.3' && c.councilSeat) setStage(s, '1.4', 'נבחרת למועצה')
  else if (st === '1.4' && c.listOffer) setStage(s, '1.5', 'מקום ריאלי ברשימה')
  // tier 2 gates and appointments
  const mk = mkOf(s)
  if (mk && c.tier === 2 && !c.committeeMember && c.activity >= g['2.1'].activity && (c.closeness >= g['2.1'].closeness || c.influence >= g['2.1'].influenceAlt)) { c.committeeMember = true; mk.committeeAssignments = mk.committeeAssignments ?? []; note(s, 'התקדמת לחברות בוועדה.') }
  if (mk && s.phase === 'simulation' && s.government.coalitionPartyIds.includes(mk.currentPartyId) && partyOf(s)?.leaderId !== c.personId) {
    const own = s.government.ministries.filter(m => m.active && m.ministerId && m.ministerId !== c.personId && s.politicians.find(p => p.id === m.ministerId)?.partyId === mk.currentPartyId)
    const holdsDeputy = s.government.ministries.some(m => m.deputyIds.includes(c.personId!)); const holdsMin = s.government.ministries.some(m => m.ministerId === c.personId)
    if (c.committeeMember && !holdsDeputy && !holdsMin && own.length && c.reputation >= g['2.2'].reputation && c.closeness >= g['2.2'].closeness && rng.chance(g.deputy.weeklyChance * weeks)) {
      const m = rng.pick(own); appointDeputy(s, m.id, c.personId!); note(s, `מונית לסגן/ית שר ב${m.name}.`)
    } else if (!holdsMin && own.length && c.reputation >= g.minister.reputation && c.closeness >= g.minister.closeness && rng.chance(g.minister.weeklyChance * weeks)) {
      const m = rng.pick(own.filter(x => x.ministerId !== partyOf(s)?.leaderId).length ? own.filter(x => x.ministerId !== partyOf(s)?.leaderId) : own)
      dismissMinister(s, m.id); m.deputyIds = m.deputyIds.filter(d => d !== c.personId); appointMinister(s, m.id, c.personId!); note(s, `מונית לשר/ה ב${m.name}.`)
    }
  }
  syncSeats(s); refresh(s)
}

/** Called right after an election result is applied. A candidate (1.5) is placed on the list; MKs may lose their seats. */
export function careerOnElection(s: GameState) {
  const c = s.career; if (!c || c.legacy) return
  if (c.subStage === '1.5' && c.partyId) {
    const party = partyOf(s)
    const quality = clamp((c.influence + c.recognition + c.closeness) / 3) / 100
    const fought = s.career61?.election?.slot?.est
    const pos = reservedSlot(s, c.partyId, fought ?? Math.max(1, Math.ceil((1 - quality * cfg.gates.list.qualityWeight) * cfg.gates.list.size)))
    if (party && pos <= party.seats) {
      const mine = partyMembers(s, party.id).sort((a, b) => b.originalListPosition - a.originalListPosition)
      if (mine[0]) mine[0].status = 'replaced'
      const m = baseMember(c.personId!, c.name, party.id, pos, 'elected', false); m.fullName = c.name; s.members.push(m)
      const pol = polOf(s); if (pol) { pol.partyId = party.id; pol.position = 'חבר/ת כנסת' }
      syncSeats(s); note(s, `נבחרת לכנסת ה-${s.currentKnesset} (מקום ${pos} ברשימת ${party.hebrewName}).`)
    } else { c.listOffer = false; c.fails++; setStage(s, '1.4', `מקום ${pos} ברשימה לא נכנס לכנסת (${party?.seats ?? 0} מנדטים)`) }
  }
  refresh(s)
}

/** What the player is currently working toward, for the UI. */
export function stageGoal(s: GameState): { text: string; bars: { label: string; value: number; max: number }[] } {
  const c = s.career; if (!c) return { text: '', bars: [] }
  const g = cfg.gates
  switch (c.subStage) {
    case '1.1': return { text: 'צברו הכרות ורשת קשרים כדי להצטרף למפלגה.', bars: [{ label: 'הכרות', value: c.recognition, max: g['1.1'].recognition }, { label: 'קשרים', value: c.network, max: g['1.1'].network }] }
    case '1.2': return { text: c.partyId ? 'הגדילו השפעה בתוך המפלגה.' : 'הצטרפו למפלגה.', bars: [{ label: 'השפעה במפלגה', value: c.influence, max: g['1.2'].influence }] }
    case '1.3': return { text: 'בנו מעמד מקומי והתמודדו למועצה.', bars: [{ label: 'מעמד מקומי', value: c.localStanding, max: g.council.minLocalStanding }] }
    case '1.4': return { text: 'בנו שם ארצי וקרבה ליו"ר, ואז התמודדו בפריימריז.', bars: [{ label: 'הכרות', value: c.recognition, max: g['1.4'].primariesRecognition }, { label: 'קרבה ליו"ר', value: c.closeness, max: g['1.4'].primariesCloseness }] }
    case '1.5': return { text: 'ממתינים לבחירות. מקום ברשימה נקבע לפי השפעה, הכרות וקרבה.', bars: [{ label: 'איכות הרשימה', value: Math.round((c.influence + c.recognition + c.closeness) / 3), max: 100 }] }
    case '2.1': return { text: 'פעילות פרלמנטרית וקרבה ליו"ר מקדמות לוועדה. אפשר גם לאתגר את היו"ר או להקים מפלגה.', bars: [{ label: 'פעילות', value: c.activity, max: g['2.1'].activity }, { label: 'קרבה ליו"ר', value: c.closeness, max: g['2.1'].closeness }] }
    case '2.2': return { text: 'מינוי לסגן שר תלוי בכך שהמפלגה בקואליציה.', bars: [{ label: 'מוניטין', value: c.reputation, max: g['2.2'].reputation }, { label: 'קרבה ליו"ר', value: c.closeness, max: g['2.2'].closeness }] }
    case '2.3': case '2.4': return { text: 'מוניטין וקרבה מקדמים למשרד בכיר. אפשר לאתגר את היו"ר.', bars: [{ label: 'מוניטין', value: c.reputation, max: g.minister.reputation }, { label: 'קרבה ליו"ר', value: c.closeness, max: g.minister.closeness }] }
    default: { const p = partyOf(s); return { text: 'מובילים מפלגה: הגדילו את התמיכה בסקרים והגיעו ל-61.', bars: [{ label: 'סקרים (%)', value: p?.popularity ?? 0, max: 25 }, { label: 'מנדטים', value: p?.seats ?? 0, max: 61 }] } }
  }
}
