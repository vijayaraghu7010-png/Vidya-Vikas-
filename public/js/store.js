"use strict";
/* =====================================================================
   Store: which records are saved on the server, and the small diff /
   patch engine used to keep the browser and the server in step.
   The same file runs in the browser and inside the server (node:vm), so
   it must not touch the DOM at load time.
   ===================================================================== */

/* Every saved record, by name. get() returns plain JSON, set() writes it
   back in place so that existing object references stay valid. */
const STORE_REF={
  TEACHERS:()=>TEACHERS,OFFICE:()=>OFFICE,STUDENTS:()=>STUDENTS,BOARDS:()=>BOARDS,
  GRID:()=>GRID,ASSIGN:()=>ASSIGN,STAFF_TODAY:()=>STAFF_TODAY,SUBS:()=>SUBS,
  TODAY_REG:()=>TODAY_REG,TODAY_REG_AN:()=>TODAY_REG_AN,ATT_LOG:()=>ATT_LOG,
  HOMEWORK:()=>HOMEWORK,DIARY:()=>DIARY,SYLLABUS:()=>SYLLABUS,EXAMS:()=>EXAMS,MARKS:()=>MARKS,LOCK:()=>LOCK,
  REMARKS:()=>REMARKS,PUBLISHED:()=>PUBLISHED,CONCESSIONS:()=>CONCESSIONS,PAYMENTS:()=>PAYMENTS,PREV_DUES:()=>PREV_DUES,
  REMINDERS:()=>REMINDERS,AUTOPAY:()=>AUTOPAY,EXPENSES:()=>EXPENSES,FUNNEL:()=>FUNNEL,SEATS:()=>SEATS,
  ENQUIRIES:()=>ENQUIRIES,APPLICATIONS:()=>APPLICATIONS,CERT_SEQ:()=>CERT_SEQ,CERTS:()=>CERTS,TC_REQ:()=>TC_REQ,
  NOTICES:()=>NOTICES,READ_BY:()=>READ_BY,AUTO_RULES:()=>AUTO_RULES,MSG_LOG:()=>MSG_LOG,EVENTS:()=>EVENTS,
  CONSENT:()=>CONSENT,PTM:()=>PTM,PTM_MEET:()=>PTM_MEET,PTM_ATT:()=>PTM_ATT,QEXAMS:()=>QEXAMS,MEETINGS:()=>MEETINGS,DATAREQ:()=>DATAREQ,CHATS:()=>CHATS,ROUTES:()=>ROUTES,BOARDED:()=>BOARDED,
  VISITORS:()=>VISITORS,EARLY:()=>EARLY,HANDOVERS:()=>HANDOVERS,HEALTH:()=>HEALTH,INCIDENTS:()=>INCIDENTS,
  COUNSEL:()=>COUNSEL,LEAVE_BAL:()=>LEAVE_BAL,LEAVE_HISTORY:()=>LEAVE_HISTORY,ROSTER:()=>ROSTER,BOOKS:()=>BOOKS,
  ISSUES:()=>ISSUES,STOCK:()=>STOCK,PURCHASES:()=>PURCHASES,TICKETS:()=>TICKETS,BOOKINGS:()=>BOOKINGS,
  HOSTEL:()=>HOSTEL,APPROVALS:()=>APPROVALS,AUDIT:()=>AUDIT,MODULES:()=>MODULES,CHECKLIST:()=>CHECKLIST,
  ASSEMBLY:()=>ASSEMBLY,CAL:()=>CAL,QP:()=>QP,QPAPERS:()=>QPAPERS,EXAM_TT:()=>EXAM_TT,WORK_HANDOVERS:()=>WORK_HANDOVERS,
  OTHER_WORKS:()=>OTHER_WORKS,LESSON_PLANS:()=>LESSON_PLANS,PREV_PAPERS:()=>PREV_PAPERS,HALLS:()=>HALLS,HALL_ALLOC:()=>HALL_ALLOC,ACHIEVE:()=>ACHIEVE,FEEDBACK:()=>FEEDBACK,ASSESS:()=>ASSESS,SECTIONS:()=>SECTIONS,PROMO:()=>PROMO,ADM_REQ:()=>ADM_REQ,ALUMNI:()=>ALUMNI,WINS:()=>WINS,CHEERS:()=>CHEERS,OD_FORMS:()=>OD_FORMS,CTESTS:()=>CTESTS,OBSERVATIONS:()=>OBSERVATIONS,BUS_PAPERS:()=>BUS_PAPERS,VOUCHERS:()=>VOUCHERS,
  WORKERS:()=>WORKERS,SATT:()=>SATT,SATT_MONTH:()=>SATT_MONTH,PAYRUNS:()=>PAYRUNS,TBILLS:()=>TBILLS,FEE_PLAN:()=>FEE_PLAN,SYS:()=>SYS,OLDDATA:()=>OLDDATA,HSTL:()=>HSTL,GATELOG:()=>GATELOG,GATE_REPORTS:()=>GATE_REPORTS,TEAMS:()=>TEAMS,SPORT_ITEMS:()=>SPORT_ITEMS,SIGNS:()=>SIGNS,SBILLS:()=>SBILLS,PAYPLAN:()=>PAYPLAN,DIR_TASKS:()=>DIR_TASKS,
  MESS:()=>MESS,FEE_REMIND_LOG:()=>FEE_REMIND_LOG,EMAILS:()=>EMAILS,MAIL_SETUP:()=>MAIL_SETUP,
  SUBS_AUTO:{get:()=>[...SUBS_AUTO],set:v=>{SUBS_AUTO.clear();(v||[]).forEach(x=>SUBS_AUTO.add(x));}},
  SEQ:{get:()=>({ADM:ADM_SEQ,HW:HW_SEQ,RECEIPT:RECEIPT_SEQ,VISITOR:VISITOR_SEQ,PR:PR_SEQ,HD:HD_SEQ,AP:AP_SEQ,GEN:GEN_SEQ}),
       set:v=>{if(!v)return;ADM_SEQ=v.ADM;HW_SEQ=v.HW;RECEIPT_SEQ=v.RECEIPT;VISITOR_SEQ=v.VISITOR;PR_SEQ=v.PR;HD_SEQ=v.HD;AP_SEQ=v.AP;GEN_SEQ=v.GEN||GEN_SEQ;}}
};
const STORE_NAMES=Object.keys(STORE_REF);
const jclone=v=>v===undefined?null:JSON.parse(JSON.stringify(v));
function storeGet(name){const r=STORE_REF[name];return jclone(typeof r==="function"?r():r.get());}
function storeSet(name,value){
  const r=STORE_REF[name];
  if(typeof r!=="function"){r.set(jclone(value));return;}
  const target=r();
  smerge(target,jclone(value));
}
function storeDump(){const o={};STORE_NAMES.forEach(n=>{o[n]=storeGet(n);});return o;}

