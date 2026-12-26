import type { GameState, MovementState, MovementSummary } from '../types'
import { GameError } from '../types'
import cfg from '../../config/movement.json'
import regionsCfg from '../../config/regions.json'
import { contactById, contactsOf, type Contact } from './contactsRoster'
import { createPolitician } from './government'
import { createParty } from './members'
import { normalizePopularity } from './campaign'
import { setStage } from './career'
import { isMkNow } from './field61'
import { followersOf } from './social'
import { allyTier } from './allies'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** PHASE 97 – תנועה אזרחית: found (₪80K + recognition 45) → grow (leaders, branches, crowdfunding, petitions, rallies) → exit to the Knesset
 *  either as a party (₪120K total + recognition 55) or by joining an existing party with a reserved list slot sized by the movement.
 *  Money is in thousands (80 = ₪80,000). All numbers: config/movement.json (verified:false). */
type Fxn = Record<string, number>
export const MV = cfg as unknown as {
  found: { funds: number; recognition: number; seedTreasury: number; startMembers: number; membersPerRecognition: number; startMomentum: number }
  party: { funds: number; recognition: number; popBase: number; popPerSize: number; popMax: number; campPerMember: number; influencePerSize: number; closenessPerSize: number }
  maxLeaders: number; minTrustLeader: number; maxBranches: number; branchCost: number; regionCap: number
  acts: { crowd: { base: number; perMember: number; perFollower: number; recognition: number; momentum: number }; petition: { base: number; perMember: number; perRecognition: number; milestones: number[]; recognition: number; publicTrust: number; momentum: number }
    rally: { region: number; members: number; perRecognition: number; recognition: number; momentum: number }; branch: { members: number; region: number; recognition: number; momentum: number } }
  monthly: { base: number; perBranch: number; perLeader: number; perAlly: number; perRecognition: number; perMomentum: number; jitter: number; donorPerMember: number; allyCash: number; branchRegion: number; momentumDecay: number; momentumPerAct: number; recognitionAtMomentum: number; recognitionGain: number }
  leaderBonus: Record<string, Fxn>
  chance: { base: number; perMember: number; perBranch: number; perRecognition: number; perLeader: number; perMomentum: number; min: number; max: number; good: number; mid: number }
  slot: { base: number; perSize: number; compatSpan: number; compatPenalty: number; min: number; max: number; halfRange: number }
  size: { perMember: number; perBranch: number; perLeader: number; perMomentum: number; perRecognition: number }
  join: { influencePerSize: number; closenessPerSize: number; statCap: number }
  ideologies: { id: string; he: string; spectrum: number }[]; goals: { id: string; he: string }[]; names: string[]
}
export const MOVE_ACTS = ['crowd', 'petition', 'rally', 'branch'] as const
export type MoveAct = (typeof MOVE_ACTS)[number]
export const REGIONS = (regionsCfg as { regions: { id: string; name: string }[] }).regions
export const regionName = (id: string) => REGIONS.find(r => r.id === id)?.name ?? id
const NET = 'instagram'

const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
const side = (s: GameState, salt: string) => new Rng({ rngState: (((s.rngState ^ Math.imul(hash(salt) + 29, 2246822519)) + Math.imul((s.career61?.month ?? 0) + 5, 40503)) >>> 0) || 1 } as GameState)
const need = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }
export const movementOf = (s: GameState): MovementState | undefined => s.career61?.mov
const relOf = (s: GameState, id: string) => s.career61?.crm?.rel[id] ?? 30

/* ───────── thresholds ───────── */
export interface Req { funds: number; recognition: number; need: { funds: number; recognition: number }; okFunds: boolean; okRecognition: boolean; ok: boolean }
const req = (have: number, rec: number, F: { funds: number; recognition: number }): Req => ({ funds: have, recognition: rec, need: F, okFunds: have >= F.funds, okRecognition: rec >= F.recognition, ok: have >= F.funds && rec >= F.recognition })
/** founding: the player's money only */
export const foundReq = (s: GameState): Req => req(s.career61?.funds ?? 0, s.career?.recognition ?? 0, MV.found)
/** party: player money + movement treasury */
export const partyReq = (s: GameState): Req => req((s.career61?.funds ?? 0) + (s.career61?.mov?.treasury ?? 0), s.career?.recognition ?? 0, MV.party)
/** why founding a movement is closed right now ('' = open) */
export function foundBlocked(s: GameState): string {
  const k = s.career61; const c = s.career; if (!k || !c) return 'אין קריירה פעילה'
  if (isMkNow(s)) return 'זמין רק מחוץ לכנסת'
  if (c.partyId) return 'כבר משויכים למפלגה'
  if (k.mov) return 'התנועה כבר קמה'
  const r = foundReq(s); if (!r.okFunds) return `חסרים ₪${Math.ceil(r.need.funds - r.funds)}K`; if (!r.okRecognition) return `נדרשת מוכרות ${r.need.recognition}`
  return ''
}
export const ideologyOf = (id: string) => MV.ideologies.find(x => x.id === id)
export const goalOf = (id: string) => MV.goals.find(x => x.id === id)

