import type { ChainItem, GameEvent, GameState } from '../types'
import cfgRaw from '../../config/director.json'
import { uid } from '../utils/misc'

/** Phase D-C: consequences that arrive later. A decision can schedule a follow-up event, shown with the reason ("because"). No heavy imports (consequences.ts imports this). */
export const CHAINS = (cfgRaw as unknown as { chains: { when: string; option: number; then: string; months: number; because: string }[] }).chains

export function scheduleChain(s: GameState, event: GameEvent, optionId: string) {
  const d = s.director; if (!d) return
  const m = /-o(\d+)$/.exec(optionId); if (!m) return
  const rule = CHAINS.find(c => c.when === event.templateId && c.option === Number(m[1])); if (!rule) return
  d.chains ??= []
  if (d.chains.some(c => c.templateId === rule.then)) return // never queue the same follow-up twice
  d.chains.push({ id: uid('chain'), templateId: rule.then, dueMonth: d.month + rule.months, because: rule.because, parentId: event.id, parentTitle: event.title })
}

/** The earliest follow-up that has come due for the coming month, removed from the queue (an event can fire only once). */
export function takeDueChain(s: GameState): ChainItem | null {
  const d = s.director; if (!d?.chains?.length) return null
  const due = d.chains.filter(c => c.dueMonth <= d.month + 1).sort((a, b) => a.dueMonth - b.dueMonth || a.id.localeCompare(b.id))[0]
  if (!due) return null
  d.chains = d.chains.filter(c => c.id !== due.id)
  return due
}
