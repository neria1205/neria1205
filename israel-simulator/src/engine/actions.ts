import { nationAct } from './nation'
import { z } from 'zod'
import type { GameState, LogEntry } from '../types'
import { GameError } from '../types'
import { advanceTurn } from './turn'
import { careerAct, startCareer, type CareerActionId } from './career'
import { architectOp, enterArchitect, exitArchitect } from './architect'
import { logEvent } from './log'
import { clone } from '../utils/misc'

/** Every state change made through the new pipeline is a serializable, Zod-validated Action. */
export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ADVANCE_WEEK') }),
  z.object({ type: z.literal('CAREER_START'), name: z.string().min(2).max(40) }),
  z.object({ type: z.literal('ARCHITECT_ENTER') }),
  z.object({ type: z.literal('ARCHITECT_EXIT'), resume: z.boolean() }),
  z.object({ type: z.literal('ARCHITECT_OP'), operation: z.unknown() }),
  z.object({ type: z.literal('NATION_ACT'), act: z.string().min(2).max(30), target: z.string().max(60).optional() }),
  z.object({ type: z.literal('CAREER_ACT'), act: z.string().min(2).max(30), partyId: z.string().optional() }),
])
export type Action = z.infer<typeof ActionSchema>

/** applyAction(world, action) => { world, events }. Never mutates its input. Invalid input throws GameError. */
export function applyAction(world: GameState, action: unknown): { world: GameState; events: LogEntry[] } {
  const parsed = ActionSchema.safeParse(action)
  if (!parsed.success) throw new GameError('פעולה לא תקינה: ' + parsed.error.issues[0]?.message, 'BAD_ACTION')
  const a = parsed.data
  let w = clone(world)
  const from = (w.log?.length ?? 0) ? w.log[w.log.length - 1].seq : 0
  switch (a.type) {
    case 'ADVANCE_WEEK': {
      const prev = w.settings.turnLength
      w.settings.turnLength = 'week'
      try { w = advanceTurn(w, { force: true }).state } finally { w.settings.turnLength = prev }
      logEvent(w, 'system', 'tick', `שבוע ${w.currentTurn}`)
      break
    }
    case 'ARCHITECT_ENTER': enterArchitect(w); break
    case 'ARCHITECT_EXIT': exitArchitect(w, a.resume); break
    case 'ARCHITECT_OP': architectOp(w, a.operation); break
    case 'CAREER_START': startCareer(w, a.name); break
    case 'NATION_ACT': nationAct(w, a.act, a.target); break
    case 'CAREER_ACT': careerAct(w, a.act as CareerActionId, { partyId: a.partyId }); break
  }
  return { world: w, events: (w.log ?? []).filter(e => e.seq > from) }
}
