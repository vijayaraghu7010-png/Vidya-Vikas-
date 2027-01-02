"use strict";
/* marks entry window: the same rule as entryOpen() in v27-examcell.js, by the server's clock */
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function dueOf(E){const m=/^(\d{1,2}) ([A-Za-z]{3})/.exec(String(E.deadline||""));if(!m)return null;const mi=MON.indexOf(m[2]);if(mi<0)return null;
  const [h,mm]=String(E.dtime||"17:00").split(":").map(Number);return new Date(mi>=5?2026:2027,mi,+m[1],h||0,mm||0);}
/* seating plan signature: the same as seatSig() in v27-examcell.js. Families see seats only while it matches the one the principal approved. */
function seatSig(HA,id){const s=JSON.stringify(Object.keys(HA||{}).filter(k=>k.startsWith(id+"|")).sort().map(k=>[k,((HA[k]||{}).halls||[]).map(h=>[h.hall,h.invig||"",(h.seats||[]).map(x=>[x.sid,x.seat])])]));
  let h=5381;for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return h.toString(36)+"."+s.length;}
const seatOk=(t,HA)=>!!(t&&t.seatSig&&t.seatSig===seatSig(HA,t.id));
function entryOpen(E){const open=E.entry?E.entry==="open":E.state==="Marks entry";if(!open)return false;const d=dueOf(E);return !(d&&E.autoLock!==false&&new Date()>d);}
/* =====================================================================
   Rules on the server:
   redact()     what each login is allowed to receive
   guard()      who may change which record, and the workflow rules
   afterWrite() what the server does by itself after a change (emails,
                reassigning work after a handover is approved)
   ===================================================================== */
const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
const {payBase,payRow,lopFor,daysIn,PAY_EDITS}=require("../public/js/payroll.js");
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);

/* timetable in-charge range: UKG–8 or 9–12 */
const ttSeniorCls=c=>{const g=String(c||"").split("-")[0];return g!=="UKG"&&+g>=9;};
const ttScope=(tokens,c)=>ttSeniorCls(c)?tokens.has("tts"):tokens.has("ttj");
const ttRefuse=tokens=>"You are the timetable in-charge of "+(tokens.has("ttj")?"UKG to Class 8":"Classes 9 to 12")+" only.";
/* ---------------- who is this ---------------- */
function roleTokens(sess,MEM){
  const t=new Set(["any",sess.role]);
  if(["teacher","office","principal"].includes(sess.role))t.add("staff");
  if(sess.role==="office"&&sess.okey)t.add(sess.okey);
  if(sess.role==="teacher"){
    const me=MEM.TEACHERS.find(x=>x.id===sess.uid)||{};
    if(me.ct)t.add("ci");
    if((me.subs||[]).includes("Physical Education"))t.add("pet");
    const d=me.duties||{};["tt","et","obs"].forEach(k=>{if(d[k])t.add(k);});
    /* timetable in-charge: UKG–8 (ttj) or 9–12 (tts); the old "tt" means both */
    if(d.ttj||d.tts)t.add("tt");if(d.tt||d.ttj)t.add("ttj");if(d.tt||d.tts)t.add("tts");
    /* v67: the Exam work duty does what the exam cell login did */
    if(d.ew)t.add("exam");
    /* v59: a teacher given the Admission duty by the admin works the admission desk too */
    if(d.adm)t.add("front");
  }
  if(sess.role==="student"){t.add("family");t.add(sess.parent?"parent":"pupil");}
  return t;
}
const familyOf=(sess,MEM)=>{const me=MEM.STUDENTS.find(s=>s.id===sess.uid);if(!me)return{fam:null,kids:new Set()};return{fam:me.fam,me,kids:new Set(MEM.STUDENTS.filter(s=>s.fam===me.fam).map(s=>s.id)),classes:new Set(MEM.STUDENTS.filter(s=>s.fam===me.fam).map(s=>s.cls))};};
const clsName=c=>c.startsWith("UKG")?c:"Class "+c;

/* ---------------- what each login receives ---------------- */
const STAFF_PUBLIC=["id","n","subs","ct","sec","board","duties","kind","okey","counsellor","qual","exp","joined","tet","tetTill","train"];
function pickKeys(o,keys){const r={};keys.forEach(k=>{if(o[k]!==undefined)r[k]=o[k];});return r;}
function noticeForFamily(n,f,MEM){
  const a=n.aud||"";
  if(["All parents","Everyone","Faculty and parents"].includes(a))return true;
  for(const c of f.classes){if(a===clsName(c)||a==="Class "+c)return true;if(MEM.BOARDS&&a===MEM.BOARDS[c]+" board parents")return true;}
  for(const id of f.kids){const s=MEM.STUDENTS.find(x=>x.id===id);if(s&&s.route&&a==="Route "+s.route)return true;}
  return false;
}
/* families see a victory post only when it is not hidden and every student in it has photo consent */
function winForFamily(w,MEM){return !w.hidden&&(w.sids||[]).every(id=>{const s=MEM.STUDENTS.find(x=>x.id===id);return s&&s.photoConsent!==false;});}
function redact(name,v,sess,MEM){
  const r=sess.role;
  if(r==="student"){
    const f=familyOf(sess,MEM),kid=id=>f.kids.has(id);
    switch(name){
      case "STUDENTS":return v.map(s=>kid(s.id)?s:pickKeys(s,["id","cls","roll","name","first","gender","fam"]));
      case "MARKS":{const pub=MEM.PUBLISHED||{},o={};Object.keys(v).forEach(id=>{if(!kid(id))return;o[id]={};Object.keys(v[id]||{}).forEach(ex=>{o[id][ex]=pub[ex]?v[id][ex]:{};});});return o;}
      case "HALL_ALLOC":{const o={};Object.entries(v||{}).forEach(([k,a])=>{if(!seatOk((MEM.EXAM_TT||[]).find(t=>t.id===a.ett),v))return;const halls=(a.halls||[]).map(h=>({hall:h.hall,seats:(h.seats||[]).filter(x=>kid(x.sid))})).filter(h=>h.seats.length);if(halls.length)o[k]={ett:a.ett,date:a.date,session:a.session,halls};});return o;}
      case "TODAY_REG":case "TODAY_REG_AN":{const o={};Object.entries(v).forEach(([c,reg])=>{o[c]={...reg,marks:{}};Object.keys(reg.marks||{}).forEach(id=>{if(kid(id))o[c].marks[id]=reg.marks[id];});});return o;}
      case "ATT_LOG":{const m={};Object.entries(v.m||{}).forEach(([ym,R])=>{m[ym]={};Object.keys(R).forEach(id=>{if(kid(id))m[ym][id]=R[id];});});return {day:v.day,m};}
      case "PAYMENTS":return v.filter(p=>p.fam===f.fam);
      case "CONCESSIONS":case "PREV_DUES":case "REMARKS":case "CHATS":case "BOARDED":{const o={};Object.keys(v).forEach(id=>{if(kid(id))o[id]=v[id];});return o;}
      case "CONSENT":{const o={};Object.entries(v).forEach(([e,m])=>{o[e]={};Object.keys(m).forEach(id=>{if(kid(id))o[e][id]=m[id];});});return o;}
      case "READ_BY":{const o={};Object.entries(v).forEach(([n,m])=>{o[n]={};if(m[f.fam])o[n][f.fam]=m[f.fam];});return o;}
      case "DIARY":return v.filter(d=>d.cls==="all"||f.classes.has(d.cls));
      case "HOMEWORK":return v.filter(h=>f.classes.has(h.cls)).map(h=>{const d={};Object.keys(h.done||{}).forEach(id=>{if(kid(id))d[id]=h.done[id];});return{...h,done:d};});
      case "AUTOPAY":return v[f.fam]?{[f.fam]:v[f.fam]}:{};
      case "EARLY":return v.filter(e=>kid(e.sid));
      case "ACHIEVE":return v.filter(e=>kid(e.sid));
      case "FEEDBACK":return v.filter(e=>kid(e.sid));
      case "ASSESS":return {};
      case "WINS":return v.filter(w=>winForFamily(w,MEM)).map(w=>({...w,by:undefined}));
      case "CHEERS":{const mine=sess.uid+(sess.parent?":parent":":student"),o={};
        Object.entries(v||{}).forEach(([id,m])=>{const w=(MEM.WINS||[]).find(x=>x.id===id);if(!w||!winForFamily(w,MEM))return;let k=0;o[id]={};
          Object.entries(m).forEach(([key,c])=>{if(key===mine||!["parent","student"].includes(c.r))o[id][key]=c;else o[id]["f"+(++k)]={r:"family",at:c.at};});});
        return o;}
      case "OD_FORMS":return v.filter(e=>(e.sids||[]).some(kid)).map(e=>({...e,sids:e.sids.filter(kid)}));
      case "CTESTS":return (v||[]).filter(t=>t.status==="published"&&f.classes.has(t.cls)).map(t=>{const all=Object.values(t.marks||{}).filter(x=>typeof x==="number"),m={};
        Object.keys(t.marks||{}).forEach(id=>{if(kid(id))m[id]=t.marks[id];});
        return {id:t.id,cls:t.cls,sub:t.sub,title:t.title,date:t.date,max:t.max,status:t.status,pubAt:t.pubAt,marks:m,
          avg:all.length?Math.round(all.reduce((a,b)=>a+b,0)/all.length*10)/10:null,high:all.length?Math.max(...all):null,n:all.length};});
      case "TC_REQ":return v.filter(e=>kid(e.sid));
      case "CERTS":return v.filter(e=>kid(e.sid));
      case "ISSUES":return v.filter(e=>kid(e.sid));
      case "FEE_REMIND_LOG":return v.filter(e=>kid(e.sid));
      case "APPROVALS":return v.filter(a=>a.type==="early"&&(MEM.EARLY.find(e=>e.id===a.data.el)||{}).sid&&kid(MEM.EARLY.find(e=>e.id===a.data.el).sid));
      case "NOTICES":return v.filter(n=>noticeForFamily(n,f,MEM));
      case "PTM":{const b={};Object.entries(v.booked||{}).forEach(([k,id])=>{b[k]=kid(id)?id:"taken";});return{...v,booked:b,notes:{}};}
      case "EXAM_TT":return v.filter(t=>t.status==="published").map(t=>({...t,rows:(t.pub?t.pub.rows:t.rows||[]).filter(x=>f.classes.has(x.cls)),pub:undefined,seatSig:undefined,seen:t.seen&&t.seen[sess.uid]?{[sess.uid]:t.seen[sess.uid]}:{},history:[]}));
      case "TEACHERS":case "OFFICE":return v.map(s=>pickKeys(s,STAFF_PUBLIC));
      case "HEALTH":case "COUNSEL":case "INCIDENTS":case "VISITORS":case "HANDOVERS":case "ENQUIRIES":case "APPLICATIONS":case "EXPENSES":
      case "LEAVE_HISTORY":case "AUDIT":case "MSG_LOG":case "VOUCHERS":case "PURCHASES":case "STOCK":case "TICKETS":case "BOOKINGS":
      case "WORK_HANDOVERS":case "OTHER_WORKS":case "OBSERVATIONS":case "EMAILS":case "BUS_PAPERS":return [];
      case "LEAVE_BAL":case "QP":case "QPAPERS":case "SUBS":case "ROSTER":case "STAFF_TODAY":case "LESSON_PLANS":case "PREV_PAPERS":return {};
      case "WORKERS":case "TBILLS":case "OLDDATA":case "GATELOG":case "GATE_REPORTS":case "SPORT_ITEMS":return [];
      case "SIGNS":return v?{...(v.principal?{principal:v.principal}:{}),...(v.director?{director:v.director}:{})}:{};/* the signatures printed on signed circulars */
      case "SBILLS":return [];
      case "TEAMS":return v.filter(t=>(t.members||[]).some(kid)).map(t=>({...t,members:t.members.filter(kid)}));
      case "HSTL":{/* a family sees only its own children's room, roll call and outpasses */
        const o={blocks:v.blocks,rooms:[],stay:{},roll:{},outpass:(v.outpass||[]).filter(x=>kid(x.sid)),seq:0,phone:v.phone};
        Object.keys(v.stay||{}).forEach(id=>{if(kid(id))o.stay[id]=v.stay[id];});
        /* v102: only the rooms their own children stay in, so the page can name the block */
        {const mine=new Set(Object.values(o.stay).map(x=>x&&x.room));o.rooms=(v.rooms||[]).filter(r=>mine.has(r.id));}
        Object.entries(v.roll||{}).forEach(([d,ss])=>{o.roll[d]={};Object.entries(ss||{}).forEach(([k,r])=>{const m={};Object.keys((r&&r.marks)||{}).forEach(id=>{if(kid(id))m[id]=r.marks[id];});o.roll[d][k]={at:r&&r.at,marks:m};});});
        return o;}
      case "SATT":case "SATT_MONTH":case "PAYRUNS":return {};
      case "PAYPLAN":return {set:{},adv:[],ded:[]};
      case "DIR_TASKS":return [];
      case "ADM_REQ":return [];
      case "MESS":return {allot:0,opening:0,days:[]};
      case "MAIL_SETUP":return {configured:false};
      case "FUNNEL":return [];
      case "HOSTEL":return {rooms:0,beds:0,occupied:0,outpass:[],rollcall:""};
      case "ALUMNI":return [];
      /* v83: a family sees its own child's board exam result once the exam work has sent it */
      case "PROMO":{const b={};Object.entries(v.board||{}).forEach(([id,x])=>{if(kid(id)&&x&&x.sent)b[id]={...x,email:undefined};});return {year:v.year,dec:{},board:b,done:[]};}
      case "PTM_ATT":return {};
      case "DATAREQ":return [];
      /* parents see only parent meetings for their own children's classes */
      case "MEETINGS":return (v||[]).filter(m=>m.kind==="parent"&&m.status!=="draft"&&((m.aud||[]).includes("all")||(m.aud||[]).some(c=>f.classes.has(c)))).map(m=>({...m,staff:undefined,minutes:undefined}));
      default:return v;
    }
  }
  const tok=roleTokens(sess,MEM);
  switch(name){
    case "HEALTH":case "COUNSEL":return tok.has("principal")||tok.has("director")||tok.has("nurse")?v:[];
    case "OLDDATA":return tok.has("admin")||tok.has("principal")||tok.has("director")?v:[];
    case "HSTL":return tok.has("warden")||tok.has("principal")||tok.has("director")?v:{...v,roll:{}};
    case "GATE_REPORTS":return ["hr","principal","director","admin","gate"].some(x=>tok.has(x))?v:[];
    case "SBILLS":return ["pet","accounts","principal","director"].some(x=>tok.has(x))?v:[];
    case "PAYPLAN":return PAY_SEE.some(x=>tok.has(x))?v:{set:v.set||{},adv:[],ded:[]};
    case "DIR_TASKS":return tok.has("principal")||tok.has("director")?v:[];
    case "GATELOG":return tok.has("gate")||tok.has("principal")||tok.has("director")||tok.has("admin")?v:tok.has("transport")?v.filter(x=>x.kind==="bus"):[];
    case "TEACHERS":case "OFFICE":
      if(PAY_SEE.some(x=>tok.has(x)))return v;
      return v.map(s=>s.id===sess.uid?s:{...s,basic:undefined,pay:undefined});
    case "WORKERS":
      if(PAY_SEE.some(x=>tok.has(x))||tok.has("transport"))return v;
      return v.map(s=>({...s,pay:undefined}));
    case "SATT":{if(tok.has("front")&&!PAY_SEE.some(x=>tok.has(x))){/* reception: who is in today (for the staff board) */const o={};Object.keys(v||{}).sort().slice(-3).forEach(d=>{o[d]=v[d];});return o;}
      /* each person sees their own days; HR, accounts, admin and the heads see everyone; the transport head sees the bus staff */
      if(PAY_SEE.some(x=>tok.has(x)))return v;
      const bus=new Set((MEM.WORKERS||[]).filter(w=>BUS_KINDS.includes(w.kind)).map(w=>w.id)),mine=id=>id===sess.uid||(tok.has("transport")&&bus.has(id));
      const o={};Object.entries(v||{}).forEach(([d,m])=>{const x={};Object.keys(m||{}).forEach(id=>{if(mine(id))x[id]=m[id];});if(Object.keys(x).length)o[d]=x;});return o;}
    case "SATT_MONTH":{
      if(PAY_SEE.some(x=>tok.has(x)))return v;
      const o={};Object.entries(v||{}).forEach(([ym,m])=>{if(m&&m[sess.uid])o[ym]={[sess.uid]:m[sess.uid]};});return o;}
    case "PAYRUNS":{/* staff see only their own released salary */
      if(PAY_SEE.some(x=>tok.has(x)))return v;
      const o={};Object.entries(v||{}).forEach(([ym,r])=>{if(r&&r.status==="released"){const mine=(r.rows||[]).filter(x=>x.id===sess.uid);if(mine.length)o[ym]={ym,days:r.days,status:r.status,relAt:r.relAt,rows:mine};}});return o;}
    case "TBILLS":return tok.has("transport")||tok.has("accounts")||tok.has("principal")||tok.has("director")?v:[];
    case "OBSERVATIONS":return tok.has("principal")||tok.has("director")?v:v.filter(o=>o.faculty===sess.uid||o.observer===sess.uid).map(o=>o.faculty===sess.uid||o.observer===sess.uid?o:null).filter(Boolean);
    case "ADM_REQ":return ["principal","director","front","hr"].some(x=>tok.has(x))?v:tok.has("ci")?(v||[]).filter(x=>x.by===sess.uid):[];
    case "ALUMNI":return tok.has("principal")||tok.has("director")||tok.has("hr")||tok.has("front")?v:[];
    case "ASSESS":{/* the student record sheet: the heads, HR and Reception see all; a class teacher sees their own class */
      if(tok.has("principal")||tok.has("director")||tok.has("hr")||tok.has("front"))return v;
      const me=r==="teacher"?(MEM.TEACHERS.find(t=>t.id===sess.uid)||{}):{};if(!me.ct)return {};
      const o={};Object.keys(v||{}).forEach(id=>{const st=MEM.STUDENTS.find(x=>x.id===id);if(st&&st.cls===me.ct)o[id]=v[id];});return o;}
    case "FEEDBACK":{/* the heads and HR see all; a class teacher sees their own class and what they wrote */
      if(tok.has("principal")||tok.has("director")||tok.has("hr"))return v;
      const me=r==="teacher"?(MEM.TEACHERS.find(t=>t.id===sess.uid)||{}):{};
      return v.filter(e=>e.by===sess.uid||(me.ct&&e.cls===me.ct));}
    case "OTHER_WORKS":return tok.has("principal")||tok.has("director")?v:v.filter(o=>o.to===sess.uid);
    case "DATAREQ":return tok.has("principal")||tok.has("director")||tok.has("hr")?v:[];
    case "LESSON_PLANS":{/* own plans; a substitute also sees the plan for a class they cover today */
      if(tok.has("principal")||tok.has("director"))return v;
      const cover=new Set(Object.entries(MEM.SUBS||{}).filter(([,t])=>t===sess.uid).map(([k])=>k.split("|")[0]));
      const o={};Object.keys(v||{}).forEach(k=>{const e=v[k];if(k.startsWith(sess.uid+"|")||(e&&cover.has(e.cls)))o[k]=e;});return o;}
    case "EMAILS":return tok.has("principal")||tok.has("director")||tok.has("admin")?v:v.filter(e=>e.to===sess.uid);
    case "QP":{if(tok.has("principal")||tok.has("director"))return v;
      if(tok.has("hr")&&r!=="teacher"){const Q=MEM.QPAPERS||{},o={};Object.keys(v).forEach(k=>{if((Q[k]||{}).status==="forwarded")o[k]=v[k];});return o;}
      if(r!=="teacher")return {};const o={};Object.keys(v).forEach(k=>{if(MEM.ASSIGN[k]===sess.uid)o[k]=v[k];});return o;}
    case "CHATS":{if(tok.has("principal")||tok.has("director"))return v;const me=MEM.TEACHERS.find(t=>t.id===sess.uid);if(!me||!me.ct)return {};const o={};Object.keys(v).forEach(id=>{const s=MEM.STUDENTS.find(x=>x.id===id);if(s&&s.cls===me.ct)o[id]=v[id];});return o;}
    default:return v;
  }
}

