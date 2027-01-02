"use strict";
/* v121 — full-page screens for every "closed or locked" moment (2 Jan 2027, user's request).
   Same scene as the maintenance screen (v88): deep olive campus backdrop, one calm card, clear next step.
   · Signed out (session ended, or signed out for safety after no use)
   · Login refused: locked, logins switched off, portal removed, too many wrong tries (with a live countdown)
   · Signed in as someone else in another tab (over the app, nothing is saved from this tab)
   · "Still there?" before the automatic sign-out (over the app, with a countdown ring)
   Everything keeps working with a keyboard and a screen reader; motion stops when reduced motion is on. */
(()=>{
const ST={cur:null};
const I={
  lock:`<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4.5" y="11" width="15" height="10" rx="2.5"/><path d="M12 15v2.5"/>`,
  out:`<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/>`,
  swap:`<circle cx="8" cy="8" r="3"/><path d="M3 19a5 5 0 0 1 10 0"/><circle cx="17" cy="9" r="2.4"/><path d="M14.5 19a4 4 0 0 1 6.5-3"/>`,
  clock:`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`,
  off:`<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>`,
  gone:`<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9l6 6M15 9l-6 6"/>`,
  shield:`<path d="M12 3l7 3v5c0 4.6-3 8.3-7 10-4-1.7-7-5.4-7-10V6z"/><path d="M9 12l2 2 4-4"/>`
};
const ico=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${I[k]||I.lock}</svg>`;
/* the ring shows whole minutes down to the last minute, then seconds */
const mmss=s=>{s=Math.max(0,Math.ceil(s));return s>=60?String(Math.ceil(s/60)):String(s);};

/* one screen; o = {tone, icon, pill, title, msg, rows:[[label,value]], ring:{id,left,total,unit,label,note}, actions:[[label,act,primary]], foot} */
function screen(o,over){
  const ring=o.ring?`<div class="mt-auto ss-auto"><div class="mt-ring" style="--p:${(o.ring.left/o.ring.total).toFixed(3)}" aria-hidden="true"><b data-ss-left>${mmss(o.ring.left)}</b><small>${esc(o.ring.unit||"sec")}</small></div>
      <div class="mt-auto-t"><b>${esc(o.ring.label)}</b><span>${esc(o.ring.note||"")}</span></div></div>`:"";
  const rows=(o.rows||[]).filter(r=>r&&r[1]).map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("");
  const acts=(o.actions||[]).map(([l,a,p],i)=>`<button type="button" class="btn ${p?"primary":"ghost"} mt-btn ss-btn" data-ss="${a}"${i===0?" data-ss-first":""}>${esc(l)}</button>`).join("");
  return `<main class="gate mt-gate ss-gate ss-${o.tone||"calm"}${over?" ss-over-in":""}" aria-labelledby="ss-h" role="${over?"alertdialog":"main"}"${over?' aria-modal="true"':""}>
  <div class="mt-bg" aria-hidden="true"><i></i><i></i><i></i></div>
  <section class="mt-card ss-card">
    <header class="mt-brand">${typeof logoImg==="function"?logoImg("mt-logo"):""}<div><b>${esc(SCHOOL.name)}</b><span>School ERP</span></div></header>
    <div class="ss-art" aria-hidden="true"><span class="ss-halo"></span><span class="ss-ic">${ico(o.icon)}</span></div>
    <div class="mt-main"><p class="mt-status ss-pill" role="status"><span class="mt-dot ss-dot" aria-hidden="true"></span>${esc(o.pill)}</p>
      <h1 id="ss-h">${esc(o.title)}</h1>
      <p class="mt-msg">${o.msgHtml||esc(o.msg||"")}</p>
      ${rows?`<div class="ss-rows">${rows}</div>`:""}</div>
    <div class="mt-side">${ring}<div class="ss-acts">${acts}</div></div>
  </section>
  ${o.foot?`<p class="mt-foot">${esc(o.foot)}</p>`:""}</main>`;
}

/* ---------- which screen a login message means ---------- */
const TOO_MANY=10*60;
function fromMessage(m){
  const t=String(m||"");
  if(/session ended/i.test(t))return {kind:"ended"};
  if(/login is locked/i.test(t))return {kind:"locked"};
  if(/switched off/i.test(t))return {kind:"off",who:/^student/i.test(t)?"Student":"Parent"};
  if(/portal has been removed/i.test(t))return {kind:"removed"};
  if(/too many wrong tries/i.test(t))return {kind:"many",until:Date.now()+TOO_MANY*1000};
  return null;
}
const back=[["Back to sign in","back",true]];
function build(c){
  const tab=(typeof S!=="undefined"&&S.loginTab)||"";
  switch(c.kind){
    case "ended":return {tone:"calm",icon:"out",pill:"Signed out",title:"Your session has ended",
      msg:"For your safety the ERP signed you out. Nothing you saved is lost. Sign in again to carry on where you left off.",actions:[["Sign in again","back",true]],foot:"Your work is kept safely on the school server."};
    case "idle":return {tone:"calm",icon:"shield",pill:"Signed out for safety",title:"You were away for a while",
      msg:"The ERP signs out a login that is not used, so nobody else can use it on this device. Everything you saved is kept.",actions:[["Sign in again","back",true]],foot:"The school sets how long a login stays open in System settings."};
    case "locked":return {tone:"lock",icon:"lock",pill:"Login locked",title:"This login is locked",
      msg:"The school has locked this account for now, so it can't be used to sign in. Your records are safe.",
      rows:[["What to do","Ask the school admin to unlock it"],["Signing in as",c.user||""]],actions:back,foot:"Only the admin can unlock a login (Logins and security)."};
    case "off":return {tone:"lock",icon:"off",pill:c.who+" logins paused",title:c.who+" logins are switched off",
      msg:"The school has paused "+c.who.toLowerCase()+" sign-ins for a short while. Please try again later. The school will tell you when they are open again.",actions:[["Try again","back",true]],foot:"Need something urgent? Please call the school office."};
    case "removed":return {tone:"lock",icon:"gone",pill:"Portal closed",title:"This portal has been removed",
      msg:"This kind of login no longer has its own portal in the ERP. Your work now happens in another login: ask the admin which one.",actions:back,foot:"Nothing was deleted: only the portal is closed."};
    case "many":{const left=Math.max(0,(c.until-Date.now())/1000);return {tone:"lock",icon:"clock",pill:"Too many wrong tries",title:"Sign-in paused for 10 minutes",
      msg:"There were too many wrong passwords for this login, so it is paused for a short while to keep it safe.",
      ring:{left,total:TOO_MANY,unit:left>=60?"min":"sec",label:left>0?"You can try again soon":"You can try again now",note:"Forgot the password? The admin can set a new one."},
      actions:[[left>0?"Back to sign in":"Try again","back",true]],foot:"If this was not you, tell the school office."};}
  }
  return null;
}
function show(c){ST.cur=c;render();focusFirst();}
function focusFirst(){setTimeout(()=>{const b=document.querySelector("[data-ss-first]");if(b)b.focus();},30);}

/* the login page → a full screen instead of one red line */
const oldErr=loginError;
loginError=function(m){const c=!S.role&&fromMessage(m);if(c){c.user=(document.getElementById("lu")||{}).value||"";show(c);return;}return oldErr.apply(this,arguments);};
const oldGate=gate;
gate=function(){if(ST.cur&&!S.role){const o=build(ST.cur);if(o)return screen(o);}return oldGate.apply(this,arguments);};

/* buttons of the screens */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-ss]");if(!b)return;const a=b.dataset.ss;
  if(a==="back"){ST.cur=null;render();setTimeout(()=>{const u=document.getElementById("lu");if(u)u.focus();},30);}
  else if(a==="reload")location.reload();
  else if(a==="stay"){const w=document.getElementById("vv-idle");if(w)w.remove();if(typeof vvIdleTouch==="function")vvIdleTouch();}
  else if(a==="signout"){const w=document.getElementById("vv-idle");if(w)w.remove();try{sessionStorage.setItem("vv-why","bye");}catch(x){}if(typeof ACT.logout==="function")ACT.logout();}
});

/* signed out for safety after no use: v34 marks it just before it signs out (the page reloads) */
try{const why=sessionStorage.getItem("vv-why");sessionStorage.removeItem("vv-why");if(why==="idle")ST.cur={kind:"idle"};}catch(e){}

/* ---------- over the app: another tab took this browser's login ---------- */
otherLogin=function(name){
  try{stopPolling();}catch(e){}
  if(document.getElementById("vv-other"))return;
  const d=document.createElement("div");d.id="vv-other";d.className="ss-over";
  d.innerHTML=screen({tone:"swap",icon:"swap",pill:"Signed in somewhere else",title:"This tab was signed out",
    msgHtml:`This browser is now signed in as <b></b> in another tab. One browser keeps one login on this page at a time, so nothing from this tab was saved.`,
    rows:[["To use two logins together","Open the second one in a private (InPrivate / Incognito) window"],["The admin","Can always stay open at the admin page, beside any other login"]],
    actions:[["Continue as this login","reload",true]],foot:"Nothing is lost: the other tab has the newest records."},true);
  d.querySelector(".mt-msg b").textContent=name;
  document.body.appendChild(d);document.body.classList.add("ss-noscroll");
  const b=d.querySelector("[data-ss-first]");if(b){b.textContent="Continue as "+name;b.focus();}
  d.addEventListener("keydown",e=>{if(e.key==="Tab"){const f=[...d.querySelectorAll("button")];if(f.length===1){e.preventDefault();f[0].focus();}}});
};

/* ---------- over the app: "Still there?" before the automatic sign-out ---------- */
window.vvIdleScreen=(leftMs,totalMs)=>{
  let w=document.getElementById("vv-idle");const left=Math.max(0,leftMs/1000),total=Math.max(left,totalMs/1000||left);
  if(!w){w=document.createElement("div");w.id="vv-idle";w.className="ss-over";
    w.innerHTML=screen({tone:"calm",icon:"clock",pill:"Are you still here?",title:"You'll be signed out soon",
      msg:"This login has not been used for a while. For safety the ERP signs it out, so nobody else can use it on this device.",
      ring:{left,total,unit:"sec",label:"Signing out in",note:"Press Stay signed in, or just move the mouse or touch the screen."},
      actions:[["Stay signed in","stay",true],["Sign out now","signout",false]]},true);
    document.body.appendChild(w);const b=w.querySelector("[data-ss-first]");if(b)b.focus();}
  const el=w.querySelector("[data-ss-left]");if(el)el.textContent=mmss(left);
  const r=w.querySelector(".mt-ring");if(r)r.style.setProperty("--p",(left/total).toFixed(3));
};

/* the countdown of "too many tries" moves every second without redrawing the page */
setInterval(()=>{if(!ST.cur||ST.cur.kind!=="many"||S.role)return;const left=Math.max(0,(ST.cur.until-Date.now())/1000);
  const el=document.querySelector("[data-ss-left]");if(!el)return;
  if(left<=0){render();return;}
  el.textContent=mmss(left);const u=el.nextElementSibling;if(u)u.textContent=left>=60?"min":"sec";
  const r=el.closest(".mt-ring");if(r)r.style.setProperty("--p",(left/TOO_MANY).toFixed(3));},1000);
new MutationObserver(()=>{if(!document.getElementById("vv-other"))document.body.classList.remove("ss-noscroll");}).observe(document.body,{childList:true});
})();
