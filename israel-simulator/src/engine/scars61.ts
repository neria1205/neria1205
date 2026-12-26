import type { GameState } from '../types'
import { logEvent } from './log'
import { uid, clamp, round1 } from '../utils/misc'

/** Long-term voter memory: landmark failures are not forgotten in a few months. They drag reputation for up to 24 months and resurface in the news at 12 and 18 months. */
export type ScarKind = 'broken_major_pledge' | 'crossed_base_red_line' | 'major_scandal'
export interface Scar { id: string; kind: ScarKind; month: number; text: string; surfaced: number[] }
export const SCAR = { maxAge: 24, dragPerMonth: 0.15, surfaceAt: [12, 18], surfaceRep: -0.8, max: 12 }
const LABEL: Record<ScarKind, string> = { broken_major_pledge: 'הבטחה שהופרה', crossed_base_red_line: 'חציית קו אדום מול הבסיס', major_scandal: 'פרשה גדולה' }
export const scarLabel = (k: ScarKind) => LABEL[k]
export function addScar(s: GameState, kind: ScarKind, text: string) {
  const k = s.career61; if (!k) return
  const list = (k.scars ??= []); list.push({ id: uid('scar'), kind, month: k.month, text, surfaced: [] }); if (list.length > SCAR.max) list.shift()
}
/** month turn (after month += 1) */
export function scarsMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k?.scars?.length || !c) return
  k.scars = k.scars.filter(x => k.month - x.month <= SCAR.maxAge)
  for (const sc of k.scars) {
    const age = k.month - sc.month
    c.reputation = round1(clamp(c.reputation - SCAR.dragPerMonth * (1 - age / (SCAR.maxAge + 1))))
    if (SCAR.surfaceAt.includes(age) && !sc.surfaced.includes(age)) {
      sc.surfaced.push(age); c.reputation = round1(clamp(c.reputation + SCAR.surfaceRep))
      s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${c.name}: ${LABEL[sc.kind]} חוזרת לכותרות אחרי ${age} חודשים`, summary: `העיתונאים והיריבים מזכירים: ${sc.text}`, category: 'politics', severity: 'medium', partyIds: c.partyId ? [c.partyId] : [], outlet: 'הדיווח היומי' } as never)
      logEvent(s, 'system', 'scar', `זיכרון הציבור: ${LABEL[sc.kind]} (${sc.text}) חוזרת אחרי ${age} חודשים`)
    }
  }
}
