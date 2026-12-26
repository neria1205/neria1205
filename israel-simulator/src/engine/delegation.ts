import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/delegation.json'
import { fieldAct, fieldBlocked, FLD, FIELD_IDS, type FieldId } from './field61'
import { committeeMembers, ensureCommitteeState, holdHearing, inviteesFor, memberForecast, missingRipe, persuadeMember } from './committee61'
import { deskUnits, isOwnUnit, leverViews, pullLever } from './ministryDesk'
import { trustOf } from './career61'
import { nationOf } from './nation'
import { REG } from './regions'
import { grudge } from './nemesis'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 92: delegation (האצלת סמכויות). Per domain the player can hand the monthly routine to the staff with a stance.
 *  The staff acts at the START of the month turn, spends no player actions (only a staff fee), and uses the same engine calls as manual play,
 *  with gains scaled by the stance. Manual play is never blocked. Deterministic: a side stream seeded from world seed + domain + month. */
export type DelegDomain = 'field' | 'committee' | 'desk'
export type Stance = 'off' | 'conservative' | 'balanced' | 'aggressive'
export interface StanceCfg { label: string; eff: number; mishap: number; fee: number; actions: number; hit: Record<string, number> }
export const DG = cfgRaw as unknown as { stances: Record<Exclude<Stance, 'off'>, StanceCfg>; advisorBonus: { perAdvisor: number; max: number }
  domains: { field: { label: string; sub: string; acts: Record<Exclude<Stance, 'off'>, string[]> }; committee: { label: string; sub: string }; desk: { label: string; sub: string } }
  actLabels: Record<string, string>; grudgeOnPressure: { w: number; text: string }; summaryMaxLines: number }
export const DOMAINS: DelegDomain[] = ['field', 'committee', 'desk']
export const STANCES: Stance[] = ['off', 'conservative', 'balanced', 'aggressive']
export const STANCE_LABEL: Record<Stance, string> = { off: 'כבוי', conservative: DG.stances.conservative.label, balanced: DG.stances.balanced.label, aggressive: DG.stances.aggressive.label }
export interface DelegationState { field?: Stance; committee?: Stance; desk?: Stance; last?: { month: number; lines: string[] } }

const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const side = (s: GameState, salt: string, month: number) => new Rng({ rngState: ((s.rngState ^ Math.imul(hash(s.seed + salt) + month, 2246822519)) >>> 0) || 1 } as GameState)
export const delegationOf = (s: GameState): DelegationState => s.career61?.delegation ?? {}
export const stanceOf = (s: GameState, d: DelegDomain): Stance => delegationOf(s)[d] ?? 'off'
const STATS = ['recognition', 'network', 'influence', 'localStanding', 'closeness', 'activity', 'reputation'] as const

/** why a domain can not be delegated right now ('' = available) */
export function unavailable(s: GameState, d: DelegDomain): string {
  if (!s.career61 || !s.career) return 'אין קריירה פעילה'
  if (d === 'committee') return s.bills.some(b => b.author === 'player') || stanceOf(s, d) !== 'off' ? '' : 'אין לך הצעות חוק'
  if (d === 'desk') return deskUnits(s).some(u => isOwnUnit(s, u)) ? '' : 'זמין רק לשרים'
  return ''
}
export function setDelegation(s: GameState, domain: DelegDomain, stance: Stance) {
  const k = s.career61; if (!k || !s.career) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (!DOMAINS.includes(domain) || !STANCES.includes(stance)) throw new GameError('הגדרה לא מוכרת.', 'BAD_ACT')
  const why = stance !== 'off' ? unavailable(s, domain) : ''; if (why) throw new GameError(why + '.', 'BLOCKED')
  const d = (k.delegation ??= {}); if (stance === 'off') delete d[domain]; else d[domain] = stance
  logEvent(s, 'player', 'delegation', `האצלת סמכויות: ${DG.domains[domain].label} → ${STANCE_LABEL[stance]}`)
}
/** efficiency of the staff: stance + a small bonus for each active advisor */
export function effOf(s: GameState, stance: Exclude<Stance, 'off'>): number {
  const n = nationOf(s).advisors.filter(a => a.status === 'active').length
  return round1((DG.stances[stance].eff + Math.min(DG.advisorBonus.max, n * DG.advisorBonus.perAdvisor)) * 100) / 100
}
/** printed cost line for the settings UI */
export const costLine = (s: GameState, stance: Exclude<Stance, 'off'>) => { const c = DG.stances[stance]; return `${c.actions} ${c.actions === 1 ? 'פעולה' : 'פעולות'} בחודש · עלות ₪${c.fee}K · סיכון חיכוך ${Math.round(c.mishap * 100)}% · יעילות ${Math.round(effOf(s, stance) * 100)}%` }

