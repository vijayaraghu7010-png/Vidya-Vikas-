"use strict";
/* v77 · Vidyaa Vikas as an installable app (21 Dec 2026, user's request "make this complete ERP into app")
   - registers the service worker (sw.js) so Android, iPhone and Windows can install it from the browser
   - shows an "Install app" button while it is not installed; on iPhone it explains Share → Add to Home Screen
   - inside the installed app the button never shows */
(function(){
const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let deferred=null;
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1")){
  addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
}
if(standalone())document.documentElement.classList.add("in-app");
const hidden=()=>{try{return localStorage.getItem("vv-install-hide")===String(new Date().toDateString());}catch(e){return false;}};
function chip(){
  let c=document.getElementById("vv-install");
  /* v87: Android phones get the real app (Get the app page); other devices install from the browser */
  const android=/android/i.test(navigator.userAgent);
  let inApk=false;try{inApk=!!sessionStorage.getItem("vv-apk")||/[?&]apk=/.test(location.search);}catch(e){}
  const want=!standalone()&&!inApk&&!/^android-app:/.test(document.referrer||"")&&!hidden()&&(deferred||ios||android);
  if(!want){if(c)c.remove();return;}
  if(c)return;
  c=document.createElement("div");c.id="vv-install";c.className="vv-install";c.setAttribute("role","region");c.setAttribute("aria-label","Install the app");
  c.innerHTML=`<img src="/img/app-192.png" alt="" width="34" height="34"><div><b>Vidyaa Vikas app</b><small>${ios?"Add it to your home screen":android?"School alerts on your phone":"Install it on this device"}</small></div><button type="button" class="btn primary sm" id="vv-install-go">${android?"Get the app":"Install"}</button><button type="button" class="vv-install-x" id="vv-install-x" aria-label="Not now">✕</button>`;
  document.body.appendChild(c);
  c.querySelector("#vv-install-x").onclick=()=>{try{localStorage.setItem("vv-install-hide",new Date().toDateString());}catch(e){}c.remove();};
  c.querySelector("#vv-install-go").onclick=async()=>{
    if(android){location.href="/get-app.html";return;}
    if(deferred){deferred.prompt();const r=await deferred.userChoice.catch(()=>null);deferred=null;c.remove();if(r&&r.outcome==="accepted"&&typeof toast==="function")toast("Installing the Vidyaa Vikas app…");return;}
    if(ios)showIos();
  };
}
function showIos(){
  const d=document.createElement("div");d.className="vv-ios-scrim";
  d.innerHTML=`<div class="vv-ios-box" role="dialog" aria-modal="true" aria-label="Add to Home Screen"><div class="mhd"><div><h2>Add the app to your iPhone</h2><p class="sub">Open this page in Safari, then:</p></div><button class="x" aria-label="Close">✕</button></div>
    <ol class="vv-ios"><li>Tap the <b>Share</b> button <span aria-hidden="true">⬆︎</span> at the bottom of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. The Vidyaa Vikas icon appears on your home screen.</li></ol></div>`;
  d.addEventListener("click",e=>{if(e.target===d||e.target.closest(".x"))d.remove();});
  document.body.appendChild(d);
}
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;chip();});
addEventListener("appinstalled",()=>{deferred=null;chip();document.documentElement.classList.add("in-app");});
addEventListener("load",()=>setTimeout(chip,1200));
})();

/* v79 · the app updates itself (21 Dec 2026, user: "why app not update automatically")
   An installed app stays open in the background for days, so it never loaded a new version by itself.
   Now it checks the server's page every 2 minutes and whenever it is opened again; when the files changed it
   reloads at once if nothing is half done, or shows "Update now" when the person is typing, recording or has a window open. */
(function(){
/* 2 Jan 2027: each file counts once (the style file is named twice in the page: fast link + no-JavaScript fallback) */
const sig=html=>[...new Set(String(html).match(/\b(?:js|css)\/[\w.-]+\?v=[\w-]+/g)||[])].sort().join("|");
/* read the page's own files only once the whole page is loaded (scripts after this one are not in the page yet while it runs) */
let mine="";const readMine=()=>{mine=sig([...document.querySelectorAll('script[src],link[rel="stylesheet"][href],link[rel="preload"][href]')].map(e=>e.getAttribute("src")||e.getAttribute("href")).join(" "));};
if(document.readyState==="complete")readMine();else addEventListener("load",readMine);
let last=0,shown=false;
const busy=()=>{
  if(typeof S!=="undefined"&&S.overlay)return true;
  const a=document.activeElement;if(a&&a.matches&&a.matches("input,textarea,select")&&a.type!=="checkbox"&&a.type!=="radio")return true;
  if(window.VN&&(VN.rec||VN.draft||VN.sending))return true;
  try{if(typeof SYNC!=="undefined"&&(SYNC.busy||(typeof dirtyNames==="function"&&dirtyNames().length)))return true;}catch(e){}
  return false;};
function reloadNow(){try{sessionStorage.setItem("vv-updated","1");}catch(e){}location.reload();}
function offer(){
  if(shown)return;shown=true;
  const d=document.createElement("div");d.className="vv-update";d.setAttribute("role","status");
  d.innerHTML=`<span><b>New version ready</b><small>Finish what you are doing, then update.</small></span><button type="button" class="btn primary sm">Update now</button>`;
  d.querySelector("button").onclick=()=>{try{if(typeof queueFlush==="function")queueFlush();}catch(e){}setTimeout(reloadNow,400);};
  document.body.appendChild(d);
  /* update by itself as soon as nothing is half done */
  const t=setInterval(()=>{if(!busy()){clearInterval(t);reloadNow();}},5000);
}
async function check(force){
  if(!mine||document.hidden)return;const now=Date.now();if(!force&&now-last<110000)return;last=now;
  try{
    if(navigator.serviceWorker){const r=await navigator.serviceWorker.getRegistration();if(r)r.update().catch(()=>{});}
    const res=await fetch("/index.html?vvcheck="+now,{cache:"no-store",credentials:"same-origin"});if(!res.ok)return;
    const s=sig(await res.text());if(!s||s===mine)return;
    /* never reload twice in a row for the same new version (a stale copy on the way must not loop) */
    let tried="";try{tried=sessionStorage.getItem("vv-upd-sig")||"";}catch(e){}
    if(tried===s){return;}
    try{sessionStorage.setItem("vv-upd-sig",s);}catch(e){}
    if(busy())offer();else reloadNow();
  }catch(e){}
}
setInterval(()=>check(false),120000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)check(true);});
addEventListener("focus",()=>check(false));
addEventListener("online",()=>check(true));
addEventListener("load",()=>setTimeout(()=>check(true),4000));
try{if(sessionStorage.getItem("vv-updated")){sessionStorage.removeItem("vv-updated");addEventListener("load",()=>setTimeout(()=>{if(typeof toast==="function")toast("Updated to the newest version");},1500));}}catch(e){}
})();
