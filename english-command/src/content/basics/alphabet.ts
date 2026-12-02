/** The English alphabet for absolute beginners. Hebrew transliterations are approximate. */
export interface LetterInfo {
  upper: string;
  lower: string;
  /** How the letter's name sounds, in Hebrew letters. */
  name: string;
  /** The usual sound, in Hebrew terms. */
  sound: string;
  word: string;
  wordSays: string;
  wordHe: string;
}

const rows: [string, string, string, string, string, string][] = [
  ['A', 'אֵיי', 'אַ / אֶ (כמו ב-apple)', 'apple', 'אֶפֶּל', 'תפוח'],
  ['B', 'בִּי', 'בּ', 'ball', 'בּוֹל', 'כדור'],
  ['C', 'סִי', 'ק (ולפעמים ס)', 'cat', 'קֶט', 'חתול'],
  ['D', 'דִּי', 'ד', 'dog', 'דוֹג', 'כלב'],
  ['E', 'אִי', 'אֶ', 'egg', 'אֶג', 'ביצה'],
  ['F', 'אֶף', 'פ (רכה, כמו פ בסוף מילה)', 'fish', 'פִישׁ', 'דג'],
  ['G', "ג'ִי", "ג (ולפעמים ג')", 'girl', 'גֶרְל', 'ילדה'],
  ['H', "אֵייץ'", 'ה', 'house', 'הָאוּס', 'בית'],
  ['I', 'אַיי', 'אִ (ולפעמים אַיי)', 'ice', 'אַייס', 'קרח'],
  ['J', "ג'ֵיי", "ג'", 'juice', "ג'וּס", 'מיץ'],
  ['K', 'קֵיי', 'ק', 'key', 'קִי', 'מפתח'],
  ['L', 'אֶל', 'ל', 'lion', 'לַייאֶן', 'אריה'],
  ['M', 'אֶם', 'מ', 'milk', 'מִילְק', 'חלב'],
  ['N', 'אֶן', 'נ', 'nose', 'נוֹאוּז', 'אף'],
  ['O', 'אוֹאוּ', 'אוֹ / אָ', 'orange', "אוֹרֶנְג'", 'תפוז'],
  ['P', 'פִּי', 'פּ', 'pen', 'פֶּן', 'עט'],
  ['Q', 'קְיוּ', 'קְוּ (תמיד עם u: qu)', 'queen', 'קְוִוין', 'מלכה'],
  ['R', 'אָר', 'ר', 'red', 'רֶד', 'אדום'],
  ['S', 'אֶס', 'ס', 'sun', 'סָאן', 'שמש'],
  ['T', 'טִי', 'ט', 'tree', 'טְרִי', 'עץ'],
  ['U', 'יוּ', 'אָ (ולפעמים יוּ)', 'up', 'אָפּ', 'למעלה'],
  ['V', 'וִי', 'ו (שיניים על השפה)', 'van', 'וֶן', 'טנדר'],
  ['W', 'דַאבֶּל יוּ', 'וּ (שפתיים עגולות)', 'water', 'ווֹטֶר', 'מים'],
  ['X', 'אֶקְס', 'קְס', 'box', 'בּוֹקְס', 'קופסה'],
  ['Y', 'ווַאי', 'י', 'yes', 'יֶס', 'כן'],
  ['Z', 'זִי', 'ז', 'zoo', 'זוּ', 'גן חיות'],
];

export const ALPHABET: LetterInfo[] = rows.map(([upper, name, sound, word, wordSays, wordHe]) => ({
  upper,
  lower: upper.toLowerCase(),
  name,
  sound,
  word,
  wordSays,
  wordHe,
}));

export const VOWELS = ['A', 'E', 'I', 'O', 'U'];
