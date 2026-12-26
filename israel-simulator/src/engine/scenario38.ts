import type { GameState, Ministry, Politician } from '../types'
import { GameError } from '../types'
import { domainOfMinistry } from './cabinet24'
import { confirmElection, normalizePopularity } from './campaign'
import { applyListPositions, applyRecordedFactions, createFaction, assignFaction, createParty, moveMember, splitPopularity, setRebel, syncSeats } from './members'
import { createPolitician, setPrimeMinister } from './government'
import { remember } from './memory'
import { getMkProfileFor, getMkRelations, normName } from './mkProfiles'
import { uid } from '../utils/misc'
import { ensureIntl, refreshProfile } from './context'
import { confirmGovernment } from './formation'
import { newGame } from './init'
import { applyWorld1219 } from './world1219'

/**
 * Reference scenario: Israel's 38th government (PM Gadi Eisenkot), sworn in 10 Dec 2026.
 * Source: Hebrew Wikipedia article "ממשלת ישראל השלושים ושמונה" (retrieved 2026-12-15, roster synced 2026-12-25; the article reports state
 * as of ~14 Dec 2026). Not independently verified against the official Knesset/PMO sites (blocked for automated
 * reading). Things the source marks as "expected" (ministry renames/mergers, Norwegian-law resignations that had
 * not yet happened) are NOT applied; the table names as listed are used.
 */
export const GOV38_SOURCE = 'ויקיפדיה העברית – ממשלת ישראל השלושים ושמונה (נבדק ב-15.12.2026; סגל הכנסת עודכן ל-25.12.2026; לא אומת מול אתר הכנסת/משרד ראש הממשלה)'

interface Post { ministry: string; who: string; also?: string[] }
/** token = distinctive substring of the MK's name as written in the roster */
const MINISTERS: Post[] = [
  { ministry: 'משרד הביטחון', who: 'ליברמן' },
  { ministry: 'משרד האוצר', who: 'אבישר' },
  { ministry: 'משרד המשפטים', who: 'פורר' },
  { ministry: 'משרד החוץ', who: 'לפיד' },
  { ministry: 'המשרד לביטחון הפנים', who: 'יאיר גולן' },
  { ministry: 'משרד החינוך', who: 'אלטשולר' },
  { ministry: 'משרד הבריאות', who: 'גינזבורג' },
  { ministry: 'משרד התחבורה והבטיחות בדרכים', who: 'קרן טרנר' },
  { ministry: 'משרד הכלכלה והתעשייה', who: 'מרידור' },
  { ministry: 'משרד התקשורת', who: 'רייטן' },
  { ministry: 'משרד האנרגיה והתשתיות', who: 'פרקש' },
  { ministry: 'משרד החקלאות וביטחון המזון', who: 'אלעזר שטרן' },
  { ministry: 'המשרד להגנת הסביבה', who: 'תיבון' },
  { ministry: 'משרד העבודה', who: 'לזימי' },
  { ministry: 'משרד הרווחה והביטחון החברתי', who: 'לזימי' },
  { ministry: 'משרד העלייה והקליטה', who: 'קושניר' },
  { ministry: 'משרד התפוצות והמאבק באנטישמיות', who: 'קושניר' },
  { ministry: 'משרד התרבות והספורט', who: 'קריב' },
  { ministry: 'משרד התיירות', who: 'בן ארי' },
  { ministry: 'משרד החדשנות, המדע והטכנולוגיה', who: 'איפרגן' },
  { ministry: 'משרד הבינוי והשיכון', who: 'גולדקנופ' },
  { ministry: 'משרד ההתיישבות והמשימות הלאומיות', who: 'גני גונן' },
  { ministry: 'משרד המורשת', who: 'שפירא' },
]
/** held by the PM until a minister is appointed (per the source) */
const PM_HELD = ['משרד ראש הממשלה', 'משרד הפנים', 'המשרד לשירותי דת', 'משרד ירושלים ומסורת ישראל', 'משרד הנגב, הגליל והחוסן הלאומי']
const DEPUTIES: [string, string][] = [
  ['משרד ראש הממשלה', 'אבו רוקן'], ['משרד הביטחון', 'עמאר'], ['משרד האוצר', 'נעים ארמן'], ['המשרד לביטחון הפנים', 'שפר'],
  ['משרד החוץ', 'דבורה בכר'], ['משרד החינוך', 'רוזנטל'], ['משרד הפנים', 'יעקב אשר'],
]
const CLOSED = ['המשרד לעניינים אסטרטגיים', 'המשרד לשוויון חברתי וקידום מעמד האישה', 'המשרד לשיתוף פעולה אזורי']
/** MKs who voted against the government's formation although their faction is in the coalition */
const REBELS = ['נפתלי בנט', 'אליסף פרץ', 'שרון שרעבי', 'מאיר פרוש', 'אליקים שטארק']
const OUTSIDE: Record<string, { name: string; party: string }> = { 'קושניר': { name: 'אלכס קושניר', party: 'beiteinu' }, 'גולדקנופ': { name: 'יצחק גולדקנופף', party: 'utj' } }

