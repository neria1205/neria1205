import type { QuestionSkill } from '../types';

/**
 * Bank of exam-style question stems used for the "identify the question type"
 * drill. Stems are generic patterns, written for this app.
 */
export interface QuestionStem {
  id: string;
  stem: string;
  type: QuestionSkill;
  he: string;
}

export const SKILL_LABELS: Record<QuestionSkill, { he: string; en: string }> = {
  detail: { he: 'פרט / מידע מפורש', en: 'Detail' },
  'main-idea': { he: 'רעיון מרכזי', en: 'Main idea' },
  inference: { he: 'הסקה', en: 'Inference' },
  reference: { he: 'הפניה', en: 'Reference' },
  'vocabulary-in-context': { he: 'מילה בהקשר', en: 'Vocabulary in context' },
  'cause-effect': { he: 'סיבה ותוצאה', en: 'Cause & effect' },
  purpose: { he: 'מטרה', en: 'Purpose' },
  contrast: { he: 'ניגוד', en: 'Contrast' },
};

export const QUESTION_STEMS: QuestionStem[] = [
  { id: 'qt-1', stem: 'According to paragraph 2, when did the bridge open?', type: 'detail', he: '"According to" + שאלת "when" — התשובה כתובה במפורש בפסקה.' },
  { id: 'qt-2', stem: 'What does the word "they" in line 7 refer to?', type: 'reference', he: '"refer to" עם כינוי גוף (they, it, this) = שאלת הפניה. חפשו את שם העצם שהכינוי מחליף.' },
  { id: 'qt-3', stem: 'What can we infer about the captain from paragraph 3?', type: 'inference', he: '"infer" = להסיק. התשובה אינה כתובה במפורש.' },
  { id: 'qt-4', stem: 'What is the main idea of the text?', type: 'main-idea', he: '"main idea" — הרעיון שמסכם את כל הטקסט, לא פרט בודד.' },
  { id: 'qt-5', stem: 'Which is the best title for the article?', type: 'main-idea', he: 'כותרת טובה מכסה את הטקסט כולו — זו שאלת רעיון מרכזי.' },
  { id: 'qt-6', stem: 'Why did the team change its strategy?', type: 'cause-effect', he: '"Why" שואל על סיבה. חפשו because, due to, since.' },
  { id: 'qt-7', stem: 'What was the result of the new law?', type: 'cause-effect', he: '"result" — שאלה על תוצאה. חפשו as a result, therefore, so.' },
  { id: 'qt-8', stem: 'What is the main purpose of the last paragraph?', type: 'purpose', he: '"purpose" — למה הכותב כתב את החלק הזה (להסביר, לסכם, להזהיר).' },
  { id: 'qt-9', stem: 'The writer mentions the old map in order to…', type: 'purpose', he: '"in order to" — מה תפקידו של הפרט בטקסט.' },
  { id: 'qt-10', stem: 'In line 5, the word "huge" means…', type: 'vocabulary-in-context', he: 'שאלה על משמעות מילה בתוך ההקשר שלה.' },
  { id: 'qt-11', stem: 'The word "however" in paragraph 4 shows…', type: 'contrast', he: 'however מסמן ניגוד; השאלה בודקת מה מנוגד למה.' },
  { id: 'qt-12', stem: 'How is the modern ship different from the old one?', type: 'contrast', he: '"different from" — שאלת השוואה וניגוד.' },
  { id: 'qt-13', stem: 'What does the last sentence suggest about the future?', type: 'inference', he: '"suggest" במשמעות "לרמוז" = הסקה.' },
  { id: 'qt-14', stem: 'How many people took part in the survey?', type: 'detail', he: 'שאלת "How many" — פרט מספרי שכתוב בטקסט.' },
  { id: 'qt-15', stem: 'What does "this problem" in paragraph 2 refer to?', type: 'reference', he: '"this problem" מתייחס לבעיה שתוארה קודם — שאלת הפניה.' },
  { id: 'qt-16', stem: 'Which of the following is NOT mentioned as a reason?', type: 'detail', he: 'שאלת שלילה על פרטים: מצאו את האפשרות שאינה מופיעה.' },
  { id: 'qt-17', stem: 'What led to the decline of the old port?', type: 'cause-effect', he: '"led to" — מה גרם למשהו. שאלת סיבה.' },
  { id: 'qt-18', stem: "What is the writer's attitude toward the new plan?", type: 'inference', he: 'עמדת הכותב לרוב אינה כתובה במפורש — מסיקים ממילות רגש והערכה.' },
  { id: 'qt-19', stem: 'In paragraph 3, the phrase "ran out of" means…', type: 'vocabulary-in-context', he: 'משמעות ביטוי בתוך ההקשר.' },
  { id: 'qt-20', stem: 'What is paragraph 2 mainly about?', type: 'main-idea', he: '"mainly about" = רעיון מרכזי של פסקה.' },
  { id: 'qt-21', stem: 'Why does the writer describe the storm in detail?', type: 'purpose', he: '"Why does the writer…" — שואל על מטרת הכותב, לא על סיבה בעולם.' },
  { id: 'qt-22', stem: 'Although the town was small, it became famous. What does this sentence show?', type: 'contrast', he: 'Although מציג ניגוד בין שני חלקי המשפט.' },
];
