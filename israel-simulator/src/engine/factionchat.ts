import type { GameState } from '../types'
import { pollPoint } from './campaign'

/** Phase 67: "קבוצת הסיעה". Derived, display-only thread: party colleagues react to the player's votes, bills, posts and the poll. Never mutates state. */
export interface ChatMsg { key: string; who: string; text: string; tone: 'ok' | 'warn' | 'info' }
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }

export function factionChat(g: GameState): ChatMsg[] {
  const k = g.career61; const c = g.career; if (!k || !c?.partyId) return []
  const mates = g.members.filter(m => (m.status === 'active' || m.status === 'candidate') && m.currentPartyId === c.partyId && m.id !== c.personId)
  if (!mates.length) return []
  const who = (key: string) => mates[hash(`${g.id}|${key}`) % mates.length].fullName
  const out: ChatMsg[] = []
  for (const v of k.voteLog.slice(0, 3).reverse()) {
    const word = v.vote === 'for' ? 'בעד' : v.vote === 'against' ? 'נגד' : 'נמנע/ת'
    out.push({ key: `vote:${v.billId}:${v.date}`, who: who(`v${v.billId}`), tone: v.declared ? 'warn' : 'ok', text: v.declared ? `ראיתי שהצבעת ${word} על "${v.title}". לא בדיוק הקו, אבל נדבר.` : `הצבעה טובה על "${v.title}". כל הסיעה יחד.` })
  }
  for (const b of g.bills.filter(x => x.author === 'player').slice(-2)) out.push({ key: `bill:${b.id}:${b.stage}:${b.votes.length}`, who: who(`b${b.id}`), tone: b.stage === 'failed' ? 'warn' : 'ok', text: b.stage === 'passed' ? `מזל טוב על "${b.title}"! עבר.` : b.stage === 'failed' ? `"${b.title}" נפל. אל תתייאשו, מגישים שוב.` : `מה קורה עם "${b.title}"? צריך לספור קולות.` })
  const post = k.posts?.[0]; if (post) out.push({ key: `post:${post.month}:${post.likes}`, who: who(`p${post.month}`), tone: 'info', text: `ראיתי את הפוסט שלך, ${post.likes} לייקים. רק שלא יתחיל סערה.` })
  try {
    const seats = pollPoint(g).seats; const mine = seats[c.partyId] ?? 0
    const rank = 1 + Object.entries(seats).filter(([id, n]) => id !== c.partyId && n > mine).length
    out.push({ key: `poll:${k.month}:${mine}:${rank}`, who: who(`pl${k.month}`), tone: rank <= 3 ? 'ok' : 'warn', text: `סקר אחרון: ${mine} מנדטים, מקום ${rank}. ${rank <= 3 ? 'ממשיכים ככה.' : 'צריך לעבוד חזק יותר.'}` })
  } catch { /* poll unavailable: skip */ }
  if (!out.length) out.push({ key: 'hello', who: who('hello'), tone: 'info', text: 'ברוכים הבאים לקבוצה. הצבעות, חוקים ופוסטים שלך יופיעו כאן עם תגובות.' })
  return out.slice(-7)
}
