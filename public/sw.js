/* v77 · Vidyaa Vikas app: service worker (21 Dec 2026)
   Makes the ERP installable and opens quickly. School data (/api) is never cached: it always comes from the server.
   Pages, styles, scripts and pictures: the newest copy from the server, or the saved copy when there is no connection. */
const CACHE="vv-app-v1";
const SHELL=["/","/index.html","/manifest.webmanifest","/img/logo.png","/img/app-192.png","/img/favicon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
  const nav=r.mode==="navigate";
  e.respondWith(fetch(r).then(res=>{
    if(res.ok&&res.type==="basic"){const cp=res.clone();caches.open(CACHE).then(c=>c.put(nav?"/index.html":r,cp)).catch(()=>{});}
    return res;
  }).catch(()=>caches.match(nav?"/index.html":r).then(m=>m||(nav?caches.match("/"):undefined)).then(m=>m||new Response("You are offline. Connect to the internet and open the app again.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}}))));
});
