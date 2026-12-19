import type { GameState } from '../types'
import { NETS, SOC } from './social'
import { openBills } from './parliament'

/** Phase 66: the "ברשת" feed. Deterministic satirical posts by other MKs and outlets about recent bills, polls and headlines. Display only, never changes state. */
export interface NetPost { id: string; net: string; icon: string; who: string; party: string; when: string; likes: number; text: string }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const OUTLETS = ['חדשות הלילה', 'הפודקאסט הפוליטי', 'ערוץ השעה', 'הבוקר הציבורי']

export function netFeed(g: GameState, count = 5): NetPost[] {
  const k = g.career61; const month = k?.month ?? 0; const seed = `${g.id}|${g.currentDate}|${month}`
  const mks = g.members.filter(m => m.status === 'active' && m.id !== g.career?.personId).sort((a, b) => hash(seed + a.id) - hash(seed + b.id))
  const bills = openBills(g).length ? openBills(g) : g.bills.slice(-3)
  const top = [...g.parties].filter(p => p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  const head = g.news[0]?.headline
  const when = g.currentDate.slice(0, 7).split('-').reverse().join('/')
  const posts: NetPost[] = []
  for (let i = 0; i < Math.min(count, mks.length); i++) {
    const m = mks[i]; const h = hash(seed + m.id + i); const b = bills.length ? bills[h % bills.length] : undefined
    const party = g.parties.find(p => p.id === m.currentPartyId)?.hebrewName ?? ''
    const opts: string[] = []
    if (b) opts.push(`על "${b.title}": נשמע מצוין, נשאר לברר מי משלם. נבדוק בוועדה.`, `"${b.title}" בדרך למליאה. מבטיחים לקרוא את הנוסח עד ההצבעה. כמעט.`)
    if (top) opts.push(`סקר חדש: ${top.hebrewName} מובילה. סקרים הם כמו מזג אוויר: כולם מתווכחים, אף אחד לא לוקח מטרייה.`)
    if (head) opts.push(`כותרת היום: "${head}". התגובה שלנו: ניפגש ונדבר.`)
    opts.push('עוד יום בכנסת, עוד קפה. מי שלא הצביע, שיצביע.')
    const outlet = i % 3 === 2
    const net = NETS[h % NETS.length]
    posts.push({ id: `${seed}-${i}`, net, icon: SOC.networks[net].icon, who: outlet ? OUTLETS[h % OUTLETS.length] : m.fullName, party: outlet ? 'כלי תקשורת בדיוני' : party, when, likes: 40 + (h % 9000), text: opts[h % opts.length] })
  }
  return posts
}
