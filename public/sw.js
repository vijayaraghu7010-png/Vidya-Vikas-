/* v77 · Vidyaa Vikas app: service worker (21 Dec 2026)
   Makes the ERP installable and opens quickly. School data (/api) is never cached: it always comes from the server.
   Pages, styles, scripts and pictures: the newest copy from the server, or the saved copy when there is no connection. */
const CACHE="vv-app-v4";
const SHELL=["/","/index.html","/manifest.webmanifest","/img/logo.png","/img/app-192.png","/img/favicon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/")||u.searchParams.has("vvcheck"))return;
  const nav=r.mode==="navigate",key=nav?"/index.html":r;
  const net=fetch(r).then(res=>{
    if(res.ok&&res.type==="basic"){const cp=res.clone();caches.open(CACHE).then(c=>c.put(key,cp)).catch(()=>{});}
    return res;
  });
  /* weak signal: wait up to 4 s for the newest copy, then open the saved copy (the newest is still saved for next time) */
  const saved=()=>caches.match(key).then(m=>m||(nav?caches.match("/"):undefined));
  const slow=new Promise(ok=>setTimeout(ok,4000)).then(saved);
  const offline=()=>new Response("You are offline. Connect to the internet and open the app again.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  e.respondWith(new Promise(done=>{
    let over=false;const fin=x=>{if(!over&&x){over=true;done(x);}};
    net.then(fin).catch(()=>saved().then(m=>{fin(m||offline());}));
    slow.then(m=>fin(m));
  }));
  e.waitUntil(net.catch(()=>{}));
});

/* v87 · phone notifications (22 Dec 2026): show what the school server sends, even when the app is closed;
   a tap opens the app on the right page (attendance, results, circular...) */
self.addEventListener("push",e=>{
  let d={};try{d=e.data?e.data.json():{};}catch(x){d={title:"Vidyaa Vikas",body:e.data?e.data.text():""};}
  e.waitUntil(self.registration.showNotification(d.title||"Vidyaa Vikas",{body:d.body||"",icon:"/img/app-192.png",badge:"/img/app-badge.png",tag:d.tag||undefined,data:{go:d.go||"home"},vibrate:[120,60,120]}));
});
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const go=(e.notification.data&&e.notification.data.go)||"home";
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{
    const c=cs.find(w=>new URL(w.url).origin===location.origin);
    if(c){c.postMessage({vvgo:go});return c.focus();}
    return self.clients.openWindow("/?go="+encodeURIComponent(go));
  }));
});
