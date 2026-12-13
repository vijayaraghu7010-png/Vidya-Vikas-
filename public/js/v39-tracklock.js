/* v39 · Live bus tracking is LOCKED for now (no GPS devices on the buses yet).
   Locked in every place the map appears: Transport head → Tracking, Parent → School bus,
   Principal and Director → Transport.
   TO UNLOCK LATER: change TRACKING_LOCKED to false below (or remove this file from index.html). */
(function(){
const TRACKING_LOCKED=true;
window.vvTrackingLocked=TRACKING_LOCKED;
if(!TRACKING_LOCKED)return;
const LOCK_SVG=`<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true" focusable="false"><path d="M15 21v-6a9 9 0 0 1 18 0v6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><rect x="10" y="21" width="28" height="21" rx="6" fill="var(--tl-lime)"/><circle cx="24" cy="30" r="3.2" fill="var(--tl-ink)"/><path d="M24 32.5v4.5" stroke="var(--tl-ink)" stroke-width="3" stroke-linecap="round"/></svg>`;
const ROUTE_SVG=`<svg class="tl-route" viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M4 150 C 90 150, 120 60, 220 70 S 360 160, 450 110 S 560 40, 596 60" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/>${[[60,148],[220,70],[330,128],[450,110],[560,52]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/>`).join("")}</svg>`;
const lockCard=(r,compact)=>{const n=(typeof ROUTES!=="undefined"?ROUTES.length:0);
  return `<section class="tl-hero${compact?" sm":""}" role="note" aria-label="Live tracking is locked">${ROUTE_SVG}
    <div class="tl-badge">${LOCK_SVG}</div>
    <div class="tl-txt"><span class="tl-kick">Coming soon</span><b>Live tracking is locked</b>
      <p>It will be switched on once GPS devices are fitted on the buses.${r?` <span class="tl-bus">${esc(String(r.bus||r.id))}</span>`:""}</p>
      ${compact?"":`<div class="tl-chips"><span><i class="tl-dot"></i>GPS devices · not fitted yet</span><span>${n} bus${n===1?"":"es"} ready</span><span>Boarding alerts still on</span></div>`}</div></section>`;};

/* every map of a bus, on every page */
busMap=function(r){return lockCard(r,true);};

/* transport head: the Tracking screen */
if(PAGES.trtrack){PAGES.trtrack.sub="Live tracking is locked for now. It will be switched on once GPS devices are fitted on the buses.";
  PAGES.trtrack.view=function(){
    return `<div class="ec-page">${lockCard(null)}
      ${block("Vehicles",table(["Vehicle","Route","Driver","Phone","Stops"],ROUTES.map(r=>`<tr><td><b>${esc(String(r.bus||r.id))}</b></td><td>${esc(r.id)}</td><td>${esc(r.driver||"—")}</td><td class="nowrap">${esc(r.phone||"—")}</td><td class="num">${(r.stops||[]).length}</td></tr>`),620))}</div>`;
  };}

/* parent: no "Live" label and no arrival alerts promised */
if(PAGES.pbus){const v=PAGES.pbus.view;PAGES.pbus.title="School bus";PAGES.pbus.sub="Your child's bus, stop, driver and attendant. Live tracking is coming soon.";
  PAGES.pbus.view=function(){return v.call(this).replace(/<h2>(R\d+) · (Live|At school)/,"<h2>$1")
    .replace(/You get an app message when your child gets on and off the bus, and when the bus is about 8 minutes from your stop\./,"You get an app message when your child gets on and off the bus. Live bus tracking will be switched on soon.");};}

/* principal and director transport pages: no "demo position" */
if(PAGES.transport){const v=PAGES.transport.view;PAGES.transport.view=function(){
  const h=v.call(this).replace(/ · demo position/g,"").replace(/(data-ui="trtab:live"[^>]*>)Bus tracking/,"$1Bus tracking 🔒");
  if(tab("trtab","list")!=="live")return h;
  const tabs=(h.match(/<div class="subtabs"[\s\S]*?<\/div>/)||[""])[0];
  return tabs+lockCard(null);};}
})();
