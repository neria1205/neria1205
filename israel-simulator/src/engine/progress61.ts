import type { GameState } from '../types'
import cfg from '../../config/progress.json'
import { STAGE_ORDER, stageLabel } from './career'
import { gnd } from '../utils/gender'
import { logEvent } from './log'
import { clamp } from '../utils/misc'

/** Phase C8: stage bar, near-term goals and achievements, all derived from live state (no new randomness). */
export const PRG = cfg as { lawLadder: number[]; pledgeLadder: number[]; trustTarget: number; maxGoals: number; achievements: { id: string; label: string; text: string }[]; veteranMonths: number; cleanMonths: number }

export interface Goal { id: string; text: string; remaining: number; ratio: number }
/** A career that began inside the Knesset (backbench / real MK) never had the 5 tier-1 rungs: its ladder is the 8 Knesset rungs only. */
export const startedInKnesset = (s: GameState) => { const o = s.career61?.opening; return (o === 'backbench' || o === 'realMk') && !!s.career && STAGE_ORDER.indexOf(s.career.peak) >= STAGE_ORDER.indexOf('2.1') }
export const stageBar = (s: GameState) => {
  const c = s.career; const g = s.career61?.gender
  const rungs = startedInKnesset(s) ? STAGE_ORDER.slice(STAGE_ORDER.indexOf('2.1')) : STAGE_ORDER
  const i = c ? Math.max(0, rungs.indexOf(c.subStage)) : 0
  return { index: i, total: rungs.length, label: c ? stageLabel(c.subStage, g) : '', next: rungs[i + 1] ? stageLabel(rungs[i + 1], g) : '', pct: Math.round((i / (rungs.length - 1)) * 100) }
}
const passed = (s: GameState) => s.bills.filter(b => b.author === 'player' && b.stage === 'passed').length
/** Public trust shown in the HUD: reputation + integrity + recognition blended, 0-100. Single selector shared by the HUD and the career ladder. */
export const publicTrust = (s: GameState) => { const c = s.career; return c ? Math.round(clamp(c.reputation * 0.35 + c.integrity * 0.4 + c.recognition * 0.25)) : 0 }
const trust = publicTrust
const nextRung = (ladder: number[], v: number) => ladder.find(x => x > v)

export function goalsOf(s: GameState): Goal[] {
  const c = s.career; const k = s.career61; if (!c || !k || k.ending) return []
  const out: Goal[] = []
  const laws = passed(s); const lr = nextRung(PRG.lawLadder, laws)
  if (lr !== undefined) out.push({ id: 'laws', text: lr - laws === 1 ? `עוד חוק אחד שלכם צריך לעבור (${laws}/${lr})` : `עוד ${lr - laws} חוקים שלכם צריכים לעבור (${laws}/${lr})`, remaining: lr - laws, ratio: laws / lr })
  const kept = k.pledges.filter(p => p.status === 'kept').length; const pr = nextRung(PRG.pledgeLadder, kept)
  if (pr !== undefined) out.push({ id: 'pledges', text: `עוד ${pr - kept === 1 ? 'הבטחה אחת' : `${pr - kept} הבטחות`} לקיים (${kept}/${pr})`, remaining: pr - kept, ratio: kept / pr })
  const t = trust(s); if (t < PRG.trustTarget) out.push({ id: 'trust', text: `להעלות את אמון הציבור ל-${PRG.trustTarget} (עכשיו ${t})`, remaining: PRG.trustTarget - t, ratio: t / PRG.trustTarget })
  const open = k.pledges.filter(p => p.status === 'open' && p.dir === 'mine').sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  if (open) out.push({ id: 'due', text: `הבטחה פתוחה עד ${open.dueDate}: ${open.text}`, remaining: 0, ratio: 0.95 })
  const next = stageBar(s).next; if (next) out.push({ id: 'stage', text: `השלב הבא בסולם: ${next}`, remaining: 99, ratio: 0.5 })
  return out.sort((a, b) => b.ratio - a.ratio || a.id.localeCompare(b.id)).slice(0, PRG.maxGoals)
}

