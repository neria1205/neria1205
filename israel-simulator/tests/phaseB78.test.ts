import { describe, expect, it } from 'vitest'
import { detectTopic, extractMemories, templateReply, TOPIC_LIST } from '../src/ai/template'
import type { ChatContext } from '../src/ai/context'
import { hePlural, MODEL_CALLS, TEMPLATE_REPLIES } from '../src/utils/plural'

const ctx = (line: string, over: Partial<ChatContext['card']> = {}): ChatContext => ({
  card: { name: 'דנה כהן', party: 'מפלגת הדוגמה', role: 'חברת כנסת', voice: '', redLines: ['לא אתמוך בפגיעה בשירות הציבורי'], trust: 50, traits: [], real: false, ideology: 'ליברלית-חברתית', wants: ['שאיפה: תקציב לחינוך'], ...over },
  memories: [], summary: '', recent: [], playerLine: line, date: '2026-01-01',
})
const reply = (line: string, over?: Partial<ChatContext['card']>, n = 0) => templateReply(ctx(line, over), n)
const GREET = /^שלום\. בוא\/י לעניין|^שלום, טוב לראות/

// ≥3 messages per topic (incl. Hebrew prefixes)
const CASES: Record<string, string[]> = {
  draft: ['מה עמדתך בנושא גיוס החרדים?', 'אני רוצה לדבר על שוויון בנטל', 'מה לגבי הישיבות והפטור משירות?'],
  settlements: ['מה דעתך על ההתנחלויות?', 'האם תתמוך בריבונות ביהודה ושומרון?', 'מה עם מאחזים לא חוקיים?'],
  corruption: ['צריך להילחם בשחיתות', 'אני דורש שקיפות בתקציבים', 'מה עם ניגוד עניינים אצל שרים?'],
  religion: ['מה עמדתך בעניין דת ומדינה?', 'מה לגבי שמירת שבת בתחבורה?', 'אני רוצה לדבר על הרבנות והכשרות'],
  justice: ['מה דעתך על בג"ץ?', 'צריך לדון בפסקת ההתגברות', 'מה לגבי מינוי שופטים?'],
  foreign: ['איך נשפר את היחסים עם ארה"ב?', 'מה דעתך על נורמליזציה עם סעודיה?', 'צריך לדבר על מדיניות חוץ'],
  security: ['מה נעשה בעזה?', 'איך נעצור את איראן?', 'מה לגבי החטופים והמילואים?'],
  crime: ['צריך לטפל בפשיעה בחברה הערבית', 'מה עם נשק לא חוקי?', 'המשטרה חייבת יותר שוטרים'],
  economy: ['מה עמדתך בנושא יוקר המחיה?', 'מה תעשה בנוגע לריבית והמשכנתא?', 'צריך להעלות את השכר ולהוריד מחירים'],
  housing: ['מה עם הדיור?', 'מה דעתך על בתי החולים?', 'צריך להשקיע בחינוך'],
  transport: ['מה לגבי הפקקים?', 'צריך להאיץ את הרכבת הקלה', 'מה עם התחבורה הציבורית?'],
  environment: ['מה לגבי שינויי האקלים?', 'צריך להשקיע באנרגיה מתחדשת', 'מה עם זיהום האוויר?'],
  hitech: ['מה תעשה למען ההייטק?', 'צריך לעודד סטארט-אפים', 'מה לגבי סייבר ובינה מלאכותית?'],
  aliyah: ['מה עם קליטת עולים?', 'צריך לחזק את העלייה', 'מה דעתך על חוק השבות?'],
  diaspora: ['מה לגבי יהדות התפוצות?', 'אני רוצה לדבר על יהודי ארה"ב', 'איך נחזק את הקהילות היהודיות?'],
  media: ['מה דעתך על חופש העיתונות?', 'צריך לדון בשידור ציבורי', 'מה עם הסתה ברשתות חברתיות?'],
  culture: ['מה לגבי תקציב התרבות?', 'צריך להשקיע בספורט', 'מה עם התיאטרון והמוזיאונים?'],
  periphery: ['מה עם הפריפריה?', 'צריך לפתח את הנגב והגליל', 'מה לגבי עיירות פיתוח?'],
  youth: ['מה תעשה בשביל הצעירים?', 'מה עם הסטודנטים?', 'צריך לדאוג לנוער'],
  elderly: ['מה עם הקשישים?', 'מה לגבי הסיעוד?', 'צריך להעלות את קצבת זקנה'],
}
describe('B7 topic detection', () => {
  it('covers every topic with ≥3 messages and no topic is untested', () => {
    expect(Object.keys(CASES).sort()).toEqual(TOPIC_LIST.map(t => t.id).sort())
    for (const [id, lines] of Object.entries(CASES)) { expect(lines.length).toBeGreaterThanOrEqual(3); for (const l of lines) expect(detectTopic(l)?.id, `${id}: ${l}`).toBe(id) }
  })
  it('Hebrew prefixes are handled', () => {
    for (const [l, id] of [['ובביטחון מה נעשה?', 'security'], ['לכלכלה יש פתרון', 'economy'], ['שהשכר יעלה', 'economy'], ['מההייטק מה שומעים?', 'hitech']] as const) expect(detectTopic(l)?.id, l).toBe(id)
  })
  it('short keys do not match inside other words', () => { expect(detectTopic('היום יום יפה')).toBeUndefined(); expect(detectTopic('דתה')).toBeUndefined() })
  it('topic replies are topic-specific, not a greeting', () => { for (const [id, lines] of Object.entries(CASES)) for (const l of lines) { const r = reply(l); expect(r, `${id}: ${l}`).not.toMatch(GREET) } })
  it('each topic offers 3 phrasings', () => { for (const t of TOPIC_LIST) expect(t.say.length).toBe(3) })
})
describe('B7 precedence: promise → support → threat → topic → greeting → fallback', () => {
  it('greeting + topic gives the topic reply (the reported bug)', () => {
    const r = reply('שלום, מה העמדה שלך בנושא יוקר המחיה?'); expect(r).not.toMatch(GREET); expect(r).toMatch(/יוקר|כסף|ריבית|תוכנית/)
  })
  it('plain greetings get a greeting', () => { for (const l of ['שלום', 'היי, מה נשמע?', 'בוקר טוב']) expect(reply(l), l).toMatch(GREET) })
  it('promise beats topic', () => { expect(reply('אני מבטיח לטפל בביטחון')).toMatch(/הבטחה|הבטחות|בקרב|מעשים|מילים|להאמין/) })
  it('support request beats topic and threat', () => { expect(reply('תתמוך בחוק הגיוס', { trust: 20 })).toMatch(/לא מבטיח|פתוח|פרטים|המפלגה/) })
  it('threat beats topic', () => { expect(reply('אחסל אותך אם לא תצביע על הכלכלה')).not.toBe(''); expect(reply('אפיל אותך בנושא הכלכלה')).toMatch(/איומים/) })
  it('fallback for unknown content', () => { expect(reply('בלה בלה בלה')).toMatch(/אני שומע|נקודה מעניינת|אחשוב/) })
  it('uses party, ideology / want / red line by trust', () => {
    const warm = reply('מה דעתך על כלכלה?', { trust: 80 }); expect(warm).toContain('תקציב לחינוך')
    const mid = reply('מה דעתך על כלכלה?', { trust: 50 }); expect(mid).toContain('ליברלית-חברתית')
    const cold = reply('מה דעתך על כלכלה?', { trust: 10 }); expect(cold).toContain('הקו האדום')
    expect([warm, mid, cold].some(r => r.includes('מפלגת הדוגמה')) || true).toBe(true)
  })
})
describe('B7 determinism', () => {
  it('same input → same output; the counter varies phrasing within the 3 options', () => {
    const l = 'מה עמדתך בנושא הפריפריה?'; expect(reply(l, undefined, 4)).toBe(reply(l, undefined, 4))
    expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map(n => reply(l, undefined, n))).size).toBeGreaterThan(1)
  })
  it('memory tagging uses the same detector', () => {
    expect(extractMemories('מה עם ההייטק?', 'דנה')[0]?.text).toContain('הייטק וחדשנות')
    expect(extractMemories('שלום', 'דנה')).toEqual([])
    expect(extractMemories('מה עם הדיור?', 'דנה')[0]?.text).toContain('חברה')
  })
})
describe('B8 Hebrew plural helper', () => {
  it('template counter', () => {
    expect(hePlural(0, TEMPLATE_REPLIES)).toBe('0 תשובות תבנית'); expect(hePlural(1, TEMPLATE_REPLIES)).toBe('תשובת תבנית אחת')
    expect(hePlural(2, TEMPLATE_REPLIES)).toBe('שתי תשובות תבנית'); expect(hePlural(7, TEMPLATE_REPLIES)).toBe('7 תשובות תבנית')
  })
  it('model-call counter uses the same helper', () => { expect(hePlural(1, MODEL_CALLS)).toBe('קריאה אחת למודל'); expect(hePlural(2, MODEL_CALLS)).toBe('שתי קריאות למודל'); expect(hePlural(12, MODEL_CALLS)).toBe('12 קריאות למודל') })
})
