import type { Difficulty, MechanismTerm, TermCategory } from '../types';

/**
 * Curated mechanism database: linking words, question words and core
 * academic vocabulary for the 3-unit English matriculation.
 * Tuple order: term, Hebrew, category, difficulty, example sentence, exam usage (Hebrew).
 * All example sentences are original.
 */
type Row = [string, string, TermCategory, Difficulty, string, string];

const rows: Row[] = [
  // ----- Contrast -----
  ['however', 'אולם, עם זאת', 'contrast', 1, 'The plan was simple. However, it did not work.', 'מסמן ניגוד למשפט הקודם. התשובה הנכונה נמצאת בדרך כלל אחרי המילה.'],
  ['although', 'למרות ש-', 'contrast', 1, 'Although it was raining, the team kept training.', 'מחבר שני רעיונות מנוגדים בתוך אותו משפט; אחריו בא משפט שלם.'],
  ['though', 'אף על פי ש-, למרות ש-', 'contrast', 2, 'Though he was tired, he finished the race.', 'צורה קצרה של although; מופיעה גם בסוף משפט במשמעות "בכל זאת".'],
  ['even though', 'אף על פי ש-', 'contrast', 2, 'Even though the city was small, it became famous.', 'ניגוד חזק במיוחד; שאלות בודקות מה היה מפתיע במצב.'],
  ['despite', 'למרות', 'contrast', 1, 'Despite the cold weather, many fans came to the game.', 'אחריו בא שם עצם ולא משפט שלם. בודקים מה קרה למרות הקושי.'],
  ['in spite of', 'למרות', 'contrast', 2, 'In spite of the danger, the sailors continued.', 'זהה במשמעות ל-despite; בא לפני שם עצם.'],
  ['but', 'אבל', 'contrast', 1, 'The test was long but easy.', 'ניגוד בסיסי; שימו לב לחלק שאחרי but — שם בדרך כלל המידע החשוב.'],
  ['yet', 'אך, ובכל זאת', 'contrast', 2, 'The idea was strange, yet it was successful.', 'בתחילת משפט או באמצעו מסמן ניגוד, כמו but.'],
  ['while', 'בעוד ש-, בזמן ש-', 'contrast', 2, 'While some people love the sea, others fear it.', 'שתי משמעויות: זמן או ניגוד. ההקשר קובע.'],
  ['whereas', 'ואילו, בעוד ש-', 'contrast', 3, 'The old ships were slow, whereas the new ones are fast.', 'משווה בין שני דברים שונים; נפוץ בשאלות השוואה.'],
  ['on the other hand', 'מצד שני', 'contrast', 1, 'The job pays well. On the other hand, it is very stressful.', 'מציג את הצד השני של טיעון; שאלות שואלות מה היתרון ומה החיסרון.'],
  ['nevertheless', 'אף על פי כן', 'contrast', 3, 'The road was dangerous. Nevertheless, they continued.', 'ניגוד פורמלי בטקסט עיוני; משמעותו קרובה ל-however.'],
  ['nonetheless', 'בכל זאת', 'contrast', 3, 'The results were small; nonetheless, they were important.', 'מילה נרדפת ל-nevertheless.'],
  ['instead', 'במקום זאת', 'contrast', 2, 'He did not take the bus. Instead, he walked.', 'מסמן חלופה למה שתוכנן או לציפייה.'],
  ['instead of', 'במקום', 'contrast', 2, 'She chose tea instead of coffee.', 'בא לפני שם עצם או פועל עם ing.'],
  ['rather than', 'ולא, במקום', 'contrast', 3, 'He decided to study rather than go out.', 'מציין העדפה של דבר אחד על פני אחר.'],
  ['unlike', 'בשונה מ-', 'contrast', 2, 'Unlike his brother, Tom enjoys math.', 'שאלות השוואה: מה ההבדל בין שני הצדדים.'],
  ['in contrast', 'לעומת זאת', 'contrast', 2, 'Summers are hot. In contrast, winters are mild.', 'מסמן ניגוד בין שתי פסקאות או שני משפטים.'],
  ['on the contrary', 'להפך', 'contrast', 3, 'The test was not easy. On the contrary, it was very hard.', 'מתקן את המשפט הקודם ומציג את ההפך הגמור.'],
  ['still', 'עדיין, בכל זאת', 'contrast', 2, 'He lost the game. Still, he was proud of his team.', 'בתחילת משפט מסמן ניגוד; באמצע משפט פירושו "עדיין".'],
  ['even so', 'ובכל זאת', 'contrast', 3, 'The price was high. Even so, many people bought it.', 'ניגוד: התוצאה קרתה למרות מה שנאמר קודם.'],
  ['regardless of', 'ללא קשר ל-', 'contrast', 3, 'Everyone can join, regardless of age.', 'משהו נכון בכל מקרה, בלי תלות בתנאי.'],

  // ----- Cause & effect -----
  ['because', 'כי, מפני ש-', 'cause-effect', 1, 'The match was stopped because the lights failed.', 'אחריו באה הסיבה. שאלות "Why" — חפשו את because.'],
  ['because of', 'בגלל', 'cause-effect', 1, 'The flight was late because of the storm.', 'אחריו בא שם עצם המציין את הסיבה.'],
  ['due to', 'עקב, בשל', 'cause-effect', 2, 'The road was closed due to heavy snow.', 'סיבה פורמלית; נרדף ל-because of.'],
  ['since', 'מאחר ש-, מאז', 'cause-effect', 2, 'Since it was late, we went home.', 'שתי משמעויות: סיבה או זמן ("מאז"). בדקו את ההקשר.'],
  ['as a result', 'כתוצאה מכך', 'cause-effect', 1, 'He trained every day. As a result, he won the race.', 'מה שבא אחריו הוא התוצאה. נפוץ בשאלות על תוצאה.'],
  ['as a result of', 'כתוצאה מ-', 'cause-effect', 2, 'As a result of the war, many people left the city.', 'אחריו באה הסיבה, ומה שבא לפני או אחרי הוא התוצאה.'],
  ['therefore', 'לכן', 'cause-effect', 1, 'The bridge was weak; therefore, it was closed.', 'מסמן מסקנה או תוצאה. נפוץ מאוד בטקסטים עיוניים.'],
  ['thus', 'כך, לפיכך', 'cause-effect', 2, 'The ice melted, thus raising the sea level.', 'נרדף ל-therefore; גם "בדרך זו".'],
  ['consequently', 'כתוצאה מכך', 'cause-effect', 3, 'Prices rose. Consequently, people bought less.', 'מסמן תוצאה; זהה ל-as a result.'],
  ['so', 'לכן, אז', 'cause-effect', 1, 'It was cold, so we stayed inside.', 'בין שני משפטים — המשפט השני הוא התוצאה.'],
  ['so that', 'כדי ש-', 'cause-effect', 2, 'She spoke slowly so that everyone could understand.', 'מסמן מטרה. שאלות "What was the purpose".'],
  ['in order to', 'כדי ל-', 'cause-effect', 1, 'They built a wall in order to stop the water.', 'מסמן מטרה; מופיע בתשובות לשאלות purpose.'],
  ['lead to', 'להוביל ל-', 'cause-effect', 2, 'Poor sleep can lead to health problems.', 'מה שבא אחרי lead to הוא התוצאה.'],
  ['result in', 'לגרום ל-, להסתיים ב-', 'cause-effect', 2, 'The mistake resulted in a big loss.', 'אחריו באה התוצאה (שונה מ-result from).'],
  ['result from', 'לנבוע מ-', 'cause-effect', 3, 'The damage resulted from the fire.', 'אחריו באה הסיבה — מלכודת נפוצה מול result in.'],
  ['cause', 'סיבה; לגרום', 'cause-effect', 1, 'The main cause of the fire was a cigarette.', 'שאלות "What caused…?" מחפשות את הסיבה בטקסט.'],
  ['effect', 'השפעה, תוצאה', 'cause-effect', 1, 'The new law had a strong effect on drivers.', 'שם עצם: התוצאה או ההשפעה של משהו.'],
  ['affect', 'להשפיע על', 'cause-effect', 2, 'The weather can affect your mood.', 'פועל; אל תבלבלו עם effect (שם עצם).'],
  ['owing to', 'הודות ל-, בגלל', 'cause-effect', 3, 'Owing to the rain, the event was cancelled.', 'פורמלי; משמעות זהה ל-because of.'],
  ['for this reason', 'מסיבה זו', 'cause-effect', 2, 'The water is dirty. For this reason, nobody swims there.', 'מפנה לסיבה שהוזכרה קודם.'],
  ['hence', 'לפיכך', 'cause-effect', 3, 'The land is dry, hence the need for water.', 'מילה פורמלית למסקנה/תוצאה.'],
  ['thanks to', 'הודות ל-', 'cause-effect', 2, 'Thanks to his help, we finished on time.', 'סיבה חיובית לתוצאה טובה.'],
  ['contribute to', 'לתרום ל-', 'cause-effect', 3, 'Many factors contributed to the victory.', 'אחד הגורמים לתוצאה (לא בהכרח היחיד).'],
  ['the reason for', 'הסיבה ל-', 'cause-effect', 1, 'The reason for the delay was a technical problem.', 'שאלות סיבה: חפשו "the reason", "because", "due to".'],
  ['responsible for', 'אחראי ל-', 'cause-effect', 2, 'Strong winds were responsible for the damage.', 'יכול לציין גם אחריות וגם סיבה.'],

  // ----- Addition -----
  ['in addition', 'בנוסף', 'addition', 1, 'The hotel is cheap. In addition, it is near the beach.', 'מוסיף מידע באותו כיוון; לעתים קרובות סימן לנימוק נוסף.'],
  ['moreover', 'יתרה מזאת', 'addition', 2, 'The plan is cheap. Moreover, it is easy to start.', 'מוסיף נימוק חזק יותר; שאלות "give two reasons".'],
  ['furthermore', 'בנוסף לכך', 'addition', 3, 'The car is fast. Furthermore, it uses little fuel.', 'נרדף ל-moreover.'],
  ['also', 'גם', 'addition', 1, 'She plays the piano and also sings.', 'מוסיף מידע; מסייע למצוא חלק שני של תשובה.'],
  ['besides', 'חוץ מזה, מלבד', 'addition', 2, 'Besides football, he enjoys swimming.', 'מוסיף פרט נוסף; "בנוסף ל-".'],
  ['as well as', 'וגם, כמו גם', 'addition', 2, 'He speaks Hebrew as well as English.', 'מחבר שני פריטים; שניהם נכונים.'],
  ['not only… but also', 'לא רק… אלא גם', 'addition', 2, 'She is not only smart but also kind.', 'מציג שתי עובדות — שאלות על שני חלקי התשובה.'],
  ['another', 'עוד, אחר', 'addition', 1, 'Another reason is the low price.', 'מסמן נימוק נוסף ברשימה.'],
  ['apart from', 'מלבד', 'addition', 3, 'Apart from English, she also studies French.', 'יכול לציין הוספה או החרגה — לפי ההקשר.'],
  ['along with', 'יחד עם', 'addition', 2, 'Along with his friends, he cleaned the beach.', 'מחבר אנשים או דברים שפעלו יחד.'],
  ['both… and', 'גם… וגם', 'addition', 1, 'Both the teacher and the students were happy.', 'שני הדברים נכונים בו בזמן.'],
  ['either… or', 'או… או', 'addition', 2, 'You can either call or send a message.', 'רק אחת מהאפשרויות.'],
  ['neither… nor', 'לא… ולא', 'addition', 3, 'Neither the captain nor the crew knew the way.', 'שלילה כפולה — שתי האפשרויות אינן נכונות. מלכודת נפוצה.'],
  ['what is more', 'יתרה מכך', 'addition', 3, 'The food was great. What is more, it was cheap.', 'מוסיף נקודה חשובה במיוחד.'],

  // ----- Examples -----
  ['for example', 'לדוגמה', 'example', 1, 'Some animals, for example bears, sleep all winter.', 'מה שבא אחריו מדגים טענה כללית שנאמרה קודם.'],
  ['for instance', 'למשל', 'example', 2, 'Many sports, for instance tennis, need quick reactions.', 'נרדף ל-for example.'],
  ['such as', 'כגון', 'example', 1, 'He likes water sports such as sailing and diving.', 'מציג רשימת דוגמאות.'],
  ['including', 'כולל', 'example', 2, 'Many countries, including Israel, joined the project.', 'מציג חלק מתוך קבוצה גדולה יותר.'],
  ['in particular', 'במיוחד', 'example', 2, 'I love music, in particular jazz.', 'מדגיש פרט מסוים מתוך כלל.'],
  ['especially', 'בייחוד', 'example', 1, 'The city is busy, especially in summer.', 'מדגיש את המקרה הבולט ביותר.'],
  ['namely', 'כלומר, דהיינו', 'example', 3, 'Two players, namely Dan and Avi, were injured.', 'מפרט בדיוק למי או למה הכוונה.'],
  ['like', 'כמו', 'example', 1, 'Cities like Haifa have busy ports.', 'כשהוא בא לפני שם עצם — מציג דוגמה או דמיון.'],
  ['to illustrate', 'כדי להמחיש', 'example', 3, 'To illustrate this point, let us look at one case.', 'מסמן שעומדת לבוא דוגמה מפורטת.'],

  // ----- Sequence / time -----
  ['first of all', 'קודם כל', 'sequence', 1, 'First of all, read the question carefully.', 'פותח רשימה של שלבים או נימוקים.'],
  ['then', 'אחר כך, אז', 'sequence', 1, 'He opened the door, then he turned on the light.', 'מסמן את השלב הבא ברצף.'],
  ['afterwards', 'לאחר מכן', 'sequence', 2, 'We had dinner and afterwards went for a walk.', 'מה שקרה אחרי האירוע הקודם — שאלות סדר אירועים.'],
  ['finally', 'לבסוף', 'sequence', 1, 'Finally, the ship reached the port.', 'השלב האחרון או הנימוק האחרון.'],
  ['eventually', 'בסופו של דבר', 'sequence', 2, 'After many attempts, he eventually succeeded.', 'תוצאה שהגיעה אחרי זמן רב — לא "באופן אפשרי"!'],
  ['meanwhile', 'בינתיים', 'sequence', 2, 'He cooked dinner. Meanwhile, she cleaned the house.', 'שני אירועים בו-זמנית.'],
  ['at first', 'בהתחלה', 'sequence', 1, 'At first, nobody believed him.', 'מרמז שהמצב השתנה מאוחר יותר — שאלות על שינוי.'],
  ['later', 'מאוחר יותר', 'sequence', 1, 'Later, he became a famous coach.', 'מסמן התקדמות בזמן.'],
  ['until', 'עד ש-, עד', 'sequence', 1, 'They waited until the storm ended.', 'מציין נקודת סיום בזמן.'],
  ['by the time', 'עד ש-, עד שכבר', 'sequence', 3, 'By the time we arrived, the show had ended.', 'פעולה אחת הסתיימה לפני השנייה.'],
  ['as soon as', 'ברגע ש-', 'sequence', 2, 'Call me as soon as you arrive.', 'פעולה מיד אחרי פעולה אחרת.'],
  ['during', 'במהלך', 'sequence', 1, 'He slept during the movie.', 'בא לפני שם עצם המציין תקופה.'],
  ['previously', 'קודם לכן', 'sequence', 3, 'He previously worked as a teacher.', 'מציין מצב קודם — השוואה בין עבר להווה.'],
  ['recently', 'לאחרונה', 'sequence', 2, 'Scientists have recently found a new species.', 'מידע חדש; שאלות "What happened recently".'],
  ['nowadays', 'כיום', 'sequence', 2, 'Nowadays, most people use smartphones.', 'מתאר את ההווה, לעתים בהשוואה לעבר.'],
  ['at the same time', 'באותו זמן, בו-זמנית', 'sequence', 2, 'She was cooking and talking on the phone at the same time.', 'שני דברים שקורים בו-זמנית. לעתים משמש גם לניגוד עדין — בדקו את ההקשר.'],
  ['in the past', 'בעבר', 'sequence', 1, 'In the past, ships used wind power.', 'שאלות השוואה בין עבר להווה.'],

  // ----- Conclusion / restatement -----
  ['in conclusion', 'לסיכום', 'conclusion', 1, 'In conclusion, exercise is good for everyone.', 'מסמן את המסקנה — רמז חזק לשאלות main idea.'],
  ['to sum up', 'לסיכום', 'conclusion', 1, 'To sum up, the project was a success.', 'פסקת סיכום; לעתים קרובות מכילה את רעיון הטקסט כולו.'],
  ['in short', 'בקיצור', 'conclusion', 2, 'In short, the trip was a disaster.', 'מסכם במשפט אחד.'],
  ['overall', 'בסך הכול', 'conclusion', 2, 'Overall, the results were positive.', 'הערכה כללית — שימושי לשאלות על עמדת הכותב.'],
  ['all in all', 'בסך הכול', 'conclusion', 3, 'All in all, it was a good year.', 'נרדף ל-overall.'],
  ['in other words', 'במילים אחרות', 'conclusion', 2, 'He is a night owl. In other words, he stays up late.', 'מסביר מחדש רעיון קודם — שימושי למילים לא מוכרות.'],
  ['that is', 'כלומר', 'conclusion', 2, 'He is bilingual, that is, he speaks two languages.', 'מגדיר או מסביר את מה שנאמר קודם.'],
  ['as a whole', 'בכללותו', 'conclusion', 3, 'The team as a whole played well.', 'מתייחס לכלל ולא לפרט.'],

  // ----- Comparison -----
  ['compare', 'להשוות', 'comparison', 1, 'Compare the two ships and find the differences.', 'שאלות compare דורשות לציין דמיון או שוני.'],
  ['similarly', 'באופן דומה', 'comparison', 2, 'Cats need care. Similarly, dogs need attention.', 'מסמן דמיון בין שני דברים.'],
  ['likewise', 'כמו כן', 'comparison', 3, 'He worked hard; likewise, his sister did.', 'נרדף ל-similarly.'],
  ['in the same way', 'באותו אופן', 'comparison', 2, 'In the same way, plants need sunlight.', 'מצביע על דמיון.'],
  ['the same as', 'אותו דבר כמו', 'comparison', 1, 'My phone is the same as yours.', 'זהות מלאה בין שני דברים.'],
  ['different from', 'שונה מ-', 'comparison', 1, 'Life today is different from life in the past.', 'שאלות על הבדלים.'],
  ['similar to', 'דומה ל-', 'comparison', 1, 'This game is similar to chess.', 'דמיון חלקי.'],
  ['compared with', 'בהשוואה ל-', 'comparison', 2, 'Compared with last year, sales grew.', 'השוואה מספרית או איכותית.'],
  ['more than', 'יותר מ-', 'comparison', 1, 'More than half of the students passed.', 'שאלות עם מספרים ואחוזים — קראו בדיוק.'],
  ['less than', 'פחות מ-', 'comparison', 1, 'The trip took less than an hour.', 'מלכודת מספרים נפוצה.'],
  ['as… as', 'באותה מידה… כמו', 'comparison', 2, 'He is as tall as his father.', 'מציין שוויון.'],
  ['the most', 'הכי, ביותר', 'comparison', 1, 'It is the most important rule.', 'דרגת הפלגה — שאלות "What was the most…".'],

  // ----- Condition -----
  ['if', 'אם', 'condition', 1, 'If you practice, you will improve.', 'מציג תנאי; התוצאה תלויה בו.'],
  ['unless', 'אלא אם כן', 'condition', 2, 'We will not go unless the weather improves.', 'פירושו "if not" — מלכודת שלילה נפוצה.'],
  ['as long as', 'כל עוד', 'condition', 2, 'You can stay as long as you are quiet.', 'תנאי שחייב להתקיים לאורך זמן.'],
  ['provided that', 'בתנאי ש-', 'condition', 3, 'You may go, provided that you return early.', 'תנאי פורמלי.'],
  ['in case', 'למקרה ש-', 'condition', 2, 'Take an umbrella in case it rains.', 'הכנה לאפשרות עתידית.'],
  ['otherwise', 'אחרת', 'condition', 2, 'Hurry up; otherwise, we will miss the bus.', 'מה יקרה אם התנאי לא יתקיים.'],
  ['whether', 'האם', 'condition', 2, 'He did not know whether to stay or leave.', 'מציג שתי אפשרויות או ספק.'],
  ['even if', 'גם אם', 'condition', 2, 'I will go even if it rains.', 'התוצאה תתקיים בכל מקרה.'],

  // ----- Reference -----
  ['refer to', 'להתייחס ל-, להפנות ל-', 'reference', 1, 'What does the word "it" in line 4 refer to?', 'שאלות הפניה: חפשו את שם העצם שהמילה מחליפה, בדרך כלל לפניה.'],
  ['the former', 'הראשון (מבין שניים)', 'reference', 3, 'Tea and coffee are popular; the former is cheaper.', 'מתייחס לראשון מבין שני דברים שהוזכרו.'],
  ['the latter', 'האחרון (מבין שניים)', 'reference', 3, 'Tea and coffee are popular; the latter has more caffeine.', 'מתייחס לשני מבין שני דברים שהוזכרו.'],
  ['these', 'אלה', 'reference', 1, 'These problems were solved quickly.', 'מצביע על רבים שהוזכרו קודם — שאלות הפניה.'],
  ['such', 'כזה, כאלה', 'reference', 2, 'Such ideas were rare at that time.', 'מתייחס לסוג הדבר שתואר קודם.'],
  ['which', 'אשר, ש- (לדברים)', 'reference', 1, 'The ship, which was very old, sank.', 'מתייחס לשם העצם שלפניו.'],
  ['whose', 'ש…שלו/שלה', 'reference', 2, 'The man whose car was stolen called the police.', 'מציין שייכות.'],
  ['the above', 'הנ"ל, האמור לעיל', 'reference', 3, 'All the above facts are true.', 'מתייחס למידע שהוצג קודם.'],

  // ----- Question words / exam mechanics -----
  ['main purpose', 'המטרה העיקרית', 'question-word', 1, 'What is the main purpose of the article?', 'שואל למה הכותב כתב את הטקסט: להסביר, לשכנע, לתאר, להזהיר.'],
  ['main idea', 'הרעיון המרכזי', 'question-word', 1, 'What is the main idea of paragraph 2?', 'הרעיון שמסכם את כל הפסקה — לא פרט אחד בלבד.'],
  ['according to', 'לפי, על פי', 'question-word', 1, 'According to the text, why did the ship sink?', 'התשובה כתובה במפורש בטקסט — אל תסיקו מדעתכם.'],
  ['infer', 'להסיק', 'question-word', 2, 'What can we infer about the captain?', 'התשובה אינה כתובה במפורש; מסיקים מרמזים בטקסט.'],
  ['suggest', 'לרמוז; להציע', 'question-word', 2, 'The writer suggests that the plan may fail.', 'בשאלות: "What does the writer suggest" = מה הכותב רומז.'],
  ['identify', 'לזהות', 'question-word', 2, 'Identify the problem described in paragraph 3.', 'מצאו ושיימו פרט מדויק מהטקסט.'],
  ['explain', 'להסביר', 'question-word', 1, 'Explain why the team lost.', 'דורש סיבה ולא רק עובדה — ענו עם because.'],
  ['describe', 'לתאר', 'question-word', 1, 'Describe the city in your own words.', 'תיאור תכונות או אירוע.'],
  ['mention', 'להזכיר', 'question-word', 1, 'Which problem is mentioned in the text?', 'NOT mentioned — חפשו את התשובה שאינה מופיעה כלל.'],
  ['imply', 'לרמוז', 'question-word', 3, 'What does the last sentence imply?', 'נרדף ל-suggest במשמעות "לרמוז".'],
  ['conclude', 'להסיק, לסכם', 'question-word', 2, 'What can we conclude from the results?', 'מסקנה כללית שנובעת מהעובדות.'],
  ['purpose', 'מטרה', 'question-word', 1, 'The purpose of the visit was to learn.', 'שאלות "to…": התשובה מתחילה לעתים קרובות ב-to + פועל.'],
  ['the writer', 'הכותב', 'question-word', 1, 'The writer believes that sport is important.', 'שאלות על עמדת הכותב — שימו לב למילים כמו believe, think.'],
  ['state', 'לציין, לקבוע', 'question-word', 2, 'State two facts about the island.', 'דורש ציון עובדות מדויקות מהטקסט.'],
  ['complete the sentence', 'השלימו את המשפט', 'question-word', 1, 'Complete the sentence: The ship sank because…', 'ההשלמה צריכה להתאים דקדוקית ותוכנית לתחילת המשפט.'],
  ['true or false', 'נכון או לא נכון', 'question-word', 1, 'Is the statement true or false? Quote to support it.', 'נדרש בדרך כלל לצטט משפט מהטקסט כהוכחה.'],
  ['quote', 'ציטוט; לצטט', 'question-word', 2, 'Quote the sentence that shows his feelings.', 'העתיקו בדיוק את המילים מהטקסט.'],
  ['give two reasons', 'תנו שתי סיבות', 'question-word', 1, 'Give two reasons why the plan failed.', 'חפשו because, also, in addition כדי למצוא שתי סיבות.'],
  ['best title', 'הכותרת המתאימה ביותר', 'question-word', 2, 'Which is the best title for the text?', 'הכותרת חייבת לכסות את כל הטקסט, לא פסקה אחת.'],
  ['statement', 'טענה, היגד', 'question-word', 2, 'Which statement is correct according to the text?', 'בדקו כל היגד מול הטקסט — מילה אחת יכולה להפוך אותו לשגוי.'],
  ['attitude', 'עמדה, יחס', 'question-word', 3, 'What is the writer\'s attitude toward the idea?', 'חיובית, שלילית, ניטרלית, ספקנית — חפשו מילות רגש.'],
  ['support', 'לתמוך; לחזק', 'question-word', 2, 'Which sentence supports this idea?', 'מצאו משפט שמוכיח את הטענה.'],
  ['in line', 'בשורה', 'question-word', 1, 'What does "they" in line 6 refer to?', 'חזרו לשורה המצוינת וקראו גם את המשפט שלפניה.'],
  ['paragraph', 'פסקה', 'question-word', 1, 'Read paragraph 3 again.', 'השאלה ממקדת אתכם בפסקה מסוימת — קראו רק אותה תחילה.'],
  ['not mentioned', 'לא מוזכר', 'question-word', 2, 'Which of the following is NOT mentioned?', 'שאלת שלילה: שלוש תשובות מופיעות בטקסט, אחת לא.'],
  ['relate to', 'להתייחס ל-, לקשור ל-', 'question-word', 2, 'How does paragraph 2 relate to paragraph 1?', 'שאלות קשר בין פסקאות: דוגמה, ניגוד, תוצאה, הרחבה.'],
  ['in order to show', 'כדי להראות', 'question-word', 2, 'The writer mentions the story in order to show…', 'שאלות מטרה של פרט מסוים בטקסט.'],
  ['which of the following', 'איזה מהבאים', 'question-word', 1, 'Which of the following is true?', 'פתיחה נפוצה לשאלות אמריקאיות.'],
  ['in your own words', 'במילים שלכם', 'question-word', 2, 'Explain in your own words what happened.', 'אסור להעתיק — יש לנסח מחדש.'],
  ['example of', 'דוגמה ל-', 'question-word', 2, 'The fire is an example of a natural disaster.', 'שאלות "is an example of" — זהו את הקטגוריה הכללית.'],

  // ----- Academic vocabulary -----
  ['increase', 'עלייה; לגדול', 'academic', 1, 'There was an increase in the number of tourists.', 'שאלות על מגמות: increase מול decrease.'],
  ['decrease', 'ירידה; לרדת', 'academic', 1, 'The number of fish decreased.', 'הפך של increase.'],
  ['reduce', 'להפחית', 'academic', 2, 'The new rule reduced accidents.', 'פועל המציין הקטנה במכוון.'],
  ['improve', 'לשפר', 'academic', 1, 'Reading every day will improve your English.', 'תוצאה חיובית של פעולה.'],
  ['develop', 'לפתח; להתפתח', 'academic', 1, 'The town developed into a big city.', 'שינוי הדרגתי לאורך זמן.'],
  ['provide', 'לספק', 'academic', 2, 'The school provides free books.', 'מי נותן מה למי.'],
  ['require', 'לדרוש', 'academic', 2, 'This job requires patience.', 'מה נחוץ כדי להצליח.'],
  ['achieve', 'להשיג', 'academic', 2, 'She achieved her goal.', 'הצלחה אחרי מאמץ.'],
  ['prevent', 'למנוע', 'academic', 2, 'Seat belts prevent injuries.', 'עצירה של משהו לפני שקורה.'],
  ['protect', 'להגן', 'academic', 1, 'The wall protected the city.', 'מטרת פעולה — שאלות purpose.'],
  ['claim', 'לטעון; טענה', 'academic', 2, 'He claims that he saw a ghost.', 'טענה שאינה בהכרח עובדה — חשוב בשאלות עמדה.'],
  ['discover', 'לגלות', 'academic', 1, 'They discovered an old ship under the sea.', 'מציאת דבר שלא היה ידוע.'],
  ['research', 'מחקר', 'academic', 1, 'New research shows that sleep is important.', 'מבוא נפוץ לממצאים בטקסט מדעי.'],
  ['evidence', 'ראיה, הוכחה', 'academic', 2, 'There is no evidence that he was there.', 'שאלות: מה מוכיח את הטענה.'],
  ['survey', 'סקר', 'academic', 2, 'A survey asked 500 teenagers about their habits.', 'מקור לנתונים ואחוזים בטקסט.'],
  ['approximately', 'בערך', 'academic', 2, 'Approximately 300 people came.', 'מספר לא מדויק — שימו לב בשאלות מספרים.'],
  ['significant', 'משמעותי', 'academic', 2, 'There was a significant change in prices.', 'שינוי גדול וחשוב.'],
  ['rely on', 'להסתמך על', 'academic', 2, 'Sailors relied on the stars to find their way.', 'תלות במשהו.'],
  ['deal with', 'להתמודד עם', 'academic', 2, 'The city had to deal with the flood.', 'פתרון בעיה — שאלות על פתרונות.'],
  ['focus on', 'להתמקד ב-', 'academic', 1, 'The article focuses on young athletes.', 'שאלות נושא: על מה הטקסט מתמקד.'],
  ['take part in', 'להשתתף ב-', 'academic', 1, 'Thousands took part in the race.', 'השתתפות באירוע.'],
  ['ability', 'יכולת', 'academic', 1, 'He has the ability to learn fast.', 'שם עצם המציין כישרון או כושר.'],
  ['advantage', 'יתרון', 'academic', 1, 'One advantage of the plan is its low cost.', 'שאלות יתרונות וחסרונות.'],
  ['disadvantage', 'חיסרון', 'academic', 2, 'The main disadvantage is the noise.', 'הפך של advantage.'],
  ['challenge', 'אתגר', 'academic', 1, 'Climbing the mountain was a big challenge.', 'קושי שצריך להתגבר עליו.'],
  ['solution', 'פתרון', 'academic', 1, 'They found a solution to the problem.', 'שאלות בעיה-פתרון.'],
  ['remain', 'להישאר', 'academic', 2, 'The mystery remains unsolved.', 'מצב שלא השתנה.'],
  ['attempt', 'ניסיון; לנסות', 'academic', 2, 'His first attempt failed.', 'ניסיון — לא בהכרח מוצלח.'],
  ['decline', 'ירידה; לסרב', 'academic', 3, 'The decline of the empire took centuries.', 'שתי משמעויות: ירידה או סירוב.'],
  ['majority', 'רוב', 'academic', 2, 'The majority of students passed the test.', 'יותר ממחצית — שאלות אחוזים.'],
  ['minority', 'מיעוט', 'academic', 3, 'Only a minority agreed with him.', 'פחות ממחצית.'],
  ['likely', 'סביר, צפוי', 'academic', 2, 'It is likely to rain tomorrow.', 'מציין סבירות ולא ודאות.'],
  ['common', 'נפוץ; משותף', 'academic', 1, 'This is a common mistake.', 'שאלות "What do X and Y have in common" = מה משותף.'],
  ['rare', 'נדיר', 'academic', 2, 'This bird is very rare.', 'הפך של common.'],
  ['ancient', 'עתיק', 'academic', 2, 'They found an ancient city.', 'נפוץ בטקסטים היסטוריים.'],
  ['influence', 'השפעה; להשפיע', 'academic', 2, 'Her teacher had a great influence on her.', 'השפעה של אדם או רעיון.'],
  ['tradition', 'מסורת', 'academic', 1, 'It is a tradition to eat together on Friday.', 'נושא נפוץ בטקסטים על תרבות.'],
  ['benefit', 'תועלת; להועיל', 'academic', 2, 'Exercise has many benefits.', 'יתרון או רווח ממשהו.'],
  ['risk', 'סיכון', 'academic', 1, 'Smoking increases the risk of disease.', 'סכנה אפשרית.'],
  ['goal', 'מטרה, יעד', 'academic', 1, 'His goal is to become a pilot.', 'שאלות מטרה.'],
  ['strategy', 'אסטרטגיה, תוכנית פעולה', 'academic', 2, 'The coach changed his strategy.', 'נפוץ בטקסטים על ספורט, צבא ועסקים.'],
  ['crew', 'צוות (ספינה/מטוס)', 'academic', 2, 'The crew worked through the night.', 'נפוץ בטקסטים על ים ותעופה.'],
  ['era', 'תקופה, עידן', 'academic', 3, 'The digital era changed communication.', 'נפוץ בטקסטים היסטוריים.'],
  ['reveal', 'לחשוף', 'academic', 2, 'The study revealed surprising results.', 'מציג מידע חדש או מוסתר.'],
  ['unknown', 'לא ידוע', 'academic', 1, 'The cause of the fire is still unknown.', 'נפוץ בטקסטים על תעלומות.'],

  // ----- Opinion -----
  ['in my opinion', 'לדעתי', 'opinion', 1, 'In my opinion, reading is the best hobby.', 'ביטוי פתיחה לדעה אישית — שימושי במיוחד ב-COBE.'],
  ['I believe that', 'אני מאמין ש-', 'opinion', 1, 'I believe that sport teaches teamwork.', 'מציג עמדה; בטקסט מסמן את דעת הכותב.'],
  ['the main point is', 'הנקודה העיקרית היא', 'opinion', 1, 'The main point is that we must work together.', 'מדגיש את הרעיון המרכזי.'],
  ['it seems that', 'נראה ש-', 'opinion', 2, 'It seems that the plan is working.', 'מציג השערה ולא עובדה ודאית.'],
  ['agree', 'להסכים', 'opinion', 1, 'I agree with the writer.', 'שאלות על הסכמה עם עמדה.'],
  ['disagree', 'לא להסכים', 'opinion', 1, 'Many experts disagree with this idea.', 'מציג מחלוקת בטקסט.'],
  ['argue', 'לטעון; להתווכח', 'opinion', 3, 'The writer argues that cities need more parks.', 'בטקסט עיוני: "argues" = טוען, לא "מתווכח".'],
  ['point of view', 'נקודת מבט', 'opinion', 2, 'From his point of view, the game was fair.', 'שאלות על עמדות שונות בטקסט.'],
  ['on the whole', 'בדרך כלל, בסך הכול', 'opinion', 3, 'On the whole, I enjoyed the book.', 'הערכה כללית מאוזנת.'],
];

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/…/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const MECHANISM_TERMS: MechanismTerm[] = rows.map(
  ([term, hebrew, category, difficulty, example, examUsage]) => ({
    id: `m-${slugify(term)}`,
    term,
    hebrew,
    category,
    difficulty,
    example,
    examUsage,
  }),
);