/* ---------- helpers ---------- */
const sIsObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const sEq=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const ID_KEYS=["id","rc","badge","no","acc","k"];
function sIdKey(a,b){
  const all=[...a,...b];
  if(!all.length||!all.every(sIsObj))return null;
  for(const k of ID_KEYS){
    const ok=x=>x[k]!=null&&(typeof x[k]==="string"||typeof x[k]==="number");
    if(!all.every(ok))continue;
    if(new Set(a.map(x=>x[k])).size!==a.length||new Set(b.map(x=>x[k])).size!==b.length)continue;
    return k;
  }
  return null;
}

/* ---------- diff: what changed between a and b, as a list of operations ----------
   path items are object keys (strings) or {k,v} = "the array item whose k is v" */
function sdiff(a,b,path=[],ops=[]){
  if(sEq(a,b))return ops;
  if(Array.isArray(a)&&Array.isArray(b)){
    const k=sIdKey(a,b);
    if(k){
      const am=new Map(a.map(x=>[x[k],x])),bm=new Map(b.map(x=>[x[k],x]));
      a.forEach(x=>{if(!bm.has(x[k]))ops.push({p:path,o:"rm",k,v:x[k]});});
      b.forEach((x,i)=>{
        if(am.has(x[k]))sdiff(am.get(x[k]),x,path.concat([{k,v:x[k]}]),ops);
        else ops.push({p:path,o:"add",k,item:x,at:i===0?"front":i===b.length-1?"back":{after:b[i-1][k]}});
      });
      return ops;
    }
    if(b.length>a.length){
      for(let f=b.length-a.length;f>=0;f--){
        if(sEq(b.slice(f,f+a.length),a)){ops.push({p:path,o:"arradd",front:b.slice(0,f),back:b.slice(f+a.length)});return ops;}
      }
    }
    ops.push({p:path,o:"set",v:b});return ops;
  }
  if(sIsObj(a)&&sIsObj(b)){
    Object.keys(a).forEach(x=>{if(!(x in b))ops.push({p:path.concat([x]),o:"del"});});
    Object.keys(b).forEach(x=>{if(!(x in a))ops.push({p:path.concat([x]),o:"set",v:b[x]});else sdiff(a[x],b[x],path.concat([x]),ops);});
    return ops;
  }
  ops.push({p:path,o:"set",v:b});return ops;
}