/* ───────── metrics ───────── */
export const sizeOf = (s: GameState, m: MovementState | undefined = movementOf(s)): number => {
  const z = MV.size; return m ? round1(m.members * z.perMember + m.branches.length * z.perBranch + m.leaders.length * z.perLeader + m.momentum * z.perMomentum + (s.career?.recognition ?? 0) * z.perRecognition) : 0
}
export function knessetChance(s: GameState, m: MovementState | undefined = movementOf(s)): number {
  const q = MV.chance; if (!m) return 0
  return Math.round(clamp(q.base + m.members * q.perMember + m.branches.length * q.perBranch + (s.career?.recognition ?? 0) * q.perRecognition + m.leaders.length * q.perLeader + m.momentum * q.perMomentum, q.min, q.max))
}
/** explainable factors of the Knesset-entry chance (points added before the min/max clamp) */
export function knessetChanceParts(s: GameState, m: MovementState | undefined = movementOf(s)): { label: string; value: number }[] {
  const q = MV.chance; if (!m) return []; const r = (x: number) => Math.round(x * 10) / 10
  return [{ label: 'בסיס', value: q.base }, { label: 'חברי תנועה', value: r(m.members * q.perMember) }, { label: 'סניפים', value: r(m.branches.length * q.perBranch) }, { label: 'הכרות הציבור', value: r((s.career?.recognition ?? 0) * q.perRecognition) }, { label: 'מנהיגים בתנועה', value: r(m.leaders.length * q.perLeader) }, { label: 'מומנטום', value: r(m.momentum * q.perMomentum) }]
}
export const chanceTone = (p: number): 'up' | 'warn' | 'down' => (p >= MV.chance.good ? 'up' : p >= MV.chance.mid ? 'warn' : 'down')
/** the poll support a party born from this movement starts with (%) */
export const partyStartPop = (s: GameState, m: MovementState | undefined = movementOf(s)): number => round1(clamp(MV.party.popBase + sizeOf(s, m) * MV.party.popPerSize, MV.party.popBase, MV.party.popMax))

export interface LeaderBonus { members: number; cash: number; followers: number; region: number; recognition: number }
export function leaderBonusOf(cat: string): Fxn { return MV.leaderBonus[cat] ?? MV.leaderBonus.default }
export const leaderBlurb = (cat: string): string => { const b = leaderBonusOf(cat); const out: string[] = []
  if (b.members) out.push(`פעילים +${b.members} בחודש`); if (b.cash) out.push(`קופה +₪${b.cash}K בחודש`); if (b.followers) out.push(`עוקבים +${b.followers}`); if (b.region) out.push('תמיכה אזורית +' + b.region); if (b.recognition) out.push(`מוכרות +${b.recognition}`)
  return out.join(' · ') }
/** contacts that may join the leadership: trust ≥ 45, not already there; allied civic/influencer/donor/local figures first */
const PRIORITY = ['union_civic', 'influencer', 'former_mk', 'security', 'academia', 'mayor', 'business', 'journalist']
export function leaderCandidates(s: GameState): Contact[] {
  const m = movementOf(s); if (!m) return []
  return contactsOf(s).filter(c => !m.leaders.includes(c.id) && relOf(s, c.id) >= MV.minTrustLeader)
    .sort((a, b) => (PRIORITY.indexOf(a.cat) + 1 || 99) - (PRIORITY.indexOf(b.cat) + 1 || 99) || relOf(s, b.id) - relOf(s, a.id) || a.id.localeCompare(b.id))
}