export const TERM_BY_ID: Record<string, MechanismTerm> = Object.fromEntries(
  MECHANISM_TERMS.map((t) => [t.id, t]),
);

export const CATEGORY_LABELS: Record<TermCategory, { he: string; en: string }> = {
  contrast: { he: 'ניגוד', en: 'Contrast' },
  'cause-effect': { he: 'סיבה ותוצאה', en: 'Cause & Effect' },
  addition: { he: 'הוספה', en: 'Addition' },
  example: { he: 'דוגמה', en: 'Example' },
  sequence: { he: 'רצף וזמן', en: 'Sequence & Time' },
  conclusion: { he: 'סיכום והסבר', en: 'Conclusion' },
  comparison: { he: 'השוואה', en: 'Comparison' },
  condition: { he: 'תנאי', en: 'Condition' },
  reference: { he: 'הפניה', en: 'Reference' },
  'question-word': { he: 'מילות שאלה', en: 'Question Words' },
  academic: { he: 'אוצר מילים אקדמי', en: 'Academic' },
  opinion: { he: 'הבעת דעה', en: 'Opinion' },
};

/**
 * Categories whose terms are "logic connectors" (question-logic domain).
 * Everything else counts towards the vocabulary domain.
 */
export const LOGIC_CATEGORIES: TermCategory[] = [
  'contrast',
  'cause-effect',
  'addition',
  'example',
  'sequence',
  'conclusion',
  'comparison',
  'condition',
  'reference',
  'question-word',
];
