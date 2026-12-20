# PROGRESS

## Phase 94 (שלב 5 מתוך 5) — ברבורים שחורים + מגירת "מה אם?"
- **ברבורים שחורים (`src/engine/blackswan.ts`, `config/blackswan.json`):** הפתעות נדירות ודטרמיניסטיות (זרם צד, לא נוגע ברצף ה-RNG הראשי) שנבדקות בכל טיק שבועי אחרי `worldTick`. סיכוי שבועי בסיסי 0.6% + "pity": אחרי 40 שבועות שקטים הסיכוי עולה 0.15% לשבוע (תקרה 5%), ואחרי כל ברבור יש קירור של 26 שבועות; כך גם אחרי 10+ שנים העולם לא נשאר צפוי. שלושה סוגים: **עסקה סודית בין גושים** (שביעות רצון/נאמנות/אחדות של מפלגת קואליציה יורדות, מפלגת אופוזיציה מרוויחה, יציבות קואליציה יורדת), **פרישת יו"ר פתאומית** (היורש = ח"כ פעיל בעל ההשפעה הגבוהה במפלגה דרך `setPartyLeader`; יו"ר אמיתי מקבל משקל 0.35), **הקלטה שהודלפה** (ברמת המפלגה בלבד: אחדות/סקרים/אמון ציבורי). טקסטים תפקידיים וניטרליים, כותרות מסומנות "(בדיוני)", ללא תוכן אישי/פלילי. לא פועל במצב ארכיטקט ולא מחוץ לסימולציה. מצב: `s.blackSwan` (additive, ללא מיגרציה). יומן: `blackswan` (משמיע צליל "מבזק").
- **מגירת "מה אם?" (`ChaosDrawer`, פעולת ארכיטקט `chaos`):** בראש מרכז הארכיטקט, חמישה כפתורי לחיצה אחת (≥56px): הזרק משבר פתאומי (פריסט אקראי, עוצמה 1–3; הזרקה: העולם מכריע), טלטלת סקרים (±3 לכל מפלגה + נרמול; עקיפה), החלף ראש מפלגה אקראי (עקיפה, `setPartyLeader` בזמן ריצה), צור יריב מושבע (`forceNemesis`: דורש קריירה), ברבור שחור עכשיו (הזרקה). כל זה מצב משחק בזמן ריצה בלבד.
- **כלל הנתונים:** לא נערכו קובצי seed/roster; החלפת היו"ר היא פעולת זמן-ריצה דרך פונקציות קיימות.
- **בדיקות:** `tests/phase94.test.ts` (8), `scripts/phase28ui.cjs` (360/412). Typecheck OK, vitest 77 קבצים / 632 בדיקות, סימולציה 30 שנה 0 הפרות.

## Phase 93 (שלב 4 מתוך 5) — אפקטי קול ומיקרו-אנימציות
- **`src/utils/sfx.ts` + `config/sfx.json`:** מקביל ל-`haptics.ts`: העדפה מקומית במכשיר (`localStorage.sfx`, כבוי כברירת מחדל, לא בקובץ שמירה), בלי קבצי שמע: הכול מסונתז ב-Web Audio (oscillators + רעש דטרמיניסטי). קולות: `gavel` (פטיש כפול: שתי נקישות עץ + קליק), `breaking` (צליל מבזק עולה), `good`/`bad` (עדינים, מסונכרנים עם `buzz()` ללא תלות ברטט), `tick`, `drumroll` (תופים מאיצים ומתעצמים), `tap`. מצב זמן-ריצה בטוח: ללא Web Audio או כשכבוי לא קורה כלום; throttle 70ms.
- **חיבורים:** `VoteOverlay` (tick כל 12 מושבים, drumroll כשהתוצאה בטווח 3 מקו 61, gavel כשעבר / bad כשנדחה), `ElectionNight` (tick לכל אזור, drumroll בספירה אוטומטית, gavel בסיום), `gameStore.act` דרך `sfxCue(prev, next)`: מהלך יריב מושבע / שעון מתקתק / אירוע חמור = breaking, "הממשלה הוקמה" = gavel.
- **Settings:** כרטיס "אפקטי קול (אופציונלי)" עם מתג מיידי (`sfx-toggle`, שורה 44px) וצליל אישור.
- **אנימציות:** `.seat-flip` (מושב שהחליף צבע ב-Hemicycle מתהפך פעם אחת, לא בציור ראשון), `.alert-in` (מהלך אחרון של יריב, שעון דחוף); הכול `prefers-reduced-motion: none`.
- **בדיקות:** `tests/phase93.test.ts` (8, עם AudioContext מדומה), `scripts/phase27ui.cjs` (360/412: מתג, שמירה, AudioContext אמיתי בכרום, reduced-motion). Typecheck OK, vitest 76 קבצים / 624 בדיקות, סימולציה 0 הפרות. בדקתי גם ידנית שה-VoteOverlay מפיק צלילים בדפדפן (21 oscillators).
- **הערות:** `phase66.cjs` נכשל ב-"plenum panel/cost badges" גם לפני השלב (סקריפט ישן). לא ניתן לשמוע כאן, ולכן נבדקה רק הפעלת Web Audio ולא איכות הצליל: מומלץ להאזין ולכוונן ב-`config/sfx.json`.