/* ───────── founding ───────── */
export const defaultName = (s: GameState, i = 0) => MV.names[(hash(String(s.seed ?? s.id)) + i) % MV.names.length]
export function foundMovement(s: GameState, a: { name: string; ideology: string; goals: string[] }) {
  const { k, c } = need(s); const why = foundBlocked(s); if (why) throw new GameError(why + '.', 'BLOCKED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS')
  const name = a.name.trim(); if (name.length < 2 || name.length > 30) throw new GameError('שם התנועה: 2 עד 30 תווים.', 'BAD_NAME')
  if (!ideologyOf(a.ideology)) throw new GameError('בחרו אידיאולוגיה.', 'BAD_IDEOLOGY')
  const goals = [...new Set(a.goals)].filter(g => goalOf(g)); if (!goals.length || goals.length > 3) throw new GameError('בחרו 1 עד 3 מטרות דגל.', 'BAD_GOALS')
  const F = MV.found; k.funds = Math.max(0, k.funds - F.funds)
  k.mov = { name, ideology: a.ideology, goals, founded: k.month, members: Math.round(F.startMembers + c.recognition * F.membersPerRecognition), delta: 0, treasury: F.seedTreasury, branches: [], leaders: [], momentum: F.startMomentum, used: {}, petition: {}, carry: 0 }
  k.actionsLeft -= 1
  s.news.unshift({ id: `news-mov-${k.month}`, date: s.currentDate, headline: `תנועה אזרחית חדשה: ${name}`, summary: `${c.name} הקים/ה את התנועה סביב ${goals.map(g => goalOf(g)!.he).join(', ')}.`, category: 'society', severity: 'low', partyIds: [], outlet: 'חדשות' } as GameState['news'][number])
  logEvent(s, 'player', 'career', `הוקמה התנועה האזרחית "${name}" (₪${F.funds}K)`)
}

/* ───────── leaders ───────── */
export function leaderAction(s: GameState, a: { contactId: string; op: 'add' | 'remove' }) {
  const { k } = need(s); const m = k.mov; if (!m) throw new GameError('אין תנועה.', 'NO_MOVEMENT')
  if (a.op === 'remove') { m.leaders = m.leaders.filter(x => x !== a.contactId); return }
  const ct = contactById(s, a.contactId); if (!ct || ct.status !== 'active') throw new GameError('איש קשר לא מוכר.', 'NO_TARGET')
  if (m.leaders.includes(ct.id)) throw new GameError('כבר בהנהגה.', 'DUP')
  if (m.leaders.length >= MV.maxLeaders) throw new GameError(`עד ${MV.maxLeaders} מובילים.`, 'FULL')
  if (relOf(s, ct.id) < MV.minTrustLeader) throw new GameError(`נדרש אמון ${MV.minTrustLeader}+.`, 'LOCKED')
  m.leaders.push(ct.id); logEvent(s, 'player', 'career', `${ct.name} הצטרף/ה להנהגת "${m.name}"`)
}

