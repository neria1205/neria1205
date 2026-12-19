import { useSyncExternalStore } from 'react'

// Route lives in memory (so it also works in sandboxed frames where the URL hash
// is restricted) and is mirrored to location.hash when possible. Both `#name`
// and the legacy `#/name` forms are read.
const read = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'overview')
let current = read()
const subs = new Set<() => void>()
const set = (n: string) => { if (n === current) return; current = n; subs.forEach(f => f()) }
addEventListener('hashchange', () => set(read()))

export const go = (n: string) => {
  set(n)
  try { location.hash = `#${n}` } catch { /* hash may be unavailable in a sandboxed frame */ }
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function useRoute(): [string, (r: string) => void] {
  const r = useSyncExternalStore(subscribe, () => current)
  return [r, go]
}
