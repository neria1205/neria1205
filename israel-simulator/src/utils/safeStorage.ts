/** Sandboxed iframes (e.g. an HTML preview inside another app) may forbid localStorage / IndexedDB. Install in-memory fallbacks so the game still runs for the session. */
export function installStorageFallback(): void {
  try { void window.localStorage.getItem('x') } catch {
    const m = new Map<string, string>()
    const mem = { get length() { return m.size }, clear: () => m.clear(), getItem: (k: string) => m.get(k) ?? null, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => { m.delete(k) }, setItem: (k: string, v: string) => { m.set(k, String(v)) } }
    try { Object.defineProperty(window, 'localStorage', { value: mem, configurable: true }) } catch { /* ignore */ }
  }
}
/** A tiny stand-in for the IDBObjectStore operations the app uses (put / get / getAll / delete). */
export function memoryStore(m: Map<string, unknown>, keyOf: (v: unknown) => string | undefined) {
  const req = <T,>(result: T) => ({ result }) as unknown as IDBRequest<T>
  return {
    put: (v: unknown, key?: string) => { m.set(key ?? keyOf(v) ?? '', JSON.parse(JSON.stringify(v))); return req(undefined) },
    get: (k: string) => req(m.get(k) === undefined ? undefined : JSON.parse(JSON.stringify(m.get(k)))),
    getAll: () => req([...m.values()].map(v => JSON.parse(JSON.stringify(v)))),
    delete: (k: string) => { m.delete(k); return req(undefined) },
  } as unknown as IDBObjectStore
}
