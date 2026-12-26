import type { CrisisDecisionOption, CrisisKind, EmergencyCrisis, GameState } from '../types'
import { GameError } from '../types'
import cfg from '../../config/emergency5.json'
import { Rng } from './rng'
import { logEvent } from './log'
import { recordPublicMoment } from './publicRecord'
import { clamp, round1, uid } from '../utils/misc'

export const EC5 = cfg.crisis
const ind = (s: GameState) => s.indicators as unknown as Record<string, number>

export const getActiveCrisis = (s: GameState): EmergencyCrisis | null => (s.activeCrisis && !s.activeCrisis.resolved ? s.activeCrisis : null)
/** a sitting Minister or the Prime Minister */
export function isCabinetMember(s: GameState): boolean {
  const id = s.career?.personId; if (!id || !s.career61 || s.career?.legacy) return false
  return s.government.primeMinisterId === id || s.government.ministries.some(m => m.active && m.ministerId === id)
}
const crisisChance = (s: GameState) => { const i = ind(s); const low = [i.coalitionStability, i.securityCondition, i.economyCondition].reduce((n, v) => n + Math.max(0, EC5.lowBelow - (v ?? 50)), 0)
  return Math.min(EC5.maxChance, EC5.baseChance + low * EC5.perLowPoint) }
function weakest(s: GameState): CrisisKind { const i = ind(s); const v: [CrisisKind, number][] = [['security_escalation', i.securityCondition ?? 50], ['national_strike', i.economyCondition ?? 50], ['coalition_scandal', i.coalitionStability ?? 50]]; return v.sort((a, b) => a[1] - b[1])[0][0] }
const cap = (n: number) => round1(clamp(n, 0, 100))

export function openCrisis(s: GameState, kind: CrisisKind): EmergencyCrisis {
  const k = s.career61; const K = (EC5.kinds as Record<string, { title: string; stages: string[] }>)[kind]
  if (!k || !K) throw new GameError('סוג משבר לא מוכר.', 'BAD_CRISIS')
  const i = ind(s); const base = kind === 'security_escalation' ? i.securityCondition : kind === 'national_strike' ? i.economyCondition : i.coalitionStability
  const c: EmergencyCrisis = { id: uid('crisis'), kind, title: K.title, stage: 0, severity: cap(EC5.severityBase + (50 - (base ?? 50)) * EC5.severityPerPoint), coalitionStrain: EC5.startStrain, publicConfidence: EC5.startConfidence,
    briefing: K.stages[0], options: EC5.options.map(o => ({ ...o })) as CrisisDecisionOption[], history: [], resolved: false }
  s.activeCrisis = c; s.lastCrisisMonth = k.month; logEvent(s, 'system', 'crisis', `${K.title}: הקבינט מתכנס`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: K.title, summary: K.stages[0], category: 'politics', severity: 'high', partyIds: [], outlet: 'הערכת מצב (בדיוני)' })
  return c
}
/** monthly rollover: minister/PM, no open crisis, cooldown passed; deterministic and likelier when stability, security or economy are low */
export function maybeTriggerEmergencyCrisis(s: GameState): EmergencyCrisis | null {
  const k = s.career61; if (!k || s.architect?.active || !isCabinetMember(s) || getActiveCrisis(s)) return null
  if (s.lastCrisisMonth !== undefined && k.month - s.lastCrisisMonth < EC5.cooldownMonths) return null
  const st = s.rngState; const hit = new Rng(s).chance(crisisChance(s)); s.rngState = st // a pure roll: it must not shift the random stream of everything else
  if (!hit) return null
  return openCrisis(s, weakest(s))
}
export function architectCrisisTrigger(s: GameState, kind: CrisisKind) {
  if (!s.architect?.active) throw new GameError('מצב ארכיטקט אינו פעיל. היכנסו אליו תחילה.', 'NOT_ARCHITECT')
  if (!s.career61) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (getActiveCrisis(s)) throw new GameError('כבר מתנהל משבר.', 'CRISIS_ACTIVE')
  const c = openCrisis(s, kind); logEvent(s, 'architect', 'crisis', `ארכיטקט: הופעל משבר (${c.title})`); return c
}
const fxWorld = (s: GameState, key: string, d: number) => { const i = ind(s); if (i[key] !== undefined) i[key] = round1(clamp(i[key] + d, 0, 100)) }

export function decideCrisis(s: GameState, optionId: string): EmergencyCrisis {
  const k = s.career61; const c = getActiveCrisis(s); if (!k || !s.career || !c) throw new GameError('אין משבר פעיל.', 'NO_CRISIS')
  const o = c.options.find(x => x.id === optionId); if (!o) throw new GameError('אפשרות לא מוכרת.', 'NO_TARGET')
  if (o.fundsDelta && o.fundsDelta < 0 && k.funds + o.fundsDelta < 0) throw new GameError('אין מספיק כסף למהלך הזה.', 'NO_FUNDS')
  c.severity = cap(c.severity + o.severityDelta); c.coalitionStrain = cap(c.coalitionStrain + o.coalitionDelta); c.publicConfidence = cap(c.publicConfidence + o.trustDelta)
  if (o.fundsDelta) k.funds = Math.max(0, k.funds + o.fundsDelta)
  fxWorld(s, 'publicTrust', o.trustDelta * EC5.worldShare); fxWorld(s, 'coalitionStability', -o.coalitionDelta * EC5.worldShare)
  const text = `${o.label}: חומרה ${c.severity}, לחץ על הקואליציה ${c.coalitionStrain}, אמון הציבור ${c.publicConfidence}`
  c.history.push({ stage: c.stage, choiceLabel: o.label, resultText: text }); logEvent(s, 'player', 'crisis', `${c.title}, שלב ${c.stage + 1}: ${text}`)
  if (c.stage < 2) { c.stage = (c.stage + 1) as 1 | 2; c.briefing = ((EC5.kinds as Record<string, { stages: string[] }>)[c.kind]).stages[c.stage]; return c }
  const W = EC5.weights; const score = (100 - c.severity) * W.calm + c.publicConfidence * W.confidence + (100 - c.coalitionStrain) * W.strain
  c.outcome = score >= EC5.triumphAt ? 'triumph' : score < EC5.fallbackAt ? 'fallout' : 'contained'; c.resolved = true
  const F = (EC5.outcomeFx as Record<string, Record<string, number>>)[c.outcome]; const me = s.career
  if (F.reputation) me.reputation = round1(clamp(me.reputation + F.reputation, 0, 100)); fxWorld(s, 'publicTrust', F.publicTrust ?? 0); fxWorld(s, 'coalitionStability', F.coalitionStability ?? 0); if (F.funds) k.funds = Math.max(0, k.funds + F.funds)
  if (c.outcome === 'triumph') recordPublicMoment(s, { kind: 'achievement', category: 'crisis_leadership', title: `הנהגה במשבר: ${c.title}`, quote: `${me.name} הוביל/ה את הקבינט דרך ${c.title} ויצא/ה מחוזק/ת`, weight: 3 })
  if (c.outcome === 'fallout') recordPublicMoment(s, { kind: 'scar', category: 'crisis_leadership', title: `כשל במשבר: ${c.title}`, quote: `${me.name} נכשל/ה בניהול ${c.title} והמחיר הציבורי כבד`, weight: 3 })
  logEvent(s, 'player', 'crisis', `${c.title} הסתיים: ${c.outcome === 'triumph' ? 'ניצחון' : c.outcome === 'fallout' ? 'תוצאות קשות' : 'נבלם'} (ציון ${Math.round(score)})`)
  return c
}
