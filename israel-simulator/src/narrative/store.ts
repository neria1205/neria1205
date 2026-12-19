import { DEFAULT_NARRATIVE, type NarrativeSettings } from './types'
import { memoryStore } from '../utils/safeStorage'

/** Device-local storage for the narrative settings (API key) and the text cache. Separate DB: never part of a save or an export. */
const DB = 'israel-sim-narrative'
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no idb'))
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('kv') }
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
}
const mem = new Map<string, unknown>()  // fallback when IndexedDB is blocked (sandboxed preview): lives for the session only, never persisted
async function kv<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  let db: IDBDatabase
  try { db = await open() } catch { return fn(memoryStore(mem, () => undefined)).result }
  return new Promise<T>((res, rej) => { const t = db.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => { db.close(); res(q.result) }; t.onerror = () => { db.close(); rej(t.error) } })
}
export async function loadNarrativeSettings(): Promise<NarrativeSettings> { try { return { ...DEFAULT_NARRATIVE, ...((await kv('readonly', s => s.get('settings'))) as Partial<NarrativeSettings> | undefined) } } catch { return DEFAULT_NARRATIVE } }
export async function saveNarrativeSettings(v: NarrativeSettings) { await kv('readwrite', s => s.put(v, 'settings')) }
export async function clearNarrativeKey() { const c = await loadNarrativeSettings(); await saveNarrativeSettings({ ...c, apiKey: '', enabled: false }) }
export async function cacheGet(key: string): Promise<unknown | undefined> { try { return await kv('readonly', s => s.get('c:' + key)) } catch { return undefined } }
export async function cachePut(key: string, v: unknown) { try { await kv('readwrite', s => s.put(v, 'c:' + key)) } catch { /* cache is best-effort */ } }

export async function kvGet<T>(key: string): Promise<T | undefined> { try { return (await kv('readonly', s => s.get(key))) as T | undefined } catch { return undefined } }
export async function kvPut(key: string, v: unknown) { try { await kv('readwrite', s => s.put(v, key)) } catch { /* best effort */ } }
