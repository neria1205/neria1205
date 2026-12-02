import type { CobePrompt, CobeTemplate, PhraseGroup } from '../types';

/**
 * COBE practice content. All prompts are original practice prompts written
 * for this app; they are not official COBE questions. "Scenario" prompts use a
 * written description in place of the video segment of the real exam.
 */

export const COBE_TEMPLATES: CobeTemplate[] = [
  {
    id: 'background',
    titleHe: 'רקע אישי',
    question: 'Tell me a little about yourself.',
    guidanceHe: 'שם, גיל, מקום מגורים, משפחה ודבר אחד שמאפיין אתכם. 4–6 משפטים. כתבו רק עובדות אמיתיות עליכם.',
    frames: [
      'My name is ___ and I am ___ years old.',
      'I live in ___ with ___.',
      'One thing people usually notice about me is that ___.',
      'In my free time, I ___.',
    ],
  },
  {
    id: 'education',
    titleHe: 'לימודים ובית ספר',
    question: 'Tell me about your school and your studies.',
    guidanceHe: 'באיזה בית ספר, אילו מגמות, מקצוע אהוב ולמה. הוסיפו דוגמה קונקרטית.',
    frames: [
      'I study at ___ in ___.',
      'My major is ___ because ___.',
      'My favorite subject is ___. For example, ___.',
      'The most challenging part of school for me is ___.',
    ],
  },
  {
    id: 'leadership',
    titleHe: 'מנהיגות ואחריות',
    question: 'Describe a time when you were responsible for something or someone.',
    guidanceHe: 'תפקיד בתנועת נוער, התנדבות, עזרה במשפחה, עבודה. מה עשיתם, מה היה קשה ומה למדתם.',
    frames: [
      'I am / was responsible for ___.',
      'My main task is / was to ___.',
      'One difficult moment was when ___. I dealt with it by ___.',
      'This experience taught me that ___.',
    ],
  },
  {
    id: 'interests',
    titleHe: 'תחומי עניין',
    question: 'What are you interested in, and why?',
    guidanceHe: 'תחום אחד או שניים, איך התחיל העניין ומה מושך אתכם בו.',
    frames: [
      'I am very interested in ___.',
      'It started when ___.',
      'What I like most about it is ___.',
      'In the future, I would like to ___.',
    ],
  },
  {
    id: 'hobbies',
    titleHe: 'תחביבים',
    question: 'What do you like to do in your free time?',
    guidanceHe: 'תחביב, כמה זמן אתם עוסקים בו, עם מי, ומה הוא נותן לכם.',
    frames: [
      'In my free time, I usually ___.',
      'I have been doing this for ___.',
      'I usually do it with ___.',
      'It helps me ___.',
    ],
  },
  {
    id: 'experience',
    titleHe: 'חוויה משמעותית',
    question: 'Tell me about an experience that was important to you.',
    guidanceHe: 'מה קרה, מתי, מי היה שם, ולמה זה היה משמעותי. השתמשו בזמן עבר.',
    frames: [
      'One experience that was important to me happened when ___.',
      'At first, ___. Then, ___.',
      'In the end, ___.',
      'It was meaningful because ___.',
    ],
  },
  {
    id: 'future',
    titleHe: 'תוכניות לעתיד',
    question: 'What are your plans for the future?',
    guidanceHe: 'שירות, לימודים, מקצוע. הסבירו למה בחרתם בכיוון הזה.',
    frames: [
      'After school, I plan to ___.',
      'Later, I would like to study ___ because ___.',
      'My dream is to ___.',
      'To achieve this goal, I need to ___.',
    ],
  },
];