/** run `fn` as a staff action: it needs one action slot but the player's own actions are untouched; positive gains are scaled by `eff` */
function staffAct<T>(s: GameState, eff: number, fn: () => T): T {
  const k = s.career61!; const c = s.career! as unknown as Record<string, number>; const saved = k.actionsLeft; k.actionsLeft = 1
  const before = Object.fromEntries(STATS.map(x => [x, c[x]])); const funds = k.funds
  try { const r = fn(); for (const x of STATS) { const d = c[x] - before[x]; if (d > 0) c[x] = round1(clamp(before[x] + d * eff)) }; if (k.funds > funds) k.funds = Math.round(funds + (k.funds - funds) * eff); return r }
  finally { k.actionsLeft = saved }
}
const mishap = (s: GameState, stance: Exclude<Stance, 'off'>, rng: Rng, who: string): string => {
  if (!rng.chance(DG.stances[stance].mishap)) return ''
  const c = s.career as unknown as Record<string, number>; for (const [key, v] of Object.entries(DG.stances[stance].hit)) c[key] = round1(clamp(c[key] + v))
  logEvent(s, 'ai', 'delegation', `חיכוך: ${who}`); return `חיכוך: ${who}`
}
const regionPick = (s: GameState) => { const k = s.career61!; return [...REG.regions].sort((a, b) => (k.regionBonus?.[a.id] ?? 0) - (k.regionBonus?.[b.id] ?? 0) || a.id.localeCompare(b.id))[0]?.id }

