import type { GameState, SaveMeta } from '../types'
import { validateState } from '../engine/validate'
import { SCHEMA_VERSION } from '../engine/init'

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
const tx = <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
  open().then(db => new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode); const req = fn(t.objectStore(STORE))
    t.oncomplete = () => { db.close(); res(req.result) }; t.onerror = () => { db.close(); rej(t.error ?? new Error('פעולת מסד הנתונים נכשלה.')) }; t.onabort = () => { db.close(); rej(t.error ?? new Error('הפעולה בוטלה.')) }
  }))

interface Row { id: string; name: string; updatedAt: string; date: string; turn: number; phase: GameState['phase']; state: GameState }

export async function saveGame(state: GameState, name?: string): Promise<void> {
  validateState(JSON.parse(JSON.stringify(state)))  // never persist corrupt state
  const row: Row = { id: state.id, name: name ?? state.name, updatedAt: new Date().toISOString(), date: state.currentDate, turn: state.currentTurn, phase: state.phase, state: { ...state, name: name ?? state.name } }
  await tx('readwrite', s => s.put(row))
}
export async function listSaves(): Promise<SaveMeta[]> {
  const rows = await tx<Row[]>('readonly', s => s.getAll())
  return rows.map(({ id, name, updatedAt, date, turn, phase }) => ({ id, name, updatedAt, date, turn, phase })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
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
