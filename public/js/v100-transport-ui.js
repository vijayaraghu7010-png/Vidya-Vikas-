/* v100 · Transport head portal, redesigned
   Today     : a command centre — live fleet status from the gate log, crew on duty, what needs attention, quick actions
   Vehicles  : fleet cards (plate, status, route line, crew, seats, papers, trips and spend); tap a card for its complete history
   Drivers   : the same attendance marking, with a day summary and a crew roster in cards
   Tracking  : the locked GPS banner with the fleet below
   All screens share the "trx" look (styles in app.css, v100). Logic and saving stay in v32 and v99. */
(function(){
if(typeof PAGES==="undefined"||!PAGES.trveh||typeof OFFICE_ROLES==="undefined"||!OFFICE_ROLES.transport)return;
const TR=()=>["transport","principal"].includes(roleKey());
const regOf=r=>r.reg||String(String(r.bus||"").split("·")[1]||r.bus||"").trim();
const vName=r=>String(String(r.bus||"").split("·")[0]).trim();
const DAY=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const ATT_DAY=()=>typeof todayISO==="string"?todayISO:DAY();   /* the attendance register's day, as the Drivers page uses */
const crew=()=>WORKERS.filter(w=>["driver","attendant"].includes(w.kind)&&!w.left);
const drvOf=r=>WORKERS.find(w=>w.id===r.driverId)||WORKERS.find(w=>w.kind==="driver"&&w.n===r.driver)||null;
const attOf=r=>WORKERS.find(w=>w.id===r.attendantId)||WORKERS.find(w=>w.kind==="attendant"&&w.n===r.attendant)||null;
const kidsOf=r=>STUDENTS.filter(s=>s.route===r.id).length;
const trips=id=>window.vvTrips?window.vvTrips(id):{total:0,days:0,byMonth:{},live:[],outs:[]};
const ym=()=>DAY().slice(0,7);
const spentM=id=>(typeof TBILLS!=="undefined"?TBILLS:[]).filter(b=>b.bus===id&&b.status!=="rejected"&&String(b.date).slice(0,7)===ym()).reduce((s,b)=>s+(+b.amount||0),0);
const gateToday=()=>(typeof GATELOG!=="undefined"?GATELOG:[]).filter(x=>x.kind==="bus"&&x.date===DAY());
const inCampus=r=>(typeof GATELOG!=="undefined"?GATELOG:[]).find(x=>x.kind==="bus"&&x.route===r.id&&!x.out);
const initials=n=>String(n||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const tel=p=>String(p||"").replace(/[^\d+]/g,"");
const PHONE='<svg class="ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 2.5h2l1.2 3.6-1.6 1.1a10 10 0 0 0 5.7 5.7l1.1-1.6 3.6 1.2v2a2 2 0 0 1-2 2A14.5 14.5 0 0 1 3.5 4.5a2 2 0 0 1 2-2z"/></svg>';
const PAPERS=[["fc","FC"],["ins","Insurance"],["tax","Road tax"],["permit","Permit"]];
function papersOf(r){const p=(typeof BUS_PAPERS!=="undefined"&&BUS_PAPERS.find(x=>x.id===r.id))||{};
  return PAPERS.map(([k,l])=>{const d=p[k]||(r.papers&&r.papers[k==="permit"?"permit":k]);const n=d&&typeof daysFrom==="function"?daysFrom(d):null;
    return {k,l,d:d||"",n,b:!d?"none":n==null?"ok":n<0?"exp":n<=30?"soon":n<=90?"next":"ok"};});}
function attToday(){const day=SATT[ATT_DAY()]||{},L=crew();const c=k=>L.filter(w=>(day[w.id]||"P")===k).length;
  return {all:L.length,P:c("P"),A:c("A"),H:c("H"),L:c("L"),absent:L.filter(w=>["A","L"].includes(day[w.id]||"P")),marked:Object.keys(day).some(id=>L.some(w=>w.id===id))};}
const wrap=(cls,h)=>`<div class="trx ${cls}">${h}</div>`;
const hello=()=>{const h=new Date().getHours();return h<12?"Good morning":h<17?"Good afternoon":"Good evening";};

/* ---------- one fleet card (Vehicles and Today) ---------- */
function fleetCard(r,o={}){
  const d=drvOf(r),a=attOf(r),k=kidsOf(r),seats=+r.seats||0,inC=inCampus(r),T=trips(r.id),tm=(T.byMonth[ym()]||{}).n||0;
  const today=(window.vvTripList?window.vvTripList(r.id):[]).filter(t=>t.date===DAY()).length,P=papersOf(r),bad=P.filter(p=>p.b==="exp").length,soon=P.filter(p=>p.b==="soon").length;
  const stops=r.stops||[];
  return `<article class="trx-bus${inC?" in":""}${bad?" alert":""}" data-act="vehHist" data-id="${esc(r.id)}" tabindex="0" aria-label="${esc(regOf(r))}, open complete history">
    <header><span class="trx-plate">${esc(regOf(r))}</span><span class="trx-state ${inC?"in":"out"}"><i></i>${inC?"In campus · "+esc(inC.in):"On route"}</span></header>
    <div class="trx-name"><b>${esc(vName(r))}</b><small>${esc(r.id)}${r.type?" · "+esc(r.type):""}${seats?" · "+seats+" seats":""}</small></div>
    ${stops.length?`<div class="trx-route" title="${esc(stops.join(" → "))}"><span>${esc(stops[0])}</span><i>${stops.length>2?`<em>${stops.length-2} stops</em>`:""}</i><span>${esc(stops[stops.length-1])}</span></div>`:""}
    <div class="trx-crew">${[["Driver",d,r.driver,r.phone],["Attendant",a,r.attendant,""]].map(([l,w,n,ph])=>{const name=w?w.n:n;const p=(w&&w.phone)||ph;
      return `<div class="trx-person"><span class="trx-av">${esc(initials(name))}</span><span><small>${l}</small><b>${esc(name||"Not given")}</b></span>${p?`<a class="trx-call" href="tel:${esc(tel(p))}" aria-label="Call ${esc(name||l)}">${PHONE}</a>`:""}</div>`;}).join("")}</div>
    ${seats?`<div class="trx-seats"><div><small>Students</small><b>${k} / ${seats}</b></div><span class="trx-meter"><i style="width:${Math.min(100,Math.round(k*100/seats))}%"></i></span></div>`:""}
    <div class="trx-papers">${P.map(p=>`<span class="trx-pp ${p.b}" title="${esc(p.l)}${p.d?" · "+esc(p.d):" · not entered"}">${esc(p.l)}</span>`).join("")}</div>
    <footer><span><b>${today}</b><small>trips today</small></span><span><b>${tm}</b><small>trips · month</small></span><span><b>${inr(spentM(r.id))}</b><small>spent · month</small></span>
      ${o.edit&&TR()?`<button type="button" class="btn sm trx-edit" data-act="trVehEdit" data-id="${esc(r.id)}">Edit</button>`:""}</footer>
    ${bad||soon?`<div class="trx-flag">${bad?bad+" paper"+(bad>1?"s":"")+" expired":soon+" paper"+(soon>1?"s":"")+" due soon"}</div>`:""}
  </article>`;
}
/* keyboard: Enter or Space on a card opens it */
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList&&e.target.classList.contains("trx-bus")){e.preventDefault();e.target.click();}});

