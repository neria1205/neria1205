import { sfx } from './sfx'

/** Optional haptics (off by default). Device-local preference in localStorage, never part of a save. */
const KEY = 'haptics'
export const hapticsOn = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export const setHaptics = (v: boolean) => { try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* ignore */ } }
export const hapticsSupported = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
export type Buzz = 'tap' | 'good' | 'bad' | 'edition'
const PAT: Record<Buzz, number | number[]> = { tap: 12, good: [14, 40, 14], bad: [40, 50, 40], edition: [18, 60, 30] }
/** subtle UI tone synced with the buzz (separate preference, see sfx.ts) */
const TONE: Record<Buzz, 'tap' | 'good' | 'bad'> = { tap: 'tap', good: 'good', bad: 'bad', edition: 'tap' }
export function buzz(k: Buzz) { sfx(TONE[k]); if (hapticsOn() && hapticsSupported()) { try { navigator.vibrate(PAT[k]) } catch { /* ignore */ } } }
