// Salary autopilot (v49), start to finish. First: node tests/salary-prep.cjs <emptyDir> 1  then start a test server on that folder:
//   java -jar backend/target/vidyaa-vikas-erp.jar --port=8093 --data=<emptyDir>   and run: node tests/salary.cjs http://localhost:8093
const puppeteer=require("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core");const w=ms=>new Promise(r=>setTimeout(r,ms));
const B=process.argv[2]||"http://localhost:8093";let fails=0;const ok=(c,m,x)=>{console.log((c?"PASS ":"FAIL ")+m+(x!==undefined?" · "+JSON.stringify(x).slice(0,240):""));if(!c)fails++;};
(async()=>{const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});const errs=[];
async function login(tab,u,pw,W=1366){const c=await b.createBrowserContext();const p=await c.newPage();p.on("pageerror",e=>errs.push(u+": "+e.message));await p.setViewport({width:W,height:900,isMobile:W<500,hasTouch:W<500});await p.goto(B+"/");await w(700);await p.click(`[data-tab="${tab}"]`).catch(()=>{});await p.type("#lu",u);await p.type("#lp",pw);await p.evaluate(()=>document.querySelector("#loginBtn").click());await w(6500);return p;}
const go=async(p,pg)=>{await p.evaluate(pg=>{S.page=pg;render(true);},pg);await w(500);};
const flush=async p=>{await p.evaluate(()=>window.vvFlushNow());await w(400);};
const txt=p=>p.evaluate(()=>document.querySelector("#work").innerText);
await w(26000); // server's first hourly run is 20 s after start
let ac=await login("office","EMP-215","office123");await go(ac,"accsal");
let R=await ac.evaluate(()=>PAYRUNS["2026-11"]&&{st:PAYRUNS["2026-11"].status,auto:PAYRUNS["2026-11"].auto,n:PAYRUNS["2026-11"].rows.length,sig:!!PAYRUNS["2026-11"].warnSig});
ok(R&&R.auto&&R.st==="draft"&&R.n>0,"ERP worked out November by itself",R);
ok(R&&R.sig,"held back: long loss of pay stops automatic sending");
ok(await ac.evaluate(()=>!APPROVALS.some(a=>a.type==="payroll"&&a.status!=="done")),"nothing sent to the director");
let t=await txt(ac);ok(/1 thing needs a look/.test(t)&&/Long loss of pay/.test(t),"page says what needs a look");
ok(/What the ERP did/.test(t)&&/Worked out by the ERP/.test(t),"shows what the ERP did");
await ac.screenshot({path:require("os").tmpdir()+"/sal-a1-held.png",fullPage:true});
const mails=await (await login("principal","principal","principal123")).evaluate(()=>EMAILS.filter(e=>/needs a look|is worked out/.test(e.subject)).map(e=>e.subject));
ok(mails.some(s=>/needs a look/.test(s))&&mails.some(s=>/worked out/.test(s)),"accountant emailed (worked out + needs a look)",mails);
// accountant confirms and sends
await ac.evaluate(()=>document.querySelector('[data-act="sxAsk"]').click());await w(300);
await ac.evaluate(()=>document.querySelector('[data-act="sxAskYes"]').click());await w(500);await flush(ac);
ok(await ac.evaluate(()=>PAYRUNS["2026-11"].status)==="approval","accountant sent it after checking");
// director approves
const di=await login("director","director","director123");const id=await di.evaluate(()=>(APPROVALS.find(a=>a.type==="payroll"&&a.status!=="done")||{}).id);
await di.evaluate(id=>ACT.approve({id}),id);await w(300);await flush(di);await w(1200);
ac=await login("office","EMP-215","office123");await go(ac,"accsal");
t=await txt(ac);ok(/Approved · pay the staff/.test(t),"hero: pay the staff");
await ac.evaluate(()=>document.querySelector('.sx-hero [data-act="sxPaid"]').click());await w(300);
await ac.evaluate(()=>document.querySelector('[data-form="sxPaidGo"] button.btn.primary').click());await w(400);await flush(ac);
t=await txt(ac);ok(/All done for November/.test(t),"hero: all done");
await ac.screenshot({path:require("os").tmpdir()+"/sal-a2-done.png"});
// plan: advance + monthly deduction (December preview)
await ac.evaluate(()=>{S.ui.sxT="plan";render(true);});await w(300);
const sid=await ac.evaluate(()=>document.querySelector("#pa-s option:nth-child(3)").value);
await ac.evaluate(sid=>{const f=document.querySelector('[data-form="sxAdvAdd"]');f.sid.value=sid;f.amt.value="6000";f.emi.value="2000";f.from.value="2026-12";f.querySelector("button").click();},sid);await w(300);
await ac.evaluate(sid=>{const f=document.querySelector('[data-form="sxDedAdd"]');f.sid.value=sid;f.label.value="Staff society";f.amt.value="500";f.from.value="2026-12";f.querySelector("button").click();},sid);await w(300);await flush(ac);
await ac.screenshot({path:require("os").tmpdir()+"/sal-a3-plan.png",fullPage:true});
const ac2=await login("office","EMP-215","office123");
const pl=await ac2.evaluate(()=>({a:PAYPLAN.adv.length,d:PAYPLAN.ded.length}));ok(pl.a===1&&pl.d===1,"plan saved on the server",pl);
const r=await ac2.evaluate(sid=>buildPayRows("2026-12",{TEACHERS,OFFICE,WORKERS,SATT,SATT_MONTH,PAYRUNS,PAYPLAN}).find(x=>x.id===sid),sid);
ok(r.nAdv===6000&&r.lessAdv===2000&&r.ded1===500&&r.balAdv===4000,"December takes the advance and deduction by itself",{n:r.nAdv,l:r.lessAdv,d:r.ded1,bal:r.balAdv});
// January after December released: recover again from balance
const r2=await ac2.evaluate(sid=>{const PR=JSON.parse(JSON.stringify(PAYRUNS));PR["2026-12"]={status:"released",rows:buildPayRows("2026-12",{TEACHERS,OFFICE,WORKERS,SATT,SATT_MONTH,PAYRUNS,PAYPLAN})};return buildPayRows("2027-01",{TEACHERS,OFFICE,WORKERS,SATT,SATT_MONTH,PAYRUNS:PR,PAYPLAN}).find(x=>x.id===sid);},sid);
ok(r2.oAdv===4000&&r2.lessAdv===2000&&r2.ded1===500&&r2.balAdv===2000,"January carries on by itself",{o:r2.oAdv,l:r2.lessAdv,bal:r2.balAdv});
// settings
await ac2.evaluate(()=>{S.page="accsal";S.ui.sxT="auto";render(true);});await w(300);
await ac2.evaluate(()=>{const f=document.querySelector('[data-form="sxSet"]');f.sendDay.value="5";f.querySelector("button").click();});await w(300);await flush(ac2);
await ac2.screenshot({path:require("os").tmpdir()+"/sal-a4-auto.png",fullPage:true});
const ac3=await login("office","EMP-215","office123");ok(await ac3.evaluate(()=>PAYPLAN.set.sendDay)===5,"settings saved");
// bad plan refused by server
const bad=await ac3.evaluate(async()=>{PAYPLAN.adv.push({id:"X1",sid:"NOPE",amt:5,emi:9,from:"2026-12"});await window.vvFlushNow();return 1;});await w(500);
const ac4=await login("office","EMP-215","office123");ok(await ac4.evaluate(()=>!PAYPLAN.adv.some(a=>a.id==="X1")),"server refuses a bad plan entry");
// a teacher can't see the plan
const te=await login("teacher","EMP-131","teacher123");ok(await te.evaluate(()=>!(PAYPLAN.adv||[]).length&&!(PAYPLAN.ded||[]).length),"teacher can't see advances");
// phone
const ph=await login("office","EMP-215","office123",390);await go(ph,"accsal");await ph.screenshot({path:require("os").tmpdir()+"/sal-a5-390.png",fullPage:true});
ok(await ph.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"fits a phone");
await ph.evaluate(()=>{S.ui.sxT="plan";render(true);});await w(300);ok(await ph.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"plan tab fits a phone");
ok(!errs.length,"no page errors",errs.slice(0,4));await b.close();console.log(fails?fails+" FAILED":"ALL PASSED");})().catch(e=>{console.error(e);process.exit(2);});