/* ───────── monthly actions ───────── */
export const usedThisMonth = (s: GameState, act: string) => movementOf(s)?.used[act] === s.career61?.month
export function actBlocked(s: GameState, act: MoveAct, region?: string): string {
  const k = s.career61; const m = k?.mov; if (!k || !m) return 'אין תנועה'
  if (usedThisMonth(s, act)) return 'כבר בוצע החודש'
  if (act === 'branch') { if (m.branches.length >= MV.maxBranches) return 'כל 7 האזורים פעילים'; if (m.treasury < MV.branchCost) return `חסרים ₪${Math.ceil(MV.branchCost - m.treasury)}K בקופה`; if (region && m.branches.includes(region)) return 'כבר יש סניף באזור' }
  return ''
}
export function movementAct(s: GameState, a: { act: MoveAct; region?: string; goal?: string }) {
  const { k, c } = need(s); const m = k.mov; if (!m) throw new GameError('אין תנועה.', 'NO_MOVEMENT')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS')
  const why = actBlocked(s, a.act, a.region); if (why) throw new GameError(why + '.', 'BLOCKED')
  const rng = side(s, `${a.act}|${a.region ?? ''}|${a.goal ?? ''}`); const A = MV.acts; const jit = () => rng.range(0.9, 1.1)
  const rb = (k.regionBonus ??= {})
  if (a.act === 'crowd') {
    const fl = followersOf(s, NET); const got = round1((A.crowd.base + m.members * A.crowd.perMember + fl * A.crowd.perFollower) * jit()); m.treasury = round1(m.treasury + got)
    c.recognition = round1(clamp(c.recognition + A.crowd.recognition)); m.momentum = round1(Math.min(100, m.momentum + A.crowd.momentum)); logEvent(s, 'player', 'career', `גיוס המונים ל"${m.name}": +₪${got}K לקופה`)
  } else if (a.act === 'petition') {
    const gid = a.goal && m.goals.includes(a.goal) ? a.goal : m.goals[0]; const P = A.petition; const before = m.petition[gid] ?? 0
    const got = Math.round((P.base + m.members * P.perMember + c.recognition * P.perRecognition) * jit()); const after = before + got; m.petition[gid] = after
    const crossed = P.milestones.filter(x => before < x && after >= x)
    if (crossed.length) {
      const top = crossed[crossed.length - 1]; const g = goalOf(gid)!
      c.recognition = round1(clamp(c.recognition + P.recognition * crossed.length)); s.indicators.publicTrust = clamp(round1(s.indicators.publicTrust + P.publicTrust * crossed.length))
      const headline = `עצומה בנושא ${g.he} חצתה ${top.toLocaleString('he-IL')} חתימות`
      s.news.unshift({ id: `news-mpet-${k.month}-${gid}`, date: s.currentDate, headline, summary: `העצומה של "${m.name}" הוזכרה בדיון בוועדת הכנסת.`, category: 'society', severity: 'low', partyIds: [], outlet: 'חדשות' } as GameState['news'][number])
      logEvent(s, 'player', 'career', `${headline}. הוזכרה בוועדת הכנסת: מוכרות ואמון הציבור עלו`)
    } else logEvent(s, 'player', 'career', `עצומה ב${goalOf(gid)!.he}: +${got} חתימות (${after})`)
    m.momentum = round1(Math.min(100, m.momentum + P.momentum))
  } else if (a.act === 'rally') {
    const r = REGIONS.find(x => x.id === a.region); if (!r) throw new GameError('בחרו אזור.', 'NO_TARGET'); const R = A.rally
    rb[r.id] = round1(Math.min(MV.regionCap, (rb[r.id] ?? 0) + R.region * jit())); const mem = Math.round((R.members + c.recognition * R.perRecognition) * jit()); m.members += mem; m.delta += mem
    c.recognition = round1(clamp(c.recognition + R.recognition)); m.momentum = round1(Math.min(100, m.momentum + R.momentum)); logEvent(s, 'player', 'career', `כנס שטח ב${r.name}: פעילים +${mem}, תמיכה אזורית עלתה`)
  } else {
    const r = REGIONS.find(x => x.id === a.region); if (!r) throw new GameError('בחרו אזור.', 'NO_TARGET'); const B = A.branch
    m.treasury = round1(m.treasury - MV.branchCost); m.branches.push(r.id); m.members += B.members; m.delta += B.members
    rb[r.id] = round1(Math.min(MV.regionCap, (rb[r.id] ?? 0) + B.region)); c.recognition = round1(clamp(c.recognition + B.recognition)); m.momentum = round1(Math.min(100, m.momentum + B.momentum)); logEvent(s, 'player', 'career', `נפתח סניף ב${r.name} (₪${MV.branchCost}K)`)
  }
  m.used[a.act] = k.month; k.actionsLeft -= 1
}

