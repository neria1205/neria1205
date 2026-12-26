import type { GameState, SaveFile } from '../types'
import { SCHEMA_VERSION } from './init'
import { remapLegacyOutlets } from './media'
import { sum } from '../utils/misc'
import { initMembers, renamePlaceholderMks } from './members'
import { ensureIntl } from './context'

export class SaveError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Migration chain: each step upgrades v(n) → v(n+1). Add a step when the data model changes. */
import { ROSTER_26 } from '../data/knesset26'
import ministries24 from '../../config/ministries24.json'
const DOMAIN_IDS = (ministries24 as { domains: { id: string }[] }).domains.map(d => d.id)
const LEGACY_MIN = (ministries24 as unknown as { legacyAliases: Record<string, string> }).legacyAliases
const MIN_ALIAS = new Map<string, string>([...Object.entries(LEGACY_MIN), ...(ministries24 as unknown as { domains: { id: string; aliases: string[] }[] }).domains.flatMap(d => d.aliases.map(a => [a, d.id] as [string, string]))])
const MIGRATIONS: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {
  18: s => {
    // v18 → v19: the fictional outlets are gone; saved outlet names/ids map to the real equivalents (by medium and leaning)
    remapLegacyOutlets(s)
    return s
  },
  17: s => {
    // v17 → v18 (A5): roster members get their seniority enum from the roster data (matched by id); everyone else stays 'unk'/absent
    const ex = new Map(ROSTER_26.map(r => [r.id, r.exp] as const))
    if (Array.isArray(s.members)) for (const m of s.members as { id: string; seniority?: string }[]) if (!m.seniority && ex.has(m.id)) m.seniority = ex.get(m.id)
    return s
  },
  16: s => {
    // v16 → v17 (A4): every ministry gets its stable portfolio id (domainId). Source order: the Architect's explicit map, then the alias table (full and legacy short names). Unmatched ministries keep working by name.
    const g = s.government as { ministries?: { id: string; name: string; domainId?: string }[] } | undefined
    const map = (isObj(s.cabinet24) ? (s.cabinet24 as { map?: Record<string, string> }).map : undefined) ?? {}
    if (g && Array.isArray(g.ministries)) for (const m of g.ministries) { if (m.domainId) continue; const id = map[m.id] ?? MIN_ALIAS.get(m.name); if (id && DOMAIN_IDS.includes(id)) m.domainId = id }
    return s
  },
  15: s => {
    // v15 → v16 (A2): per-stage vote lock. Old saves default to "not voted"; a vote already declared for a pending vote counts as cast in the bill's current stage.
    const k = s.career61 as Record<string, unknown> | undefined
    if (k && typeof k === 'object') {
      const pv: Record<string, Record<string, unknown>> = isObj(k.playerVotes) ? k.playerVotes as never : {}
      const bills = Array.isArray(s.bills) ? s.bills as { id: string; stage: string }[] : []
      if (isObj(k.votes)) for (const [id, v] of Object.entries(k.votes as Record<string, unknown>)) { const b = bills.find(x => x.id === id); if (b) pv[id] = { ...(pv[id] ?? {}), [b.stage]: v } }
      if (Object.keys(pv).length) k.playerVotes = pv // absent = "not voted"
    }
    return s
  },
  14: s => {
    // v14 → v15 (phase 68): the 24-portfolio cabinet layer. Every domain starts at the neutral score; nothing else changes.
    if (!isObj(s.cabinet24)) s.cabinet24 = { scores: Object.fromEntries(DOMAIN_IDS.map(id => [id, 55])), month: 0, used: {}, proposals: [], size: 'full', funds: {}, fundsMonth: 0, visits: {} }
    return s
  },
  13: s => {
    // v13 → v14 (phase 67): career61 gains the intra-party camp, the contacts CRM and simmering storylines (all optional; existing fields untouched)
    const k = s.career61 as Record<string, unknown> | undefined
    if (isObj(k)) {
      if (!isObj(k.camp)) k.camp = { power: 20, rallies: 0, ultimatums: 0, listProgress: 0 }
      if (!isObj(k.crm)) k.crm = { rel: {}, callsMonth: typeof k.month === 'number' ? k.month : 0, callsUsed: 0, lastMeet: {} }
      if (!Array.isArray(k.brewing)) k.brewing = []
    }
    return s
  },
  12: s => {
    // v12 → v13: two-track consolidation. The legacy weekly career (a `career` block without `career61`) becomes a monthly career:
    // a default `career61` block is added next to the untouched `career` (nothing is deleted; persistence keeps a -backup-v12 copy).
    const c = s.career as Record<string, unknown> | undefined
    if (isObj(c) && !isObj(s.career61)) {
      const tier = typeof c.tier === 'number' ? c.tier : 1
      const start = typeof s.currentDate === 'string' ? s.currentDate : '2026-01-01'
      s.career61 = {
        opening: tier >= 2 ? 'backbench' : 'activist', background: 'activism', difficulty: 'normal', month: 0, actionsLeft: 3, actionsMax: 3,
        funds: 40, trust: {}, pledges: [], meets: {}, allies: [], votes: {}, voteLog: [], startDate: start, report: null, reports: [], founded: false, migratedFromWeekly: true,
      }
    }
    return s
  },
  11: s => {
    // v11 → v12: optional AI conversation/memory data (AI-A/B). A malformed value is dropped – it must never block loading a save.
    const a = s.ai as Record<string, unknown> | undefined
    if (a !== undefined && (typeof a !== 'object' || a === null || typeof a.convos !== 'object' || typeof a.memories !== 'object')) delete s.ai
    return s
  },
  1: s => {
    // v1 → v2: economy gained budgetOverdueMonths, campaign gained proposal/reason
    const eco = s.economy as Record<string, unknown>
    if (eco && eco.budgetOverdueMonths === undefined) eco.budgetOverdueMonths = 0
    const c = s.campaign as Record<string, unknown> | null
    if (c) { if (c.proposal === undefined) c.proposal = null; if (c.reason === undefined) c.reason = '' }
    return s
  },
  2: s => {
    // v2 → v3: Knesset member database, internal factions, government draft, political profile, international actors
    for (const k of ['members', 'factions']) if (!Array.isArray(s[k])) s[k] = []
    if (s.govDraft === undefined) s.govDraft = null
    if (s.govProfile === undefined) s.govProfile = null
    if (!isObj(s.intl)) s.intl = {}
    return s
  },
  3: s => {
    // v3 → v4: living-world storylines (politician memory is optional and created lazily)
    if (!Array.isArray(s.storylines)) s.storylines = []
    return s
  },
  4: s => {
    // v4 → v5: bills + committees (committees are created lazily by the parliament engine)
    if (!Array.isArray(s.bills)) s.bills = []
    if (!Array.isArray(s.committees)) s.committees = []
    return s
  },
  5: s => {
    // v5 → v6: replayable event log (career state is optional)
    if (!Array.isArray(s.log)) s.log = []
    return s
  },
  10: s => {
    // v10 → v11: declared votes and vote log in the monthly career (Phase 61-C); bills may carry author/review
    const k = s.career61 as Record<string, unknown> | undefined
    if (k && typeof k === 'object') { if (!k.votes || typeof k.votes !== 'object') k.votes = {}; if (!Array.isArray(k.voteLog)) k.voteLog = [] }
    return s
  },
  9: s => {
    // v9 → v10: promises, meetings and alliances in the monthly career (Phase 61-B)
    const k = s.career61 as Record<string, unknown> | undefined
    if (k && typeof k === 'object') { if (!Array.isArray(k.pledges)) k.pledges = []; if (!k.meets || typeof k.meets !== 'object') k.meets = {}; if (!Array.isArray(k.allies)) k.allies = [] }
    return s
  },
  8: s => {
    // v8 → v9: monthly career loop (Phase 61-A) – optional, absent in older saves
    if (s.career61 && typeof s.career61 !== 'object') delete s.career61
    return s
  },
  7: s => {
    // v7 → v8: national systems (Phase 5) – created lazily by ensureNation; a stale value is dropped
    if (s.nation && typeof s.nation !== 'object') delete s.nation
    return s
  },
  6: s => {
    // v6 → v7: full career state (Phase 3). Phase-1 careers get defaults for the new fields.
    const c = s.career as Record<string, unknown> | undefined
    if (c) {
      for (const k of ['influence', 'localStanding', 'closeness', 'activity', 'reputation', 'fails']) if (typeof c[k] !== 'number') c[k] = 0
      for (const k of ['councilSeat', 'listOffer', 'committeeMember']) if (typeof c[k] !== 'boolean') c[k] = false
      if (!c.cooldowns || typeof c.cooldowns !== 'object') c.cooldowns = {}
      if (!c.peak) c.peak = c.subStage ?? '1.1'
    }
    return s
  },
}

