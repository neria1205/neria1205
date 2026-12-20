/** Real Israeli media figures for the "קשרים" screen.
 *  verified:false — outlet affiliations come from the project owner's brief and were NOT independently checked; they may be outdated.
 *  By the real-person rules: no biography, personality, political-lean or behaviour claims; traits are generic and role-based;
 *  the game shows the standing satire disclaimer on each card. lean is a neutral 50 so no stance is implied. */
export interface MediaFigure { id: string; name: string; role: string; outlet: string; outletId: string; sector: string; verified: false }
export const MEDIA_FIGURES: MediaFigure[] = [
  { id: 'j-segal', name: 'עמית סגל', role: 'פרשן פוליטי', outlet: 'חדשות 12', outletId: 'r-n12', sector: 'תקשורת', verified: false },
  { id: 'j-liel', name: 'דפנה ליאל', role: 'כתבת כנסת', outlet: 'חדשות 12', outletId: 'r-n12', sector: 'תקשורת', verified: false },
  { id: 'j-shemesh', name: 'מיכאל שמש', role: 'כתב פוליטי', outlet: 'כאן 11', outletId: 'r-kan', sector: 'תקשורת', verified: false },
  { id: 'j-shapira', name: 'יערה שפירא', role: 'כתבת כנסת', outlet: 'כאן 11', outletId: 'r-kan', sector: 'תקשורת', verified: false },
  { id: 'j-bardugo', name: 'יעקב ברדוגו', role: 'פרשן פוליטי', outlet: 'ערוץ 14', outletId: 'r-c14', sector: 'תקשורת', verified: false },
  { id: 'j-ovadia', name: 'ספי עובדיה', role: 'פרשן פוליטי', outlet: 'חדשות 13', outletId: 'r-ch13', sector: 'תקשורת', verified: false },
  { id: 'j-azulay', name: 'מורן אזולאי', role: 'כתבת פוליטית', outlet: 'ynet', outletId: 'r-ynet', sector: 'תקשורת', verified: false },
  { id: 'j-ettinger', name: 'אמיר אטינגר', role: 'כתב פוליטי', outlet: 'ישראל היום', outletId: 'r-israelhayom', sector: 'תקשורת', verified: false },
  { id: 'j-ilan', name: 'שחר אילן', role: 'כתב כלכלי', outlet: 'כלכליסט', outletId: 'r-calcalist', sector: 'כלכלה', verified: false },
]
export const MEDIA_WANT = 'מידע מדויק ובזמן, וגישה למקורות'
export const MEDIA_PERSUADE = 'עובדות ברורות, שקיפות ותדרוך מסודר'
