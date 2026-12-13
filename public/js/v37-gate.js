/* v37 · Security portal: only two screens
   1. Hostel outpass (v36)  2. Gate entry: a hand-kept register of visitors and vehicles, in and out.
   Records: GATELOG = [{id,kind:"visitor"|"vehicle",date,in,out,name,phone,meet,purpose,count,vno,vtype,driver,by,outBy}] */
(function(){
const page=h=>`<div class="ec-page ge-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const G=()=>S.role==="office"&&S.okey==="gate";
/* the gate register uses the real date (not the demo calendar): entries are kept 30 days and filed by month */
const T=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const nowT=()=>new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
const nice=iso=>{const d=new Date(String(iso).slice(0,10)+"T00:00:00");return isNaN(d)?String(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short"});};
const VT=["Car","Bike / scooter","Auto","Van","Bus","Lorry / truck","Water tanker","Other"];
const PURPOSE=["Meet a staff member","Meet the principal","Admission enquiry","Parent meeting","Delivery","Repair / maintenance","Official visit","Other"];

OFFICE_ROLES.gate.menu=[["Security",["gout","gentry","glog"]]];
/* HR keeps the monthly gate registers for printing */
if(OFFICE_ROLES.hr){const g=OFFICE_ROLES.hr.menu[0][1];if(!g.includes("hgate"))g.push("hgate");}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{gentry:"Gate entry",glog:"Log",hgate:"Gate registers"});
/* the principal and director see the register; it sits with the other safety pages */
MENUS.principal=MENUS.principal.map(([g,ids])=>[g,g==="Safety & transport"?ids.flatMap(i=>i==="gate"?["gate","glog"]:[i]):ids]);
MENUS.director=MENUS.director.map(([g,ids])=>[g,g==="Transport"?[...ids,"glog"]:ids]);

const list=(kind,day)=>GATELOG.filter(x=>(!kind||x.kind===kind)&&(!day||x.date===day));
const inside=kind=>GATELOG.filter(x=>x.kind===kind&&!x.out);
function rows(items,canOut){
  const who=x=>x.kind==="visitor"?`<b>${esc(x.name)}</b>${x.count>1?` <small>+${x.count-1}</small>`:""}<small>${esc(x.phone||"")}${x.meet?" · to meet "+esc(x.meet):""}</small><small>${esc(x.purpose||"")}</small>`
    :`<b class="mono">${esc(x.vno)}</b><small>${esc(x.vtype||"")}${x.driver?" · "+esc(x.driver):""}${x.phone?" · "+esc(x.phone):""}${x.kids!=null&&x.kids!==""?" · "+x.kids+" students":""}</small><small>${esc(x.purpose||"")}</small>`;
  const st=x=>x.out?`<span class="sub">out ${esc(x.out)}</span>`:canOut?`<button class="btn sm primary" data-act="geOut" data-id="${x.id}">Mark out</button>`:pill("Inside","acc");
  return mob(`<div class="ec-mlist">${items.map(x=>`<div class="ec-mrow"><div class="ge-who">${who(x)}<small>In ${esc(x.in)}${x.date!==T()?" · "+nice(x.date):""}</small></div>${st(x)}</div>`).join("")}</div>`)+
    desk(table([items[0]&&items[0].kind==="vehicle"?"Vehicle":items[0]&&items[0].kind==="bus"?"School bus":"Visitor","Purpose","In","Out"],items.map(x=>`<tr><td class="ge-who">${who(x).replace(/<small>[^<]*<\/small>$/,"")}</td><td class="wrap">${esc(x.purpose||"—")}</td><td class="nowrap">${esc(x.in)}${x.date!==T()?`<div class="sub">${nice(x.date)}</div>`:""}</td><td>${st(x)}</td></tr>`),720));
}

/* ================= security: gate entry ================= */
PAGES.gentry={name:"Gate entry",icon:"gate",mod:"core",title:"Gate entry",sub:"Write down every visitor and vehicle that comes in, and mark them out when they leave.",
  view(){
    const k=["visitor","vehicle","bus"].includes(tab("geK","visitor"))?tab("geK","visitor"):"visitor",V=k==="visitor";
    const tabs=`<div class="seg ad-seg">${[["visitor","Visitors"],["vehicle","Vehicles"],["bus","School buses"]].map(([v,l])=>`<button class="segbtn${k===v?" on":""}" data-ui="geK:${v}" aria-pressed="${k===v}">${l} <small>${inside(v).length} inside</small></button>`).join("")}</div>`;
    if(k==="bus")return page(tabs+busView());
    const form=V?`<form data-form="geIn" class="formgrid ge-form"><input type="hidden" name="kind" value="visitor">
        <div class="field"><label for="ge-n">Visitor's name</label><input id="ge-n" name="name" required maxlength="60" autocomplete="off"></div>
        <div class="field"><label for="ge-p">Phone</label><input id="ge-p" name="phone" inputmode="tel" maxlength="16" placeholder="+91"></div>
        <div class="field"><label for="ge-m">To meet</label><input id="ge-m" name="meet" maxlength="60" placeholder="Name or office" list="ge-staff"><datalist id="ge-staff">${[...OFFICE,...TEACHERS].filter(s=>s.okey!=="admin").map(s=>`<option value="${esc(s.n)}">`).join("")}</datalist></div>
        <div class="field"><label for="ge-u">Purpose</label><select id="ge-u" name="purpose">${opts(PURPOSE)}</select></div>
        <div class="field"><label for="ge-c">People</label><input id="ge-c" name="count" type="number" min="1" max="50" value="1"></div>
        <div class="field"><label for="ge-v">Came in a vehicle (number)</label><input id="ge-v" name="vno" maxlength="16" placeholder="optional, e.g. TN 45 AB 1234" style="text-transform:uppercase"></div>
        <div class="field full"><button class="btn primary">Enter · time in ${nowT()}</button></div></form>`
      :`<form data-form="geIn" class="formgrid ge-form"><input type="hidden" name="kind" value="vehicle">
        <div class="field"><label for="ge-vn">Vehicle number</label><input id="ge-vn" name="vno" required maxlength="16" placeholder="TN 45 AB 1234" style="text-transform:uppercase" autocomplete="off"></div>
        <div class="field"><label for="ge-vt">Type</label><select id="ge-vt" name="vtype">${opts(VT)}</select></div>
        <div class="field"><label for="ge-d">Driver's name</label><input id="ge-d" name="driver" maxlength="60"></div>
        <div class="field"><label for="ge-dp">Driver's phone</label><input id="ge-dp" name="phone" inputmode="tel" maxlength="16" placeholder="+91"></div>
        <div class="field full"><label for="ge-vp">Purpose</label><input id="ge-vp" name="purpose" maxlength="80" placeholder="e.g. Delivery of books, water tanker, parent drop"></div>
        <div class="field full"><button class="btn primary">Enter · time in ${nowT()}</button></div></form>`;
    const ins=inside(k),done=list(k,T()).filter(x=>x.out);
    return page(tabs+`<div class="grid split ge-split"><div>${block(V?"New visitor":"New vehicle",card(form,"sheet"))}</div>
        <div>${block("Inside now",ins.length?rows(ins.slice().reverse(),G()):`<p class="sub">${V?"No visitors":"No vehicles"} inside.</p>`,ins.length+"")}</div></div>
      ${done.length?block("Left today",rows(done.slice().reverse(),false),done.length+""):""}`);
  }};
FORM.geIn=d=>{if(!G())return;const k=d.kind==="vehicle"?"vehicle":"visitor";
  const vno=String(d.vno||"").toUpperCase().replace(/\s+/g," ").trim();
  if(k==="visitor"&&!String(d.name||"").trim()){toast("Enter the visitor's name");return;}
  if(k==="vehicle"&&!vno){toast("Enter the vehicle number");return;}
  if(k==="vehicle"&&inside("vehicle").some(x=>x.vno===vno)){toast(vno+" is already inside");return;}
  const n=GATELOG.reduce((a,x)=>Math.max(a,+String(x.id).split("-")[1]||0),0)+1;
  const e={id:"GE-"+n,kind:k,date:T(),in:nowT(),out:"",by:S.user.n,name:String(d.name||"").trim(),phone:String(d.phone||"").trim(),meet:String(d.meet||"").trim(),
    purpose:String(d.purpose||"").trim(),count:Math.max(1,Math.min(50,parseInt(d.count,10)||1)),vno,vtype:d.vtype||"",driver:String(d.driver||"").trim()};
  GATELOG.push(e);audit(`Gate: ${k==="visitor"?"visitor "+e.name:"vehicle "+e.vno} in at ${e.in}`,"Staff only");toast((k==="visitor"?e.name:e.vno)+" entered at "+e.in);save();};
ACT.geOut=d=>{if(!G())return;const e=GATELOG.find(x=>x.id===d.id);if(!e||e.out)return;e.out=nowT();e.outBy=S.user.n;
  audit(`Gate: ${e.kind==="visitor"?"visitor "+e.name:"vehicle "+e.vno} out at ${e.out}`,"Staff only");toast((e.kind==="visitor"?e.name:e.vno)+" out at "+e.out);save();};

/* ================= school buses: one tap in, one tap out ================= */
const busReg=r=>String(r.reg||String(r.bus||"").split("·")[1]||r.bus||r.id).trim();
const busName=r=>String(r.bus||r.id).split("·")[0].trim()||r.id;
const busIn=r=>GATELOG.find(x=>x.kind==="bus"&&x.route===r.id&&!x.out);
function busView(){
  const T0=T(),today=GATELOG.filter(x=>x.kind==="bus"&&x.date===T0);
  const card1=r=>{const e=busIn(r),trips=today.filter(x=>x.route===r.id);
    return `<div class="card ge-bus${e?" in":""}"><div class="ge-bh"><div class="grow"><b>${esc(busName(r))} <span class="mono">${esc(busReg(r))}</span></b><small>${esc(r.id)} · ${esc(r.driver||"no driver")}${r.attendant?" · "+esc(r.attendant):""}</small></div>${e?pill("In campus since "+e.in,"ok"):pill("Out on route","mute")}</div>
      ${e?`<button class="btn go-btn" data-act="geBusOut" data-id="${r.id}">Bus out · leaving now</button>`:`<div class="ge-bin"><label for="ge-k-${r.id}">Students on board</label><input id="ge-k-${r.id}" type="number" min="0" max="80" inputmode="numeric" placeholder="optional"><button class="btn primary go-btn" data-act="geBusIn" data-id="${r.id}">Bus in · arrived now</button></div>`}
      ${trips.length?`<small class="ge-trips">Today: ${trips.map(x=>"in "+esc(x.in)+(x.kids?" ("+x.kids+" students)":"")+(x.out?" · out "+esc(x.out):"")).join(" · ")}</small>`:""}</div>`;};
  return `<p class="sub">${ROUTES.length} school buses · ${inside("bus").length} in campus now. Tap when a bus comes in through the gate and when it goes out.</p><div class="go-grid">${ROUTES.map(card1).join("")}</div>`;
}
ACT.geBusIn=d=>{if(!G())return;const r=ROUTES.find(x=>x.id===d.id);if(!r||busIn(r))return;
  const el=document.getElementById("ge-k-"+r.id),kids=parseInt(el?el.value:"",10);const n=GATELOG.reduce((a,x)=>Math.max(a,+String(x.id).split("-")[1]||0),0)+1;
  GATELOG.push({id:"GE-"+n,kind:"bus",route:r.id,vno:busReg(r),vtype:"School bus",driver:r.driver||"",phone:r.phone||"",purpose:busName(r)+" · "+r.id,kids:isFinite(kids)&&kids>=0?kids:null,date:T(),in:nowT(),out:"",by:S.user.n,name:"",meet:"",count:1});
  audit(`Gate: ${busName(r)} (${busReg(r)}) in at ${nowT()}`,"Staff only");toast(busName(r)+" in at "+nowT());save();};
ACT.geBusOut=d=>{if(!G())return;const r=ROUTES.find(x=>x.id===d.id),e=r&&busIn(r);if(!e)return;e.out=nowT();e.outBy=S.user.n;
  audit(`Gate: ${busName(r)} (${busReg(r)}) out at ${e.out}`,"Staff only");toast(busName(r)+" out at "+e.out);save();};

/* ================= the log: security, principal and director ================= */
const COLS=[["date","Date"],["kind","Type"],["name","Visitor"],["count","People"],["meet","To meet"],["vno","Vehicle no."],["vtype","Vehicle type"],["driver","Driver"],["phone","Phone"],["purpose","Purpose"],["kids","Students on bus"],["in","In"],["out","Out"],["by","Entered by"],["outBy","Out by"]];
const KT={visitor:"Visitor",vehicle:"Vehicle",bus:"School bus"};
const csvOf=items=>items.map(x=>COLS.map(([k])=>k==="kind"?KT[x.kind]||x.kind:k==="date"?nice(x.date):x[k]==null?"":x[k]));
const mName=ym=>{const [y,m]=ym.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"});};
PAGES.glog={name:"Log",icon:"clip",mod:"core",title:"Gate log",sub:"Every visitor, vehicle and school bus written at the gate. Download any day or the whole month.",
  view(){
    const days=[...new Set(GATELOG.map(x=>x.date))].sort().reverse();const day=days.includes(S.ui.glD)?S.ui.glD:(days[0]||T());
    const k=["all","visitor","vehicle","bus"].includes(tab("glK","all"))?tab("glK","all"):"all";
    const items=GATELOG.filter(x=>x.date===day&&(k==="all"||x.kind===k)).slice().sort((a,b)=>b.in.localeCompare(a.in));
    const ym=day.slice(0,7),monthN=GATELOG.filter(x=>x.date.startsWith(ym)).length;
    const row=x=>`<tr><td>${pill(KT[x.kind],x.kind==="bus"?"info":x.kind==="vehicle"?"warn":"mute")}</td><td class="ge-who">${x.kind==="visitor"?`<b>${esc(x.name)}</b>${x.count>1?` <small>+${x.count-1}</small>`:""}<small>${esc(x.phone||"")}${x.meet?" · to meet "+esc(x.meet):""}</small>`:`<b class="mono">${esc(x.vno)}</b><small>${esc(x.vtype||"")}${x.driver?" · "+esc(x.driver):""}${x.kids!=null&&x.kids!==""?" · "+x.kids+" students":""}</small>`}</td><td class="wrap">${esc(x.purpose||"—")}</td><td class="nowrap">${esc(x.in)}</td><td class="nowrap">${x.out?esc(x.out):pill("Inside","acc")}</td><td>${esc(x.by||"")}</td></tr>`;
    const reps=(typeof GATE_REPORTS!=="undefined"?GATE_REPORTS:[]);
    return page(`<div class="ad-bar">${selectUI("glD","Day",(days.length?days:[T()]).map(x=>[x,nice(x)+(x===T()?" (today)":"")]),day)}${selectUI("glK","Show",[["all","Everything"],["visitor","Visitors"],["vehicle","Vehicles"],["bus","School buses"]],"all")}
        <div class="row ad-btns"><button class="btn" data-act="glCsv" data-d="${day}" data-k="${k}">Download this day</button><button class="btn primary" data-act="glMonth" data-m="${ym}">Download ${esc(mName(ym))} (${monthN})</button></div></div>
      <div class="grid g4">${stat("Visitors",GATELOG.filter(x=>x.date===day&&x.kind==="visitor").length,inside("visitor").length+" inside now")}${stat("Vehicles",GATELOG.filter(x=>x.date===day&&x.kind==="vehicle").length,inside("vehicle").length+" inside now")}${stat("School bus trips",GATELOG.filter(x=>x.date===day&&x.kind==="bus").length,inside("bus").length+" in campus now")}${stat("Kept here",days.length+" day"+(days.length===1?"":"s"),"the last 30 days")}</div>
      ${items.length?`<div class="tablewrap">${table(["Type","Who / vehicle","Purpose","In","Out","Written by"],items.map(row),760)}</div>`:card(`<div class="empty">Nothing written down for ${nice(day)}.</div>`)}
      ${reps.length?block("Monthly registers sent to HR",regList(reps,false)):""}
      ${note("Kept for 30 days","At the start of each month the whole of the last month's register is saved and sent to HR to print. Entries older than 30 days are then deleted from here automatically. Download a day or a month any time.","blue")}`);
  }};
ACT.glCsv=d=>{const items=GATELOG.filter(x=>x.date===d.d&&(d.k==="all"||x.kind===d.k)).sort((a,b)=>a.in.localeCompare(b.in));
  if(!items.length){toast("Nothing to download for this day");return;}csvDownload("gate-log-"+d.d+".csv",COLS.map(c=>c[1]),csvOf(items));};
ACT.glMonth=d=>{location.href="/api/gate-report/current?m="+encodeURIComponent(d.m);};

/* the monthly registers: list with download and print */
function regList(reps,big){
  return mob(`<div class="ec-mlist">${reps.map(r=>`<div class="ec-mrow"><div><b>${esc(r.name)}</b><span>${r.count} entries · ${r.visitors||0} visitors · ${r.vehicles||0} vehicles · ${r.buses||0} bus trips</span><span>Made ${esc(r.made)}</span></div><div class="acts"><a class="btn sm" href="/api/gate-report/${r.month}" download>Download</a><button class="btn sm primary" data-act="grPrint" data-m="${r.month}">Print</button></div></div>`).join("")}</div>`)+
    desk(table(["Month","Entries","Visitors","Vehicles","Bus trips","Made",""],reps.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td class="num">${r.count}</td><td class="num">${r.visitors||0}</td><td class="num">${r.vehicles||0}</td><td class="num">${r.buses||0}</td><td class="nowrap">${esc(r.made)}</td><td><div class="acts"><a class="btn sm" href="/api/gate-report/${r.month}" download>Download</a><button class="btn sm primary" data-act="grPrint" data-m="${r.month}">Print</button></div></td></tr>`),720));
}
ACT.grPrint=async d=>{toast("Getting the register…");
  try{const r=await apiCall("GET","/api/gate-report/"+(d.cur?"current?fmt=json&m="+d.m:d.m+"?fmt=json"));
    const rows=r.rows||[];
    openModal(()=>modalFrame("Gate register · "+esc(r.name),`<div class="gr-print"><div class="gr-head"><b>Vidyaa Vikas · Gate register</b><span>${esc(r.name)} · ${rows.length} entries</span></div>
      <table class="gr-t"><thead><tr><th>Date</th><th>Type</th><th>Who / vehicle</th><th>Purpose</th><th>In</th><th>Out</th><th>By</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${nice(x.date)}</td><td>${KT[x.kind]||x.kind}</td><td>${x.kind==="visitor"?esc(x.name)+(x.count>1?" (+"+(x.count-1)+")":"")+(x.meet?" · "+esc(x.meet):""):esc(x.vno)+(x.driver?" · "+esc(x.driver):"")+(x.kids!=null&&x.kids!==""?" · "+x.kids+" students":"")}</td><td>${esc(x.purpose||"")}</td><td>${esc(x.in)}</td><td>${esc(x.out||"—")}</td><td>${esc(x.by||"")}</td></tr>`).join("")||`<tr><td colspan="7">No entries.</td></tr>`}</tbody></table>
      <div class="gr-sign"><span>Checked by (HR)</span><span>Principal</span></div></div>`,{actions:`<button class="btn" data-act="closeModal">Close</button><button class="btn primary" onclick="vvPrintSel('.gr-print')">Print</button>`}),{wide:true});}
  catch(e){toast(e.message);}};

/* ================= HR: monthly gate registers ================= */
PAGES.hgate={name:"Gate registers",icon:"clip",mod:"core",title:"Gate registers",sub:"Each month the gate register is sent here by itself. Download or print it for the file.",
  view(){
    const reps=(typeof GATE_REPORTS!=="undefined"?GATE_REPORTS:[]),ym=T().slice(0,7);
    return page(`${reps.length?block("Monthly registers",regList(reps,true),reps.length+""):card(`<div class="empty">No monthly register yet. The first one arrives at the start of next month.</div>`)}
      ${block("This month so far",card(`<div class="row c" style="justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>${esc(mName(ym))}</b><div class="sub">Still being written at the gate</div></div><div class="acts"><a class="btn" href="/api/gate-report/current?m=${ym}" download>Download</a><button class="btn primary" data-act="grPrint" data-cur="1" data-m="${ym}">Print</button></div></div>`))}
      ${note("How it works","Security writes every visitor, vehicle and school bus at the gate. At the start of each month the whole of last month's register is saved and sent here, and you get a message. The gate keeps only the last 30 days.","blue")}`);
  }};
})();