## Phase 92 (שלב 3 מתוך 5) — האצלת סמכויות (Auto-Pilot)
- **Engine (`src/engine/delegation.ts`, `config/delegation.json`):** לכל תחום (שטח / ועדות / שוטף משרדי) אפשר לבחור עמדה: כבוי, שמרני, מאוזן, אגרסיבי (`career61.delegation`, additive). העוזרים פועלים בתחילת `endMonth` (לפני עדכון העולם, כך שהתוצאות מופיעות בדוח), **בלי לצרוך את פעולות השחקן** (הפעולה הרגילה רצה עם משבצת זמנית ואז `actionsLeft` משוחזר) ובתשלום עלות צוות. נעשה שימוש באותן פונקציות מנוע כמו משחק ידני (`fieldAct`, `holdHearing`/`persuadeMember`, `pullLever`), והרווחים החיוביים מוכפלים ביעילות העמדה (+4% לכל יועץ פעיל, עד 12%).
- **עמדות:** שמרני 1 פעולה, ₪1K, יעילות 70%, חיכוך 3%; מאוזן 2 פעולות, ₪2K, 90%, 10%; אגרסיבי 3 פעולות, ₪3K, 120%, 22%. חיכוך = פגיעה ביושרה ובמוניטין; בוועדות אגרסיבי גם יוצר טינה אצל ח"כ שנלחץ (חיבור למערכת היריבים).
- **שטח:** שמרני = עמותה/סולידריות, מאוזן = מפגש בית/דיגיטל/עמותה, אגרסיבי = הפגנה/גיוס כספים/עצומה (האזור החלש ביותר, הנושא לפי חודש). **ועדות:** שמרני מקיים דיון, מאוזן משכנע חבר ועדה שאינו מתנגד, אגרסיבי גם מתנגדים. **שוטף משרדי** (שרים בלבד): בוחר מהלך זמין לפי תועלת/עלות; שמרני בלי מהלכים מסוכנים, מאוזן עד 25% סיכון.
- **דוח:** כרטיס "מה עשו העוזרים" (1-2 שורות) + `career61.delegation.last` + ביומן.
- **UI:** `DelegationPanel` בראש לשונית "צוות" (`#m-staff`): 3 כרטיסים, 4 כפתורי עמדה (44px), שורת עלות/סיכון/יעילות, הסבר כשתחום לא זמין.
- **בדיקות:** `tests/phase92.test.ts` (10), `scripts/phase26ui.cjs` (360/412). Typecheck OK, vitest 75 קבצים / 616 בדיקות, סימולציה 30 שנה 0 הפרות, סקריפטי UI 13-15, 18-26 עוברים.
- **סטיות:** ההאצלה רצה בסיום החודש (לא באמצע); בשוטף משרדי היעילות לא משנה את האפקט (המהלכים נקבעים ע"י הלשכה), רק העמדה בוחרת מהלך וסיכון.

## Phase 91 (שלב 2 מתוך 5) — שעונים מתקתקים ודילמות בלי ניצחון
- **שעונים (`src/engine/clocks.ts`, `config/clocks.json`):** כל "תור" בקריירה הוא חודש. שעונים נגזרים (לא נשמרים): אישור תקציב או פיזור הכנסת (מהמונה הקיים `budgetOverdueMonths`), הבטחות שלך שפוקעות בתוך 3 חודשים, סיום כהונת הכנסת/מועד בחירות בתוך 6 חודשים. שעונים שמורים (`career61.clocks`, additive): `no_confidence` ו-`coalition_crisis`. כשהשעון נגמר הוא נפתר: משבר קואליציוני מוריד שביעות רצון של השותפה (-22) ויציבות (-6); שעון אי-אמון מריץ את `tallyNoConfidence` האמיתי מול האופוזיציה (עבר = הממשלה נופלת וקמפיין בחירות, נכשל = יציבות +3). קואליציה חלשה (יציבות < 30) פותחת שעון אי-אמון בהסתברות 25% בחודש (side-stream דטרמיניסטי).
- **UI:** `ClocksStrip` בראש "החודש שלי": שורות 44px, אמבר ב-2 חודשים, אדום + pulse (`motion-safe`) ב-חודש אחד או פחות.
- **דילמות (`config/dilemmas.json`, 8):** אולטימטום תקציבי, הצבעת מצפון, שר בסערה, שביתה כללית, עסקה מאחורי הקלעים, שני בעלי ברית בפריימריז, מבצע רגיש, הצעת אי-אמון באופק. לכל אפשרות 2+ שורות מחיר לפחות אחת שלילית: פגיעה בשותפה, בסקרים, ביושרה, בכסף, **יריב חדש** (grudge במשקל 1.6-1.7, מעל סף הקידום של שלב 1) או שעון חדש. הדילמה נבחרת מתוך `decisionMonth` (side-stream, לא משנה את ה-rng הראשי) 30% מהחודשים בשלב הממשלה, לפי תפקיד השחקן, והיא משתמשת במנגנון `k.decision`, לכן "מוקד החודש" והדוח עובדים כרגיל.
- **UI דילמה:** `DilemmaPanel` (גיליון סולידי) עם כל מחיר כצ'יפ (אדום = מחיר, ירוק = רווח), תוצאה בסוף. פעולה חדשה `CAREER61_DILEMMA` דרך `applyAction` (Zod).
- **בדיקות:** `tests/phase91.test.ts` (12), `scripts/phase25ui.cjs` (360/412). `tests/phaseC123.test.ts` עודכן לענות גם על דילמות. Typecheck OK, vitest 74 קבצים / 606 בדיקות, סימולציה 30 שנה 0 הפרות, סקריפטי UI 13-15, 18-25 עוברים.
- **סטיות:** "תור" = חודש; שעון אי-אמון/משבר קואליציוני נוצרים רק בעולם בשלב הממשלה; אין מסך Home נפרד לשעונים, הם בראש "החודש שלי"; שמות המפלגות בטקסטים אמיתיים אך הטקסט כללי ומסומן "(בדיוני)".

## Phase 90 (שלב 1 מתוך 5 של "5 שדרוגי גיימפליי") — יריב מושבע (Nemesis & Grudge)
- **Engine (`src/engine/nemesis.ts`, `config/nemesis.json`):** built on `grievance()`/`remember()`. A politician whose grievance toward the player (memories with `otherId = player`) reaches `promoteAt` 1.5 becomes an active nemesis (max 2, strongest first, 6-month cooldown after reconciliation). Grievance cools 4%/month; below `reconcileAt` 0.5 (e.g. after "supported" memories) the rivalry ends. Level 1-3 (1.5 / 3 / 5) = מתון / מסוכן / קריטי.
- **Monthly hostile actions** (`nemesisMonth`, called from `endMonth`; side-stream RNG seeded from world seed + id + month, deterministic): הדלפה (reputation down), תקיפה תקשורתית (reputation + own-party popularity down), גיוס מורדים (MKs of the nemesis party lose trust, get a grudge memory that raises their vote defection; open player bills get a history note), ברית חסימה (MKs of a large other party lose trust). Each adds a log entry + a news item labelled "(בדיוני)". Chance 30% + 15% per level, 2-month cooldown per nemesis.
- **New grievance sources:** replacing a minister (cabinet24 `replaceMinister`) and dismissing a minister while strengthening the coalition record "פיטרת אותי מתפקיד שר X" against the player (existing: broken promises).
- **AI context:** `ChatContext.nemesis {level, grudges[top 3]}`; the template reply cites the exact top grudge ("אני לא שוכח/ת: …"), the LLM system prompt asks to cite one.
- **UI:** `RivalsCard` ("יריבים פעילים", `data-testid=rivals`) on "החודש שלי" and at the top of "קשרים": name, party, threat-level pill, exact grudges, last move; satire strip for real characters; hidden when there are no rivals.
- **State:** additive `career61.nemesis` (no schema bump). **Tests:** `tests/phase90.test.ts` (8). Typecheck OK, vitest 73 files / 594 tests, 30y sim 0 violations, UI scripts 13, 23, 24 pass.
- **Notes:** hostile actions use only role-based political text (no criminal/personal content); real characters keep the satire strip. The brief's `npm run check` exists and its three parts were run separately.

## Phase 89 — "קשרים": expanded roster, outlets, dynamic replacement, municipal elections
- **Roster (`config/contactsRoster.json`, `src/engine/contactsRoster.ts`):** 17 media outlets (TV/papers/radio/sectoral) shown in "גופים וארגונים" (`outlet-card`, "הצג עיתונאים" filters the journalist list); 25 mayors bound to a region (passive map support: trust >= 50 -> +0.25/month, cap 6, in `regionBonus`); 39 journalists linked to outlets; fictional: 12 donors, 12 business, 10 committee/union chairs (replaces the old `orgLeader`), 12 influencers. `Contact` gained `isRealPerson, city, regionId, outletId/Name, beat, politicalAffinity, declineKnessetRecruitment, retireYear, status`.
- **Tags/search:** "בדיוני" vs "דמות ציבורית · סאטירה"; expanded/dossier footer "דמות סאטירית לצורכי סימולציה בלבד · אינה מייצגת את האדם האמיתי"; locked-recruitment banner; search matches name, city, outlet, role, beat.
- **Dynamic world:** `replaceContactWithFictionalSuccessor` archives the contact (state `crm.roster`, additive, no schema bump) and inserts a deterministic collision-free fictional successor (trust 20-30, same category/city/outlet) + news "חילופים ב…". Called after a successful recruit, and by `syncContactsWithPolitics` when a contact's name matches a sitting MK/politician. `runMunicipalElections`: every 4 years from October 2028; `retireYear` mayors retire (Huldai, Yahav 2028), others lose with 40% (28% if trust >= 60); recap headline "בחירות מוניציפליות {year}: חילופי ראשי עיר ב…"; runs once per year.
- **Tests:** `tests/phase89.test.ts` (7), `scripts/phase24ui.cjs` (360/412: counts, tags, search, satire footer, affinity, locked banner, 17 outlets, filter, no overflow/emoji). `phase10`/`phase23` scripts adapted.
- **Results:** typecheck OK, vitest 72 files / 586 tests, 30y sim 0 violations, UI phase10, 13-15, 18-24 pass.
- **Deviations:** real journalists use a generic role ("עיתונאי/ת · outlet"), no invented beats; real contacts neutral (50) and not recruitable; `politicalAffinity` is taken from the brief, shown as "לא מאומת" (`verified:false`); the brief's mayor banner quote was replaced with neutral wording (no statements attributed to real people); the 17 outlets are attributed in roster-change/municipal news only, the existing news generator is untouched; no AI-recruitment model exists, so "enters politics" for real contacts is name-sync based.

## Phase 88 — "קשרים" screen: compact accordion cards, priority strip, solid sheet
- **Cards:** collapsed ~85px (icon, name + "בדיוני", role · sector, monthly status pill "נפגשתם"/"שוחחתם" or priority badge "מוכן לגיוס"/"דורש טיפול", chevron; row 2 = milestone label + 3-tier trust bar + `25/100`). Tap expands ONE card: full "רוצה / מה ישכנע" in a `#0b1120` inset (no ellipsis), "שיחה (חינם) +N" / "פגישה (פעולה) +N" buttons (52px), "לתיק המלא". Real-person cards keep the permanent satire note.
- **Trust tiers:** <35 amber, 35–69 sky, 70+ emerald (`Trust` component; dossier keeps the 3 labeled milestone markers).
- **Priority strip:** toggle pills "מוכנים לגיוס · N" (trust >= 45) and "דורשים טיפול · N" (trust < 30); default sort = trust desc (stable), so ready contacts surface first.
- **Empty search:** `SearchX` card with the query, hint and "נקה חיפוש" (resets query, category and priority); `ContactSkeleton` (4 collapsed-height cards, `motion-safe:animate-pulse`) shown while the store is not ready.
- **Sheets (all `Modal`s app-wide):** solid `#131c31` surface + `bg-black/75` scrim (the old `.card` was 88% opaque, so list cards bled through); dossier has a drag-handle bar, 48px pinned footer buttons.
- **Other:** `pb-28` on the contacts list; toasts dismiss on tap (auto-dismiss already 3.5s).
- **Tests:** `scripts/phase23ui.cjs` (360/412: 4+ cards visible, height, accordion single-open, full text, 44/48px targets, status pill after meeting, solid sheet, empty state + reset, bottom clearance, toast auto-dismiss). `phase10ui.cjs` adapted to the accordion.
- **Results:** typecheck OK, vitest 71 files / 579 tests, 30y sim 0 violations, UI phase10, 13–15, 18–23 pass. `phase67`/`phase73`/`phase61a`/`phase62c` are old scripts with stale selectors (8 backgrounds, tab names) and fail independently of this phase.
- **Deviation:** the skeleton is wired to `ready` but contacts are static data, so it essentially never shows; "momentum" sort is trust-based (no decay model exists).
- **Next:** awaiting direction.

## Phase 87 — New career: 3 modes + personal biography trait system
- **Modes:** 4 cards -> 3 vertical cards (`bottom_of_list` = engine `backbench`, `from_scratch`, `real_mk` = `realMk`). `from_scratch` reveals a 44px segmented toggle: "פעיל שטח במפלגה" (engine `activist`, optional party dropdown, stored as `career61.prefPartyId` — preference only) / "הקמת מפלגה חדשה" (engine `founder`, new fields: party name + orientation; `Start61.newParty`). Engine ids and saves unchanged.
- **Biography card** (fictional modes only; hidden for real MK together with gender): `FileText` header + pill, 280-char textarea with `.num` counter, 6 quick-add chips (no duplicates, left-edge fade), live "השפעות שזוהו מהביוגרפיה" panel (`BioPreview`/`TraitRows`, emerald/sky/amber pills, one hint line when empty).
- **Engine:** `src/engine/biographyTraits.ts` + `config/biography.json` (all keywords, modifiers, mapping tables, scales). `parseBiographyTraits({bioText, age, city, profession})` -> up to 4 traits (deterministic, order = config order). Stored as `career61.bioTraits` (additive optional, no schema bump); text stays in `career61.bio.why`. `CAREER61_BIO` re-parses; bio text and party name pass `isSafe`.
- **Wiring:** start stats/funds (`startMap`: publicTrust->reputation, integrity, startingInfluence, startingRecognition, youthSupport->recognition x0.5, regionalSupportBonus->localStanding x0.5, securityCredibility->reputation x0.25, startingFunds -> k.funds in K); Month-1 personalised headline (+ "too young" headline for young_outsider); meetings (veteran/leader skepticism or respect, defense-minded MKs, former_senior_official with party leaders as visible factors + tailored lines); speeches (viral tone, security/economy topic -> good-speech chance); committees (`committeeInfluence`, `legislationPassBonus` in persuade); field actions (`fieldActionBonus`, `fundraisingBonus`); breakdown pills on speech and field cards (`BioHintPills`).
- **Profile:** "רקע אישי" card shows the biography text + trait rows; edit button only in Architect mode (or while the bio is still empty).
- **Stored but not yet consumed by a mechanic (displayed only):** `ministerialEligibilityBonus`, `coalitionNegotiationBonus`, `populistMediaRisk`, `mediaExposureBonus`, `rivalAttackChance`, `mediaTag`.
- **Tests:** `tests/phase87.test.ts` (13); `scripts/phase22ui.cjs` (3 modes, sub-toggle, no layout jump, chips, live preview, real MK hides bio, headline, profile) at 360/412; `phase21ui.cjs` updated to the new cards.
- **Results:** typecheck OK, vitest 71 files / 579 tests, 30y sim 0 violations, UI phase13–15/18–22 pass. `scripts/phase73.cjs` (old, stale checklist selectors) fails and was not updated.
- **Next:** awaiting direction.

## Phase 86 — Home + new-career onboarding flow unified (UI/UX only; no game data or sim math changed)
- **Emojis removed app-wide (UI code):** Israel flag replaced by Lucide `Landmark` in a rounded blueprint badge (Home header, top-bar home pill, opening ceremony, swearing-in); `⚠`/`🏅`/`🔒` glyphs removed (`TriangleAlert` icon in WarRoom). Left as-is, listed in the report: emoji strings inside `config/feed.json`, `config/social.json`, `config/decisions.json` (game content data, not touched per "do not alter game data"); `✓/✗` are plain typographic marks.
- **Home:** gold `#f59e0b` only on the kicker (hemicycle lit dots use the same gold); `61 / 120` is now an `.num` `dir=ltr` caption below the arc (no overlap); duplicate disclaimer removed from hero and from the old footer, ONE muted footer notice with `Info`; "אתגר השבוע" is a pill with `Trophy`.
- **New career form:** header `UserPlus`; "מסלול פתיחה" 2x2 cards with icons; visible selected state (2px `#38bdf8` border, tint, Check badge) on mode cards, gender buttons and the selected MK card; gender toggle hidden for real MK; sticky footer "התחל קריירה"/"ביטול" never covers the last fields (checked at 360/412).
- **Real MK picker:** party strip with left fade; card = initials, name, `{party} · מקום #N ברשימה`, gendered role badge (`gnd`), permanent satire strip inside the selected card.
- **Ceremony:** 2 steps ("שלב N מתוך 2", 44px "דילוג" = `ceremony-skip`, `ceremony-next`, `ceremony-enter`), opaque `#0b1120` full-screen, `data-overlay="onboarding"`, role pill, `27 / 120`-style seats caption, one muted disclaimer; `realMkHistory(…, gender)` returns natural gendered Hebrew (no `נכנס/ת`).
- **Toasts:** hidden by CSS (`body:has([data-overlay=onboarding])`) while ceremony or tour is active.
- **Spotlight tour:** `data-tour-id` targets (`people-media`, `knesset`, `end-month`); smooth scroll (auto under reduced motion) then per-frame settle detection + scroll/resize/ResizeObserver re-measure, 6px padding, opaque tooltip with progress dots and a pointer arrow.
- **"החודש שלי":** removed the redundant role bar; role is inline in the title badge ("ראש הממשלה · חודש 1"); `pb-28`.
- **Trust sync (bug):** `publicTrust` moved to `engine/progress61.ts` (re-exported from `career61.ts`); the career ladder (goals/achievements) now uses the same selector as the top HUD. No formula change.
- **Tests:** `tests/phase86.test.ts`; `scripts/phase21ui.cjs` (home, 4 modes, MK search/select, ceremony 2 steps, 4 tour steps with ring-vs-target rect assertions, month page) passes at 360/412.
- **Results:** typecheck OK, build OK, vitest 70 files / 566 tests, 30y sim 0 violations, UI phase13–21 pass. (`phase61a`/`phase62c` are old scripts with stale tab labels and were failing before this phase.)
- **Next:** awaiting direction.

## Phase 85 — השולחן שלך: unified components, bespoke 24 ministries, generator for new ministries
- **UI (`MinistryDesk.tsx`):** split into `MinistrySwitcherBar` ("משרדי הממשלה" + "X מתוך N", own-ministry dot, left fade), `OnboardingBanner` (once, `localStorage` flag, device-local), hero in two rows (name never wraps; budget + score pills `whitespace-nowrap`), `KpiTile` (most critical KPI highlighted with "דורש טיפול", monthly delta, "בצנרת" only when a project targets it), `PipelineProjectCard` (expected-impact chips), `MinistryLeverCard` (effects row + timing/risk row; done/locked states; locked shows "חסרים N נק׳ · זמין בעוד M חודשים"), `LockedMkDesk` (`mk-locked`: 3 steps, camp power, CTAs to coalition talks and to the party). Container `pb-28`. Units use the Hebrew geresh (נק׳, דק׳); signed values and ratings are `dir="ltr"`.
- **Config:** all 24 ministries rewritten to the requested KPI lists (PM 6 KPIs / 6 levers, Finance 6 / 9, others 4 / 4); every lever cost fits within the ministry's budget cap. New `templates` (13 keyword themes) in `config/ministryDesk.json`.
- **Generator:** `generateMinistryDeskConfig({id,name,domain})` picks a template by Hebrew keywords (else the generic desk), with seeded start-value variation; the result is persisted in `cabinet24.mdesk.gen[ministryId]` on first use and at month end. Month-end KPI snapshot (`mdesk.snap`) gives the monthly delta. All additive/optional (no schema bump).
- **Not changed:** toasts already sit in a `pointer-events-none` wrapper above the bottom nav (no overlap found); rosters untouched.
- **Results:** typecheck OK, build OK, vitest 69 files / 563 tests, 30y sim 0 violations, UI phase13–18 + phase20 pass at 360/412.
- **Next:** awaiting direction.

## Phase 84 — "השולחן שלך": ministerial desk (KPIs, levers, pipeline)
- **Built:** `src/components/MinistryDesk.tsx` replaces the desk view in הממשלה: single-row header, PM ministry switcher strip (left-edge fade), hero strip with budget + score pills, even 4/6 KPI tile grid (`dir="ltr"` values, level bar, "▲/▼ בצנרת" badge), "פרויקטים בצנרת" card (incl. a predecessor's inherited project), and "המהלך של החודש" action cards with color-coded chips (positive / cost / timing / political risk) and a locked state when the budget is short. The month's dilemmas and the shortcut tiles stay below. MKs without a portfolio keep the locked card.
- **Engine:** `src/engine/ministryDesk.ts` + `config/ministryDesk.json` (data-driven for all 24 domains + a fallback desk for coalition-deal ministries). Action `MDESK_LEVER` (costs 1 action + ministry budget points, once per lever per month). Delayed levers enter the pipeline and tick down in `mdeskMonth` (called from the monthly step); on completion KPI effects apply and a news item + event-log line are made. Additive state `cabinet24.mdesk` (no schema bump).
- **KPIs:** linked to real state where one exists (inflation, unemployment, deficit, housing, interest rate, credit rating, indicators); the rest are desk-local and drift back to their start value.
- **Results:** typecheck OK, build OK, vitest 69 files / 557 tests, 30y sim 0 violations, UI phase13–16 + phase20 pass at 360/412.
- **Next:** awaiting direction.

## Phase 83 — תמורות קואליציוניות מוצעות (expanded coalition-negotiation sheet)
- **Built:** collapsible "תמורות קואליציוניות מוצעות" section in `CoalitionTalks.tsx` with six concession groups: existing portfolio, new ministry (name + 3 presets; deficit + trust cost), deputy minister, deputy-with-minister-status, new special committee (name + presets), flagship bill (open bill or generated proposal, marked "הסכם קואליציוני"). Live acceptance bar, trade-off pills, deal summary, sticky footer summary; PM final-approval gate kept.
- **Engine:** `src/engine/strengthen.ts` (`strengthenChance`, `strengthenCoalition`, `flagshipOptions`, `canNewCommittee`), `CAREER61_STRENGTHEN` extended, additive types `Ministry.ministerialDeputyIds`, `BillX.deal` (no schema bump). Tunables in `config/strengthen.json`.
- **Files:** CoalitionTalks.tsx, strengthen.ts, actions.ts, types, LegislationSheet.tsx + Legislation.tsx (deal badge), tests/strengthen.test.ts (+3), scripts/phase19ui.cjs.
- **Results:** typecheck OK, build OK, vitest 68 files/550 tests, 30y sim 0 violations, UI phase10–19 pass at 360/412.
- **Next:** awaiting direction.

## Coalition talks with portfolio offers + Yesh Atid chair (Phase 82, done)
- "משא ומתן לחיזוק הקואליציה" (renamed everywhere). The button opens a sheet (`src/components/CoalitionTalks.tsx`): pick an opposition/external party, offer up to 3 cabinet portfolios (vacant ones, or held by someone other than the PM, which are reassigned), live deal preview (`+N מנדטים לקואליציה`, offered portfolios, acceptance chance, PM approval gate), sticky one-line summary + submit.
- New engine action `CAREER61_STRENGTHEN` (`src/engine/strengthen.ts`, `config/strengthen.json`, docs/BALANCE.md): costs 1 action; only PM / minister / chair of a coalition party (others see the lock text). Non-PM must pass the PM approval roll, then the party rolls (seeded `Rng`). On success the party joins the coalition (leaves external support), offered portfolios go to its most influential members (current holders are dismissed, their party loses satisfaction), authority agreements are signed, event logged. No schema change.
- Yesh Atid showed `יו"ר: —` because its recorded `leaderId` is empty in the roster. Display now uses `partyChairName` (recorded leader, else head of the party's own list even if no longer an active MK) = יאיר לפיד. Roster data untouched.
- Tests: `tests/strengthen.test.ts` (access lock, chance cap, join + portfolio transfer, determinism, chair name), `scripts/phase18ui.cjs` (360/412, MK and PM paths).

## Architect mode UI rebuild (Phase 81, done)
- Shared shell `src/components/ArchitectShell.tsx`: `ArchitectTopBar` (one 48px amber row: wrench + "מצב ארכיטקט" + "הקריירה מושהית" + undo/redo + "חזרה לשחקן", replaces the 3-line hazard banner), `ArchitectModuleTabs` (11 one-tap tabs, left fade), `ArchitectPendingBar` (floating "N שינויים ממתינים · בטל · שחזר", tap opens the change log), `ArchitectBottomSheet`, `ArchitectEditCard` (slider + steppers + delta), `ArchitectMetricEditor` (draft metrics applied with one "החל").
- Architect bottom nav is now 5 items (ארכיטקט, כנסת, ממשלה, מפלגות, עוד); `pb-28`-equivalent clearance; hub tabs hidden in architect (the module strip replaces them).
- Hub: balanced 2x3 grid + full-width "פקודות במאי" card; the old studio/inject/autonomy/scenario tools sit in a collapsed "הזרקה, אוטונומיה ותרחישים" section.
- Economy / Security: editable metric cards (existing `setEconomy` / `setIndicator` ops). Politicians: row opens a bottom sheet with the permanent satire banner for non-fictional characters. Storylines: empty state with 3 one-tap inject chips (budget crisis, northern escalation, general strike). Legislation: compact collapsible bill cards with ONE row of 4 actions. Knesset/Coalition/Opposition: same bodies as the career shell (accordion, stacked cards) plus architect-only PM select, per-party edit sheet (seats via `setPartySeats`, status via `setCoalition`) and "אימות מאגר". Government: tap a ministry to rename / appoint / dismiss in a sheet. Commands: example chips with left fade, 44px.
- Not done: per-tile pending badges on the hub; Elections still the legacy page (no bottom-sheet seat editor); no data/engine/roster change.
- Test: `scripts/phase17ui.cjs` (360x800, 412x915); `phase15ui.cjs` updated to 6 hub tiles.

## Knesset area redesign (Phase 80, done)
- Career mode only (architect/sandbox keep the legacy hub). One shared shell `src/components/KnessetShell.tsx`: single header row + 7-tab strip (מליאה | רשימה | קואליציה | אופוזיציה | חוקים | ועדות | שדולות), left-edge fade, active tab scrolled into view. Routes `m-knesset`, `knesset`, `coalition`, `opposition`, `m-bills`, `m-committees`, `m-lobby`.
- `src/pages/KnessetArea.tsx`: plenum (status strip + 2x2 tiles with counters + speech + institutions), party-grouped accordion list (`#n` list-slot pills, first 5 + "הצג עוד", search auto-expands, list/map toggle, read-only), coalition (read-only PM card, majority bar with dashed 61, metrics, stacked party cards), opposition (multi-colour seat bar + stacked cards).
- Coalition negotiation card: locked for a regular MK; PM / minister / coalition party chair get "פתח מו"מ" which only opens the government partners screen (`govPick.view`), final approval stays with the PM. PM select and coalition toggles exist only in Architect mode.
- Bills: compact expandable cards (collapsed: stage pill + forecast bar; expanded: pipeline, pills, vote buttons, tools); first active bill open by default.
- Committees: since `g.committees` is empty until the engine creates them lazily, the screen shows a non-mutating preview of the standing committees; "בקש להצטרף" is disabled (no join action in the engine, none added). Special-committee initiative locked under influence < `SP.committee.influenceMin`.
- Lobbies: counter strip with 2 dots, support bar (share of the Knesset), 2-column grid on wide screens.
- No engine/roster/seat data changed. Test: `scripts/phase16ui.cjs` (360x800, 412x915).

## "עוד" menu, State of the Nation, Architect hub (Phase 79, done)
- Career mode: the bottom "עוד" button opens a real page (`src/pages/More.tsx`, route `more`): group "עיון ומוסדות" (הממשלה, הכנסת, המפלגה, מפלגות וח"כים, full-width "מצב המדינה") and "מערכת ושמירות" (שמירות וטעינה, הגדרות, amber "מצב ארכיטקט (עריכת עולם)" switch). "פוליטיקאים", "פוליטיקה ועלילות", "חקיקה וועדות" and "כלכלה וביטחון" are gone from every career menu and the desktop sidebar; a career deep link to any of them (`CAREER_HIDDEN` in `App.tsx`) lands on "עוד". Settings contain no world editors (no sliders).
- "מצב המדינה" (`src/pages/StateOfNation.tsx`, route `state`): 100% read-only, 4 tabs (סקירה / כלכלה / ביטחון / חברה וחוץ), bound to `g.indicators`, `g.economy`, `nationOf(g).security`; monthly deltas from `indicatorHistory`; link to the government foreign-relations screen. The protest level is derived (100 - (cohesion + trust)/2), as on the government hub; colour thresholds reuse `config/cabinet24.json` `ui`.
- Architect hub: `Architect.tsx` shows five module tiles (כלכלה וביטחון, פוליטיקאים, פוליטיקה ועלילות, חקיקה וועדות, מפלגות) only while Architect mode is on; the editing pages themselves are unchanged. Non-career (sandbox / Architect) navigation is unchanged.
- Small: "שמירות וטעינה" scrolls to the saves card (`settingsPick`); the PartyBureau "לעיין בח"כים" button points to the directory.
- Tests: `scripts/phase15ui.cjs` (360x800, 412x915): menu items, deep links, 4 state tabs read-only, no overflow, clearance above "סיום החודש", architect hub with 5 working modules.

## MK list order by `listPosition` (Phase 78, done)
- New optional `KnessetMember.listPosition` + `listPosition` on every `ROSTER_26` entry (explicit instruction from the owner to edit roster data). Equals the original list slot, except in the Government-38 composition: the Yashar! replacement (ניר חג'בי) takes slot 6, the six ex-Beyachad MKs take 22-27, Yesh Atid takes 1-5, Zehut = 1 and the Religious Zionists 1-5 (`applyListPositions`, called from `applyGovernment38`). The blank-elections world keeps the original lists. Older saves fall back to `originalListPosition` (`listSlot`).
- `sortMksByListPosition` now orders strictly by `listPosition`; the `#n` pill in the directory shows the real slot. Party label "הציונות הדתית – זהות" is now "הציונות הדתית" (Zehut is its own faction). No MK added/removed/renamed; spellings and Norwegian-law replacements not in the source (e.g. רון ברקאי) were NOT added (unverified).
- Tests: `tests/listposition.test.ts`, `tests/listorder.test.ts` (120 seats, strictly increasing slots, no duplicates).

## MK list order (done, Phase 78)
- Every party MK list is ordered by the official Knesset-26 list slot already stored on each member (`originalListPosition`, from `src/data/knesset26.ts`, unchanged). Helper `sortMksByListPosition(mks, partyId)` in `engine/members.ts` (UI only, engine order untouched): own-list MKs first by slot, then MKs who joined from another list by their original slot. Applied in the directory, party bureau, war room, rebels card, Architect and Commands pickers (the Knesset seat view already sorted by slot). Each directory row shows a `#n` slot pill (rank in the party's current list).
- `mkInitials` fixes avatar initials ("יאיא (יאיר) פינק" gives "יפ"); the MK list has `pb-24`.
- No roster data was changed: the slots in the data file match the supplied order for all parties checked. Tests: `tests/listorder.test.ts`.

## Parties / People / Party Bureau architecture (done, Phase 77)
- One read-only directory "מפלגות וח"כים" (`src/pages/Parties.tsx`, route `parties`, nav label updated): party chips, card + KPI tiles, tabs ח"כים / עמדות / היסטוריה, MK search, MK rows open a read-only `MemberSheet`. No edit/delete/bureau buttons in a career.
- **Every world-changing edit is Architect-only** (`g.architect?.active`): PartyEditor, delete, old WarRoom (split/merge/dissolve any party), moving an MK, appointing a leader, marking rebels, rename/colour/leader override.
- "לשכת המפלגה" (`/m-bureau`, `src/pages/PartyBureau.tsx`) and "התפלגות ומיזוג" (`/m-split`) now live inside the player's party hub (`m-party`). MK: locked "הדרך ללשכה" card (chair-power bar, thresholds roles/ideology/structure from `partyAccess`, Knesset-law callout). Chair: power strip + hint, tabs סקירה / הנהגה / אגפים / אסטרטגיה; "+ מנה" opens an MK picker; internal election; wings: input + single-line "+ צור אגף" + 3 template chips; strategy: template chips + editable text, gated by `partyAccess`.
- Legal split (`src/engine/legalSplit.ts`, `CAREER61_LEGAL_SPLIT`, `config/legalsplit.json`): Knesset Law s.59(1) as a game model: required = max(2, ceil(seats/3)); aligned = the player + MKs whose trust >= camp alignTrust. 2-step confirmation (notice to the House Committee, then final), costs 1 action, the player moves to the new faction. s.59(2),(3) are shown but not modelled; free merging of parties is Architect-only (merge tab is informational). Law text is a game description, not legal advice; parameters are `verified:false`.
- Tests: `tests/legalsplit.test.ts` (3), UI: `scripts/phase14ui.cjs` (360x800 and 412x915; MK, chair, architect).

## Government screens redesign (done)
- Shared `SubHead` (`src/components/GovParts.tsx`): every sub-screen has ONE compact row (Lucide icon + title, 44px "הממשלה" back pill); the old 88px back bar and duplicated titles are gone. `Government24.tsx` pages: hub, desk, custom, actions, policy, partners, foreign, cabinet, brew.
- Hub: header + "רה"מ" pill, 5 level-coloured national metrics (protest inverted), role banner ("ח"כ · ללא תיק" + "איך מקבלים תיק?", or an emerald portfolio badge with the ministry score), balanced active grid (press|partners, foreign|cabinet, brew wide, no orphan) and a separate dashed "נעול לשרים ורה"מ" section (promoted to the active grid once the player holds a portfolio).
- Locked states (`LockedCard`): amber lock, what the screen unlocks, "הדרך לתיק בממשלה" progress (camp power `k.camp.power` out of `P67.camp.ministerPower` = 55), CTAs "לחזק מחנה במפלגה" (hand-off `src/store/partyPick.ts` opens the party camp tab) and "לראות את הרכב הקבינט".
- Minister/PM: desk banner (portfolio badge, ministry score, actions left), urgent dilemma cards with impact chips, shortcuts; "החלטה משלך" now has template chips and a live impact preview (`previewCustom` in `engine/cabinet24.ts`, same maths as `customDecision`); the foreign minister's actions link to the foreign screen. No ministry budget is shown (the game has no per-ministry budget; not invented).
- Press tiles ("אנשים ותקשורת"): the cost/status pill now sits in a row next to the icon, so it can never overlap the title at 360 or 412px.
- Partners: summary strip (seats, partners, stability), labelled "כספים" buttons (Lock + tooltip when not PM/finance).
- Foreign relations: 18 countries (data/foreign.json, `c-*` ids; all numbers and tags are game assumptions, verified:false) replace the 7 abstract actors; ISO pills (no flags), search, region chips with counts 18/8/7/3, colour-coded score + bar, labelled "ביקור" button (disabled for non-ministers; Iran = "אין יחסים", also refused by the engine), accordion briefing, bottom sheet (bars, impact on national metrics, official visit / special envoy = negotiate / public statement = pressure). `ensureNation` back-fills the new actors into older saves (additive, no schema bump; SCHEMA_VERSION stays 19). `world1219.foreignBoost` now only `c-us` coop +2 (the EU boost is already in the spec values).
- Cabinet: collapsible institutions bar, search + chip strip with left fade, 24 compact ~72px rows (avatar, name, "שר (מפלגה)", score bar, score pill) that expand on tap; advanced structure button for everyone (the old page enforces its own access). Page height dropped from ~4,300px to about half.
- Brew: header with count, chips הכול/משברים/הזדמנויות, cards with type pill, countdown badge with clock icon, full-width 48px action button. Hub tile counts "N משברים דחופים" (crisis erupting within `ui.urgentBrewMonths`).
- Global fix: `:where(main button){min-height…}` defaults moved into `@layer base`; before, this unlayered rule silently overrode every Tailwind `min-h-[44px]`/`min-w-[44px]` on raw buttons (they rendered 32/40px). Raw buttons now honour their utility classes.
- Config: `config/cabinet24.json` `ui` block (colour thresholds, urgent months).
- Checks: tsc, vitest (+6 in tests/govscreens.test.ts), sim 0 violations, `scripts/phase13ui.cjs` ALL PASS at 360x800 and 412x915 for an MK and a minister (real-MK opening); phase10ui/11ui/12ui still ALL PASS.
- Deviations: no ministry budget figure; the Iran visit button is disabled rather than hidden; the minister state was verified with a real-MK opening (defence minister), so the foreign-minister visit path is covered by the engine test (PM visit) rather than a screenshot.

## Map upgrade + "מוקדי קרב" (done)
- `מפה` (`src/pages/MapPage.tsx`): one-row header (Map icon, "מפה", "מודל משחקי" pill), 3 layer tabs `מי מוביל | החוזק שלי | מוקדי קרב` (the old "השכנות" layer is removed), a control row (2-position source toggle `הסקר האחרון | הבחירות` with a Lock/disabled state when there is no election in history, plus a MapPin "סיכות" switch), layer-specific legends (single-row party strip with left fade / intensity scale / 3-dot battle legend).
- New map art (`src/data/mapShapes.ts`): 7 smooth regions from hand-placed lon/lat vertices with Galilee and Dead Sea water and muted sea labels; schematic, not cartography (Gaza is not drawn). Map height `min(380px, 100svh-470px)`, so the selected-region card is above the fold at 360x800 and 412x915.
- Labels: names inside the large regions; callout pills with leader lines for חיפה, מרכז הארץ, גוש דן (in the sea) and ירושלים (east), no clipping. `החוזק שלי` adds the percentage; the other layers show names only.
- Pins: coloured by severity (red high/critical, amber moderate, sky low), placed at region corners, with an 17-unit invisible hit area; tapping opens a bottom sheet (severity, outlet, region, date, headline, 2-line summary, "לכתבה המלאה בחדשות", simulation note).
- `מוקדי קרב` (`engine/regions.ts: battleOf/newsPins`, config/regions.json `battle`): tension (a high/critical headline pinned on the region) > swing (top-2 gap < 5%) > stable. Card: kind title, multiplier pill, top-2 gap with party names, a burning-issue label per region (design assumption, verified:false), and `צא לסיור ממוקד ב<אזור>` which preselects the region in the field tour (`store/tourPick.ts`). **Gameplay:** a regional tour in a swing/tension region gives x1.5 regional support (`social.ts visitAction`), shown as a "מכפיל xN" badge on the tour's region card.
- Toasts moved globally to the bottom (above the end-month pill), so they no longer cover headers or the map.
- Checks: tsc, vitest (+2 tests in tests/mapbattle.test.ts), sim 0 violations, `scripts/phase12ui.cjs` ALL PASS at 360x800 and 412x915. Old scripts phase67/phase62a updated.
- Deviations: map height is capped by viewport height (about 330px on 800px screens); the callout set also includes מרכז הארץ (the strip is too narrow for an inside label).

## News hub flatten (חדשות) (done)
- `src/components/NewsHub.tsx` replaces the nested news/media screens in career mode: ONE header (Newspaper icon + "חדשות" + "סימולציה בדיונית" pill) and ONE 4-tab bar `חדשות | סקרים | כלי תקשורת | כרוניקה` (`ntab-*`). The standalone `/media` page (non-career) is unchanged.
- חדשות: slim collapsible summary bar (weather + top-2 poll, expands to the full masthead/weather/poll), topic strip with left fade (הכול, הפיד, ביטחון, פוליטיקה, כלכלה, חברה, חוץ; "הפיד" shows the feed), headline cards with outlet pill, topic, severity, dd.mm.yy date, 2-line summary.
- סקרים: month-1 dashed placeholder (no flat lines), trend chart from month 2 with a single-row scrollable legend, sorted seat table (delta vs previous poll, own party highlighted "(שלך)"), then "דעת קהל" bars coloured red <40 / amber <55 / emerald, number + monthly trend inline, dashed average line.
- כלי תקשורת: search with clear, one combined chip strip, ~115px cards (stance pill red/slate/emerald, inline exposure, labelled "בקש ראיון" and "לאתר" buttons), disclaimer line.
- כרוניקה: 2x2 KPI tiles with trend badges (lower is good for inflation/unemployment/deficit/rate), 3 bullets, "הרחב נתונים מלאים" toggle, then the chronicle list.
- New additive optional state `career61.newsHist` (opening snapshot + one per month end, max 24: seats, opinion groups, macro KPIs; `src/engine/newsHist.ts`). No schema bump. Trend badges show 0 until a second snapshot exists.
- Strip fades now sit on the left edge (RTL scroll direction) here and on the קשרים screen.
- Not changed: global toast position (still under the top chrome, dismissible and short-lived).
- Checks: tsc, vitest, sim 0 violations, `scripts/phase11ui.cjs` ALL PASS at 360x800 and 412x915. Old scripts updated for new testids (phase71, phase63c, media, shots, phase1ui). Pre-existing unrelated failures: phase71 "institutions + security cabinet", phase63c (hub tile `grp-public`), phase73 checklist rows.

## "קשרים" (formerly "בחוץ") upgrade (done)
- Bottom nav + header renamed to **קשרים** (Handshake icon). Two tabs: `אנשי קשר` | `גופים וארגונים` (`src/components/Contacts.tsx`, replaces `CrmPanel` + inline org cards).
- People tab: free-calls strip with 3 dots + meetings pill, search (name/role/outlet) with clear, single-row 8 category chips with live counts and left fade, compact ~150px cards (one trust bar with ticks at 45 gold / 50 emerald, max 2 truncated want/persuade chips, call + meeting buttons with done-this-month pills, "מומלץ השבוע" for the highest-trust non-real contact in [40,50), "בדיוני" pill only on fictional ones). Tap opens a dossier bottom sheet: full gauge + milestones 45/50/75 with points remaining, want/persuade, call/meeting impact preview, contact history, recruitment box, sticky actions.
- **Recruitment** (`CAREER61_RECRUIT {contactId}`, config/contacts61.json): party leader only (the game has no separate "organization head"), requires an in-person meeting (`crm.met`, new additive optional) + trust 45+, costs 3 political capital + 1 action, gives reputation +2, network +1.5, local standing +1, records `crm.recruited`. Hidden for journalists/real people. No seat figures are invented.
- New additive optional state `crm.met/hist/recruited` (no schema bump). Contact history keeps the last 8 entries.
- **Real journalists** (`src/data/mediaFigures.ts`, 9 names + outlets from the owner's brief, `verified:false`): neutral lean 50, generic role-based want/persuade, no biography or personality claims, satire disclaimer on each card + the line "דמויות תקשורתיות משולבות לצורכי סימולציה סאטירית בלבד". Not recruitable.
- Orgs tab: sub-filters (הכול / כלכלה וועדים / חברה ואזרחות / ביטחון ומילואים / שלטון מקומי), compact cards with stance pill (אוהד ≥55, נייטרלי ≥35, מתוח), relationship bar with marker at the ask threshold, meet/ask buttons, bottom sheet with fit, gains and last meet/ask months. Engine (`outside.ts`) unchanged.
- Checks: tsc, vitest (+4 tests in tests/contacts.test.ts), sim 0 violations, `scripts/phase10ui.cjs` ALL PASS at 360x800 and 412x915. Old scripts phase63a/phase67 reference the removed testids only partly (`grp-outside` hub tile is gone since earlier phases).

## Staff & polls, achievements & background (done)
- **צוות וסקרים** (2 tabs): `צוות` = one-row slot/capital strip with an info sheet, compact hired rows with `פטר`, role filter + sort pill, 2-column candidate grid with three thin stat bars, explicit disabled reasons (`אין משבצת פנויה` / `חסר הון פוליטי`) and cost on the button. `סקרים` = 3 KPI tiles, trend sparkline (dotted preview in month 1), strong/weak region chips, horizontal mandate bars with the player's party highlighted + `המפלגה שלך · מקום N`, compact goal card.
- **הישגים ורקע אישי** (2 tabs): `רקע` = read-only bio card with `ערוך ביוגרפיה` bottom sheet, vertical timeline, compact pledges/retire rows. `הישגים` = career ladder stepper + 2-column achievement grid with live progress (`achievementProgress` in `progress61.ts`), gold completed cards.
- Header title shrinks to `text-xl` below 400px so long titles don't truncate.
- Checks: tsc, 521 tests, `scripts/phase9ui.cjs` ALL PASS at 360x800 and 412x915, sim 0 violations.

## Party hub unification (done)
- **המפלגה**: one-row header (Flag icon + back pill), adaptive summary (full ~90px strip on `ארגון ומטה`, one slim line on the other tabs), single-row 4-tab grid (unclipped at 360px).
- `ארגון ומטה`: 2-column institution tiles with level dots, next-level bonus and a compact build button; unaffordable shows the missing capital.
- `מחנה ופריימריז`: camp card with a gold "תיק שר מובטח (55)" marker, top-3 MK chips + `+N נוספים` bottom sheet, side-by-side rally/ultimatum, segmented list-method switch, compact primaries row.
- `הסברה`: 5 uniform cards. New speech kinds `video` (₪3K), `article`, `message` (free, once a month, no action) in `config/speech61.json`; `speech61.ts` supports `funds` and `free`.
- `מהלכים`: removed the duplicate `נותרו` badge and the field note; sections `זמין עכשיו` / `יעדים נעולים` with live requirement progress bars (influence 40, recognition 50).
- Checks: tsc, 520 tests, `scripts/phase8ui.cjs` ALL PASS at 360x800 and 412x915, sim 0 violations. Known: `scripts/phase73.cjs` 'checklist rows' assertion already failed before this change (month tasks, unrelated).

## Field & public activity unification + briefing (done)
- Toasts now sit below the sticky top chrome (`--chrome-h` via ResizeObserver) and never cover the player name / action counter.
- **שטח ופעילות ציבורית**: one-row header with Megaphone icon, removed the `נותרו 3/3` badge; flagship card has a background-specific icon, is compact on `שטח וציבור` and collapses to a slim expandable bar on the other tabs.
- `שטח וציבור`: featured `סיור בשטח` card first (opens TourPage, back pill returns to the field page), then demo, NGO, house meeting, petition, new `קמפיין דיגיטל ושלטי חוצות`.
- `מימון ומעמד`: + `מימון המונים` (crowdfund) and `פורום מדיניות`. `חוץ-פרלמנטרי`: sitting MKs get 3 cards (movementLink with faction-tension risk, students, volunteers).
- **אנשים ותקשורת**: tour tile removed; 4th tile is `תדרוך / הדלפה לעיתונאי` (bottom sheet: goal, real outlet, trade-offs; action `CAREER61_BRIEF`, 1 action, 20% source exposure).
- Config: `config/field.json` (6 new acts), `config/tour61.json` (`brief`, roundtable cost fixed to 2 = ₪2K since funds are in thousands).
- Checks: tsc, 518 tests, `scripts/phase7ui.cjs` ALL PASS at 360x800 and 412x915, 30-year sim 0 invariant violations. Screens in `test-results/p7-*.png`.
- Known: the toast still overlaps the page title row for a few seconds (by design, below the chrome).

## People & media upgrade (done)
- **אנשים ותקשורת**: 2x2 bento (פגישה, רשתות חברתיות, ראיון בתקשורת, סיור בשטח) with arena-colored icons and cost pills; the four flows are now full pages with a one-row header and a `אנשים ותקשורת` back pill (they were sheets). Feed `ברשת · פיד פוליטי`: deduplicated, role/party-aware posts (no two identical texts), party-colored avatars, `הגב` once a month (free, small recognition boost).
- **פגישה**: quick filters (הכול, איתך ב-61, קואליציה, אופוזיציה, יו"רי ועדות) on top of the existing search and group-by; rows show `איתך ב-61` / `יו"ר ועדה` / `שר` badges and a color-coded trust pill.
- **רשתות חברתיות**: 2x2 platform grid (no emoji), 3-way format toggle, live forecast chips computed from the engine formula (exposure, followers, storm risk), last-post card.
- **ראיון בתקשורת**: filters, outlet cards with exposure bars and stance pills, docked style + launch panel above the nav (end-month pill hides while docked); spelling fixed (`רגוע וענייני`, `יציאה לראיון`).
- **סיור בשטח**: 4 tabs (אזורים, אוכלוסיות, אתרים, מבצעי שטח), select a target then one docked CTA naming it, shared modifier (quiet vs media crew). **Bug fixed**: regional support showed 0% because only the top five parties per region were kept; it now reads the full poll. Five new sites; four missions with new engine action `CAREER61_MISSION` (mayor sheet from the CRM mayors).
- Deviation: audiences are the 8 real electorate segments (not reservists/self-employed/farmers/elderly/tech as separate segments) because the election model is built on them; new voter segments would change election results and need their own phase.
- Checks: tsc, 516 tests (5 new in `tests/tour61.test.ts`), `scripts/phase6ui.cjs` at 360x800 and 412x915 all pass, 30-year sim: 0 invariant violations.

## Parliament upgrade: lobbies, committees, legislation screen (done)
- **שדולות**: one-row header with `X / 2 שדולות` pill and `בכנסת` back pill, lucide icons (no emoji; `config/lobbies.json` icon = lucide name), `מומלץ לרקע שלך` (per background, `config/special61.json` recommend) with cobalt `+ הצטרפות · פעולה`, chips with member/party counts and the real engine value (65% of members back your bills on the topic). New: **הקמת שדולה חדשה** (topic, editable name, optional cross-party co-chair; 1 action, influence >= 8, takes a slot; `+12%` topic bonus; +1 influence/month), founded lobbies pinned on top with gold `יו"ר השדולה` and `כינוס כנס שדולה` (once per 3 months, real-outlet coverage).
- **ועדות הכנסת** (new route `m-committees`; the tile used to open the bills screen): status strip, committee cards (chair, bills in debate, ripeness bar, hearing/persuade/reservation via the existing CommitteeSheet), special committees on top with a gold `ועדה מיוחדת · בראשותך` badge and chair perks (זירוז דיון, עיכוב, דיון חירום פתוח לתקשורת). `יוזמה להקמת ועדה מיוחדת` sheet with a live approval-odds meter; coalition path: a saved demand is granted when the government forms (mid-tier, reputation >= 40). Special committees also appear first in the institutions card and attract new bills of their topic.
- **חוק או הצבעה**: back pill to `בכנסת`, one-row tabs with counts, duplicate "הצבעות במליאה" section removed: every bill is one card (committee, sponsor, topic, one-row 4-step stepper, green/gray/red forecast bar with a 61 marker, stat line with abstentions, line/public chips, colored vote row, 4-pill toolbar; locked language check shows an inline prompt with a link to staff).
- Engine: `lobby.ts` (found/convene, custom lobbies), `special61.ts` (new), actions `CAREER61_LOBBY_FOUND`, `CAREER61_LOBBY_CONVENE`, `CAREER61_SPECIAL`; additive optional state (`lobby.custom`, `Committee.special`, `committeeDemand`, `committeeNote`), so no schema migration. Numbers in `config/special61.json` (verified:false), documented in docs/BALANCE.md.
- Not done: the demand is a saved wish granted automatically at government formation, not a bargaining screen inside the coalition-formation UI.
- Checks: tsc clean, 511 tests (5 new in `tests/special61.test.ts`), `scripts/phase5ui.cjs` at 360x800 and 412x915 all pass, 30-year sim (seed 42): 0 invariant violations.

## Month + Knesset screens redesign (done)
- HUD: icons in the four stat labels and a 61-segment bar toward 61 MKs (sky = with you, amber marker on the 61st) with the "חסרים X ל-61 · חודש Y" label under it (hidden when the HUD is slim).
- `סיום החודש` pill is centered above the nav (sky glow border while actions remain, cobalt pulse at 0).
- החודש שלי: flagship `מוקד החודש` (cyan border, corner accents, radial glow), `סולם קריירה` card with a segmented bar and check/dot goal rows, 2-column bento grid of 6 hubs with arena-coloured icons and live badges (open bills on `בכנסת`, open pledges on `הישגים`; no invented counters for the other tiles), slim muted `סטודיו במאי` row.
- בכנסת (and every sub-screen): title and back pill on one row; `עבודה פרלמנטרית` label; featured `חוק או הצבעה` card with "N הצעות פתוחות"; `ועדות` + `שדולות` side by side; compact `נאום במליאה` (segmented tone + tone preview chips derived from `config/speech61.json`, topic + action on one row); `קואליציה` + `אופוזיציה` tiles; `הכנסת ה-26...` card with leadership strip, 3-row committee table and an expand toggle (cabinet, deputies, source note).
- Bug found and fixed on the way: content wrappers in `.arena` had `z-index: 1`, trapping every full-screen sheet (meeting picker etc.) under the sticky HUD so the sheet's own title/close button were hidden. Sheets now cover the HUD properly.
- Checks: tsc, 506 tests, `scripts/phase4ui.cjs` (360 and 412) all pass; phase2ui, phase3ui, phase3b updated and passing.

## Fixes after phone testing (done)
- Top chrome (header + HUD) is now opaque with a soft shadow: scrolled content no longer shows through the HUD (was visible over the "חברי כנסת / פעילי מפלגה" tabs).
- Meeting picker: "קבץ לפי" selector (ללא / מפלגה / רמת אמון / חשיבות; testids `mp-by-*`, sections `mp-group-section`). Party = by seats, trust = bands, importance = ministers > committee chairs > committee members > others; sorted by trust inside each group. Default stays flat.
- `יומן החודש` strip removed from the month screen for now (component `MonthStrip` kept in `MonthFocus.tsx`); the monthly-tasks scripts that expect it (`phase62a`) are obsolete.
- Checks: tsc, 506 tests, `scripts/phase3b.cjs` and `phase3ui.cjs` pass at 360 and 412. Old scripts `phase61a/62a/63a/63b` are stale against later UI changes and were not repaired.

## Emoji cleanup (done)
- All remaining pictograph emojis in the UI replaced by lucide icons (1.75 stroke): locks, wrench, trophy/medal/target, coins, refresh, plane, dice, landmark, the three advisor fields, the six command categories and the political-weather glyphs (testid `weather` now has `data-wx`). Only 🇮🇱 remains (header, home, ceremonies). Plain typographic marks (✓ ✗ ⚠ ● ○) inside text strings were left as they are.
- Checks: tsc clean, 506 tests, phase2ui/phase3ui pass, a 17-route scan at 360px finds no pictograph emoji in visible text and 0 console errors.

## UI/UX upgrade, Phase 3: game feel and pacing (done)
- Month-end edition (`MonthEdition` in `Hud61.tsx`): the report modal is now "מהדורת סיכום חודש": masthead, lead headline + secondary headlines, poll line, momentum badge + "סיכון כותרת" chips, "בחודש הבא", and the old detailed cards folded under "הפירוט המלא" (testids `month-edition`, `month-summary`, `summary-*`, `edition-continue`). Full sheets are now opaque (`.sheet-full.card`).
- Month screen: `מוקד החודש` card first (`FocusCard`: pending decision > overdue pledge > first open task > end month > free month), momentum badge + risk chips (`PulseChips`), `יומן החודש` = 3 slots strip (meeting / law / post, same testids `task-*`, `tasks-count`) instead of 3 list rows, and a WhatsApp-style `הודעות` inbox (advisor advice + open pledges as bubbles, 3 shown, rest behind "עוד").
- Logic is read-only and deterministic in `src/engine/focus61.ts`; thresholds in `config/focus.json` (documented in `docs/BALANCE.md`): momentum = public trust now vs 3 months ago (+/-2); risks: integrity <40, trust <35, reputation <35, funds <0, broken or overdue pledges. No state changes, no schema change.
- Haptics: `src/utils/haptics.ts`, OFF by default, toggle in Settings (`haptics-toggle`), stored in localStorage on the device (not in saves). Buzz on HUD changes (good/bad), edition open, focus/slot taps. Only works where `navigator.vibrate` exists (Android Chrome; not iOS).
- Not done / deviations: the advisor "messages" are read-only bubbles (tap opens the relevant screen); there is no reply flow. Progressive disclosure is limited to the focus card, 3-slot strip and collapsed inbox: the lower topic list was left as is to avoid breaking navigation.
- Checks: tsc clean; 506 tests (5 new in `tests/focus61.test.ts`); `scripts/phase3ui.cjs` (360x800 and 412x915) all pass: focus card above the fold, 3 slots >=44px, edition opens/closes, no overflow, haptics toggle, 0 console errors; `phase1ui`, `phase2ui`, `phaseA12`, `phaseC123` pass. Not run on a real phone.

## UI/UX upgrade, Phase 2: hierarchy, scene identity, navigation (done)
- 2.1 Arena identity: `--arena-accent` is set on `#main` per route (`ARENA` map in `App.tsx`): sky `#38bdf8` = month/Knesset, crimson `#e11d48` = government, red `#ef4444` = news/media, amber `#f59e0b` = field/party, emerald `#10b981` = outside/lobby/map. Rendered as a soft top glow (`.arena::before`) and a 2px stripe under the top chrome (`arena-stripe`). Gold stays for the 61 threshold only.
- 2.2 Vertical space: action dots + `n/m` moved into the header (`ActionDots`, testid `actions-left`); `סיום החודש` is now a floating pill (docked start side above the nav; compact secondary style while actions remain, glowing cobalt with `end-pulse` at 0 actions; reduced-motion: no pulse); the whole top chrome (header + HUD) is sticky and the HUD collapses to a ~36px strip (icon + number) on scroll down and expands on scroll up / near top (`useSlimHud`: thresholds 10/14/90px + 450ms lock so the layout shrink cannot re-trigger it). Delta pills still anchor to their box. Bottom padding of `main` 9.5rem -> 8rem.
- 2.3 Icons: career month rows, public rows, tasks, badges, feed counters, report card and HUD use lucide (1.75 stroke, 16/18px). Emojis remain in some secondary screens (Career61End, Government24, Commands, Director, Knesset, CabinetPanel, Newspaper weather) and 🇮🇱 in header/home: not yet converted.
- 2.4 Org cards: already had level bars, one-line next-level benefit, cobalt CTA vs muted outline with missing capital (Phase 1); verified, no change.
- 2.5 Home: continue banner (only with a saved career) -> primary card `קריירה ל-61` -> `מצב במאי / ארגז חול` -> 4-button utility row (טעינה / עולם חדש / הגדרות / אודות); saved worlds moved into a bottom sheet (`open-load`). `אתגר השבוע` is a small link (`weekly-open`).
- Checks: tsc clean; 501 tests; `scripts/phase2ui.cjs` (360x800 and 412x915) all pass: no overflow, utility row >=44px, dots in header, pill 127x44, HUD 80->~37px and back, arena accents, 0 console errors; `phaseC123`, `phaseA12`, `phase1ui` pass. `phase61a/62a` scripts fail on an ambiguous `getByLabel('רקע')` (pre-existing, from the biography field added earlier).
- Not run on a real phone. Next: Phase 3 (awaiting approval).

## UI/UX upgrade, Phase 1: mobile polish (done)
- Tokens: `.btn` 44px (btn-sm 40), `.chip` and every `.seg` tab 40-44px; display-only tags use the new compact `.stat-chip` (26px, 11px bold, `@layer components` so utility colours win).
- `PillTabs` (`ui.tsx`): scrollable rail with snap, edge fade mask and auto-scroll of the active tab into view. Used for `מדיה וסקרים` (4 tabs), the party area (4) and the news area (4). At 360 and 412 px all labels are fully visible (testids unchanged: `mtab-*`, `ptab-*`, `news-tab-*`).
- Flat lists: `ארגון ומטה` is now one card with divider rows (was a card per institution). Other screens were audited by eye; no other nested-card case found that justified a change.
- Flagship card: 3px gradient top stripe, labelled chip rows (עכשיו / ⏱ בעוד חודשיים with dashed chips), disabled state keeps text readable (opacity .72) with only the button disabled + amber banner.
- Delta pills: anchored under the HUD box that changed (אמון / השפעה / כסף / ח"כים איתך; other stats under the strip), 400ms emerald/rose flash on the number, reduced-motion safe; the floating `top-24` pills are gone.
- Not reproduced: a "clipped strip under the sticky header" on `מדיה וסקרים` (nothing visible at 360/412).
- Checks: `scripts/phase1ui.cjs` (360x800 and 412x915: no overflow, tap targets, org tab = 1 card, tab visibility, HUD pills) all pass; 501 tests; `export/design-guide.html` updated (flagship example, touch sizes). Phases 2-3 not started.

## "מדיה וסקרים": real outlets only (done)
The fictional outlets are gone. `src/data/realMedia.ts` is now the single source (id `r-*`, type, orientation, reach 33-92: tuning assumptions, `verified:false`); `OUTLETS` in `src/data/world.ts` derives from it. `src/engine/media.ts` + `config/media.json`: live attitude toward the player (`attitudeTo`: friendly/balanced/hostile from the player's party spectrum vs the outlet's orientation; unaffiliated = balanced), `govBiasFor` (outlet vs the governing coalition, used for headline tone), `outletNameFor` (every news item shows a real outlet; old/system items get a deterministic real one by category). Interviews: right outlet lifts right-leaning groups, center gives wider recognition, left lifts left groups, unaffiliated adds reputation (statesmanlike); friendly/hostile now follows the player's attitude.
- Schema 18→19 (`validate.ts` migration + test): fictional outlet names/ids in old saves (news, headlines, `nation.media.credibility`) map to real ones (channel→חדשות 12, paper→הארץ, patriotic channel→ערוץ 14, web→ynet, social→וואלה, radio→כאן 11).
- UI (`src/pages/Media.tsx`): one 4-tab row (חדשות / כלי תקשורת / דעת קהל / סקרים, `grid-cols-4`), orientation + format filters, outlet cards (type icon, type/orientation tags, thin reach meter, attitude, "בקש ראיון" jumping to the interview sheet with the outlet preselected, external-link icon), single disclaimer line. News cards show the outlet tag. The feed/newspaper no longer use made-up outlet names.
- Tests: `tests/media61.test.ts` (5), updated career61c/phase64a/phase5; `scripts/media.cjs`. 501 tests pass; 30-year sim: 0 violations.

## "שטח ופעילות ציבורית" – new career category (done)
New row on "החודש שלי" (`m-field`), replacing the old "מהלכי קריירה" screen. Engine: `src/engine/field61.ts` + `config/field.json` (all numbers `verified:false`), action `CAREER61_FIELD` (Zod, in `actions.ts`), state `Career61State.field?` (optional, additive: no migration), `Bill.fieldBoost?`. UI: `src/components/FieldPage.tsx` (header + "נותרו n/3", flagship background-action card, 3 segmented tabs, unified cards, region/topic/conference sheets, amber banner at 0 actions).
- שטח וציבור: demo, ngo, houseMeeting (region sheet, reuses `regionBonus`), petition (topic sheet, 2 months; success = news headline + lean bonus on the player's next bill in the mapped topic for 12 months), solidarity (bigger when an event is open, names it), court (coalition members: closeness −4, trust −3).
- מימון ומעמד: fundraiser (+funds, 12% risk), conference (econ/security; `statesman` adds reputation only for the ministerial-appointment gate).
- חוץ-פרלמנטרי (non-MK only; others see a note): movement (momentum grows monthly, converts to influence + list progress on `joinParty`), party join (existing picker).
- Removed from this screen: op-ed, social post (lives in "אנשים ותקשורת"), retire (stays in "הישגים"). Party tab "מהלכים" now holds only party/Knesset/media acts.
- Tests: `tests/field61.test.ts` (9), `scripts/field.cjs`, `scripts/field2.cjs`. 496 tests pass; 30-year sim: 0 invariant violations. Deviation: the flagship stays each background's own action.

## "מהלכי קריירה ופעילות" redesign (done)
`src/components/CareerMoves.tsx`: header with "נותרו n/3" badge; the background action as a flagship card (icon, "ייחודי לרקע", description, tag rows "השפעה מיידית" and "בעוד חודשיים" computed from `config/career61.json` + the delay split — green up / red cost); clean cards for field activity (demo, NGO…) and party/Knesset moves with icon, description, effect/exposure/risk tags and cost in actions; an extra-parliamentary track card ("הצטרפות למפלגה פוליטית", badge "מועמד חוץ-פרלמנטרי", button "בחר מפלגה" → party picker) shown only when the player has no party and is not an MK; a framed banner when no actions are left. Removed from this screen: "מאמר דעה", "פוסט ברשת" (lives in the people/media area) and "פרישה". Retirement now sits with a confirmation under "הישגים ורקע אישי" (`RetireCard`). `joinParty` is now allowed at stage 1.1 (`config/progression.json`) so an activist can join a party; `tests/career.test.ts` updated accordingly. The party-area redesign in the same spec was already done in the previous step.

## Party area redesign: "ארגון ומטה" moved into the party (done)
`src/components/PartyOrg.tsx`: the party area (`m-party`) now opens with a header card (party, seats, political capital bar with monthly gain, active institutions, organisational campaign power) and three tabs: **ארגון ומטה** (5 institution cards with icon, level badge, 3-step bar, what the next level gives, "חסרים X הון" in amber, build/upgrade button), **מחנה ופריימריז** (camp, primaries, faction chat, list tools) and **הסברה** (convention, recruit and activists speeches). The career moves list stays below the tabs. The old "ארגון ומטה" card is gone from the national-systems page in a career (kept in games without a career). Per-level gains shown are the real config values (`config/nation.json organization`); "campaign power" is the party's current campaign boost, not a made-up percentage.

## Policy moved to the Government area (done)
In a career, economic and security policy are no longer on the Economy / Security pages. They sit in the Government hub as a "מדיניות" tile (`src/components/PolicyDesk.tsx`) that appears only for the PM (both), the Finance/Economy minister (economic policy + budget approval) or the Defence minister (security policy). Games without a career keep the old cards.

## Raw data is read-only in player mode (done)
Verified and made explicit: indicators and economy/security numbers change only through decisions, laws, events and the monthly engine. Direct edits (`setIndicator`, `setEconomy`, world commands) exist only through `ARCHITECT_OP`, which throws outside Architect mode (test in `tests/phaseC78.test.ts`). Economy and Security pages show a "🔒 read-only" note in a career; the "commands" page is locked in a career unless Architect mode is on.

## Player mode vs Architect mode powers (done)
`src/engine/powers.ts` (`mayDirect`, `assertDirect`): in a career, an MK / activist can no longer set economic or security policy, approve the budget, replace committee chairs, or advance/force/kill bills with a click. Allowed: PM (economy + security), Finance/Economy minister (economy), Defence minister (security); everyone, inside Architect mode. Engine guards on `applyPolicy`, `setCommitteeChair`, `forceBillOutcome` (the headless sim and the career bill flow are untouched); the UI shows a note instead of the buttons. `tests/phase75.test.ts` now enters Architect mode where it forces outcomes; new test in `tests/phaseC78.test.ts`. Games without a career keep the old open controls. Not covered yet: the generic "economic tools" action list and other direct-edit pages — tell me if you meet more.

## Balance & playability check — fun-checks table (done)
`tests/funChecks.test.ts`: 8 bot careers (4 backgrounds × 2 seeds) × 18 months = 144 months. Results: months with nothing to decide **0%** (target 0); meaningful decisions per month **avg 6.94** (6 in 8 months, 7 in 136; target 4–7; counts the paid actions used, the monthly decision, and the 3 free month-screen tasks — so it sits at the top of the range); choices that print cost/timing **100%** (target ≥ 80%); seats always **120**, no negative stats; overdue delayed effects **0**. No engine changes; not an exhaustive play-test (bot is simple: it takes every available action).

## Open product decisions — owner answers
- **AI cost:** personal-use game → no daily cap on model calls (`config/aichat.json dailyLlmLimit: 0` = unlimited; the chat usage line shows only the count). BYOK stays: the key is entered in Settings and stays device-local.
- **Assumptions (owner did not answer, easy to change):** default model stays Haiku 5.5 (switchable in Settings); real people appear in opening data only through the fictional in-game events from A3 (no criminal/sexual/racist/violence/health/death content); character knowledge is hand-verified only, everything else `verified:false`.

## Phase C7–C8 — promises with teeth, visible progress (done)
- **C7:** `config/promises.json` + `src/engine/commitments.ts`. Promise-type coalition deals (rotation, the six C6 commitments) now carry `Agreement.dueDate` (12 months; rotation 18) and a tag. Monthly `agreementsMonth` (career `endMonth` and director month): an enacted law of the matching topic keeps the deal early (+6 satisfaction); at the deadline an unkept deal is broken (party satisfaction −14, loyalty −6, integrity −2, `broken_promise` memory for the party leader, a news item, log). "Status quo" is an *avoid* commitment: broken by any religion law, kept at the deadline otherwise. Portfolio deals are marked fulfilled on appointment. The deadline shows in the coalition screen. Characters bring it up: `ChatContext.reminder` (`reminderFor`) — a broken or open player pledge to that character, or the party's broken/pending coalition deal — and the offline `templateReply` appends it (deterministic). Chat pledges already had deadlines and trust penalties (phase 61-B).
- **C8:** `config/progress.json` + `src/engine/progress61.ts`. Month screen: stage bar (13-step ladder, next stage) and 2–3 goals computed from live state (laws passed, pledges kept, public trust, nearest open pledge deadline, next stage). 9 career achievements (`Career61State.achievements`, additive) unlock monthly, appear as a report card and on the achievements page. Ending (retire / lostSeat) now includes a legacy block (title, numbers, achievements) in the ending card.
- Tests: `tests/phaseC78.test.ts` (8); browser at 390×844 (`scripts/phaseC78.cjs`): stage bar, 3 goals, achievements list, no overflow. tsc clean, 479 tests, 30-year sim 0 invariant violations. No schema bump (additive optional fields).
- Deviations: rotation is not enforced by an automatic handover — it only breaks at its deadline if unkept; the legacy is also shown only in the ending card (no separate route). Topic mapping of commitments (periphery→society, draft→religion, housing→society, defense→security, cost→economy) is a game-design assumption.

## Phase C4–C6 — cabinet meeting, portfolio for a month, formation mini-game (done)
- **C4:** `whipOf` (cabinet24.ts): every proposal shows how the ministers lean (for / against / abstain, per faction), deterministic from party satisfaction, coalition stability and a stable hash (the proposing party always votes for). Each month turn AI ministers bring proposals from their own ministry (at least one, a second by chance; `T24.meeting`); the PM can **support** (+party satisfaction), **oppose** or **pull** (`CAB_PULL`, small bruise) at once. An item still open at month end closes on the current whip count (before: with a player-PM it stayed open forever). The player's own proposals still wait one month for the vote.
- **C5:** already existed since phase 68 (`CAB_TAKEOVER`: once a month, one action, the minister's party satisfaction and loyalty drop, the ministry's desk joins the PM's). Verified by a test; no change.
- **C6:** `src/engine/formation61.ts` + `src/components/FormationGame.tsx`. Mandate: **10 rounds of 4 days** (was 2 rounds × 3 weeks; career time still passes twice, every 5 rounds). An *offer* = join or external support + up to 3 portfolios + rotation + up to 4 commitments + a speech (costs 1 capital); its chance = base invite chance + bonuses (`election.json formation.offer`) with a live **4-level meter** (נמוך/בינוני/גבוה/כמעט ודאי) and a "why" breakdown. Accepted offers appoint a minister from the party and sign agreements (portfolio, rotation, each commitment). "Broad government": one action invites the 3 largest remaining parties with a default package. "If sworn in now" preview (seats, posts per party after automatic allocation, minority warning, **warning when your own party gets no portfolio**; never mutates state). Skippable swearing-in sequence (`SwearingIn`, mounted globally, fired by the finalize button). The old quick invite/concede actions remain in the engine for bots.
- Tests: `tests/phaseC456.test.ts` (13). Browser at 390×844 (`scripts/phaseC456.cjs`, director-mode election): offer meter rises 64%→88%, ≤4 commitments, broad, preview, swearing-in shown and skippable. Sim 30y: 0 violations; vitest 471. **Not browser-tested:** the PM cabinet-meeting UI (needs a career that reaches the premiership; covered by engine tests only).
- Deviations: rotation is recorded as an agreement only (no automatic handover of the premiership); commitments become agreements that feed the existing pending-agreement mood, and are the hook for C7 ("promises with teeth").

## Phase C1–C3 — monthly loop feedback, printed delays, no dead months (done)
- **C1:** the action budget (3–4 per month + free tasks) and the always-visible "סיום החודש" bar already existed and are unchanged. New: the "what changed" toast after every action now covers all personal stats, MKs-with-you, money, followers and trust, shows at most the 3 biggest changes with ↑/↓ arrows. The monthly report opens with a short "בקצרה" card: ≤3 headlines, the poll change and "בחודש הבא" (waiting decision, effects about to land, expiring promises, open bills); the full cards follow (`MonthlyReport.summary`, optional).
- **C2:** `src/engine/delayed.ts` + `config/delayed.json`. Every choice card prints what it does and when ("עכשיו: … · בעוד חודשיים: …"): career/background/talk cards (`Act61.when`), decision presets. A share of a decision's or the background action's stat effect is queued (`career61.delayed`, additive field, no migration) and lands N months later; the total effect is unchanged, only its timing moves (money is never delayed). Landed effects appear in the report card "השפעות שהבשילו החודש" and the log.
- **C3:** if no decision and no pending event is left at month end, a small role dilemma is forced (activist/MK/minister/leader/PM; 10 new `dilemma` scenarios in `config/decisions.json`, 2 per role, fictional characters only). Unanswered decisions keep their existing −1 reputation penalty.
- Fun checks (`tests/phaseC123.test.ts`, 12): 0 dead months in 3×36 simulated months; 100% of decision presets and all career/background cards print effect+timing (target ≥80%); seats stay 120 and stats within 0–100; every delayed effect lands and the queue empties; old saves without `delayed` load. **Not measured:** "4–7 meaningful decisions per month" (a month currently offers 3 checklist tasks + the decision + votes; no counter exists yet).
- `scripts/phaseC123.cjs` at 390×844 passes. Sim 30y: 0 invariant violations. `config/decisions.json` was re-indented by the tooling (large diff, content = old scenarios + 10 dilemmas).

## Phase B9–B10 — BYOK/XSS audit and LLM settings (done)
- **B9 audit:** no `innerHTML`/`dangerouslySetInnerHTML`/`eval` anywhere in `src` (player and model text is rendered as React text); a test enforces it. `vite.csp.ts` adds a `Content-Security-Policy` meta to production and single-file builds: `connect-src 'self' https://api.anthropic.com`, `object-src/frame-src 'none'`, `form-action 'none'`. **Deviation:** `script-src` keeps `'unsafe-inline'` (the single-file build inlines its bundle and hosted previews inject runtime scripts); XSS defence rests on having no HTML sinks. No console logging except a key-free truncation warning. Key never in saves/exports/chat context/request body/error messages (tests scan the export, the request and error text).
- **B10:** `src/narrative/api.ts` is the single Anthropic call. Settings: model dropdown (Haiku 5.5 default, Sonnet 5.5, "אחר…" free text). "בדיקת חיבור" sends a tiny real request and shows the real class: 401/403/404/429/400/no-credit/server/network (Hebrew text, never the key). Structured output through **tool use** (`tool_choice`, JSON schema from zod) with the text-JSON path as fallback. Retry only once and only on a schema error; network and 4xx/5xx are never retried (before this, chat retried on network errors too). `anthropic-version: 2023-06-01` unchanged.
- **max_tokens:** raised from 500 to 1200 for chat (`chatMaxTokens`) and 700 for narrative (`narrativeMaxTokens`) in `config/aichat.json`; Hebrew tokenises at ~1.5–2 chars/token so a full reply + 3 memories could exceed 500. `stop_reason: max_tokens` is logged and counted in the device-local usage (`truncated`).
- Tests: `tests/phaseB910.test.ts` (24), `scripts/phaseB910.cjs` (mocked provider responses at 390×844). No schema change; engine untouched (sim not re-run). The hosted artifact blocks requests to other hosts, so the real LLM path can only be tried in the single-file/real deployment with a key with credit (manual test B11).

## Phase B7–B8 — template replies and Hebrew plural (done)
- **B7** `src/ai/template.ts`: precedence `promise → support/alliance → threat → topic → greeting → fallback` (a greeting + topic message now gets the topic reply). 20 topics in `TOPIC_LIST` (7 existing + foreign, settlements, draft/equal burden split from religion, crime, transport, environment, hi-tech, aliyah, Diaspora, corruption, media, culture & sport, periphery, youth, elderly), each with 3 phrasings using the party, and a tail by trust (cold → red line, warm → `wants[0]`, mid → ideology). Wide keyword lists; Hebrew prefixes ו/ב/ה/ל/מ/ש/כ handled; keys of ≤3 letters match whole words only ("דת" ≠ "דתה", "הי" ≠ "היום"). Topic order = precedence (specific first, economy/social last). `extractMemories` uses the same `detectTopic`. Selection stays a deterministic hash of character + message + counter.
- **B8** `src/utils/plural.ts` `hePlural` + `TEMPLATE_REPLIES`/`MODEL_CALLS`: "תשובת תבנית אחת" / "שתי תשובות תבנית" / "n תשובות תבנית"; used in the chat usage line.
- Tests: `tests/phaseB78.test.ts` (≥3 messages per topic, prefixes, precedence, determinism, plural), `scripts/phaseB78.cjs`. No schema change.

## Phase A3–A6 — legal chain, 24 ministries, seniority, backgrounds
- **A3** `config/scandal.json` + `scandalTick`: investigation → recommended → indicted → acquittal/conviction chain, labelled "(סימולציה בדיונית)". **Deviation:** applies only to `source==='fictional'` politicians (PM/minister/party leader, not the player); real-roster people never enter it (CLAUDE.md real-person rule). President's `setLead` skips a leader barred by `pmBarredReason` (same party alternate, else next party).
- **A4** `defaultMinistries()` builds the 24 canonical ministries (`domainId`); `legacyAliases` in `config/ministries24.json`; migration 16→17 maps old saves. "שיתוף פעולה אזורי" stays unmapped. `assignDomain` keeps `domainId` in sync.
- **A5** `KnessetMember.seniority` (new/out/ret/unk) from roster; migration 17→18; real-MK bio card hides unverified age/city/gender rows.
- **A6** 8 picker backgrounds (+ רשות מקומית, אקדמיה); `#/m-moves` redirects to החודש שלי; career-moves card (regression since phase 73) restored in the party hub.
- Schema 18. Tests: `tests/phaseA3456.test.ts`, `scripts/phaseA3456.cjs`.

## Phase A1–A2 (v2 fix pass) — vote animation only on click, one vote per reading stage (done)
- **A1:** "סיום החודש" no longer queues the plenum vote overlay. Bills resolved at month end appear in the monthly report ("הצבעות החודש"), the news and the bills list. The overlay plays only right after pressing בעד/נגד/הסיעה נמנעת (forecast) or "להעלות להצבעה" (own bill). This reverses the month-end overlay of phases 69/74 at the owner's request.
- **A2:** `Career61State.playerVotes[billId][stage]`; `declareVote` throws `ALREADY_VOTED` (state unchanged) for a second vote in the same stage; the UI shows a "הצבעת: בעד ✓" badge instead of the buttons; a new reading stage unlocks it. Pairing clears the stage entry. **Migration:** SCHEMA_VERSION 15 → 16; old saves default to "not voted" (field absent), and a pending declared vote counts as cast in the bill's current stage.
- **Tests:** vitest 400 (`tests/phaseA12.test.ts`: lock, unlock on stage change, v15 fixture migration), `scripts/phaseA12.cjs` PASS at 390 (3 month ends without overlay, locked badge); sim 0 violations. `scripts/phase74.cjs` (month-end overlay) removed.
- **Audit notes:** A3 (nothing sets `indicted`), A4 (21 default short ministry names match 0 of 24 domain aliases), A5 (`politicalExperience` truthy check), A6 (6 of 8 backgrounds in the picker, dead `m-moves`), B7–B10 confirmed in the audit; next: A3–A6.

## Phase 75 — authentic legislation pipeline (done)
- **Pipeline:** קריאה ראשונה → ועדה → קריאה שנייה ושלישית → חוק (internal stage `passed`). Each bill goes to its matching committee by subject keywords (`config/law61.json`, incl. the special draft committee; missing committees are created lazily). Badge `חבר/ת בוועדה` / `לא בוועדה` on every card.
- **Committee tools:** members get support / delay / targeted reservation / flood on other MKs' bills (`LAW61`); the sponsor of an own bill gets "שכנוע חברי הוועדה", support and reservation. Non-members: automatic progress (+ report line).
- **Vote animation on every vote** with the player's seat ringed, "לפי קו הסיעה / בניגוד לקו הסיעה", and an expandable "מי הצביע מה?" (per party + rebels). Real votes now store the breakdown (`Bill.votes[].parties/rebels/mine/breaks`).
- **Law book (ספר החוקים):** `GameState.enactedLaws`; rule laws really change the world: threshold (`settings.threshold`), indicted-PM block and PM term limit (enforced in `checkFormation` and `setLead`), override clause and judicial review (scale the High Court strike chance); a High Court strike undoes the rule. New templates for these laws.
- **Aide briefing:** locked until a parliamentary/legal aide is hired; free once per bill; fiscal hidden cost, loophole, High Court risk, recommendation; bonus to reservations/support/persuasion.
- **Mechanics:** co-sponsor (trust ≥ 40), pairing (קיזוז), roll-call vote, committee reservations/flooding, High Court petition (against a contested law you voted against; joins a pending one).
- **Tests:** vitest 398 (`tests/phase75.test.ts`), sim 0 violations, `scripts/phase75.cjs` PASS at 390.
- **Deviations / limits:** no real politician is marked indicted (the flag `Politician.indicted` is only set by Architect/events for fictional characters; the rule is enforced when it is); economic/security laws keep their existing indicator effects (shown in the law book) rather than a new baseline system; own-bill votes use the existing "bring to vote" overlay.

## Phase 74 — live vote count at month end (done)
At "סיום החודש", every plenum vote of the month (up to 4) is replayed as a live count (`VoteOverlay`): 120 dots fill in a deterministic scrambled order (against on the left, abstain in the middle, for on the right), "סופרים קולות" pulses, counters and the 61 line climb, then the result and "הצבעתך / לפי קו הסיעה: …"; `דילוג` skips; then the monthly report opens. Reduced-motion skips straight to the report. Also removed "מה מתבשל" from the month screen (still in the government hub). Tests: vitest 390, `scripts/phase74.cjs` PASS.

## Phase 73 — personal MK month (done)

- Central government event ("אירוע מרכזי") shown only to PM; regular MKs see "משימות החודש" 0–3/3 (meet / law or vote / post) + "הפגישות וההבטחות שלי".
- Fixed 5-tab bar: החודש שלי | בחוץ | חדשות (unread badge) | מפה | עוד (government, knesset, people, parties under "עוד").
- Menu rows: בכנסת (plenum speech with topic + tone ממלכתי/תקיף/ויראלי), אנשים ותקשורת (meet MKs or fictional party activists, posts, interviews, tours), המפלגה (convention speech, primaries card, מפקד מתפקדים, activists), צוות וסקרים (popularity trend + regions), הישגים ורקע אישי (living biography). "מהלכים גדולים" removed from menu.
- Setup modal: age, city, short background (custom MK); 🎲 randomises. History auto-appends speeches, bills, stage changes.
- Files: src/engine/{tasks61,speech61,activists61}.ts, config/{speech61,activists61}.json, src/components/Phase73.tsx, MeetPicker.tsx, nav.ts, App.tsx, pages/Career61.tsx, Home.tsx; tests/phase73.test.ts; scripts/phase73.cjs.
- Tests: tsc clean, vitest 390/390, sim 30y seed 42: 0 invariant violations, Playwright 360/390 PASS, no console errors.
- Deviations: real-MK biography uses roster data only (no invented birth year/education, shown as "לא צוין"); activists are fictional; "moves" view still exists but is unreachable from the menu.
- Next: awaiting approval.

## Phase 72 — play as a real MK (done)
4th opening `realMk` ("לשחק ח"כ אמיתי"): the picker (`components/RealMkPicker.tsx`, `data-testid=real-mk-picker`) lists the 120 MKs plus the 5 seatless ministers with party pills, search and role badges (PM / שר/ת <משרד> / ראש האופוזיציה / יו"ר הכנסת / יו"ר מפלגה / יו"ר ועדה / ח"כ · מקום X); name/background/party fields are hidden, the gender toggle stays (default guessed from the first name, `config/realmk.json`). **Binding:** `career.personId` = the existing politician/member id (`CAREER61_START.personId`), no new person, seats stay 120; every NPC list already excluded `personId` and a test asserts it for faction chat, camp and people. **Starting standing:** `engine/realmk.ts` + `config/realmk.json` (assumptions, verified:false) scale recognition/influence/network/closeness/reputation/camp power/funds/followers by role (PM 85+, minister 65–80, leader/opposition leader 75–95, speaker, chair, MK by list position and experience); the stage (2.1…3.4) is derived from the real offices by `refresh`, and a seatless minister keeps 2.4. **No false popup:** `Career61State.lastCabinetKey` = the cabinet key at start. **Ceremony:** role-aware line (PM / minister / opposition leader / MK). **Leader authority:** when the player heads a party their declared plenum vote moves the whole faction (rebels and the disloyal still break the line, no closeness penalty). Weekly challenge untouched.
**Tests:** vitest 386 (`tests/phase72.test.ts`), sim 0 violations, `scripts/phase72.cjs` PASS at 360/390 (PM, Finance minister, opposition leader).
**Not done / notes:** committee-chair and speaker roles are cosmetic starting standing (no extra powers); ministers' background label is generic `law` (hidden for real MKs).

## Phase 71 — opening world as of 19.12.2026 (done)
**Source:** the briefing the user pasted ("סיכום אירועים מאז הבחירות"). Not independently verified: every number/date is `verified:false` (`config/world1219.json`, displayed with a note). **Left out on purpose (real-person rules):** the court-panel recommendation in the Netanyahu trial and the bribery conclusion of the inquiry; the Shin Bet probe appears only as "בדיקת התערבות זרה".
**Built:** start date 19.12.2026; `applyWorld1219` (new default scenario only) sets inflation 1.1, unemployment 3.3, deficit 3.3, defense 7% of GDP, plus `GameState.fiscal` (rate 3.25, defense ₪185B, ratings, 1/12 budget mode, deadlines 6.3 / 9.5 / 10.5.2027; additive optional field, no schema bump) and a small EU/US foreign bump; Month 1 opens with the five real headlines on top and six **live storylines** in "מה מתבשל" (budget 3 months, Hamas ultimatum 4, draft law 4, Oct-7 commission 12, Mossad/Shin Bet appointments 3, crime/protests/settler violence 6; each has an intervention action and erupt/defuse effects; they don't block random storylines); news tab **כרוניקה** with fiscal snapshot + filterable chronicle (33 items); institutions card (speaker, opposition leader, 6 committee chairs, 8-member security cabinet, deputies) in the knesset sub-view and the cabinet view; foreign posture in the foreign desk.
**Deviations:** the budget deadline does not actually dissolve the Knesset (display + brewing effects only; `budgetApproved` stays true so 30-year sims are unchanged); institutions are display data, not wired to roster roles; Ireland/Spain are notes (the foreign model has 7 fictional actors).
**Tests:** vitest 380 (career bot test moved to seed 19, phase67 brew test skips live ones, career61d tests use a small party), sim 0 violations, `scripts/phase71.cjs` PASS 360/390.

## Phase 70 — playtest bug batch (10 items, done)
1) First social post each month is free (`Career61State.socialFree`); later posts cost 1. 2) Month 1 opens with 2 proposed bills and 3 headlines (`seedOpening`, deterministic ids, side rng). 3) Spotlight waits for the ceremony to close (`ceremony-done` event) and hides under any open dialog. 4) Drafting a bill is free; bringing it to a vote costs 1; own bills no longer repeat in the plenum list. 5+6) Architect banner: spaced text, `לפאנל ארכיטקט` and a `חזרה למצב שחקן` button (exits with resume) on every tab. 7) Rule-change badge uses full phrases (`ruleChangeLabels` in `config/draftbill.json`). 8) Hebrew plurals/gender (`סיפור פעיל אחד`, `חודש אחד/חודשיים להתפרצות`, `תגיבו… ייפגע`). 9) Bottom bar by role: MK sees `אנשים`, minister/PM sees `הממשלה`. 10) Month-1 poll anchored to starting seats (±~1.5 jitter) via `anchorOpeningPoll`.
**Tests:** vitest 377 (new `tests/phase70.test.ts`; career61c/phase64a/career61d adjusted: free drafting/post, list-slot tests use a smaller party since big parties now gain seats), sim 0 violations, `scripts/phase70.cjs` PASS at 360/390.
**Not browser-verified:** architect banner return button, social free label, plenum de-duplication (covered by code/tests only).

## Phase 69 — committee stage for the player's own bills + no month-end vote popups (done)
**Removed:** the automatic month-end replay of world votes (the counting overlay no longer pops up after "סיום החודש"; it still shows when YOU bring your own bill to a vote).
**Committee** (`src/engine/committee61.ts`, `config/committee61.json`, `components/CommitteeSheet.tsx`): when your bill passes the first reading you are seated on the relevant committee. The bill gets ripeness 0–60 (`Bill.committee`, additive, no migration). The second reading is blocked until it is ripe ("מה חוסם את ההצעה": missing points, months if alone). Ways to ripen: **דיון בוועדה** (1 action; pick up to 2 fictional invitees — an invitee leaning your way ripens more; up to 35 points), **לשכנע** a committee member (1 action; trust and the member's expected vote count; up to 14), **פגישה** with a member (the merged meeting + conversation sheet), and +4 per month on its own. Members show their expected vote by party line. New action `CAREER61_COMMITTEE`. Tests `tests/phase69.test.ts` (+3), `scripts/phase69.cjs` PASS at 360/393.
**Reference note:** the layout idea (ripeness bar, invitees, persuade) was suggested by the user's screenshots of another game; no assets, names or texts were copied.
## Phase 68 follow-up 3 — meeting and conversation merged (done)
One "פגישה" per MK: the meeting sheet now has an optional free-text line (always, not only with an LLM). Sending it spends the single meeting action (outcome still decided by the engine), then the MK answers in the same sheet and the conversation can continue (`MeetChat`, free of extra actions). Replies use the character card — new `ideology` and `wants` (ambition, coalition/opposition status, minister/seeking promotion) plus the meeting intent/outcome — in the template and in the optional BYOK LLM prompt (`prompts/chat.md`). The separate "שיחה" buttons were removed from the people list and the public hub (the chat page and its history stay reachable via "עוד"). Promises still go to the promise book. Fixed a safety-filter bug: blocklist words with a trailing space (e.g. "מת ") were matching word prefixes like "מתקבלת" and blocking replies. `scripts/phase68c.cjs` PASS at 360/393.
## Phase 68 follow-up 2 — executive career experience (done)
`getPlayerCabinetRole(game)` (cabinet24.ts) derives `{isPM, ministries, roleTitle}` (gendered: שר/שרת/ראש/ראשת הממשלה), so dismissal/resignation revert automatically. Month screen shows the live title + badge, a featured `הממשלה` card with pending-desk dot, and an appointment modal (`מונית לתפקיד…` → `פתח את לשכת השר`, once per role via localStorage). Bottom bar: `הממשלה` (briefcase) replaces `מפה` as a primary item (map moved to "עוד"). `Government24` is now a hub: 5-metric strip (כלכלה/ביטחון/חברה/יחסי חוץ/מחאה — derived), title row, 2-column tiles (השולחן שלך, מסיבת עיתונאים, החלטה משלך, פעולות המשרד, השותפות, יחסי חוץ, הקבינט, מה מתבשל) with locked states for MKs. Month end now builds the desk (2 dilemmas per portfolio, 3 for PM); coalition funds also allowed for the finance minister; visits locked to foreign minister/PM. Tests +2 (371), sim 0 violations, `scripts/phase68b.cjs` (appoint via architect → hub, desk, actions, custom, cabinet) PASS at 360/393, no console errors.
**Deviations:** foreign panel lists the game's 7 fictional actors (not 11 countries); press conference opens the existing media/interview screen; no BYOK for custom decisions; protest metric is derived.
## Phase 68 — 24-ministry cabinet & ministers system (done)
**Schema 14 → 15** (`MIGRATIONS[14]`): `GameState.cabinet24` (scores per domain, monthly usage flags, proposals, size, funds, visits). Test: `tests/phase68.test.ts`.
**Engine** (`src/engine/cabinet24.ts`, `config/ministries24.json`, `config/cabinet24.json`): 24 canonical domains with exact Hebrew names/roles; existing dynamic ministries map to them via aliases. Per domain: 3 ministry actions, 3 dilemmas (2 per month on the player's desk, 3 trade-off choices), keyword-evaluated custom decision, proposal to the cabinet meeting. PM: portfolio #1, situation room (4 lowest), monthly take-over, replace minister (1 action, party satisfaction effects), cabinet size (full / merged), reconciliation meeting, coalition funds 💰, resign (ends career). Finance: macro panel + 11 levers + pressure on the governor. Foreign: relations panel + ✈ visits. NPC scores drift monthly and feed the national indicators; headlines go to News / ברשת. All through `applyAction` (`CAB_*` actions), side rng.
**UI** (`src/pages/Government24.tsx`, route `government`): tabs הקבינט (category chips, search, avatar, party pill, colour bars) / השולחן שלך / ממשלה ושותפות (PM only; the old structure page stays under "ניהול מבנה הממשלה"). Without a career the old page is shown.
**Deviations:** 3 dilemmas per ministry (spec: 3–4); the game has 7 abstract foreign actors, not 11 countries; merged size is a policy flag, not a roster restructure; custom decisions are deterministic only (no LLM); protest level is derived, no new indicator; floating indicator pills not added to DeltaPills.
**Architect (follow-up):** three new director ops in the "ממשלה" group — `assignDomain` (map any ministry to one of the 24 domains, stored in `cabinet24.map`), `setDomainScore`, `setCabinetSize`; `renameMinistry` now keeps the domain mapping; existing ops (create/rename/merge/abolish/appoint) cover the rest. The government page shows a shortcut when architect mode is active.
**Tests:** tsc clean; vitest +7; sim 30y 0 violations; Playwright `scripts/phase68.cjs` (MK flows, 360/393) PASS. PM/minister UI is covered by engine tests, not browser-driven.

## Phase 67 follow-up — closing the gaps (done)
**Camp → coalition:** `careerAfterGovernment` now treats camp power ≥ 55 as a guaranteed ministerial demand: the usual reputation/closeness gates are bypassed, a ministry of the own party is offered (any non-PM ministry if the party has none) and a line says the camp's demand was met. Weak camp keeps the old rule. Test added.
**Month-end vote overlay:** plenum votes held by the world during "סיום החודש" replay (up to the 2 closest) with the counting overlay before the monthly report; `VoteOverlay` now renders through a portal (a fixed child inside the blurred end-month bar was clipped).
**Gender:** `selfGnd` genders only the verbs right after the player's own name in every log line (`logEvent`), never other people's; legacy saves without gender stay unchanged. Test added.
**Tests:** tsc clean; vitest 362; sim 0 violations; build OK; Playwright phase66/67/67b PASS (phase66 script now dismisses the spotlight).
**Still open:** gender is applied to log lines, setup and ceremony, not to every static UI string; the camp demand takes effect at government formation only.

## Phase 67 — character depth, camp & faction chat, contacts CRM, simmering storylines, newspaper, 7-region map (done)
**Schema 13 → 14** (`MIGRATIONS[13]`): `career61` gains optional `camp`, `crm`, `brewing` (+ `gender`, `Pledge.delegated` added without migration). Test: `tests/phase67.test.ts` (v13 save migrates clean; new careers already carry the fields so migration is idempotent).
**Character:** gender selector (`זכר`/`נקבה`, `gnd()` applies Hebrew forms in the setup picker and the ceremony), 🎲 random name, six backgrounds (אלוף/ה במילואים, כלכלן/ית [new], עיתונאי/ת [starting followers], פעיל/ה חברתי/ת, עורך/ת דין, יזם/ית הייטק [young + hi-tech voter bonus]); `local`/`academia` stay valid for old saves but are hidden from the picker. 4-step spotlight onboarding on month 1 (meeting, bill/vote, free post, end month) with a cobalt ring.
**Faction & camp:** `קבוצת הסיעה` (derived thread from your votes, bills, posts, poll; typing dots before new messages) and `המחנה שלך` in `המפלגה`: power 0-100, aligned MKs, ≥55 = guaranteed ministerial demand badge, ≥2 aligned unlocks the internal ultimatum, `כנס מחנה` (1 action + ₪30K), `שיטת בחירת הרשימה` campaign (primaries ↔ arranging committee, small monthly bonus to recognition/network once switched).
**Contacts CRM (`בחוץ`):** 21 fictional contacts in 7 categories with filter, relationship bar, `רוצה`/`מה ישכנע`, 3 free calls a month (`שיחות טלפון: 3/3`), meetings cost 1 action, first favor at relation 60. **Promises** split into `ההבטחות שלך` / `מה הבטיחו לך` with months-to-deadline, breach penalty and delegation to hired media/strategist/campaign staff (halves the penalty).
**`מה מתבשל`:** 1-3 storylines, 2-4 months to erupt, 1 action to intervene (crisis defused / chance enlarged); runs on a side rng stream so it never shifts the world's randomness.
**News & map:** print masthead (`גיליון X · חודש שנה`), `מזג האוויר הפוליטי` (coalition stability + street gauge derived from cohesion and trust), latest poll attributed to a FICTIONAL channel. Map has 7 regions (Jerusalem split from Judea & Samaria), layers `מי מוביל`/`החוזק שלי`/`השכנות` (neighbours = shared polygon edges), slider election ↔ latest poll, clickable news pins (category-based placement).
**Weekly challenge:** already existed (61-E: ISO-week seed, same party/events, score breakdown, share card); length raised from 12 to 24 months (`config/career61.json weekly.months`).
**Not done / notes:** gender is applied in setup, ceremony and labels, not in every sentence of the game; poll/news use fictional channels deliberately (no real broadcaster attributions); camp ≥55 shows the ministerial-demand guarantee but the coalition-talks screen does not yet consume it; the election-slider uses the last election's seats from history.
**Tests:** tsc clean; vitest 360; sim 0 violations; build OK; Playwright `scripts/phase67.cjs` at 360/393 PASS with zero console errors.

## Phase 66 — animations, legislation sheet, meeting dossier, "ברשת" feed (done)
**Animations:** `VoteOverlay` (120-dot hemicycle lights emerald/crimson/slate, live counters, yellow 61 marker, pass/fail pulse, `דילוג`) opens whenever the player brings a bill to a plenum vote; skippable swearing-in `Ceremony` (once per career, party seats light up, blue-white confetti); floating delta pills (`+3 אמון`, `-₪15K`, `+1.2K עוקבים`), animated action dots, month-flip on the HUD; all disabled under `prefers-reduced-motion`.
**Legislation sheet (`LegislationSheet`):** tabs `על השולחן החודש` / `החוקים שלי`, 4-step pipeline, bill cards (category tag, rule-change badge, faction/public labels, split bar with 61 tick, forecast, faction line), `להעלות להצבעה`, `הצבעות במליאה החודש` panel with free votes and new **`פיליבסטר (פעולה)`** (`CAREER61_FILIBUSTER`, 1 action; the bill is frozen until month end via `k.stalled`, restored in `endMonth`). Drafter: name + free text, deterministic keyword evaluator (`engine/draftbill.ts`, `config/draftbill.json`) with live party-by-party projection and court risk; own bills editable for free until they pass (`CAREER61_BILL_EDIT`).
**Meetings:** `MeetPicker` with `פגישה`/`רקע` toggle, live search, party-colored initials, trust badge, dossier (alignment, interests, what persuades; derived from party data, not real-person claims).
**People & media:** gold `פעולה` / green `חינם · 2.8K עוקבים` pills; `ברשת` feed (`engine/netfeed.ts`, 5 deterministic satirical posts, staggered entrance, disclaimer).
**Cleanup:** 5 duplicate event pairs merged with aliases; two Hebrew fixes; Elections screen uses `fmtMoney` in career mode. `claude-haiku-5-5` and the Segalovich roster entry untouched.
**Schema:** no bump (`stalled?` is an optional additive field). **Not done:** optional Anthropic-BYOK polishing of the drafter text (the result is deterministic only); the old bill wizard modal was removed in favor of the drafter.
**Tests:** tsc clean; vitest 355 (+`tests/phase66.test.ts`); sim 0 violations; build OK; Playwright `scripts/phase66.cjs` at 360/393 PASS.

## Phase 65-A — two tracks: legacy weekly career retired, media merged into news (done)
**Done (plan in `docs/PLAN_TWO_TRACKS.md`, approved):** (1) **Schema 12 → 13** (`validate.ts` MIGRATIONS[12]): a save with a weekly `career` and no `career61` gets a default monthly `career61` block (`migratedFromWeekly: true`); the old `career` is kept untouched, nothing is deleted, and `loadGame` already writes a `-backup-v12` copy before migrating. Saves without a career, or with `career61`, are unchanged. (2) The legacy weekly career page is gone: route `career` is now an alias that redirects (to the monthly hub, or Home); the nav entry was removed; Home's advanced "career" mode now starts a monthly career (`CAREER61_START`). Engine actions `CAREER_START/CAREER_ACT` stay for the headless bot/sim and tests. (3) In career mode the separate "מדיה" entry is gone: the news page has a third tab "סקרים ותקשורת" with the media screens (route `media` stays an alias outside careers).
**Not done (deliberately):** merging free play ("סקירה") into the Director: it would change how sandbox saves open without a clear benefit; "התקדם 12 שבועות" disappeared with the legacy page.
**Tests:** tsc clean; vitest 351 (+2 migration tests; version assertions now use SCHEMA_VERSION); sim 0 violations; build OK; Playwright phase7, 62a, 63c, 61a, 64a, 64b, career61e, polish2 PASS.

## Polish pass 2 — elections tab, AI settings copy, event dedupe (done) + two-track plan (awaiting approval)
**Done:** (1) the "בחירות" tab in career and monthly-director modes now opens `ElectionCycle` (integrated election cycle: milestone/campaign/formation screens, or the last-cycle summary + next-election card in simulation) instead of the legacy elections page. (2) Settings: the contradictory "server-side key" note is replaced by a BYOK security warning (key kept in this browser's IndexedDB, sent directly to Anthropic, readable by any script/extension on the page, use a dedicated capped key). (3) 9 duplicate event templates merged into their twins (credit-warning, tech-exodus, fuel-prices, comptroller-report, rabbinate-reform, core-curriculum, northern-rehab, media-law, rail-collapse); removed ids resolve through `TEMPLATE_ALIAS` / `templateOf` (queued director chains in old saves still work); no chain rule, test or doc referenced them. Library 161 → 152 (test floor 155 → 150).
**Not changed:** default model `claude-haiku-5-5` is kept: it is the current Haiku 5.5 id as far as I can verify; the field stays editable in Settings. No schema migration added (still version 12).
**Plan only:** the two-track consolidation is in `docs/PLAN_TWO_TRACKS.md`; it needs your approval because it adds schema 13.
**Tests:** tsc clean; vitest 349; sim 0 violations; build OK; Playwright polish2 (new), 62a, career61e PASS.

## Polish pass 1 — bug fixes (done)
**Engine:** Career61 month-end now advances with `{ force: true, noEvent: true }` (like Director) so no unhandled crises pile up; the worker split: `runWeeks` moved to `engine/runWeeks.ts` (pure) and `engine/worker.ts` is the worker entry only, so the main bundle no longer assigns `self.onmessage`; fast-forward uses a real Web Worker, falling back to chunked async runs (`tickClient.chunked.ts`, also used by the single-file build); staff-view polls card shows live projected seats (`pollPoint`) instead of last-election seats; media platforms now follow the news agenda (`media.platformAgendaWeight` 0.04 in config/nation.json) instead of `* 0.0`; removed the no-op `economyCondition = economyCondition`.
**UI:** `border-bd`/`bg-bd`/`badge badge-info` replaced (border-line, bg-white/10, `<Badge>`); all `confirm()`/`prompt()` replaced by `<Confirm>` and the new `<Prompt>` modal (government builder, party office, settings); one money formatter `fmtMoney` (₪12K) used in HUD, party list and election screens.
**Copy:** six Hebrew typos fixed (consequences, events2, omni, outside, Knesset page, config/partylist).
**Not done (conflict):** mk-30695 (סגלוביץ') stays on the raam list: the roster test expects exactly 5 Yesh Atid recorded members, Beyachad is full (12/12), raam 8/8, and his Beyachad position is not stated by the source. A comment in `src/data/knesset26.ts` marks it for a source check.
**Tests:** tsc clean; vitest 347; sim 0 violations; build OK; Playwright polish1 (new), 64b, 62a, 61a, 63e, sandbox PASS.

## Phase 64-C — single-file HTML export that runs in sandboxed previews (Gemini etc.) (done)
**Built:** `npm run build:single` now makes ONE file (`dist-single/index.html`, 1.9 MB, regenerated from the current game): (1) no separate web-worker file (the old build left `worker-*.js` beside it): the single build swaps `tickClient` for a main-thread version (`src/engine/tickClient.single.ts`, plugin in `vite.single.config.ts`); (2) Google Fonts links are stripped (system font); (3) storage fallbacks: if `localStorage`/IndexedDB are blocked (sandboxed iframe without same-origin) the app installs in-memory fallbacks (`src/utils/safeStorage.ts`, used by `store/persistence.ts` and `narrative/store.ts`), so the game runs and saves live for the session. Test: `scripts/sandbox.cjs` loads the file in an iframe with `sandbox="allow-scripts"` and all network blocked: renders, career starts, a month ends, no errors, no requests.
**Tests:** tsc clean; vitest 344; Playwright sandbox + phase61a/64b/career61e PASS on the normal build.
**Known / not yet:** in a sandbox without storage, saves are lost when the preview closes (use the game's file export if the host allows downloads); the optional LLM needs network to api.anthropic.com and will usually be blocked there (template text is used); not tested inside Gemini itself, only a sandbox simulation.

## Phase 64-B — Advisors move to "צוות וסקרים" (done)
**Built:** the advisors screen left the "Nation systems" page (economy/security hub) and now sits at the top of the career hub's "צוות וסקרים" view (`src/components/Advisors.tsx`). Advisors are grouped by field of expertise: **פוליטיקה** (parliamentary, chief of staff, legal, economic), **תקשורת**, **אסטרטגיה פוליטית** (strategist, campaign). Each field shows employed advisors and candidates for free roles as clear cards (name, role, three labelled stats, full-width 44px button); one advisor per role. A header shows slots used / allowed with a plain explanation. **Slots:** MK 3, minister 5 (`config/nation.json` `advisor.slotsByTier`, `slotsMinister`, `fields`; PM/leader keep 7, public figure 1). To swap: fire, then hire (hiring costs political capital 1).
**Tests:** tsc clean; vitest 344 (+3); sim 0 violations; Playwright phase64b (new) + 62a/c, 63a, 61a, nation PASS at 360/393.
**Known / not yet:** no direct "swap" button; the engine still uses `advisorSlots` per tier (no separate slot for deputy ministers); numbers are assumptions (verified:false).

## Phase 64-A follow-up 2 — Knesset system consolidated (done)
The career hub row "בכנסת" now opens one Knesset view: **אישי (יחיד)** = חוק או הצבעה + שדולות (the lobbies row moved out of the hub, which now has 7 topic rows), **מערכת הכנסת** = קואליציה, אופוזיציה, plus a button to the full Knesset page. The "אריחים" (tiles) tab was removed from the Knesset page (map + list remain; phones default to the list). Scripts phase62a/63b updated. tsc clean, vitest 341, Playwright regression PASS.

## Phase 64-A follow-up — hub simplified (done)
Removed the three "משימות החודש" rows (פגישה, פוסט, חוק או הצבעה) from the monthly hub: meetings and posts already live under "אנשים ותקשורת"; "חוק או הצבעה" moved under "בכנסת" (new sub-view `m-knesset`, with a button to the full Knesset page). The action counter stays in the hub header. Scripts 61a/62a/63c updated; tsc clean, vitest 341, Playwright regression PASS.

## Phase 64-A — "אנשים ותקשורת" restructured (done)
**Built:** the public page is now a menu of four: (1) **פגישה** with an MK (leads to the people tab); (2) **רשתות חברתיות** — four fictional-model networks, each with its own mechanism: X (high variance, rides hot news topics), TikTok (viral chance, young voters), Instagram (steady, local standing, traditional/centre groups), YouTube (long, needs recognition 15, integrity). Each has 3 content formats (structured: format × topic), once per network per month (1 action), outcomes ok/viral/backfire, followers grow, posts appear in the "שלי" feed with the network name; (3) **ראיון בתקשורת** — only the big channels (reach ≥60), three tones (calm / sharp / personal) that change recognition, gaffe risk and reputation; (4) **סיור בשטח** with three tabs: אזורים (regional bonus + local standing, decays), אוכלוסיות (the 8 groups from 63-C), אתרים (3 military bases, 3 ports, rail and electric company, aerospace and defence industries; defence sites locked until recognition/reputation 35). Actions `CAREER61_SOCIAL`, `CAREER61_VISIT` (Zod), `CAREER61_PUBLIC` gained `tone`. Config `config/social.json`, engine `src/engine/social.ts`, optional `career61.social/regionBonus`, `posts[].net` (no schema bump).
**Tests:** tsc clean; vitest 341 pass (+8); sim 0 violations; Playwright phase64a (new) + 62a/b/c, 63a–e, career61d/e, phase61a PASS at 360/393.
**Known / not yet:** sites are generic game models (verified:false), no real facts or real people; post text is chosen from formats, not free text; networks do not interact with each other; numbers are assumptions; the single-file HTML export is still stale.

## Phase 63-E — List building: method, stars, merger (done)
**Built:** the hub row "המפלגה" now opens a party hub. For a non-leader it shows a lock note (list tools are for the party leader only; the existing list-slot fight in election season is unchanged). For a leader: (1) **איך נבחרת הרשימה** — "היו"ר בוחר/ת" (unity −3, influence +3) or "ועדה מסדרת" (unity +3, influence −3); free, 3-month cooldown. (2) **גיוס כוכבים** — 6 fictional star candidates (price ₪9–16K, +0.6…1.2 poll points), max 3 on the list, 1 action + money, unity −1, reputation +0.5. (3) **איחוד מפלגות** — propose a shared list to a party of ≤7 seats (1 action); chance shown (base 38 + closeness + influence, 8–85%); success merges via the existing `mergeParties` (seats and members move, the other party disappears), failure only costs the action. Action `CAREER61_LIST` (Zod), engine `src/engine/partylist.ts`, config `config/partylist.json`, optional `career61.list`. A button leads to the full party office.
**Tests:** tsc clean; vitest 333 pass (+4); sim 0 violations; Playwright phase63e (new: locked backbencher vs founder with the tools) + 62a/b/c, 63a/b/c/d, career61d/e, phase61a PASS at 360/393.
**Known / not yet:** stars are list assets only (they do not become Knesset members after the election); the method's effect is one-time, not a continuing mechanic; the merger is irreversible and does not ask the other party's leader for a reaction beyond the dice; numbers are assumptions (verified:false). This closes the 63 plan (A–E).

## Phase 63-D — Decision events with a free-text answer (done)
**Built:** at the end of a month a decision event may appear (55% chance, no repeat of the last 3): 8 fictional scenarios (internal criticism, donation evening, trap question, protest invitation, leak, rival taunt, sponsor, colleague in trouble). A card on the hub opens it (costs no action; ignoring it to the next month costs reputation −1). The player writes a free answer (≤200 chars) or picks a ready-made response. Free text is read LOCALLY by a keyword lexicon into one of 7 styles (firm, conciliatory, humor, honest, evasive, attack, generous; no match = evasive); the style (plus per-scenario overrides) decides the stat effects. Text is checked with the real-person safety filter and refused if unsafe. The result screen shows how the answer was read and the effects. Action `CAREER61_DECIDE` (Zod), engine `src/engine/decision.ts`, config `config/decisions.json`, optional `career61.decision/decisionLog`.
**LLM:** not used here. By design (rule 7) a model would only ever have been allowed to suggest a style, never change state; I kept the local reader so the feature is identical offline and the result is deterministic.
**Tests:** tsc clean; vitest 329 pass (+5); sim 0 violations; Playwright phase63d (new) + 62a/b/c, 63a/b/c, career61d/e PASS at 360/393.
**Known / not yet:** the keyword reader is crude (phrasing outside the lexicon reads as "evasive"); the styles' numbers and lexicon are assumptions (verified:false); decisions are not triggered in the election-period months handled by `passCareerMonth`. Next: 63-E primaries / stars / merger.

## Phase 63-C — Tour target groups and the social feed (done)
**Built:** (1) "סיור" now opens a picker of the 8 voter groups (data/voter_segments.json), each showing today's support (the model's party share in that group + the player's tour bonus), its share of the public and its topics, plus a general tour. A group tour (1 action) adds a personal bonus to that group only (bigger in groups far from the party, but with a higher mishap chance), a small party popularity bump scaled by group size, capped at 25 and decaying 1/month. (2) News page has tabs "חדשות" / "הפיד": "בשבילך" = 8 fictional citizens' posts per month (derived, deterministic, reflecting economy, security, the player's standing in the group and the last tour), "שלי" = the player's own posts (the free monthly post now stores a background-based template text). The feed carries a notice that it is fictional satire. Optional state: `career61.groupBonus / lastTour / posts` (no schema bump). Config `config/feed.json`, engine `src/engine/feed.ts`.
**Tests:** tsc clean; vitest 324 pass (+4); sim 0 violations; Playwright phase63c (new) + 62a/b/c, 63a/b, career61d/e, phase61a, aichat PASS at 360/393 (aichat finished after the last check).
**Known / not yet:** free-text posts are not supported (templates only, by design for the real-person rules); the feed is not interactive (no replies/likes by the player); numbers are assumptions (verified:false). Next: 63-D decision events, 63-E primaries/stars/merger.

## Phase 63-B — Lobbies (שדולות) (done)
**Built:** hub row "🤝 שדולות": 7 fictional cross-party lobbies by topic. Members are fixed deterministically (12 MKs per lobby, hash-based, no random state). The player (a sitting MK) can join up to 2 lobbies (1 action), leave for free, and recruit MKs into a lobby he/she belongs to (1 action; certain at trust 45+, otherwise 50%). Effects: lobby members back the player's bill of the lobby's topic in the vote projection (65% of those who would otherwise not vote for, via a fixed per-member/bill hash, marked "חבר/ה ב<שדולה>"); a shared lobby gives +12 in meetings on a bill of that topic; members' trust +0.5/month. New action `CAREER61_LOBBY` (Zod), engine `src/engine/lobby.ts`, config `config/lobbies.json`, optional `career61.lobby` (no schema bump).
**Tests:** tsc clean; vitest 320 pass (+4); sim 0 violations; Playwright phase63b (new) + 62a/b/c, 63a, career61d/e, phase61a PASS at 360/393.
**Known / not yet:** lobbies are not founded by the player (fixed list); AI MKs do not join or leave lobbies on their own; numbers are assumptions (verified:false). Next in the plan (docs/PHASES.md): 63-C tour target groups + social feed, 63-D free-text decision events, 63-E primaries/stars/merger.

## Phase 63-A — "בחוץ" (the world outside politics) (done)
**Built:** a new hub row "🌍 בחוץ" opens a list of 11 fictional bodies (business, media, labour, community, civil society, academia, veterans, diaspora). Each shows a relationship bar and how well it fits the player's party. "פגישה" (1 action, once per month per body) builds the relationship (better with a close fit); at relationship 45+ "בקשת תמיכה" (1 action, 2-month cooldown) pays by kind (money / recognition / reputation / local standing / integrity…), costs 14 relationship points and has a small backfire risk (integrity + reputation). Relationships decay 1.5/month toward a floor of 20. New action `CAREER61_OUTSIDE` (Zod, logged as player), engine `src/engine/outside.ts`, optional `career61.outside` (older saves simply have none; no schema bump).
**Files:** config/outside.json, src/engine/outside.ts, actions.ts, career61.ts (monthly decay), types, Career61.tsx, App.tsx, tests/phase63a.test.ts, scripts/phase63a.cjs (+ phase62a updated to 7 rows).
**Tests:** tsc clean; vitest 316 pass (+5); sim 0 violations; Playwright phase63a (new), 62a/b/c, career61d/e, phase61a PASS at 360/393.
**Known / not yet:** all bodies are fictional by design (real organisations would need data/ files); numbers are assumptions (verified:false); no events are triggered by the bodies yet, and nothing else in the world reacts to these relationships; the bodies do not appear in the AI chat.

## Phase 62-C — access rules (done)
**Built:** (1) "חדר מלחמה" renamed "לשכת המפלגה". In a career it opens only when the player leads that party (or in Architect mode); abilities scale with leader power = 0.4·influence + 0.4·party unity + 0.2·reputation: leadership/factions need 35, ideology/strategy 55, split/merge/dissolve/delete 75. Locked parts show the reason and the player's power. (2) The confirmation checkbox on Home is gone; the satire disclaimer is plain text. (3) Economy/security/foreign nation actions work only for a minister/PM of the career person, or in Architect mode; the engine refuses `NATION_ACT` otherwise (NOT_MINISTER) and the UI shows a lock note. Outside a career nothing is locked.
**Also:** government page (cabinet structure, ministers, deputies, extra posts, drafts) is editable only by the PM, a party leader, or in Architect mode (`cabinetAccess`); otherwise it is read-only with a lock note.
**Files:** config/access.json, src/engine/access.ts, actions.ts, WarRoom.tsx, Parties.tsx, NationActions.tsx, Home.tsx, scripts/phase62c.cjs, tests in tests/phase62a.test.ts.
**Tests:** tsc clean; vitest 310 pass; sim 0 violations; Playwright phase62c (new) + phase62a/b, career61d/e, phase61a, home, aichat*, architect PASS.
**Known / not yet:** thresholds are tuning assumptions (verified:false); bots that act in a career without a ministry now skip locked actions.

## Phase 62-B — Architect studio inside the career (done)
**Built:** a "🎬 סטודיו במאי" row on the career hub (not available in the weekly challenge) enters Architect mode; the Architect page shows a simple studio when a career exists: tabs כלכלה / ביטחון / יחסי חוץ / פוליטיקה / אירועים / חדשות with sliders ("החל" per change), event injection (kind, intensity, duration), news headline injection, undo/redo, a big "חזרה למצב שחקן" (leaves Architect, resumes the simulation, returns to the career hub) and a link to the full advanced editor. New engine ops (same ARCHITECT_OP pipeline, Zod-validated, logged as architect): `setSecurity`, `setForeign`, `injectNews` (headline goes through the real-person safety filter). Any architect op inside a career increments `career61.directed`: the hub shows "קריירה מבוימת", the ending shows how many interventions, and a directed run is not recorded in the weekly history; entering Architect is refused in the weekly challenge.
**Tests:** tsc clean; vitest all pass (+4 in phase62a.test.ts); sim 0 violations; Playwright phase62b (new) + phase62a + career61d/e + phase61a + aichat* at 360/393 PASS.
**Known / not yet:** the world may react a little to direct overrides (existing `simulateOverrides` behaviour), so a slider's value can shift slightly after applying; the studio does not edit characters/parties (use the advanced editor); no per-op confirmation dialog.

## Phase 62-A — new career structure (done; 62-B in-game Architect NOT built)
**Built (own design, inspired by the structure the user showed; no assets/names copied):** the career month page is now a hub: "משימות החודש" (3 tasks: meeting, bill/vote, post, with a used/3 counter) + six topic rows (בכנסת, אנשים ותקשורת, המפלגה, צוות וסקרים, מהלכים גדולים, הישגים והבטחות) that open sub-pages with a back button (routes m-bills/m-public/m-staff/m-moves/m-ach). "סיום החודש" and the action dots moved to a fixed bar right above the bottom navigation (thumb reach). Bottom nav: החודש שלי · אנשים · כנסת · חדשות · מפה (party is a hub row). New "מפה" page: a schematic SVG of 6 areas coloured by the poll leader with a per-area breakdown, from a deterministic model (`src/engine/regions.ts`, `config/regions.json`, `verified:false`). Staff page lists the seat poll.
**Tests:** tsc clean; vitest all pass (+4); sim 0 violations; Playwright phase62a (new), career61d/e, phase61a, home, aichat*/ at 360/393 PASS (existing scripts updated for the new routes).
**Known / not yet:** the "בחוץ" (outside contacts) screen was not built (the game has no donors/journalists-as-contacts entities); map colours are similar when the same party leads everywhere; polls page is a simple seat list; 62-B (Architect entry from inside the career, economy/security/foreign/politics/events/news panels, back to player mode) is next. The existing top-bar tool button already enters Architect from a career.

## Phase AI-D — polish and regression (done; AI track complete: A+B+C+D)
**Built:** "נסו תשובה אחרת" (replaces only the last reply: no new memory/promise/proposal), search inside a conversation and across all conversations/memories (picker), daily model-call cap with a device-local usage counter (`config/aichat.json` dailyLlmLimit 150; over the cap the chat continues on templates), usage line in the chat. Hardening found by the golden tests: a reply voiced by a REAL person is now checked against the blocklist even when no name is written (first-person health/crime text falls back to the template).
**Tests:** tsc clean; vitest all pass (aichat.test.ts 34: golden conversations for injection he/en, role change, small talk, promise, threat, topic memory, defamation; retry; v11 save with ai block; cap); sim 0 violations; Playwright aichat/aichatC/aichatD at 360/393 PASS.
**Known / not yet:** real model call still tested only with a fake fetch and not on a real phone; no streaming; no proxy; minister/coalition proposals and director-mode chat not built; usage counter is per device/day, not a billing figure.

## Phase AI-C — proposals with confirmation (done; AI-D polish NOT built)
**Built:** a character can offer a meeting from the chat (support for an open bill, or an alliance when trust allows). The engine builds the offer from rules and preconditions (regex on the player's line, or a model hint that must still pass the same preconditions); caps: 1 pending per character, 3 pending in total, 2 per character per month. The player sees a card with "אישור ופגישה" (explicit confirm dialog stating the result is not guaranteed and costs one action) / "הצעת טובה בתמורה" (support → commitment) / "דחייה". Accepting runs the existing `CAREER61_MEET` (so trust, pledges and outcome come only from the meeting engine, and the real result line is shown); a `stateVersion` (date, actions left, bill stage, trust) makes a stale offer expire instead of running. The model can only hint `suggest: alliance|support|none`; it cannot write a proposal or pick any other action.
**Files:** engine/aiproposal.ts, engine/actions.ts (AI_PROPOSAL, AI_CHAT.suggest), types (AiProposal), ai/{converse,llm}.ts, prompts/chat.md, config/aichat.json (`proposals`), pages/Chat.tsx, tests/aichat.test.ts (+7), scripts/aichatC.cjs.
**Tests:** tsc clean; vitest all pass; sim 0 violations; Playwright aichat.cjs + aichatC.cjs at 360/393 PASS.
**Known / not yet:** only meeting-type proposals (no ministers/coalition offers in the director mode); proposals appear only in a career (not director mode); AI-D not built.

## Phase AI-A+B — AI political characters: conversation + memory (done; AI-C proposals and AI-D polish NOT built)
**Built:** free chat with any Knesset member / politician (page `chat`, entry points "שיחה" in the people list, "פתח בשיחה" in Politicians, "שיחות" picker). Character adapter over the existing Politician/KnessetMember (voice, red lines, trust, traits), context builder with a hard budget, direct BYOK call (player key in Settings only, never in saves/exports) with Zod-validated reply, one retry, then deterministic template fallback; guards reused (injection, 200-char, real-person safety on input, reply and memories). Memory per character (`GameState.ai`, schema 12 + migration, optional): importance/confidence/date/dedupe/eviction (promises and importance>=4 are protected), relevance retrieval, old turns folded into a summary, caps in `config/aichat.json`, memory panel with "forget"/"delete conversation". A promise the PLAYER writes becomes a real career pledge (existing engine settles it). Model output never changes state; a promise can't come from the model.
**Files:** engine/aichat.ts, engine/actions.ts (AI_CHAT), engine/{init,validate}.ts, ai/{character,context,converse,llm,template,selection}.ts, pages/Chat.tsx, prompts/chat.md, config/aichat.json, tests/aichat.test.ts (16), scripts/aichat.cjs.
**Tests:** tsc clean; vitest all pass; sim 0 violations; Playwright aichat.cjs at 360/393 PASS.
**Known / not yet:** real model call only tested with a fake fetch; no streaming; no proxy (BYOK only); AI-C (pending proposals with confirmation) and AI-D not built; conversation text lives in the save (size capped).

## Post-61-E — LLM safety hardening (from the external spec review)
**Built:** prompt-injection guard and 200-char cap on the typed meeting line, context budget, deterministic voice/red-lines per character, wider real-person blocklist, stale-answer guard, privacy note, 7 golden tests. See DECISIONS D20 for what was deliberately not applied (free chat, pending proposals, proxy).
**Tests:** tsc clean; vitest 264 pass; sim 0 violations.

## Phase 61-E — weekly challenge, voiced meetings (done; multiplayer deliberately not built)
**Built:** "אתגר השבוע" on the home screen: seed, opening and background derived from the ISO week (same start for everyone), 12 months, then an ending card with a score (role + MKs with you + trust + laws), a share text and a personal on-device history. Meetings: an optional "מה אתם אומרים?" box when the LLM is enabled; the engine decides the outcome and the model only voices it (new narrative kind `meeting`, safety-checked, template fallback, never changes the world). Multiplayer needs a server and your approval: recorded in DECISIONS D19, button stays "בקרוב".
**Files:** engine/{weekly,career61,actions,sim}.ts, narrative/{types,prompts,template}.ts, prompts/meeting.md, store/gameStore.ts, pages/{Home,Career61,Career61End}.tsx, utils/weeklyHistory.ts, config/career61.json, tests/career61e.test.ts, scripts/{sim.ts,career61e.cjs}, docs.
**Tests:** tsc clean; vitest all pass (+8); sim 0 violations (prints a weekly bot line); Playwright career61e at 360/393 PASS.
**Known / not yet:** no global leaderboard (needs a server); the real LLM call was only tested with a fake fetch; balance not playtested; not tried on a real phone.
**Single-file export:** `npm run build:single` → `dist-single/index.html` (1.8 MB, all JS/CSS inlined; only the Google Fonts link is external and degrades to a system font offline).
**Next:** your decision: multiplayer (needs a server choice), a balance playtest, or a new single-file export.

## Phase 61-D — career elections, tracks, endings (done)
**Built:** the D-E election cycle now runs in career mode (campaign in months, 4 list-slot actions for MKs/candidates, full campaign for a party leader, negotiation only with the mandate, otherwise an automatic government + coalition/opposition report); the player's slot becomes a real list position (can lose the seat; founders enter when the party passes the threshold); ministry offer to a qualified MK of a coalition party; career tracks (PM, minister, coalition leader, opposition leader, party leader, founder, MK) derived from the world and shown on a card; endings (retire, or 2 elections out of the Knesset) with grade, stats, key moments and a share text; HUD end-month is disabled during elections; party-less careers skip elections ("auto").
**Files:** engine/{dirElection,career61,career,sim,actions}.ts, types, config/career61.json, pages/{DirElection,Career61,Career61End}.tsx, components/Hud61.tsx, scripts/{sim.ts,career61d.cjs}, tests/career61d.test.ts, docs.
**Run:** `npm run sim -- --years 30 --seed 42` (prints the 61-D bot line).
**Tests:** tsc clean; vitest all pass (incl. 11 new); sim 0 violations; Playwright career61d at 360/393 all PASS.
**Bot tracks (seeds 40-75, 72 months):** minister, coalition leader, party leader, founder and PM (seed 44 founder) reached; **opposition leader was not reached by a bot** (covered by a unit test that derives it from state).
**Known / not yet:** bot is weak for backbench climbs; balance not playtested; real device untested. **Next:** 61-E (weekly challenge, LLM free-text meetings, multiplayer) needs approval.

## Phase D-G — dashboard and mobile polish (done) · overhaul wrapped up
**Built:** month page 5.3 → ~3 screens at 360px: objectives (top 3 + "show all"), actors, schedule/settings and the editor note are collapsible with one-line summaries; urgent info, the pending decision and the actions stay open; jump chips (דחוף / פעולות / יעדים / שחקנים / כלי במאי); the bottom bar shows the remaining actions. Touch audit: undersized targets 22 → 1 (root cause: a global `main button {min-height:32px}` rule overriding utilities, fixed with `:where()` and 40px for coarse pointers; larger checkboxes). Final overhaul report: `docs/GAMEPLAY_OVERHAUL_REPORT.md`.
**Files:** pages/{Director,Commands}.tsx, components/ui.tsx, App.tsx, styles/index.css, scripts/{directorA,directorF}.cjs, docs.
**Tests:** tsc clean; vitest 238 pass; sim 30y seed 42: 0 violations; Playwright directorA (new checks: jump chips, page length, no tiny buttons), directorE, directorF, e2e, omni, mobile, phase61a, phase7, architect pass. Not tested on a real phone.
**Known / not yet:** see section 6 of the overhaul report (balance playtest, primaries/negotiation depth, notifications, 61-D/61-E paused).
**Next:** user decision: resume 61-D (career elections/endings), a balance playtest pass, or regenerate the single-file export.

## Phase D-F — editor (director) tools clearly separated from play (done)
**Built:** the Architect and the Command Center are now consistently called "כלי במאי" and every operation is labelled as an *editor operation*: explainer card (game action vs editor action) on the Architect page, a note on the Commands page, a banner when the tools are active, a separate card on the month page with the month's operations and a header badge. Engine rule: operations are derived from the tagged log since the month snapshot (`directorOpsOf`); a direct override/command **holds** objective completion and achievements for that month (progress kept, goals reached then get one more month, streak untouched), injections do not. The month report lists the operations and the hold. Also fixed a layout flaw: the sticky end-month bar overlapped the last card on phones (added bottom spacing on the month and election pages).
**Files:** engine/{dirstats,objectives,director}.ts, types, pages/{Director,DirElection,Architect,Commands,Hubs,SettingsPage}.tsx, components/{nav.ts,EventPanel}.tsx, App.tsx, tests/directorF.test.ts (6), scripts/directorF.cjs (+ label updates in omni.cjs/phase7.cjs), docs.
**Tests:** tsc clean; vitest 238 pass; sim 30y seed 42: 0 violations; Playwright directorF (360 & 393: separation card, explainer, banner, badge after an operation, report lists it and the hold, commands note, no overflow/errors), directorA/directorE/e2e/omni/architect/storylines/phase61a/phase7/mobile pass. Not tested on a real phone.
**Known / not yet:** a held month is all-or-nothing (any direct override holds all objectives); no per-operation undo from the month page (the Architect page keeps undo/redo); the old save-file labels in the log keep the word "ארכיטקט".
**Next:** D-G (dashboard and mobile polish) after approval.

## Phase D-E — the election cycle as a milestone (done)
**Built:** when a campaign opens (term end, dissolution, failed budget, collapse), the month page becomes an election milestone with a stage stepper: **prep & primaries → campaign → debates & decision → election night → government formation**. Each campaign month has 5 actions (primaries, funding, central message [sets the real campaign focus], rally, ad blitz, attack on a rival, surplus-vote agreement, signal to a future partner, public veto, debate prep, turnout drive) gated by stage, with chance + "why this chance"; rivals act on their own every month; the monthly report shows poll movement and rival moves. The final month has a debate (affected by prep). Election night uses the existing night scene and a confirm step; formation is a negotiation (invite / external support / concede to demands for capital / move the mandate) where campaign vetoes and signals change the odds; ministries are allocated fairly; goals (largest list, beat the opening poll, 61+ majority) pay capital once; summary card on return to the monthly loop. Achievements: election winner, kingmaker. Bot plays whole cycles.
**Files:** engine/{dirElection,actions,sim}.ts, types, config/{election,objectives}.json, pages/{DirElection,Director}.tsx, tests/directorE.test.ts (14), scripts/{sim.ts,directorE.cjs}, docs.
**Tests:** tsc clean; vitest 232 pass; sim 30y seed 42: 0 violations incl. director bot 4×60 months (23 elections held, 23 governments formed, 289 campaign actions, 1 kingmaker case); Playwright directorE (360 & 393: full cycle campaign→night→formation→monthly loop, no overflow, no page errors), directorA/e2e/omni pass. Not tested on a real phone.
**Known / not yet:** primaries are one abstract action (no internal candidates); no coalition-negotiation detail beyond join/demand/refuse; the voter model is unchanged so campaign actions move results modestly (balance needs a human playtest); the manual Elections/Coalition pages remain available for advanced use; achievements/goal rewards have no separate notification.
**Next:** D-F (director/architect labelling) after approval.

## Phase D-D — objectives and achievements (done)
**Built:** `src/engine/objectives.ts` + `config/objectives.json`: up to 3 short / 2 medium / 2 long objectives generated from the live state (e.g. a coalition party's satisfaction is low → "יישוב המחלוקת עם {party}"; unity low → "מניעת פילוג"; stability/trust/support/economy/security recoveries; stable 6 months; municipal base; legislation; majority; long: a government that survives 24 months, prosperity, cohesion, dominant bloc, crisis management). Each shows why it exists, live progress, deadline, and shortcut buttons to the recommended actions. Completion pays capital once; expiry has no penalty. 10 achievements from counters (deals, negotiations, party work, media, legislation, municipal funding, crises resolved, no-confidence survived, stable streak, long objectives). Month report lists achievements/objectives. Bot output now includes objectives done/expired and achievements.
**Files:** engine/{objectives,dirstats,director,consequences,sim}.ts, types, config/objectives.json, pages/Director.tsx, tests/directorD.test.ts (8), scripts/{sim.ts,directorA.cjs}, docs.
**Tests:** tsc clean; vitest 218 pass; sim 30y seed 42: 0 violations (director bot: 410 actions, objectives done 30 / expired 38, 21 achievements over 4×36 months); Playwright directorA/e2e/omni pass.
**Known / not yet:** the bot unlocks achievements fairly easily (needs human balance); "kingmaker" and election objectives wait for D-E; the "majority" objective can only be reached through the coalition page, not director actions; no per-objective notifications beyond the report.
**Next:** D-E (election cycle) after approval.


## Phase D-C — events from state, consequence chains, quiet months (done)
**Built:** the month's event is now chosen after the weekly ticks from the live state: a due *consequence* of an earlier decision first (12 chain rules, e.g. letting the coalition crisis escalate → a no-confidence motion next month, with the reason shown), otherwise sometimes a **quiet month** (calmer worlds; +1 capital; never month 1), otherwise a template whose weight is boosted by tensions (coalition mood, economy, security, support) and by actors' agendas. Every event shows "למה זה קרה עכשיו" (or "תוצאה של החלטה קודמת"). Four new templates incl. the five-response "הקואליציה מתפוררת"; options can change the involved parties directly (`partyFx`) so choices differ without a dominant answer. Month report shows the next event + reasons or the quiet-month note. Headless: `runDirectorSim` (4 seeds × 36 months) added to `npm run sim`.
**Files:** engine/{chains,director,eventgen,consequences,sim,validate}.ts, data/{events,eventsDirector}.ts, components/EventPanel.tsx, pages/Director.tsx, types, config/director.json, tests/directorC.test.ts (9), tests/{engine,events}.test.ts (option-count rule), scripts/{sim.ts,directorA.cjs}, docs.
**Tests:** tsc clean; vitest 210 pass; sim 30y seed 42: 0 violations incl. director bot (403 actions, 457 actor moves, 51 quiet months of 144, 4 chained events); Playwright directorA/e2e/omni/nation/legislation pass.
**Known / not yet:** chains are authored rules (12), not learned; chained events are rare with a random bot (frequent with deliberate firm choices); quiet months may be too frequent for a calm world (balance); events from the other event batches keep their old weights apart from category boosts; no election-cycle events yet (D-E).
**Next:** D-D (objectives + achievements) after approval.


## Phase D-B — independent political actors (done)
**Built:** `src/engine/actors.ts`: each active party leader (≤12) gets an agenda (7 goals) derived monthly from party state, government weakness, polls and *their memory of how the government/player treated them* (e.g. a denied leader → "retaliate"). Each month ≤4 weighted-random actors act (success from their traits), with real effects on parties/indicators, history entries, and rival/ally relationship+memory changes. The report lists "מהלכים של שחקנים"; the briefing shows them under "מה קרה בעולם" and suggests a personal meeting when a leader retaliates. New "שחקנים מרכזיים" card (goal, why, long-term ambition, rival/ally, attitude to you, last move, meet button) with the satirical disclaimer.
**Files:** engine/actors.ts, engine/director.ts, types, config/director.json, pages/Director.tsx, tests/directorB.test.ts (8), scripts/directorA.cjs, docs.
**Tests:** tsc clean; vitest 201 pass; sim 30y seed 42 0 violations; Playwright directorA (360/393) pass.
**Known / not yet:** no multi-month plans or event chains yet (D-C); actors never defect/resign via this layer (existing party AI still does that); relationship graph is shown only as rival/ally; failed "support" moves have no effect; balance needs playtests.
**Next:** D-C (events from state + chains) after approval.


## Phase D-A — monthly director loop (done)
**Built:** `src/engine/director.ts` (+`config/director.json`): opt-in monthly loop, 5-action budget, 15 catalog actions in 6 categories with explainable success chances and capital costs, state-derived briefing (6 national tiles, urgent matters, developments, "worth considering" suggestions from live state), month resolution diffed from snapshots (actions, indicator moves, who gained/lost, events, remembered relationship changes, what carries on). New page "החודש" (`src/pages/Director.tsx`) first in the nav; weekly controls behind "advanced mode". Actions: `DIRECTOR_START/ACT/END_MONTH/ADVANCED`; `NATION_ACT` costs an action while active; `advanceTurn` got `noEvent`.
**Files:** engine/director.ts, engine/actions.ts, engine/turn.ts, types, config/director.json, pages/Director.tsx, App.tsx, components/nav.ts, tests/director.test.ts (11), scripts/directorA.cjs, docs/{BALANCE,DECISIONS,DIRECTOR_LOOP_AUDIT}.md.
**Run:** `npm run dev`, open "החודש". **Tests:** tsc clean; vitest 193 pass; sim 30y seed 42: 0 violations; Playwright directorA (360/393) pass.
**Known / not yet:** actors' own agendas and event chains (D-B/D-C), objectives & achievements (D-D), election cycle in the loop (D-E), director-action labelling (D-F), polish (D-G). Leak/pressure outcomes are simple; balance needs human playtests. Month-1 crisis is whatever the game's pending event is (a coalition event is generated only if none pending).
**Next:** D-B after approval (61-D remains paused).


## Phase 61-C — Bills, public actions, judicial review (done)
**Built**
- **Bill wizard** ("כתיבת הצעת חוק", `src/engine/bills61.ts`, action `CAREER61_BILL`): topic → title (+ optional short content) → ideological position slider → estimated cost, with a live "סיכון עתירה לבג"ץ" preview and its factors. 1 action; MKs only. The bill uses the existing pipeline but waits for the player (`mode:'player'`): gather votes by meetings, then "העלה להצבעה" (1 action; committee → second/third reading or a plenum vote). Unhandled bills are withdrawn after 6 months.
- **Vote gathering:** every bill card shows the live forecast ("X בעד / Y נגד · חסרים N קולות") from the real vote model, a "גייס קולות" button into the meeting modal, and promises made to the player change the forecast (61-B). Coalition parties block opposition MKs' private bills (`bill.coalitionBlock`, documented).
- **Free plenum vote** (`CAREER61_VOTE`, 0 actions): בעד / נגד / נמנע on any open bill; without it the player follows the party line (the monthly report says which); voting against the line costs closeness; "I'll vote for your bill" promises are kept only if the player voted for it.
- **Judicial review (בג"ץ)** (`src/engine/judicial.ts`): after a bill passes, a seeded petition may be filed (probability from the bill's conflict score: topic sensitivity × extremity + Basic Laws); the ruling comes 8 weeks later: dismissed, or struck down (effects reversed, news, author loses reputation). An override-clause Basic Law lowers the strike chance. Shown on bill cards with "למה בג"ץ?" (the real factors). Only in career worlds; the player cannot influence the ruling.
- **Public actions** (`src/engine/publicact.ts`, `CAREER61_PUBLIC`): פוסט (cheap, risky), ראיון (outlet chosen; friendly/hostile by the outlet's leaning, gaffe risk), סיור (slow, steady, party popularity +). 1 action each, seeded risks, config-driven.
- SCHEMA 11 + migration; the sim bot writes bills, steps/votes and posts.
**Files:** `config/career61.json` (bill/judicial/public), `src/engine/{bills61,judicial,publicact,pledges,parliament,career61,actions,sim,validate,init}.ts`, `src/types/index.ts`, `src/pages/Career61.tsx`, `tests/career61c.test.ts`, `scripts/phase61a.cjs`, docs (BALANCE, GLOSSARY, DECISIONS D10).
**Results:** typecheck clean; 182 tests pass (11 new); sim 30y seed 42: 0 violations (+36-month career bot with bills/petitions); Playwright 61 flow at 360/393 incl. wizard, forecast, free vote, post.
**Known issues / incomplete**
- Bot-written bills still pass fairly often (27 passed / 7 failed / 9 withdrawn over 8 seeds × 30 months; 5 petitions, none struck) — needs human play-testing; thresholds are in config.
- Petitions target any passed bill in career worlds, including the world's own bills. Only "dismissed/struck" outcomes (no partial invalidation, no override-by-legislation response yet).
- Judicial parameters are game assumptions, not real law (verified: false).
- List-slot/portfolio commitments, elections inside the career, coalition talks, endings: 61-D.
**Next:** 61-D Paths, elections, coalition talks, endings (awaiting approval).

---

## Phase 61-B — Meetings and trust (done)
**Built**
- **Meetings** (`src/engine/meetings.ts`, action `CAREER61_MEET`): 4 intents (בקשת תמיכה בהצעת חוק / הצעת ברית / התחייבות / הפעלת לחץ), 1 action each. The response is a scored decision using trust, ideology/bill alignment, party/camp, loyalty, ambition, grievance memory, the player's trust & influence, fatigue and a seeded jitter; Hebrew template lines per intent×outcome.
- **Per-character trust** with diminishing returns for repeated meetings in a month; alliances (need trust ≥ 40) lock trust above the "with you" threshold.
- **Promises tracker** (`src/engine/pledges.ts`, `CAREER61_PLEDGE`): promises both ways; promises to the player change the real vote (`projectVote`) and are kept or broken at the vote; the player keeps/breaks theirs (or they expire at month end) → trust, integrity, a `broken_promise` memory and sometimes news. Open promises count toward "ח"כים איתך".
- **UI:** "פגישה" button per person (and from the month tab), a meeting modal with intent choice, bill picker with vote forecast, result card and **"למה זה קרה?"** showing the real weighted factors; a Promises card in "החודש שלי"; the monthly report mentions kept/broken promises and promises about to expire.
- SCHEMA 10 + migration; sim bot now holds meetings.
**Files:** `config/career61.json`, `src/engine/{meetings,pledges,career61,parliament,actions,memory,validate,init,sim}.ts`, `src/types/index.ts`, `src/pages/Career61.tsx`, `tests/career61b.test.ts`, `scripts/phase61a.cjs`, docs (BALANCE, GLOSSARY, DECISIONS D9).
**Results:** typecheck clean; 171 tests pass (8 new: budget, diminishing returns, promise → forecast/counter, kept/broken at real vote, player breaks promise, expiry, alliance/pressure/commitment, determinism); sim 30y: 0 violations; Playwright 61-A/B flow.
**Known issues / incomplete**
- A meeting needs an open bill; the player cannot yet write bills (61-C), so the bills are the world's.
- List-slot / portfolio commitments and coalition-talk intents: 61-D. LLM free-text meetings: 61-E.
- The seeded reliability of promises is hidden from the player (only the forecast, which assumes promises are kept).
- Elections inside the career still end a backbencher's seat (61-D).
**Next:** 61-C Bills, public actions, judicial review (awaiting approval).

---

## Phase 61-A — Core loop (done)
**Built**
- **Monthly career loop** (`src/engine/career61.ts`, `config/career61.json`, actions `CAREER61_START | CAREER61_ACT | CAREER61_END_MONTH`): one "סיום החודש" runs 4 weekly ticks, refills a monthly action budget (3 on normal), adds income, decays earned trust and builds the **Monthly Report** (headlines, polls, votes, reactions, opportunities/threats, stat changes).
- **Openings:** backbench MK at the bottom of a chosen party's list (default), founder of a new party, long career from activist (the existing staged career). 7 **backgrounds** (different starting stats/funds and a unique monthly action) and 3 **difficulties**.
- **61 counter:** "ח"כים איתך X / 61" (+ "חסרים N") from per-MK trust; the action "שיחה עם ח"כ" builds trust.
- **UI:** Home hero with the 120-seat graphic "61 / 120", disclaimer + terms checkbox, "להתחיל קריירה" wizard, secondary entries (המשך, קריירות שמורות, ארכיטקט; weekly challenge / with friends are disabled placeholders for 61-E); always-visible HUD (אמון הציבור, השפעה, כסף, ח"כים איתך, פעולות + "סיום החודש" with unspent-actions warning); bottom tabs החודש שלי / אנשים / כנסת / מפלגה (appears for leaders/ministers) / חדשות + "עוד"; Architect keeps the full navigation.
- SCHEMA 9 with migration; sim bot for the monthly loop (`runCareer61Sim`, run by `npm run sim`).
**Files:** `config/career61.json`, `src/engine/{career61,actions,sim,init,validate}.ts`, `src/types/index.ts`, `src/components/{Hud61,nav}.tsx|ts`, `src/pages/{Career61,Home}.tsx`, `src/{App.tsx,store/gameStore.ts}`, `tests/career61.test.ts`, `scripts/phase61a.cjs`, docs (BALANCE, GLOSSARY, DECISIONS D8).
**Run:** `npm run dev` → Home → "להתחיל קריירה". Tests: `npx vitest run`; `node scripts/phase61a.cjs` (needs `vite preview --port 4173`).
**Results:** typecheck clean; 163 tests pass; sim 30y seed 42: 0 violations (+36-month career bot); Playwright at 360/393 plays 12 months, Architect still opens.
**Known issues / incomplete**
- Elections inside a career are not yet handled (61-D): a bottom-of-list MK may lose the seat at the first election (the counter then shows 0).
- Only the basic "שיחה" builds trust; meetings with intents/promises are 61-B; bill wizard/vote gathering 61-C.
- `harshness/forgiveness/aiAggression` difficulty multipliers are stored but not yet applied to events/AI.
- "מפלגה" tab reuses the existing Parties page; the founder opening has no seats until an election.
**Next:** 61-B Meetings (awaiting approval).

---

## Phase 7 — Polish (done)
**Built**
- **Time controls** (`TimeControls.tsx`): play/pause (continuous), single turn, "עד האירוע הבא"; **auto-pause** triggers chosen by the player in Settings (decision-needed event, severe/critical or security event, coalition collapse, election opens, offer/threat to the career player); stop reasons are shown in a toast.
- **New Game options complete per spec 13:** scenario + start date, play mode (free / career with character name / Architect-only), consequence setting (free/consequential), roster mode, difficulty, turn length, autonomy, LLM on/off. Save cards show the career stage; Command Center is hidden during a career (D7).
- **Accessibility/mobile:** `scripts/screens.cjs` saves a screenshot of all 20 sections at 360 and 412 px into `test-results/` and checks overflow, console errors, `lang/dir`, buttons without a name, unlabeled fields, tiny touch targets (fixed: ≥32 px controls, two unlabeled/tiny controls). Existing: focus ring, reduced-motion, aria-live toasts, RTL.
- **Balance pass** (`npm run balance`, many seeded sims with sanity bands): found governments toppled by no-confidence weeks after forming (≈5 early elections in 10 years); added a grace period (`config/rules.json`: 9 months, ×0.15) → 3.8 early elections per 10 years, no party above 40 % in polls, economy within range, 0 violations. `npm run check` = typecheck + tests + 30-year sim.
- Earlier polish kept: saves (save/save-as/rename/duplicate/delete/export/import, autosave with rolling backups, migrations 1→8), Web Worker fast-forward, lazy-loaded pages.

**Performance:** 30-year headless sim ≈ 23–28 s (1566 weekly ticks) on this container; fast-forward runs in a Worker; every page is a lazy chunk.

**Results:** typecheck clean; tests all pass; Playwright: screens, phase7, nation, phase6, mobile, e2e, omni, home, legislation, storylines, typing, career, architect.

**Known issues / incomplete**
- Long-run public trust and coalition stability saturate near the top of their range (trust ≈ 80–100) – balance still too generous; needs human play-testing.
- Tier-gated sections are limited to hiding the Command Center in a career; the spec's per-tier visibility of other sections (e.g. party management at tier 3) is not implemented.
- UI strings are inline Hebrew, not a separate strings file; GLOSSARY terms followed by hand.
- Auto-pause "offer/threat" only covers list offers and failed career actions.
- Not verified on a real Galaxy S24 FE; only Playwright phone viewports.
- Narrative LLM path not tested against the live API (see Phase 6).

**Next:** none planned in `docs/PHASES.md` (awaiting direction).

---
## Phase 6 — Roster and narrative (done)
**Built**
- **Roster modes** chosen at New Game (`src/engine/roster.ts`, `config/roster.json`): *real* (verified Knesset-26 roster), *fictional* (every MK, leader and party renamed by the generator; ids, seats and mechanics unchanged), *mixed* (starts real; real MKs retire at a configured rate and are replaced by generated fictional MKs; long-serving real leaders hand over to fictional ones, all logged).
- **Character generator**: seeded names that are never real (checked against every verified name in the world), background-weighted traits (12 traits per spec), ideology near the party, birth year; `generateMk` replaces a list member the same way Architect injection does. Architect ops: *"הפוך דמות אמיתית לבדיונית"* (rename in place) and *"מחולל דמויות"*.
- **Real-person rules** (`src/engine/safety.ts`): disclaimer on Home and real MK sheets (unchanged); a Hebrew blocklist (criminal, sexual, racist, violence, health, death) applies to every narrative output that mentions a real name (names are removed first so that e.g. "בנימין" is not a hit; word-start matching). Test confirms no event/news source file hard-codes a real name.
- **Narrative layer** (`src/narrative/`, `/prompts/*.md` – one Hebrew prompt per kind + shared rules): `NarrativeProvider.generate(kind, context, zodSchema)`; `TemplateProvider` (deterministic, offline, default) and `AnthropicProvider` (browser → api.anthropic.com with the user's own key, per D2). Output is Zod-validated, retried once, then falls back to a template; safety-checked; cached by hash(kind, context) in a separate IndexedDB (`israel-sim-narrative`) that also holds the key – never in saves or exports. Context builders send only the relevant slice.
- UI: "מצב דמויות" in the New World wizard; Settings card "שכבת סיפור" (enable, key, model, test connection, delete key); a story paragraph with a "תבנית"/"מודל שפה" badge on every event card.
- Fix found on the way: an election proposal could give a list that passed the vote threshold fewer seats than the threshold implies (3 < 4) and crash `confirmElection`; `holdElection` now treats such a list as eliminated and re-allocates.

**Done-when evidence:** the whole game runs with no network and no key (template text shown, no request issued – Playwright asserts zero calls); with the layer enabled the event text is the model's (Playwright with a mocked endpoint + unit tests with a mocked fetch: cache hit, retry once, fallback on invalid/401/unsafe output).

**Results:** typecheck clean; 152 tests; 30-year sim seed 42 clean; `scripts/phase6.cjs` (360/393) passes; all earlier Playwright scripts re-run.

**Known issues / incomplete**
- Not verified against the live Anthropic API from this sandbox (host not reachable here): request shape follows the public Messages API; the connection test button in Settings is the way to confirm with a real key. Default model id is `claude-haiku-5-5` (editable).
- Only event descriptions are narrated in the UI; the other kinds (headline, speech, dialogue, reaction, newsReport) are implemented and tested but not yet surfaced everywhere.
- Real roster data lives in `src/data/knesset26.ts` (not `data/roster_real.json` as in the spec) – kept to avoid a risky data migration.
- Fictional mode renames people and parties but the *historical* election names are replaced only for the current parties; scenario text such as "הממשלה ה-38" remains.
- Mixed mode never replaces ministers, rebels or the player's own character.

**Next:** Phase 7 (awaiting approval).

---
## Phase 5 — National systems (done)
**Built**
- **Electorate model** (`src/engine/electorate.ts`, `data/voter_segments.json`, `config/nation.json → electorate`): 8 voter segments each with a distribution of opinions (positions + spread), turnout and economy/security sensitivity. A party's vote share = its anchor (representation) × a per-segment condition factor: distance to the segment, economy / security / performance (sign by government membership), security *rally* and *blame*, media agenda, spin, campaign and organization. Monthly popularity blends toward this model (replaces the old seat-anchor drift). Polls come from three fictional polling firms with house effects and noise (louder in Career mode); **in Architect mode polls are the true values**.
- **Economy** (`config/economy.json`): all `tickEconomy` coefficients moved to config; security threat/mobilization feed growth; economic actions (taxes, spending, infrastructure, reform, subsidy) cost political capital and act with a 3–6 month lag and seeded uncertainty (an economic advisor narrows it).
- **Security** (`src/engine/nation.ts`): national threat, five abstract fronts, readiness (from defence spending), reserve mobilization (drains investment), security cabinet unity, public security confidence, rally and blame; abstract and non-graphic. Seeded shocks; `securityShock`/`economicShock` also used by the sim experiment.
- **Foreign relations** (`data/foreign.json`): 7 fictionalised actors with relation/trade/security cooperation/trust/pressure/agreement/dispute and negotiations that end in an agreement or failure; feeds the `intlRelations` indicator. No real leaders.
- **Media and social networks**: agenda salience per issue (security/economy/religion/judiciary) from world state and shocks; outlet credibility; three fictional platforms; spin action.
- **Local government and map** (`data/localities.json`): 10 localities (cities and regional councils; mayors are fictional placeholders; `verified:false`), satisfaction/relationship with the government/budget, funding action, local election cycle from `worldRules(state).localElectionYears`, AI mayors who criticise or are replaced; schematic SVG map.
- **Advisors and organization**: 7 roles × 2 candidates, skills/loyalty/integrity/ambition/salary; recommendations *with reasons*; they quit or leak; slots by career tier (1/3/7). Organization buildings (HQ, regional branches, youth, volunteers, policy teams) raise monthly *political capital* (the action currency) and campaign strength.
- **Campaign engine and election night**: campaign effort feeds the electorate model; `holdElection` blends model + popularity with seeded noise and builds per-locality results (iterative proportional fitting so each region sums to 100 % and the weighted mean equals the national result); the **election-night scene** counts regions in order with live shares, Bader-Ofer seats and coalition math to 61.
- Actions go through `applyAction` (`NATION_ACT`); SCHEMA 8 (+ migration 7→8; the `nation` block is created lazily).
- UI: new page "מערכות לאומיות" (security, foreign, voters, localities & map, advisors, organization & media); security panel inside Security; economic tools inside Economy; election-night tab in Elections; poll note in Media.

**Done-when evidence** (`npm run sim -- --years 30 --seed 42` prints it; `tests/phase5.test.ts` asserts it): identical worlds over 12 months, mean of 3 seeds — an economic recession lowers the coalition poll by ≈1.7 points (≈3 seats, lower loyalty/stability), a northern escalation with low readiness by ≈1.6 points (rally is cancelled by blame).

**Results:** typecheck clean; 140 tests pass; 30-year sim seed 42: 0 invariant violations (27 s); Playwright `scripts/nation.cjs` (360/393: all tabs, hire/build, election night) passes; earlier scripts re-run.

**Known issues / incomplete**
- Test-bot career pacing shifted slightly (seed 7 reaches PM at year ~10 instead of ≤9; career test uses 12 years).
- Localities are 10 (not all major cities); Arab/Haredi local-party systems are not modelled; regional results are an approximation of voter segments by locality leaning.
- Advisors do not yet argue with each other; salary is recorded but not charged to the budget.
- Poll firms are only three; no "poll scandals".
- Foreign-actor events do not yet create full storylines.

**Next:** Phase 6 (awaiting approval).

---
## Phase 4 — Architect mode (done)
**Built**
- `src/engine/architect.ts`: enter/exit (pauses; on exit choose resume or stay paused) and ~35 Zod-validated operations via `applyAction` (`ARCHITECT_ENTER/EXIT/OP`), all logged as `architect`.
- **A. Direct control:** seats, threshold/term length/campaign weeks/budget deadline/Norwegian-law flag/basic laws, election date, polls, national indicators, economy, create/delete/merge/split parties, leader, ideology, PM, government formation, ministers, create/rename/merge/abolish ministries, create/edit/move/remove characters, relationships, autonomy (only in Architect; hidden elsewhere).
- **B. Injection without control:** bill at a chosen reading, event (type/intensity/duration/entities), character (enters the Knesset and acts on its traits), storyline chain. No outcome parameter exists; the Knesset/storyline engine/AI decide.
- **C. Consequence setting:** FREE vs CONSEQUENTIAL (world reacts to unexplained changes).
- **D. Undo/redo** for everything done in the session (including the legacy free-text Command Center, now a tab), **scenario editor** (save current world; start a game from it), **alternate timelines** (branch from now or any undo point).
- UI: persistent header button, distinct amber/violet theme and banner, Architect page with tabs; world rules are now read from `worldRules(state)`.

**Results:** typecheck clean; 126 tests; 30-year sim seed 42 clean; Playwright `scripts/architect.cjs` at 360/393/1360 passes (theme, undo/redo, injection, exit); all earlier scripts pass.

**Known issues**
- Knesset size cannot be changed; Norwegian law has no seat effect yet.
- Undo history is lost on reload; timeline branches only from this session's points.
- The op forms are generic (functional on a phone, not polished).

**Next:** Phase 5 (awaiting approval).

---

## Phase 3 — Full career (done)
**Built**
- Career state machine in `src/engine/career.ts` (all 13 sub-stages 1.1–3.4, `config/progression.json`). Tier 1 stages are earned through stats and gate events (join party, council run, primaries, list slot); **tier 2/3 stages are derived from the world** (MK seat, committee, deputy/minister post, party leadership, coalition/PM status), so losing a seat, a portfolio or the leadership drops the player naturally and keeps history/relationships.
- Election hook (`careerOnElection`): a candidate (1.5) is placed on the list; elected → MK (2.1), otherwise back to 1.4.
- Tier 2: parliamentary actions (speech, question, private bill that enters the real legislation flow, hearings, exposés); deputy/minister appointments through the existing government engine when the party is in the coalition.
- Tier 3 entry: challenge the leader (primary), found a new party (list starts from recognition), or succeed. Tier 3 actions: rally, party media, pressure on the government; War Room is the existing party page.
- Risks: scandals, integrity collapse (drops a stage / suspension), failed council/primaries/challenge (cooldowns), seat loss, party dissolved. Retire → legacy evaluation.
- Test bot (`src/engine/bot.ts`): uses only `applyAction`; three styles by seed. `npm run sim -- --years 25 --seed 4 --bot`.
- Mobile Career page driven by the engine (`availableActions`, `stageGoal`, party picker, 12-week fast-forward in the worker).
- AI never merges away or poaches the player's party.
- Existing government/ministry/budget/coalition-stability mechanics (`05-government.md`) were already implemented earlier and are reused unchanged.

**Results:** typecheck clean; 115 tests (incl. state-machine and bot tests). Bot, 25 years, seeds 1,2,4,5,6,7,8,9: **PM in seeds 4 and 7** (≈2033, 2031), reached MK/leader without PM in 5/6, stuck as a candidate in 1,2,8,9. 0 invariant violations. Playwright `scripts/career.cjs` at 360 and 393 px: a human-style climb 1.1→1.3 with no overflow or errors.

**Known issues**
- Pacing is tuned only by the bot (1.5 candidate ≈ 1–2 simulated years); needs a human play-test.
- Candidates in small parties often never make the list (loop 1.4↔1.5). The bot does not switch parties.
- Once a leader the player can be ousted by the existing leadership-challenge storylines (intended risk, but frequent).
- No dedicated formation UI for the player-as-leader: the bot/sim gives the mandate to the player's party when it has ≥60% of the largest party's seats; a human uses the existing coalition/formation pages.
- 3.2 is limited to the largest opposition party with ≥6 seats; 3.3 to coalition parties; "alternative paths" (journalism, local-government career) are not separate tracks.
- The Command Center (omnipotent mode) is still available during a career.

**Next:** Phase 4 (awaiting approval).

---

## Phase 2 — Living world, core (done)
**Built**
- `src/engine/ai.ts`: deterministic utility AI. Party strategy states GROW/SURVIVE/GOVERN/OPPOSE/MERGE re-scored every 28 days, each with a Hebrew `reason`; individual MK defection scoring (ambition, grievance memory, loyalty, rivalry with leader, party in danger, unity); faction splits (≥1/3 of a faction) and party mergers; relationships (directed, −100..100) updated on betrayal and decaying monthly; cooldown after a move.
- Individual voting model: each MK has a vote and a reason (rebels, grievance, low loyalty); close votes log the breaking MK with the reason. Readings already existed (first reading → committee → second/third).
- All decisions go to the event log as `ai` with reasons; new History tab "החלטות AI"; strategy badge on party cards (reason in tooltip).
- Sim summary now lists AI decisions and early elections; the bot player passes the budget most of the time.
- Fixed a real balance bug: polls snowballed so governing parties reached ~100 seats (now they drift around actual seats, capped).
- Event engine (lifecycle + escalation + ~100 templates) and memory existed from earlier work and are unchanged.

**Results:** typecheck clean; 108 tests; 30-year sims seeds 42/7/99: 0 violations, ~30–39 s; 7–8 early elections, ~50–60 defections, 4 mergers per run; PMs vary across seeds.

**Known issues**
- Coalitions built by the bot are sometimes large (80–99 seats) because it adds partners until 61 and big parties overshoot.
- Defections always go to the nearest-spectrum party; no "new party" founding by the AI yet.
- The bot's governments still pick the largest party's leader as PM; party leadership changes are rare.
- No dedicated "10–15 grounded event types" audit was done; existing templates were not changed.

**Next:** Phase 3 (awaiting approval).

---

## Phase 1 — Foundations (done)
**Built**
- Seeded PRNG in the world, no `Math.random`/`Date.now` in `src/engine` (grep = 0).
- `applyAction(world, action)` with Zod validation → `{world, events}`; actions: `ADVANCE_WEEK`, `CAREER_START`, `CAREER_ACT`. Input never mutated.
- Tagged event log (`player|ai|system|architect|narrative`), replayable (strict `seq`).
- Bader-Ofer with surplus agreements; reproduces Knesset 24 and 25 official results exactly (`data/historical_elections.json`).
- Scheduled term-end election; basic coalition formation (existing).
- Career sub-stage 1.1: 5 actions, action points, recognition/network/integrity, advance to 1.2.
- Headless `npm run sim`, with invariants (120 seats, PM exists, unique MKs, finite numbers, time monotonic, log replayable).
- Web Worker for fast-forward ("התקדם 12 שבועות"), with main-thread fallback.
- Mobile Career page; save/load via IndexedDB (schema v7).
- Real-person disclaimer on Home and on every verified (real) MK sheet.
- `trimHistory` keeps long games fast.

**Files:** `src/engine/{baderofer,actions,career,log,sim,worker,tickClient}.ts`, `src/pages/Career.tsx`, `src/utils/disclaimer.ts`, `config/{rules,progression}.json`, `data/historical_elections.json`, `scripts/{sim.ts,career.cjs}`, `tests/{baderofer,phase1}.test.ts`, plus edits in `turn.ts`, `consequences.ts`, `seats.ts`, `init.ts`, `validate.ts`, store, nav/App.

**Run:** `npm run dev`; `npm run typecheck`; `npm test`; `npm run sim -- --years 30 --seed 42`.

**Results:** typecheck clean; 103 tests pass; 30-year sim seed 42: 1566 weekly ticks in 28 s, 0 invariant violations.

**Known issues / incomplete**
- The Career recognition decay (0.4/week) is stronger than a casual player's gains; needs balance tuning.
- Some magic numbers remain in the old event/economy code (listed in BALANCE.md).
- Career is a separate track from the existing sandbox/omnipotent mode; the Command Center is not yet hidden in Career mode (open question).
- One generic event ("חשדות שחיתות כלפי בכיר בממשלה") mentions a criminal investigation of an unnamed official; it never names a real person, but should be reviewed in Phase 2 against the real-person rules.
- "Always a government or a legal caretaker" invariant is checked only in the simulation phase.

**Next:** Phase 2 (awaiting approval).
