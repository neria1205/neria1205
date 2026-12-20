import type { GameState } from '../types'
import cfgRaw from '../../config/contactsRoster.json'
import { Rng } from './rng'
import { clamp } from '../utils/misc'
import { MEDIA_PERSUADE, MEDIA_WANT } from '../data/mediaFigures'

/** Phase 89: the "קשרים" roster. Real mayors/journalists are data-file entries (verified:false, role-based text only, neutral lean);
 *  fictional ones fill every other category. Contacts who enter politics or lose a municipal election are archived and replaced
 *  by a deterministic fictional successor in the same slot. All state lives in career61.crm.roster (additive, no schema bump). */
export interface Contact {
  id: string; name: string; role: string; cat: string; sector: string; lean: number; want: string; persuade: string
  /** real person: satire disclaimer, no recruitment, unverified affiliation */ real?: boolean; isRealPerson: boolean
  outlet?: string; city?: string; regionId?: string; outletId?: string; outletName?: string; beat?: string; politicalAffinity?: string
  profile?: string; declineKnessetRecruitment?: boolean; retireYear?: number; g?: 'm' | 'f'; status: 'active' | 'entered_politics' | 'retired'
}
export interface MediaOutlet { id: string; name: string; kind: 'tv' | 'paper' | 'radio' | 'sectoral' }
export interface Roster { archived: Record<string, { status: 'entered_politics' | 'retired'; month: number; year: number; by?: string }>; added: Contact[]; seq: number; lastMuniYear: number }
interface Cfg {
  outlets: MediaOutlet[]
  mayors: { id: string; name: string; city: string; regionId: string; politicalAffinity: string; profile: string; declineKnessetRecruitment?: boolean; retireYear?: number }[]
  journalists: { id: string; name: string; outletId: string; outletName: string }[]
  fictional: { id: string; name: string; role: string; cat: string; sector: string; lean: number; want: string; persuade: string }[]
  mayorWants: [string, string][]; profiles: Record<string, string[]>; names: { m: string[]; f: string[]; last: string[] }
  municipal: { startYear: number; cycle: number; month: number; loseChance: number; trustBoostFrom: number; loseChanceBoosted: number; successorTrust: [number, number]; regionBonusTrust: number; regionBonusPerMonth: number; regionBonusCap: number; headlineCities: number }
}
export const RC = cfgRaw as unknown as Cfg
export const MEDIA_OUTLETS: MediaOutlet[] = RC.outlets
export const OUTLET_KIND_LABEL: Record<MediaOutlet['kind'], string> = { tv: 'טלוויזיה', paper: 'עיתונות ודיגיטל', radio: 'רדיו', sectoral: 'מגזרי' }
/** first names of the authored fictional contacts that are female (so a successor keeps the role's grammatical gender) */
const FEMALE = new Set(['אילנה', 'סטלה', 'תמר', 'רונית', 'נעמי', 'דליה', 'אורנה', 'מיכל', 'שרון', 'יעל', 'ליאת', 'רחל', 'רוני', 'חגית', 'שולמית', 'סיגלית', 'הדס', 'שני', 'הילה', 'דנה', 'סיוון'])
const gOf = (name: string): 'm' | 'f' => FEMALE.has(name.split(' ')[0]) ? 'f' : 'm'

const MAYORS: Contact[] = RC.mayors.map(m => ({ id: m.id, name: m.name, role: `ראש עיריית ${m.city}`, cat: 'mayor', sector: 'שלטון מקומי', lean: 50, want: RC.mayorWants[Number(m.id.slice(2)) % RC.mayorWants.length][0], persuade: RC.mayorWants[Number(m.id.slice(2)) % RC.mayorWants.length][1], real: true, isRealPerson: true, city: m.city, regionId: m.regionId, politicalAffinity: m.politicalAffinity, profile: m.profile, ...(m.declineKnessetRecruitment ? { declineKnessetRecruitment: true } : {}), ...(m.retireYear ? { retireYear: m.retireYear } : {}), g: 'm', status: 'active' }))
const JOURNALISTS: Contact[] = RC.journalists.map(j => ({ id: j.id, name: j.name, role: `עיתונאי/ת · ${j.outletName}`, cat: 'journalist', sector: j.outletName, lean: 50, want: MEDIA_WANT, persuade: MEDIA_PERSUADE, real: true, isRealPerson: true, outlet: j.outletName, outletId: j.outletId, outletName: j.outletName, status: 'active' }))
const FICTIONAL: Contact[] = RC.fictional.map(f => ({ ...f, real: false, isRealPerson: false, g: gOf(f.name), status: 'active' }))
/** the authored roster (static) */
export const BASE_CONTACTS: Contact[] = [...MAYORS, ...JOURNALISTS, ...FICTIONAL]

