import type { GameState, SaveMeta } from '../types'
import { validateState } from '../engine/validate'
import { SCHEMA_VERSION } from '../engine/init'
import { memoryStore } from '../utils/safeStorage'

/** IndexedDB persistence. Falls back to a clear error (never silent). */
const DB = 'israel-sim'; const STORE = 'saves'
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('IndexedDB אינו זמין בדפדפן זה.'))
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }) }
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error ?? new Error('פתיחת מסד הנתונים נכשלה.'))
  })
}
const mem = new Map<string, unknown>()  // used only when IndexedDB is blocked (sandboxed preview): saves live for the session
const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  let db: IDBDatabase
  try { db = await open() } catch { return fn(memoryStore(mem, v => (v as { id?: string }).id)).result }
  return new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode); const req = fn(t.objectStore(STORE))
    t.oncomplete = () => { db.close(); res(req.result) }; t.onerror = () => { db.close(); rej(t.error ?? new Error('פעולת מסד הנתונים נכשלה.')) }; t.onabort = () => { db.close(); rej(t.error ?? new Error('פעולת מסד הנתונים בוטלה.')) }
  })
}

interface Row { id: string; name: string; updatedAt: string; date: string; turn: number; phase: GameState['phase']; state: GameState; scenario?: string; pm?: string; government?: string; career?: string; kind?: 'scenario' | 'save' | 'backup' }

/** Home-screen summary of a world (kept on the row so the list never has to load full states). */
export function summarize(state: GameState): Pick<Row, 'scenario' | 'pm' | 'government' | 'career'> {
  const pm = state.politicians.find(p => p.id === state.government.primeMinisterId)?.name
  const co = state.government.coalitionPartyIds.map(id => state.parties.find(p => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p)
  const seats = co.reduce((t, p) => t + p.seats, 0)
  const career = state.career ? `שלב ${state.career.subStage} (דרג ${state.career.tier}) · ${state.career.name}` : undefined
  return { career, scenario: state.scenario ?? (state.phase === 'simulation' ? 'משחק מותאם' : 'בחירות'), pm, government: state.phase === 'simulation' && co.length ? `${co.map(p => p.shortName).join(' · ')} (${seats})` : undefined }
}
export const isScenarioId = (id: string) => id.startsWith('scn-')
const kindOf = (id: string) => (isBackupId(id) ? 'backup' as const : isScenarioId(id) ? 'scenario' as const : 'save' as const)
const isBackupId = (id: string) => id.includes('-backup-') || id.includes('-auto-')

export interface AutosaveConfig { enabled: boolean; delayMs: number; backups: number; beforeElection: boolean; beforeMajorEvent: boolean; beforeIntervention: boolean }
export const DEFAULT_AUTOSAVE: AutosaveConfig = { enabled: true, delayMs: 500, backups: 3, beforeElection: true, beforeMajorEvent: true, beforeIntervention: true }
export const getAutosave = (): AutosaveConfig => { try { return { ...DEFAULT_AUTOSAVE, ...JSON.parse(localStorage.getItem('israel-sim:autosave') ?? '{}') } } catch { return DEFAULT_AUTOSAVE } }
export const setAutosave = (c: AutosaveConfig) => { try { localStorage.setItem('israel-sim:autosave', JSON.stringify(c)) } catch { /* ignore */ } }

export async function saveGame(state: GameState, name?: string): Promise<void> {
  validateState(JSON.parse(JSON.stringify(state)))  // never persist corrupt state
  const row: Row = { id: state.id, name: name ?? state.name, updatedAt: new Date().toISOString(), date: state.currentDate, turn: state.currentTurn, phase: state.phase, state: { ...state, name: name ?? state.name }, ...summarize(state), kind: 'save' }
  await tx('readwrite', s => s.put(row))
}
export async function listSaves(): Promise<SaveMeta[]> {
  const rows = await tx<Row[]>('readonly', s => s.getAll())
  return rows.map(({ id, name, updatedAt, date, turn, phase, scenario, pm, government, state }) => ({ id, name, updatedAt, date, turn, phase, ...(pm || scenario ? { scenario, pm, government, career: summarize(state).career } : summarize(state)), kind: kindOf(id) })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
export async function loadGame(id: string): Promise<GameState> {
  const row = await tx<Row | undefined>('readonly', s => s.get(id))
  if (!row) throw new Error('השמירה לא נמצאה.')
  const v = (row.state as { schemaVersion?: number }).schemaVersion ?? 1
  if (v < SCHEMA_VERSION && !row.id.includes('-backup-v')) {
    // automatic backup of the untouched old save before it is migrated
    const bid = `${row.id}-backup-v${v}`
    const have = await tx<Row | undefined>('readonly', s => s.get(bid))
    if (!have) await tx('readwrite', s => s.put({ ...row, id: bid, name: `${row.name} (גיבוי לפני שדרוג)`, state: { ...row.state, id: bid } }))
  }
  return validateState(row.state)
}
export async function deleteGame(id: string): Promise<void> { await tx('readwrite', s => s.delete(id)) }
export async function renameGame(id: string, name: string): Promise<void> {
  const row = await tx<Row | undefined>('readonly', s => s.get(id)); if (!row) throw new Error('השמירה לא נמצאה.')
  row.name = name; row.state.name = name; await tx('readwrite', s => s.put(row))
}
const LAST = 'israel-sim:last'
export const rememberLast = (id: string) => { try { localStorage.setItem(LAST, id) } catch { /* ignore */ } }
export const lastId = (): string | null => { try { return localStorage.getItem(LAST) } catch { return null } }

/** Copy a world into a NEW independent slot (fresh id): used by duplicate, save-as, import-collision and backups. */
export async function copyGame(state: GameState, id: string, name: string): Promise<GameState> {
  const copy: GameState = JSON.parse(JSON.stringify({ ...state, id, name }))
  const row: Row = { id, name, updatedAt: new Date().toISOString(), date: copy.currentDate, turn: copy.currentTurn, phase: copy.phase, state: copy, ...summarize(copy), kind: kindOf(id) }
  await tx('readwrite', s => s.put(row)); return copy
}
export async function rawState(id: string): Promise<GameState> { return loadGame(id) }
export async function saveExists(id: string): Promise<boolean> { return !!(await tx<Row | undefined>('readonly', s => s.get(id))) }
/** Ask the browser not to evict our data under storage pressure. */
export async function requestPersistence(): Promise<boolean> { try { return (await navigator.storage?.persist?.()) ?? false } catch { return false } }
