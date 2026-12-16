/* =====================================================================
   v52 · money features removed (16 Dec 2026, the school's decision).
   No accountant portal, and no fees, salary, bills, spending, transport or mess accounts
   in any portal. The records stay in the database untouched; only the screens,
   menu entries and money requests are taken away. Loaded last.
   ===================================================================== */
(()=>{
/* screens that are about money */
const MONEY_PAGES=new Set(["fees","acfees","accsal","acbills","transacc","mess","dspend","pfees","tfees","trbills","adpay","myslip"]);
/* requests that only existed for money */
const MONEY_AP=new Set(["concession","feeplan","payroll","bill","expense"]);
window.MONEY_OFF=true;
window.isMoneyAp=a=>!!a&&MONEY_AP.has(a.type);

const strip=m=>Array.isArray(m)?m.map(([g,ids])=>[g,ids.filter(id=>!MONEY_PAGES.has(id))]).filter(([,ids])=>ids.length):m;
Object.keys(MENUS).forEach(k=>{MENUS[k]=strip(MENUS[k]);});
Object.values(OFFICE_ROLES).forEach(r=>{if(r&&r.menu)r.menu=strip(r.menu);});
if(OFFICE_ROLES.accounts){OFFICE_ROLES.accounts.menu=[];OFFICE_ROLES.accounts.t="Accountant (no portal)";}
{const old=teacherMenu;teacherMenu=function(u){return strip(old(u));};}
{const old=menu;menu=function(){return strip(old());};}

/* money requests: nobody acts on them any more, and they leave every list */
{const old=canAct;canAct=function(a){if(isMoneyAp(a))return false;return old(a);};}
/* new requests never wait on an accountant */
if(typeof newApproval==="function"){const old=newApproval;newApproval=function(type,title,chain,sla,data){
  const c=Array.isArray(chain)?chain.filter(x=>x!=="accounts"):chain;return old(type,title,c&&c.length?c:["principal"],sla,data);};}
})();