/* ───────── monthly turn ───────── */
export function movementMonth(s: GameState): MovementSummary | undefined {
  const k = s.career61; const c = s.career; const m = k?.mov; if (!k || !c || !m) return
  const Q = MV.monthly; const rng = side(s, 'month'); const rb = (k.regionBonus ??= {})
  let allies = 0; for (const ct of contactsOf(s)) if (ct.cat === 'union_civic' && allyTier(relOf(s, ct.id)) > 0) allies += 1
  let members = (Q.base + m.branches.length * Q.perBranch + m.leaders.length * Q.perLeader + allies * Q.perAlly + c.recognition * Q.perRecognition + m.momentum * Q.perMomentum) * rng.range(1 - Q.jitter, 1 + Q.jitter)
  let cash = m.members * Q.donorPerMember + allies * Q.allyCash; let followers = 0; let region = 0; let rec = m.momentum >= Q.recognitionAtMomentum ? Q.recognitionGain : 0
  for (const id of m.leaders) {
    const ct = contactById(s, id); if (!ct) continue; const b = leaderBonusOf(ct.cat)
    members += b.members ?? 0; cash += b.cash ?? 0; followers += b.followers ?? 0; rec += b.recognition ?? 0
    if (b.region && ct.regionId) { rb[ct.regionId] = round1(Math.min(MV.regionCap, (rb[ct.regionId] ?? 0) + b.region)); region += b.region }
  }
  for (const r of m.branches) { rb[r] = round1(Math.min(MV.regionCap, (rb[r] ?? 0) + Q.branchRegion)); region += Q.branchRegion }
  const gain = Math.round(members); m.members += gain; m.delta = gain
  const total = m.carry + cash; m.treasury = round1(m.treasury + Math.floor(total * 10) / 10); m.carry = Math.round((total - Math.floor(total * 10) / 10) * 1000) / 1000
  if (followers) { const soc = (k.social ??= { gained: {}, last: {}, visits: {} }); soc.gained[NET] = (soc.gained[NET] ?? 0) + followers }
  if (rec) c.recognition = round1(clamp(c.recognition + rec))
  const used = MOVE_ACTS.filter(x => m.used[x] === k.month).length
  m.momentum = round1(clamp(m.momentum * Q.momentumDecay + used * Q.momentumPerAct, 0, 100))
  const sum: MovementSummary = { month: k.month, members: gain, cash: round1(cash), followers, region: round1(region), recognition: round1(rec) }
  m.last = sum; logEvent(s, 'ai', 'career', `התנועה "${m.name}": פעילים +${gain}, קופה +₪${sum.cash}K`)
  return sum
}
export function movementSummaryLines(m: MovementSummary): string[] {
  const out = [`פעילים וחברים +${m.members}`, `קופת התנועה +₪${m.cash}K`]
  if (m.followers) out.push(`עוקבים +${m.followers}`); if (m.region) out.push(`תמיכה אזורית +${m.region}`); if (m.recognition) out.push(`מוכרות +${m.recognition}`)
  return out
}

/* ───────── exits ───────── */
/** Path A: movement (or, outside the Knesset, a bare player) becomes a party. ₪120K total money, recognition ≥ 55. */
export function movementToParty(s: GameState, a: { name?: string }) {
  const { k, c } = need(s); const m = k.mov
  if (isMkNow(s)) throw new GameError('זמין רק מחוץ לכנסת.', 'BLOCKED'); if (c.partyId) throw new GameError('כבר משויכים למפלגה.', 'BLOCKED')
  const r = partyReq(s); if (!r.okFunds) throw new GameError(`חסרים ₪${Math.ceil(r.need.funds - r.funds)}K.`, 'BLOCKED'); if (!r.okRecognition) throw new GameError(`נדרשת מוכרות ${r.need.recognition}.`, 'BLOCKED')
  let name = (a.name?.trim() || m?.name || `מפלגת ${c.name}`).slice(0, 30); const base = name; let i = 2; while (s.parties.some(p => p.hebrewName === name || p.shortName === name)) name = `${base} ${i++}`
  const treasury = m?.treasury ?? 0; const fromTreasury = Math.min(treasury, MV.party.funds); k.funds = Math.max(0, k.funds + treasury - MV.party.funds); void fromTreasury
  let pol = s.politicians.find(p => p.id === c.personId); if (!pol) pol = createPolitician(s, { name: c.name, partyId: null, position: 'יו"ר מפלגה חדשה' })
  pol.autonomy = 'player'; pol.position = 'יו"ר מפלגה חדשה'
  const np = createParty(s, { name, color: '#a855f7', kind: 'list', coalition: 'opposition', ideology: m ? ideologyOf(m.ideology)?.he : undefined })
  if (m) np.spectrum = ideologyOf(m.ideology)?.spectrum ?? np.spectrum
  np.leaderId = pol.id; pol.partyId = np.id; np.popularity = partyStartPop(s, m); np.ambition = 80
  c.personId = pol.id; c.partyId = np.id; setStage(s, '1.4', `הוקמה ${np.hebrewName}`); c.tier = 1; k.founded = true
  if (m) { k.camp ??= { power: 0, rallies: 0, ultimatums: 0, listProgress: 0 }; k.camp.power = round1(Math.min(100, k.camp.power + m.members * MV.party.campPerMember)) }
  normalizePopularity(s); delete k.mov
  s.news.unshift({ id: `news-mparty-${k.month}`, date: s.currentDate, headline: `${np.hebrewName}: התנועה האזרחית הופכת למפלגה`, summary: `${c.name} מוביל/ה מפלגה חדשה עם תמיכה התחלתית של ${np.popularity}%.`, category: 'politics', severity: 'low', partyIds: [np.id], outlet: 'חדשות' } as GameState['news'][number])
  logEvent(s, 'player', 'career', `${np.hebrewName} הוקמה (₪${MV.party.funds}K, תמיכה התחלתית ${np.popularity}%)`)
}

