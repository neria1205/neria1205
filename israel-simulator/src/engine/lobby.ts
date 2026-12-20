import type { GameState, BillTopic } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/lobbies.json'
import spRaw from '../../config/special61.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { trustOf } from './career61'

/** Phase 63-B: cross-party lobbies. A lobby is a group of MKs from many parties around one topic; its members tend to back a bill on that topic, even against their party line. */
export const LOB = cfgRaw as unknown as {
  initialSize: number; maxJoined: number; recruitNeed: number; recruitFailChance: number; recruitTrust: number; flipShare: number; meetBonus: number; monthlyTrust: number; againstLineTrust: number
  lobbies: { id: string; name: string; icon: string; topic: BillTopic; blurb: string }[]
}
export const SP = spRaw as unknown as {
  recommend: Record<string, string[]>
  topics: { id: string; label: string; topic: BillTopic }[]
  lobby: { influenceMin: number; size: number; extraParties: number; flipBonus: number; coChairFlipBonus: number; monthlyInfluence: number; conveneCooldown: number; conveneTrust: number; conveneRecognition: number; conveneReputation: number; nameMax: number }
  committee: { influenceMin: number; influenceCost: number; maxSpecial: number; nameMax: number; size: number; demandRep: number
    odds: { base: number; coalition: number; perMkWith: number; perInfluence: number; fastPenalty: number; oversightBonus: number; min: number; max: number }
    perks: { accelerateMult: number; accelerateLimit: number; buryMonths: number; buryRepHit: number; buryCoalitionHit: number; emergencyCooldown: number; emergencyRecognition: number; emergencyReputation: number; emergencyTrust: number } }
}
/** a lobby the player founded (additive optional state: older saves have none) */
export interface CustomLobby { id: string; name: string; topic: BillTopic; topicId: string; topicLabel: string; coChairId?: string; month: number; lastConvene?: number }
export interface LobbyState { joined: string[]; members: Record<string, string[]>; custom?: CustomLobby[] }
export interface LobbyDef { id: string; name: string; icon?: string; topic: BillTopic; blurb?: string; custom?: CustomLobby }
const hash = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0) / 4294967296 }
export const lobbyOf = (id: string) => LOB.lobbies.find(l => l.id === id)
export const customLobbies = (s: GameState) => s.career61?.lobby?.custom ?? []
export const lobbyDef = (s: GameState, id: string): LobbyDef | undefined => { const c = customLobbies(s).find(x => x.id === id); return c ? { id: c.id, name: c.name, topic: c.topic, custom: c } : lobbyOf(id) }
/** extra "for" share a founded lobby gives on top of the standard one */
export const lobbyFlip = (s: GameState, id: string) => { const c = customLobbies(s).find(x => x.id === id); return LOB.flipShare + (c ? SP.lobby.flipBonus + (c.coChairId ? SP.lobby.coChairFlipBonus : 0) : 0) }

/** members are fixed lazily and deterministically: the MKs with the lowest hash for this lobby (no random state used) */
export function lobbyMembers(s: GameState, id: string): string[] {
  const k = s.career61; if (!k) return []
  const st = k.lobby ?? (k.lobby = { joined: [], members: {} })
  if (!st.members[id]) {
    const cu = st.custom?.find(x => x.id === id)
    const ranked = s.members.filter(m => m.status === 'active' && m.id !== s.career?.personId).map(m => ({ id: m.id, h: hash(m.id + id) })).sort((a, b) => a.h - b.h || a.id.localeCompare(b.id))
    st.members[id] = (cu ? [...(cu.coChairId ? [cu.coChairId] : []), ...ranked.map(x => x.id).filter(x => x !== cu.coChairId)].slice(0, SP.lobby.size) : ranked.slice(0, LOB.initialSize).map(x => x.id))
  }
  return st.members[id]
}
export const isJoined = (s: GameState, id: string) => !!s.career61?.lobby?.joined.includes(id)