function runField(s: GameState, stance: Exclude<Stance, 'off'>, eff: number, rng: Rng): string[] {
  const k = s.career61!; const cfg = DG.stances[stance]; const out: string[] = []; const used = new Set<string>()
  for (let i = 0; i < cfg.actions; i++) {
    const id = DG.domains.field.acts[stance].find(a => !used.has(a) && FIELD_IDS.includes(a as FieldId) && !fieldBlocked(s, a as FieldId) && !(a === 'houseMeeting' && !regionPick(s))); if (!id) break
    used.add(id)
    try {
      staffAct(s, eff, () => fieldAct(s, id, { region: id === 'houseMeeting' ? regionPick(s) : undefined, topic: id === 'petition' ? FLD.topics[k.month % FLD.topics.length].id : undefined }))
      out.push(DG.actLabels[id] ?? id); const m = mishap(s, stance, rng, `${DG.actLabels[id] ?? id} עוררה ביקורת`); if (m) out.push(m)
    } catch { break }
  }
  return out
}
function runCommittee(s: GameState, stance: Exclude<Stance, 'off'>, eff: number, rng: Rng): string[] {
  const cfg = DG.stances[stance]; const out: string[] = []
  const bills = s.bills.filter(b => b.author === 'player' && b.stage === 'committee').sort((a, b) => a.createdDate.localeCompare(b.createdDate) || a.id.localeCompare(b.id))
  for (let i = 0; i < cfg.actions; i++) {
    const open = bills.filter(b => missingRipe(s, b) > 0); if (!open.length) break
    const b = open[i % open.length]; const st = ensureCommitteeState(s, b); const ripe0 = st.ripe
    const mks = committeeMembers(s, b).filter(m => m.id !== s.career!.personId && !st.won.includes(m.id)).map(m => ({ m, f: memberForecast(s, b, m.id), t: trustOf(s, m.id) }))
    const pool = stance === 'aggressive' ? mks.sort((a, c) => Number(c.f === 'against') - Number(a.f === 'against') || c.t - a.t || a.m.id.localeCompare(c.m.id)) : mks.filter(x => x.f !== 'against').sort((a, c) => c.t - a.t || a.m.id.localeCompare(c.m.id))
    const fresh = inviteesFor(b).filter(x => !st.invited.includes(x.id)); const hear = fresh.slice(0, stance === 'aggressive' ? 2 : 1)
    try {
      if (stance === 'conservative' && hear.length) { staffAct(s, 1, () => holdHearing(s, b.id, hear.map(x => x.id))); out.push(`דיון בוועדה על "${b.title}"`) }
      else if (pool.length) {
        const t = pool[0]; staffAct(s, 1, () => persuadeMember(s, b.id, t.m.id)); out.push(`שכנוע ${t.m.fullName} בנושא "${b.title}"`)
        if (stance === 'aggressive' && t.f === 'against' && rng.chance(DG.stances.aggressive.mishap)) { grudge(s, t.m.id, 'criticized', DG.grudgeOnPressure.text, DG.grudgeOnPressure.w); out.push(`חיכוך: ${t.m.fullName} כועס/ת על הלחץ`) }
      } else if (hear.length) { staffAct(s, 1, () => holdHearing(s, b.id, hear.map(x => x.id))); out.push(`דיון בוועדה על "${b.title}"`) } else break
      st.ripe = round1(clamp(ripe0 + (st.ripe - ripe0) * eff, 0, 100))
    } catch { break }
    const m = mishap(s, stance, rng, `פעילות הוועדה סביב "${b.title}" עוררה ביקורת`); if (m) out.push(m)
  }
  return out
}
function runDesk(s: GameState, stance: Exclude<Stance, 'off'>, rng: Rng): string[] {
  const cfg = DG.stances[stance]; const out: string[] = []; const sum = (fx: Record<string, number>) => Object.values(fx).reduce((a, v) => a + Math.max(0, v), 0)
  for (let i = 0; i < cfg.actions; i++) {
    let best: { u: ReturnType<typeof deskUnits>[number]; idx: number; label: string; score: number } | undefined
    for (const u of deskUnits(s).filter(x => isOwnUnit(s, x))) for (const v of leverViews(s, u)) {
      if (v.used || !v.afford) continue; const risk = v.lever.risk?.chance ?? 0
      if (stance === 'conservative' && risk > 0) continue; if (stance === 'balanced' && risk > 0.25) continue
      const score = sum(v.lever.fx) / Math.max(1, v.lever.cost) + (stance === 'aggressive' ? sum(v.lever.fx) * 0.05 : 0)
      if (!best || score > best.score || (score === best.score && `${u.key}${v.idx}` < `${best.u.key}${best.idx}`)) best = { u, idx: v.idx, label: v.lever.label, score }
    }
    if (!best) break
    try { staffAct(s, 1, () => pullLever(s, best!.u.key, best!.idx)); out.push(`${best.label} (${best.u.name})`) } catch { break }
    const m = mishap(s, stance, rng, `מהלך במשרד עורר ביקורת`); if (m) out.push(m)
  }
  return out
}

/** Start of the month turn: every delegated domain runs. Returns 1-2 concise report lines (also kept in `career61.delegation.last`). */
export function delegationMonth(s: GameState): string[] {
  const k = s.career61; const c = s.career; if (!k || !c || c.legacy || !k.delegation) return []
  const lines: string[] = []
  for (const d of DOMAINS) {
    const stance = k.delegation[d]; if (!stance || stance === 'off') continue
    if (unavailable(s, d)) continue
    const cfg = DG.stances[stance]; const label = DG.domains[d].label
    if (k.funds < cfg.fee) { lines.push(`${label}: אין תקציב להאצלה (₪${cfg.fee}K)`); continue }
    k.funds -= cfg.fee
    const rng = side(s, d, k.month); const eff = effOf(s, stance)
    const done = d === 'field' ? runField(s, stance, eff, rng) : d === 'committee' ? runCommittee(s, stance, eff, rng) : runDesk(s, stance, rng)
    lines.push(done.length ? `${label} (${cfg.label}): ${done.join(' · ')}` : `${label} (${cfg.label}): לא היה מה לעשות החודש`)
  }
  if (!lines.length) return []
  const out = lines.length > DG.summaryMaxLines ? [...lines.slice(0, DG.summaryMaxLines - 1), lines.slice(DG.summaryMaxLines - 1).join(' · ')] : lines
  k.delegation.last = { month: k.month, lines: out }; logEvent(s, 'ai', 'delegation', `העוזרים: ${out.join(' | ')}`)
  return out
}