/* ---------------- who may change what ---------------- */
const PAY_SEE=["principal","director","hr","accounts","admin"];
const BUS_KINDS=["driver","attendant"];
const W={
  WORKERS:["principal","hr","transport"],SATT:["principal","hr","transport"],SATT_MONTH:["principal","hr"],PAYRUNS:["principal","accounts"],PAYPLAN:["principal","accounts"],DIR_TASKS:["principal"],
  TBILLS:["transport","accounts","principal"],FEE_PLAN:["accounts","principal"],SYS:[],OLDDATA:[],HSTL:["warden","principal","gate"],GATELOG:["gate"],GATE_REPORTS:[],
  TEACHERS:["principal","hr"],OFFICE:["principal","hr"],STUDENTS:["principal","front","hr","ci"],BOARDS:["principal"],
  GRID:["tt"],ASSIGN:["tt","principal"],SUBS:["tt"],SUBS_AUTO:["tt"],STAFF_TODAY:["principal","hr"],
  TODAY_REG:["teacher","front","hr","principal"],TODAY_REG_AN:["teacher","front","hr","principal"],
  HOMEWORK:["teacher"],DIARY:["teacher"],SYLLABUS:["teacher","principal"],LESSON_PLANS:["teacher","principal"],PREV_PAPERS:["teacher","principal"],HALLS:["exam","principal"],HALL_ALLOC:["exam","principal"],EXAMS:["principal","exam"],
  MARKS:["teacher","exam","principal","front","hr"],LOCK:["exam","principal"],REMARKS:["ci","principal"],PUBLISHED:["exam","principal"],
  CONCESSIONS:["accounts","principal"],PAYMENTS:["accounts","principal","front"],PREV_DUES:["accounts","principal"],
  REMINDERS:["accounts","principal","ci"],AUTOPAY:[],EXPENSES:["accounts","principal"],
  FUNNEL:["front","principal"],SEATS:["front","principal"],ENQUIRIES:["front","principal"],APPLICATIONS:["front","principal"],
  CERT_SEQ:["staff"],CERTS:["staff"],TC_REQ:["front","principal","ci","accounts"],
  NOTICES:["principal","ci","accounts","front","transport","exam"],READ_BY:["staff"],AUTO_RULES:["principal"],EVENTS:["principal"],
  CONSENT:["principal"],PTM:["ci","principal"],PTM_MEET:["ci","principal"],PTM_ATT:["ci","principal"],CHATS:["ci","principal"],
  ROUTES:["transport","principal"],BOARDED:["transport","teacher","principal"],
  VISITORS:["front","gate","principal"],EARLY:["front","gate","principal","ci"],HANDOVERS:["front","gate","principal"],
  HEALTH:["nurse","principal"],INCIDENTS:["nurse","principal","staff"],COUNSEL:["nurse","principal"],
  LEAVE_BAL:["principal","hr"],LEAVE_HISTORY:["principal","hr"],ROSTER:["principal","hr"],
  BOOKS:["librarian","principal"],ISSUES:["librarian","principal","front"],STOCK:["stores","principal"],PURCHASES:["stores","accounts","principal"],
  TICKETS:["staff"],BOOKINGS:["staff"],HOSTEL:["principal"],APPROVALS:["staff"],
  MODULES:["principal"],CHECKLIST:["principal"],ASSEMBLY:["principal","ci"],CAL:["principal"],
  QP:["teacher"],QPAPERS:["teacher","principal","hr"],QEXAMS:["teacher","principal","exam"],MEETINGS:["principal"],DATAREQ:["principal","hr"],EXAM_TT:["any"],WORK_HANDOVERS:["tt","principal"],
  OTHER_WORKS:["principal","teacher"],OBSERVATIONS:["principal","teacher"],
  BUS_PAPERS:["accounts","principal","transport"],VOUCHERS:["accounts","principal"],MESS:["accounts","principal"],
  FEE_REMIND_LOG:["ci","accounts","principal"],MAIL_SETUP:["principal"],SEQ:["any"],
  AUDIT:["append"],MSG_LOG:["append"],ACHIEVE:["pet","principal"],FEEDBACK:["ci","principal"],ASSESS:["ci","principal"],SECTIONS:["front","hr","principal"],ADM_REQ:["front","principal","ci"],PROMO:["principal","exam"],ALUMNI:["principal"],WINS:["pet","principal"],OD_FORMS:["pet","principal"],CTESTS:["teacher","principal"],TEAMS:["pet","principal"],SPORT_ITEMS:["pet","principal"],SIGNS:["principal","hr","director"],SBILLS:["pet","accounts","principal"]
};
const onlyAppends=ops=>ops.every(o=>o.o==="arradd"&&!(o.p||[]).length);
const keyOf=el=>isObj(el)?el.v:el;

/* list items or object entries that differ between before and after */
function changed(b,a,k="id"){
  const out=[];
  if(Array.isArray(b)&&Array.isArray(a)){
    const bm=new Map(b.map(x=>[x[k],x])),am=new Map(a.map(x=>[x[k],x]));
    new Set([...bm.keys(),...am.keys()]).forEach(id=>{if(!same(bm.get(id),am.get(id)))out.push({id,b:bm.get(id),a:am.get(id)});});
  }else if(isObj(b)&&isObj(a)){
    new Set([...Object.keys(b),...Object.keys(a)]).forEach(id=>{if(!same(b[id],a[id]))out.push({id,b:b[id],a:a[id]});});
  }
  return out;
}

/* the admin login keeps the records: students, staff details and boards. Decisions (marks, fees, approvals, duties, pay) stay with their owners. */
/* the librarian and nurse/counsellor portals are removed: nobody gets those roles or logs in with them */
/* a board total that was just entered or changed: a whole number, never above its maximum */
const boardTotals=(before,after)=>{const was=(before&&before.board)||{};
  for(const [id,b] of Object.entries((after&&after.board)||{})){if(!b||b.total==null||JSON.stringify(b)===JSON.stringify(was[id]))continue;
    const max=b.max==null?600:b.max;
    if(!(Number.isInteger(max)&&max>0&&max<=1000&&Number.isInteger(b.total)&&b.total>=0&&b.total<=max))return "A board total can't be more than "+(+max||600)+".";}
  return null;};
