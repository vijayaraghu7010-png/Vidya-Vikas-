"use strict";
/* Remove the built-in demo data (2 Jan 2027, user's request).
   A record is demo when it came from the demo scripts (public/js/data.js, data2.js) or from the server's own demo
   start-up steps, matched by its ID, by being unchanged from the demo, or by belonging to a demo student or staff
   member. Anything added since (real students, staff, entries) stays.
   Kept: the school setup (classes, boards, subjects, syllabus, halls, routes, fee plan, settings, hostel blocks and
   rooms), and the principal, director and admin logins (their demo names and contact details are blanked).
   clean(MEM, seed) changes MEM in place and returns the names of the records it changed. */

const J=x=>JSON.stringify(x);
const KEY_FIELDS=["id","rc","no","acc","badge"];
const PERSON_FIELDS=["sid","staff","by","to","from","faculty","observer","teacher","uid","t","who"];

function clean(MEM,seed){
  const changed=new Set(),mark=n=>changed.add(n);
  const S0=seed;
  const keepStaff=new Set();
  const principal=(MEM.OFFICE||[]).find(o=>o.okey==="principal"),admin=(MEM.OFFICE||[]).find(o=>o.okey==="admin");
  if(principal)keepStaff.add(principal.id);if(admin)keepStaff.add(admin.id);

  /* demo people: from the demo scripts, plus the ones the server's start-up steps added (warden, P.E.T teachers) */
  const demoStu=new Set((S0.STUDENTS||[]).map(s=>s.id));
  const startupStaff=[...(MEM.TEACHERS||[]),...(MEM.OFFICE||[])].filter(x=>!keepStaff.has(x.id)&&(
    ["+91 98450 10260","+91 98450 10301","+91 98450 10302"].includes(x.phone)||x.email==="warden@school.edu.in"||["Kavitha Raman","K. Murugan","Revathi Shankar","R. Karthik"].includes(x.n))).map(x=>x.id);
  const demoStaff=new Set([...(S0.TEACHERS||[]),...(S0.OFFICE||[]),...(S0.WORKERS||[])].map(x=>x.id).concat(startupStaff));
  keepStaff.forEach(id=>demoStaff.delete(id));
  const isDemoPerson=v=>typeof v==="string"&&(demoStu.has(v)||demoStaff.has(v));
  /* demo people's names (history, gate log and emails keep names, not IDs), the kept logins' old demo names included */
  const STARTUP_NAMES=["Kavitha Raman","K. Murugan","Revathi Shankar","Vijay Kumar","R. Karthik"];
  const demoNames=new Set([...(S0.TEACHERS||[]),...(S0.OFFICE||[]),...(S0.WORKERS||[])].map(x=>x.n)
    .concat((S0.STUDENTS||[]).flatMap(s=>[s.name,s.father,s.mother]),STARTUP_NAMES).filter(x=>x&&x!=="—"));
  const NAME_FIELDS=["who","by","outBy","toName","byName"];
  const namesDemo=item=>item&&typeof item==="object"&&NAME_FIELDS.some(f=>typeof item[f]==="string"&&demoNames.has(item[f]));

  /* records that are setup: kept whole (a few demo numbers inside are reset below) */
  const KEEP=new Set(["BOARDS","SYLLABUS","AUTO_RULES","MODULES","HALLS","FEE_PLAN","SYS","SECTIONS","PAYPLAN","MAIL_SETUP",
    "CERT_SEQ","SEQ","SIGNS","CHECKLIST","ROUTES","SEATS","FUNNEL","REMINDERS","HOSTEL","PTM","ASSEMBLY","MESS","ATT_LOG","HSTL",
    "PROMO","GRID","ASSIGN","ROSTER","TODAY_REG","TODAY_REG_AN"]);

  const seedItem=(name,item)=>{const L=S0[name];if(!Array.isArray(L))return false;const j=J(item);
    const k=KEY_FIELDS.find(f=>item&&typeof item==="object"&&item[f]!=null);
    return L.some(x=>J(x)===j||(k&&x&&x[k]!=null&&String(x[k])===String(item[k])));};
  const refsDemo=item=>item&&typeof item==="object"&&!Array.isArray(item)&&PERSON_FIELDS.some(f=>isDemoPerson(item[f]))
    ||(item&&Array.isArray(item.sids)&&item.sids.some(isDemoPerson));
  const filterArr=(name,extra)=>{const L=MEM[name];if(!Array.isArray(L))return;const n=L.length;
    MEM[name]=L.filter(x=>!(seedItem(name,x)||refsDemo(x)||namesDemo(x)||(extra&&extra(x))));if(MEM[name].length!==n)mark(name);};
  const dropKeys=(name,pred)=>{const O=MEM[name];if(!O||typeof O!=="object"||Array.isArray(O))return;
    Object.keys(O).forEach(k=>{if(pred(k,O[k])){delete O[k];mark(name);}});};

  /* ---------- people ---------- */
  filterArr("STUDENTS",s=>demoStu.has(s.id));
  filterArr("TEACHERS",t=>demoStaff.has(t.id));
  {const L=MEM.OFFICE||[],n=L.length;MEM.OFFICE=L.filter(o=>keepStaff.has(o.id)||!demoStaff.has(o.id));if(MEM.OFFICE.length!==n)mark("OFFICE");
    MEM.OFFICE.forEach(o=>{if(!keepStaff.has(o.id))return;
      const blank={n:o.okey==="principal"?"Principal":"Admin",qual:"",joined:"",police:"",phone:"",email:"",basic:0};
      Object.entries(blank).forEach(([k,v])=>{if(o[k]!==v){o[k]=v;mark("OFFICE");}});});}
  filterArr("WORKERS");

  /* ---------- every other list: demo items go ---------- */
  Object.keys(MEM).forEach(name=>{if(KEEP.has(name)||["STUDENTS","TEACHERS","OFFICE","WORKERS"].includes(name))return;
    const mentions=x=>{const t=[x&&x.body,x&&x.text,x&&x.subject].filter(v=>typeof v==="string").join(" ");
      return (t.match(/\b(?:EMP-\d{3}|ST\d{5})\b/g)||[]).some(isDemoPerson);};
    if(name==="EMAILS"||name==="MSG_LOG"){filterArr(name,mentions);return;}
    if(Array.isArray(MEM[name]))filterArr(name,name==="APPROVALS"?a=>/^New faculty: R\. Karthik|^Smart boards for 4 classrooms/.test(a.title||"")||isDemoPerson(a.by):null);});

  /* ---------- maps keyed by student, staff, exam or demo key ---------- */
  const seedKeys=name=>new Set(Object.keys(S0[name]&&typeof S0[name]==="object"&&!Array.isArray(S0[name])?S0[name]:{}));
  ["MARKS","PREV_DUES","BOARDED","LEAVE_BAL","STAFF_TODAY","PTM_MEET","ASSESS","REMARKS","CHATS","CHEERS","READ_BY","LESSON_PLANS","SATT_MONTH","PAYRUNS"]
    .forEach(n=>dropKeys(n,k=>isDemoPerson(k)||[...demoStu].some(id=>k.startsWith(id+":")||k.startsWith(id+"|"))));
  ["QP","QPAPERS","PREV_PAPERS","CONSENT","LOCK","PUBLISHED","HALL_ALLOC"].forEach(n=>{const sk=seedKeys(n);dropKeys(n,(k,v)=>sk.has(k)||refsDemo(v));});
  dropKeys("SATT",(k,v)=>{if(v&&typeof v==="object")Object.keys(v).forEach(id=>{if(isDemoPerson(id)){delete v[id];mark("SATT");}});return !v||!Object.keys(v).length;});
  Object.values(MEM.CONSENT||{}).forEach(v=>{if(v&&typeof v==="object")Object.keys(v).forEach(id=>{if(demoStu.has(id)){delete v[id];mark("CONSENT");}});});

  /* exam marks locks and results switches for exams that no longer exist */
  {const ex=new Set((MEM.EXAMS||[]).map(e=>e.id));["LOCK","PUBLISHED"].forEach(n=>dropKeys(n,k=>!ex.has(k)));}
  /* monthly gate reports whose entries are all gone */
  if(Array.isArray(MEM.GATE_REPORTS)){const months=new Set((MEM.GATELOG||[]).map(g=>String(g.date||"").slice(0,7)));const n=MEM.GATE_REPORTS.length;
    MEM.GATE_REPORTS=MEM.GATE_REPORTS.filter(r=>months.has(r.month));if(MEM.GATE_REPORTS.length!==n)mark("GATE_REPORTS");}
  /* ---------- setup that holds demo people or demo numbers ---------- */
  dropKeys("ASSIGN",(k,v)=>isDemoPerson(v));
  dropKeys("ROSTER",(k,v)=>isDemoPerson(v));
  Object.values(MEM.GRID||{}).forEach(days=>Object.values(days||{}).forEach(day=>Object.values(day||{}).forEach(cell=>{
    if(cell&&isDemoPerson(cell.t)){cell.t=null;mark("GRID");}})));
  ["TODAY_REG","TODAY_REG_AN"].forEach(n=>Object.keys(MEM[n]||{}).forEach(c=>{const r=MEM[n][c];
    if(!r||r.marked||Object.keys(r.marks||{}).length){MEM[n][c]={marked:false,marks:{}};mark(n);}}));
  {const L=MEM.ATT_LOG;if(L&&L.m)Object.values(L.m).forEach(mo=>Object.keys(mo||{}).forEach(id=>{if(demoStu.has(id)){delete mo[id];mark("ATT_LOG");}}));}
  {const Y=MEM.SYLLABUS||{},SY=S0.SYLLABUS||{};Object.keys(Y).forEach(k=>{if(SY[k]&&J(Y[k])===J(SY[k])&&Y[k].done){Y[k]={...Y[k],done:0};mark("SYLLABUS");}});}
  (MEM.SEATS||[]).forEach((s,i)=>{const o=(S0.SEATS||[])[i];if(o&&J(s)===J(o)){Object.assign(s,{filled:0,rteFilled:0,wait:0});mark("SEATS");}});
  if(Array.isArray(MEM.FUNNEL)&&J(MEM.FUNNEL)===J(S0.FUNNEL)){MEM.FUNNEL=MEM.FUNNEL.map(([k])=>[k,0]);mark("FUNNEL");}
  if(MEM.REMINDERS&&J(MEM.REMINDERS)===J(S0.REMINDERS)){MEM.REMINDERS={sent:0,log:[]};mark("REMINDERS");}
  if(MEM.HOSTEL){const H=MEM.HOSTEL;const o=S0.HOSTEL||{};
    if(H.occupied===o.occupied)H.occupied=0;if(J(H.outpass)===J(o.outpass))H.outpass=[];if(H.rollcall===o.rollcall)H.rollcall="";mark("HOSTEL");}
  if(MEM.PTM){const B=MEM.PTM.booked||{},N=MEM.PTM.notes||{};
    Object.keys(B).forEach(k=>{if(isDemoPerson(k.split("|")[0])||isDemoPerson(B[k])){delete B[k];mark("PTM");}});
    Object.keys(N).forEach(k=>{if(k.split("|").some(isDemoPerson)){delete N[k];mark("PTM");}});}
  if(MEM.ASSEMBLY&&S0.ASSEMBLY){const A=MEM.ASSEMBLY;if(A.theme===S0.ASSEMBLY.theme){A.theme="";mark("ASSEMBLY");}if(A.cls===S0.ASSEMBLY.cls){A.cls="";mark("ASSEMBLY");}}
  if(MEM.MESS&&S0.MESS){const M=MEM.MESS,sd=new Set((S0.MESS.days||[]).map(J)),n=(M.days||[]).length;
    M.days=(M.days||[]).filter(d=>!sd.has(J(d)));if(M.days.length!==n)mark("MESS");if(M.opening===S0.MESS.opening){M.opening=0;mark("MESS");}}
  (MEM.ROUTES||[]).forEach(r=>{const o=(S0.ROUTES||[]).find(x=>x.id===r.id);if(!o)return;
    ["driver","attendant","phone"].forEach(f=>{if(r[f]&&r[f]===o[f]){r[f]="";mark("ROUTES");}});});
  if(MEM.HSTL){const H=MEM.HSTL;["stay","roll"].forEach(k=>Object.keys(H[k]||{}).forEach(id=>{if(demoStu.has(id)){delete H[k][id];mark("HSTL");}}));
    const n=(H.outpass||[]).length;H.outpass=(H.outpass||[]).filter(x=>!refsDemo(x));if(H.outpass.length!==n)mark("HSTL");}
  if(MEM.PROMO&&MEM.PROMO.board)Object.keys(MEM.PROMO.board).forEach(id=>{if(demoStu.has(id)){delete MEM.PROMO.board[id];mark("PROMO");}});
  return [...changed];
}

