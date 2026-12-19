import type { GameState, Politician } from '../types'
import { GameError } from '../types'
import { clone } from '../utils/misc'
import { createParty as createListParty, mergeParties, partyMembers, splitParty, syncSeats, moveMember } from './members'
import { dissolveKnesset } from './commands'
import {
  appointMinisterDirect, appointPmDirect, cancelElections, createCrisis, createPartyDirect, createScandal, dissolvePartyDirect, formGovernmentDirect,
  internationalDevelopment, replaceAllMinisters, setElectionIn, setLeaderDirect, setPartyCoalitionDirect, setPartyPopularity, setPartySeats, setPublicSupport,
  setThreshold, shiftTime, startElectionsNow,
} from './omni'

/**
 * Hebrew natural-language command interpreter for the Omnipotent Command Center (deterministic, offline).
 * It never decides whether the player is "allowed" – it only resolves WHAT was asked. Ambiguity → a short question.
 * Every planned command is executed on a draft; the UI shows a preview (dry run on a clone) and asks to confirm.
 */
export interface PlannedCommand { label: string; major: boolean; run: (s: GameState) => string }
export interface ParseResult { commands: PlannedCommand[]; clarify?: string; unrecognised: string[] }

const norm = (t: string) => t.replace(/[״"”“'׳’`!?]/g, '').replace(/[֑-ׇ]/g, '').replace(/[–—-]/g, ' ').replace(/\s+/g, ' ').trim()
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const PREFIX = '[הלבמוכש]{0,2}'
const re = (name: string) => new RegExp(`(^|[\\s,(])(${PREFIX})(${esc(name)})(?=$|[\\s,.)])`)

interface Hit<T> { item: T; idx: number }
/** Parties mentioned in the text, in order of appearance (longest names win overlaps). */
export function findParties(s: GameState, text: string): Hit<GameState['parties'][number]>[] {
  const t = norm(text); const taken: [number, number][] = []; const out: Hit<GameState['parties'][number]>[] = []
  const cands = s.parties.flatMap(p => [...new Set([p.hebrewName, p.shortName, p.name].map(norm).filter(n => n.length >= 2))].map(n => ({ p, n }))).sort((a, b) => b.n.length - a.n.length)
  for (const c of cands) {
    const m = re(c.n).exec(t); if (!m) continue
    const start = m.index + m[1].length + m[2].length; const end = start + c.n.length
    if (taken.some(([a, b]) => start < b && end > a) || out.some(o => o.item.id === c.p.id)) continue
    taken.push([start, end]); out.push({ item: c.p, idx: start })
  }
  return out.sort((a, b) => a.idx - b.idx)
}

/** People mentioned (full name, or a unique surname). `ambiguous` lists candidates when a surname matches several. */
export function findPersons(s: GameState, text: string): { hits: Hit<Politician>[]; ambiguous: { word: string; options: Politician[] }[] } {
  const t = norm(text); const hits: Hit<Politician>[] = []; const ambiguous: { word: string; options: Politician[] }[] = []
  const used = new Set<string>(); const taken: [number, number][] = []
  const byLen = [...s.politicians].sort((a, b) => b.name.length - a.name.length)
  for (const p of byLen) {
    const n = norm(p.name); const m = re(n).exec(t); if (!m) continue
    const start = m.index + m[1].length + m[2].length
    if (taken.some(([a, b]) => start < b && start + n.length > a)) continue
    taken.push([start, start + n.length]); used.add(p.id); hits.push({ item: p, idx: start })
  }
  // surnames
  const surMap = new Map<string, Politician[]>()
  for (const p of s.politicians) { const w = norm(p.name).split(' '); const sur = w[w.length - 1]; if (sur.length >= 4) surMap.set(sur, [...(surMap.get(sur) ?? []), p]) }
  for (const [sur, list] of surMap) {
    const m = re(sur).exec(t); if (!m) continue
    const start = m.index + m[1].length + m[2].length
    if (taken.some(([a, b]) => start < b && start + sur.length > a)) continue
    taken.push([start, start + sur.length])
    // a surname that is also a party name word is not a person reference
    if (list.length === 1) { if (!used.has(list[0].id)) { used.add(list[0].id); hits.push({ item: list[0], idx: start }) } }
    else {
      const members = list.filter(p => s.members.some(x => x.id === p.id && x.status === 'active'))
      if (members.length === 1) hits.push({ item: members[0], idx: start }); else ambiguous.push({ word: sur, options: list })
    }
  }
  return { hits: hits.sort((a, b) => a.idx - b.idx), ambiguous }
}

const num = (t: string): number | null => { const m = /(\d+(?:\.\d+)?)/.exec(t); return m ? parseFloat(m[1]) : null }
const HEB_NUM: Record<string, number> = { אחד: 1, אחת: 1, שני: 2, שתי: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, חמש: 5, שישה: 6, שש: 6, שבעה: 7, שבע: 7, שמונה: 8, תשעה: 9, תשע: 9, עשרה: 10, עשר: 10, עשרים: 20, שלושים: 30 }
const amount = (t: string): number | null => { const n = num(t); if (n !== null) return n; for (const [w, v] of Object.entries(HEB_NUM)) if (new RegExp(`(^|\\s)[ב]?${w}(\\s|$)`).test(t)) return v; return null }

const roleName = (s: GameState, text: string): string | null => {
  const t = norm(text)
  if (/ראש הממשלה|ראש ממשלה|רהמ/.test(t)) return s.politicians.find(p => p.id === s.government.primeMinisterId)?.name ?? null
  const m = /שר (?:ה)?(\S+)/.exec(t)
  if (m) { const min = s.government.ministries.find(x => x.active && norm(x.name).includes(m[1])); const who = s.politicians.find(p => p.id === min?.ministerId); if (who) return who.name }
  return null
}
const resolveSide = (s: GameState, side: string): string | null => roleName(s, side) ?? findPersons(s, side).hits[0]?.item.name ?? findParties(s, side)[0]?.item.hebrewName ?? null

const findMinistry = (s: GameState, text: string) => {
  const t = norm(text)
  return [...s.government.ministries].filter(m => m.active).sort((a, b) => b.name.length - a.name.length).find(m => {
    const n = norm(m.name).replace(/^משרד /, ''); return n.length >= 3 && re(n).test(t) || t.includes('שר ' + n) || t.includes('שרת ' + n) || t.includes('שר ה' + n)
  })
}

function parseStatement(s: GameState, raw: string): { cmds: PlannedCommand[]; clarify?: string } | null {
  const t = norm(raw); if (!t) return null
  const parties = findParties(s, t).map(h => h.item); const { hits, ambiguous } = findPersons(s, t); const persons = hits.map(h => h.item)
  const ask = (q: string) => ({ cmds: [], clarify: q })
  const need = <T>(arr: T[], q: string) => (arr.length ? null : ask(q))
  const amb = ambiguous[0]
  if (amb) return ask(`לאיזה "${amb.word}" התכוונת? ${amb.options.slice(0, 4).map(p => p.name).join(' / ')}`)
  const one = (label: string, run: PlannedCommand['run'], major = false) => ({ cmds: [{ label, major, run }] })

  // ── elections
  if (/בחירות|פזר.*כנסת|פיזור/.test(t)) {
    if (/(בטל|בטלו|ביטול|עצור|דחה).*בחירות/.test(t)) return one('ביטול הבחירות', s2 => { cancelElections(s2); return 'הבחירות בוטלו.' }, true)
    const m = /בעוד (\S+ )?(חודשים|חודש|שבועות|שבוע|ימים|יום|שנה|שנים)/.exec(t)
    if (m) {
      const n0 = m[1] ? (amount(m[1]) ?? 1) : (m[2] === 'חודשים' || m[2] === 'שבועות' || m[2] === 'ימים' ? 2 : 1)
      const q = /שבוע/.test(m[2]) ? n0 / 4.33 : /יום|ימים/.test(m[2]) ? n0 / 30 : /שנ/.test(m[2]) ? n0 * 12 : n0
      return one(`קביעת בחירות בעוד ${n0} ${m[2]}`, s2 => { const d = setElectionIn(s2, q); return `הבחירות נקבעו ל-${d}.` }, true)
    }
    return one('פיזור הכנסת ופתיחת בחירות מיידית', s2 => { startElectionsNow(s2); return 'נפתח קמפיין בחירות.' }, true)
  }
  // ── government formation
  if (/(הקם|הקמת|הרכב|הרכבת|הרכיב|בנה|צור).*ממשל/.test(t) && !/משבר|שערורי|פרשה/.test(t)) {
    const pmM = /(?:בראשות|בראש|כראש ממשלה|ראש ממשלה)\s+(.+)/.exec(t)
    const pmHit = pmM ? findPersons(s, pmM[1]).hits[0]?.item : persons[0]
    const co = parties.map(p => p.id)
    if (!pmHit && !co.length) return ask('מי יעמוד בראש הממשלה, ועם אילו מפלגות?')
    const ext = /תמיכה חיצונית.*?(.*)/.exec(t) ? findParties(s, /תמיכה חיצונית(.*)/.exec(t)![1]).map(h => h.item.id) : []
    const core = co.filter(id => !ext.includes(id))
    return one(`הקמת ממשלה${pmHit ? ` בראשות ${pmHit.name}` : ''}: ${core.map(id => s.parties.find(p => p.id === id)!.hebrewName).join(', ') || 'מפלגת ראש הממשלה'}${ext.length ? ` (+תמיכה חיצונית)` : ''}`, s2 => formGovernmentDirect(s2, { primeMinisterId: pmHit?.id ?? null, coalitionPartyIds: core, externalPartyIds: ext }), true)
  }
  // ── replace all ministers
  if (/(החלף|החליפו|רענן|ערבב|פטר).*(כל )?(ה)?(שרי|שרים|שרות)|רה ?שאפל|reshuffle/.test(t)) return one('החלפת כל השרים בחלוקה יחסית בין מפלגות הקואליציה', s2 => replaceAllMinisters(s2), true)
  // ── seats
  if (/מנדט/.test(t) && /(תן|תני|הענק|קבע|הגדר|שנה|תנו|ל)/.test(t) && parties[0]) {
    const n = amount(t.replace(parties[0].hebrewName, '')); if (n === null) return ask(`כמה מנדטים להעניק ל${parties[0].hebrewName}?`)
    const p = parties[0]; return one(`${p.hebrewName}: בדיוק ${n} מנדטים (שאר המנדטים יחולקו מחדש יחסית)`, s2 => setPartySeats(s2, p.id, n), true)
  }
  // ── split
  if (/פצל|פיצול|חלק את|פרוד/.test(t)) {
    const p = parties[0]; if (!p) return ask('איזו מפלגה לפצל?')
    const lead = persons.filter(x => s.members.some(m => m.id === x.id && m.currentPartyId === p.id && m.status === 'active'))
    return one(`פיצול ${p.hebrewName} לשתי מפלגות${lead[0] ? `: אחת בראשות ${lead[0].name}` : ''}${lead[1] ? ` ואחת בראשות ${lead[1].name}` : ' ואחת בראשות חבר/ת כנסת בכיר/ה אחר/ת'}`, s2 => {
      const mine = partyMembers(s2, p.id).sort((a, b) => b.politicalInfluence - a.politicalInfluence)
      if (mine.length < 2) throw new GameError(`ל${p.hebrewName} פחות משני חברי כנסת – אין מה לפצל.`)
      const stayLeader = lead[0]?.id ?? mine.find(m => m.id === p.leaderId)?.id ?? mine[0].id
      const newLeader = lead[1]?.id ?? mine.find(m => m.id !== stayLeader)!.id
      if (stayLeader !== p.leaderId) { p.leaderId = stayLeader }
      const rest = mine.filter(m => m.id !== stayLeader && m.id !== newLeader)
      const take = [newLeader, ...rest.filter((_, i) => i % 2 === 0).map(m => m.id)]
      const surname = (id: string) => { const w = (s2.politicians.find(x => x.id === id)?.name ?? '').split(' '); return w[w.length - 1] }
      const color = '#' + [...p.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11).toString(16).padStart(6, '0').slice(0, 6)
      const np = splitParty(s2, { partyId: p.id, memberIds: take, type: 'list', name: `${p.hebrewName} – פלג ${surname(newLeader)}`, color, leaderId: newLeader, coalition: 'same' })
      return `${p.hebrewName} פוצלה: ${np.hebrewName} (${np.seats} מנדטים).`
    }, true)
  }
  // ── move all MKs of a party to a new/other faction
  if (/העבר.*(כל )?חברי הכנסת של|העבר את כל חברי/.test(t)) {
    const p = parties[0]; if (!p) return ask('חברי הכנסת של איזו מפלגה להעביר?')
    const target = parties[1]; const nameM = /(?:בשם|שנקראת|בשם החדש)\s+(.+)$/.exec(t)
    return one(`העברת כל ${partyMembers(s, p.id).length} חברי הכנסת של ${p.hebrewName} ${target ? `אל ${target.hebrewName}` : `לסיעה חדשה${nameM ? ` "${nameM[1]}"` : ''}`}`, s2 => {
      const ids = partyMembers(s2, p.id).map(m => m.id)
      if (target) { for (const id of ids) moveMember(s2, id, target.id, false); syncSeats(s2); return `${ids.length} חברי כנסת עברו אל ${target.hebrewName}.` }
      const wasCo = s2.government.coalitionPartyIds.includes(p.id); const wasExt = s2.government.externalSupportPartyIds.includes(p.id)
      const nm = nameM?.[1] ?? `${p.hebrewName} (סיעה חדשה)`
      const np = createListParty(s2, { name: nm, color: p.color, memberIds: ids, originId: p.id, kind: 'faction', leaderId: p.leaderId, coalition: 'same' })
      if (wasCo) s2.government.coalitionPartyIds = [...s2.government.coalitionPartyIds.filter(x => x !== p.id), np.id]
      if (wasExt) s2.government.externalSupportPartyIds = [...s2.government.externalSupportPartyIds.filter(x => x !== p.id), np.id]
      np.popularity = p.popularity; p.popularity = 0; syncSeats(s2)
      return `${ids.length} חברי כנסת עברו לסיעה "${np.hebrewName}".`
    }, true)
  }
  // ── merge
  if (/אחד|איחוד|מזג|מיזוג|התאחד/.test(t) && parties.length >= 2) {
    const [a, b] = parties; return one(`איחוד ${a.hebrewName} ו${b.hebrewName} (${a.seats + b.seats} מנדטים)`, s2 => { mergeParties(s2, a.id, b.id, {}); return `${b.hebrewName} אוחדה לתוך ${a.hebrewName}.` }, true)
  }
  // ── dissolve party
  if (/(פרק|פזר|פרוק|סגור|חסל)/.test(t) && parties[0]) { const p = parties[0]; return one(`פירוק ${p.hebrewName} (${p.seats} מנדטים יעברו למפלגה הקרובה אידיאולוגית)`, s2 => { dissolvePartyDirect(s2, p.id); return `${p.hebrewName} פורקה.` }, true) }
  // ── coalition role
  if (/(הכנס|הוצא|העבר|הכניסו|הוציאו).*(קואליציה|אופוזיציה|תמיכה חיצונית)/.test(t) && parties[0]) {
    const role = /תמיכה חיצונית/.test(t) ? 'external' : /הוצא|אופוזיציה/.test(t) ? 'opposition' : 'coalition'
    const ps = parties; return one(`${ps.map(p => p.hebrewName).join(', ')} → ${role === 'coalition' ? 'הקואליציה' : role === 'external' ? 'תמיכה חיצונית' : 'האופוזיציה'}`, s2 => { for (const p of ps) setPartyCoalitionDirect(s2, p.id, role); return 'מעמד המפלגות עודכן.' })
  }
  // ── crisis
  if (/משבר/.test(t) && /(צור|הצת|הפעל|פתח|הקם|גרום)/.test(t)) {
    if (/בינלאומי|דיפלומטי|עם ארה/.test(t)) return one('יצירת משבר בינלאומי', s2 => { internationalDevelopment(s2, 'משבר דיפלומטי בינלאומי', -12); return 'נוצר משבר דיפלומטי.' })
    const b = /בין (.+?) ל-?(.+)$/.exec(t)
    if (b) { const A = resolveSide(s, b[1]); const B = resolveSide(s, b[2]); if (!A || !B) return ask('בין מי למי המשבר? נא לציין שמות או תפקידים מאוישים.'); return one(`יצירת משבר פוליטי בין ${A} ל${B}`, s2 => createCrisis(s2, { between: [A, B] })) }
    return one('יצירת משבר פוליטי', s2 => createCrisis(s2, {}))
  }
  if (/שערוריי|פרשה|סקנדל/.test(t)) { const p = persons[0]; return one(`יצירת פרשה תקשורתית${p ? ` סביב ${p.name}` : ''}`, s2 => createScandal(s2, { personId: p?.id })) }
  // ── threshold
  if (/אחוז החסימה|אחוז חסימה/.test(t)) { const n = amount(t); if (n === null) return ask('לאיזה אחוז לשנות את אחוז החסימה?'); return one(`אחוז החסימה → ${n}%`, s2 => { setThreshold(s2, n); return `אחוז החסימה: ${n}%` }) }
  // ── time
  if (/(הקדם|קדם|דחה|החזר|הסט).*(חודש|שנה)/.test(t)) {
    const n = amount(t) ?? 1; const yrs = /שנ/.test(t); const back = /החזר|אחורה|לאחור/.test(t); const mo = (yrs ? n * 12 : n) * (back ? -1 : 1)
    return one(`הזזת הזמן ${back ? 'אחורה' : 'קדימה'} ב-${Math.abs(mo)} חודשים`, s2 => { shiftTime(s2, mo); return 'הזמן הוזז.' })
  }
  // ── PM / minister / leader
  if (/ראש (ה)?ממשל/.test(t) && /(מנה|החלף|הפוך|יהיה|ימונה|מינוי)/.test(t)) {
    const p = persons[0]; const nx = need(persons, 'את מי למנות לראש הממשלה?'); if (nx) return nx
    return one(`מינוי ${p.name} לראש הממשלה`, s2 => appointPmDirect(s2, p.id), true)
  }
  if (/(מנה|מינוי|הפוך|ימונה)/.test(t) && /\bשר\b|שרת|שר ה|לשר|כשר/.test(t)) {
    const p = persons[0]; const m = findMinistry(s, t); if (!p) return ask('את מי למנות?'); if (!m) return ask(`לאיזה משרד למנות את ${p.name}?`)
    return one(`מינוי ${p.name} לשר/ת ${m.name}`, s2 => appointMinisterDirect(s2, m.id, p.id))
  }
  if (/יו ?ר/.test(t) && /(מנה|הפוך|בחר|יהיה|ימונה)/.test(t) && persons[0]) {
    const p = persons[0]; const pt = parties[0] ?? s.parties.find(x => x.id === p.partyId); if (!pt) return ask('יו"ר של איזו מפלגה?')
    return one(`מינוי ${p.name} ליו"ר ${pt.hebrewName}`, s2 => { setLeaderDirect(s2, pt.id, p.id); return `${p.name} יו"ר ${pt.hebrewName}.` })
  }
  // ── create party
  if (/(צור|הקם|פתח|הקימו).*מפלג/.test(t)) {
    const nm = /(?:בשם|מפלגה)\s+(?:חדשה\s+)?(?:בשם\s+)?(.+?)(?:\s+בראשות|\s+עם\s+\d|$)/.exec(t); const name = nm?.[1]?.trim()
    if (!name || name.length < 2) return ask('איך תיקרא המפלגה החדשה?')
    const lead = /בראשות\s+(.+?)(?:\s+עם|$)/.exec(t)?.[1]?.trim(); const seats = /(\d+)\s*מנדט/.exec(t)?.[1]
    return one(`יצירת מפלגה "${name}"${lead ? ` בראשות ${lead}` : ''}${seats ? ` עם ${seats} מנדטים` : ''}`, s2 => { createPartyDirect(s2, { name, leaderName: lead, seats: seats ? +seats : 0 }); return `המפלגה "${name}" נוצרה.` }, !!seats)
  }
  // ── popularity / public support
  if (/(תמיכה|פופולריות|סקרים|סקר)/.test(t) && parties[0] && num(t) !== null) { const p = parties[0]; const n = num(t.replace(p.hebrewName, ''))!; return one(`התמיכה ב${p.hebrewName} → ${n}%`, s2 => { setPartyPopularity(s2, p.id, n); return 'התמיכה עודכנה.' }) }
  if (/(תמיכה|אמון|אישור|דעת קהל|פופולריות).*(ציבור|ממשל)|(ציבור|ממשל).*(תמיכה|אמון)/.test(t) && num(t) !== null) { const n = num(t)!; return one(`התמיכה הציבורית בממשלה → ${n}`, s2 => { setPublicSupport(s2, n); return 'התמיכה הציבורית עודכנה.' }) }
  if (/בינלאומ|דיפלומט/.test(t)) { const good = /(שיפור|הסכם|פריצה|התחממות|הצלחה)/.test(t); return one(good ? 'התפתחות בינלאומית חיובית' : 'התפתחות בינלאומית שלילית', s2 => { internationalDevelopment(s2, raw.trim(), good ? 8 : -8); return 'ההתפתחות נוצרה.' }) }
  void dissolveKnesset
  return null
}

/** Statements are split on sentence ends / semicolons / "ואז"; commas stay inside a statement (they separate lists). */
export function parseCommand(s: GameState, text: string): ParseResult {
  const parts = text.split(/[.\n;]|\sואז\s|\sולאחר מכן\s/).map(x => x.trim()).filter(Boolean)
  const commands: PlannedCommand[] = []; const unrecognised: string[] = []
  for (const part of parts) {
    const r = parseStatement(s, part)
    if (!r) { unrecognised.push(part); continue }
    if (r.clarify) return { commands: [], clarify: r.clarify, unrecognised }
    commands.push(...r.cmds)
  }
  return { commands, unrecognised }
}

export interface DryRun { messages: string[]; error?: string; before: Record<string, number>; after: Record<string, number>; names: Record<string, string>; coalitionBefore: number; coalitionAfter: number; state?: GameState }
const coalitionSeats = (s: GameState) => s.government.coalitionPartyIds.reduce((t, id) => t + (s.parties.find(p => p.id === id)?.seats ?? 0), 0)

/** Executes the commands in order on a copy; the real state is untouched. */
export function dryRun(s: GameState, cmds: PlannedCommand[]): DryRun {
  const c = clone(s); const messages: string[] = []
  const before = Object.fromEntries(s.parties.filter(p => p.seats > 0).map(p => [p.id, p.seats]))
  try { for (const cmd of cmds) messages.push(cmd.run(c)) } catch (e) {
    return { messages, error: e instanceof Error ? e.message : 'שגיאה', before, after: before, names: {}, coalitionBefore: coalitionSeats(s), coalitionAfter: coalitionSeats(s) }
  }
  const after = Object.fromEntries(c.parties.filter(p => p.seats > 0).map(p => [p.id, p.seats]))
  const names = Object.fromEntries([...s.parties, ...c.parties].map(p => [p.id, p.hebrewName]))
  return { messages, before, after, names, coalitionBefore: coalitionSeats(s), coalitionAfter: coalitionSeats(c), state: c }
}