const OFFICE_KEYS=["front","accounts","exam","hr","transport","gate","stores","warden"];
/* AN attendance opening time from System settings: "13:00" by default, "" = any time */
const anFrom=MEM=>{const v=(MEM.SYS||{}).anFrom;const s=v==null?"13:00":String(v);const m=/^(\d{1,2}):(\d{2})$/.exec(s);return m?(+m[1])*60+(+m[2]):0;};
const minsNow=()=>{const d=new Date();return d.getHours()*60+d.getMinutes();};
const hm=m=>{const h=Math.floor(m/60),mm=String(m%60).padStart(2,"0");return (h%12||12)+":"+mm+(h<12?" am":" pm");};
function sectionsCheck(before,after,MEM){
      if(!after||!Array.isArray(after.added)||typeof after.rules!=="object")return "The sections record is not right.";
      /* the built-in sections are A and B; an added one that was removed leaves its board behind and may be made again */
      const base=new Set(Object.keys(MEM.BOARDS||{}).filter(c=>/-[AB]$/.test(c)&&!(before.added||[]).some(x=>x.id===c))),ids=new Set();
      for(const x of after.added){if(!/^(UKG|[1-9]|1[0-2])-[A-H]( CBSE| State)?$/.test(String(x.id)))return "A section is named like 11-C.";
        if(base.has(x.id)||ids.has(x.id))return "Section "+x.id+" is already there.";ids.add(x.id);
        if(!["Matric","CBSE"].includes(x.board))return "Choose the board for section "+x.id+".";}
      for(const x of before.added||[])if(!ids.has(x.id)&&(MEM.STUDENTS||[]).some(st=>st.cls===x.id))return "Section "+x.id+" still has students. Move them first.";
      /* built-in sections the admin removed: hidden, and only while they have no students */
      if(after.off!=null){if(!Array.isArray(after.off)||new Set(after.off).size!==after.off.length||after.off.some(c=>!base.has(c)))return "The removed classes are not right.";
        const was=new Set((before&&before.off)||[]);for(const c of after.off)if(!was.has(c)&&(MEM.STUDENTS||[]).some(st=>st.cls===c))return "Section "+c+" still has students. Move them first.";}
      if(JSON.stringify(after.rules).length>20000)return "The placement rules are too long.";
      if(after.set!=null){if(typeof after.set!=="object"||Array.isArray(after.set))return "The section settings are not right.";
        for(const [c,x] of Object.entries(after.set)){if(!x||typeof x!=="object")return "The settings of "+c+" are not right.";
          if(x.min!=null&&!(Number.isInteger(x.min)&&x.min>=0&&x.min<=2000))return "Marks from must be a whole number.";
          if(x.group!=null&&!/^[A-Z]{2,4}$/.test(String(x.group)))return "The group of "+c+" is not right.";}}
      /* the names and rooms the admin gives the classes: only shown, the code stays in the records */
      const known=new Set([...Object.keys(MEM.BOARDS||{}),...ids]),low=new Map([...known].map(c=>[c.toLowerCase(),c])),used=new Set();
      for(const [k,len] of [["names",24],["rooms",20]]){const o=after[k];if(o==null)continue;
        if(typeof o!=="object"||Array.isArray(o))return "The class "+k+" are not right.";
        for(const [c,v] of Object.entries(o)){if(!/^(UKG|[1-9]|1[0-2])-[A-H]( CBSE| State)?$/.test(c)||typeof v!=="string"||v.length>len||/[<>|"]/.test(v))return "The "+(k==="names"?"name":"room")+" of "+c+" is not right.";
          if(k!=="names")continue;const l=v.toLowerCase();if(!v.trim())return "The name of "+c+" is empty.";
          if((low.has(l)&&low.get(l)!==c)||used.has(l))return v+" is already used by another class.";used.add(l);}}
      return null;
}
/* v59: one class in-charge per class, and only for a class that exists */
function ctCheck(after,MEM,next){
  const secs=(next&&next.SECTIONS)||MEM.SECTIONS||{added:[]},known=new Set([...Object.keys(MEM.BOARDS||{}),...(secs.added||[]).map(x=>x.id)]),seen=new Map();
  for(const t of after||[]){if(!t||!t.ct)continue;if(!known.has(t.ct))return "There is no class "+t.ct+".";
    if(seen.has(t.ct))return clsName(t.ct)+" can have only one class in-charge ("+seen.get(t.ct)+" and "+t.n+").";seen.set(t.ct,t.n);}
  return null;
}
/* v59: HR keeps staff details up to date (contact, qualification, dates); roles, duties and pay stay with the admin and the director */
const HR_STAFF_LOCK=["id","subs","ct","duties","board","okey","basic","pay","esi","pf","uan","left","kind","counsellor"];
/* a staff member's roles stay as the admin set them: only the admin login changes them */
const ROLE_KEYS=["ct","duties","okey"];
const roleChanged=(before,after)=>changed(before,after).some(c=>c.a&&c.b&&ROLE_KEYS.some(k=>JSON.stringify(c.a[k]??null)!==JSON.stringify(c.b[k]??null)));
function hrStaffCheck(before,after){
  for(const c of changed(before,after)){
    if(!c.a)return "Staff can't be removed here.";
    if(!c.b){/* a bulk upload by HR adds people without roles: the admin gives class in-charge, duties and office roles */
      const x=c.a;if(!/^(?:EMP-\d{3,5}|\d{3,6})$/.test(String(x.id)))return "A staff ID is the employee code, e.g. 27001.";
      if(after.filter(y=>y.id===x.id).length>1)return x.id+" is already used.";
      if(!String(x.n||"").trim())return "Every staff member needs a name.";
      if(x.ct||Object.values(x.duties||{}).some(Boolean))return "Class in-charge and duties are given by the admin.";
      if(x.okey!=null&&!["front","accounts","exam","hr","transport","gate","stores","warden"].includes(x.okey))return "Choose an office role for "+x.n+".";
      if(x.basic!=null&&!(+x.basic>=0))return "Enter the monthly pay as a number.";
      continue;}
    for(const k of HR_STAFF_LOCK)if(JSON.stringify(c.a[k])!==JSON.stringify(c.b[k]))return "HR updates contact and service details. Roles, subjects and pay are changed by the admin.";
    if(!String(c.a.n||"").trim())return "Every staff member needs a name.";
    if(JSON.stringify(c.a).length>20000)return "The staff record is too long.";
  }
  return null;
}
/* v84: two papers for one class on one date (rows without a date are skipped) */
function ttClash(rows){const seen=new Set();for(const r of rows||[]){if(!r||!r.date||!r.cls)continue;const k=r.cls+"|"+r.date;if(seen.has(k))return clsName(r.cls)+" has two papers on "+r.date+". One paper per class per day.";seen.add(k);}return null;}
function adminGuard(name,{ops,before,after,MEM,next}){
  switch(name){
    case "SECTIONS":return sectionsCheck(before,after,MEM);
    case "AUDIT":case "MSG_LOG":return onlyAppends(ops)?null:"Logs can only be added to.";
    case "SEQ":Object.keys(before).forEach(k=>{if(!(after[k]>=before[k]))after[k]=before[k];});return null;
    case "BOARDS":return null;
    /* v88: the admin's "Later" vault: only the later mark on an approved new-faculty request that has no login yet */
    case "APPROVALS":{
      for(const c of changed(before,after)){
        if(!c.a||!c.b)return "Requests are not added or removed here.";
        if(!(c.b.type==="hire"&&c.b.status==="done"&&c.b.result==="Approved"&&!(c.b.data||{}).empId))return "The admin only keeps approved new faculty for later.";
        for(const k of new Set([...Object.keys(c.b),...Object.keys(c.a)]))if(k!=="later"&&JSON.stringify(c.b[k])!==JSON.stringify(c.a[k]))return "The admin only keeps approved new faculty for later.";
        const L=c.a.later;if(L!=null&&!(typeof L==="object"&&typeof L.at==="string"&&L.at.length<=40&&typeof L.by==="string"&&L.by.length<=40&&Object.keys(L).length<=2))return "Bad later mark.";
      }
      return null;}
    /* v82: the admin decides who moves up (the promotion itself is checked as the principal's, see server.js) */
    case "PROMO":{if(!after||typeof after!=="object")return "The promotion record is not right.";
      {const bad=boardTotals(before,after);if(bad)return bad;}
      if(JSON.stringify(before.done||[])!==JSON.stringify(after.done||[]))return "Promote from the Student promotion page.";
      if(JSON.stringify(after.dec||{}).length>200000||JSON.stringify(after.board||{}).length>200000)return "The promotion record is too big.";return null;}
    case "MARKS":return ops.every(o=>o.p.length===1&&before[o.p[0]]===undefined)?null:"Marks are entered by the teachers. The admin only makes the empty sheet for a new student.";
    case "STUDENTS":{
      const ids=new Set();for(const s of after){if(!s||!/^ST\d+$/.test(String(s.id)))return "Every student needs an admission number like ST24001.";if(ids.has(s.id))return "Two students have the admission number "+s.id+".";ids.add(s.id);if(!String(s.name||"").trim())return "Every student needs a name.";}
      /* students are admitted and corrected by Reception; the admin only brings in old records (new admission numbers) */
      const secs=(next&&next.SECTIONS)||MEM.SECTIONS||{added:[]},known=new Set([...Object.keys(MEM.BOARDS||{}),...(secs.added||[]).map(x=>x.id)]);
      for(const c of changed(before,after)){if(!c.b)continue;if(!c.a)return "Students are removed by HR (TC).";
        /* Class management: the admin may move a student between sections of the same class and renumber rolls, nothing else */
        for(const k of new Set([...Object.keys(c.b),...Object.keys(c.a)]))if(k!=="cls"&&k!=="roll"&&JSON.stringify(c.b[k])!==JSON.stringify(c.a[k]))return "Student details are kept by Reception and HR.";
        if(!known.has(c.a.cls))return "There is no class "+c.a.cls+".";
        if(String(c.a.cls).split("-")[0]!==String(c.b.cls).split("-")[0])return "Students move only between sections of the same class here.";
        if(!(Number.isInteger(c.a.roll)&&c.a.roll>0&&c.a.roll<500))return "A roll number must be a whole number.";}
      return null;}
    case "PAYMENTS":{
      /* old fee receipts from the earlier software: added once, marked as brought in, never changed here */
      const rcs=new Set(before.map(p=>p.rc));
      for(const c of changed(before,after,"rc")){
        if(c.b)return "Fee payments are kept by the accountant.";
        const p=c.a;if(p.src!=="old data")return "Fee payments are kept by the accountant.";
        if(!p.rc||rcs.has(p.rc))return "Receipt "+p.rc+" is already in the ERP.";rcs.add(p.rc);
        const st=(MEM.STUDENTS||[]).find(x=>x.id===p.sid);if(!st)return "No student "+p.sid+".";
        if(p.fam!==st.fam)return "Receipt "+p.rc+" doesn't match the student's family.";
        if(!(+p.amount>0)||+p.amount>1e7)return "Receipt "+p.rc+" needs an amount.";
      }
      return null;}
    case "BOOKS":{
      const accs=new Set(before.map(b=>b.acc));
      for(const c of changed(before,after,"acc")){
        if(c.b)return "Library books are kept by the librarian.";
        if(!c.a.acc||accs.has(c.a.acc))return "Accession number "+c.a.acc+" is already used.";accs.add(c.a.acc);
        if(!String(c.a.title||"").trim())return "Every book needs a title.";
        if(!(+c.a.copies>=1))return "Copies must be 1 or more.";
      }
      return null;}
    case "OLDDATA":{
      for(const x of after){if(!x||!x.id||!Array.isArray(x.cols)||!Array.isArray(x.rows))return "Old records need columns and rows.";if(x.rows.length>20000)return "That file is too big to keep (over 20,000 rows).";}
      return null;}
    case "SYLLABUS":{
      /* the admin uploads chapter lists; teachers' "finished" counts are only cut down to fit a shorter list */
      for(const c of changed(before,after)){
        if(!/^[A-Z0-9]+-[A-Z]( CBSE| State)?\|.+$/.test(c.id))return "Unknown class or subject.";
        if(!c.a)return "A syllabus can't be deleted here.";
        const ch=c.a.chapters;if(ch!=null&&(!Array.isArray(ch)||ch.length>200||ch.some(x=>typeof x!=="string"||x.length>300)))return "Bad chapter list.";
        const tot=ch?ch.length:+c.a.total||0;if(!(+c.a.done>=0)||+c.a.done>tot)return "Finished chapters can't be more than the list.";
        if(c.a.subs!=null&&(typeof c.a.subs!=="object"||Array.isArray(c.a.subs)||JSON.stringify(c.a.subs).length>60000||Object.values(c.a.subs).some(l=>!Array.isArray(l)||l.length>60||l.some(x=>typeof x!=="string"||x.length>300))))return "Bad subtopic list.";
        if(c.a.subDone!=null&&(typeof c.a.subDone!=="object"||JSON.stringify(c.a.subDone).length>20000))return "Bad subtopic ticks.";
        if(c.a.ex!=null&&(typeof c.a.ex!=="object"||Array.isArray(c.a.ex)||JSON.stringify(c.a.ex).length>30000||Object.values(c.a.ex).some(l=>!Array.isArray(l)||l.length>60||l.some(x=>typeof x!=="string"||x.length>120))))return "Bad exercise list.";
        if(c.a.exDone!=null&&(typeof c.a.exDone!=="object"||JSON.stringify(c.a.exDone).length>20000))return "Bad exercise ticks.";
        if(c.a.exm!=null&&(typeof c.a.exm!=="object"||Array.isArray(c.a.exm)||JSON.stringify(c.a.exm).length>30000||Object.values(c.a.exm).some(l=>!Array.isArray(l)||l.length>80||l.some(x=>typeof x!=="string"||x.length>120))))return "Bad example list.";
        if(c.a.exmDone!=null&&(typeof c.a.exmDone!=="object"||JSON.stringify(c.a.exmDone).length>20000))return "Bad example ticks.";
        if(c.b&&+c.a.done>+(c.b.done||0))return "Only teachers mark chapters as finished.";
      }
      return null;}
    case "SYS":{
      const n=(k,lo,hi)=>{const v=+after[k];if(!(v>=lo&&v<=hi))return k;return "";};
      const never=k=>+after[k]===0?"":n(k,5,1440);/* 0 = never signed out */
      const bad=never("staffMins")||never("famMins")||n("binDays",1,365)||n("bakDays",1,365)||n("warnMins",0,10);
      if(bad)return "That setting is out of range ("+bad+").";
      if(typeof after.off!=="object"||Array.isArray(after.off))return "Bad feature list.";
      if(after.anFrom!=null&&!/^(\d{1,2}:\d{2})?$/.test(String(after.anFrom)))return "Bad AN opening time.";
      return null;}
    case "TEACHERS":case "OFFICE":{
      /* the admin adds staff and gives roles. Pay of existing staff stays with the director; nobody becomes principal or admin here. */
      for(const c of changed(before,after)){
        if(!c.b){
          const x=c.a;if(!/^(?:EMP-\d{3,5}|\d{3,6})$/.test(String(x.id)))return "A staff ID is the employee code, e.g. 27001.";
          if((name==="TEACHERS"?[...MEM.OFFICE,...(MEM.WORKERS||[])]:[...MEM.TEACHERS,...(MEM.WORKERS||[])]).some(y=>y.id===x.id)||after.filter(y=>y.id===x.id).length>1)return x.id+" is already used.";
          if(!String(x.n||"").trim())return "Every staff member needs a name.";
          if(name==="OFFICE"&&(!OFFICE_KEYS.includes(x.okey)))return "Choose an office role for "+x.n+".";
          if(!(+x.basic>=0))return "Enter the monthly pay as a number.";
          continue;
        }
        if(!c.a)return "Staff can't be deleted. Ask the principal to mark them as left.";
        if(c.a.id!==c.b.id)return "A staff ID can't be changed.";
        if((JSON.stringify(c.a.basic)!==JSON.stringify(c.b.basic)||JSON.stringify(c.a.pay)!==JSON.stringify(c.b.pay))&&paidBefore(c.a.id,MEM))return "Pay changes need the director's approval once a salary has been paid. "+c.a.n+" already has a released salary.";
        if(name==="OFFICE"&&c.a.okey!==c.b.okey){
          if(["principal","admin"].includes(c.b.okey))return "The principal's and admin's roles can't be changed here.";
          if(!OFFICE_KEYS.includes(c.a.okey))return "That office role doesn't exist.";
        }
        if(c.a.duties!=null&&(typeof c.a.duties!=="object"||Array.isArray(c.a.duties)||Object.keys(c.a.duties).some(k=>!["tt","ttj","tts","et","obs","adm","ew"].includes(k))))return "Unknown duty for "+c.a.n+".";
      }
      if(name==="TEACHERS")return ctCheck(after,MEM,next);
      return null;}
    case "LEAVE_BAL":return ops.every(o=>o.p.length===1&&before[o.p[0]]===undefined)?null:"Leave balances are kept by HR.";
    case "WORKERS":return workersGuard({before,after,MEM,bus:false,admin:true});
    case "SATT":case "SATT_MONTH":case "PAYRUNS":return "Staff attendance and salary are kept by HR and the accountant, not the admin panel.";
    case "GRID":{
      /* the admin may change only who takes a period (after a subject allotment), never the subject or the period itself */
      for(const [c,days] of Object.entries(after))for(const [d,ps] of Object.entries(days||{}))for(const [p,x] of Object.entries(ps||{})){
        const y=((before[c]||{})[d]||{})[p];if(JSON.stringify(x)===JSON.stringify(y))continue;
        if(!x||!y||x.sub!==y.sub||!!x.extra!==!!y.extra)return "Only the timetable in-charge changes the timetable.";
        if(x.t!=null&&!((next&&next.TEACHERS)||MEM.TEACHERS||[]).some(t=>t.id===x.t))return "Choose a teacher from the staff list.";}
      return null;}
    case "ASSIGN":{
      for(const [k,v] of Object.entries(after)){if(before[k]===v)continue;
        if(!/^[A-Z0-9]+-[A-Z]( CBSE| State)?\|.+$/.test(k))return "Unknown class or subject.";
        /* v90: a teacher added in this same save counts (the admin adds a teacher with their classes) */
        if(!((next&&next.TEACHERS)||MEM.TEACHERS||[]).some(t=>t.id===v))return "Choose a teacher from the staff list.";}
      return null;}
    /* v109: moving students into a new section takes their mark off the old class's register for today; a new class gets an empty one.
       The admin may only remove marks or add an empty register, never mark or change attendance. */
    case "TODAY_REG":case "TODAY_REG_AN":{
      const B=before||{},A=after||{};
      for(const c of Object.keys(A)){const a=A[c]||{},b=B[c];
        if(!b){if(Object.keys(a.marks||{}).length)return "Attendance is marked by the class teacher.";continue;}
        for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(k!=="marks"&&JSON.stringify(a[k])!==JSON.stringify(b[k]))return "Attendance is marked by the class teacher.";
        const am=a.marks||{},bm=b.marks||{};for(const id of Object.keys(am))if(JSON.stringify(am[id])!==JSON.stringify(bm[id]))return "Attendance is marked by the class teacher.";}
      return null;}
    /* v108: the admin keeps the director's and the principal's signatures (printed on their circulars); nothing else in SIGNS */
    case "SIGNS":{
      const ok=["principal","at","by","director","dAt","dBy"];
      for(const k of new Set([...Object.keys(before||{}),...Object.keys(after||{})]))if(!ok.includes(k)&&JSON.stringify((before||{})[k])!==JSON.stringify((after||{})[k]))return "The admin changes only the director's and the principal's signatures.";
      for(const k of ["principal","director"]){const v=String((after||{})[k]||"");if(v&&(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(v)||v.length>400000))return "The signature must be a PNG or JPEG picture under 300 KB.";}
      return null;}
    default:return "The admin login keeps student and staff records and boards. "+name.toLowerCase().replace(/_/g," ")+" is changed by the person in charge of it.";
  }
}
function famGuard(name,{sess,ops,before,after,MEM}){
  const f=familyOf(sess,MEM),kid=id=>f.kids.has(id),parent=!!sess.parent;
  const no="A family login can't change that.";
  const every=fn=>ops.every(fn);
  switch(name){
    case "AUDIT":case "MSG_LOG":return onlyAppends(ops)?null:no;
    case "SEQ":Object.keys(before).forEach(k=>{if(!(after[k]>=before[k]))after[k]=before[k];});return null;
    case "STUDENTS":return parent&&every(o=>isObj(o.p[0])&&kid(o.p[0].v)&&o.p[1]==="pickup")?null:no;
    case "HOMEWORK":return every(o=>isObj(o.p[0])&&o.p[1]==="done"&&((o.p.length===3&&kid(o.p[2]))||(o.p.length===2&&isObj(o.v)&&Object.keys(o.v).every(kid))))?null:no;
    case "PAYMENTS":return parent&&every(o=>o.o==="add"&&o.item&&o.item.fam===f.fam&&kid(o.item.sid)&&o.item.amount>0)?null:no;
    case "HSTL":{/* a parent may only ask for an outpass for their own hostel child */
      if(!parent)return no;
      const strip=x=>JSON.stringify({...x,outpass:[],seq:0});
      if(strip(before)!==strip(after))return no;
      const ch=changed(before.outpass||[],after.outpass||[]);
      for(const c of ch){if(c.b||!c.a)return no;const x=c.a;
        if(!kid(x.sid)||x.status!=="pending"||x.by!=="parent"||!String(x.to||"").trim()||!x.from||!x.back)return "Fill in where the child is going and the dates.";}
      return null;}
    case "AUTOPAY":return parent&&every(o=>o.p[0]===f.fam)?null:no;
    case "CONSENT":return parent&&every(o=>(o.p.length===2&&kid(o.p[1]))||(o.p.length===1&&isObj(o.v)&&Object.keys(o.v).every(kid)))?null:no;
    case "READ_BY":return every(o=>(o.p.length===2&&o.p[1]===f.fam)||(o.p.length===1&&isObj(o.v)&&Object.keys(o.v).every(x=>x===f.fam)))?null:no;
    case "NOTICES":return every(o=>o.o==="set"&&o.p.length===2&&o.p[1]==="read")&&changed(before,after).every(c=>c.a&&c.b&&c.a.read<=c.b.read+1)?null:no;
    case "PTM":return parent&&every(o=>o.p[0]==="booked"&&o.p.length===2&&(o.o==="set"?kid(o.v)&&!(before.booked[o.p[1]]&&!kid(before.booked[o.p[1]])):kid(before.booked[o.p[1]])))?null:no;
    case "CHATS":return every(o=>kid(o.p[0]))?null:no;
    case "EARLY":return parent&&every(o=>o.o==="add"&&o.item&&kid(o.item.sid))?null:no;
    case "APPROVALS":return parent&&every(o=>o.o==="add"&&o.item&&o.item.type==="early")?null:no;
    case "TC_REQ":return parent&&every(o=>o.o==="add"&&o.item&&kid(o.item.sid))?null:no;
    case "EXAM_TT":return every(o=>isObj(o.p[0])&&o.p[1]==="seen"&&(o.p[2]===sess.uid||(o.p.length===2&&isObj(o.v)&&Object.keys(o.v).every(x=>x===sess.uid))))?null:no;
    default:return no;
  }
}

function guard(name,ctx){
  const {sess,tokens,ops,before,after,MEM,next}=ctx;
  if(tokens.has("director"))return dirGuard(name,ctx);
  if(tokens.has("family"))return famGuard(name,ctx);
  if(tokens.has("admin"))return adminGuard(name,ctx);
  const allow=W[name]||[];
  if(allow[0]==="append")return onlyAppends(ops)?null:"Logs can only be added to.";
  if(!allow.some(t=>tokens.has(t)))return "Your login can't change this ("+name.toLowerCase().replace(/_/g," ")+").";
  const P=tokens.has("principal"),uid=sess.uid;
  const cur=n=>(next&&next[n])||MEM[n];
  switch(name){
    case "SEQ":Object.keys(before).forEach(k=>{if(!(after[k]>=before[k]))after[k]=before[k];});return null;
    case "GATELOG":{
      /* the gate register is written once: entries are added, and an "out" time is set once; nothing is changed or removed */
      for(const c of changed(before,after)){
        if(!c.a)return "Gate entries can't be removed.";
        const x=c.a;if(!["visitor","vehicle","bus"].includes(x.kind))return "Bad gate entry.";
        if(x.kind==="bus"&&!(MEM.ROUTES||[]).some(r=>r.id===x.route))return "Unknown school bus.";
        if(x.kind==="visitor"&&!String(x.name||"").trim())return "Enter the visitor's name.";
        if((x.kind==="vehicle"||x.kind==="bus")&&!String(x.vno||"").trim())return "Enter the vehicle number.";
        if(c.b){const keep=Object.keys(c.b).filter(k=>!["out","outBy"].includes(k));if(keep.some(k=>JSON.stringify(c.a[k])!==JSON.stringify(c.b[k]))||c.b.out)return "A gate entry can't be changed once written.";}
      }
      return null;}
    case "STUDENTS":{
      /* Reception only admits new students; their records are kept by HR (and the principal) */
      if(P||tokens.has("hr"))return null;
      /* a class teacher corrects the personal details of their own class from the record sheet; class, seat, bus and fees stay with the office */
      if(tokens.has("ci")){const ciWhy=(()=>{
        const me=MEM.TEACHERS.find(t=>t.id===uid)||{};
        const OK=new Set(["admno","name","first","gender","dob","blood","aadhaar","prevSchool","father","mother","phone","phone2","email","addr","emis","community","caste","religion","lang","fQual","fJob","mQual","mJob","idm1","idm2"]);
        for(const c of changed(before,after)){
          /* a class teacher may add a new student to their own class */
          if(!c.b&&c.a){if(!me.ct||c.a.cls!==me.ct)return "You can add students only to your own class.";
            if(!/^ST\d{4,7}$/.test(String(c.a.id))||(MEM.STUDENTS||[]).some(x=>x.id===c.a.id))return "The admission number is not right. Reload and try again.";
            if(!String(c.a.name||"").trim()||String(c.a.name).length>120)return "Every student needs a name.";
            if(!Number.isInteger(c.a.roll)||c.a.roll<1||c.a.roll>200)return "The roll number is not right.";
            if(JSON.stringify(c.a).length>20000)return "The student record is too long.";
            if(c.a.docs&&Object.keys(c.a.docs).length)return "Documents are uploaded by Reception.";
            continue;}
          if(!c.b||!c.a)return "A class teacher can only correct the details of students already in their class.";
          /* bringing a student from another section of the same class level into their own class: only class and roll change */
          if(c.b.cls!==me.ct&&c.a.cls===me.ct){const gr=x=>String(x).split("-")[0];
            if(gr(c.b.cls)!==gr(me.ct))return "Reception moves students between classes.";
            if((MEM.BOARDS||{})[c.b.cls]!==(MEM.BOARDS||{})[me.ct])return "That student is on another board. Reception moves students between boards.";
            for(const k of new Set([...Object.keys(c.b),...Object.keys(c.a)]))if(k!=="cls"&&k!=="roll"&&JSON.stringify(c.b[k])!==JSON.stringify(c.a[k]))return "Only the class and roll change when you add a student.";
            if(!Number.isInteger(c.a.roll)||c.a.roll<1||c.a.roll>200)return "The roll number is not right.";
            continue;}
          if(c.b.cls!==me.ct)return "You can edit the record only for students of your own class.";
          for(const k of new Set([...Object.keys(c.b),...Object.keys(c.a)])){
            if(JSON.stringify(c.b[k])===JSON.stringify(c.a[k]))continue;
            /* v59: accepting a promoted student clears the waiting flag and records who accepted */
            if(k==="inc"){if(c.a.inc!=null)return "Only the promotion sends a student to a new class.";continue;}
            if(k==="acc"){const x=c.a.acc;if(!x||typeof x!=="object"||x.by!==uid||c.b.inc==null||c.a.inc!=null)return "Accept the student from the waiting list.";continue;}
            if(k==="roll"){if(!Number.isInteger(c.a.roll)||c.a.roll<1||c.a.roll>200)return "The roll number is not right.";continue;}
            /* the class in-charge sets a Class 11/12 student's group (stream) */
            if(k==="group"){const gv=c.a.group;
              if(gv!=null){if(!/^[A-Z]{2,6}$/.test(String(gv)))return "That group code is not right.";
                if(!["11","12"].includes(String(c.a.cls).split("-")[0]))return "Groups are only for Class 11 and 12.";}
              continue;}
            if(!OK.has(k))return "Reception changes the class, roll, house, bus and other office details.";
            if(c.a[k]!=null&&(typeof c.a[k]!=="string"||c.a[k].length>300))return "A detail is too long.";
          }
          if(!String(c.a.name||"").trim())return "Every student needs a name.";
        }
        return null;})();if(!ciWhy||!tokens.has("front"))return ciWhy;}
      /* Reception places students in sections and numbers the rolls; other details are kept by HR */
      const secs=(next&&next.SECTIONS)||MEM.SECTIONS||{added:[]},known=new Set([...Object.keys(MEM.BOARDS||{}),...(secs.added||[]).map(x=>x.id)]);
      for(const c of changed(before,after)){if(!c.b){if(c.a)return "A new admission goes to the principal for approval first.";continue;}if(!c.a)return "Students are removed by HR (TC).";
        for(const k of new Set([...Object.keys(c.b),...Object.keys(c.a)])){if(JSON.stringify(c.b[k])===JSON.stringify(c.a[k]))continue;
          if(k!=="cls"&&k!=="roll")return "Student records are kept by HR. Reception admits students and places them in sections.";}
        if(!known.has(c.a.cls))return "There is no class "+c.a.cls+".";
        if(c.a.cls.split("-")[0]!==c.b.cls.split("-")[0])return "Reception moves students only between sections of the same class. HR changes the class.";
        if(!(Number.isInteger(c.a.roll)&&c.a.roll>0&&c.a.roll<500))return "A roll number must be a whole number.";}
      return null;}
    case "ADM_REQ":{/* v65: Reception sends an admission; only the principal approves or rejects it */
      if(P)return null;
      const bm=new Map((before||[]).map(x=>[x.id,x]));
      if((after||[]).length<(before||[]).length)return "Admission requests can't be deleted.";
      for(const a of after||[]){const b=bm.get(a.id);
        if(!b){if(a.status!=="pending"||a.by!==uid)return "A new admission goes to the principal as waiting.";if(JSON.stringify(a).length>40000)return "The admission is too long.";
          if(a.kind==="remove"||a.kind==="move"){const me=(MEM.TEACHERS||[]).find(t=>t.id===uid)||{},st=(MEM.STUDENTS||[]).find(x=>x.id===a.sid);
            if(!tokens.has("ci")||!st||st.cls!==me.ct)return "A class in-charge asks only about a student of their own class.";
            if(a.kind==="move"){const secs=MEM.SECTIONS||{added:[]},known=new Set([...Object.keys(MEM.BOARDS||{}),...(secs.added||[]).map(x=>x.id)]);
              if(!known.has(String(a.to))||a.to===me.ct)return "Choose another class or section to move to.";}}
          else if(!tokens.has("front")&&tokens.has("ci")&&String((a.d||{}).cls)!==String(((MEM.TEACHERS||[]).find(t=>t.id===uid)||{}).ct))return "A class in-charge sends admissions only for their own class.";
          continue;}
        if(JSON.stringify(a)===JSON.stringify(b))continue;
        return "Only the principal approves or rejects an admission.";}
      return null;}
    case "HSTL":{
      if(P)return null;
      if(tokens.has("warden")){/* the warden runs the hostel, but only the principal decides an outpass (17 Dec 2026) */
        const bm=new Map((before.outpass||[]).map(o=>[o.id,o])),DEC=["status","decidedBy","decidedAt","pnote","meet"];
        for(const o of after.outpass||[]){const b=bm.get(o.id);
          if(!b){if(o.status!=="pending")return "A new outpass goes to the principal first.";continue;}
          if(JSON.stringify(o)===JSON.stringify(b))continue;
          if(o.status!==b.status&&!((b.status==="approved"&&o.status==="out")||(b.status==="out"&&o.status==="back")))return "Only the principal approves, rejects or asks to meet about an outpass.";
          if(o.status===b.status&&DEC.some(k=>JSON.stringify(o[k])!==JSON.stringify(b[k])))return "Only the principal decides an outpass.";}
        return null;}
      /* gate security: only lets an approved student out, or marks them back in, after checking at the gate */
      const strip=x=>JSON.stringify({...x,outpass:[]});
      if(strip(before)!==strip(after))return "Security only checks students out and in at the gate.";
      const bm=new Map((before.outpass||[]).map(o=>[o.id,o]));
      if((after.outpass||[]).length!==(before.outpass||[]).length)return "Security only checks students out and in at the gate.";
      for(const o of after.outpass){const b=bm.get(o.id);if(!b)return "Security only checks students out and in at the gate.";
        if(JSON.stringify(o)===JSON.stringify(b))continue;
        const keep=["id","sid","to","with","from","back","reason","by","at","decidedBy","decidedAt"];if(keep.some(k=>JSON.stringify(o[k])!==JSON.stringify(b[k])))return "Security can't change an outpass.";
        if(!((b.status==="approved"&&o.status==="out")||(b.status==="out"&&o.status==="back")))return "Only an approved outpass can go out, and only a student who is out can come back.";
        if(o.status==="out"&&!(o.check&&o.check.id&&o.check.person))return "Check the student's ID and the person collecting them first.";}
      return null;}
    case "WORKERS":return workersGuard({before,after,MEM,bus:!P&&!tokens.has("hr"),admin:false});
    case "SATT":{
      /* HR marks today's register only: no day before the newest one can be changed */
      if(!P&&tokens.has("hr")){const newest=Object.keys(before||{}).sort().pop()||"";
        for(const d of new Set([...Object.keys(before||{}),...Object.keys(after||{})]))if(JSON.stringify((before||{})[d])!==JSON.stringify((after||{})[d])&&d<newest)return "HR marks today's staff attendance only. Ask the principal to correct an earlier day.";}
      /* the transport head only sees the bus staff, so the entries it can't see are kept as they were */
      if(!P&&!tokens.has("hr")&&tokens.has("transport")&&after){
        const bus=new Set((MEM.WORKERS||[]).filter(w=>BUS_KINDS.includes(w.kind)).map(w=>w.id));
        for(const [d,m] of Object.entries(before||{}))for(const [id,c] of Object.entries(m||{}))if(!bus.has(id))(after[d]=after[d]||{})[id]=c;
        for(const d of Object.keys(after))for(const id of Object.keys(after[d]||{}))if(!bus.has(id)&&!((before||{})[d]||{})[id])delete after[d][id];
        for(const d of Object.keys(after))if(!Object.keys(after[d]||{}).length)delete after[d];}
      return sattGuard(after,MEM,!P&&!tokens.has("hr")?before:null);}
    case "SATT_MONTH":return smonthGuard(after,MEM);
    case "PAYPLAN":return payplanGuard(after,MEM);
    case "DIR_TASKS":{/* the principal updates the state of the director's tasks and adds notes; only the director creates or edits them */
      if(staffIds(before)!==staffIds(after))return "Only the director gives or removes tasks.";
      for(const c of changed(before,after)){const a=c.a,b=c.b;
        const keep=["id","title","detail","due","prio","by","at"];if(keep.some(k=>!same(a[k],b[k])))return "Only the director can change a task.";
        if(!TASK_STATES.includes(a.status))return "Pick a state for the task.";
        const bn=b.notes||[],an=a.notes||[];if(an.length<bn.length||!same(an.slice(0,bn.length),bn))return "Notes can only be added.";
        if(an.slice(bn.length).some(x=>!x||x.by!=="principal"||!String(x.text||"").trim()||String(x.text).length>500))return "Write a short note.";
      }
      return null;}
    case "PAYRUNS":return payrunGuard({before,after,MEM,prep:P||tokens.has("accounts"),acc:P||tokens.has("accounts")});
    case "TBILLS":{
      for(const c of changed(before,after)){
        if(!c.a)return "Bills can't be deleted.";
        const a=c.a,b=c.b;
        if(!(+a.amount>0)||!MEM.ROUTES.some(r=>r.id===a.bus))return "A bill needs a vehicle and an amount.";
        if(!b){if(!tokens.has("transport")&&!P)return "Bills are raised by the transport head.";if(!["pending","recorded"].includes(a.status))return "A new bill is recorded as spent.";if(a.dirOk)return "Only the director's decision sets this.";if(a.by!==uid)return "A bill must be in your own name.";const lb=billLinesBad(a);if(lb)return lb;continue;}
        if(b.status!=="pending")return "This bill is already "+b.status+".";
        if(a.status==="pending"){if(b.by!==uid)return "You can change only your own bills.";{const lb=billLinesBad(a);if(lb)return lb;}
          if(!same(a.dirOk,b.dirOk))return "Only the director's decision sets this.";
          if(b.dirOk||billWithDirector(cur,b.id))return "This bill is with the director. It can't be changed now.";continue;}
        if(!tokens.has("accounts")&&!P)return "The accountant pays or rejects a bill.";
        if(!["paid","rejected"].includes(a.status))return "Pay or reject the bill.";
        if(!same(a.dirOk,b.dirOk))return "Only the director's decision sets this.";
        if(a.status==="paid"&&+a.amount>DIR_LIMITS.bill&&!b.dirOk)return "Bills over ₹"+DIR_LIMITS.bill.toLocaleString("en-IN")+" need the director's approval before paying.";
        const keep=["id","date","bus","type","amount","note","file","by","at","lines","vendor","billNo","km","litres","mode"];if(keep.some(k=>!same(a[k],b[k])))return "The bill itself can't be changed when deciding it.";
      }
      return null;}
    case "FEE_PLAN":return "Fee changes go to the director. Use Fee structure → Send changes to the director.";
    case "WINS":{
      if(P)return null;
      for(const c of changed(before,after)){
        if(c.b&&c.b.by!==uid)return "You can change only your own posts.";
        if(c.a&&c.a.by!==uid)return "A post must be under your own name.";
        if(c.a&&!/^[a-f0-9]{18}$/.test(String(c.a.photo||"")))return "A post needs a photo.";
        if(c.a&&!(c.a.sids||[]).every(id=>MEM.STUDENTS.some(s=>s.id===id)))return "Unknown student.";
      }
      return null;}
    case "SBILLS":{
      const ACCT=P||tokens.has("accounts");
      for(const c of changed(before,after)){
        if(!c.a)return "Bills can't be deleted.";const a=c.a,b=c.b;
        if(!(+a.amount>0)||!Array.isArray(a.lines)||!a.lines.length||a.lines.some(l=>!String(l.name||"").trim()||!(+l.qty>0)))return "A bill needs its items, quantities and an amount.";
        const core=["id","date","vendor","lines","amount","note","file","by","at"];
        if(!b){if(!tokens.has("pet")&&!P)return "Sports bills are sent by the P.E.T.";if(a.status!=="pending"||a.by!==uid)return "A new bill waits for the accountant, in your own name.";if(a.dirOk)return "Only the director's decision sets this.";continue;}
        if(core.some(k=>!same(a[k],b[k])))return "A bill can't be changed once sent.";
        if(!same(a.dirOk,b.dirOk))return "Only the director's decision sets this.";
        if(b.status==="pending"){if(!ACCT)return "The accountant pays or rejects a bill.";if(!["paid","rejected"].includes(a.status))return "Pay or reject the bill.";
          if(a.status==="paid"&&+a.amount>DIR_LIMITS.bill&&!b.dirOk)return "Bills over ₹"+DIR_LIMITS.bill.toLocaleString("en-IN")+" need the director's approval before paying.";continue;}
        if(b.status==="paid"&&a.status==="paid"&&a.stocked&&!b.stocked&&b.by===uid){const keep=Object.keys(a).filter(k=>k!=="stocked");if(keep.some(k=>!same(a[k],b[k])))return "Only the stock mark can change.";continue;}
        return "This bill is already "+b.status+".";
      }
      return null;}
    case "SIGNS":{
      const IMG=x=>/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(x)&&x.length<=400000;
      const v=String(after.principal||"");if(v&&!IMG(v))return "The signature must be a PNG or JPEG picture under 300 KB.";
      /* v104: the HR office keeps the signatures printed on Database sheets in SIGNS.hdb; only the principal changes the principal's own */
      const diff=ks=>ks.some(k=>JSON.stringify(before[k]||"")!==JSON.stringify(after[k]||""));
      if(!P&&diff(["principal","at","by"]))return "Only the principal changes the principal's signature.";
      /* v105: the director's own signature, changed only by the director */
      const dv=String(after.director||"");if(dv&&!IMG(dv))return "The signature must be a PNG or JPEG picture under 300 KB.";
      if(!tokens.has("director")&&diff(["director","dAt","dBy"]))return "Only the director changes the director's signature.";
      if(!tokens.has("hr")&&!P&&diff(["hdb"]))return "Only the HR office changes the signatures on Database sheets.";
      const H=after.hdb;if(H!=null){if(typeof H!=="object"||Array.isArray(H))return "Bad signature list.";
        for(const [k,x] of Object.entries(H)){if(!["prep","chk"].includes(k))return "Unknown signature line.";if(!x||typeof x!=="object")return "Bad signature.";
          if(x.img&&!IMG(String(x.img)))return "Each signature must be a PNG or JPEG picture under 300 KB.";if(String(x.name||"").length>60)return "A name under a signature is 60 letters at most.";}}
      return null;}
    case "TEAMS":{
      for(const c of changed(before,after)){if(!c.a)continue;const t=c.a;
        if(!String(t.name||"").trim()||!String(t.sport||"").trim())return "A team needs a name and a sport.";
        if(!Array.isArray(t.members)||!t.members.every(id=>MEM.STUDENTS.some(s=>s.id===id)))return "Unknown student in the team.";
        if(!P&&c.b&&c.b.by!==uid)return "Only the P.E.T who made the team changes it.";}
      return null;}
    case "SPORT_ITEMS":{
      for(const c of changed(before,after)){if(!c.a)continue;const x=c.a;
        if(!String(x.name||"").trim()||!(+x.qty>=0)||+x.qty>10000)return "Each item needs a name and a quantity.";
        const out=(x.issues||[]).filter(i=>!i.back).reduce((a,i)=>a+(+i.qty||0),0);
        if(out+(+x.damaged||0)>+x.qty)return "More issued or damaged than the school has of "+x.name+".";}
      return null;}
    case "ASSESS":{
      const me=MEM.TEACHERS.find(t=>t.id===uid)||{};
      for(const c of changed(before,after)){
        const st=MEM.STUDENTS.find(x=>x.id===c.id);
        if(!st)return "Unknown student.";
        if(!P&&st.cls!==me.ct)return "You can fill the record only for students of your own class.";
        if(c.a&&JSON.stringify(c.a).length>20000)return "This record is too long.";
      }
      return null;}
    case "FEEDBACK":{
      const me=MEM.TEACHERS.find(t=>t.id===uid)||{};
      for(const c of changed(before,after)){
        if(!P&&c.b&&c.b.by!==uid)return c.a&&c.a.by===uid?"This feedback could not be saved (its number is already used). Reload the page and save it again.":"You can change only the feedback you wrote.";
        if(!c.a)continue;
        if(!P&&c.a.by!==uid)return "Feedback must be saved under your own name.";
        const st=MEM.STUDENTS.find(s=>s.id===c.a.sid);
        if(!st)return "Unknown student.";
        if(!P&&st.cls!==me.ct)return "You can write feedback only for students of your own class.";
        if(c.a.cls!==st.cls)return "The class on the feedback does not match the student.";
        if(!String(c.a.text||"").trim()&&!(c.a.tags||[]).length)return "Choose a behaviour or write a note.";
        if(String(c.a.text||"").length>2000)return "The note is too long.";
      }
      return null;}
    case "ACHIEVE":case "OD_FORMS":{
      if(P)return null;
      for(const c of changed(before,after)){
        if(c.b&&c.b.by!==uid)return "You can change only the entries you made.";
        if(c.a&&c.a.by!==uid)return "An entry must be saved under your own name.";
        if(c.a&&name==="ACHIEVE"&&!MEM.STUDENTS.some(s=>s.id===c.a.sid))return "Unknown student.";
        if(c.a&&name==="OD_FORMS"&&!(c.a.sids||[]).every(id=>MEM.STUDENTS.some(s=>s.id===id)))return "Unknown student.";
        /* an on-duty form goes to the principal first: only the principal approves it */
        if(name==="OD_FORMS"&&c.a){
          if(c.a.status!=="pending")return "An on-duty form is sent to the principal; only the principal approves it.";
          if(c.b&&c.b.status==="approved")return "This form is already approved. Make a new one for changes.";
          if(c.a.approvedBy||c.a.approvedAt)return "Only the principal approves a form.";}
      }
      return null;}
    case "MARKS":{
      if(P)return null;
      if(tokens.has("exam")&&!tokens.has("teacher"))return "A marks change accepted by Exam work is made after the principal approves it.";
      if((tokens.has("front")||tokens.has("hr"))&&ops.every(o=>o.p.length===1&&before[o.p[0]]===undefined))return null;
      if(tokens.has("hr")&&!tokens.has("teacher")&&!P)return "Marks are entered by the teachers. HR only makes the empty sheet for a new student.";
      /* a class in-charge may enter marks for any subject of their own class (e.g. importing a whole marks sheet);
         every other teacher is limited to the subjects assigned to them */
      const myCt=(MEM.TEACHERS.find(t=>t.id===uid)||{}).ct;
      for(const o of ops){
        if(o.p.length<3)return "Marks can be changed one subject at a time.";
        const s=MEM.STUDENTS.find(x=>x.id===o.p[0]);if(!s)return "Unknown student.";
        const k=s.cls+"|"+o.p[2];
        if(MEM.ASSIGN[k]!==uid&&myCt!==s.cls)return "You can enter marks only for your own subjects, or any subject of your own class.";
        if(MEM.LOCK[o.p[1]]&&MEM.LOCK[o.p[1]][k])return "These marks are locked. Ask the exam coordinator for a change.";
        const E=(MEM.EXAMS||[]).find(e=>e.id===o.p[1]);if(E&&!entryOpen(E))return "Marks entry for "+E.name+" is closed. Ask Exam work.";
      }
      return null;
    }
    case "TODAY_REG":case "TODAY_REG_AN":{
      /* Reception and HR only take a moved student off a register */
      if(P)return null;
      if((tokens.has("front")||tokens.has("hr"))&&!tokens.has("teacher")){
        for(const c of changed(before,after)){if(!c.b||!c.a)return "Only the class in-charge marks the register.";
          const bm=c.b.marks||{},am=c.a.marks||{};
          const isNew=id=>!(MEM.STUDENTS||[]).some(x=>x.id===id);
          if(Object.keys(am).some(id=>bm[id]!==am[id]&&!(bm[id]===undefined&&am[id]==="P"&&isNew(id)))||JSON.stringify({...c.b,marks:0})!==JSON.stringify({...c.a,marks:0}))return "Only the class in-charge marks the register.";}
        return null;}
      const me=MEM.TEACHERS.find(t=>t.id===uid)||{};
      /* v60: a submitted register is locked. Only the principal's approval (unlock) opens it again, until it is submitted once more. */
      for(const c of changed(before,after)){const b=c.b||{},a=c.a||{};
        if(a.unlock&&!same(a.unlock,b.unlock))return "Only the principal unlocks a register.";
        const onlyNew=same({...b,marks:0},{...a,marks:0})&&Object.keys(a.marks||{}).every(id=>(b.marks||{})[id]===a.marks[id]||((b.marks||{})[id]===undefined&&a.marks[id]==="P"&&(cur("STUDENTS")||[]).some(x=>x.id===id&&x.cls===c.id)));
        if(b.marked&&!b.auto&&!b.unlock&&!onlyNew)return "The "+(name==="TODAY_REG"?"FN":"AN")+" register of "+clsName(c.id)+" is locked. Ask the principal to unlock it.";}
      /* the afternoon register opens at the time the admin sets (1 pm by default); the automatic copy of the forenoon is allowed */
      if(name==="TODAY_REG_AN"){const from=anFrom(MEM);
        if(from&&minsNow()<from){const fn=(next&&next.TODAY_REG)||MEM.TODAY_REG||{};
          for(const c of changed(before,after)){const a=c.a||{};const copy=a.auto&&fn[c.id]&&fn[c.id].marked&&JSON.stringify(a.marks||{})===JSON.stringify(fn[c.id].marks||{});
            if(!copy)return "The afternoon (AN) register opens at "+hm(from)+".";}}}
      for(const c of changed(before,after)){if(c.id!==me.ct&&!(c.a&&c.a.cover===uid))return "Only the class in-charge marks "+clsName(c.id)+".";}
      return null;
    }
    case "QPAPERS":{
      /* v59: no approval step. The teacher forwards the final paper to the HR office, which keeps, downloads and prints it. */
      for(const c of changed(before,after)){
        if(!c.a)return "Question papers can't be deleted.";
        const b=c.b||{status:"draft"};
        if(P)continue;
        if(tokens.has("hr")&&!tokens.has("teacher")){
          if(b.status!=="forwarded"||c.a.status!=="forwarded")return "HR receives papers that the teachers have forwarded.";
          for(const k of new Set([...Object.keys(b),...Object.keys(c.a)]))if(!["hr","history"].includes(k)&&JSON.stringify(b[k])!==JSON.stringify(c.a[k]))return "HR can only mark a paper as received or printed.";
          const h=c.a.hr;if(h!=null&&(typeof h!=="object"||JSON.stringify(h).length>2000))return "Bad receipt.";
          continue;}
        if(MEM.ASSIGN[c.id]!==uid||c.a.by!==uid)return "You can forward papers only for your own subjects.";
        if(!["draft","forwarded"].includes(c.a.status))return "A paper is either a draft or forwarded to the HR office.";
        if(b.status==="forwarded"&&c.a.status==="draft"&&b.hr&&b.hr.printed)return "The HR office has already printed this paper. Ask them before changing it.";
        if(c.a.hr&&JSON.stringify(c.a.hr)!==JSON.stringify(b.hr)&&c.a.status==="forwarded")return "Only HR marks a paper as received or printed.";
      }
      return null;
    }
    case "MEETINGS":{
      for(const c of changed(before,after)){const m=c.a;if(!m)return "Meetings are cancelled, not deleted.";
        if(!["staff","parent"].includes(m.kind))return "A meeting is a staff meeting or a parent meeting.";
        if(!String(m.title||"").trim()||String(m.title).length>120)return "Give the meeting a title.";
        if(!/^\d{4}-\d{2}-\d{2}$/.test(String(m.date))||!/^\d{2}:\d{2}$/.test(String(m.from))||(m.to&&!/^\d{2}:\d{2}$/.test(String(m.to))))return "Choose the date and time.";
        if(m.to&&m.to<=m.from)return "The meeting must end after it starts.";
        if(!["scheduled","cancelled","done"].includes(m.status))return "Unknown meeting status.";
        if(!Array.isArray(m.aud)||!m.aud.length)return "Choose who attends.";
        if(JSON.stringify(m).length>20000)return "The meeting details are too long.";}
      return null;}
    case "DATAREQ":{
      for(const c of changed(before,after)){const a=c.a,b=c.b;
        if(!a)return "Requests are closed, not deleted.";
        if(P){if(!b&&(!String(a.title||"").trim()||a.status!=="sent"||a.by!==uid))return "Write what data you need.";continue;}
        /* HR collects the data: it may only move the request along and attach its reply */
        if(!b)return "Data requests come from the principal.";
        for(const k of new Set([...Object.keys(b),...Object.keys(a)]))if(!["status","reply","log"].includes(k)&&!same(a[k],b[k]))return "HR answers a request; the principal writes it.";
        if(!["sent","working","submitted"].includes(a.status)||b.status==="closed")return "HR marks a request as being worked on or submitted.";
        if(a.status==="submitted"&&!(a.reply&&(String(a.reply.text||"").trim()||a.reply.file)))return "Add the data (a note or a file) before submitting.";
        if(a.reply&&a.reply.by&&a.reply.by!==uid&&!same(a.reply,b.reply))return "Reply in your own name.";
        if(JSON.stringify(a).length>40000)return "The reply is too long.";}
      return null;}
    case "CTESTS":{
      /* v91 · class tests: a teacher keeps their own tests, for classes and subjects they teach */
      if(!Array.isArray(after)||after.length>5000)return "The class test list is not right.";
      const asg=cur("ASSIGN")||{},studs=MEM.STUDENTS||[];
      for(const c of changed(before,after)){
        if(!c.a){if(P||(c.b&&c.b.by===uid))continue;return "You can remove only your own tests.";}
        if(c.b&&!P&&c.b.by!==uid)return "You can change only your own tests.";
        const t=c.a;if(!P&&t.by!==uid)return "Add tests in your own name.";
        if(!/^[A-Z0-9]+-[A-Z]( CBSE| State)?$/.test(String(t.cls))||!String(t.sub||"").trim())return "Choose the class and subject.";
        if(!P&&asg[t.cls+"|"+t.sub]!==uid)return "You can hold tests only for your own classes and subjects.";
        const ti=String(t.title||"").trim();if(ti.length<2||ti.length>80)return "A test name is 2 to 80 letters.";
        const max=+t.max;if(!(max>0&&max<=500)||Math.round(max*2)!==max*2)return "Maximum marks are 1 to 500.";
        if(!["draft","published"].includes(t.status))return "The test status is not right.";
        if(!/^\d{4}-\d{2}-\d{2}$/.test(String(t.date||"")))return "Choose the test date.";
        for(const [sid,m] of Object.entries(t.marks||{})){
          const st=studs.find(x=>x.id===sid);if(!st||st.cls!==t.cls)return "A mark is for a student who is not in "+t.cls+".";
          if(m!=="AB"&&!(typeof m==="number"&&m>=0&&m<=max&&Math.round(m*2)===m*2))return "Marks are 0 to "+max+" (halves allowed) or AB for absent.";}
        if(JSON.stringify(t).length>30000)return "This test is too big.";
      }
      return null;}
    case "QEXAMS":{
      /* exam names added by teachers for their question papers */
      if(!Array.isArray(after)||after.length>300)return "The exam name list is not right.";
      const seen=new Set((cur("EXAMS")||[]).map(e=>String(e.name||"").trim().toLowerCase()));
      for(const c of changed(before,after)){
        if(!c.a){if(P||(c.b&&c.b.by===uid))continue;return "You can remove only the exam names you added.";}
        if(c.b&&!P&&c.b.by!==uid)return "You can change only the exam names you added.";
        const n=String(c.a.name||"").trim();if(n.length<3||n.length>60)return "An exam name is 3 to 60 letters.";
        if(!P&&c.a.by!==uid)return "Add exam names in your own name.";
      }
      for(const x of after){const n=String(x.name||"").trim().toLowerCase();if(seen.has(n))return "\""+x.name+"\" is already an exam name.";seen.add(n);}
      return null;}
    case "QP":{
      const QPA=cur("QPAPERS");
      for(const c of changed(before,after)){
        if(MEM.ASSIGN[c.id]!==uid)return "You can make papers only for your own subjects.";
        const st=(QPA[c.id]||{}).status;
        if(st==="forwarded")return "This paper is with the HR office. Take it back first to change it.";
      }
      return null;
    }
    case "PROMO":{
      {const bad=boardTotals(before,after);if(bad)return bad;}
      if(P)return null;
      /* Exam work enters the board results; the decisions and the promotion stay with the principal */
      if(!after||typeof after!=="object")return "The promotion record is not right.";
      for(const k of Object.keys({...before,...after}))if(k!=="board"&&JSON.stringify(before[k])!==JSON.stringify(after[k]))return "Only the principal decides and promotes. Exam work enters board results.";
      for(const [id,b] of Object.entries(after.board||{})){if(!b||typeof b!=="object")return "A board result is not right.";
        if(b.total!=null&&!(Number.isInteger(b.total)&&b.total>=0&&b.total<=(b.max||600)))return "A board total is not right.";
        if(b.res!=null&&!["Pass","Fail"].includes(b.res))return "A board result is Pass or Not passed.";
        if(JSON.stringify(b).length>4000)return "A board result is too long.";
        if(b.email!=null&&b.email!==""&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(b.email)))return "An email address in the board results is not right.";}
      return null;}
    case "SECTIONS":return sectionsCheck(before,after,MEM);
    case "SECTIONS_OLD":{
      if(!after||!Array.isArray(after.added)||typeof after.rules!=="object")return "The sections record is not right.";
      const base=new Set(Object.keys(MEM.BOARDS||{}).filter(c=>!(before.added||[]).some(x=>x.id===c))),ids=new Set();
      for(const x of after.added){if(!/^(UKG|[1-9]|1[0-2])-[A-H]( CBSE| State)?$/.test(String(x.id)))return "A section is named like 11-C.";
        if(base.has(x.id)||ids.has(x.id))return "Section "+x.id+" is already there.";ids.add(x.id);
        if(!["Matric","CBSE"].includes(x.board))return "Choose the board for section "+x.id+".";}
      for(const x of before.added||[])if(!ids.has(x.id)&&(MEM.STUDENTS||[]).some(st=>st.cls===x.id))return "Section "+x.id+" still has students. Move them first.";
      if(JSON.stringify(after.rules).length>20000)return "The placement rules are too long.";
      if(after.set!=null){if(typeof after.set!=="object"||Array.isArray(after.set))return "The section settings are not right.";
        for(const [c,x] of Object.entries(after.set)){if(!x||typeof x!=="object")return "The settings of "+c+" are not right.";
          if(x.min!=null&&!(Number.isInteger(x.min)&&x.min>=0&&x.min<=2000))return "Marks from must be a whole number.";
          if(x.group!=null&&!/^[A-Z]{2,4}$/.test(String(x.group)))return "The group of "+c+" is not right.";}}
      return null;}
    case "EXAMS":{
      if(P)return null;
      /* Exam work creates exams and sets their marks; opening and closing marks entry still goes through the principal */
      const marked=id=>Object.values(MEM.MARKS||{}).some(m=>m&&m[id]&&Object.values(m[id]).some(v=>v!=null));
      const bm=new Map(before.map(e=>[e.id,e])),ids=new Set();
      for(const e of after){if(ids.has(e.id))return "Two exams have the code "+e.id+".";ids.add(e.id);
        const name=String(e.name||"").trim(),max=e.max,pass=e.pass==null?null:e.pass;
        if(name.length<2||name.length>60)return "Give the exam a name.";
        if(!(Number.isInteger(max)&&max>=5&&max<=200))return "Maximum marks must be a whole number from 5 to 200.";
        if(pass!=null&&!(Number.isInteger(pass)&&pass>=0&&pass<=max))return "Pass marks must be between 0 and the maximum.";
        if(e.grades!=null&&!(Array.isArray(e.grades)&&e.grades.length<=14&&e.grades.every(g=>/^(UKG|LKG|\d{1,2})$/.test(String(g)))))return "Choose the classes for "+name+" again.";
        if(e.board!=null&&!["CBSE","Matric"].includes(e.board))return "Choose the board for "+name+" again.";
        const b=bm.get(e.id);
        if(!b){if(!/^EX[A-Z0-9]{2,12}$/.test(e.id))return "The exam code is not right.";if(e.state!=="Scheduled")return "A new exam starts as Scheduled.";continue;}
        if(e.state!==b.state||e.deadline!==b.deadline)return "Opening or closing marks entry needs the principal's approval.";
        if(e.max!==b.max&&marked(e.id))return "Marks are already entered for "+b.name+", so its maximum marks can't change now.";}
      for(const b of before)if(!ids.has(b.id)){if(marked(b.id)||(MEM.PUBLISHED||{})[b.id])return b.name+" already has marks, so it can't be deleted.";}
      return null;}
    case "PUBLISHED":case "LOCK":
      return P?null:"This needs the principal's approval. Send it from Exam work.";
    case "NOTICES":
      if(!P&&tokens.has("exam")&&!["ci","accounts","front","transport"].some(x=>tokens.has(x))&&changed(before,after).some(c=>!c.b))return "Exam circulars are sent after the principal approves them.";
      return null;
    case "EXAM_TT":{
      for(const c of changed(before,after,"id")){
        const b=c.b,a=c.a;
        if(b&&a){const x=clone(a),y=clone(b);x.seen=Object.assign({},y.seen);if(same(x,y)){const added=Object.keys(a.seen||{}).filter(k=>!(b.seen||{})[k]);if(added.every(k=>k===uid))continue;}}
        if(tokens.has("exam")&&!P){
          if(!a){if(b.status==="published")return "A published timetable is deleted only after the principal approves.";continue;}
          /* the first change to an old published timetable: keep what families see as it is */
          if(b&&b.status==="published"&&!b.pub&&!a.pub)a.pub={rows:clone(b.rows||[]),at:b.at||""};
          if(((b&&b.status)==="published")!==(a.status==="published"))return "Publishing or withdrawing a timetable needs the principal's approval.";
          if(b&&b.pub?!same(a.pub,b.pub):(a.pub&&!same(a.pub.rows,(b||{}).rows)))return "What families see changes only after the principal approves.";
          if(!same(a.seatSig,(b||{}).seatSig))return "The seating plan is approved by the principal.";
          /* v84: only when the papers change, and only papers that have a date (undated rows are not clashes) */
          if(a&&["sent","published"].includes(a.status)&&!(b&&same(a.rows,b.rows))){const why=ttClash(a.rows);if(why)return why;}
          continue;
        }
        if(!a){if(P)continue;return "Exam timetables can't be deleted.";}
        if(P){
          if(!b)return "The exam timetable in-charge prepares the timetable.";
          const ok=(b.status==="sent"&&["approved","returned","published"].includes(a.status))||(b.status==="approved"&&a.status==="published")||(a.status===b.status)||a.status==="published"||(b.status==="published"&&a.status==="draft");
          if(!ok)return "The principal approves a timetable that was sent, then publishes it.";
          continue;
        }
        if(!tokens.has("et"))return "Only the exam timetable in-charge prepares exam timetables.";
        if(b&&!["draft","returned"].includes(b.status))return "This timetable is with the principal or already published.";
        if(!["draft","sent"].includes(a.status))return "Only the principal approves or publishes.";
        if(a.status==="sent"&&!(b&&same(a.rows,b.rows))){const why=ttClash(a.rows);if(why)return why;}
      }
      return null;
    }
    case "WORK_HANDOVERS":{
      for(const c of changed(before,after)){
        if(!c.a)return "Handovers can't be deleted.";
        if(P){if(!c.b||c.b.status!=="pending"||!["approved","rejected"].includes(c.a.status))return "The principal approves or rejects a pending handover.";continue;}
        if(c.b)return "A sent handover waits for the principal.";
        if(c.a.status!=="pending"||c.a.from===c.a.to)return "A handover goes to the principal as pending.";
      }
      return null;
    }
    case "ASSIGN":{if(P)return null;if(!tokens.has("tt"))return "Only the timetable in-charge changes who teaches a class.";
      for(const k of new Set([...Object.keys(before||{}),...Object.keys(after||{})]))if(!same((before||{})[k],(after||{})[k])&&!ttScope(tokens,k.split("|")[0]))return ttRefuse(tokens);
      return null;}
    case "GRID":{if(P)return null;
      for(const c of new Set([...Object.keys(before||{}),...Object.keys(after||{})]))if(!same((before||{})[c],(after||{})[c])&&!ttScope(tokens,c))return ttRefuse(tokens);
      return null;}
    case "SUBS":{if(P)return null;
      for(const k of new Set([...Object.keys(before||{}),...Object.keys(after||{})]))if(!same((before||{})[k],(after||{})[k])&&!ttScope(tokens,k.split("|")[0]))return ttRefuse(tokens);
      return null;}
    case "PREV_PAPERS":{
      if(P)return null;
      const keys=new Set([...Object.keys(before||{}),...Object.keys(after||{})]);
      for(const k of keys){if(same(before[k],after[k]))continue;
        if(before[k]&&before[k].by!==uid)return "You can change only the papers you uploaded.";
        if(after[k]&&after[k].by!==uid)return "An uploaded paper must be in your own name.";}
      return null;
    }
    case "LESSON_PLANS":{
      if(P)return null;
      const keys=new Set([...Object.keys(before||{}),...Object.keys(after||{})]);
      for(const k of keys){if(same(before[k],after[k]))continue;
        if(!k.startsWith(uid+"|"))return "You can change only your own teaching plans.";
        if(after[k]&&after[k].by!==uid)return "A teaching plan must be in your own name.";}
      return null;
    }
    case "OTHER_WORKS":{
      if(P)return null;
      for(const c of changed(before,after)){
        if(!c.b||!c.a||c.b.to!==uid)return "You can update only work given to you.";
        const keep=["id","to","title","details","due","allotted","comments","attach"];
        if(keep.some(k=>!same(c.a[k],c.b[k])))return "Only the principal changes the work itself.";
        if(!["in progress","submitted"].includes(c.a.status))return "Only the principal accepts or returns a report.";
      }
      return null;
    }
    case "OBSERVATIONS":{
      if(P)return null;
      const AREAS=["plan","delivery","mgmt","engage","aids","assess"];
      for(const c of changed(before,after)){
        /* an observer (extra duty) chooses a staff member, scores them and submits; it can't be changed afterwards */
        if(!c.b&&c.a&&tokens.has("obs")){const o=c.a;
          if(o.observer!==uid)return "Submit the observation under your own name.";
          if(o.faculty===uid||!MEM.TEACHERS.some(t=>t.id===o.faculty))return "Choose another staff member to observe.";
          if(o.status!=="submitted"||o.ack||!/^\d{4}-\d{2}-\d{2}$/.test(o.date||""))return "Submit the observation with its date.";
          if(!o.scores||typeof o.scores!=="object"||Object.keys(o.scores).length!==AREAS.length||AREAS.some(k=>![1,2,3,4,5].includes(o.scores[k])))return "Score every area from 1 to 5.";
          if(typeof o.remarks!=="string"||!o.remarks.trim()||o.remarks.length>800)return "Add remarks (up to 800 letters).";
          continue;}
        if(!c.b||!c.a)return "Only an observer submits observations.";
        if(c.b.faculty===uid){const x=clone(c.a);x.ack=c.b.ack;if(same(x,c.b))continue;}
        return "You can only acknowledge your own observation.";
      }
      return null;
    }
    case "PTM_ATT":{/* parent meeting attendance: a class in-charge marks their own class; one mark per student per meeting */
      const me=MEM.TEACHERS.find(t=>t.id===uid)||{},DATE=/^\d{4}-\d{2}-\d{2}$/;
      if(JSON.stringify(after||{}).length>3000000)return "Too many meetings.";
      for(const c of changed(before,after)){
        if(!P&&((c.b&&c.b.cls!==me.ct)||(c.a&&c.a.cls!==me.ct)))return "You can manage parent meetings only for your own class.";
        if(!c.a){
          if(!P&&c.b&&!c.b.of)return "Only the principal can delete a parent meeting.";
          if(Object.keys((c.b&&c.b.marks)||{}).length)return "A meeting with marked attendance can't be deleted.";
          if(Object.values(after).some(m=>m&&m.of===c.id))return "Delete its follow-up meetings first.";
          continue;}
        const m=c.a,old=c.b||{};
        if(m.id!==c.id||typeof m.marks!=="object"||!m.marks||Array.isArray(m.marks))return "Bad meeting.";
        if(!MEM.STUDENTS.some(s=>s.cls===m.cls)&&!c.b)return "Unknown class.";
        if(!DATE.test(m.date||""))return "Choose the meeting date.";
        if(typeof m.title!=="string"||!m.title.trim()||m.title.length>80)return "Give the meeting a name (up to 80 letters).";
        if(c.b&&(old.cls!==m.cls||(old.of||null)!==(m.of||null)))return "A meeting's class can't be changed.";
        if(!P&&!c.b&&!m.of)return "Only the principal creates parent meetings.";
        if(!P&&!c.b&&m.by!==uid)return "Create the meeting under your own name.";
        if(!P&&c.b&&!m.of&&(old.title!==m.title||old.date!==m.date||(old.mt||null)!==(m.mt||null)))return "Only the principal can change a parent meeting.";
        const inCls=new Set(MEM.STUDENTS.filter(s=>s.cls===m.cls).map(s=>s.id));
        let ok;
        if(m.of){const r=after[m.of];
          if(!r||r.of||r.cls!==m.cls)return "A follow-up must belong to a meeting of the same class.";
          if(m.date<r.date)return "A follow-up can't be before the meeting.";
          if(!Array.isArray(m.sids)||!m.sids.length||m.sids.length>300||new Set(m.sids).size!==m.sids.length)return "Choose the parents for the follow-up.";
          const was=new Set(old.sids||[]);if(m.sids.some(id=>!inCls.has(id)&&!was.has(id)))return "A follow-up can invite only parents of this class.";
          if(m.closed&&Object.keys(m.closed).length)return "Bad follow-up.";
          ok=id=>m.sids.includes(id);
        }else{
          if(Object.values(after).some(o=>o&&o.id!==m.id&&!o.of&&o.cls===m.cls&&o.date===m.date))return "There is already a parent meeting for this class on "+m.date+".";
          ok=id=>inCls.has(id)||!!(old.marks&&old.marks[id]);
        }
        for(const [sid,x] of Object.entries(m.marks)){
          if(!ok(sid))return "That student is not on this meeting's list.";
          if(!x||!["P","A"].includes(x.s)||typeof x.at!=="string")return "Mark each parent Present or Absent.";
          if(!P&&!same((old.marks||{})[sid],x)&&x.by!==uid)return "Attendance must be marked under your own name.";
        }
        const cl0=m.closed||{};if(typeof cl0!=="object"||Array.isArray(cl0))return "Bad meeting.";
        for(const [sid,x] of Object.entries(cl0)){
          if(!ok(sid))return "That student is not on this meeting's list.";
          if(!x||typeof x.why!=="string"||!x.why.trim()||x.why.length>200)return "Give a reason to close the follow-up.";
          if(!P&&!same((old.closed||{})[sid],x)&&x.by!==uid)return "Close follow-ups under your own name.";
        }
      }
      return null;}
    case "PTM_MEET":{
      const booked=cur("PTM").booked||{};
      for(const c of changed(before,after)){
        if(!P&&c.id!==uid)return "You manage only your own class meeting.";
        if(c.a&&c.a.status==="confirmed"&&(!c.b||c.b.status!=="confirmed")){
          const n=Object.keys(booked).filter(k=>k.startsWith(c.id+"|")).length;
          if(n<3)return "A meeting is confirmed only when at least 3 parents have booked ("+n+" so far).";
        }
      }
      return null;
    }
    case "PTM":{
      if(P)return null;
      return ops.every(o=>o.p[0]==="notes"&&(o.p.length===1||String(o.p[1]).startsWith(uid+"|")))?null:"You can write notes only for your own meetings.";
    }
    case "APPROVALS":{
      for(const c of changed(before,after)){
        if(!c.b){
          if(!c.a)continue;
          if(needsDirector(c.a,MEM,cur)&&(c.a.chain||[]).slice(-1)[0]!=="director")return "This request needs the director's approval as the last step.";
          if(c.a.type==="payroll"){if(!P&&!tokens.has("accounts"))return "The accountant sends the salary to the director.";const r=(cur("PAYRUNS")||{})[(c.a.data||{}).ym];if(!r||r.status!=="approval")return "Send the pay list first.";}
          if(c.a.type==="bill"){if(!P&&!tokens.has("accounts"))return "The accountant sends big bills to the director.";const d=c.a.data||{},L=cur(d.kind)||[];const bl=["SBILLS","TBILLS"].includes(d.kind)&&L.find(x=>x.id===d.id);
            if(!bl||bl.status!=="pending"||!(+bl.amount>DIR_LIMITS.bill))return "Only a waiting bill over ₹"+DIR_LIMITS.bill.toLocaleString("en-IN")+" goes to the director.";
            if((cur("APPROVALS")||[]).some(x=>x.type==="bill"&&x.status!=="done"&&x.id!==c.a.id&&(x.data||{}).id===d.id))return "This bill is already with the director.";}
          if(c.a.type==="feeplan"){if(!P&&!tokens.has("accounts"))return "The accountant sends fee changes to the director.";const why=checkPlan((c.a.data||{}).plan);if(why)return why;
            if((cur("APPROVALS")||[]).some(x=>x.type==="feeplan"&&x.status!=="done"&&x.id!==c.a.id)||(before||[]).some(x=>x.type==="feeplan"&&x.status!=="done"))return "A fee change is already with the director.";}
          if(c.a.status==="done"&&c.a.result==="Approved"&&needsDirector(c.a,MEM,cur))return "Only the director can give the final approval for this.";
          continue;
        }
        if(!c.a){if(!P)return "Requests can't be deleted.";if(c.b.status!=="done"&&c.b.chain[c.b.step]==="director")return "This request is with the director.";continue;}
        const upgrade=c.b.type==="marks"&&c.a.type==="marks"&&same(c.b.chain,["exam"])&&same(c.a.chain,["exam","principal"])&&c.b.status!=="done";
        if(!upgrade&&(!same(c.a.chain,c.b.chain)||c.a.type!==c.b.type))return "A request's approval chain can't be changed.";
        if(c.a.step!==c.b.step||c.a.status!==c.b.status){
          if(c.b.status==="done")return "This request is already decided.";
          if(c.b.chain[c.b.step]==="director")return "This step is for the director.";
          if(c.a.step>c.b.step+1)return "Approval steps can't be skipped.";
          if(c.a.status==="done"&&c.a.result==="Approved"&&c.b.chain.includes("director"))return "Only the director can give the final approval for this.";
          if(P)continue;
          const need=c.b.chain[c.b.step];
          if(need==="teacher"){
            const me=MEM.TEACHERS.find(t=>t.id===uid)||{};
            let cls=null;if(c.b.type==="early"){const e=MEM.EARLY.find(x=>x.id===c.b.data.el);const s=e&&MEM.STUDENTS.find(x=>x.id===e.sid);cls=s&&s.cls;}
            if(!me.ct||me.ct!==cls)return "Only the class in-charge of this child decides this step.";
          }else if(!tokens.has(need))return "This step is for the "+need+".";
        }
      }
      return null;
    }
    case "TEACHERS":{
      if(!P&&tokens.has("hr"))return hrStaffCheck(before,after);
      if(!P)return "Roles are given by the admin.";
      /* the principal assigns the class in-charge (ct) and the Exam work duty (ew, the exam in-charge);
         all other duties and the office role stay with the admin */
      for(const c of changed(before,after)){
        if(!c.a||!c.b)continue;
        if(JSON.stringify(c.a.okey??null)!==JSON.stringify(c.b.okey??null))
          return "Office roles are given by the admin. Ask the admin to change them.";
        const da=c.a.duties||{},db=c.b.duties||{},dk=new Set([...Object.keys(da),...Object.keys(db)]);
        for(const k of dk){if(k==="ew")continue;
          if(JSON.stringify(da[k]??null)!==JSON.stringify(db[k]??null))
            return "Duties are given by the admin. The principal sets only the Exam work duty (exam in-charge).";}
      }
      if(staffIds(before)!==staffIds(after))return "New staff join only after the director approves. Use Staff → Add new employee.";
      if(changed(before,after).some(c=>c.a.basic!==c.b.basic||!same(c.a.pay,c.b.pay)))return "Salary changes need the director's approval.";
      const cc=ctCheck(after,MEM,next);if(cc)return cc;
      const cts=after.filter(t=>t.ct).map(t=>t.ct);
      if(new Set(cts).size!==cts.length)return "Each class can have only one class in-charge.";
      return null;
    }
    case "OFFICE":{
      if(!P&&tokens.has("hr"))return hrStaffCheck(before,after);
      if(roleChanged(before,after))return "Roles (class in-charge, duties, office role) are given by the admin. Ask the admin to change them.";
      if(staffIds(before)!==staffIds(after))return "New staff join only after the director approves. Use Staff → Add new employee.";
      if(changed(before,after).some(c=>c.a.basic!==c.b.basic||!same(c.a.pay,c.b.pay)))return "Salary changes need the director's approval.";
      return null;
    }
    case "CONCESSIONS":
      return changed(before,after).some(c=>c.a&&c.a.amount>DIR_LIMITS.concession)?"Concessions above ₹"+DIR_LIMITS.concession.toLocaleString("en-IN")+" need the director's approval.":null;
    case "EXPENSES":
      return added(before,after).some(x=>x&&x.amount>=DIR_LIMITS.expense)?"Expenses of ₹"+DIR_LIMITS.expense.toLocaleString("en-IN")+" or more need the director's approval.":null;
    case "PURCHASES":
      return changed(before,after).some(c=>c.a&&c.a.step===2&&(!c.b||c.b.step!==2)&&c.a.amount>DIR_LIMITS.purchase)?"Purchases above ₹"+DIR_LIMITS.purchase.toLocaleString("en-IN")+" need the director's approval.":null;
    case "LEAVE_HISTORY":
      return added(before,after).some(x=>x&&x.state==="Approved"&&x.days>DIR_LIMITS.leaveDays)?"Leave longer than "+DIR_LIMITS.leaveDays+" days needs the director's approval.":null;
    default:return null;
  }
}

/* ---------------- salary: support staff, attendance and pay lists ---------------- */
const allStaff=MEM=>[...(MEM.TEACHERS||[]),...(MEM.OFFICE||[]),...(MEM.WORKERS||[])];
/* has this person had a salary released? then pay changes need the director */
const paidBefore=(id,MEM)=>Object.values(MEM.PAYRUNS||{}).some(r=>r&&r.status==="released"&&(r.rows||[]).some(x=>x.id===id));
const WORKER_KINDS=["driver","attendant","ayah","gardener","cleaner","watchman","cook","helper","other"];
function workersGuard({before,after,MEM,bus,admin}){
  for(const c of changed(before,after)){
    if(!c.a)return "Staff can't be deleted. Mark them as left instead.";
    const x=c.a;
    if(!WORKER_KINDS.includes(x.kind))return "Choose what work "+(x.n||"they")+" do.";
    if(bus&&(!BUS_KINDS.includes(x.kind)||(c.b&&!BUS_KINDS.includes(c.b.kind))))return "The transport head adds and changes drivers and bus attendants only.";
    if(!String(x.n||"").trim())return "Every staff member needs a name.";
    const p=x.pay||{};if(!(+p.con>=0)||!(+(p.cash||0)>=0))return "Enter the pay as a number.";
    if(!c.b){
      if(!/^(?:EMP-\d{3,5}|\d{3,6})$/.test(String(x.id)))return "A staff ID is the employee code, e.g. 27001.";
      if([...MEM.TEACHERS,...MEM.OFFICE].some(y=>y.id===x.id)||after.filter(y=>y.id===x.id).length>1)return x.id+" is already used.";
      continue;
    }
    if(c.a.id!==c.b.id)return "A staff ID can't be changed.";
    if(!same(c.a.pay,c.b.pay)&&paidBefore(x.id,MEM))return "Pay changes need the director's approval once a salary has been paid.";
  }
  return null;
}
const SATT_CODES=["A","H","L"];
function sattGuard(after,MEM,busOnlyBefore){
  const ids=new Set(allStaff(MEM).map(s=>s.id)),bus=new Set((MEM.WORKERS||[]).filter(w=>BUS_KINDS.includes(w.kind)).map(w=>w.id));
  for(const [d,m] of Object.entries(after||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return "Attendance is kept by date.";
    for(const [id,c] of Object.entries(m||{})){if(!ids.has(id))return "Unknown staff "+id+".";if(!SATT_CODES.includes(c))return "Mark absent, half day or leave.";}
  }
  if(busOnlyBefore){/* the transport head marks drivers and attendants only */
    const keys=new Set([...Object.keys(busOnlyBefore||{}),...Object.keys(after||{})]);
    for(const d of keys){const b=busOnlyBefore[d]||{},a=after[d]||{};for(const id of new Set([...Object.keys(b),...Object.keys(a)]))if(b[id]!==a[id]&&!bus.has(id))return "The transport head marks attendance for drivers and bus attendants only.";}
  }
  return null;
}
function smonthGuard(after,MEM){
  const ids=new Set(allStaff(MEM).map(s=>s.id));
  for(const [ym,m] of Object.entries(after||{})){
    if(!/^\d{4}-\d{2}$/.test(ym))return "A month looks like 2026-11.";
    const dim=daysIn(ym);
    for(const [id,x] of Object.entries(m||{})){if(!ids.has(id))return "Unknown staff "+id+".";if(!(x&&+x.lop>=0&&+x.lop<=dim))return "Days of loss of pay must be between 0 and "+dim+".";}
  }
  return null;
}
/* pay lists: the admin (or HR, principal) prepares and sends a month; the accountant adds advances and deductions and releases it.
   Every figure is worked out again here from the inputs, so a browser can't send a wrong salary. */
/* salary plan: automation settings, advances with a monthly recovery, monthly deductions */
function payplanGuard(a,MEM){
  if(!a||typeof a!=="object")return "Salary plan missing.";
  const set=a.set||{};if(typeof set!=="object")return "Bad settings.";
  if(set.sendDay!=null&&!(Number.isInteger(+set.sendDay)&&+set.sendDay>=1&&+set.sendDay<=28))return "The sending day must be between 1 and 28.";
  const ids=new Set(allStaff(MEM).map(x=>x.id)),YM=/^\d{4}-\d{2}$/,seen=new Set();
  for(const x of a.adv||[]){if(!x||!ids.has(x.sid))return "Unknown staff in advances.";if(!(+x.amt>0&&+x.amt<=1e7))return "Give the advance amount.";if(!(+x.emi>0&&+x.emi<=+x.amt))return "The monthly recovery must be more than 0 and not more than the advance.";if(!YM.test(x.from||""))return "Give the month the advance is given.";if(seen.has(x.id))return "Duplicate entry.";seen.add(x.id);}
  for(const x of a.ded||[]){if(!x||!ids.has(x.sid))return "Unknown staff in deductions.";if(!(+x.amt>0&&+x.amt<=1e6))return "Give the deduction amount.";if(!YM.test(x.from||"")||(x.to&&(!YM.test(x.to)||x.to<x.from)))return "Check the months of the deduction.";if(!String(x.label||"").trim())return "Say what the deduction is for.";if(seen.has(x.id))return "Duplicate entry.";seen.add(x.id);}
  return null;
}
function payrunGuard({before,after,MEM,prep,acc}){
  const keys=new Set([...Object.keys(before||{}),...Object.keys(after||{})]);
  for(const ym of keys){
    const b=before[ym],a=after[ym];
    if(same(a,b))continue;
    if(!a)return "A pay list can't be deleted.";
    if(!/^\d{4}-\d{2}$/.test(ym)||a.ym!==ym)return "A pay list is kept by month.";
    const was=b?b.status:"none";
    if(was==="released"){
      /* only the accountant's "paid" note may change after release */
      const strip=x=>{const o={...x};delete o.paid;return o;};
      if(!same(strip(a),strip(b)))return "The salary for "+ym+" is already released and can't be changed.";
      if(!acc)return "Only the accountant marks the salary as paid.";
      const p=a.paid;
      if(p!=null&&!(p&&typeof p==="object"&&/^\d{4}-\d{2}-\d{2}$/.test(p.on||"")&&typeof p.mode==="string"&&p.mode.length<=30&&String(p.ref||"").length<=60))return "Give the date and how the salary was paid.";
      continue;
    }
    if(was==="approval")return "The salary for "+ym+" is with the director for approval.";
    const staff=new Map(allStaff(MEM).map(s=>[s.id,s]));
    const ids=new Set();
    for(const r of a.rows||[]){if(!staff.has(r.id))return "Unknown staff "+r.id+" in the pay list.";if(ids.has(r.id))return r.id+" is twice in the pay list.";ids.add(r.id);}
    a.days=daysIn(ym);
    if(["none","draft"].includes(was)||(was==="sent"&&acc)){
      /* the accountant works the month out, types advances and deductions, and sends it to the director (v48) */
      if(!prep)return "The accountant prepares the pay list.";
      if(!["draft","sent","approval"].includes(a.status))return "Send the salary to the director for approval; the director releases it.";
      if(a.paid!=null)return "The salary isn't released yet.";
      /* pay and loss of pay come from the staff records and the attendance register; advances and deductions as typed */
      a.rows=(a.rows||[]).map(r=>{const s=staff.get(r.id),p=payBase(s);
        return payRow({id:s.id,n:s.n,eno:s.eno||"",dept:p.dept||r.dept||"",kind:r.kind,pfNo:p.pfNo,esiNo:p.esiNo,con:p.con,cash:p.cash,epf:p.epf,esi:p.esi,lop:lopFor(s.id,ym,MEM.SATT,MEM.SATT_MONTH),days:a.days,
          oAdv:r.oAdv,nAdv:r.nAdv,lessAdv:r.lessAdv,ded1:r.ded1,ded2:r.ded2,other:r.other!=null?r.other:p.other,man:Array.isArray(r.man)?r.man.filter(k=>PAY_EDITS.includes(k)):[]});});
      if(a.status==="approval"){
        if(!a.rows.length)return "There is no one on the pay list.";
        const neg=a.rows.find(r=>r.net<0);if(neg)return neg.n+"'s net pay is below zero. Reduce the deductions first.";
      }
      continue;
    }
    if(was==="sent"){
      if(!acc)return "The pay list is with the accountant now.";
      if(!["sent","approval","draft"].includes(a.status))return "Send the salary to the director for approval, or back to the admin.";
      const old=new Map((b.rows||[]).map(r=>[r.id,r]));
      if(staffIds(a.rows)!==staffIds(b.rows))return "The accountant can't add or remove staff. Send it back to the admin.";
      a.rows=a.rows.map(r=>{const o=old.get(r.id);return payRow({...o,oAdv:r.oAdv,nAdv:r.nAdv,lessAdv:r.lessAdv,ded1:r.ded1,ded2:r.ded2,other:r.other});});
      continue;
    }
  }
  return null;
}

/* ---------------- the director: highest authority ----------------
   The director reads everything and gives the final decision on big
   requests: new employees, large concessions, purchases and expenses,
   long leave. The server itself applies what the director approves. */
const DIR_LIMITS={concession:5000,purchase:10000,expense:25000,leaveDays:5,bill:10000};
/* a fee structure sent to the director: every amount a number of rupees */
function checkPlan(p){
  if(!p||typeof p!=="object"||!p.levels||!p.board)return "The fee structure is incomplete.";
  const okN=v=>typeof v==="number"&&isFinite(v)&&v>=0&&v<=1000000;
  for(const lv of ["pre","primary","middle","secondary"]){const L=p.levels[lv];if(!L)return "The fee structure is incomplete.";for(const k of ["tuition","books","activity"])if(!okN(L[k]))return "Enter each fee as a number of rupees.";}
  if(!okN(p.transport)||!okN(p.admission)||!okN(p.board.CBSE)||!okN(p.board.Matric)||!okN(p.hostel||0))return "Enter each fee as a number of rupees.";
  if(!(p.sibling>=0&&p.sibling<=50))return "The sibling discount is a percent from 0 to 50.";
  return null;
}
const staffIds=l=>(l||[]).map(x=>x.id).sort().join(",");
function added(b,a){const bs=new Set((b||[]).map(x=>JSON.stringify(x)));return (a||[]).filter(x=>!bs.has(JSON.stringify(x)));}
function needsDirector(a,MEM,cur){
  if(!a||!a.type)return false;
  const d=a.data||{};
  if(a.type==="hire"||a.type==="expense"||a.type==="payroll"||a.type==="feeplan"||a.type==="bill")return true;
  if(a.type==="concession")return (+d.amount||0)>DIR_LIMITS.concession;
  if(a.type==="leave")return (+d.days||0)>DIR_LIMITS.leaveDays;
  if(a.type==="purchase"){const P=(cur?cur("PURCHASES"):MEM.PURCHASES)||[];const p=P.find(x=>x.id===d.pr);return (+(p?p.amount:d.amount)||0)>DIR_LIMITS.purchase;}
  return false;
}
const TASK_STATES=["open","doing","done"],TASK_PRIO=["high","normal","low"];
const billWithDirector=(cur,id)=>(cur("APPROVALS")||[]).some(x=>x.type==="bill"&&x.status!=="done"&&(x.data||{}).id===id);
function dirTaskGuard(before,after){
  if(!Array.isArray(after))return "Tasks missing.";
  const ids=new Set();
  for(const t of after){if(!t||!/^DT-[\w-]+$/.test(t.id||"")||ids.has(t.id))return "Bad task.";ids.add(t.id);
    if(!String(t.title||"").trim()||String(t.title).length>120)return "Give the task a short title.";
    if(String(t.detail||"").length>1500)return "The details are too long.";
    if(t.due&&!/^\d{4}-\d{2}-\d{2}$/.test(t.due))return "Pick a due date.";
    if(!TASK_PRIO.includes(t.prio)||!TASK_STATES.includes(t.status)||t.by!=="director")return "Bad task.";
    if(!Array.isArray(t.notes||[])||(t.notes||[]).some(x=>!x||!["principal","director"].includes(x.by)||String(x.text||"").length>500))return "Bad note.";}
  for(const b of before||[]){const a=after.find(x=>x.id===b.id);if(!a)continue;const bn=b.notes||[],an=a.notes||[];if(an.length<bn.length||!same(an.slice(0,bn.length),bn))return "Notes can only be added.";}
  return null;
}
function dirGuard(name,{ops,before,after}){
  if(name==="AUDIT"||name==="MSG_LOG")return onlyAppends(ops)?null:"Logs can only be added to.";
  if(name==="SEQ"){Object.keys(before).forEach(k=>{if(!(after[k]>=before[k]))after[k]=before[k];});return null;}
  if(name==="DIR_TASKS")return dirTaskGuard(before,after);
  /* v98: the director sends circulars of their own. Only new ones, marked as the director's; never edits or removes anyone's. */
  if(name==="NOTICES"){for(const c of changed(before,after)){if(c.b)return "The director can only send new circulars.";if(!c.a||c.a.kind!=="director"||c.a.byRole!=="Director")return "A circular from the director's login must be marked as the director's.";}return null;}
  /* v105: the director keeps their own signature (SIGNS.director, dAt, dBy) and nothing else in SIGNS */
  if(name==="SIGNS"){const keys=new Set([...Object.keys(before||{}),...Object.keys(after||{})]);
    for(const k of keys)if(!["director","dAt","dBy"].includes(k)&&JSON.stringify((before||{})[k])!==JSON.stringify((after||{})[k]))return "The director changes only their own signature.";
    const v=String((after||{}).director||"");if(v&&(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(v)||v.length>400000))return "The signature must be a PNG or JPEG picture under 300 KB.";return null;}
  if(name!=="APPROVALS")return "The director's login reads records and decides approvals. It does not change records.";
  const strip=x=>{const o={...x};["status","result","doneBy","step","back","decidedAt","doneAt","remark","log"].forEach(k=>delete o[k]);return JSON.stringify(o);};
  for(const c of changed(before,after)){
    if(!c.a||!c.b)return "The director can only decide requests.";
    /* the decision log may only grow */
    {const lb=c.b.log||[],la=c.a.log||[];if(la.length<lb.length||JSON.stringify(la.slice(0,lb.length))!==JSON.stringify(lb))return "The decision log can only be added to.";}
    if(c.b.status==="done"||c.b.chain[c.b.step]!=="director")return "This request is not waiting for the director.";
    if(strip(c.a)!==strip(c.b))return "Only the decision can be changed.";
    const approved=c.a.status==="done"&&c.a.result==="Approved"&&c.a.step===c.b.chain.length;
    const rejected=c.a.status==="done"&&c.a.result==="Rejected"&&c.a.step===c.b.step;
    const back=c.a.status!=="done"&&c.a.step<c.b.step&&c.a.back&&String(c.a.back.note||"").trim();
    if(!approved&&!rejected&&!back)return "Approve, reject or send back with a note.";
  }
  return null;
}

/* ---------------- what the server does after a change ---------------- */
function nameOf(MEM,id){if(id==="director")return "Director";const s=[...MEM.TEACHERS,...MEM.OFFICE].find(x=>x.id===id);return s?s.n:id;}
function emailOf(MEM,id){const s=[...MEM.TEACHERS,...MEM.OFFICE].find(x=>x.id===id);return s&&s.email||"";}
function afterWrite({sess,before,MEM,now,changed:names}){
  const extra=new Set();
  /* a new section gets its board, an empty timetable and empty registers; a new exam gets empty mark sheets */
  if(names.includes("SECTIONS")||names.includes("EXAMS")||names.includes("STUDENTS")){
    for(const x of (MEM.SECTIONS||{}).added||[]){const c=x.id,g=c.split("-")[0];
      if(!MEM.BOARDS[c]){MEM.BOARDS[c]=x.board;extra.add("BOARDS");}
      const sis=Object.keys(MEM.GRID||{}).find(k=>k.split("-")[0]===g)||Object.keys(MEM.GRID||{})[0];
      if(MEM.GRID&&!MEM.GRID[c]&&sis){const o={};Object.entries(MEM.GRID[sis]).forEach(([d,ps])=>{o[d]={};Object.keys(ps||{}).forEach(p=>{o[d][p]={sub:"Free",t:null};});});MEM.GRID[c]=o;extra.add("GRID");}
      ["TODAY_REG","TODAY_REG_AN"].forEach(n=>{if(MEM[n]&&!MEM[n][c]){MEM[n][c]={marked:false,marks:{}};extra.add(n);}});}
    for(const E of MEM.EXAMS||[]){
      if(MEM.LOCK&&!MEM.LOCK[E.id]){MEM.LOCK[E.id]={};extra.add("LOCK");}
      for(const st of MEM.STUDENTS||[]){const m=MEM.MARKS[st.id]||(MEM.MARKS[st.id]={});if(!m[E.id]){m[E.id]={};extra.add("MARKS");}}}
  }
  const principal=MEM.OFFICE.find(o=>o.okey==="principal");
  const actor=nameOf(MEM,sess.uid);
  const mail=(to,subject,body)=>{
    const seq=MEM.SEQ;seq.GEN=(seq.GEN||1)+1;
    MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to,toName:nameOf(MEM,to),addr:emailOf(MEM,to),subject,body,at:now(),from:actor,status:MEM.MAIL_SETUP&&MEM.MAIL_SETUP.configured?"Ready to send":"In outbox · mail account not set up"});
    extra.add("EMAILS");extra.add("SEQ");
  };
  /* v83: board exam results sent by the exam work: an email to the family (when the school has their address) */
  if(names.includes("PROMO")&&before.PROMO){const was=(before.PROMO&&before.PROMO.board)||{};
    Object.entries((MEM.PROMO&&MEM.PROMO.board)||{}).forEach(([id,b])=>{if(!b||!b.sent||(was[id]&&was[id].sent))return;
      const st=(MEM.STUDENTS||[]).find(x=>x.id===id);if(!st)return;const addr=b.email||st.email||"";if(!addr)return;
      const g=String(st.cls).split("-")[0],subs=Object.entries(b.subs||{}).map(([k,v])=>"  "+k+": "+v).join("\n");
      const seq=MEM.SEQ;seq.GEN=(seq.GEN||1)+1;
      MEM.EMAILS.unshift({id:"EM-"+seq.GEN,to:id,toName:"Parent of "+st.name,addr,subject:`Class ${g} board exam result · ${st.name}`,
        body:`Dear parent,\n\nThe Class ${g} board exam result of ${st.name} (${id}${b.reg?", register no. "+b.reg:""}):\n\n${subs?subs+"\n\n":""}Total: ${b.total!=null?b.total+" / "+(b.max||""):"—"}\nResult: ${b.res==="Pass"?"PASS":"NOT PASSED"}\n\nYou can also see it in the parent login under Results.\n\nVidyaa Vikas Educational Institution`,
        at:now(),from:actor,status:MEM.MAIL_SETUP&&MEM.MAIL_SETUP.configured?"Ready to send":"In outbox · mail account not set up"});
      extra.add("EMAILS");extra.add("SEQ");});}
  /* v50: bills over the limit go to the director by themselves */
  ["TBILLS","SBILLS"].forEach(k=>{if(!names.includes(k))return;
    (MEM[k]||[]).forEach(bl=>{if(bl.status!=="pending"||bl.dirOk||!(+bl.amount>DIR_LIMITS.bill))return;
      if(MEM.APPROVALS.some(x=>x.type==="bill"&&x.status!=="done"&&(x.data||{}).id===bl.id))return;
      const seq=MEM.SEQ;seq.AP=(seq.AP||300)+1;const id="AP-"+(seq.AP-1);
      const what=k==="TBILLS"?`${bl.type||"Transport"} · ${bl.bus}`:`Sports items · ${bl.vendor||""}`;
      MEM.APPROVALS.unshift({id,type:"bill",title:`Bill ${bl.id} · ${what} · ₹${(+bl.amount).toLocaleString("en-IN")}`,by:bl.by,chain:["director"],step:0,sla:"2 working days",raised:"Today "+String(now()).slice(-5),auto:true,data:{kind:k,id:bl.id,amount:+bl.amount,what,note:String(bl.note||"").slice(0,300)}});
      extra.add("APPROVALS");extra.add("SEQ");});});
  /* v50: a bill that is paid or rejected before the director decides closes its request */
  ["TBILLS","SBILLS"].forEach(k=>{if(!names.includes(k))return;
    (MEM.APPROVALS||[]).forEach(x=>{if(x.type!=="bill"||x.status==="done"||(x.data||{}).kind!==k)return;const bl=(MEM[k]||[]).find(y=>y.id===x.data.id);
      if(bl&&bl.status!=="pending"){x.status="done";x.result="Rejected";x.doneBy="ERP";x.back={note:"Bill was "+bl.status+" before a decision",at:String(now())};extra.add("APPROVALS");}});});
  /* v50: the principal hears about new work from the director */
  if(names.includes("DIR_TASKS")&&principal){const old=new Set((before.DIR_TASKS||[]).map(t=>t.id));
    (MEM.DIR_TASKS||[]).filter(t=>!old.has(t.id)).forEach(t=>mail(principal.id,"New task from the director: "+t.title,`${t.title}${t.due?"\nDue: "+t.due:""}\n\n${t.detail||""}\n\nOpen Tasks in the ERP to update it.`));}
  if(names.includes("QPAPERS")){
    changed(before.QPAPERS,MEM.QPAPERS).forEach(c=>{
      const a=c.a,b=c.b||{};if(!a||a.status===b.status)return;
      const [cls,sub]=c.id.split("|");
      /* v59: final papers go to the HR office, which downloads and prints them */
      if(a.status==="forwarded")(MEM.OFFICE||[]).filter(o=>o.okey==="hr").forEach(h=>mail(h.id,`Final question paper: ${clsName(cls)} ${sub} (${a.exam})`,`${nameOf(MEM,a.by)} has forwarded the final ${String(a.exam||"").toLowerCase()} paper for ${clsName(cls)} ${sub}. Open Question papers in the ERP to download or print it.`));
      if(a.status==="approved")mail(a.by,`Approved: ${clsName(cls)} ${sub} question paper`,`The principal approved your ${a.exam.toLowerCase()} paper for ${clsName(cls)} ${sub}.${a.comments?" Comments: "+a.comments:""} You can now download it.`);
      if(a.status==="returned")mail(a.by,`Returned with comments: ${clsName(cls)} ${sub} question paper`,`The principal returned your ${a.exam.toLowerCase()} paper for ${clsName(cls)} ${sub}. Comments: ${a.comments||"(none)"}`);
    });
  }
  /* v60: meetings notify the staff invited; data requests go to HR and back to the principal */
  if(names.includes("MEETINGS")){const was=new Map((before.MEETINGS||[]).map(m=>[m.id,m]));
    (MEM.MEETINGS||[]).forEach(m=>{const b=was.get(m.id);if(m.kind!=="staff")return;
      const changedKey=!b||b.date!==m.date||b.from!==m.from||b.venue!==m.venue||b.status!==m.status;if(!changedKey)return;
      const T=MEM.TEACHERS||[],O=(MEM.OFFICE||[]).filter(o=>!["admin","principal"].includes(o.okey)),A=m.aud||[];
      const ids=new Set();if(A.includes("all")){T.forEach(t=>ids.add(t.id));O.forEach(o=>ids.add(o.id));}
      if(A.includes("faculty"))T.forEach(t=>ids.add(t.id));if(A.includes("office"))O.forEach(o=>ids.add(o.id));if(A.includes("ct"))T.filter(t=>t.ct).forEach(t=>ids.add(t.id));
      (m.staff||[]).forEach(id=>ids.add(id));
      const when=m.date+" "+m.from+(m.to?"–"+m.to:"")+(m.venue?" · "+m.venue:"");
      const subj=m.status==="cancelled"?"Cancelled: "+m.title:b?"Changed: "+m.title+" ("+when+")":"Staff meeting: "+m.title+" ("+when+")";
      ids.forEach(id=>mail(id,subj,(m.status==="cancelled"?"This meeting is cancelled.\n\n":"")+m.title+"\nWhen: "+when+(m.instr?"\n\n"+m.instr:"")+"\n\nSee Circulars in the ERP."));});}
  if(names.includes("DATAREQ")){const was=new Map((before.DATAREQ||[]).map(r=>[r.id,r]));
    (MEM.DATAREQ||[]).forEach(r=>{const b=was.get(r.id);
      if(!b)(MEM.OFFICE||[]).filter(o=>o.okey==="hr").forEach(h=>mail(h.id,"Data request from the principal: "+r.title,r.title+(r.detail?"\n\n"+r.detail:"")+(r.due?"\n\nNeeded by "+r.due:"")+"\n\nOpen Data requests in the ERP to send it."));
      else if(r.status==="submitted"&&b.status!=="submitted"&&principal)mail(principal.id,"Data ready: "+r.title,"The HR office has sent the data you asked for. Open Data requests in the ERP to see it.");
      else if(r.status==="working"&&b.status==="submitted")(MEM.OFFICE||[]).filter(o=>o.okey==="hr").forEach(h=>mail(h.id,"Asked again: "+r.title,"The principal needs more on this request."+(r.note?"\n\n"+r.note:"")));});}
  /* v59: promoted students wait for the new class in-charge to accept them */
  if(names.includes("STUDENTS")){const was=new Map((before.STUDENTS||[]).map(s=>[s.id,s])),per={};
    (MEM.STUDENTS||[]).forEach(s=>{if(s.inc&&!(was.get(s.id)||{}).inc)(per[s.cls]=per[s.cls]||[]).push(s.name);});
    Object.entries(per).forEach(([c,l])=>{const t=(MEM.TEACHERS||[]).find(x=>x.ct===c);if(t)mail(t.id,`${l.length} promoted student${l.length>1?"s":""} waiting for you: ${clsName(c)}`,`These students were promoted to ${clsName(c)} and are waiting for you to accept them:\n\n${l.join("\n")}\n\nOpen My class in the ERP to read each one's summary from last year and accept them.`);});}
  /* results: parents receive marks only for published exams, so send the marks again when that changes */
  if(names.includes("PUBLISHED")){
    extra.add("MARKS");
    const b=before.PUBLISHED||{},nw=Object.keys(MEM.PUBLISHED||{}).filter(k=>!!MEM.PUBLISHED[k]!==!!b[k]);
    const exName=id=>((MEM.EXAMS||[]).find(e=>e.id===id)||{}).name||id;
    if(sess.role!=="principal")nw.forEach(k=>mail(principal.id,(MEM.PUBLISHED[k]?"Results published: ":"Results withdrawn: ")+exName(k),actor+(MEM.PUBLISHED[k]?" published the ":" withdrew the ")+exName(k)+" results "+(MEM.PUBLISHED[k]?"to parents and students.":"from the parent and student app.")));
  }
  if(names.includes("EXAM_TT")){
    changed(before.EXAM_TT,MEM.EXAM_TT).forEach(c=>{
      const a=c.a,b=c.b||{};if(!a||a.status===b.status)return;
      if(a.status==="sent")mail(principal.id,`Exam timetable sent for approval: ${a.exam}`,`${nameOf(MEM,a.by)} has sent the ${a.exam} timetable (${(a.rows||[]).length} papers). Open Exams → Exam timetable to approve or return it.`);
      if(a.status==="approved"||a.status==="returned")mail(a.by,`Exam timetable ${a.status}: ${a.exam}`,`The principal ${a.status} the ${a.exam} timetable.${a.comments?" Comments: "+a.comments:""}`);
    });
  }
  if(sess.okey==="admin"&&(names.includes("TEACHERS")||names.includes("OFFICE"))){
    const R={front:"Reception",accounts:"Accountant",exam:"Exam work",hr:"HR",librarian:"Librarian",transport:"Transport head",gate:"Gate security",nurse:"Nurse",stores:"Stores"};
    const lines=[];
    ["TEACHERS","OFFICE"].forEach(n=>changed(before[n]||[],MEM[n]||[]).forEach(c=>{
      if(!c.a)return;
      if(!c.b)lines.push(`Added ${c.a.n} (${c.a.id}) as ${n==="TEACHERS"?"faculty"+((c.a.subs||[]).length?", "+c.a.subs.join(", "):""):R[c.a.okey]||c.a.okey}${c.a.ct?", class in-charge "+c.a.ct:""}.`);
      else{const d=[];if(c.a.okey!==c.b.okey)d.push("role "+(R[c.b.okey]||c.b.okey)+" → "+(R[c.a.okey]||c.a.okey));if(c.a.ct!==c.b.ct)d.push("class in-charge "+(c.b.ct||"none")+" → "+(c.a.ct||"none"));
        if(JSON.stringify(c.a.subs)!==JSON.stringify(c.b.subs))d.push("subjects "+(c.a.subs||[]).join(", "));if(JSON.stringify(c.a.duties)!==JSON.stringify(c.b.duties))d.push("duties changed");if((c.a.board||"")!==(c.b.board||""))d.push("board "+({CBSE:"CBSE",Matric:"State Board",both:"both boards"}[c.a.board]||c.a.board));if(d.length)lines.push(`${c.a.n} (${c.a.id}): ${d.join("; ")}.`);}
    }));
    if(lines.length){const body=actor+" (admin) made these staff changes:\n"+lines.join("\n");mail("director","Staff changes by the admin",body);if(principal)mail(principal.id,"Staff changes by the admin",body);}
  }
  if(sess.okey==="admin"&&names.includes("ASSIGN")){
    const PE="Physical Education",G=MEM.GRID||{};
    const busy=(t,d,p,cls)=>Object.keys(G).some(o=>o!==cls&&G[o][d]&&G[o][d][p]&&G[o][d][p].t===t);
    Object.keys(MEM.ASSIGN).forEach(k=>{if((before.ASSIGN||{})[k]===MEM.ASSIGN[k])return;const [cls,sub]=k.split("|"),t=MEM.ASSIGN[k];
      Object.entries(G[cls]||{}).forEach(([d,day])=>Object.entries(day).forEach(([p,cell])=>{if(!cell)return;
        if(sub===PE&&cell.sub==="Games"){cell.t=busy(t,d,p,cls)?null:t;}
        else if(cell.sub===sub&&!cell.extra)cell.t=t;}));});
    (MEM.TEACHERS||[]).forEach(t=>{t.sec=[...new Set(Object.entries(MEM.ASSIGN).filter(([,v])=>v===t.id).map(([k])=>k.split("|")[0]))].sort();});
    extra.add("GRID");extra.add("TEACHERS");
  }
  if(names.includes("PAYRUNS")){
    const mon=ym=>{const [y,m]=ym.split("-").map(Number);return ["January","February","March","April","May","June","July","August","September","October","November","December"][m-1]+" "+y;};
    const accs=MEM.OFFICE.filter(o=>o.okey==="accounts");
    Object.keys(MEM.PAYRUNS||{}).forEach(ym=>{const a=MEM.PAYRUNS[ym],b=(before.PAYRUNS||{})[ym]||{};if(!a||a.status===b.status)return;
      const net=(a.rows||[]).reduce((n,r)=>n+(r.net||0),0);
      if(a.status==="sent")accs.forEach(o=>mail(o.id,"Salary for "+mon(ym)+" is ready to check",`${actor} sent the pay list for ${mon(ym)}: ${(a.rows||[]).length} staff, net pay ₹${net.toLocaleString("en-IN")}. Open Salary in the ERP, add advances and deductions, then release the salary slips.`));
      if(a.status==="draft"&&b.status==="sent"&&a.by)mail(a.by,"Pay list for "+mon(ym)+" sent back",`${actor} sent the pay list for ${mon(ym)} back.${a.note?" Note: "+a.note:""}`);
      if(a.status==="released"){
        (a.rows||[]).forEach(r=>{const s=[...MEM.TEACHERS,...MEM.OFFICE].find(x=>x.id===r.id);if(s&&s.email)mail(s.id,"Your salary slip for "+mon(ym),`Dear ${s.n},\n\nYour salary for ${mon(ym)} is released. Net pay: ₹${(r.net||0).toLocaleString("en-IN")} (gross ₹${(r.gross||0).toLocaleString("en-IN")}, deductions ₹${(r.total||0).toLocaleString("en-IN")}).\n\nLog in to the school ERP and open Salary slips to download the slip.`);});
        if(principal)mail(principal.id,"Salary released for "+mon(ym),`${actor} released the salary for ${mon(ym)}: ${(a.rows||[]).length} staff, net pay ₹${net.toLocaleString("en-IN")}.`);
      }
    });
  }
  if(names.includes("TBILLS")){
    const accs=MEM.OFFICE.filter(o=>o.okey==="accounts");
    changed(before.TBILLS||[],MEM.TBILLS||[]).forEach(c=>{const a=c.a;if(!a)return;
      if(!c.b&&a.status==="pending")accs.forEach(o=>mail(o.id,`Transport bill ${a.id}: ${a.type} ₹${(+a.amount).toLocaleString("en-IN")}`,`${actor} raised a ${a.type.toLowerCase()} bill of ₹${(+a.amount).toLocaleString("en-IN")} for ${a.bus}${a.note?" ("+a.note+")":""}. Open Transport accounts → Bill requests to pay or reject it.`));
      else if(c.b&&c.b.status==="pending"&&a.status!=="pending"&&a.by)mail(a.by,`Bill ${a.id} ${a.status}`,`${actor} ${a.status==="paid"?"paid":"rejected"} your ${a.type.toLowerCase()} bill of ₹${(+a.amount).toLocaleString("en-IN")} for ${a.bus}.${a.reason?" Reason: "+a.reason:""}${a.voucher?" Voucher "+a.voucher+".":""}`);
    });
  }
  if(names.includes("SBILLS")){
    const accs=MEM.OFFICE.filter(o=>o.okey==="accounts");
    changed(before.SBILLS||[],MEM.SBILLS||[]).forEach(c=>{const a=c.a;if(!a)return;const amt="₹"+(+a.amount).toLocaleString("en-IN");
      if(!c.b)accs.forEach(o=>mail(o.id,`Sports bill ${a.id}: ${a.vendor} ${amt}`,`${actor} sent a sports bill of ${amt} from ${a.vendor} (${(a.lines||[]).map(l=>l.name+" × "+l.qty).join(", ")}). Open Bill requests to pay or reject it.`));
      else if(c.b.status==="pending"&&a.status!=="pending"&&a.by)mail(a.by,`Sports bill ${a.id} ${a.status}`,`${actor} ${a.status==="paid"?"paid":"rejected"} your sports bill of ${amt} from ${a.vendor}.${a.reason?" Reason: "+a.reason:""}`);});
  }
  if(names.includes("FEE_PLAN")&&sess.role!=="principal"){
    const to=[principal,...MEM.OFFICE.filter(o=>o.okey==="accounts"&&o.id!==sess.uid),...MEM.OFFICE.filter(o=>o.okey==="front")].filter(Boolean);
    to.forEach(o=>mail(o.id,"Fee structure changed",`${actor} changed the fee structure. Open Fee structure to see the new amounts.`));
  }
  if(names.includes("WORK_HANDOVERS")){
    changed(before.WORK_HANDOVERS,MEM.WORK_HANDOVERS).forEach(c=>{
      const a=c.a,b=c.b||{};if(!a||a.status===b.status||a.status!=="approved")return;
      MEM.ASSIGN[a.cls+"|"+a.sub]=a.to;extra.add("ASSIGN");
      Object.values(MEM.GRID[a.cls]||{}).forEach(day=>Object.values(day).forEach(cell=>{if(cell&&cell.sub===a.sub)cell.t=a.to;}));extra.add("GRID");
      MEM.MSG_LOG.unshift({at:now().split(" ").pop(),to:nameOf(MEM,a.to),text:`Work handover approved: ${clsName(a.cls)} ${a.sub} from ${nameOf(MEM,a.from)}. Previous work is in your day schedule.`,ch:"App",kind:"handover"});extra.add("MSG_LOG");
    });
  }
  if(names.includes("APPROVALS")){
    changed(before.APPROVALS,MEM.APPROVALS).forEach(c=>{
      const a=c.a,b=c.b;if(!a)return;
      if(a.type==="ecact"&&principal){
        if(!b)mail(principal.id,"Exam work request: "+a.title,`${actor} asks for your approval: ${a.title}. ${(a.data||{}).what||""} Open Approvals in the ERP to approve or reject it.`);
        else if(a.status==="done"&&b.status!=="done"&&a.by)mail(a.by,`${a.result==="Approved"?"Approved":"Rejected"} by the principal: ${a.title}`,`The principal ${a.result==="Approved"?"approved":"rejected"} ${a.title} (${a.id}).${a.result==="Approved"?" It is done.":""}`);
      }
      const atDir=x=>x&&x.status!=="done"&&x.chain[x.step]==="director";
      if(atDir(a)&&!atDir(b)){
        mail("director",`Waiting for your approval: ${a.title}`,`${a.title} (${a.id}) has been accepted by ${a.chain.slice(0,a.step).map(k=>ROLE_TITLE[k]||k).join(", ")||actor} and needs your final decision. Open Approvals in the director's login.`);
        MEM.MSG_LOG.unshift({at:now().split(" ").pop(),to:"Director",text:"Waiting for your approval: "+a.title,ch:"App",kind:"approval"});extra.add("MSG_LOG");
      }
      if(!atDir(b)||sess.role!=="director")return;
      const d=a.data||{},who=a.by&&a.by!=="parent"?a.by:null;
      if(a.status==="done"&&a.result==="Approved"){
        if(a.type==="hire"&&d.short){/* v66: the principal's short request; the admin fills the rest, the ID and the password */
          const it=MEM.APPROVALS.find(x=>x.id===a.id);it.data={...it.data,setup:"admin"};extra.add("APPROVALS");
          MEM.OFFICE.filter(o=>o.okey==="admin").forEach(o=>mail(o.id,"New faculty approved: "+String(d.n||""),`The director approved ${d.n} (${d.qual||"—"}). Open the admin login to add their details, employee ID and password.`));
        }
        else if(a.type==="hire"){
          const nums=[...MEM.TEACHERS,...MEM.OFFICE,...(MEM.WORKERS||[])].map(s=>+String(s.id).split("-")[1]||0).filter(n=>n<1000);
          const id="EMP-"+String(Math.max(0,...nums)+1).padStart(3,"0");
          const base={id,n:String(d.n||"New employee"),qual:String(d.qual||"—"),joined:String(d.joined||"—"),basic:+d.basic||0,police:"Pending",phone:String(d.phone||""),email:String(d.email||"")};
          if(d.kind==="office")MEM.OFFICE.push({...base,okey:String(d.okey||"front")});
          else MEM.TEACHERS.push({...base,subs:(d.subs||[]).map(String),exp:+d.exp||0,tet:String(d.tet||"—"),tetTill:String(d.tetTill||"—"),train:0,duties:{tt:false,et:false,obs:false}});
          MEM.LEAVE_BAL[id]={CL:12,SL:12,EL:0};
          const it=MEM.APPROVALS.find(x=>x.id===a.id);it.data={...it.data,empId:id};
          ["TEACHERS","OFFICE","LEAVE_BAL","APPROVALS"].forEach(n=>extra.add(n));
        }
        if(a.type==="bill"){const bl=(MEM[d.kind]||[]).find(x=>x.id===d.id);if(bl&&bl.status==="pending"){bl.dirOk=true;extra.add(d.kind);
          MEM.OFFICE.filter(o=>o.okey==="accounts").forEach(o=>mail(o.id,"Director approved bill "+d.id,`The director approved bill ${d.id} (₹${(+bl.amount).toLocaleString("en-IN")}). You can pay it now.`));}}
        if(a.type==="concession"){MEM.CONCESSIONS[d.sid]={amount:+d.amount,reason:d.reason};extra.add("CONCESSIONS");}
        if(a.type==="purchase"){const p=MEM.PURCHASES.find(x=>x.id===d.pr);if(p){p.step=2;extra.add("PURCHASES");}}
        if(a.type==="expense"){MEM.EXPENSES.unshift({date:"Today",head:d.head,vendor:d.vendor||"—",amount:+d.amount,mode:"Bank transfer"});extra.add("EXPENSES");}
        if(a.type==="payroll"){const r=(MEM.PAYRUNS||{})[d.ym];
          if(r&&r.status==="approval"){r.status="released";r.relAt=now();r.relBy="Director";extra.add("PAYRUNS");
            const mon=ym=>{const [y,m]=ym.split("-").map(Number);return ["January","February","March","April","May","June","July","August","September","October","November","December"][m-1]+" "+y;};
            (r.rows||[]).forEach(x=>{const s=[...MEM.TEACHERS,...MEM.OFFICE].find(y=>y.id===x.id);if(s&&s.email)mail(s.id,"Your salary slip for "+mon(d.ym),`Dear ${s.n},\n\nYour salary for ${mon(d.ym)} is released. Net pay: ₹${(x.net||0).toLocaleString("en-IN")}. You can download the slip from the ERP (My salary slip).`);});
            MEM.OFFICE.filter(o=>o.okey==="accounts").forEach(o=>mail(o.id,"Director approved the salary for "+mon(d.ym),`The director approved the salary for ${mon(d.ym)}. The slips are released to staff.`));}}
        if(a.type==="feeplan"&&!checkPlan(d.plan)){const p=d.plan;
          MEM.FEE_PLAN={...(MEM.FEE_PLAN||{}),levels:p.levels,board:p.board,transport:p.transport,hostel:p.hostel||0,sibling:p.sibling,admission:p.admission,by:"Director (asked by "+(nameOf(MEM,a.by)||a.by)+")",at:now()};extra.add("FEE_PLAN");}
        if(a.type==="leave"){MEM.LEAVE_HISTORY.unshift({...d,state:"Approved"});const lb=MEM.LEAVE_BAL[d.staff];if(lb)lb[d.type]=Math.max(0,(lb[d.type]||0)-(+d.days||0));extra.add("LEAVE_HISTORY");extra.add("LEAVE_BAL");}
      }else if(a.status==="done"){
        if(a.type==="leave"){MEM.LEAVE_HISTORY.unshift({...d,state:"Rejected"});extra.add("LEAVE_HISTORY");}
        if(a.type==="purchase"){const p=MEM.PURCHASES.find(x=>x.id===d.pr);if(p){p.step=-1;extra.add("PURCHASES");}}
        if(a.type==="bill"){const bl=(MEM[d.kind]||[]).find(x=>x.id===d.id);if(bl&&bl.status==="pending"){bl.status="rejected";bl.reason="Director: "+((a.back&&a.back.note)||"not approved");bl.decidedBy="Director";extra.add(d.kind);}}
        if(a.type==="payroll"){const r=(MEM.PAYRUNS||{})[d.ym];if(r&&r.status==="approval"){r.status="sent";r.note="Director: "+((a.back&&a.back.note)||"not approved");extra.add("PAYRUNS");}}
      }
      const verdict=a.status==="done"?(a.result==="Approved"?"approved":"rejected"):"sent back with a note";
      const note=a.back&&a.status!=="done"?" Note: "+a.back.note:"";
      if(principal)mail(principal.id,`Director ${verdict}: ${a.title}`,`The director ${verdict} ${a.title} (${a.id}).${note}${a.type==="hire"&&a.result==="Approved"?" Employee ID: "+((MEM.APPROVALS.find(x=>x.id===a.id)||{}).data||{}).empId+".":""}`);
      if(who&&who!==(principal&&principal.id))mail(who,`Your request was ${verdict} by the director: ${a.title}`,`${a.title} (${a.id}) was ${verdict} by the director.${note}`);
    });
  }
  return [...extra];
}
const ROLE_TITLE={principal:"the principal",accounts:"the accountant",hr:"HR",stores:"the stores head",front:"Reception",exam:"the exam coordinator",teacher:"the class in-charge"};

/* v99: a bill written as item rows must add up to its amount */
function billLinesBad(a){if(a.lines==null)return null;const L=a.lines;
  if(!Array.isArray(L)||!L.length||L.length>30)return "A written bill needs 1 to 30 items.";
  for(const l of L){if(!l||typeof l.item!=="string"||!l.item.trim()||l.item.length>80||!(+l.qty>0)||!(+l.rate>=0))return "Every item needs a name, quantity and rate.";}
  const t=Math.round(L.reduce((s,l)=>s+(+l.qty)*(+l.rate),0));if(Math.abs(t-(+a.amount))>1)return "The bill total doesn't match its items.";
  for(const k of ["vendor","billNo","note"])if(a[k]!=null&&(typeof a[k]!=="string"||a[k].length>160))return "The bill details are too long.";
  return null;}
module.exports={winForFamily,redact,guard,afterWrite,roleTokens,changed,needsDirector,DIR_LIMITS};