/* 2 Jan 2027 (user's request): no classes either, but the syllabus stays. Every built-in section is switched off
   (SECTIONS.off), added sections are removed, and each class timetable is cleared to free periods, so a class that
   is added back later starts empty. Returns the names of the records it changed. */
function cleanClasses(MEM,seed){
  const changed=new Set();
  const base=Object.keys((seed&&seed.BOARDS)||{}),S=MEM.SECTIONS||(MEM.SECTIONS={});
  const off=[...new Set([...(S.off||[]),...base])];
  if(JSON.stringify(off)!==JSON.stringify(S.off||[])){S.off=off;changed.add("SECTIONS");}
  if((S.added||[]).length){S.added=[];changed.add("SECTIONS");}
  if(S.set&&Object.keys(S.set).length){S.set={};changed.add("SECTIONS");}
  Object.values(MEM.GRID||{}).forEach(days=>Object.values(days||{}).forEach(day=>Object.keys(day||{}).forEach(p=>{
    const c=day[p];if(c&&(c.sub!=="Free"||c.t)){day[p]={sub:"Free",t:null};changed.add("GRID");}})));
  ["TODAY_REG","TODAY_REG_AN"].forEach(n=>Object.keys(MEM[n]||{}).forEach(c=>{const r=MEM[n][c];
    if(!r||r.marked||Object.keys(r.marks||{}).length){MEM[n][c]={marked:false,marks:{}};changed.add(n);}}));
  if(MEM.ASSIGN&&Object.keys(MEM.ASSIGN).length){MEM.ASSIGN={};changed.add("ASSIGN");}
  return [...changed];
}

module.exports={clean,cleanClasses};