/** MK database v3 (25.12.2026): mild starting goodwill between listed allies and mild grievance between listed rivals (only when both names resolve to a sitting or resigned MK). Idempotent. */
export function seedMkRelations(s: GameState): number {
  const key = (n: string) => normName(n).replace(/[\s'"]/g, '')
  const byName = new Map(s.members.map(m => [key(m.fullName), m.id] as const)); let n = 0
  for (const m of s.members) {
    const pr = getMkProfileFor(m); if (!pr) continue
    const rel = getMkRelations(pr.name)
    for (const a of rel.allies) { const id = byName.get(key(a)); if (id && id !== m.id) { remember(s, m.id, { kind: 'supported', otherId: id, text: 'בן ברית לפי מאגר הח"כים', weight: 0.3 }); n++ } }
    for (const r of rel.rivals) { const id = byName.get(key(r)); if (id && id !== m.id) { remember(s, m.id, { kind: 'criticized', otherId: id, text: 'יריב/ה לפי מאגר הח"כים', weight: 0.3 }); n++ } }
  }
  return n
}

export function applyGovernment38(s: GameState): { notes: string[]; unresolved: string[] } {
  if (s.phase === 'simulation' || s.phase === 'campaign') throw new GameError('אפשר לטעון את תרחיש הממשלה ה-38 רק בשלב הבחירות/הקמת הממשלה.', 'BAD_PHASE')
  const notes: string[] = []; const unresolved: string[] = []
  if (s.phase === 'election') confirmElection(s, Object.fromEntries(s.parties.map(p => [p.id, p.seats])))
  applyRecordedFactions(s)

  // Zehut split from the Religious Zionist faction (2 Dec 2026)
  const feig = s.members.find(m => m.fullName.includes('פייגלין') && m.status === 'active')
  if (feig && feig.currentPartyId === 'rzp') {
    const rzpBefore = s.parties.find(p => p.id === 'rzp')?.seats ?? 0
    if (!s.parties.some(p => p.id === 'zehut')) createParty(s, { id: 'zehut', name: 'זהות', color: '#F2C200', ideology: 'ליברטריאני-לאומי (מפלגה עצמאית שרצה בבלוק טכני עם הציונות הדתית)', kind: 'list', originId: 'rzp', leaderId: feig.id })
    moveMember(s, feig.id, 'zehut', false); notes.push('זהות (פייגלין) התפצלה מהציונות הדתית ופועלת כמפלגה עצמאית.')
    const ze = s.parties.find(p => p.id === 'zehut')!; ze.leaderId = feig.id; ze.spectrum = 75
    if (s.politicians.some(p => p.id === feig.id)) { const pol = s.politicians.find(p => p.id === feig.id)!; pol.position = 'יו"ר המפלגה' }
    splitPopularity(s, 'rzp', ze, rzpBefore)
  }
  applyListPositions(s)
  // internal factions named by the source
  const grp = (partyId: string, name: string, tokens: string[]) => {
    const ms = tokens.map(t => s.members.find(m => m.status === 'active' && m.currentPartyId === partyId && m.fullName.includes(t)))
    if (!s.parties.some(p => p.id === partyId)) return
    const f = createFaction(s, partyId, name); for (const m of ms) if (m) assignFaction(s, m.id, f.id)
  }
  grp('utj', 'דגל התורה', ['יעקב אשר', 'רוזנטל']); grp('utj', 'חומת תורת ישראל', ['פרוש', 'שטארק'])
  grp('yashar', 'יסודות ישראל', ['שירה שפירא', 'אליסף פרץ'])

  // politicians for every post-holder (resigned ministers + people who never sat in the roster)
  const polFor = (token: string): Politician | undefined => {
    const out = OUTSIDE[token]
    const mem = s.members.filter(m => m.fullName.includes(token))
    if (mem.length > 1) { unresolved.push(`${token}: כמה התאמות`); return undefined }
    if (mem.length === 1) {
      let p = s.politicians.find(x => x.id === mem[0].id)
      if (!p) { p = createPolitician(s, { name: mem[0].fullName, partyId: mem[0].currentPartyId, position: mem[0].status === 'resigned' ? 'שר/ה (התפטר/ה מהכנסת לפי החוק הנורווגי)' : 'חבר/ת כנסת' }); p.id = mem[0].id }
      return p
    }
    if (out) { let p = s.politicians.find(x => x.name === out.name); if (!p) { p = createPolitician(s, { name: out.name, partyId: out.party, position: 'שר/ה שאינו/ה חבר/ת כנסת' }); p.id = uid('p38') } return p }
    unresolved.push(`לא נמצא במאגר: ${token}`); return undefined
  }

  // coalition per the signed agreements: Yashar!, Yesh Atid, Democrats, Yisrael Beytenu, UTJ (54); Ra'am outside. Beyachad (Bennett alone) is NOT in the starting coalition: he pledged no government with the Haredim or on Arab-party support
  const live = new Set(s.parties.filter(p => p.seats > 0).map(p => p.id))
  const g = s.government
  g.coalitionPartyIds = ['yashar', 'yeshatid', 'democrats', 'beiteinu', 'utj'].filter(x => live.has(x))
  g.externalSupportPartyIds = ['raam'].filter(x => live.has(x))
  for (const p of s.parties) if (g.coalitionPartyIds.includes(p.id) || g.externalSupportPartyIds.includes(p.id)) p.status = 'supportive'
  setPrimeMinister(s, 'p-eisenkot')
  g.minorityAccepted = true

  // ministries
  const mk = (name: string, active = true): Ministry => ({ id: uid('min'), domainId: domainOfMinistry(name)?.id, name, ministerId: null, deputyIds: [], active })
  const list: Ministry[] = []
  const get = (name: string) => { let m = list.find(x => x.name === name); if (!m) { m = mk(name); list.push(m) } return m }
  for (const n of PM_HELD) get(n).ministerId = 'p-eisenkot'
  for (const post of MINISTERS) { const p = polFor(post.who); get(post.ministry).ministerId = p?.id ?? null }
  for (const [mn, who] of DEPUTIES) { const p = polFor(who); if (p) get(mn).deputyIds.push(p.id) }
  for (const n of CLOSED) list.push(mk(n, false))
  g.ministries = list
  g.extraPositions = []
  const yc = polFor('יורם כהן'); if (yc) g.extraPositions.push({ id: uid('xp'), kind: 'withoutPortfolio', title: 'סגן ראש הממשלה – שר במשרד ראש הממשלה', holderId: yc.id })
  const ba = polFor('בן ארי'); if (ba) g.extraPositions.push({ id: uid('xp'), kind: 'withoutPortfolio', title: 'השרה המקשרת בין הממשלה לכנסת', holderId: ba.id })
  const lib = s.politicians.find(x => x.id === 'p-liberman'); if (lib) lib.position = 'ממלא מקום ראש הממשלה ושר הביטחון'

  // MKs who voted against forming the government while their faction is in the coalition
  syncSeats(s)
  for (const name of REBELS) {
    const m = s.members.find(x => x.fullName.includes(name) && x.status === 'active')
    if (m && !g.coalitionPartyIds.includes(m.currentPartyId)) continue // Bennett (Beyachad) is outside the coalition: no longer a coalition rebel
    if (!m) { unresolved.push(`לא נמצא למרידה: ${name}`); continue }
    try { setRebel(s, m.id, true) } catch (e) { unresolved.push(`${name}: ${(e as Error).message}`) }
  }
  ensureIntl(s); refreshProfile(s)
  seedMkRelations(s)
  notes.push('הרכב הקואליציה לפי ההסכמים: ישר!, יש עתיד, הדמוקרטים, ישראל ביתנו, יהדות התורה (54 חברי כנסת). רע"מ תמכה מבחוץ. ביחד (בנט לבדו) באופוזיציה: בנט התחייב לא לשבת עם החרדים ולא להישען על מפלגות ערביות.')
  notes.push('אמון הכנסת: 58 בעד, 50 נגד, 11 נמנעו, 1 נעדר. משרדי הפנים, ירושלים ומסורת והנגב והגליל מוחזקים כרגע בידי ראש הממשלה.')
  notes.push('שינויי שמות/איחודי משרדים שנקבעו בנספח "צפויים" ולא הוחלו; 10 ההתפטרויות מהכנסת לפי החוק הנורווגי לא הוחלו במלואן (המאגר כולל רק את ההתפטרויות שהמקור פירט).')
  normalizePopularity(s)
  return { notes, unresolved }
}

/** Default new game: the 38th government is formed and the simulation is running (can be cleared and re-arranged). */
export function newDefaultGame(name = 'משחק חדש', seed = 2026): GameState {
  const s = newGame(name, seed)
  applyGovernment38(s); confirmGovernment(s); s.scenario = 'הממשלה ה-38'; applyWorld1219(s)
  return s
}
