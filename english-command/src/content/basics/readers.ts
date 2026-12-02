/** Very short original texts for beginners, with a translation for every sentence. */
export interface ReaderQuestion {
  q: string;
  qHe: string;
  o: string[];
  a: number;
  why: string;
}

export interface Reader {
  id: string;
  title: string;
  titleHe: string;
  /** [english sentence, hebrew translation] */
  sentences: [string, string][];
  questions: ReaderQuestion[];
}

export const READERS: Reader[] = [
  {
    id: 'r-noa',
    title: 'Meet Noa',
    titleHe: 'הכירו את נועה',
    sentences: [
      ['My name is Noa.', 'שמי נועה.'],
      ['I am sixteen years old.', 'אני בת שש עשרה.'],
      ['I live in Haifa with my family.', 'אני גרה בחיפה עם המשפחה שלי.'],
      ['I have one brother and two sisters.', 'יש לי אח אחד ושתי אחיות.'],
      ['My brother is older than me.', 'אחי מבוגר ממני.'],
      ['I like music and books.', 'אני אוהבת מוזיקה וספרים.'],
      ["I don't like math, but I like English.", 'אני לא אוהבת מתמטיקה, אבל אני אוהבת אנגלית.'],
    ],
    questions: [
      { q: 'Where does Noa live?', qHe: 'איפה נועה גרה?', o: ['In Haifa', 'In Tel Aviv', 'With her friend'], a: 0, why: '"I live in Haifa" – אני גרה בחיפה. Where = איפה → מקום.' },
      { q: 'How many sisters does Noa have?', qHe: 'כמה אחיות יש לנועה?', o: ['One', 'Two', 'Three'], a: 1, why: '"two sisters" – שתי אחיות. How many = כמה.' },
      { q: 'What does Noa NOT like?', qHe: 'מה נועה לא אוהבת?', o: ['Music', 'English', 'Math'], a: 2, why: '"I don\'t like math" – לשים לב למילה NOT בשאלה.' },
    ],
  },
  {
    id: 'r-day',
    title: "Dan's Day",
    titleHe: 'היום של דן',
    sentences: [
      ['Dan wakes up at seven o\'clock every morning.', 'דן מתעורר בשבע כל בוקר.'],
      ['He eats breakfast and drinks a cup of tea.', 'הוא אוכל ארוחת בוקר ושותה כוס תה.'],
      ['Then he goes to school by bus.', 'אחר כך הוא נוסע לבית הספר באוטובוס.'],
      ['School starts at eight and finishes at two.', 'בית הספר מתחיל בשמונה ומסתיים בשתיים.'],
      ['After school, Dan plays football with his friends.', 'אחרי בית הספר, דן משחק כדורגל עם החברים שלו.'],
      ['In the evening, he does his homework.', 'בערב הוא עושה את שיעורי הבית.'],
      ['He goes to sleep at eleven because he is tired.', 'הוא הולך לישון באחת עשרה כי הוא עייף.'],
    ],
    questions: [
      { q: 'How does Dan go to school?', qHe: 'איך דן מגיע לבית הספר?', o: ['By car', 'By bus', 'On foot'], a: 1, why: '"he goes to school by bus" – באוטובוס. How = איך.' },
      { q: 'When does Dan play football?', qHe: 'מתי דן משחק כדורגל?', o: ['In the morning', 'After school', 'At eleven'], a: 1, why: '"After school, Dan plays football" – When = מתי → זמן.' },
      { q: 'Why does Dan go to sleep at eleven?', qHe: 'למה דן הולך לישון באחת עשרה?', o: ['Because he is tired', 'Because he has homework', 'Because school starts at eight'], a: 0, why: 'Why = למה. התשובה אחרי because: "because he is tired".' },
    ],
  },
  {
    id: 'r-trip',
    title: 'A Trip to the Sea',
    titleHe: 'טיול לים',
    sentences: [
      ['Last summer, my family went to the sea.', 'בקיץ שעבר, המשפחה שלי נסעה לים.'],
      ['The weather was hot and sunny.', 'מזג האוויר היה חם ושמשי.'],
      ['My father and I swam in the water.', 'אבא שלי ואני שחינו במים.'],
      ['My mother read a book under a big umbrella.', 'אמא שלי קראה ספר מתחת לשמשייה גדולה.'],
      ['We ate sandwiches and watermelon for lunch.', 'אכלנו כריכים ואבטיח לארוחת צהריים.'],
      ['In the evening, we saw a beautiful sunset.', 'בערב ראינו שקיעה יפה.'],
      ['It was the best day of the summer.', 'זה היה היום הכי טוב בקיץ.'],
    ],
    questions: [
      { q: 'When did the family go to the sea?', qHe: 'מתי המשפחה נסעה לים?', o: ['Last winter', 'Last summer', 'Yesterday'], a: 1, why: '"Last summer" – בקיץ שעבר. שימו לב: went = עבר של go.' },
      { q: 'What did the mother do?', qHe: 'מה עשתה האמא?', o: ['She swam', 'She read a book', 'She made sandwiches'], a: 1, why: '"My mother read a book" – read בעבר נכתב אותו דבר.' },
      { q: 'How was the weather?', qHe: 'איך היה מזג האוויר?', o: ['Cold and rainy', 'Hot and sunny', 'Windy'], a: 1, why: '"The weather was hot and sunny".' },
    ],
  },
  {
    id: 'r-phones',
    title: 'Phones at School',
    titleHe: 'טלפונים בבית הספר',
    sentences: [
      ['Many students bring phones to school.', 'תלמידים רבים מביאים טלפונים לבית הספר.'],
      ['Some teachers think that phones are a problem.', 'חלק מהמורים חושבים שטלפונים הם בעיה.'],
      ['Students often look at their phones in class, so they do not listen.', 'תלמידים מסתכלים לעיתים קרובות בטלפונים בשיעור, ולכן הם לא מקשיבים.'],
      ['However, phones can also help students learn.', 'עם זאת, טלפונים יכולים גם לעזור לתלמידים ללמוד.'],
      ['For example, students can use a dictionary app or watch a short video about the lesson.', 'לדוגמה, תלמידים יכולים להשתמש באפליקציית מילון או לצפות בסרטון קצר על השיעור.'],
      ['Because of this, some schools have a new rule: phones stay in bags, but teachers can ask students to use them.', 'בגלל זה, בחלק מבתי הספר יש כלל חדש: הטלפונים נשארים בתיקים, אבל מורים יכולים לבקש מהתלמידים להשתמש בהם.'],
    ],
    questions: [
      { q: 'Why do some teachers think that phones are a problem?', qHe: 'למה חלק מהמורים חושבים שטלפונים הם בעיה?', o: ['Because they are expensive', 'Because students do not listen in class', 'Because students forget them at home'], a: 1, why: 'המילה so מחברת סיבה לתוצאה: מסתכלים בטלפון → so → לא מקשיבים.' },
      { q: 'The word "However" in sentence 4 shows...', qHe: 'המילה However במשפט 4 מראה...', o: ['a contrast (ניגוד)', 'an example (דוגמה)', 'a result (תוצאה)'], a: 0, why: 'However = עם זאת → מילת ניגוד. אחריה בא רעיון הפוך: טלפונים גם עוזרים.' },
      { q: 'What is the new rule in some schools?', qHe: 'מה הכלל החדש בחלק מבתי הספר?', o: ['Phones are not allowed at all', 'Phones stay in bags unless the teacher asks', 'Students can use phones all the time'], a: 1, why: '"phones stay in bags, but teachers can ask students to use them".' },
    ],
  },
];
