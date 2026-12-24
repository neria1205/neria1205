# הוראות לסוכן (Antigravity / כל IDE עם סוכן)

פרויקט: "ישראל: הסימולטור הפוליטי" - React 19 + TypeScript + Vite + Tailwind 4 + Zustand + Vitest + Playwright. ממשק בעברית, RTL, מובייל קודם.

## הרצה
```
npm install
npm run dev          # פיתוח
npm run typecheck    # בדיקת טיפוסים
npm test             # בדיקות (כ-100 שניות)
npm run sim -- --years 30 --seed 42   # סימולציה ללא UI, חייבת 0 הפרות
npm run build:single # קובץ HTML יחיד בתיקיית dist-single
```

## חוקים קבועים (פירוט מלא ב-CLAUDE.md)
- מנוע דטרמיניסטי ב-`src/engine/`: בלי `Math.random` ובלי `Date.now`, רק `Rng` עם זרע.
- כל שינוי מצב עובר דרך `applyAction` (איחוד Zod ב-`src/engine/actions.ts`).
- בלי מספרי קסם: מספרים ב-`config/*.json` ובתיעוד `docs/BALANCE.md`.
- לעולם לא לשנות רשימות ח"כים, מנהיגים או נתוני תרחיש בלי הוראה מפורשת.
- מפתח API רק בהגדרות על ידי המשתמש, אף פעם לא בקוד, בשמירות או בייצוא.
- עיצוב: כהה (`#0b1120`), אייקוני lucide בלבד (בלי אימוג'י), בלי מקף ארוך, בלי ניסוח עם לוכסן ("חבר/ה"), יחסים ב-`<bdi dir="ltr">`.
- בסוף כל שלב: typecheck, tests, sim, עדכון `PROGRESS.md`.