/* ---------- Today ---------- */
PAGES.trhome={name:"Today",icon:"home",mod:"core",title:"Today",sub:"",
  view(){
    const g=gateToday(),outs=(window.vvTripList?window.vvTripList():[]).filter(t=>t.date===DAY()).length,inNow=ROUTES.filter(inCampus).length,A=attToday();
    const bills=(typeof TBILLS!=="undefined"?TBILLS:[]).filter(b=>b.status!=="rejected");
    const mSpend=bills.filter(b=>String(b.date).slice(0,7)===ym()).reduce((s,b)=>s+(+b.amount||0),0);
    const kids=STUDENTS.filter(s=>s.route).length,seats=ROUTES.reduce((s,r)=>s+(+r.seats||0),0);
    /* things that need the transport head */
    const todo=[];
    ROUTES.forEach(r=>papersOf(r).forEach(p=>{if(p.b==="exp")todo.push({t:"bad",ic:"!",h:`${p.l} expired · ${regOf(r)}`,s:`Expired ${p.d} · renew before the bus runs`,act:`data-act="vehHist" data-id="${esc(r.id)}"`,n:p.n});
      else if(p.b==="soon")todo.push({t:"warn",ic:"⏳",h:`${p.l} due in ${p.n} days · ${regOf(r)}`,s:`Valid till ${p.d}`,act:`data-act="vehHist" data-id="${esc(r.id)}"`,n:p.n});}));
    crew().filter(w=>w.kind==="driver"&&w.licTill).forEach(w=>{const n=daysFrom(w.licTill);if(n!=null&&n<=45)todo.push({t:n<0?"bad":"warn",ic:"🪪",h:`${w.n}'s licence ${n<0?"expired":"ends in "+n+" days"}`,s:`Driving licence till ${w.licTill}`,act:`data-go="trdrv"`,n});});
    ROUTES.filter(r=>!drvOf(r)&&!r.driver).forEach(r=>todo.push({t:"warn",ic:"👤",h:`No driver for ${regOf(r)}`,s:"Give a driver in Vehicles → Edit",act:`data-go="trveh"`,n:0}));
    A.absent.forEach(w=>todo.push({t:"info",ic:"🚫",h:`${w.n} is ${(SATT[ATT_DAY()]||{})[w.id]==="L"?"on leave":"absent"} today`,s:`${w.kind==="driver"?"Driver":"Attendant"}${w.route?" · "+w.route:""} · arrange a stand-in`,act:`data-go="trdrv"`,n:1}));
    todo.sort((a,b)=>({bad:0,warn:1,info:2}[a.t]-{bad:0,warn:1,info:2}[b.t])||a.n-b.n);
    const V=window.VZ,months=[];{const d=new Date();for(let i=5;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);months.push(x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0"));}}
    const mBars=months.map(m=>{const v=bills.filter(b=>String(b.date).slice(0,7)===m).reduce((s,b)=>s+(+b.amount||0),0);const k=new Date(m+"-01T00:00").toLocaleDateString("en-IN",{month:"short"});return {k,v,tip:k+" · "+inr(v)};});
    const name=(S.user&&(S.user.n||S.user.name)||"").split(" ")[0];
    return wrap("trx-home",`
      <section class="trx-hero">
        <div class="trx-hero-l"><small>${new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"})}</small>
          <h2>${hello()}${name?", "+esc(name):""}</h2>
          <p>${inNow?`${inNow} bus${inNow>1?"es are":" is"} in campus, ${ROUTES.length-inNow} on route.`:`All ${ROUTES.length} buses are on route.`} ${outs?`${outs} trip${outs>1?"s":""} done today (out and back in).`:"No trips done yet today."}</p>
          <div class="trx-qa">${TR()?`<button class="trx-qbtn" data-act="trxGo" data-p="trexp" data-t="new">${svg("money")}Write a bill</button><button class="trx-qbtn" data-act="trxGo" data-p="trdrv">${svg("staff")}Mark attendance</button><button class="trx-qbtn" data-act="trVehNew">${svg("bus")}Add vehicle</button>`:""}</div></div>
        <div class="trx-hero-r">
          <div class="trx-hs"><b>${outs}</b><span>Trips today</span></div>
          <div class="trx-hs"><b>${inNow}<em>/${ROUTES.length}</em></b><span>Buses in campus</span></div>
          <div class="trx-hs"><b>${A.P+A.H}<em>/${A.all}</em></b><span>Crew on duty</span></div>
          <div class="trx-hs"><b>${inr(mSpend)}</b><span>Spent this month</span></div>
        </div>
      </section>
      <div class="trx-cols">
        <section class="trx-panel trx-todo"><h3>Needs you <span class="trx-count${todo.length?"":" ok"}">${todo.length||"✓"}</span></h3>
          ${todo.length?`<ul>${todo.slice(0,8).map(x=>`<li><button type="button" class="trx-item ${x.t}" ${x.act}><span class="trx-ic">${x.ic}</span><span><b>${esc(x.h)}</b><small>${esc(x.s)}</small></span><span class="trx-chev">›</span></button></li>`).join("")}</ul>${todo.length>8?`<p class="sub">and ${todo.length-8} more</p>`:""}`
            :`<div class="trx-clear"><span>✓</span><b>All clear</b><small>Papers valid, every bus has a driver and the crew is on duty.</small></div>`}
        </section>
        <section class="trx-panel"><h3>The fleet today</h3>
          <div class="trx-kv">
            <div><small>Students on buses</small><b>${kids}</b>${seats?`<span class="trx-meter"><i style="width:${Math.min(100,Math.round(kids*100/seats))}%"></i></span><small>${Math.round(kids*100/seats)}% of ${seats} seats</small>`:`<small>${ROUTES.length} routes · ${ROUTES.reduce((s,r)=>s+(r.stops||[]).length,0)} stops · about ${ROUTES.length?Math.round(kids/ROUTES.length):0} a bus</small>`}</div>
            <div><small>Crew attendance</small><b>${A.marked?A.P+" present":"Not marked yet"}</b><div class="trx-att"><i class="p" style="flex:${A.P}"></i><i class="h" style="flex:${A.H}"></i><i class="l" style="flex:${A.L}"></i><i class="a" style="flex:${A.A}"></i></div><small>${A.A} absent · ${A.H} half day · ${A.L} leave</small></div>
          </div>
          ${V?`<div class="trx-mini"><small>Spend · last 6 months</small>${V.bars(mBars,{label:"Spend each month",labels:"all",kLabel:"Month",vLabel:"Rupees",fmt:inr,h:110})}</div>`:""}
        </section>
      </div>
      <div class="trx-sec"><h3>Your buses</h3><small>Tap a bus for its complete history</small></div>
      <div class="trx-fleet">${ROUTES.map(r=>fleetCard(r)).join("")}</div>`);
  }};
ACT.trxGo=d=>{if(d.t)S.ui.txtab=d.t;go(d.p);};
READ_ACTS.add("trxGo");

/* ---------- Vehicles ---------- */
PAGES.trveh.sub="Every school vehicle with its route, crew, seats and papers. Tap a vehicle for its complete history.";
PAGES.trveh.view=function(){
  const q=String(S.ui.trvQ||"").toLowerCase().trim(),f=["all","in","out","due"].includes(S.ui.trvF)?S.ui.trvF:"all";
  const due=r=>papersOf(r).some(p=>p.b==="exp"||p.b==="soon");
  const L=ROUTES.filter(r=>(!q||(regOf(r)+" "+r.bus+" "+r.id+" "+(r.driver||"")+" "+(r.stops||[]).join(" ")).toLowerCase().includes(q))
    &&(f==="all"||(f==="in"&&inCampus(r))||(f==="out"&&!inCampus(r))||(f==="due"&&due(r))));
  const cnt={all:ROUTES.length,in:ROUTES.filter(inCampus).length,out:ROUTES.filter(r=>!inCampus(r)).length,due:ROUTES.filter(due).length};
  return wrap("trx-veh",`<div class="trx-bar">
      <div class="trx-seg" role="group" aria-label="Show">${[["all","All"],["in","In campus"],["out","On route"],["due","Papers due"]].map(([k,l])=>`<button type="button" class="${f===k?"on":""}" data-ui="trvF:${k}" aria-pressed="${f===k}">${l}<em>${cnt[k]}</em></button>`).join("")}</div>
      <label class="trx-search"><span class="sr-only">Search vehicles</span><input type="search" data-set="trvQ" value="${esc(S.ui.trvQ||"")}" placeholder="Search number, driver or stop"></label>
      ${TR()?`<button class="btn primary" data-act="trVehNew">+ Add vehicle</button>`:""}</div>
    ${L.length?`<div class="trx-fleet">${L.map(r=>fleetCard(r,{edit:true})).join("")}</div>`:`<div class="trx-empty"><b>No vehicle matches</b><small>Clear the search or choose All.</small></div>`}
    <p class="trx-foot">${STUDENTS.filter(s=>s.route).length} students use school transport · FC, insurance and road tax dates also remind you 45 days before they end.</p>`);
};

/* ---------- Drivers ---------- */
{const old=PAGES.trdrv.view;PAGES.trdrv.sub="Mark the crew's attendance every day and keep their details. Absent and half days reduce their salary.";
PAGES.trdrv.view=function(){
  let h=old.apply(this,arguments);
  const date=tab("tdD",ATT_DAY()),day=SATT[date]||{},D=S.ui.trDraft&&S.ui.trDraft.date===date?S.ui.trDraft:null,code=id=>D&&D.m[id]?D.m[id]:(day[id]||"P");
  const L=crew().sort((a,b)=>a.kind.localeCompare(b.kind)||a.n.localeCompare(b.n)),c=k=>L.filter(w=>code(w.id)===k).length;
  const P=c("P"),A=c("A"),H=c("H"),Lv=c("L"),pct=L.length?Math.round((P+H/2)*100/L.length):0;
  const ring=`<svg viewBox="0 0 42 42" class="trx-ring" aria-hidden="true"><circle cx="21" cy="21" r="17" pathLength="100"/><circle cx="21" cy="21" r="17" pathLength="100" class="v" style="stroke-dasharray:${pct} 100"/></svg>`;
  const head=`<section class="trx-dhead"><div class="trx-dring">${ring}<b>${pct}%</b></div>
    <div class="trx-dsum"><small>${new Date(date+"T00:00").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"})}</small><h2>${P} present${A?` · <span class="a">${A} absent</span>`:""}</h2>
      <div class="trx-dchips"><span class="p">${P} present</span><span class="h">${H} half day</span><span class="l">${Lv} leave</span><span class="a">${A} absent</span></div></div>
    ${TR()?`<button class="btn primary" data-act="trDrvNew">+ Add driver or attendant</button>`:""}</section>`;
  const lic=w=>{if(w.kind!=="driver")return "";const n=w.licTill?daysFrom(w.licTill):null;return w.licTill?`<span class="trx-lic ${n!=null&&n<0?"exp":n!=null&&n<=45?"soon":""}">Licence ${n!=null&&n<0?"expired":"till"} ${esc(w.licTill)}</span>`:`<span class="trx-lic none">Licence not entered</span>`;};
  const roster=`<section class="block"><h2>Crew <small>${L.filter(w=>w.kind==="driver").length} drivers · ${L.filter(w=>w.kind==="attendant").length} attendants</small></h2>
    <div class="trx-roster">${L.map(w=>{const r=ROUTES.find(x=>x.id===w.route),cd=code(w.id);return `<article class="trx-mate">
      <span class="trx-av lg ${w.kind}">${esc(initials(w.n))}<i class="st ${cd}" title="${{P:"Present",A:"Absent",H:"Half day",L:"Leave"}[cd]}"></i></span>
      <div class="trx-mb"><b>${esc(w.n)}</b><small>${w.kind==="driver"?"Driver":"Attendant"} · <span class="mono">${esc(w.id)}</span></small>
        <div class="trx-mtags">${r?`<button type="button" class="trx-tag" data-act="vehHist" data-id="${esc(r.id)}">${esc(r.id)} · ${esc(regOf(r))}</button>`:`<span class="trx-tag none">No vehicle</span>`}${lic(w)}</div></div>
      <div class="trx-mact">${w.phone?`<a class="trx-call" href="tel:${esc(tel(w.phone))}" aria-label="Call ${esc(w.n)}">${PHONE}</a>`:""}${TR()?`<button class="btn sm" data-act="trDrvEdit" data-id="${esc(w.id)}">Edit</button>`:""}</div></article>`;}).join("")}</div></section>`;
  /* drop the old top row and the old table; keep the attendance block exactly as it works */
  h=h.replace(/^(<div class="ec-page[^"]*">)<div class="row">[\s\S]*?<\/div>/,"$1"+head);
  const i=h.lastIndexOf('<section class="block"><h2>Drivers and attendants');
  if(i>0){const j=h.indexOf("</section>",i);h=h.slice(0,i)+roster+h.slice(j+10);}
  return `<div class="trx trx-drv">${h}</div>`;
};}

/* ---------- Tracking ---------- */
if(PAGES.trtrack){const old=PAGES.trtrack.view;PAGES.trtrack.view=function(){
  if(roleKey()!=="transport")return old.apply(this,arguments);
  const h=old.apply(this,arguments),i=h.indexOf('<section class="block">');
  return `<div class="trx trx-track">${i>0?h.slice(0,i):h}<div class="trx-sec"><h3>Your buses</h3><small>Tap a bus for its complete history</small></div><div class="trx-fleet">${ROUTES.map(r=>fleetCard(r)).join("")}</div></div>`;
};}

/* ---------- Expenses: same look ---------- */
if(PAGES.trexp){const old=PAGES.trexp.view;PAGES.trexp.view=function(){return `<div class="trx trx-exp">${old.apply(this,arguments)}</div>`;};}

/* ---------- menu: Today first ---------- */
/* order matters on phones: the first four are the bottom bar (Tracking is locked, so it goes last) */
{const m=OFFICE_ROLES.transport.menu,g=m&&m.find(([n])=>n==="Transport");if(g){const want=["trhome","trveh","trexp","trdrv","trtrack"];g[1]=[...want.filter(id=>PAGES[id]),...g[1].filter(id=>!want.includes(id))];}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.trhome="Today";
})();