const test: Record<string, (s: GameState) => boolean> = {
  firstLaw: s => passed(s) >= 1,
  fiveLaws: s => passed(s) >= 5,
  keeper: s => (s.career61?.pledges ?? []).filter(p => p.status === 'kept').length >= 3,
  clean: s => { const k = s.career61!; return k.month >= PRG.cleanMonths && !k.pledges.some(p => p.status === 'broken') },
  trusted: s => trust(s) >= PRG.trustTarget,
  climber: s => STAGE_ORDER.indexOf(s.career!.peak) > 0,
  minister: s => STAGE_ORDER.indexOf(s.career!.peak) >= STAGE_ORDER.indexOf('2.4'),
  dealmaker: s => s.government.agreements.some(a => a.category === 'promise' && a.fulfilled === true),
  veteran: s => (s.career61?.month ?? 0) >= PRG.veteranMonths,
}
/** Live progress per achievement (cur/max) for the achievements grid. Derived only; no state. */
export function achievementProgress(s: GameState): Record<string, { cur: number; max: number }> {
  const k = s.career61; const c = s.career; if (!k || !c) return {}
  const kept = k.pledges.filter(p => p.status === 'kept').length; const broken = k.pledges.some(p => p.status === 'broken')
  const done = (id: string) => (test[id]?.(s) ? 1 : 0); const cap = (v: number, m: number) => Math.max(0, Math.min(m, Math.round(v)))
  return {
    firstLaw: { cur: cap(passed(s), 1), max: 1 }, fiveLaws: { cur: cap(passed(s), 5), max: 5 }, keeper: { cur: cap(kept, 3), max: 3 },
    clean: { cur: broken ? 0 : cap(k.month, PRG.cleanMonths), max: PRG.cleanMonths }, trusted: { cur: cap(trust(s), PRG.trustTarget), max: PRG.trustTarget },
    climber: { cur: done('climber'), max: 1 }, minister: { cur: done('minister'), max: 1 }, dealmaker: { cur: done('dealmaker'), max: 1 }, veteran: { cur: cap(k.month, PRG.veteranMonths), max: PRG.veteranMonths },
  }
}
/** Monthly: unlock achievements (once each). Returns the newly unlocked labels. */
export function progressMonth(s: GameState): string[] {
  const k = s.career61; if (!k || !s.career) return []
  const have = (k.achievements ??= {}); const fresh: string[] = []
  for (const a of PRG.achievements) if (have[a.id] === undefined && test[a.id]?.(s)) { have[a.id] = k.month; fresh.push(a.label); logEvent(s, 'player', 'achievement', `הישג חדש: ${a.label}`) }
  return fresh
}

/** End-of-career legacy: a title, the numbers, and the achievements. */
export function legacyOf(s: GameState): { title: string; lines: string[]; achievements: string[] } {
  const k = s.career61!; const c = s.career!
  const laws = passed(s); const kept = k.pledges.filter(p => p.status === 'kept').length; const broken = k.pledges.filter(p => p.status === 'broken').length
  const title = laws >= 5 ? gnd('המחוקק/ת', k.gender) : kept >= 3 && broken === 0 ? 'אדם של מילה' : broken >= 3 ? gnd('ידוע/ה בהבטחות שלא קוימו', k.gender) : STAGE_ORDER.indexOf(c.peak) >= STAGE_ORDER.indexOf('2.4') ? gnd('מי שהגיע/ה ללשכה', k.gender) : 'דמות בפוליטיקה הישראלית'
  const lines = [`שיא: ${stageLabel(c.peak, k.gender)}`, `חוקים שעברו: ${laws}`, `הבטחות שקוימו / הופרו: ${kept} / ${broken}`, `חודשים בפוליטיקה: ${k.month}`]
  const achievements = PRG.achievements.filter(a => k.achievements?.[a.id] !== undefined).map(a => a.label)
  return { title, lines, achievements }
}
