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
  const want=!standalone()&&!hidden()&&(deferred||ios);
  if(!want){if(c)c.remove();return;}
  if(c)return;
  c=document.createElement("div");c.id="vv-install";c.className="vv-install";c.setAttribute("role","region");c.setAttribute("aria-label","Install the app");
  c.innerHTML=`<img src="/img/app-192.png" alt="" width="34" height="34"><div><b>Vidyaa Vikas app</b><small>${ios?"Add it to your home screen":"Install it on this device"}</small></div><button type="button" class="btn primary sm" id="vv-install-go">Install</button><button type="button" class="vv-install-x" id="vv-install-x" aria-label="Not now">✕</button>`;
  document.body.appendChild(c);
  c.querySelector("#vv-install-x").onclick=()=>{try{localStorage.setItem("vv-install-hide",new Date().toDateString());}catch(e){}c.remove();};
  c.querySelector("#vv-install-go").onclick=async()=>{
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
