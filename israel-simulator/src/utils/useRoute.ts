import { useSyncExternalStore } from 'react'

// Route lives in memory (so it also works in sandboxed frames where the URL hash
// is restricted) and is mirrored to location.hash when possible. Both `#name`
// and the legacy `#/name` forms are read.
const read = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'overview')
let current = read()
const subs = new Set<() => void>()
const stack: string[] = []
const set = (n: string) => { if (n === current) return; current = n; subs.forEach(f => f()) }
addEventListener('hashchange', () => set(read()))

/** navigate forward: the screen we leave is remembered so Back returns to it */
export const go = (n: string) => {
  if (n !== current) { stack.push(current); if (stack.length > 40) stack.shift() }
  set(n)
  try { location.hash = `#${n}` } catch { /* hash may be unavailable in a sandboxed frame */ }
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function useRoute(): [string, (r: string) => void] {
  const r = useSyncExternalStore(subscribe, () => current)
  return [r, go]
}

/** real Back: returns to the screen the player actually came from; `fallback` is used when there is no history (e.g. a deep link) */
export const goBack = (fallback: string) => {
  let prev = stack.pop()
  while (prev !== undefined && prev === current) prev = stack.pop()
  const n = prev ?? fallback
  set(n)
  try { location.hash = `#${n}` } catch { /* sandboxed frame */ }
}
export const routeDepth = () => stack.length