/** the old anonymous "החלטה ממתינה" has no sender: clear it (the log of past answers stays) */
export function clearLegacyDecision(st: GameState) { const k = st.career61; if (k?.decision && !k.decision.triggerType) { k.decision = undefined; k.inboxQueue = undefined } }

export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let v = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1
  if (v > SCHEMA_VERSION) throw new SaveError(`הקובץ נשמר בגרסה חדשה יותר (${v}) מהנתמכת (${SCHEMA_VERSION}).`)
  const s = raw
  while (v < SCHEMA_VERSION) { const m = MIGRATIONS[v]; if (!m) throw new SaveError(`אין מסלול מיגרציה מגרסה ${v}.`); m(s); v++ }
  s.schemaVersion = SCHEMA_VERSION
  return s
}

const REQUIRED = ['id', 'name', 'phase', 'currentDate', 'currentKnesset', 'settings', 'parties', 'politicians', 'government', 'economy', 'indicators', 'publicOpinion', 'events', 'historicalDecisions', 'electionHistory', 'timeline'] as const

/** Validate a game state. Throws SaveError with a clear Hebrew message. */
export function validateState(raw: unknown): GameState {
  if (!isObj(raw)) throw new SaveError('מבנה הנתונים אינו אובייקט תקין.')
  const s = migrate(raw)
  for (const k of REQUIRED) if (s[k] === undefined || s[k] === null) throw new SaveError(`שדה חובה חסר: ${k}`)
  const st = s as unknown as GameState
  if (!['election', 'campaign', 'formation', 'simulation'].includes(st.phase)) throw new SaveError('שלב משחק לא תקין.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(st.currentDate)) throw new SaveError('תאריך משחק לא תקין.')
  if (!Array.isArray(st.parties) || !st.parties.length) throw new SaveError('רשימת המפלגות ריקה.')
  const ids = new Set<string>()
  for (const p of st.parties) {
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.hebrewName !== 'string') throw new SaveError('נתוני מפלגה פגומים.')
    if (ids.has(p.id)) throw new SaveError(`מזהה מפלגה כפול: ${p.id}`)
    ids.add(p.id)
    if (!Number.isInteger(p.seats) || p.seats < 0) throw new SaveError(`מספר מנדטים לא תקין: ${p.hebrewName}`)
    if (!/^#[0-9a-f]{3,6}$/i.test(p.color)) throw new SaveError(`צבע לא תקין למפלגה ${p.hebrewName}`)
    if (!isObj(p.positions)) throw new SaveError(`עמדות חסרות למפלגה ${p.hebrewName}`)
  }
  const total = sum(st.parties.map(p => p.seats))
  if (total !== 120) throw new SaveError(`סך המנדטים ${total} ואינו 120.`)
  const pids = new Set<string>()
  for (const p of st.politicians) {
    if (pids.has(p.id)) throw new SaveError(`מזהה פוליטיקאי כפול: ${p.id}`)
    pids.add(p.id)
    if (p.partyId && !ids.has(p.partyId)) throw new SaveError(`פוליטיקאי ${p.name} מפנה למפלגה שאינה קיימת.`)
  }
  const g = st.government
  for (const id of [...g.coalitionPartyIds, ...g.externalSupportPartyIds]) if (!ids.has(id)) throw new SaveError(`הממשלה מפנה למפלגה שאינה קיימת: ${id}`)
  if (g.coalitionPartyIds.some(id => g.externalSupportPartyIds.includes(id))) throw new SaveError('מפלגה מוגדרת גם כקואליציה וגם כתמיכה חיצונית.')
  if (new Set(g.coalitionPartyIds).size !== g.coalitionPartyIds.length) throw new SaveError('מפלגה כפולה בקואליציה.')
  if (g.primeMinisterId && !pids.has(g.primeMinisterId)) throw new SaveError('ראש הממשלה אינו קיים במאגר.')
  const mids = new Set<string>()
  for (const m of g.ministries) {
    if (mids.has(m.id)) throw new SaveError(`מזהה משרד כפול: ${m.id}`); mids.add(m.id)
    if (m.ministerId && !pids.has(m.ministerId)) throw new SaveError(`שר לא קיים במשרד ${m.name}`)
  }
  const eids = new Set<string>()
  for (const e of st.events) { if (eids.has(e.id)) throw new SaveError(`מזהה אירוע כפול: ${e.id}`); eids.add(e.id) }
  if (st.currentEventId && !eids.has(st.currentEventId)) throw new SaveError('האירוע הנוכחי אינו קיים.')
  if (st.phase === 'simulation' && st.currentEventId) {
    const ev = st.events.find(e => e.id === st.currentEventId)!
    if (ev.availableDecisions.length < 4 || ev.availableDecisions.length > 6 || ev.availableDecisions[ev.availableDecisions.length - 1].kind !== 'custom') throw new SaveError('באירוע הנוכחי חייבות להיות 3–5 אפשרויות החלטה ואחריהן החלטה מותאמת אישית.')
  }
  for (const k of ['polls', 'news', 'indicatorHistory', 'scheduled'] as const) if (!Array.isArray((st as unknown as Record<string, unknown>)[k])) (st as unknown as Record<string, unknown>)[k] = []
  if (st.campaign === undefined) st.campaign = null
  if (st.formationReport === undefined) st.formationReport = null
  if (st.lastReport === undefined) st.lastReport = null
  if (!Array.isArray(st.members) || !st.members.length) initMembers(st, false)
  clearLegacyDecision(st) // inbox: a generic anonymous decision of an old save is dropped
  renamePlaceholderMks(st) // Phase 98: old saves lose the "candidate N" placeholder names
  ensureIntl(st)
  if (typeof st.rngState !== 'number') st.rngState = (typeof st.seed === 'number' ? st.seed : 1) >>> 0
  return st
}

export function parseSaveFile(text: string): GameState {
  let obj: unknown
  try { obj = JSON.parse(text) } catch { throw new SaveError('הקובץ אינו JSON תקין.') }
  if (!isObj(obj)) throw new SaveError('מבנה הקובץ אינו תקין.')
  if (obj.format !== 'israel-sim-save') throw new SaveError('זה אינו קובץ שמירה של המשחק.')
  return validateState(obj.state)
}

export interface SavePreview { name: string; date: string; month?: number; role?: string; schema: number; kb: number; migrated: boolean }
export const MAX_SAVE_BYTES = 30 * 1024 * 1024
/** Reads a save file WITHOUT importing it: validates + migrates a copy and reports what is inside (so the player can confirm). Throws SaveError. */
export function previewSaveFile(text: string): SavePreview {
  if (text.length > MAX_SAVE_BYTES) throw new SaveError('הקובץ גדול מדי (מעל 30MB).')
  let schema = 0; try { const o = JSON.parse(text) as { schemaVersion?: number }; schema = typeof o?.schemaVersion === 'number' ? o.schemaVersion : 0 } catch { /* parseSaveFile reports it */ }
  const g = parseSaveFile(text)
  return { name: g.name, date: g.currentDate, month: g.career61?.month, role: g.career?.subStage, schema, kb: Math.round(text.length / 1024), migrated: schema !== SCHEMA_VERSION }
}

export function exportSave(state: GameState, exportedAt: string = state.currentDate): string {
  const file: SaveFile = { format: 'israel-sim-save', schemaVersion: SCHEMA_VERSION, exportedAt, state }
  return JSON.stringify(file, null, 1)
}