export const rosterOf = (s: GameState): Roster => { const crm = s.career61!.crm ?? (s.career61!.crm = { rel: {}, callsMonth: s.career61!.month, callsUsed: 0, lastMeet: {} }); return ((crm as unknown as { roster?: Roster }).roster ??= { archived: {}, added: [], seq: 0, lastMuniYear: 0 }) }
const rosterQuiet = (s: GameState): Roster | undefined => (s.career61?.crm as unknown as { roster?: Roster } | undefined)?.roster
const withStatus = (c: Contact, r?: Roster): Contact => { const a = r?.archived[c.id]; return a ? { ...c, status: a.status } : c }
/** every contact the player can still deal with (archived ones are removed) */
export function contactsOf(s: GameState): Contact[] { const r = rosterQuiet(s); return [...BASE_CONTACTS, ...(r?.added ?? [])].filter(c => !r?.archived[c.id]) }
/** any contact ever created, archived or not (for history lookups) */
export function contactById(s: GameState, id: string): Contact | undefined { const r = rosterQuiet(s); const c = BASE_CONTACTS.find(x => x.id === id) ?? r?.added.find(x => x.id === id); return c ? withStatus(c, r) : undefined }
export const archivedOf = (s: GameState): Contact[] => { const r = rosterQuiet(s); return r ? [...BASE_CONTACTS, ...r.added].filter(c => r.archived[c.id]).map(c => withStatus(c, r)) : [] }

const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
const takenNames = (s: GameState) => { const t = new Set<string>(); for (const m of s.members) t.add(m.fullName); for (const p of s.politicians) t.add(p.name); for (const c of BASE_CONTACTS) t.add(c.name); for (const c of rosterQuiet(s)?.added ?? []) t.add(c.name); return t }
/** deterministic Hebrew name that collides with no MK, politician or contact (current or archived) */
export function freshName(s: GameState, g: 'm' | 'f', salt: string): string {
  const taken = takenNames(s); const N = RC.names; const first = N[g]
  for (let i = 0; i < 2000; i++) { const h = hash(`${s.seed}|${salt}|${i}`); const nm = `${first[h % first.length]} ${N.last[(h >>> 8) % N.last.length]}`; if (!taken.has(nm)) return nm }
  return `${first[0]} ${N.last[0]} ${rosterQuiet(s)?.seq ?? 0}`
}
const side = (s: GameState, salt: number) => new Rng({ rngState: ((s.rngState ^ Math.imul(salt + 31, 2246822519)) >>> 0) || 1 } as GameState)
const yearOf = (s: GameState) => Number(s.currentDate.slice(0, 4)); const monthOf = (s: GameState) => Number(s.currentDate.slice(5, 7))
function pushNews(s: GameState, headline: string, summary: string, seq: number) {
  const outlets = MEDIA_OUTLETS.filter(o => o.kind !== 'sectoral'); const o = outlets[hash(`${s.seed}|news|${seq}`) % outlets.length]
  s.news.unshift({ id: `news-contact-${seq}`, date: s.currentDate, headline, summary, category: 'politics', severity: 'low', partyIds: [], outlet: o.name })
}
/** archive `old` and put a fresh fictional contact into the same slot. Returns the successor. */
export function replaceContactWithFictionalSuccessor(s: GameState, contactId: string, reason: 'entered_politics' | 'municipal_election', opts: { publish?: boolean; retired?: boolean } = {}): Contact | undefined {
  const k = s.career61; if (!k) return undefined
  const old = contactById(s, contactId); if (!old) return undefined
  const r = rosterOf(s); if (r.archived[old.id]) return undefined
  r.seq += 1; const seq = r.seq
  r.archived[old.id] = { status: reason === 'entered_politics' ? 'entered_politics' : 'retired', month: k.month, year: yearOf(s) }
  const g: 'm' | 'f' = old.isRealPerson ? (hash(`${s.seed}|g|${seq}`) % 2 ? 'f' : 'm') : (old.g ?? gOf(old.name))
  const name = freshName(s, g, `${old.id}|${seq}`)
  const rng = side(s, seq * 7 + yearOf(s))
  const base: Contact = { id: `${old.id.replace(/-r\d+$/, '')}-r${seq}`, name, role: old.role, cat: old.cat, sector: old.sector, lean: old.isRealPerson ? 50 : old.lean, want: old.want, persuade: old.persuade, real: false, isRealPerson: false, g, status: 'active' }
  let slot = old.sector
  if (old.cat === 'mayor') {
    const pool = RC.profiles[old.profile ?? 'mixed'] ?? RC.profiles.mixed; const w = RC.mayorWants[rng.int(0, RC.mayorWants.length - 1)]
    Object.assign(base, { role: `${g === 'f' ? 'ראשת' : 'ראש'} עיריית ${old.city}`, city: old.city, regionId: old.regionId, profile: old.profile, politicalAffinity: pool[rng.int(0, pool.length - 1)], want: w[0], persuade: w[1] }); slot = old.city ?? old.sector
  } else if (old.cat === 'journalist') {
    Object.assign(base, { role: `${g === 'f' ? 'עיתונאית' : 'עיתונאי'} · ${old.outletName ?? old.sector}`, outlet: old.outlet, outletId: old.outletId, outletName: old.outletName, beat: old.beat, want: MEDIA_WANT, persuade: MEDIA_PERSUADE }); slot = old.outletName ?? old.sector
  }
  const [lo, hi] = RC.municipal.successorTrust; const rel = rng.int(lo, hi)
  r.added.push(base); const crm = k.crm!; crm.rel[base.id] = rel; delete crm.rel[old.id]
  if (opts.publish !== false) {
    const nv = g === 'f' ? 'נכנסה' : 'נכנס'; const ov = reason === 'entered_politics' ? (old.g ? (old.g === 'f' ? 'שהצטרפה' : 'שהצטרף') + ' לפוליטיקה' : 'שהצטרף/ה לפוליטיקה') : 'שפרש/ה מהתפקיד'
    pushNews(s, `חילופים ב${slot}: ${name} ${nv} לתפקיד במקום ${old.name} ${ov}`, 'איש הקשר הקודם הוסר מרשימת הקשרים; הדמות החדשה בדיונית.', seq)
  }
  return base
}

