"use strict";
/* =====================================================================
   Salary formula of the school's staff pay list (Nov 2026 sheet).
   The same file runs in the browser and on the server, so a salary
   worked out on one side is checked by the other.

   Fixed pay   = Cash pay + Con. pay (consolidated pay)
   Con. pay is split  Basic 50% · DA 20% · HRA 30%
   Days of loss of pay (LOP) reduce each part:  part × (days − LOP) ÷ days,
   rounded to the rupee.  Gross = Basic + DA + HRA,  LOP amount = Con − Gross.
   EPF  = 12% of (Basic + DA), wage capped at ₹25,000 (so at most ₹3,000)
   ESI  = 0.75% of Gross, only for staff on ESI whose Con. pay is ₹21,000 or less
   Deductions = EPF + ESI + advance recovered + Ded 1 + Ded 2 + Other
   Net pay    = Gross − Deductions        (cash pay is paid separately)
   Balance advance = old advance + new advance − advance recovered
   ===================================================================== */
(function(root){
const PAY_RULES={basic:0.5,da:0.2,hra:0.3,epfRate:0.12,epfCeiling:25000,esiRate:0.0075,esiLimit:21000,other:10};
const rup=x=>Math.round(x+1e-9);
const num=v=>{const n=+v;return isFinite(n)&&n>0?n:0;};
/* the pay structure of one staff member. Records made before the salary module have only "basic" (their monthly pay). */
function payBase(s){
  const p=(s&&s.pay)||{};
  const con=p.con!=null?num(p.con):num(s&&s.basic);
  return {con,cash:num(p.cash),epf:p.epf!==false,esi:p.esi!=null?!!p.esi:con<=PAY_RULES.esiLimit,other:p.other!=null?num(p.other):PAY_RULES.other,pfNo:p.pfNo||"",esiNo:p.esiNo||"",dept:p.dept||""};
}
function payCalc(r,R){
  R=R||PAY_RULES;
  const days=Math.max(1,Math.round(+r.days||30)),lop=Math.min(days,Math.max(0,Math.round((+r.lop||0)*2)/2)),f=(days-lop)/days,con=num(r.con);
  const basic=rup(con*R.basic*f),da=rup(con*R.da*f),hra=rup(con*R.hra*f),gross=basic+da+hra;
  const epfAmt=r.epf===false?0:rup(R.epfRate*Math.min(basic+da,R.epfCeiling));
  const esiAmt=r.esi&&con<=R.esiLimit?rup(gross*R.esiRate):0;
  const oAdv=num(r.oAdv),nAdv=num(r.nAdv),lessAdv=Math.min(num(r.lessAdv),oAdv+nAdv),ded1=num(r.ded1),ded2=num(r.ded2),other=num(r.other);
  const total=epfAmt+esiAmt+lessAdv+ded1+ded2+other;
  return {days,lop,con,cash:num(r.cash),fixed:con+num(r.cash),basic,da,hra,gross,lopAmt:con-gross,epfAmt,esiAmt,oAdv,nAdv,lessAdv,ded1,ded2,other,total,balAdv:oAdv+nAdv-lessAdv,net:gross-total};
}
const daysIn=ym=>{const [y,m]=String(ym).split("-").map(Number);return new Date(y,m,0).getDate();};
/* staff attendance codes: A absent (1 day LOP), H half day (½ day LOP), L leave with pay (no LOP). Present days are not stored. */
const ATT_LOP={A:1,H:0.5,L:0};
/* days of loss of pay for one person in one month: a month sheet uploaded for them wins over the daily register */
function lopFor(id,ym,SATT,SATT_MONTH){
  const m=SATT_MONTH&&SATT_MONTH[ym]&&SATT_MONTH[ym][id];
  if(m&&m.lop!=null)return Math.max(0,+m.lop||0);
  let n=0;Object.keys(SATT||{}).forEach(d=>{if(d.slice(0,7)===ym){const c=(SATT[d]||{})[id];n+=ATT_LOP[c]||0;}});
  return n;
}
/* every row of a pay list keeps what was typed (inputs) and what the formula gives (worked out again on the server) */
const PAY_INPUTS=["id","n","eno","dept","kind","pfNo","esiNo","con","cash","epf","esi","lop","days","oAdv","nAdv","lessAdv","ded1","ded2","other","man"];
function payRow(inp){const o={};PAY_INPUTS.forEach(k=>{if(inp[k]!==undefined)o[k]=inp[k];});return Object.assign(o,payCalc(inp));}

/* =====================================================================
   Automation (v49). The same code runs in the browser and on the server.
   PAYPLAN = {set:{autoPrep,autoSend,sendDay}, adv:[{id,sid,amt,emi,from,note}], ded:[{id,sid,label,amt,from,to}]}
   · An advance is entered once with a monthly recovery (emi); it is recovered every month until cleared.
   · A monthly deduction runs from "from" to "to" (or until removed) and fills Ded 1.
   · Anything the accountant types by hand for a month is kept (row.man lists those boxes).
   ===================================================================== */
const PAY_EDITS=["oAdv","nAdv","lessAdv","ded1","ded2","other"];
const PAY_SET_DEFAULT={autoPrep:true,autoSend:true,sendDay:2};
const MONS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const payMonth=ym=>{const [y,m]=String(ym).split("-").map(Number);return MONS[m-1]+" "+y;};
const total=a=>a.reduce((x,y)=>x+y,0);
const lastReleased=(ym,PR)=>Object.keys(PR||{}).filter(k=>k<ym&&PR[k]&&PR[k].status==="released").sort().pop()||"";
/* what the plan gives one person for one month, and how much of each advance is still due */
function planFor(id,ym,PR,PLAN){
  PLAN=PLAN||{};PR=PR||{};
  const pk=lastReleased(ym,PR),prow=pk?(PR[pk].rows||[]).find(x=>x.id===id):null,oAdv=prow?num(prow.balAdv):0;
  const adv=(PLAN.adv||[]).filter(a=>a&&a.sid===id&&a.from<=ym).sort((a,b)=>(a.from+a.id).localeCompare(b.from+b.id));
  const nAdv=total(adv.filter(a=>a.from===ym).map(a=>num(a.amt)));
  const rem=adv.map(a=>num(a.amt));
  Object.keys(PR).filter(k=>k<ym&&PR[k]&&PR[k].status==="released").sort().forEach(k=>{const r=(PR[k].rows||[]).find(x=>x.id===id);let got=r?num(r.lessAdv):0;
    adv.forEach((a,i)=>{if(a.from<=k&&got>0){const t=Math.min(got,rem[i]);rem[i]-=t;got-=t;}});});
  let emi=0;adv.forEach((a,i)=>{if(rem[i]>0)emi+=Math.min(num(a.emi)||rem[i],rem[i]);});
  const lessAdv=adv.length?Math.min(emi,oAdv+nAdv):0;
  const ded=(PLAN.ded||[]).filter(d=>d&&d.sid===id&&d.from<=ym&&(!d.to||d.to>=ym));
  return {oAdv,nAdv,lessAdv,ded1:total(ded.map(d=>num(d.amt))),left:adv.map((a,i)=>({id:a.id,left:rem[i]})),hasPlan:adv.length>0||ded.length>0};
}
/* group, department and order of a staff member, the same everywhere */
const OKEY_T={principal:"Principal",accounts:"Accountant",front:"Admission cell",hr:"HR",transport:"Transport head",gate:"Security",stores:"Stores",warden:"Hostel warden",exam:"Exam cell",admin:"Admin",librarian:"Librarian",nurse:"Nurse / counsellor"};
const KIND_TX={driver:"Driver",attendant:"Bus attendant",ayah:"Ayah",gardener:"Gardener",cleaner:"Cleaner",watchman:"Watchman",cook:"Cook",helper:"Helper",other:"Support staff"};
function staffInfo(s,D){const T=(D.TEACHERS||[]).includes(s),O=(D.OFFICE||[]).includes(s);
  return {kind:T?"Faculty":O?"Office":"Support staff",order:T?0:O?1:2,dept:payBase(s).dept||(T?(s.subs||[]).join(", "):O?(OKEY_T[s.okey]||"Office"):(s.desig||KIND_TX[s.kind]||"Support staff"))};}
/* the month's pay list from the staff records, the attendance and the plan; boxes typed by hand are kept */
function buildPayRows(ym,D){
  const R=(D.PAYRUNS||{})[ym],old=new Map(((R&&R.rows)||[]).map(r=>[r.id,r]));
  const staff=[...(D.TEACHERS||[]),...(D.OFFICE||[]),...(D.WORKERS||[])].filter(s=>s&&!s.left&&payBase(s).con>0)
    .map(s=>({s,i:staffInfo(s,D)})).sort((a,b)=>a.i.order-b.i.order||String(a.s.n).localeCompare(String(b.s.n)));
  return staff.map(({s,i})=>{const p=payBase(s),x=old.get(s.id),man=x&&Array.isArray(x.man)?x.man.filter(k=>PAY_EDITS.includes(k)):[],auto=planFor(s.id,ym,D.PAYRUNS,D.PAYPLAN);
    const v=k=>man.includes(k)?num(x[k]):(k in auto&&k!=="left"&&k!=="hasPlan")?auto[k]:(x&&x[k]!=null?num(x[k]):(k==="other"?p.other:0));
    return payRow({id:s.id,n:s.n,eno:s.eno||"",dept:i.dept,kind:i.kind,pfNo:p.pfNo,esiNo:p.esiNo,con:p.con,cash:p.cash,epf:p.epf,esi:p.esi,lop:lopFor(s.id,ym,D.SATT,D.SATT_MONTH),days:daysIn(ym),
      oAdv:v("oAdv"),nAdv:v("nAdv"),lessAdv:v("lessAdv"),ded1:v("ded1"),ded2:v("ded2"),other:v("other"),man});});
}
/* checks before the salary goes to the director. "bad" and "warn" stop the automatic sending. */
function payChecks(ym,rows,PR){
  const p=lastReleased(ym,PR),pr=p?new Map((PR[p].rows||[]).map(r=>[r.id,r])):null,out=[];
  const add=(id,tone,title,list,why)=>{if(list.length)out.push({id,tone,title,list,why});};
  add("neg","bad","Net pay below zero",rows.filter(r=>r.net<0),"Reduce the deductions. The salary can't be sent like this.");
  add("lop","warn","Long loss of pay",rows.filter(r=>r.lop>=10),"10 or more days of loss of pay. Check the attendance.");
  if(pr){
    add("jump","warn","Big change from "+payMonth(p),rows.filter(r=>{const o=pr.get(r.id);return o&&Math.abs(r.net-o.net)>=Math.max(1000,o.net*0.2)&&!(r.nAdv||r.lessAdv!==o.lessAdv);}),"Net pay moved by a fifth or more, and not because of an advance.");
    add("new","info","New this month",rows.filter(r=>!pr.has(r.id)),"Not on the "+payMonth(p)+" pay list.");
    const now=new Set(rows.map(r=>r.id));add("gone","info","Not paid this month",[...pr.values()].filter(r=>!now.has(r.id)),"Paid in "+payMonth(p)+", not on this list (left, or pay removed).");
  }
  add("adv","info","Advance not recovered",rows.filter(r=>r.oAdv>0&&!r.lessAdv),"An advance is due but nothing is recovered this month. Add a monthly recovery in Advances.");
  if(rows.some(r=>r.pfNo))add("pf","warn","No PF number",rows.filter(r=>r.epfAmt>0&&!r.pfNo),"EPF is cut but the PF number is missing in the staff record.");
  return out;
}
const payStops=cs=>cs.filter(c=>c.tone==="bad"||c.tone==="warn");
const paySet=PLAN=>Object.assign({},PAY_SET_DEFAULT,(PLAN&&PLAN.set)||{});
const api={PAY_RULES,payBase,payCalc,payRow,PAY_INPUTS,daysIn,lopFor,ATT_LOP,PAY_EDITS,PAY_SET_DEFAULT,planFor,buildPayRows,payChecks,payStops,paySet,payMonth,lastReleased,staffInfo};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof window!=="undefined"?window:globalThis);
