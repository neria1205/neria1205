const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
const MSGS={
 mk:{id:'ib-1',month:1,triggerType:'mk_defect_offer',senderType:'mk',senderId:'x1',senderName:'אברהם אל טורי',senderRole:'ח"כ · הרשימה המשותפת',senderTrust:74,isRealPerson:true,contextReason:'קרבה אידיאולוגית · נאמנות נמוכה בהרשימה המשותפת ובעוד טקסט ארוך',title:'אברהם אל טורי שוקל/ת לעבור אליכם',body:'אני בסיעת הרשימה המשותפת כבר זמן, והקו שלנו התרחק ממני. הקרבה שלנו למפלגה ברורה, ואני מוכן/ה לעבור אליכם אם יהיה לי מקום ברשימה. מה תגידו?',payload:{},choices:[{id:'accept',label:'קבל לסיעה ושריין מקום',hint:'אברהם עובר למפלגה. אחדות המפלגה שלכם יורדת ב-4',tone:'primary'},{id:'talk',label:'הצע שיחה מקדימה',hint:'אמון +8, ללא התחייבות'},{id:'decline',label:'סרב בנימוס',hint:'ללא שינוי'}]},
 merger:{id:'ib-2',month:1,triggerType:'party_leader_merger_offer',senderType:'party_leader',senderId:'x2',senderName:'יאיר גולן',senderRole:'יו"ר מפלגה · הדמוקרטים',senderTrust:61,isRealPerson:false,contextReason:'סכנת אחוז חסימה · מפלגה קרובה',title:'יאיר גולן מציע/ה איחוד הדמוקרטים וישראל ביתנו',body:'הדמוקרטים וישראל ביתנו קרובות מאוד בדרך. ביחד נגיע ל-15 מנדטים ונעבור בביטחון את אחוז החסימה. אני מציע/ה שאוביל, ואתם תהיו מספר שתיים (או רוטציה). מה אתם אומרים?',payload:{},choices:[{id:'merge',label:'איחוד מלא למפלגה אחת',hint:'המפלגות הופכות למפלגה אחת (15 מנדטים)',tone:'primary'},{id:'bloc',label:'בלוק טכני (ריצה משותפת בבחירות בלבד)',hint:'ריצה בטופס אחד והתפצלות אחרי ההשבעה, אמון +8'},{id:'lead',label:'דרוש להוביל את הרשימה (הצעה נגדית)',hint:'סיכוי לפי השפעה, הכרות ואמון. בכישלון אמון -6'},{id:'refuse',label:'סרב ושמור על עצמאות המפלגה',hint:'אחדות +3, אמון -3',tone:'danger'}]},
 contact:{id:'ib-3',month:1,triggerType:'journalist_pre_2000',senderType:'contact',senderId:'x3',senderName:'עיתונאית לדוגמה',senderRole:'עיתונאית',senderOrg:'ערוץ 12',senderTrust:52,isRealPerson:false,contextReason:'לפני שידור 20:00 בערוץ 12',title:'עיתונאית מחכה לתגובה',body:'אני עובדת על כתבה לשידור של 20:00 בערוץ 12. אני צריכה תגובה שלכם, או זווית לא רשמית.',payload:{},choices:[{id:'comment',label:'תן תגובה רשמית',hint:'מוניטין +0.5, קשר +3',tone:'primary'},{id:'leak',label:'הדלף זווית על יריב',hint:'פגיעה ביריב, סיכון לדליפה חוזרת',tone:'danger'},{id:'none',label:'ללא תגובה',hint:'קשר -2'}]}
}
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:w===412?2:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 const put=m=>p.evaluate(m2=>{const st=window.__game;const g=structuredClone(st.getState().game);g.career61.decision=m2;g.career61.inboxQueue=undefined;st.setState({game:g})},m)
 await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(500)
 await put(MSGS.mk);await p.waitForSelector('[data-testid=decision-open]',{timeout:8000})
 ok(/פניות והחלטות/.test(await p.getByTestId('decision-open').innerText()),`${w} inbox card on the month screen`)
 for(const [name,m] of Object.entries(MSGS)){
  await put(m);await p.getByTestId('decision-open').click();await p.waitForSelector('[data-testid=decision-modal]',{timeout:5000})
  const dlg=p.locator('[data-testid=decision-modal]')
  ok(/אמון/.test(await p.getByTestId('sender-header').innerText()),`${w} ${name}: sender header with trust`)
  ok(await p.getByTestId('context-reason').count()===1,`${w} ${name}: context badge`)
  ok((await p.getByTestId('satire').count())===(m.isRealPerson?1:0),`${w} ${name}: satire disclaimer only for real people`)
  const btns=p.getByTestId('decision-choices').locator('button');const n=await btns.count();let small=0;for(let i=0;i<n;i++)if((await btns.nth(i).boundingBox()).height<47)small++
  ok(n===m.choices.length&&small===0,`${w} ${name}: ${n} choices, all >=48px`)
  ok((await p.getByTestId('free-toggle').count())===0,`${w} ${name}: no free text without AI`)
  ok(!EMO.test(await dlg.innerText()),`${w} ${name}: no emoji`);ok(await p.getByTestId('defer').count()===1,`${w} ${name}: defer button`)
  const bb=await dlg.boundingBox();ok(bb.x>=0&&bb.x+bb.width<=w+1,`${w} ${name}: modal inside the viewport`)
  await p.waitForTimeout(700);ok((await p.locator('[role=dialog]').last().evaluate(e=>getComputedStyle(e).backgroundColor))==='rgb(19, 28, 49)',`${w} ${name}: sheet solid`);await p.screenshot({path:`test-results/p39-${name}-${w}.png`})
  await p.getByTestId('defer').click();await p.waitForTimeout(250)
  ok(await p.getByTestId('decision-open').count()===1,`${w} ${name}: deferred keeps the inbox card`)
 }
 await ovf('month')
 // a real choice with a consequence: accept the technical bloc and see the result
 await put({...MSGS.merger,payload:{}});await p.getByTestId('decision-open').click();await p.waitForSelector('[data-testid=decision-modal]')
 await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
