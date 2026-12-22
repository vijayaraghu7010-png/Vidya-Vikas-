// Director as the highest authority: approvals that end with the director, and the server history.
// Run against a test server:  java -jar backend/target/vidyaa-vikas-erp.jar --port=8091 --data=<empty folder>
//                             node tests/director.cjs http://localhost:8091
const path=require("path");
const puppeteer=require(path.join("C:/Users/Raghu/Desktop/school/web/node_modules/puppeteer-core"));
const BASE=process.argv[2]||"http://localhost:8091";
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(name,cond,extra="")=>{console.log((cond?"PASS ":"FAIL ")+name+(extra?" · "+extra:""));if(!cond)fails++;};
async function login(b,tab,u,pw){const c=await b.createBrowserContext(),p=await c.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));p.errs=errs;
  await p.setViewport({width:1366,height:768});
  await p.goto(BASE,{waitUntil:"load",timeout:60000});await p.click(`[data-tab="${tab}"]`);await p.type("#lu",u);await p.type("#lp",pw);await p.click("#loginBtn");await wait(1500);return p;}
const go=(p,page,ui={})=>p.evaluate((page,ui)=>{Object.assign(S.ui,ui);S.page=page;render();},page,ui);
const flush=async p=>{await p.evaluate(()=>syncFlush());await wait(700);};
const fresh=async p=>{await p.evaluate(()=>pollOnce());await wait(500);};
const raw=(p,changes)=>p.evaluate(async c=>{const x=await fetch("/api/sync",{method:"POST",headers:{"Content-Type":"application/json","X-Requested-With":"vv"},body:JSON.stringify({changes:c})});return (await x.json()).rejected||{};},changes);
(async()=>{
  const b=await puppeteer.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:"new"});
  // a wrong password is recorded
  {const c=await b.createBrowserContext(),p=await c.newPage();await p.goto(BASE,{waitUntil:"load",timeout:60000});await p.click('[data-tab="teacher"]');await p.type("#lu","EMP-104");await p.type("#lp","nope1234");await p.click("#loginBtn");await wait(800);await c.close();}

  const dr=await login(b,"director","director","director123");
  const pr=await login(b,"principal","principal","principal123");

  // what reaches the director
  const st=await dr.evaluate(()=>({mine:forDirector().map(a=>a.type),c303:APPROVALS.find(a=>a.id==="AP-303").chain.join(">"),p306:APPROVALS.find(a=>a.id==="AP-306").chain.join(">")}));
  ok("seeded hire and expense wait for the director",st.mine.includes("hire")&&st.mine.includes("expense"),st.mine.join(","));
  ok("big concession and purchase now end with the director",st.c303.endsWith("director")&&st.p306.endsWith("director"),st.c303+" | "+st.p306);

  // principal can't bypass the director
  const hire=await pr.evaluate(()=>APPROVALS.find(a=>a.type==="hire"&&a.status!=="done").id);
  let r=await raw(pr,{APPROVALS:[{p:[{k:"id",v:hire},"status"],o:"set",v:"done"},{p:[{k:"id",v:hire},"result"],o:"set",v:"Approved"}]});
  ok("principal can't approve the director's step",!!r.APPROVALS,r.APPROVALS);
  r=await raw(pr,{TEACHERS:[{p:[],o:"add",k:"id",item:{id:"EMP-999",n:"Sneaky",subs:["Maths"]},at:"back"}]});
  ok("principal can't add staff directly",!!r.TEACHERS,r.TEACHERS);
  r=await raw(pr,{CONCESSIONS:[{p:["ST24015"],o:"set",v:{amount:9000,reason:"x"}}]});
  ok("principal can't give a concession above ₹5,000 directly",!!r.CONCESSIONS,r.CONCESSIONS);
  ok("principal's approve button is hidden on the director's step",await pr.evaluate(h=>!canAct(APPROVALS.find(a=>a.id===h)),hire));

  // principal accepts AP-303 (₹8,000): it goes on to the director, nothing applied yet
  await pr.evaluate(()=>decide("AP-303",true));await flush(pr);
  const a303=await pr.evaluate(()=>{const a=APPROVALS.find(x=>x.id==="AP-303");return{step:a.chain[a.step],status:a.status||"",conc:!!CONCESSIONS.ST24058};});
  ok("principal accepting AP-303 sends it to the director",a303.step==="director"&&a303.status!=="done",JSON.stringify(a303));
  ok("director is emailed",await pr.evaluate(()=>EMAILS.some(e=>e.to==="director"&&/AP-303|concession/i.test(e.body+e.subject))));

  // principal raises a new hire through the form: straight to the director
  await go(pr,"staff",{sftab:"records"});
  await pr.evaluate(()=>ACT.hireOpen());await wait(200);
  await pr.evaluate(()=>{const f=document.querySelector('form[data-form="hireReq"]');const set=(n,v)=>{f.querySelector(`[name="${n}"]`).value=v;};set("n","Meera Pillai");set("subs","Chemistry");set("qual","M.Sc, B.Ed");set("exp","4");set("basic","42000");set("joined","Feb 2027");set("reason","Chemistry teacher left in November");f.requestSubmit();});
  await flush(pr);
  const mine=await pr.evaluate(()=>{const a=APPROVALS.find(x=>x.type==="hire"&&x.data.n==="Meera Pillai");return a&&a.chain[a.step];});
  ok("principal's new-employee request goes straight to the director",mine==="director",mine);

  // director decides
  await fresh(dr);await go(dr,"dirapprovals");
  ok("director sees approvals waiting",await dr.evaluate(()=>forDirector().length)>=4);
  await dr.evaluate(h=>{ACT.apView({id:h});},hire);await wait(150);
  await dr.evaluate(()=>document.querySelector('#overlay [data-act="approve"]').click());await wait(1200);
  await fresh(dr);
  const emp=await dr.evaluate(h=>{const a=APPROVALS.find(x=>x.id===h);return{st:a.status,res:a.result,id:a.data.empId,inStaff:!!TEACHERS.find(t=>t.id===a.data.empId)};},hire);
  ok("director approves the hire: employee ID made and added to staff",emp.st==="done"&&emp.res==="Approved"&&emp.id&&emp.inStaff,JSON.stringify(emp));
  const nt=await login(b,"teacher",emp.id,"teacher123");
  ok("the new employee can log in",await nt.evaluate(()=>S.role==="teacher"&&!!S.user),emp.id);
  await dr.evaluate(()=>decide("AP-303",true));await flush(dr);await fresh(pr);
  ok("director approves AP-303: server adds the concession",await pr.evaluate(()=>CONCESSIONS.ST24058&&CONCESSIONS.ST24058.amount===8000));
  const exp=await dr.evaluate(()=>APPROVALS.find(a=>a.type==="expense"&&a.status!=="done").id);
  await dr.evaluate(e=>{ACT.apView({id:e});},exp);await wait(150);await dr.evaluate(e=>ACT.dirBack({id:e}),exp);await wait(150);
  await dr.evaluate(()=>{document.querySelector("#dirNote").value="Get two more quotes first.";document.querySelector('#overlay [data-act="dirBackSend"]').click();});await wait(1200);
  await fresh(pr);
  const eb=await pr.evaluate(e=>{const a=APPROVALS.find(x=>x.id===e);return{at:a.chain[a.step],note:a.back&&a.back.note,can:canAct(a)};},exp);
  ok("director sends the expense back to the principal with a note",eb.at==="principal"&&eb.note&&eb.can,JSON.stringify(eb));
  r=await raw(dr,{PAYMENTS:[{p:[],o:"arradd",front:[{rc:"X",amount:1}],back:[]}]});
  ok("director's login still can't change records",!!r.PAYMENTS,r.PAYMENTS);
  const dlg=await dr.evaluate(()=>{const before=AUDIT.length;ACT.hireOpen&&document.body.click();return S.role;});
  ok("director's decisions caused no page errors",dr.errs.length===0,dr.errs[0]||"");

  // history
  await go(dr,"history",{hwhen:"all"});await wait(1500);
  const h=await dr.evaluate(()=>({n:HIST.rows.length,kinds:[...new Set(HIST.rows.map(r=>r.kind))],dirApprove:HIST.rows.some(r=>/Director approved/.test(r.text)),principal:HIST.rows.some(r=>r.role==="Principal"&&r.kind==="change"),html:document.querySelectorAll("#root table tbody tr").length}));
  ok("history has logins, changes, wrong passwords and blocked tries",["login","change","failed","blocked"].every(k=>h.kinds.includes(k)),h.kinds.join(","));
  ok("history shows the director's and principal's actions",h.dirApprove&&h.principal);
  ok("history page lists rows",h.html>5,h.html+" rows");
  const den=await pr.evaluate(async()=>(await fetch("/api/history")).status);
  ok("only the director can read the history",den===403,String(den));
  await dr.evaluate(()=>{S.ui.hkind="blocked";render();});await wait(100);
  ok("history filter works",await dr.evaluate(()=>histFiltered().every(r=>r.kind==="blocked")&&histFiltered().length>0));

  // every director page renders
  const pages=await dr.evaluate(()=>menu().flatMap(([,ids])=>ids));
  const before=dr.errs.length;
  for(const pg of pages){await go(dr,pg);await wait(60);}
  ok("director: all "+pages.length+" pages render",dr.errs.length===before,dr.errs.slice(before)[0]||"");
  await b.close();
  console.log(fails?fails+" FAILED":"ALL PASSED");process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
