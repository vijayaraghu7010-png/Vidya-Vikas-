/* v101 · Security portal, redesigned (School bus entry)
   A gate desk made for a guard on a phone: live clock, who is inside, one big IN / OUT button per bus,
   a students-on-board stepper, today's trips per bus and a live activity feed.
   Saving is unchanged: the buttons call v37's geBusIn / geBusOut (GATELOG, real date). Each OUT is one trip. */
(function(){
if(typeof PAGES==="undefined"||!PAGES.gbus)return;
const G=()=>S.role==="office"&&S.okey==="gate";
const T=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const regOf=r=>String(r.reg||String(r.bus||"").split("·")[1]||r.bus||r.id).trim();
const nameOf=r=>String(r.bus||r.id).split("·")[0].trim()||r.id;
const busIn=r=>GATELOG.find(x=>x.kind==="bus"&&x.route===r.id&&!x.out);
const todayOf=r=>GATELOG.filter(x=>x.kind==="bus"&&x.route===r.id&&x.date===T());
const tel=p=>String(p||"").replace(/[^\d+]/g,"");
const initials=n=>String(n||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
/* "08:10", "8:10 am", "08:10 pm" → minutes after midnight */
const mins=s=>{const m=String(s||"").match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);if(!m)return null;let h=+m[1];const ap=(m[3]||"").toLowerCase();if(ap==="pm"&&h<12)h+=12;if(ap==="am"&&h===12)h=0;return h*60+(+m[2]);};
const ago=t=>{const a=mins(t);if(a==null)return "";const d=new Date(),n=d.getHours()*60+d.getMinutes(),x=n-a;if(x<0)return "";return x<60?x+" min":Math.floor(x/60)+" h"+(x%60?" "+(x%60)+" min":"");};
const clock=()=>new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
const PHONE='<svg class="ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 2.5h2l1.2 3.6-1.6 1.1a10 10 0 0 0 5.7 5.7l1.1-1.6 3.6 1.2v2a2 2 0 0 1-2 2A14.5 14.5 0 0 1 3.5 4.5a2 2 0 0 1 2-2z"/></svg>';
const ARROW_IN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h13M11 6l6 6-6 6M21 4v16"/></svg>';
const ARROW_OUT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12h13M16 6l6 6-6 6M3 4v16"/></svg>';

function busCard(r){
  const e=busIn(r),day=todayOf(r).slice().sort((a,b)=>(mins(a.in)||0)-(mins(b.in)||0)),trips=day.filter(x=>x.out).length,last=day.filter(x=>x.out).pop();
  const crew=[["Driver",r.driver,r.phone],["Attendant",r.attendant,""]].filter(x=>x[1]);
  return `<article class="gx-bus ${e?"in":"out"}" id="gx-${esc(r.id)}">
    <header><span class="gx-plate">${esc(regOf(r))}</span><span class="gx-route">${esc(r.id)}</span></header>
    <div class="gx-name"><b>${esc(nameOf(r))}</b>${(r.stops||[]).length?`<small>${esc(r.stops[0])} → ${esc(r.stops[r.stops.length-1])}</small>`:""}</div>
    <div class="gx-state">${e?`<span class="gx-dot"></span><div><b>Inside the campus</b><small>Came in at ${esc(e.in)}${e.kids!=null?" · "+e.kids+" students":""} · <span class="gx-since" data-t="${esc(e.in)}">${ago(e.in)}</span></small></div>`
      :`<span class="gx-dot"></span><div><b>Out on route</b><small>${last?"Left at "+esc(last.out):"Not in today yet"}</small></div>`}</div>
    ${crew.length?`<div class="gx-crew">${crew.map(([l,n,p])=>`<span class="gx-who"><i>${esc(initials(n))}</i><span><small>${l}</small><b>${esc(n)}</b></span>${p?`<a href="tel:${esc(tel(p))}" class="gx-call" aria-label="Call ${esc(n)}">${PHONE}</a>`:""}</span>`).join("")}</div>`:""}
    ${G()?(e?`<button type="button" class="gx-act out" data-act="geBusOut" data-id="${esc(r.id)}">${ARROW_OUT}<span><b>Bus OUT</b><small>leaving now</small></span></button>`
      :`<div class="gx-kids"><label for="ge-k-${esc(r.id)}">Students on board</label><div class="gx-step"><button type="button" data-act="gxStep" data-id="${esc(r.id)}" data-n="-1" aria-label="One less">−</button><input id="ge-k-${esc(r.id)}" type="number" min="0" max="80" inputmode="numeric" placeholder="—"><button type="button" data-act="gxStep" data-id="${esc(r.id)}" data-n="1" aria-label="One more">+</button></div></div>
        <button type="button" class="gx-act in" data-act="geBusIn" data-id="${esc(r.id)}">${ARROW_IN}<span><b>Bus IN</b><small>arrived now</small></span></button>`):""}
    <footer><span class="gx-trips"><b>${trips}</b> trip${trips===1?"":"s"} today</span><span class="gx-tl">${day.length?day.map(x=>`<i class="i" title="In ${esc(x.in)}">${esc(String(x.in).replace(/\s*(am|pm)/i,""))}</i>${x.out?`<i class="o" title="Out ${esc(x.out)}">${esc(String(x.out).replace(/\s*(am|pm)/i,""))}</i>`:""}`).join(""):`<em>No entries yet</em>`}</span></footer>
  </article>`;
}
PAGES.gbus.title="Gate desk";PAGES.gbus.sub="";
PAGES.gbus.view=function(){
  const f=["all","in","out"].includes(S.ui.gxF)?S.ui.gxF:"all",q=String(S.ui.gxQ||"").toLowerCase().trim();
  const day=GATELOG.filter(x=>x.kind==="bus"&&x.date===T()),inside=ROUTES.filter(busIn),trips=day.filter(x=>x.out).length,kids=day.reduce((s,x)=>s+(+x.kids||0),0);
  const L=ROUTES.filter(r=>(f==="all"||(f==="in"?busIn(r):!busIn(r)))&&(!q||(regOf(r)+" "+r.bus+" "+r.id+" "+(r.driver||"")).toLowerCase().includes(q)))
    .sort((a,b)=>(busIn(b)?1:0)-(busIn(a)?1:0)||String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));
  const feed=[];day.forEach(x=>{const r=ROUTES.find(y=>y.id===x.route)||{id:x.route};feed.push({t:mins(x.in),tt:x.in,k:"in",r,x,by:x.by});if(x.out)feed.push({t:mins(x.out),tt:x.out,k:"out",r,x,by:x.outBy||x.by});});
  feed.sort((a,b)=>(b.t||0)-(a.t||0));
  const name=(S.user&&(S.user.n||S.user.name)||"").split(" ")[0];
  return `<div class="gx">
    <section class="gx-hero">
      <div class="gx-hl"><small>${new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"})}${name?" · "+esc(name)+" on duty":""}</small>
        <div class="gx-clock" aria-live="off">${clock()}</div>
        <p>Tap <b>IN</b> when a bus enters the gate and <b>OUT</b> when it leaves. Each OUT is one trip.</p></div>
      <div class="gx-hr">
        <div class="gx-st in"><b>${inside.length}</b><span>Inside now</span></div>
        <div class="gx-st"><b>${ROUTES.length-inside.length}</b><span>Out on route</span></div>
        <div class="gx-st"><b>${trips}</b><span>Trips today</span></div>
        <div class="gx-st"><b>${kids}</b><span>Students brought in</span></div>
      </div>
    </section>
    <div class="gx-bar">
      <div class="gx-seg" role="group" aria-label="Show">${[["all","All buses",ROUTES.length],["in","Inside",inside.length],["out","Out on route",ROUTES.length-inside.length]].map(([k,l,n])=>`<button type="button" class="${f===k?"on":""}" data-ui="gxF:${k}" aria-pressed="${f===k}">${l}<em>${n}</em></button>`).join("")}</div>
      <label class="gx-search"><span class="sr-only">Find a bus</span><input type="search" data-set="gxQ" value="${esc(S.ui.gxQ||"")}" placeholder="Find bus number or driver"></label>
    </div>
    <div class="gx-main">
      <div class="gx-grid">${L.length?L.map(busCard).join(""):`<div class="gx-empty"><b>No bus here</b><small>Choose All buses or clear the search.</small></div>`}</div>
      <aside class="gx-feed"><h3>Today at the gate <span>${feed.length}</span></h3>
        ${feed.length?`<ol>${feed.slice(0,40).map(e=>`<li class="${e.k}"><span class="gx-ft">${esc(e.tt||"")}</span><span class="gx-fi">${e.k==="in"?ARROW_IN:ARROW_OUT}</span><span class="gx-fb"><b>${esc(nameOf(e.r))} ${e.k==="in"?"came in":"went out"}</b><small>${esc(regOf(e.r))}${e.k==="in"&&e.x.kids!=null?" · "+e.x.kids+" students":""}${e.by?" · "+esc(e.by):""}</small></span></li>`).join("")}</ol>`
          :`<div class="gx-quiet"><span>🚌</span><b>Quiet so far</b><small>Bus entries appear here as you tap IN and OUT.</small></div>`}
      </aside>
    </div></div>`;
};
ACT.gxStep=d=>{const el=document.getElementById("ge-k-"+d.id);if(!el)return;const v=Math.max(0,Math.min(80,(parseInt(el.value,10)||0)+(+d.n)));el.value=v;};
/* the clock and the "inside for" times move on their own */
setInterval(()=>{const c=document.querySelector(".gx-clock");if(!c)return;c.textContent=clock();document.querySelectorAll(".gx-since[data-t]").forEach(s=>{s.textContent=ago(s.dataset.t);});},15000);
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.gbus="Gate desk";
PAGES.gbus.name="Gate desk";
})();