export const PHRASE_GROUPS: PhraseGroup[] = [
  {
    id: 'opening',
    titleHe: 'פתיחה',
    phrases: [
      { en: 'That is an interesting question.', he: 'זו שאלה מעניינת.' },
      { en: 'Let me think about that for a moment.', he: 'תנו לי לחשוב על זה רגע.' },
      { en: 'I would like to start by saying that…', he: 'אני רוצה להתחיל ולומר ש…' },
      { en: 'First of all,…', he: 'קודם כל,…' },
    ],
  },
  {
    id: 'opinion',
    titleHe: 'הבעת דעה',
    phrases: [
      { en: 'In my opinion,…', he: 'לדעתי,…' },
      { en: 'I believe that…', he: 'אני מאמין/ה ש…' },
      { en: 'I think that…', he: 'אני חושב/ת ש…' },
      { en: 'From my point of view,…', he: 'מנקודת המבט שלי,…' },
      { en: 'I strongly agree / disagree because…', he: 'אני מסכים/ה / לא מסכים/ה בכלל כי…' },
    ],
  },
  {
    id: 'explaining',
    titleHe: 'הסבר',
    phrases: [
      { en: 'The main point is…', he: 'הנקודה העיקרית היא…' },
      { en: 'The reason is that…', he: 'הסיבה היא ש…' },
      { en: 'This is because…', he: 'זה מפני ש…' },
      { en: 'What I mean is…', he: 'מה שאני מתכוון/ת הוא…' },
      { en: 'As a result,…', he: 'כתוצאה מכך,…' },
    ],
  },
  {
    id: 'examples',
    titleHe: 'מתן דוגמאות',
    phrases: [
      { en: 'For example,…', he: 'לדוגמה,…' },
      { en: 'For instance,…', he: 'למשל,…' },
      { en: 'A good example of this is…', he: 'דוגמה טובה לכך היא…' },
      { en: 'I remember a time when…', he: 'אני זוכר/ת פעם ש…' },
    ],
  },
  {
    id: 'comparing',
    titleHe: 'השוואה',
    phrases: [
      { en: 'On the other hand,…', he: 'מצד שני,…' },
      { en: 'Compared with…', he: 'בהשוואה ל…' },
      { en: 'Unlike…', he: 'בשונה מ…' },
      { en: 'Both… and… are…', he: 'גם… וגם… הם…' },
      { en: 'While some people think…, others believe…', he: 'בעוד שיש אנשים שחושבים…, אחרים מאמינים…' },
    ],
  },
  {
    id: 'video',
    titleHe: 'תיאור סרטון / תמונה',
    phrases: [
      { en: 'The video shows…', he: 'הסרטון מראה…' },
      { en: 'At the beginning of the clip,…', he: 'בתחילת הקטע,…' },
      { en: 'In the background, I can see…', he: 'ברקע אני רואה…' },
      { en: 'It seems that the people are…', he: 'נראה שהאנשים…' },
      { en: 'The main message of the video is…', he: 'המסר העיקרי של הסרטון הוא…' },
    ],
  },
  {
    id: 'concluding',
    titleHe: 'סיכום',
    phrases: [
      { en: 'To sum up,…', he: 'לסיכום,…' },
      { en: 'In conclusion,…', he: 'לסיכום,…' },
      { en: 'All in all,…', he: 'בסך הכול,…' },
      { en: 'That is why I think…', he: 'זו הסיבה שאני חושב/ת…' },
    ],
  },
];

/** Phrases detected (case-insensitive) in optional transcripts. */
export const LINKING_PATTERNS: string[] = [
  'in my opinion',
  'i believe',
  'i think',
  'the main point',
  'for example',
  'for instance',
  'on the other hand',
  'because',
  'however',
  'although',
  'as a result',
  'therefore',
  'to sum up',
  'in conclusion',
  'first of all',
  'in addition',
  'also',
  'compared with',
  'unlike',
  'the reason is',
  'all in all',
];

