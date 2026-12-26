import type { GameState } from '../types'
import { NETS, SOC } from './social'
import { openBills } from './parliament'

/** Phase 66: the "ברשת" feed. Deterministic satirical posts by other MKs and outlets about recent bills, polls and headlines. Display only, never changes state. */
export interface NetPost { id: string; net: string; icon: string; who: string; party: string; when: string; likes: number; replies: number; text: string; color: string; handle: string }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const OUTLETS = ['חדשות 12', 'ynet', 'חדשות 13', 'כאן 11']

export function netFeed(g: GameState, count = 5): NetPost[] {
  const k = g.career61; const month = k?.month ?? 0; const seed = `${g.id}|${g.currentDate}|${month}`
  const mks = g.members.filter(m => m.status === 'active' && m.id !== g.career?.personId).sort((a, b) => hash(seed + a.id) - hash(seed + b.id))
  const bills = openBills(g).length ? openBills(g) : g.bills.slice(-3)
  const top = [...g.parties].filter(p => p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  const head = g.news[0]?.headline
  const when = g.currentDate.slice(0, 7).split('-').reverse().join('/')
  const posts: NetPost[] = []
  const used = new Set<string>()
  const roleOf = (id: string) => { if (g.government.primeMinisterId === id) return 'pm'; if (g.government.ministries.some(x => x.ministerId === id)) return 'minister'; if (g.committees.some(c => c.chairId === id)) return 'chair'; return 'mk' }
  for (let i = 0; i < Math.min(count, mks.length); i++) {
    const m = mks[i]; const h = hash(seed + m.id + i); const b = bills.length ? bills[h % bills.length] : undefined
    const pa = g.parties.find(p => p.id === m.currentPartyId); const party = pa?.hebrewName ?? ''
    const inCo = !!pa && g.government.coalitionPartyIds.includes(pa.id); const role = roleOf(m.id)
    const cm = g.committees.find(c => c.chairId === m.id)
    const opts: string[] = []
    if (b) opts.push(inCo ? `על "${b.title}": הקואליציה מאחורי ההצעה. נשאר רק לספור ידיים במליאה.` : `על "${b.title}": האופוזיציה תבדוק כל סעיף. מי משלם על זה?`, `"${b.title}" בדרך למליאה. מבטיחים לקרוא את הנוסח עד ההצבעה. כמעט.`, `שאלה פשוטה על "${b.title}": מה קורה אחרי שהחוק עובר? נשמח לתשובה בוועדה.`)
    if (top) opts.push(`סקר חדש: ${top.hebrewName} מובילה. סקרים הם כמו מזג אוויר: כולם מתווכחים, אף אחד לא לוקח מטרייה.`)
    if (head) opts.push(`כותרת היום: "${head}". התגובה שלנו: ניפגש ונדבר.`)
    if (role === 'pm') opts.push('ישיבת ממשלה ארוכה, החלטות קצרות. עובדים בשביל כולם.')
    if (role === 'minister') opts.push('יום עבודה במשרד: תקציב, ישיבות וטלפונים. התוצאות יגיעו.')
    if (cm) opts.push(`${cm.name}: סדר יום עמוס השבוע. מזמינים את הציבור להקשיב לדיונים.`)
    opts.push(inCo ? 'מהקואליציה: ממשיכים לעבוד ולא מתפתים לכותרות.' : 'מהאופוזיציה: מי שלא מביא תשובות, מקבל שאלות.', `פגישה עם פעילים ב${['צפון', 'דרום', 'מרכז', 'ירושלים', 'חיפה'][h % 5]}. שומעים, לא רק מדברים.`, 'שבוע בכנסת: ועדות בבוקר, מליאה בערב, ובינתיים גם קצת שינה.')
    const start = h % opts.length; let text = opts[start]
    for (let j = 0; j < opts.length; j++) { const o = opts[(start + j) % opts.length]; if (!used.has(o)) { text = o; break } }
    used.add(text)
    const outlet = i % 3 === 2 && !used.has('o:' + i)
    const net = NETS[h % NETS.length]
    posts.push({ id: `${seed}-${i}`, net, icon: SOC.networks[net].icon, who: outlet ? OUTLETS[h % OUTLETS.length] : m.fullName, party: outlet ? 'כלי תקשורת' : party, when, likes: 40 + (h % 9000), replies: 5 + (h % 400), text: outlet && head ? `מבזק: ${head}` : text, color: outlet ? '#38bdf8' : (pa?.color ?? '#64748b'), handle: `@${(outlet ? OUTLETS[h % OUTLETS.length] : (pa?.shortName ?? 'mk')).replace(/\s/g, '').toLowerCase().slice(0, 12)}` })
  }
  return posts
}
