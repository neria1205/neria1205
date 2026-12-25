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

## Work protocol (user rule, applies to Claude Code and Antigravity)
- Continue the existing project; never rebuild it, never create duplicate systems, never simplify complex mechanics without approval, never present placeholders as complete.
- Split of work: Claude Code owns engine, simulation, data, saves, logic and performance. Antigravity owns UI/UX, visuals and browser testing. Do not edit files the other agent is working on, never overwrite its finished work, coordinate through Git and PROGRESS.md.
- Keep saves backward compatible (SCHEMA_VERSION + migration for non-additive changes) and keep the game usable on mobile (Galaxy S24 FE, 360-412px).
- Every completed task ends with a report: what changed, files modified, what was tested, remaining issues, and the line
  `PLAYABLE GAME: <verified URL or an explicit explanation why none is available>`.
  The link must open the latest build and must be verified, never invented. The game is private (not public): the link is the owner-only artifact, or run `npm run build && npx vite preview --port 4173` locally.
