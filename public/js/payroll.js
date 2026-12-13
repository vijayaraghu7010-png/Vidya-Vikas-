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
const PAY_INPUTS=["id","n","eno","dept","kind","pfNo","esiNo","con","cash","epf","esi","lop","days","oAdv","nAdv","lessAdv","ded1","ded2","other"];
function payRow(inp){const o={};PAY_INPUTS.forEach(k=>{if(inp[k]!==undefined)o[k]=inp[k];});return Object.assign(o,payCalc(inp));}
const api={PAY_RULES,payBase,payCalc,payRow,PAY_INPUTS,daysIn,lopFor,ATT_LOP};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof window!=="undefined"?window:globalThis);
