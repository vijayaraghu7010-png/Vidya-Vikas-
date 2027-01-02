"use strict";
/* v88 — maintenance mode: while the admin has the ERP closed, the login page shows only the maintenance screen.
   The admin portal (/admin) still shows its login, so the admin can open the ERP again. Checked every 30 seconds. */
(()=>{
const MAINT={on:false,msg:"",known:false,last:0,busy:false},EVERY=30000;
const DEF="The ERP is closed for maintenance for a short while. Please try again later.";
async function check(){
  try{const r=await fetch("/api/status",{cache:"no-store",credentials:"same-origin"});if(!r.ok)return;const j=await r.json();
    const on=!!j.maint,msg=String(j.msg||"");const changed=on!==MAINT.on||msg!==MAINT.msg||!MAINT.known;
    Object.assign(MAINT,{on,msg,known:true,last:Date.now()});if(changed&&!S.role)render();}catch(e){}
}
const GEARS=`<svg class="mt-gears" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
  <g class="mt-g1"><path d="M60 22l6 1 2 9 6 3 8-5 5 4-4 8 3 6 9 2 1 6-1 6-9 2-3 6 4 8-5 4-8-5-6 3-2 9-6 1-6-1-2-9-6-3-8 5-5-4 4-8-3-6-9-2-1-6 1-6 9-2 3-6-4-8 5-4 8 5 6-3 2-9z"/><circle cx="60" cy="60" r="14" class="mt-hole"/></g>
  <g class="mt-g2"><path d="M117 56l4 1 1 6 4 2 5-3 3 3-3 5 2 4 6 1 1 4-1 4-6 1-2 4 3 5-3 3-5-3-4 2-1 6-4 1-4-1-1-6-4-2-5 3-3-3 3-5-2-4-6-1-1-4 1-4 6-1 2-4-3-5 3-3 5 3 4-2 1-6z"/><circle cx="117" cy="77" r="8" class="mt-hole"/></g>
</svg>`;
const clock=t=>t?new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"—";
function maintScreen(){
  const left=Math.max(0,Math.ceil(((MAINT.last||Date.now())+EVERY-Date.now())/1000));
  return `<main class="gate mt-gate" aria-labelledby="mt-h"><div class="mt-bg" aria-hidden="true"><i></i><i></i><i></i></div>
  <section class="mt-card">
    <header class="mt-brand">${typeof logoImg==="function"?logoImg("mt-logo"):""}<div><b>${esc(SCHOOL.name)}</b><span>School ERP</span></div></header>
    <div class="mt-art">${GEARS}</div>
    <div class="mt-main"><p class="mt-status" role="status"><span class="mt-dot" aria-hidden="true"></span>Maintenance in progress</p>
    <h1 id="mt-h">We're tuning up the ERP</h1>
    <p class="mt-msg">${esc(MAINT.msg.trim()||DEF)}</p></div>
    <div class="mt-side"><div class="mt-auto">
      <div class="mt-ring" style="--p:${(left/(EVERY/1000)).toFixed(3)}" aria-hidden="true"><b data-mt-left>${left}</b><small>sec</small></div>
      <div class="mt-auto-t"><b>You don't need to do anything</b><span>This page checks by itself and opens the sign-in as soon as the ERP is back.</span>
        <span class="mt-last">Last checked <time data-mt-last>${esc(clock(MAINT.last))}</time></span></div>
    </div>
    <button type="button" class="btn primary mt-btn" data-act="mtCheck"${MAINT.busy?" disabled aria-busy=\"true\"":""}>${MAINT.busy?"Checking…":"Check now"}</button></div>
  </section>
  <p class="mt-foot">Need something urgent? Please call the school office.</p></main>`;
}
const oldGate=gate;
gate=function(){return !PORTAL&&MAINT.on?maintScreen():oldGate.apply(this,arguments);};
ACT.mtCheck=async()=>{if(MAINT.busy)return;MAINT.busy=true;render();await check();MAINT.busy=false;toast(MAINT.on?"Still under maintenance":"The ERP is open · sign in");render();};
if(typeof READ_ACTS!=="undefined")READ_ACTS.add("mtCheck");
/* signed out (the server drops sessions when maintenance starts) → look again at once */
if(typeof sessionLost==="function"){const oldLost=sessionLost;sessionLost=function(){const r=oldLost.apply(this,arguments);check();return r;};}
check();setInterval(check,EVERY);
/* the countdown ring and "last checked" move every second without redrawing the page */
setInterval(()=>{const el=document.querySelector("[data-mt-left]");if(!el)return;
  const left=Math.max(0,Math.ceil(((MAINT.last||Date.now())+EVERY-Date.now())/1000));el.textContent=left;
  const r=el.closest(".mt-ring");if(r)r.style.setProperty("--p",(left/(EVERY/1000)).toFixed(3));
  const t=document.querySelector("[data-mt-last]");if(t)t.textContent=clock(MAINT.last);},1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
})();