/** a contact that became an MK / politician (by recruitment, an AI party or an appointment) leaves the contact list */
export function syncContactsWithPolitics(s: GameState): string[] {
  const k = s.career61; if (!k) return []; const me = s.career?.name; const out: string[] = []
  const inPolitics = new Set<string>(); for (const m of s.members) if (m.status === 'active') inPolitics.add(m.fullName); for (const p of s.politicians) if (p.name !== me) inPolitics.add(p.name)
  for (const c of contactsOf(s)) if (inPolitics.has(c.name)) { const n = replaceContactWithFictionalSuccessor(s, c.id, 'entered_politics'); if (n) out.push(c.id) }
  return out
}

/** every 4 years from 2028 (October): retire/replace mayors. Returns the changed cities. */
export function runMunicipalElections(s: GameState, year: number): string[] {
  const k = s.career61; if (!k) return []; const M = RC.municipal; const r = rosterOf(s); r.lastMuniYear = year
  const rng = side(s, year); const changed: string[] = []
  for (const m of contactsOf(s).filter(c => c.cat === 'mayor')) {
    const rel = k.crm?.rel[m.id] ?? 25
    const retire = m.retireYear !== undefined && m.retireYear <= year
    const lose = !retire && rng.chance(rel >= M.trustBoostFrom ? M.loseChanceBoosted : M.loseChance)
    if (retire || lose) { const n = replaceContactWithFictionalSuccessor(s, m.id, 'municipal_election', { publish: false }); if (n) changed.push(m.city ?? m.name) }
  }
  const ns = changed.length
  const head = ns === 0 ? `בחירות מוניציפליות ${year}: ראשי הערים המכהנים נבחרו מחדש`
    : `בחירות מוניציפליות ${year}: חילופי ראשי עיר ב${changed.slice(0, M.headlineCities).join(', ')}${ns > M.headlineCities ? ` ועוד ${ns - M.headlineCities} רשויות` : ''}`
  r.seq += 1; pushNews(s, head, ns ? 'ראשי עיר חדשים בדיוניים נכנסו לתפקיד; קשרי העבר לא עוברים אוטומטית.' : 'אין שינוי בראשות הערים הנוכחית.', r.seq)
  return changed
}
export const isMunicipalYear = (year: number) => year >= RC.municipal.startYear && (year - RC.municipal.startYear) % RC.municipal.cycle === 0

/** monthly hook (end of month): politics sync, municipal cycle, passive regional support from trusted mayors */
export function contactsMonth(s: GameState) {
  const k = s.career61; if (!k) return
  syncContactsWithPolitics(s)
  const y = yearOf(s); const r = rosterOf(s)
  if (isMunicipalYear(y) && monthOf(s) >= RC.municipal.month && r.lastMuniYear < y) runMunicipalElections(s, y)
  const M = RC.municipal; const rb = (k.regionBonus ??= {})
  for (const c of contactsOf(s)) if (c.cat === 'mayor' && c.regionId && (k.crm?.rel[c.id] ?? 0) >= M.regionBonusTrust) rb[c.regionId] = Math.round(clamp((rb[c.regionId] ?? 0) + M.regionBonusPerMonth, 0, M.regionBonusCap) * 100) / 100
}
