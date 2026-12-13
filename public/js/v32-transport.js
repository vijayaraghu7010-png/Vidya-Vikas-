/* v32 · Transport portal (transport head): only four screens
   Vehicles      : add a vehicle with its route, stops, driver and papers
   Tracking      : every vehicle on one screen, or one vehicle at a time
   Bill requests : fuel, repair and other bills go to the accountant to pay
   Drivers       : add drivers and bus attendants, mark their attendance every day; it flows into their salary
   GPS is not connected yet: the map position is a demonstration. */
(function(){
const page=h=>`<div class="ec-page ad-page sp-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const TR=()=>["transport","principal"].includes(roleKey());
const BUS_KINDS=["driver","attendant"];
const crew=()=>WORKERS.filter(w=>BUS_KINDS.includes(w.kind)&&!w.left);
const drvOf=r=>WORKERS.find(w=>w.id===r.driverId)||WORKERS.find(w=>w.kind==="driver"&&w.n===r.driver)||null;
const attOf=r=>WORKERS.find(w=>w.id===r.attendantId)||WORKERS.find(w=>w.kind==="attendant"&&w.n===r.attendant)||null;
const regOf=r=>r.reg||String(r.bus.split("·")[1]||r.bus).trim();
const vName=r=>String(r.bus.split("·")[0]).trim();
const n0=v=>{const x=Math.round(+v);return isFinite(x)&&x>0?x:0;};
const stampNow=()=>{const d=new Date();return d.getDate()+" "+MONTHS[d.getMonth()]+" "+now();};
const BILL_TYPES=["Fuel","Repair","Tyre","Service","Insurance","FC (fitness)","Road tax","Permit","Other"];
const BILL_TONE={pending:"warn",paid:"ok",rejected:"bad"};

OFFICE_ROLES.transport.menu=[["Transport",["trveh","trtrack","trbills","trdrv"]]];

/* ---------- vehicles ---------- */
PAGES.trveh={name:"Vehicles",icon:"bus",mod:"core",title:"Vehicles",sub:"Every school vehicle with its route, stops, driver and papers.",
  view(){
    const paper=id=>BUS_PAPERS.find(p=>p.id===id)||{};
    const pp=d=>{if(!d)return pill("not entered","mute");const n=daysFrom(d);return n==null?pill(d):n<0?pill("Expired "+d,"bad"):n<=45?pill(d+" · "+n+" days","warn"):pill(d,"ok");};
    return page(`<div class="row">${TR()?`<button class="btn primary" data-act="trVehNew">Add vehicle</button>`:""}<span class="sub">${ROUTES.length} vehicles · ${STUDENTS.filter(s=>s.route).length} students use school transport</span></div>
      ${mob(`<div class="ec-mlist">${ROUTES.map(r=>{const d=drvOf(r);return `<div class="ec-mrow"><div><b>${esc(vName(r))} · ${esc(regOf(r))}</b><span>${r.id} · ${STUDENTS.filter(s=>s.route===r.id).length} students${r.seats?" / "+r.seats+" seats":""}</span><span>Driver ${esc(d?d.n:r.driver||"—")} · ${esc((d&&d.phone)||r.phone||"")}</span></div>${TR()?`<button class="btn sm" data-act="trVehEdit" data-id="${r.id}">Edit</button>`:""}</div>`;}).join("")}</div>`)}
      ${desk(table(["Vehicle","Route","Driver","Attendant","#Students","Stops","FC","Insurance",""],ROUTES.map(r=>{const d=drvOf(r),a=attOf(r),p=paper(r.id);
        return `<tr><td><b>${esc(regOf(r))}</b><div class="sub">${esc(vName(r))}${r.type?" · "+esc(r.type):""}${r.seats?" · "+r.seats+" seats":""}</div></td><td>${r.id}</td><td>${esc(d?d.n:r.driver||"—")}<div class="sub mono">${esc((d&&d.phone)||r.phone||"")}</div></td><td>${esc(a?a.n:r.attendant||"—")}</td>
          <td class="num">${STUDENTS.filter(s=>s.route===r.id).length}</td><td class="wrap sub">${(r.stops||[]).map(esc).join(" → ")}</td><td>${pp(p.fc)}</td><td>${pp(p.ins)}</td><td>${TR()?`<button class="btn sm" data-act="trVehEdit" data-id="${r.id}">Edit</button>`:""}</td></tr>`;}),1100))}
      ${note("Papers","FC, insurance and road tax dates are also kept by the accountant in Transport accounts. Both get a reminder 45 days before a paper expires.","blue")}`);
  }};
function vehForm(r){
  const drivers=crew().filter(w=>w.kind==="driver"),atts=crew().filter(w=>w.kind==="attendant"),p=r?BUS_PAPERS.find(x=>x.id===r.id)||{}:{};
  const iso=s=>{const x=toDate(s);return x?x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"):"";};
  return `<form data-form="trVehSave" class="formgrid"><input type="hidden" name="id" value="${r?r.id:""}">
    <div class="field"><label for="tv-r">Registration number</label><input id="tv-r" name="reg" required value="${esc(r?regOf(r):"")}" placeholder="e.g. TN-45-AB-1234" autocapitalize="characters"></div>
    <div class="field"><label for="tv-n">Name</label><input id="tv-n" name="name" value="${esc(r?vName(r):"Bus "+(ROUTES.length+1))}"></div>
    <div class="field"><label for="tv-t">Type</label><select id="tv-t" name="type">${opts(["Bus","Mini bus","Van","Car"],r&&r.type||"Bus")}</select></div>
    <div class="field"><label for="tv-s">Seats</label><input id="tv-s" name="seats" type="number" min="1" max="90" value="${r&&r.seats||40}"></div>
    <div class="field full"><label for="tv-st">Stops in order (one per line or separated by commas)</label><textarea id="tv-st" name="stops" rows="3" required>${esc(r?(r.stops||[]).join("\n"):"")}</textarea></div>
    <div class="field"><label for="tv-d">Driver</label><select id="tv-d" name="driver">${opts([["","Not given yet"],...drivers.map(w=>[w.id,w.n+(w.route&&(!r||w.route!==r.id)?" · now "+w.route:"")])],r?(drvOf(r)||{}).id||"":"")}</select></div>
    <div class="field"><label for="tv-a">Bus attendant</label><select id="tv-a" name="att">${opts([["","Not given yet"],...atts.map(w=>[w.id,w.n+(w.route&&(!r||w.route!==r.id)?" · now "+w.route:"")])],r?(attOf(r)||{}).id||"":"")}</select></div>
    <div class="field"><label for="tv-fc">FC valid till</label><input id="tv-fc" type="date" name="fc" value="${iso(p.fc)}"></div>
    <div class="field"><label for="tv-in">Insurance valid till</label><input id="tv-in" type="date" name="ins" value="${iso(p.ins)}"></div>
    <div class="field"><label for="tv-tx">Road tax paid till</label><input id="tv-tx" type="date" name="tax" value="${iso(p.tax)}"></div>
    <div class="field"><label for="tv-pm">Permit valid till</label><input id="tv-pm" type="date" name="permit" value="${iso(r&&r.papers&&r.papers.permit)}"></div>
    <div class="field full"><button class="btn primary">${r?"Save":"Add vehicle"}</button></div></form>`;
}
ACT.trVehNew=()=>openModal(()=>modalFrame("Add vehicle",vehForm(null),{sub:"Add drivers first in Drivers, then choose them here"}));
ACT.trVehEdit=d=>{const r=ROUTES.find(x=>x.id===d.id);if(r)openModal(()=>modalFrame("Edit "+esc(regOf(r)),vehForm(r),{sub:r.id+" · "+STUDENTS.filter(s=>s.route===r.id).length+" students"}));};
FORM.trVehSave=d=>{
  const reg=String(d.reg||"").trim().toUpperCase(),stops=String(d.stops||"").split(/\n|,/).map(x=>x.trim()).filter(Boolean);
  if(!reg){toast("Enter the registration number");return;}if(!stops.length){toast("Enter at least one stop");return;}
  if(ROUTES.some(r=>r.id!==d.id&&regOf(r).replace(/\W/g,"")===reg.replace(/\W/g,""))){toast(reg+" is already on the list");return;}
  let r=d.id?ROUTES.find(x=>x.id===d.id):null;const isNew=!r;
  if(isNew){let n=ROUTES.length+1;while(ROUTES.some(x=>x.id==="R"+n))n++;r={id:"R"+n,status:"At school",eta:0,papers:{}};ROUTES.push(r);}
  const old=r.stops||[];
  Object.assign(r,{bus:(String(d.name||"").trim()||"Bus "+r.id.slice(1))+" · "+reg,reg,type:d.type,seats:n0(d.seats)||null,stops});
  if(!isNew&&old.length>stops.length)STUDENTS.filter(s=>s.route===r.id&&s.stop>=stops.length).forEach(s=>{s.stop=stops.length-1;});
  const setCrew=(key,idKey,nameKey,kind)=>{const w=d[key]?WORKERS.find(x=>x.id===d[key]):null;
    WORKERS.filter(x=>x.kind===kind&&x.route===r.id&&(!w||x.id!==w.id)).forEach(x=>{x.route=null;});
    if(w){ROUTES.forEach(o=>{if(o.id!==r.id&&o[idKey]===w.id){o[idKey]=null;o[nameKey]="—";}});w.route=r.id;r[idKey]=w.id;r[nameKey]=w.n;if(kind==="driver"&&w.phone)r.phone=w.phone;}
    else{r[idKey]=null;r[nameKey]="—";}};
  setCrew("driver","driverId","driver","driver");setCrew("att","attendantId","attendant","attendant");
  r.papers=Object.assign({},r.papers||{},{permit:d.permit?isoLong(d.permit):(r.papers||{}).permit||"",fitness:d.fc?isoLong(d.fc):(r.papers||{}).fitness||"",insurance:d.ins?isoLong(d.ins):(r.papers||{}).insurance||"",licence:(()=>{const w=WORKERS.find(x=>x.id===r.driverId);return w&&w.licTill||(r.papers||{}).licence||"";})()});
  let p=BUS_PAPERS.find(x=>x.id===r.id);if(!p){p={id:r.id};BUS_PAPERS.push(p);}
  if(d.fc)p.fc=isoLong(d.fc);if(d.ins)p.ins=isoLong(d.ins);if(d.tax)p.tax=isoLong(d.tax);
  closeModal();audit((isNew?"Added vehicle ":"Updated vehicle ")+r.id+" "+reg,"Staff only");toast(isNew?"Vehicle "+r.id+" added":"Saved");save();
};

/* ---------- tracking ---------- */
const stat3=x=>x.eta?["Delayed "+x.eta+" min","warn"]:/Reached|At school/.test(x.status||"")?["At school","ok"]:["On route","info"];
PAGES.trtrack={name:"Tracking",icon:"gate",mod:"core",title:"Vehicle tracking",sub:"All vehicles on one screen, or one vehicle at a time. The position is a demonstration until GPS devices are connected.",
  view(){
    const mode=tab("trMode","all");
    const seg=`<div class="seg ad-seg">${[["all","All vehicles"],["one","One by one"]].map(([v,l])=>`<button class="segbtn${mode===v?" on":""}" data-ui="trMode:${v}" aria-pressed="${mode===v}">${l}</button>`).join("")}</div>`;
    const kids=r=>STUDENTS.filter(s=>s.route===r.id),on=r=>kids(r).filter(s=>BOARDED[s.id]).length;
    if(mode==="all")return page(seg+`<div class="tr-grid">${ROUTES.map(r=>{const [s,t]=stat3(r),d=drvOf(r);return `<div class="card tr-card"><div class="tr-hd"><div><b>${esc(regOf(r))}</b><span>${r.id} · ${esc(d?d.n:r.driver||"—")}</span></div>${pill(s,t)}</div>${busMap(r)}<div class="tr-ft"><span><b>${on(r)} / ${kids(r).length}</b> on board</span><button class="btn sm" data-act="trOne" data-id="${r.id}">Open</button></div></div>`;}).join("")}</div>`);
    const i=Math.max(0,ROUTES.findIndex(x=>x.id===tab("trr",ROUTES[0].id))),r=ROUTES[i]||ROUTES[0];if(!r)return page(seg+note("No vehicles","Add a vehicle first.","blue"));
    const ks=kids(r).sort((a,b)=>a.stop-b.stop),d=drvOf(r),a=attOf(r),[s,t]=stat3(r);
    return page(seg+`<div class="row tr-nav"><button class="btn" data-act="trStep" data-n="-1" aria-label="Previous vehicle">‹ Previous</button><b>${i+1} of ${ROUTES.length}</b><button class="btn" data-act="trStep" data-n="1" aria-label="Next vehicle">Next ›</button></div>
      <div class="tiles">${ROUTES.map(x=>{const [ss,tt]=stat3(x);return `<button class="tile t-${tt==="warn"?"orange":tt==="ok"?"green":"blue"}" data-ui="trr:${x.id}" aria-pressed="${x.id===r.id}"><header>${x.id} · ${ss}</header><div><b>${esc(regOf(x))}</b><small>${kids(x).length} students</small></div></button>`;}).join("")}</div>
      <div class="grid split">${block(esc(vName(r))+" · "+esc(regOf(r)),busMap(r),pill(s,t)+" · driver "+esc(d?d.n:r.driver||"—")+(d&&d.phone?" · "+esc(d.phone):"")+(a?" · attendant "+esc(a.n):""))}
      ${block("Boarding list by stop",(r.stops||[]).map((stop,j)=>{const l=ks.filter(k=>k.stop===j);return `<div class="card" style="margin-bottom:8px"><b>${j+1}. ${esc(stop)}</b><div class="sub">${l.length?l.map(k=>`${esc(k.name)} (${k.cls}) ${BOARDED[k.id]?"· on board "+BOARDED[k.id]:isAbsentToday(k)?"· absent today":"· not boarded"}`).join("<br>"):"No students"}</div></div>`;}).join(""))}</div>`);
  }};
ACT.trOne=d=>{S.ui.trMode="one";S.ui.trr=d.id;render(true);};
ACT.trStep=d=>{const i=ROUTES.findIndex(x=>x.id===tab("trr",ROUTES[0].id));const n=(i+(+d.n)+ROUTES.length)%ROUTES.length;S.ui.trr=ROUTES[n].id;render(true);};

/* ---------- bill requests ---------- */
PAGES.trbills={name:"Bill requests",icon:"money",mod:"core",title:"Bill requests",sub:"Send fuel, repair and other vehicle bills to the accountant. You see when each one is paid.",
  view(){
    const list=TBILLS.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.id).localeCompare(String(a.id)));
    const pend=list.filter(b=>b.status==="pending");
    return page(`<div class="grid g3">${stat("Waiting for the accountant",pend.length,inr(sum(pend.map(b=>+b.amount))))}${stat("Paid this month",inr(sum(list.filter(b=>b.status==="paid"&&String(b.date).slice(0,7)===todayISO.slice(0,7)).map(b=>+b.amount))),"")}${stat("Rejected",list.filter(b=>b.status==="rejected").length,"")}</div>
      ${TR()?block("New bill",card(`<form data-form="trBill" class="formgrid">
        <div class="field"><label for="tb-d">Bill date</label><input id="tb-d" name="date" type="date" value="${todayISO}" max="${todayISO}" required></div>
        <div class="field"><label for="tb-v">Vehicle</label><select id="tb-v" name="bus">${opts(ROUTES.map(r=>[r.id,r.id+" · "+regOf(r)]))}</select></div>
        <div class="field"><label for="tb-t">For</label><select id="tb-t" name="type">${opts(BILL_TYPES)}</select></div>
        <div class="field"><label for="tb-a">Amount (₹)</label><input id="tb-a" name="amount" type="number" min="1" required></div>
        <div class="field full"><label for="tb-n">Details</label><input id="tb-n" name="note" placeholder="e.g. Diesel 45 litres, Indian Oil, Bill 4521" maxlength="160"></div>
        <div class="field full"><label for="tb-f">Bill photo or PDF</label><input id="tb-f" type="file" name="file" accept="image/*,application/pdf"></div>
        <div class="field"><button class="btn primary">Send to accountant</button></div></form>`,"sheet")):""}
      ${block("Bills",billList(list,false),list.length+"")}`);
  }};
function billList(list,acc){
  const file=b=>b.file?` <a class="sub" href="/api/file/${esc(b.file.id)}" download>bill file</a>`:"";
  const act=b=>acc&&b.status==="pending"?`<div class="acts"><button class="btn sm primary" data-act="trBillPay" data-id="${b.id}">Pay</button><button class="btn sm danger" data-act="trBillNo" data-id="${b.id}">Reject</button></div>`
    :b.status==="pending"&&!acc&&b.by===S.user.id?`<span class="sub">waiting</span>`:b.status!=="pending"?`<span class="sub">${esc(b.decidedBy||"")}${b.voucher?" · "+esc(b.voucher):""}${b.reason?" · "+esc(b.reason):""}</span>`:"";
  return mob(`<div class="ec-mlist">${list.map(b=>`<div class="ec-mrow"><div><b>${esc(b.type)} · ${inr(+b.amount)}</b><span>${b.id} · ${b.bus} · ${isoShort(b.date)}</span><span>${esc(b.note||"")}${file(b)}</span>${pill(b.status,BILL_TONE[b.status])}</div>${act(b)}</div>`).join("")||`<p class="sub">No bills yet.</p>`}</div>`)
    +desk(table(["Bill","Date","Vehicle","For","Details","#Amount","Status",""],list.map(b=>`<tr><td class="mono">${b.id}</td><td class="nowrap">${isoShort(b.date)}</td><td>${b.bus}</td><td>${esc(b.type)}</td><td class="wrap sub">${esc(b.note||"")}${file(b)}</td><td class="num">${inr(+b.amount)}</td><td>${pill(b.status,BILL_TONE[b.status])}</td><td>${act(b)}</td></tr>`),900));
}
FORM.trBill=async(d,f)=>{
  const amount=n0(d.amount);if(!amount||!d.date){toast("Enter the date and amount");return;}
  let file=null;const fe=f.querySelector("input[type=file]");
  if(fe&&fe.files&&fe.files[0]){try{const r=await uploadFile(fe.files[0]);file={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  const id="TB-"+(Math.max(0,...TBILLS.map(b=>+String(b.id).split("-")[1]||0))+1);
  TBILLS.unshift({id,date:d.date,bus:d.bus,type:d.type,amount,note:String(d.note||"").trim(),...(file?{file}:{}),by:S.user.id,at:stampNow(),status:"pending"});
  audit(`Sent bill ${id} (${d.type} ${inr(amount)}, ${d.bus}) to the accountant`,"Staff only");toast("Sent to the accountant");save();
};
/* the accountant's side: a tab in Transport accounts */
{const old=PAGES.transacc.view;PAGES.transacc.view=function(){
  const t=tab("tatab","papers"),p=TBILLS.filter(b=>b.status==="pending").length;
  let h;
  if(t==="bills"){S.ui.tatab="papers";h=old.call(this);S.ui.tatab="bills";}else h=old.call(this);
  h=h.replace(/(<div class="subtabs"[^>]*>)([\s\S]*?)(<\/div>)/,(m,a,b,c)=>a+(t==="bills"?b.replace(/aria-selected="true"/g,'aria-selected="false"'):b)+`<button type="button" role="tab" data-ui="tatab:bills" aria-selected="${t==="bills"}">Bill requests${p?" ("+p+")":""}</button>`+c);
  if(t!=="bills")return h;
  const tabsOnly=(h.match(/^<div class="subtabs"[\s\S]*?<\/div>/)||[""])[0];
  const acc=["accounts","principal"].includes(roleKey());
  const list=TBILLS.slice().sort((a,b)=>(a.status==="pending"?0:1)-(b.status==="pending"?0:1)||String(b.date).localeCompare(String(a.date)));
  return tabsOnly+`${p?note(p+" bills waiting","Paying a bill adds a voucher for that vehicle, so the monthly expense per bus stays right.","amber"):""}${billList(list,acc)}`;
};}
ACT.trBillPay=d=>{const b=TBILLS.find(x=>x.id===d.id);if(!b||b.status!=="pending")return;
  openModal(()=>modalFrame("Pay bill "+b.id,`<p>${esc(b.type)} · ${b.bus} · <b>${inr(+b.amount)}</b>${b.note?"<br><span class='sub'>"+esc(b.note)+"</span>":""}</p><form data-form="trBillPayGo" class="formgrid"><input type="hidden" name="id" value="${b.id}">
    <div class="field"><label for="bp-m">Paid by</label><select id="bp-m" name="mode">${opts(["Cash","Bank transfer","UPI","Cheque","Fuel card"])}</select></div><div class="field"><label for="bp-r">Reference (optional)</label><input id="bp-r" name="ref"></div>
    <div class="field full"><button class="btn primary">Mark paid and add voucher</button></div></form>`));};
FORM.trBillPayGo=d=>{const b=TBILLS.find(x=>x.id===d.id);if(!b||b.status!=="pending")return;
  const vt=VOUCHER_TYPES.includes(b.type)?b.type:"Other",vid=nid("VCH");
  VOUCHERS.unshift({id:vid,date:b.date,bus:b.bus,type:vt,amount:+b.amount,by:S.user.n,approvedBy:"Accountant",note:`${b.type}${b.note?" · "+b.note:""} · bill ${b.id} · ${d.mode}${d.ref?" "+d.ref:""}`});VOUCHERS.sort((x,y)=>y.date.localeCompare(x.date));
  Object.assign(b,{status:"paid",decidedBy:S.user.n,decidedAt:stampNow(),voucher:vid});
  closeModal();audit(`Paid transport bill ${b.id} ${inr(+b.amount)} (${vid})`,"Staff only");toast("Paid · voucher "+vid+" added");save();};
ACT.trBillNo=d=>{const b=TBILLS.find(x=>x.id===d.id);if(!b)return;openModal(()=>modalFrame("Reject bill "+b.id,`<form data-form="trBillNoGo" class="formgrid"><input type="hidden" name="id" value="${b.id}"><div class="field full"><label for="bn-r">Reason</label><input id="bn-r" name="reason" required></div><div class="field full"><button class="btn danger">Reject</button></div></form>`));};
FORM.trBillNoGo=d=>{const b=TBILLS.find(x=>x.id===d.id);if(!b||b.status!=="pending")return;if(!String(d.reason||"").trim()){toast("Give a reason");return;}
  Object.assign(b,{status:"rejected",decidedBy:S.user.n,decidedAt:stampNow(),reason:String(d.reason).trim()});closeModal();audit("Rejected transport bill "+b.id,"Staff only");toast("Rejected · the transport head is told");save();};

/* ---------- drivers and bus attendants ---------- */
PAGES.trdrv={name:"Drivers",icon:"staff",mod:"core",title:"Drivers and attendants",sub:"Add drivers and bus attendants and mark their attendance every day. Absent and half days reduce their salary.",
  view(){
    const date=tab("tdD",todayISO),ym=date.slice(0,7),list=crew().sort((a,b)=>a.kind.localeCompare(b.kind)||a.n.localeCompare(b.n));
    const D=S.ui.trDraft&&S.ui.trDraft.date===date?S.ui.trDraft:null,saved=id=>(SATT[date]||{})[id]||"P",code=id=>D&&D.m[id]?D.m[id]:saved(id);
    const absent=list.filter(w=>code(w.id)==="A").length,half=list.filter(w=>code(w.id)==="H").length,leave=list.filter(w=>code(w.id)==="L").length,nChg=D?Object.keys(D.m).length:0;
    const CODES=[["P","Present"],["A","Absent"],["H","Half day"],["L","Leave with pay"]];
    const row=w=>{const c=code(w.id),chg=D&&D.m[w.id];return `<div class="sp-att${chg?" chg":""}"><div class="sp-who"><b>${esc(w.n)}</b><span>${w.id} · ${w.kind==="driver"?"Driver":"Attendant"}${w.route?" · "+esc(w.route):""}</span></div>
      <div class="seg sp-seg" role="group" aria-label="Attendance of ${esc(w.n)}">${CODES.map(([k,l])=>`<button type="button" class="segbtn sp-${k}${c===k?" on":""}" data-act="trMark" data-id="${w.id}" data-c="${k}" aria-pressed="${c===k}" title="${l}"${TR()?"":" disabled"}>${k==="H"?"½":k}</button>`).join("")}</div></div>`;};
    const lic=w=>{if(w.kind!=="driver")return "";const n=daysFrom(w.licTill);return w.licTill?(n!=null&&n<0?pill("Licence expired "+w.licTill,"bad"):n!=null&&n<=45?pill("Licence till "+w.licTill,"warn"):`<span class="sub">licence till ${esc(w.licTill)}</span>`):pill("licence not entered","mute");};
    return page(`<div class="row">${TR()?`<button class="btn primary" data-act="trDrvNew">Add driver or attendant</button>`:""}<span class="sub">${list.filter(w=>w.kind==="driver").length} drivers · ${list.filter(w=>w.kind==="attendant").length} attendants</span></div>
      ${block("Attendance",`<div class="ad-bar"><div class="field"><label for="td-d">Date</label><input id="td-d" type="date" data-set="tdD" value="${esc(date)}" max="${todayISO}"></div><span class="sub">${list.length-absent-half-leave} present · ${absent} absent · ${half} half day · ${leave} leave · ${TR()?"tap to mark, then press Save attendance":"P present, A absent, ½ half day, L leave with pay"}</span></div>
        <div class="sp-attlist">${list.map(row).join("")}</div>
        ${TR()?`<div class="sp-savebar${nChg?" on":""}" role="region" aria-label="Save attendance"><span>${nChg?`<b>${nChg} change${nChg>1?"s":""} not saved yet</b>`:S.ui.trSaved&&S.ui.trSaved.date===date?`✓ Saved at ${esc(S.ui.trSaved.at)}`:"No changes"}</span><div class="acts">${nChg?`<button class="btn" data-act="trUndo">Undo</button>`:""}<button class="btn primary" data-act="trSave"${nChg?"":" disabled"}>Save attendance</button></div></div>`:""}`)}
      ${block("Salary link · "+monName(ym),table(["Name","Work","Vehicle","#Loss of pay days","#Con. pay","#Net pay (so far)","",""],list.map(w=>{const p=payBase(w),r=payCalc({...p,lop:lopFor(w.id,ym,SATT,SATT_MONTH),days:daysIn(ym)});
        return `<tr><td><b>${esc(w.n)}</b><div class="sub mono">${w.id}${w.phone?" · "+esc(w.phone):""}</div></td><td>${w.kind==="driver"?"Driver":"Attendant"}</td><td>${esc(w.route||"—")}</td><td class="num">${r.lop||""}</td><td class="num">${inr(p.con)}</td><td class="num"><b>${inr(r.net)}</b></td><td>${lic(w)}</td><td>${TR()?`<button class="btn sm" data-act="trDrvEdit" data-id="${w.id}">Edit</button>`:""}</td></tr>`;}),860),"the admin sends the month's salary to the accountant")}`);
  }};
const monName=ym=>{const [y,m]=ym.split("-").map(Number);return ["January","February","March","April","May","June","July","August","September","October","November","December"][m-1]+" "+y;};
ACT.trMark=d=>{if(!TR())return;const date=tab("tdD",todayISO);
  const D=S.ui.trDraft&&S.ui.trDraft.date===date?S.ui.trDraft:(S.ui.trDraft={date,m:{}});
  if(((SATT[date]||{})[d.id]||"P")===d.c)delete D.m[d.id];else D.m[d.id]=d.c;render(true);};
ACT.trSave=()=>{if(!TR())return;const D=S.ui.trDraft;if(!D||!Object.keys(D.m).length)return;
  Object.entries(D.m).forEach(([id,c])=>window.vvAttSet(D.date,id,c));
  const day=SATT[D.date]||{},ids=new Set(crew().map(w=>w.id)),n=k=>Object.entries(day).filter(([id,v])=>ids.has(id)&&v===k).length;
  audit(`Saved drivers' and attendants' attendance for ${D.date}: ${n("A")} absent, ${n("H")} half day, ${n("L")} on leave`,"Staff only");
  S.ui.trSaved={date:D.date,at:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})};S.ui.trDraft=null;toast("Attendance saved");save();};
ACT.trUndo=()=>{S.ui.trDraft=null;render(true);};
ACT.trDrvNew=()=>openModal(()=>modalFrame("Add driver or attendant",window.vvWorkerForm(null,BUS_KINDS),{sub:"A staff ID is given automatically · drivers don't log in"}));
ACT.trDrvEdit=d=>{const w=WORKERS.find(x=>x.id===d.id);if(w)openModal(()=>modalFrame("Edit "+esc(w.n),window.vvWorkerForm(w,BUS_KINDS),{sub:w.id+" · pay changes need the director once a salary has been released"}));};
})();
