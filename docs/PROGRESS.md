# PROGRESS

## אבן דרך נוכחית
שלב 1 (שלד הפרויקט) — הושלם. ממתין ל"המשך" לשלב 2.

## הושלם
- שלב 0: הכרת המפרט (סתירות וחוסרים דווחו בצ'אט).
- שלב 1: מונוריפו pnpm (`packages/engine`, `packages/content`, `apps/web`, `tools/sim-cli`), TS strict + `noUncheckedIndexedAccess`, ESLint עם איסורי טוהר ב-engine, Vitest, Prettier, `pnpm check`, אפליקציית React+Vite עם `dir="rtl" lang="he"`, מצב כהה וגופן Heebo מקומי.
- תנאי מעבר: `pnpm check` ירוק (7 בדיקות); עמוד RTL כהה אומת בדפדפן ב-360px; בדיקת lint מוכיחה ש-`Math.random`, `Date.now`, `new Date()`, `fetch`, `localStorage` וייבוא מ-apps נכשלים ב-engine.

## חסר
- שלבים 2–10.
- התיקייה `english-command/` היא פרויקט אחר ולא חלק מהמונוריפו (מוחרגת מ-lint/prettier).

## TODO_VERIFY פתוחים
dissolutionToElectionDays, listSubmissionDaysBefore, pollBlackoutDays, כללי גבול ושוויון, מועדי מושבי הכנסת, תקרות תרומה/הוצאה, קובץ fixture רשמי, בדיקת חפיפת שמות.
