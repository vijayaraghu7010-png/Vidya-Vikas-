"use strict";
/* v87 · Get the app page: Android download (if the app file is there), iPhone steps, QR code poster */
(function(){
const here=location.origin+"/get-app.html";
document.getElementById("url").textContent=here.replace(/^https?:\/\//,"");
try{const q=qrcode(0,"M");q.addData(here);q.make();document.getElementById("qr").innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true});}catch(e){}
document.getElementById("print").onclick=()=>window.print();
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
if(ios){const a=document.getElementById("android"),i=document.getElementById("iphone");a.parentNode.insertBefore(i,a);}
/* the Android file: show its version and size, or the browser install when it is not there yet */
fetch("/app/version.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(v=>{
  const apk=v.apk||"/app/vidyaa-vikas.apk";const a=document.getElementById("apk");a.href=apk;
  return fetch(apk,{method:"HEAD",cache:"no-store"}).then(h=>{
    const len=+h.headers.get("content-length")||0,type=h.headers.get("content-type")||"";
    if(!h.ok||/text\/html/.test(type)){a.hidden=true;document.getElementById("apk-info").textContent="The Android app file is coming soon. Until then, install it from this browser:";document.getElementById("pwa-line").hidden=false;return;}
    document.getElementById("apk-info").textContent="Version "+v.version+(len?" · "+(len/1048576).toFixed(1)+" MB":"")+" · no Play Store needed.";
  });
}).catch(()=>{});
let deferred=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;document.getElementById("pwa-line").hidden=false;});
document.getElementById("pwa").onclick=async()=>{if(deferred){deferred.prompt();deferred=null;}else alert("In Chrome, open the menu (⋮) and tap Install app or Add to Home screen.");};
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
})();