export const COBE_PROMPTS: CobePrompt[] = [
  { id: 'cp-1', kind: 'personal', topic: 'background', question: 'Tell me a little about yourself and your family.', tipsHe: 'פתחו במשפט כללי, הוסיפו 2–3 פרטים ודוגמה אחת.', difficulty: 1 },
  { id: 'cp-2', kind: 'personal', topic: 'education', question: 'What is your favorite subject at school, and why?', tipsHe: 'ציינו את המקצוע, תנו שתי סיבות (because… also…), וסיימו בדוגמה.', difficulty: 1 },
  { id: 'cp-3', kind: 'personal', topic: 'education', question: 'If you could change one thing about your school, what would it be?', tipsHe: 'השתמשו ב-If I could… I would… והסבירו מה ישתפר.', difficulty: 2 },
  { id: 'cp-4', kind: 'personal', topic: 'leadership', question: 'Tell me about a time you helped someone or took responsibility.', tipsHe: 'ספרו בזמן עבר: מה קרה, מה עשיתם, מה למדתם.', difficulty: 2 },
  { id: 'cp-5', kind: 'personal', topic: 'leadership', question: 'What makes a person a good leader, in your opinion?', tipsHe: 'פתחו ב-In my opinion, תנו שתי תכונות ודוגמה של אדם שאתם מכירים.', difficulty: 2 },
  { id: 'cp-6', kind: 'personal', topic: 'interests', question: 'What kind of music, books or films do you enjoy?', tipsHe: 'בחרו תחום אחד והרחיבו — עדיף עומק על פני רשימה.', difficulty: 1 },
  { id: 'cp-7', kind: 'personal', topic: 'hobbies', question: 'What do you usually do on weekends?', tipsHe: 'השתמשו בהווה פשוט (I usually…, I often…) ותנו דוגמה מסוף שבוע מסוים.', difficulty: 1 },
  { id: 'cp-8', kind: 'personal', topic: 'hobbies', question: 'Is it important for teenagers to have hobbies? Why?', tipsHe: 'הביעו עמדה, תנו שתי סיבות, ציינו גם צד שני (On the other hand).', difficulty: 2 },
  { id: 'cp-9', kind: 'personal', topic: 'experience', question: 'Describe a trip or a day that you will always remember.', tipsHe: 'סדר כרונולוגי: At first… Then… In the end… וסיימו במה שהרגשתם.', difficulty: 2 },
  { id: 'cp-10', kind: 'personal', topic: 'experience', question: 'Tell me about a challenge you faced and how you dealt with it.', tipsHe: 'תארו את האתגר, את מה שעשיתם, ואת התוצאה. השתמשו ב-dealt with.', difficulty: 3 },
  { id: 'cp-11', kind: 'personal', topic: 'future', question: 'What are your plans after you finish school?', tipsHe: 'השתמשו ב-I plan to / I would like to, והסבירו למה.', difficulty: 1 },
  { id: 'cp-12', kind: 'personal', topic: 'future', question: 'Where do you see yourself in ten years?', tipsHe: 'דברו על עבודה, לימודים ומקום מגורים. I hope… I will probably…', difficulty: 2 },
  { id: 'cp-13', kind: 'personal', topic: 'interests', question: 'How do you use technology in your daily life?', tipsHe: 'תנו דוגמאות קונקרטיות, והוסיפו יתרון וחיסרון.', difficulty: 2 },
  { id: 'cp-14', kind: 'personal', topic: 'background', question: 'Describe the place where you live. What do you like about it?', tipsHe: 'תארו את המקום, ציינו שני דברים שאתם אוהבים ודבר אחד שהייתם משנים.', difficulty: 1 },
  {
    id: 'cs-1', kind: 'scenario', topic: 'scenario',
    scenario: 'A short clip shows a group of volunteers cleaning a beach early in the morning. Some are collecting plastic bottles, others are carrying bags to a truck. At the end, a girl holds a sign that says "Keep our sea clean".',
    question: 'Describe what you saw in the clip. What is its message, and would you take part in such an activity?',
    tipsHe: 'תארו (The video shows…), הסבירו את המסר, והביעו עמדה אישית.', difficulty: 1,
  },
  {
    id: 'cs-2', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows a teenager sitting at a family dinner. Everyone at the table is looking at their phones, and nobody is talking. At the end, the grandmother puts a basket on the table and asks everyone to put their phones inside.',
    question: 'What is the problem shown in the clip? Do you think this happens in many families?',
    tipsHe: 'זהו את הבעיה, תנו דוגמה מחייכם, והציעו פתרון.', difficulty: 2,
  },
  {
    id: 'cs-3', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows a school basketball team losing a game by one point. In the locker room, the coach does not shout. Instead, she asks each player to say one thing they learned from the game.',
    question: 'Describe the coach\'s reaction. What do you think about her approach?',
    tipsHe: 'השוו בין מה שציפינו (צעקות) למה שקרה (Instead…). הביעו עמדה.', difficulty: 2,
  },
  {
    id: 'cs-4', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows an old man in a small village who repairs bicycles for free. Children from the village bring him broken bikes, and he teaches them how to fix them themselves.',
    question: 'What does the man do, and why do you think he does it?',
    tipsHe: 'תארו את הפעולה, הסיקו מניעים אפשריים (Maybe… It seems that…).', difficulty: 1,
  },
  {
    id: 'cs-5', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows a robot working in a hospital. It carries medicine from room to room and talks to patients. Some nurses smile at it, but one patient looks worried.',
    question: 'What are the advantages and disadvantages of robots like this one?',
    tipsHe: 'יתרונות וחסרונות: On the one hand… On the other hand… וסיכום עם דעה.', difficulty: 3,
  },
  {
    id: 'cs-6', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows a crowded city street in the past, full of horses and carts. Then it shows the same street today, with cars, buses and electric scooters.',
    question: 'Compare the two parts of the clip. Which changes do you think are positive?',
    tipsHe: 'השוואה: In the past… Today… ושימוש ב-Compared with / Unlike.', difficulty: 2,
  },
  {
    id: 'cs-7', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows a young sailor preparing a small boat before a race. The wind becomes very strong, and the organizers decide to delay the race. The sailor looks disappointed but helps others tie their boats.',
    question: 'How does the sailor react to the decision? What can we learn from his behavior?',
    tipsHe: 'תארו את הרגש (disappointed) ואת הפעולה, והסיקו לקח.', difficulty: 2,
  },
  {
    id: 'cs-8', kind: 'scenario', topic: 'scenario',
    scenario: 'A clip shows students planting trees in a park. A news reporter interviews one student, who explains that each tree was planted in memory of someone from the town.',
    question: 'Describe the event. Why do you think the students chose to plant trees?',
    tipsHe: 'תיאור + הסקה. השתמשו ב-I think the reason is…', difficulty: 2,
  },
];

export const COBE_PROMPT_BY_ID: Record<string, CobePrompt> = Object.fromEntries(COBE_PROMPTS.map((p) => [p.id, p]));
