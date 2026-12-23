// v91: permission request (half day, tracker, history), papers from the taught syllabus, result publish guide, class tests.
// Run on a TEST server with the 26-class test data:  node tests/v91.cjs http://localhost:8091
const path=require("path");const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const BASE=process.argv[2]||"http://localhost:8091";const W=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,d)=>{console.log((c?"PASS ":"FAIL ")+n+(d!==undefined?" · "+JSON.stringify(d).slice(0,220):""));if(!c)fails++;};
async function login(b,tab,u,pw,mobile){const c=await b.createBrowserContext(),p=await c.newPage();
  if(mobile)await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});else await p.setViewport({width:1280,height:900});
  p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));
  await p.goto(BASE,{waitUntil:"load"});await p.waitForSelector(`[data-tab="${tab}"]`,{timeout:60000});await p.click(`[data-tab="${tab}"]`);
  await p.type("#lu",u);await p.type("#lp",pw);await p.click("#loginBtn");await W(3000);
  await p.evaluate(()=>{["vv-install","vv-pn"].forEach(i=>{const x=document.getElementById(i);if(x)x.remove();});});return p;}
const go=(p,pg)=>p.evaluate(x=>{S.page=x;render();},pg);
let AD=null;
async function adminPage(b){const c=await b.createBrowserContext(),p=await c.newPage();p.errs=[];await p.goto(BASE+"/admin",{waitUntil:"load"});await p.waitForSelector("#lu");await p.type("#lu","EMP-200");await p.type("#lp","office123");await p.click("#loginBtn");await W(3000);return p;}
const blocked=()=>AD.evaluate(async()=>{const r=await apiCall("GET","/api/history?limit=15");return r.rows.filter(x=>x.kind==="blocked").map(x=>x.text);});
(async()=>{const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
 AD=await adminPage(b);
 /* ---------- 1. permission request ---------- */
 const t=await login(b,"teacher","EMP-104","teacher123");
 const menu=await t.evaluate(()=>menu().flatMap(([,x])=>x).map(id=>id+":"+PAGES[id].name));
 ok("menu says Permission request",menu.includes("tleave:Permission request"),menu.filter(x=>/tleave|tctest/.test(x)));
 ok("Class tests is in the teacher menu",menu.some(x=>x.startsWith("tctest:")));
 await go(t,"tleave");await W(500);
 const f1=await t.evaluate(()=>({title:document.querySelector("h1")&&document.querySelector("h1").textContent,types:[...document.querySelectorAll("#lv1 option")].map(o=>o.textContent),earnedAnywhere:/Earned/.test(document.querySelector("#root, main, body").innerText)}));
 ok("page title is Permission request",/Permission request/.test(f1.title),f1.title);
 ok("no Earned leave in the form or page",!f1.types.some(x=>/Earned/.test(x))&&!f1.earnedAnywhere,f1.types);
 ok("Half-day permission is offered",f1.types.includes("Half-day permission"));
 const before=await t.evaluate(()=>LEAVE_BAL["EMP-104"].CL);
 await t.select("#lv1","HD");await W(500);
 ok("half day shows Forenoon/Afternoon",await t.evaluate(()=>!!document.querySelector("#lv5")&&!document.querySelector("#lv3")));
 await t.evaluate(()=>{const d=new Date(Date.now()+3*864e5);document.querySelector("#lv2").value=d.toISOString().slice(0,10);});
 await t.select("#lv5","AN");await t.type("#lv4","Bank work");await t.evaluate(()=>document.querySelector('form[data-form="leave"]').requestSubmit());await W(2500);
 const ap=await t.evaluate(()=>{const a=APPROVALS.find(x=>x.type==="leave"&&x.data.staff==="EMP-104"&&x.data.half);return a&&{id:a.id,title:a.title,days:a.data.days,type:a.data.type,half:a.data.half,on:a.data.on};});
 ok("half-day request sent (0.5 day of casual leave, afternoon)",ap&&ap.days===0.5&&ap.type==="CL"&&ap.half==="AN",ap);
 const tr=await t.evaluate(()=>({tab:S.ui.lvt,steps:document.querySelectorAll(".lv-req .lv-steps li").length,now:!!document.querySelector(".lv-req .lv-steps li.now")}));
 ok("request tracker opens with the steps",tr.tab==="track"&&tr.steps>=3&&tr.now,tr);
 await t.evaluate(()=>{document.querySelector('[data-ui="lvt:apply"]').click();});await W(300);await t.select("#lv1","SL");await W(300);
 await t.evaluate(()=>{document.querySelector("#lv3").value="25";document.querySelector("#lv4").value="Long illness";document.querySelector('form[data-form="leave"]').requestSubmit();});await W(800);
 ok("more sick days than left is refused",!(await t.evaluate(()=>APPROVALS.some(a=>a.data&&a.data.reason==="Long illness"))));
 ok("server took the request",!(await blocked()).length,await blocked());
 /* principal approves */
 const pr=await login(b,"principal","principal","principal123");
 await pr.evaluate(async id=>{await new Promise(r=>setTimeout(r,4500));decide(id,true);},ap.id);await W(4000);
 ok("principal's approval accepted",!(await blocked()).length,await blocked());
 await W(5000);await t.evaluate(()=>{S.ui.lvt="hist";render();});await W(500);
 const h=await t.evaluate(()=>({cl:LEAVE_BAL["EMP-104"].CL,hist:document.querySelectorAll(".lv-req").length,txt:(document.querySelector(".lv-list")||{}).innerText||""}));
 ok("approved half day takes 0.5 casual leave",h.cl===before-0.5,{before,after:h.cl});
 ok("history shows this month's decided request",h.hist>=1&&/Half-day/.test(h.txt),h.txt.slice(0,80));
 const old=await t.evaluate(()=>{const a=APPROVALS.find(x=>x.type==="leave"&&x.data.staff==="EMP-104"&&x.data.half);a.data.on="2026-01-05";render();const n=document.querySelectorAll(".lv-req").length;a.data.on=new Date().toISOString().slice(0,10);return n;});
 ok("last month's requests drop out of history",old===h.hist-1,{was:h.hist,now:old});
 /* ---------- 2. paper from the taught syllabus ---------- */
 await t.evaluate(()=>{S.ui.qpk="9-A|Mathematics";S.ui.qbt="make";S.page="tqpaper";render();});await W(800);
 const q=await t.evaluate(()=>{const i=sylInfo("9-A","Mathematics");return {done:i.done,total:i.total,on:[...document.querySelectorAll(".qp-chips .qpchip:not([disabled])")].length,off:document.querySelectorAll(".qp-chips .qpchip.qp-off").length,
   chosen:S.ui.qbch["9-A|Mathematics"],sample:!!document.querySelector('[data-act="qpGen"]'),note:(document.querySelector(".qp-taught")||{}).textContent||""};});
 ok("only taught chapters can be chosen",q.on===q.done&&q.off===q.total-q.done&&q.chosen.every(n=>n<q.done),q);
 ok("note says the paper uses finished chapters",/finished in Syllabus/.test(q.note));
 await t.evaluate(()=>{document.querySelector('[data-act="qpTerm"][data-t="3"]')&&document.querySelector('[data-act="qpTerm"][data-t="3"]').click();});await W(500);
 const q3=await t.evaluate(()=>S.ui.qbch["9-A|Mathematics"]);ok("a term with no finished chapter falls back to the taught ones",q3.length&&q3.every(n=>n<q.done),q3);
 const sent=await t.evaluate(async()=>{let body=null;const o=window.fetch;window.fetch=(u,opt)=>{if(String(u).includes("/api/ai/qpaper")){body=JSON.parse(opt.body);return Promise.resolve(new Response(JSON.stringify({questions:[],short:[]}),{status:200,headers:{"content-type":"application/json"}}));}return o(u,opt);};
   try{await ACT.qgGen();}catch(e){}window.fetch=o;return body&&body.chapters;});
 ok("the writer gets only taught chapters",Array.isArray(sent)&&sent.length>0&&sent.length<=q.done,sent);
 const zero=await t.evaluate(()=>{const y=SYLLABUS["9-A|Mathematics"],d=y.done,sd=y.subDone;y.done=0;y.subDone={};S.ui.qbch={};render();
   const r={none:!!document.querySelector(".qp-none"),dis:[...document.querySelectorAll('[data-act="qgGen"],[data-act="qbGen"]')].every(x=>x.disabled)};y.done=d;y.subDone=sd;render();return r;});
 ok("nothing taught: paper can't be made and Syllabus is offered",zero.none&&zero.dis,zero);
 /* ---------- 4. class tests ---------- */
 await go(t,"tctest");await W(500);
 await t.select("#ct1","10-A|Mathematics");await t.type("#ct2","Algebra slip test");await t.evaluate(()=>{document.querySelector("#ct4").value="20";document.querySelector('form[data-form="ctNew"]').requestSubmit();});await W(1000);
 const ed=await t.evaluate(()=>({open:!!S.ui.ctOpen,boxes:document.querySelectorAll(".ct-in").length,ids:[...document.querySelectorAll(".ct-in")].map(x=>x.dataset.sid)}));
 ok("test created; mark boxes for the class",ed.open&&ed.boxes>0,ed.boxes);
 const other=ed.ids.find(x=>x!=="ST24082");
 await t.evaluate((o)=>{document.querySelectorAll(".ct-in").forEach(el=>{el.value=el.dataset.sid==="ST24082"?"17.5":el.dataset.sid===o?"AB":"12";});},other);
 await t.evaluate(()=>{const el=document.querySelector(".ct-in");el.dataset.keep=el.value;el.value="25";});
 await t.evaluate(()=>document.querySelector('[data-act="ctPub"]').click());await W(500);
 ok("a mark above the maximum is refused",await t.evaluate(()=>!!document.querySelector(".ct-in.bad")&&!S.overlay));
 await t.evaluate(()=>{const el=document.querySelector(".ct-in");el.value=el.dataset.keep;document.querySelector('[data-act="ctPub"]').click();});await W(600);
 await t.evaluate(()=>document.querySelector('[data-act="ctPubYes"]').click());await W(3500);
 const ct=await t.evaluate(()=>{const x=CTESTS.find(y=>y.title==="Algebra slip test");return x&&{st:x.status,m:x.marks.ST24082,n:Object.keys(x.marks).length};});
 ok("published with the marks",ct&&ct.st==="published"&&ct.m===17.5,ct);
 ok("server took the class test",!(await blocked()).length,await blocked());
 const msg=await t.evaluate(()=>MSG_LOG.find(m=>/Class test result/.test(m.text)));ok("parents and students are told",msg&&/10-A/.test(msg.to),msg);
 /* the server refuses a test for someone else's class */
 await t.evaluate(()=>{CTESTS.unshift({id:"CTBAD1",by:"EMP-104",cls:"5-B",sub:"EVS",title:"Not mine",date:"2026-12-20",max:10,marks:{},status:"draft",at:""});render(true);});await W(4000);
 const bl=await blocked();ok("server refuses a test for a class the teacher doesn't teach",bl.some(x=>/own classes and subjects/.test(x)),bl);
 /* student and parent */
 const s=await login(b,"family","ST24082","student123",true);await go(s,"sresult");await W(600);
 const sv=await s.evaluate(o=>{const L=CTESTS;return {n:L.length,mine:(L[0]||{}).marks,avg:(L[0]||{}).avg,others:L.some(t=>t.marks&&o in t.marks),txt:document.body.innerText.includes("Algebra slip test")};},other);
 ok("student sees the test on Results",sv.txt&&sv.n===1,sv);
 ok("student sees only their own mark, with the class average",sv.mine&&sv.mine.ST24082===17.5&&!sv.others&&typeof sv.avg==="number",sv);
 await t.evaluate(()=>{const x=CTESTS.find(y=>y.title==="Algebra slip test");ACT.ctUnpub({id:x.id});});await W(5000);
 await s.reload({waitUntil:"load"});await W(4000);
 ok("withdrawn test disappears for families",await s.evaluate(()=>CTESTS.length===0));
 /* ---------- 3. result publish guide ---------- */
 const e=await login(b,"teacher","EMP-109","teacher123");
 await e.evaluate(()=>{S.ui.ecrx="ANN";S.page="ecresults";render();});await W(700);
 const g=await e.evaluate(()=>({steps:document.querySelectorAll(".rp-steps li").length,now:(document.querySelector(".rp-steps li.now b")||{}).textContent,btn:(document.querySelector(".rp-next .btn")||{}).textContent}));
 ok("result page shows the steps and the next action",g.steps===4&&g.now==="Marks entered"&&/Remind all/.test(g.btn||""),g);
 const n0=await e.evaluate(()=>MSG_LOG.length);await e.evaluate(()=>document.querySelector('[data-act="rpRemind"]').click());await W(400);
 ok("remind all sends one note per teacher",(await e.evaluate(()=>MSG_LOG.length))>n0);
 await e.evaluate(()=>{S.ui.ecrx="UT2";render();});await W(500);
 ok("published exam shows as done",await e.evaluate(()=>!!document.querySelector(".rp-next.ok")));
 const errs=[...t.errs,...pr.errs,...s.errs,...e.errs];ok("no page errors",!errs.length,errs);
 console.log(fails?fails+" FAILED":"ALL PASS");await b.close();process.exit(fails?1:0);})();
