"use strict";
/* v88 — maintenance mode: while the admin has the ERP closed, the login page shows only the maintenance screen.
   The admin portal (/admin) still shows its login, so the admin can open the ERP again. Checked every 30 seconds. */
(()=>{
const MAINT={on:false,msg:"",known:false};
const DEF="The ERP is closed for maintenance for a short while. Please try again later.";
async function check(){
  try{const r=await fetch("/api/status",{cache:"no-store",credentials:"same-origin"});if(!r.ok)return;const j=await r.json();
    const on=!!j.maint,msg=String(j.msg||"");const changed=on!==MAINT.on||msg!==MAINT.msg||!MAINT.known;
    Object.assign(MAINT,{on,msg,known:true});if(changed&&!S.role)render();}catch(e){}
}
function maintScreen(){
  return `<main class="gate mt-gate" aria-live="polite"><div class="mt-card">
    ${typeof logoImg==="function"?logoImg("mt-logo"):""}
    <div class="mt-ico" aria-hidden="true">🔧</div>
    <h1>Under maintenance</h1>
    <p class="mt-msg">${esc(MAINT.msg.trim()||DEF)}</p>
    <p class="sub">${esc(SCHOOL.name)} · this page opens the login by itself when the ERP is back.</p>
    <button type="button" class="btn" data-act="mtCheck">Check again</button>
  </div></main>`;
}
const oldGate=gate;
gate=function(){return !PORTAL&&MAINT.on?maintScreen():oldGate.apply(this,arguments);};
ACT.mtCheck=async()=>{await check();toast(MAINT.on?"Still under maintenance":"The ERP is open · sign in");render();};
if(typeof READ_ACTS!=="undefined")READ_ACTS.add("mtCheck");
/* signed out (the server drops sessions when maintenance starts) → look again at once */
if(typeof sessionLost==="function"){const oldLost=sessionLost;sessionLost=function(){const r=oldLost.apply(this,arguments);check();return r;};}
check();setInterval(check,30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
})();
