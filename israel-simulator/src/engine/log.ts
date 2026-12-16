import type { GameState, LogSource } from '../types'

const MAX_LOG = 3000
/** Append a significant change to the replayable event log. `seq` is strictly increasing, `date` is simulation time. */
export function logEvent(s: GameState, source: LogSource, kind: string, text: string) {
  if (!s.log) s.log = []
  const seq = (s.log.length ? s.log[s.log.length - 1].seq : 0) + 1
  s.log.push({ seq, date: s.currentDate, source, kind, text })
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG)
}
