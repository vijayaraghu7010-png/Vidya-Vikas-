// Runs the version 2.1 workflows through the real server, as different logins.
const path=require("path");
// Run on a TEST server with a data copy, never the live one:  node tests/flows.cjs http://localhost:8091
const BASE=process.argv[2]||"http://localhost:8091";
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(name,cond,extra="")=>{console.log((cond?"PASS ":"FAIL ")+name+(extra?" · "+extra:""));if(!cond)fails++;};
async function login(b,tab,u,pw){const c=await b.createBrowserContext(),p=await c.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));p.errs=errs;
  await p.goto(BASE,{waitUntil:"load",timeout:60000});await p.waitForSelector(`[data-tab="${tab}"]`,{timeout:60000});await p.click(`[data-tab="${tab}"]`);await p.type("#lu",u);await p.type("#lp",pw);await p.click("#loginBtn");await wait(1500);return p;}
const go=(p,page,ui={})=>p.evaluate((page,ui)=>{Object.assign(S.ui,ui);S.page=page;render();},page,ui);
const act=(p,sel)=>p.evaluate(s=>{const el=document.querySelector(s);if(!el)return false;el.click();return true;},sel);
const flush=async p=>{await p.evaluate(()=>syncFlush());await wait(700);};
const fresh=async p=>{await p.evaluate(()=>pollOnce());await wait(500);};
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  const pr=await login(b,"principal","principal","principal123");

  // every sub-tab of the new and changed pages renders
  const tabs={fees:["ftab",["overview","T1","T2","T3","arrears","structure","conc","accounts"]],transacc:["tatab",["papers","vouchers","summary"]],transport:["trtab",["list","live","papers"]],obsall:["obtab",["summary","faculty","area","trend","assign"]],otherworks:["owtab",["tracker","allot"]],circulars:["cirtab",["sent","class","new"]],settings:["settab",["roles","boards","email","safety","audit"]],exams:["extab",["setup","ett"]],staff:["sftab",["records","v21duty"]],qpapers:["qptab",["forwarded","all"]]};
  for(const [pg,[k,list]] of Object.entries(tabs))for(const v of list){const n=pr.errs.length;await go(pr,pg,{[k]:v});await wait(80);if(pr.errs.length>n)ok(`${pg} › ${v}`,false,pr.errs.at(-1));}
  for(const bd of ["Matric","CBSE","both"]){await pr.evaluate(x=>{S.board=x;},bd);for(const pg of ["dash","fees","attendance","reports"]){const n=pr.errs.length;await go(pr,pg);if(pr.errs.length>n)ok(`board ${bd} ${pg}`,false,pr.errs.at(-1));}}
  ok("principal: all tabs and board views render",pr.errs.length===0,pr.errs[0]||"");

  // question paper (v59): the teacher forwards the final paper to the HR office; no principal approval
  const t1=await login(b,"teacher","EMP-131","teacher123");
  await go(t1,"tqpaper",{qpk:"10-A|English"});
  await t1.evaluate(()=>{if(QP["10-A|English"])ACT.qpFwd();});await flush(t1);
  await fresh(pr);
  const blocked=await pr.evaluate(()=>{const q=QPAPERS["10-A|English"];return q&&q.status;});
  ok("QP: teacher forwards 10-A English to the HR office",blocked==="forwarded",String(blocked));
  await fresh(pr);await go(pr,"qpapers");
  await pr.evaluate(()=>{ACT.qpView({k:"10-A|English"});});await wait(200);
  ok("QP: principal only views (no approve form)",await pr.evaluate(()=>!document.querySelector('form[data-form="qpDecide"]')));
  const hr=await login(b,"office","EMP-225","office123");await go(hr,"hqp");
  await hr.evaluate(()=>{ACT.hqOpen({k:"10-A|English"});});await wait(300);
  await hr.evaluate(()=>{ACT.hqDone({k:"10-A|English"});});await flush(hr);
  await fresh(t1);ok("QP: HR marks it printed, the teacher sees it",!!(await t1.evaluate(()=>(QPAPERS["10-A|English"].hr||{}).printed)));

  // a teacher can't approve their own paper (server check)
  const r=await t1.evaluate(async()=>{const x=await fetch("/api/sync",{method:"POST",headers:{"Content-Type":"application/json","X-Requested-With":"vv"},body:JSON.stringify({changes:{QPAPERS:[{p:["12-A|Chemistry","status"],o:"set",v:"approved"}]}})});return (await x.json()).rejected;});
  ok("QP: server refuses a teacher approving",!!(r&&r.QPAPERS),r&&r.QPAPERS);

  // exam timetable: in-charge builds, clash check, principal approves and publishes
  const et=await login(b,"teacher","EMP-109","teacher123");
  await go(et,"examtt");
  await et.evaluate(()=>{FORM.ettNew({exam:"Unit Test 3",from:"2027-01-11",to:"2027-01-13"});});
  await et.evaluate(()=>{FORM.ettAdd({cls:"10-A",date:"2027-01-11",sub:"English",session:"FN",room:"Rm 18",invig:"EMP-104"});FORM.ettAdd({cls:"10-A",date:"2027-01-11",sub:"Mathematics",session:"FN",room:"Rm 18",invig:"EMP-104"});});
  ok("ETT: second paper same class same day blocked",await et.evaluate(()=>EXAM_TT.at(-1).rows.length)===1);
  await et.evaluate(()=>{FORM.ettAdd({cls:"10-A",date:"2027-01-12",sub:"Mathematics",session:"FN",room:"Rm 18",invig:"EMP-104"});const t=EXAM_TT.at(-1);ACT.ettSend({id:t.id});});
  await flush(et);
  await fresh(pr);const id=await pr.evaluate(()=>EXAM_TT.at(-1).id);
  ok("ETT: principal receives it as sent",await pr.evaluate(()=>EXAM_TT.at(-1).status)==="sent");
  await pr.evaluate(i=>{ACT.ettDecide({id:i,v:"approved"});ACT.ettDecide({id:i,v:"published"});},id);await flush(pr);
  const par=await login(b,"family","ST24037","parent123");
  const sees=await par.evaluate(()=>EXAM_TT.filter(t=>t.status==="published").map(t=>t.exam));
  ok("ETT: parent sees the published timetable",sees.includes("Unit Test 3"),sees.join(", "));

  // work handover: TT in-charge sends, principal approves, class moves to the new faculty
  const tt=await login(b,"teacher","EMP-104","teacher123");
  await go(tt,"substitution",{subtab:"handover"});
  ok("handover tab renders",tt.errs.length===0,tt.errs[0]||"");
  await fresh(pr);await pr.evaluate(()=>ACT.whDecide({id:"WH-1",v:"approved"}));await flush(pr);await fresh(pr);
  ok("handover: approved moves 9-A Social Science to EMP-196",await pr.evaluate(()=>teacherFor("9-A","Social Science"))==="EMP-196");

  // PTM: cannot confirm with fewer than 3 bookings
  const ci=await pr.evaluate(()=>(TEACHERS.find(t=>t.ct==="5-B")||{}).id);
  const pc=await login(b,"teacher",ci,"teacher123");
  const r2=await pc.evaluate(async id=>{const x=await fetch("/api/sync",{method:"POST",headers:{"Content-Type":"application/json","X-Requested-With":"vv"},body:JSON.stringify({changes:{PTM_MEET:[{p:[id,"status"],o:"set",v:"confirmed"}]}})});return (await x.json()).rejected;},ci);
  ok("PTM: server refuses confirming with under 3 bookings",!!(r2&&r2.PTM_MEET),r2&&r2.PTM_MEET);

  // director: every tab renders, no write buttons
  const d=await login(b,"director","director","director123");
  for(const pg of ["dirdash","fees","transacc","mess","transport","attendance","timetable","examresults","obsall","staffview","circulars","reports"]){await go(d,pg);}
  const writes=await d.evaluate(()=>document.querySelectorAll('#root .pad form[data-form], #root .pad [data-act="arrCollect"], #root .pad [data-act="qpFwd"]').length);
  ok("director: pages render with no forms",d.errs.length===0&&writes===0,d.errs[0]||"forms: "+writes);

  // the accountant portal is gone (v52): the principal records a bus voucher, the director (view only) sees it
  const ac=await login(b,"office","EMP-215","office123");
  ok("accountant portal is closed",await ac.evaluate(()=>!S.role));
  await pr.evaluate(()=>{FORM.voucher({date:"2026-12-03",bus:"R1",type:"Fuel",amount:"4200",approvedBy:"Principal",note:"Diesel"});});await flush(pr);
  await fresh(d);ok("principal's voucher reaches the director",await d.evaluate(()=>VOUCHERS.some(v=>v.amount===4200&&v.date==="2026-12-03")));

  const all=[pr,t1,et,par,tt,pc,d].flatMap(p=>p.errs);
  ok("no page errors in any login",all.length===0,all.slice(0,3).join(" | "));
  await b.close();console.log(fails?fails+" failed":"all passed");process.exit(fails?1:0);
})();