export function lobbyAction(s: GameState, a: { lobbyId: string; act: 'join' | 'leave' | 'recruit'; memberId?: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const l = lobbyDef(s, a.lobbyId); if (!l) throw new GameError('שדולה לא מוכרת.', 'NO_TARGET')
  const st = k.lobby ?? (k.lobby = { joined: [], members: {} }); lobbyMembers(s, l.id)
  if (a.act === 'leave') { if (l.custom) throw new GameError('שדולה שהקמתם נשארת שלכם.', 'OWN_LOBBY'); st.joined = st.joined.filter(x => x !== l.id); logEvent(s, 'player', 'lobby', `עזבת את ${l.name}`); return }
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (a.act === 'join') {
    if (st.joined.includes(l.id)) throw new GameError('כבר חברים בשדולה.', 'ALREADY')
    if (st.joined.length >= LOB.maxJoined) throw new GameError(`אפשר להיות בעד ${LOB.maxJoined} שדולות. עזבו אחת קודם.`, 'FULL')
    if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק ח"כ מכהן מצטרף לשדולה.', 'NOT_MK')
    st.joined.push(l.id); k.actionsLeft -= 1; logEvent(s, 'player', 'lobby', `הצטרפת ל${l.name}`); return
  }
  if (!st.joined.includes(l.id)) throw new GameError('צריך להיות חברים בשדולה כדי לגייס אליה.', 'NOT_MEMBER')
  const m = s.members.find(x => x.id === a.memberId && x.status === 'active' && x.id !== c.personId); if (!m) throw new GameError('בחרו חבר/ת כנסת.', 'NO_TARGET')
  const list = st.members[l.id]; if (list.includes(m.id)) throw new GameError('כבר בשדולה.', 'ALREADY')
  const trust = trustOf(s, m.id); const rng = new Rng(s)
  k.actionsLeft -= 1
  if (trust >= LOB.recruitNeed || !rng.chance(LOB.recruitFailChance)) { list.push(m.id); k.trust[m.id] = Math.min(100, trust + LOB.recruitTrust); logEvent(s, 'player', 'lobby', `${m.fullName} הצטרף/ה ל${l.name}`) }
  else logEvent(s, 'player', 'lobby', `${m.fullName} סירב/ה להצטרף ל${l.name}`)
}

/** the vote: lobby members of a topic lobby the player belongs to lean toward the player's bill on that topic (a share of them, by a fixed per-member hash) */
export function applyLobbyToTally(s: GameState, bill: { id: string; topic: BillTopic; author?: string }, members: { memberId: string; vote: 'for' | 'against' | 'abstain'; breaksLine: boolean; reason: string }[], byParty: { partyId: string; for: number; against: number; abstain: number }[]) {
  const st = s.career61?.lobby; if (!st || bill.author !== 'player') return
  for (const id of st.joined) {
    const l = lobbyDef(s, id); if (!l || l.topic !== bill.topic) continue
    const share = lobbyFlip(s, id)
    for (const mid of st.members[id] ?? []) {
      const mv = members.find(x => x.memberId === mid); if (!mv || mv.vote === 'for' || hash(mid + bill.id) >= share) continue
      const party = s.members.find(m => m.id === mid)?.currentPartyId; const bp = byParty.find(b => b.partyId === party); if (!bp) continue
      bp[mv.vote] -= 1; bp.for += 1; mv.vote = 'for'; mv.breaksLine = true; mv.reason = `חבר/ה ב${l.name}`
    }
  }
}
/** meetings: a shared lobby on the bill's topic helps */
export function lobbyMeetBonus(s: GameState, memberId: string, topic?: BillTopic): number {
  const st = s.career61?.lobby; if (!st || !topic) return 0
  return st.joined.some(id => lobbyDef(s, id)?.topic === topic && st.members[id]?.includes(memberId)) ? LOB.meetBonus : 0
}
export function lobbyMonth(s: GameState) {
  const k = s.career61; const st = k?.lobby; if (!k || !st) return
  for (const id of st.joined) for (const mid of st.members[id] ?? []) if (k.trust[mid] !== undefined) k.trust[mid] = Math.min(100, k.trust[mid] + LOB.monthlyTrust)
  if (s.career) s.career.influence = Math.min(100, s.career.influence + (st.custom?.length ?? 0) * SP.lobby.monthlyInfluence)
}

const needMk = (s: GameState) => {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק ח"כ מכהן מקים שדולה.', 'NOT_MK')
  return { k, c }
}
/** 1 action: found a lobby on a topic (takes one of the joined slots; needs influence) */
export function foundLobby(s: GameState, a: { topicId: string; name: string; coChairId?: string }) {
  const { k, c } = needMk(s); const T = SP.topics.find(x => x.id === a.topicId); if (!T) throw new GameError('נושא לא מוכר.', 'BAD_TOPIC')
  const name = a.name.trim().slice(0, SP.lobby.nameMax); if (name.length < 3) throw new GameError('שם השדולה קצר מדי.', 'BAD_NAME')
  const st = k.lobby ?? (k.lobby = { joined: [], members: {} }); st.custom ??= []
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (c.influence < SP.lobby.influenceMin) throw new GameError(`צריך השפעה של ${SP.lobby.influenceMin} לפחות להקמת שדולה.`, 'LOW_INFLUENCE')
  if (st.joined.length >= LOB.maxJoined) throw new GameError(`אפשר להיות בעד ${LOB.maxJoined} שדולות. עזבו אחת קודם.`, 'FULL')
  if (st.custom.some(x => x.name === name)) throw new GameError('כבר הקמתם שדולה בשם הזה.', 'DUP')
  let coChairId: string | undefined
  if (a.coChairId) {
    const m = s.members.find(x => x.id === a.coChairId && x.status === 'active'); if (!m || m.id === c.personId || m.currentPartyId === c.partyId) throw new GameError('שותף/ה לראשות חייב/ת להיות ח"כ ממפלגה אחרת.', 'BAD_COCHAIR')
    coChairId = m.id
  }
  const id = `lc-${k.month}-${st.custom.length + 1}`
  st.custom.unshift({ id, name, topic: T.topic, topicId: T.id, topicLabel: T.label, coChairId, month: k.month })
  st.joined.push(id); k.actionsLeft -= 1; lobbyMembers(s, id)
  logEvent(s, 'player', 'lobby', `הקמת את ${name}${coChairId ? ' בשיתוף ח"כ ממפלגה אחרת' : ''}`)
}
/** 1 action, once per few months: a lobby conference that real outlets cover */
export function conveneLobby(s: GameState, lobbyId: string, outletName: string) {
  const { k, c } = needMk(s); const cu = k.lobby?.custom?.find(x => x.id === lobbyId); if (!cu) throw new GameError('זו לא שדולה שהקמתם.', 'NOT_OWN')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (cu.lastConvene !== undefined && k.month - cu.lastConvene < SP.lobby.conveneCooldown) throw new GameError(`אפשר לכנס כנס שדולה פעם ב-${SP.lobby.conveneCooldown} חודשים.`, 'COOLDOWN')
  cu.lastConvene = k.month; k.actionsLeft -= 1
  for (const mid of lobbyMembers(s, lobbyId)) k.trust[mid] = Math.min(100, (k.trust[mid] ?? trustOf(s, mid)) + SP.lobby.conveneTrust)
  c.recognition = Math.min(100, c.recognition + SP.lobby.conveneRecognition); c.reputation = Math.min(100, c.reputation + SP.lobby.conveneReputation)
  logEvent(s, 'player', 'lobby', `כנס ${cu.name} סוקר ב${outletName}`)
}