/* ---------- apply: run operations on a value (returns the new root) ---------- */
function sStep(c,el){
  if(c==null)return undefined;
  if(sIsObj(el))return Array.isArray(c)?c.find(x=>x&&x[el.k]===el.v):undefined;
  return c[el];
}
function sapply(root,ops){
  for(const op of ops){
    const p=op.p||[];
    if((op.o==="set")&&!p.length){root=jclone(op.v);continue;}
    if(op.o==="set"||op.o==="del"){
      let c=root;for(let i=0;i<p.length-1;i++)c=sStep(c,p[i]);
      if(c==null||typeof c!=="object")continue;
      const last=p[p.length-1];
      if(sIsObj(last)){
        if(!Array.isArray(c))continue;
        const i=c.findIndex(x=>x&&x[last.k]===last.v);
        if(op.o==="del"){if(i>=0)c.splice(i,1);}else if(i>=0)c[i]=jclone(op.v);else c.push(jclone(op.v));
      }else if(op.o==="del")delete c[last];
      else c[last]=jclone(op.v);
      continue;
    }
    let arr=root;for(const el of p)arr=sStep(arr,el);
    if(!Array.isArray(arr))continue;
    if(op.o==="rm"){const i=arr.findIndex(x=>x&&x[op.k]===op.v);if(i>=0)arr.splice(i,1);}
    else if(op.o==="add"){
      const i=arr.findIndex(x=>x&&x[op.k]===op.item[op.k]);
      if(i>=0){arr[i]=jclone(op.item);continue;}
      if(op.at==="front")arr.unshift(jclone(op.item));
      else if(op.at&&op.at.after!=null){const j=arr.findIndex(x=>x&&x[op.k]===op.at.after);arr.splice(j>=0?j+1:arr.length,0,jclone(op.item));}
      else arr.push(jclone(op.item));
    }
    else if(op.o==="arradd"){arr.unshift(...jclone(op.front||[]));arr.push(...jclone(op.back||[]));}
  }
  return root;
}

/* ---------- merge a fresh value into an existing object, keeping identities ---------- */
function smerge(t,s){
  if(Array.isArray(t)&&Array.isArray(s)){
    const k=sIdKey(t,s);
    if(k){
      const old=new Map(t.map(x=>[x[k],x]));
      const next=s.map(x=>{const o=old.get(x[k]);if(o&&sIsObj(o)){smerge(o,x);return o;}return x;});
      t.length=0;next.forEach(x=>t.push(x));
      return t;
    }
    const next=s.map((x,i)=>{const o=t[i];if(o&&typeof o==="object"&&typeof x==="object"&&x!==null&&Array.isArray(o)===Array.isArray(x)){smerge(o,x);return o;}return x;});
    t.length=0;next.forEach(x=>t.push(x));
    return t;
  }
  if(sIsObj(t)&&sIsObj(s)){
    Object.keys(t).forEach(x=>{if(!(x in s))delete t[x];});
    Object.keys(s).forEach(x=>{
      const o=t[x],n=s[x];
      if(o&&n&&typeof o==="object"&&typeof n==="object"&&Array.isArray(o)===Array.isArray(n))smerge(o,n);
      else t[x]=n;
    });
    return t;
  }
  return s;
}

if(typeof module!=="undefined"&&module.exports)module.exports={sdiff,sapply,smerge,sIdKey};
