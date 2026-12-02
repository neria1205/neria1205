/** Reading rules: how letter groups sound. */
export interface SoundPattern {
  pattern: string;
  /** The sound in Hebrew terms. */
  sound: string;
  tip: string;
  examples: [string, string, string][]; // word, says, meaning
}

export interface PhonicsSet {
  id: string;
  title: string;
  intro: string;
  patterns: SoundPattern[];
}

export const PHONICS: PhonicsSet[] = [
  {
    id: 'short-vowels',
    title: 'תנועות קצרות: a e i o u',
    intro: 'במילה קצרה של עיצור-תנועה-עיצור (כמו cat), התנועה נשמעת קצרה. זה הבסיס לקריאה של אלפי מילים.',
    patterns: [
      { pattern: 'a', sound: 'אֶ / אַ', tip: 'פה פתוח, כמו "אֶ" ארוכה מעט', examples: [['cat', 'קֶט', 'חתול'], ['bag', 'בֶּג', 'תיק'], ['man', 'מֶן', 'איש']] },
      { pattern: 'e', sound: 'אֶ', tip: 'כמו סגול בעברית', examples: [['bed', 'בֶּד', 'מיטה'], ['ten', 'טֶן', 'עשר'], ['red', 'רֶד', 'אדום']] },
      { pattern: 'i', sound: 'אִ', tip: 'אִ קצרה', examples: [['sit', 'סִיט', 'לשבת'], ['big', 'בִּיג', 'גדול'], ['six', 'סִיקְס', 'שש']] },
      { pattern: 'o', sound: 'אוֹ / אָ', tip: 'קצר, כמו "אוֹ" חטופה', examples: [['dog', 'דוֹג', 'כלב'], ['hot', 'הוֹט', 'חם'], ['box', 'בּוֹקְס', 'קופסה']] },
      { pattern: 'u', sound: 'אָ', tip: 'כמו "אָ" קצרה ועמומה', examples: [['sun', 'סָאן', 'שמש'], ['cup', 'קָאפּ', 'כוס'], ['bus', 'בָּאס', 'אוטובוס']] },
    ],
  },
  {
    id: 'letter-pairs',
    title: 'זוגות אותיות: sh ch th ph wh ck',
    intro: 'שתי אותיות יחד יכולות ליצור צליל אחד חדש. כדאי לזהות אותן מהר.',
    patterns: [
      { pattern: 'sh', sound: 'שׁ', tip: 'כמו שׁ בעברית', examples: [['ship', 'שִׁיפּ', 'ספינה'], ['fish', 'פִישׁ', 'דג'], ['shop', 'שׁוֹפּ', 'חנות']] },
      { pattern: 'ch', sound: "צ'", tip: "כמו צ' (צ'יפס)", examples: [['chair', "צ'ֶר", 'כיסא'], ['lunch', "לָאנְץ'", 'ארוחת צהריים'], ['child', "צ'ַיילְד", 'ילד']] },
      { pattern: 'th', sound: "ת' (לשון בין השיניים)", tip: 'מוציאים מעט את הלשון בין השיניים', examples: [['think', "ת'ִינְק", 'לחשוב'], ['the', "דְ'ה", 'ה- (הידיעה)'], ['three', "ת'ְרִי", 'שלוש']] },
      { pattern: 'ph', sound: 'פ (רכה)', tip: 'נשמע כמו f', examples: [['phone', 'פוֹאוּן', 'טלפון'], ['photo', 'פוֹאוּטוֹ', 'תמונה']] },
      { pattern: 'wh', sound: 'וו', tip: 'בדרך כלל נשמע כמו w', examples: [['what', 'ווֹט', 'מה'], ['when', 'וֶון', 'מתי'], ['white', 'ווַאייט', 'לבן']] },
      { pattern: 'ck', sound: 'ק', tip: 'שתי האותיות = ק אחת, בסוף מילה', examples: [['back', 'בֶּק', 'גב / בחזרה'], ['clock', 'קְלוֹק', 'שעון'], ['duck', 'דָאק', 'ברווז']] },
    ],
  },
  {
    id: 'long-vowels',
    title: 'תנועות ארוכות: ee ea oo ai ay oa',
    intro: 'שתי תנועות ביחד נותנות בדרך כלל צליל ארוך.',
    patterns: [
      { pattern: 'ee / ea', sound: 'אִי (ארוכה)', tip: 'כמו "אִי" מתמשכת', examples: [['see', 'סִי', 'לראות'], ['tree', 'טְרִי', 'עץ'], ['eat', 'אִיט', 'לאכול'], ['sea', 'סִי', 'ים']] },
      { pattern: 'oo', sound: 'אוּ', tip: 'כמו שורוק', examples: [['moon', 'מוּן', 'ירח'], ['food', 'פוּד', 'אוכל'], ['school', 'סְקוּל', 'בית ספר']] },
      { pattern: 'ai / ay', sound: 'אֵיי', tip: 'כמו "אֵיי"', examples: [['rain', 'רֵיין', 'גשם'], ['day', 'דֵיי', 'יום'], ['play', 'פְּלֵיי', 'לשחק']] },
      { pattern: 'oa / ow', sound: 'אוֹאוּ', tip: 'כמו "אוֹ" שנגמרת ב"אוּ"', examples: [['boat', 'בּוֹאוּט', 'סירה'], ['road', 'רוֹאוּד', 'כביש'], ['slow', 'סְלוֹאוּ', 'איטי']] },
    ],
  },
  {
    id: 'magic-e',
    title: 'ה-e השקטה בסוף המילה',
    intro: 'כש-e מופיעה בסוף מילה קצרה, היא לא נשמעת, אבל משנה את התנועה שלפניה: התנועה "אומרת את השם שלה".',
    patterns: [
      { pattern: 'a_e', sound: 'אֵיי', tip: 'cap (קֶפּ) → cape (קֵייפּ)', examples: [['cake', 'קֵייק', 'עוגה'], ['name', 'נֵיים', 'שם'], ['make', 'מֵייק', 'לעשות / להכין']] },
      { pattern: 'i_e', sound: 'אַיי', tip: 'bit (בִּיט) → bite (בַּייט)', examples: [['bike', 'בַּייק', 'אופניים'], ['time', 'טַיים', 'זמן'], ['five', 'פַייב', 'חמש']] },
      { pattern: 'o_e', sound: 'אוֹאוּ', tip: 'hop (הוֹפּ) → hope (הוֹאוּפּ)', examples: [['home', 'הוֹאוּם', 'בית'], ['nose', 'נוֹאוּז', 'אף'], ['phone', 'פוֹאוּן', 'טלפון']] },
      { pattern: 'u_e', sound: 'יוּ / אוּ', tip: 'cub (קָאבּ) → cube (קְיוּבּ)', examples: [['use', 'יוּז', 'להשתמש'], ['June', "ג'וּן", 'יוני'], ['rule', 'רוּל', 'כלל / חוק']] },
    ],
  },
];