export interface Offer { partyId: string; name: string; color: string; seats: number; compat: number; slot: number; lo: number; hi: number; real: 'up' | 'warn' | 'down' }
/** Path B: the compatible Knesset parties and the list slot each would reserve, from the movement's size */
export function offers(s: GameState): Offer[] {
  const m = movementOf(s); if (!m) return []; const spec = ideologyOf(m.ideology)?.spectrum ?? 50; const z = MV.slot; const size = sizeOf(s, m)
  return s.parties.filter(p => p.seats > 0 && p.kind !== 'faction').map(p => {
    const compat = clamp(1 - Math.abs(p.spectrum - spec) / z.compatSpan, 0, 1)
    const slot = Math.round(clamp(z.base - z.perSize * size + (1 - compat) * z.compatPenalty, z.min, z.max))
    const lo = Math.max(z.min, slot - z.halfRange); const hi = Math.min(z.max, slot + z.halfRange)
    return { partyId: p.id, name: p.hebrewName, color: p.color, seats: p.seats, compat: Math.round(compat * 100), slot, lo, hi, real: (slot <= p.seats * 0.8 ? 'up' : slot <= p.seats * 1.1 ? 'warn' : 'down') as Offer['real'] }
  }).filter(o => o.compat > 0).sort((a, b) => b.compat - a.compat || a.slot - b.slot)
}
export function movementJoin(s: GameState, a: { partyId: string }) {
  const { k, c } = need(s); const m = k.mov; if (!m) throw new GameError('אין תנועה.', 'NO_MOVEMENT')
  if (isMkNow(s) || c.partyId) throw new GameError('כבר משויכים למפלגה.', 'BLOCKED')
  const o = offers(s).find(x => x.partyId === a.partyId); if (!o) throw new GameError('המפלגה אינה מתאימה להצטרפות.', 'BAD_PARTY')
  const party = s.parties.find(p => p.id === o.partyId)!; const size = sizeOf(s, m); const J = MV.join
  const pol = createPolitician(s, { name: c.name, partyId: party.id, position: 'פעיל/ת מפלגה' }); pol.autonomy = 'player'; pol.loyalty = 70; c.personId = pol.id; c.partyId = party.id
  c.influence = round1(clamp(c.influence + Math.min(J.statCap, size * J.influencePerSize))); c.closeness = round1(clamp(c.closeness + Math.min(J.statCap, size * J.closenessPerSize)))
  c.councilSeat = true; c.listOffer = true; setStage(s, '1.5', `שריון מקום ${o.slot} ברשימת ${party.hebrewName}`)
  k.camp ??= { power: 0, rallies: 0, ultimatums: 0, listProgress: 0 }; k.camp.power = round1(Math.min(100, k.camp.power + m.members * MV.party.campPerMember))
  k.funds += Math.floor(m.treasury); k.reserved = { partyId: party.id, slot: o.slot }; delete k.mov
  s.news.unshift({ id: `news-mjoin-${k.month}`, date: s.currentDate, headline: `תנועה אזרחית מצטרפת ל${party.hebrewName}`, summary: `${c.name} קיבל/ה שריון משוער במקום ${o.slot} ברשימה.`, category: 'politics', severity: 'low', partyIds: [party.id], outlet: 'חדשות' } as GameState['news'][number])
  logEvent(s, 'player', 'career', `התנועה הצטרפה ל${party.hebrewName}: שריון במקום ${o.slot} ברשימה`)
}
/** the better (smaller) of a computed list slot and the slot reserved for the player in that party */
export const reservedSlot = (s: GameState, partyId: string, slot: number): number => { const r = s.career61?.reserved; return r && r.partyId === partyId ? Math.min(slot, r.slot) : slot }
