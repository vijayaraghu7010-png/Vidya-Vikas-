/* v99 · Transport expenses and vehicle history
   Transport head → "Expenses" (page trexp; the old Bill requests page stays off with the other money screens, v52):
     Write a bill (item rows, total worked out) or Attach a bill (photo / PDF). There is no accountant now, so a bill is recorded as spent.
     expense history with filters, and the overall spend with charts.
   Director, principal and transport head → tap any vehicle for its complete history:
     trips = the bus goes OUT through the gate and comes back IN (security's gate log): OUT starts a trip, the next IN completes it.
     A bus out right now is "on a trip" and is counted when it comes back. Days it ran, expenses, papers.
   Gate entries older than 30 days are deleted by the server; it keeps each month's trips per bus in GATE_REPORTS[].trips. */
(function(){
if(typeof PAGES==="undefined"||typeof TBILLS==="undefined")return;
const regOf=r=>r.reg||String(String(r.bus||"").split("·")[1]||r.bus||"").trim();
const vName=r=>String(String(r.bus||"").split("·")[0]).trim();
const TYPES=["Fuel","Repair","Tyre","Service","Insurance","FC (fitness)","Road tax","Permit","Other"];
const TONE={pending:"ok",paid:"ok",rejected:"bad",recorded:"ok"};
const STAT={pending:"Recorded",paid:"Paid",rejected:"Rejected",recorded:"Recorded"};
const TRH=()=>roleKey()==="transport";
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const TODAY=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const n0=v=>{const x=+v;return isFinite(x)&&x>0?x:0;};
const rs=v=>"₹"+(+v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
const sumA=l=>l.reduce((s,b)=>s+(+b.amount||0),0);
const ym=s=>String(s||"").slice(0,7);
const thisYM=()=>TODAY().slice(0,7);
const mLabel=k=>{const [y,m]=k.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("en-IN",{month:"short",year:"2-digit"});};
const lastMonths=n=>{const out=[],d=new Date();d.setDate(1);for(let i=n-1;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push(x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0"));}return out;};
const dShort=iso=>{const d=new Date(iso+"T00:00");return isNaN(d)?esc(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const panel=(t,h,cls="")=>`<section class="card pv-ch ${cls}"><h3 class="pv-h">${esc(t)}</h3>${h}</section>`;
const kpis=list=>`<div class="pv-kpis">${list.map(([k,v,s,bad])=>`<div${bad?' class="bad"':""}><span>${esc(k)}</span><b>${v}</b>${s?`<small>${s}</small>`:""}</div>`).join("")}</div>`;
const VZ_=()=>window.VZ;

/* ---------------- trips from the gate log ---------------- */
/* one gate row = the bus came IN (in) and later left (out). A trip = left (out of one row) → came back (in of the next row). */
const tmin=s=>{const m=String(s||"").match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);if(!m)return 0;let h=+m[1];const ap=(m[3]||"").toLowerCase();if(ap==="pm"&&h<12)h+=12;if(ap==="am"&&h===12)h=0;return h*60+(+m[2]);};
const busRows=id=>(typeof GATELOG!=="undefined"?GATELOG:[]).filter(x=>x.kind==="bus"&&x.route&&(!id||x.route===id)).slice()
  .sort((a,b)=>String(a.route).localeCompare(String(b.route))||String(a.date).localeCompare(String(b.date))||tmin(a.in)-tmin(b.in));
function tripList(id){const rows=busRows(id),out=[];
  for(let i=1;i<rows.length;i++){const p=rows[i-1],c=rows[i];if(p.route===c.route&&p.out)out.push({route:c.route,date:c.date,outDate:p.date,out:p.out,outBy:p.outBy||"",in:c.in,by:c.by||"",kids:c.kids});}
  return out;}
function onTrip(id){const rows=busRows(id);const l=rows[rows.length-1];return l&&l.out?{route:id,date:l.date,out:l.out,outBy:l.outBy||""}:null;}
window.vvTripList=tripList;window.vvOnTrip=onTrip;
function tripsOf(id){
  const reps=(typeof GATE_REPORTS!=="undefined"?GATE_REPORTS:[]).filter(r=>r.trips&&r.trips[id]);
  const kept=new Set(reps.map(r=>r.month));
  const live=(typeof GATELOG!=="undefined"?GATELOG:[]).filter(x=>x.kind==="bus"&&x.route===id&&!kept.has(ym(x.date)));
  const outs=tripList(id).filter(t=>!kept.has(ym(t.date)));
  const byMonth={};reps.forEach(r=>{byMonth[r.month]={n:+r.trips[id].n||0,days:+r.trips[id].days||0};});
  const lm={};outs.forEach(x=>{const m=ym(x.date);(lm[m]=lm[m]||{n:0,d:new Set()}).n++;lm[m].d.add(x.date);});
  Object.entries(lm).forEach(([m,v])=>{byMonth[m]={n:v.n,days:v.d.size};});
  const total=Object.values(byMonth).reduce((s,v)=>s+v.n,0),days=Object.values(byMonth).reduce((s,v)=>s+v.days,0);
  const inNow=live.find(x=>!x.out);
  return {total,days,byMonth,live:live.slice().sort((a,b)=>(b.date+b.in).localeCompare(a.date+a.in)),outs,trips:outs,inNow,onTrip:onTrip(id)};
}

window.vvTrips=tripsOf;
/* ---------------- complete history of one vehicle ---------------- */
function vehHistory(r){
  const V=VZ_(),T=tripsOf(r.id),bills=TBILLS.filter(b=>b.bus===r.id).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.id).localeCompare(String(a.id)));
  const ok=bills.filter(b=>b.status!=="rejected"),paid=bills.filter(b=>b.status==="paid"),wait=bills.filter(b=>b.status==="pending");
  const mT=T.byMonth[thisYM()]||{n:0,days:0},spentM=sumA(ok.filter(b=>ym(b.date)===thisYM()));
  const perTrip=T.total?Math.round(sumA(ok)/T.total):0;
  const kids=STUDENTS.filter(s=>s.route===r.id).length;
  const days=[];for(let i=29;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"));}
  const byDay=days.map(k=>{const n=T.outs.filter(x=>x.date===k).length;return {k:String(+k.slice(8)),v:n,tip:dShort(k)+" · "+n+" trip"+(n===1?"":"s")};});
  const months=lastMonths(6);
  const tripM=months.map(m=>({k:mLabel(m),v:(T.byMonth[m]||{}).n||0}));
  const spendM=months.map(m=>({k:mLabel(m),v:sumA(ok.filter(b=>ym(b.date)===m)),tip:mLabel(m)+" · "+inr(sumA(ok.filter(b=>ym(b.date)===m)))}));
  const bt=TYPES.map(k=>({k,v:sumA(ok.filter(b=>b.type===k))})).filter(x=>x.v>0);
  const papers=(typeof BUS_PAPERS!=="undefined"&&BUS_PAPERS.find(p=>p.id===r.id))||{};
  const pp=(l,d)=>{if(!d)return `<div><small>${l}</small><b>—</b></div>`;const n=typeof daysFrom==="function"?daysFrom(d):null;return `<div class="${n!=null&&n<0?"bad":n!=null&&n<=45?"warn":""}"><small>${l}</small><b>${esc(d)}</b>${n!=null?`<i>${n<0?-n+" days over":n+" days left"}</i>`:""}</div>`;};
  const tripRows=[...(T.onTrip?[`<tr><td class="nowrap">${dShort(T.onTrip.date)}</td><td>${esc(T.onTrip.out)}</td><td>${pill("On the trip now","warn")}</td><td class="sub">${esc(T.onTrip.outBy)}</td></tr>`]:[]),
    ...T.trips.slice().reverse().slice(0,60).map(x=>`<tr><td class="nowrap">${dShort(x.date)}</td><td>${esc(x.out)}${x.outDate!==x.date?` <span class="sub">(${dShort(x.outDate)})</span>`:""}</td><td>${esc(x.in||"—")}</td><td class="sub">${esc([x.outBy,x.by].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(" · "))}</td></tr>`)];
  const past=Object.entries(T.byMonth).filter(([m])=>!T.outs.some(x=>ym(x.date)===m)).sort((a,b)=>b[0].localeCompare(a[0]));
  return `<div class="vhx">
    <header class="vh-head"><div class="vh-plate">${esc(regOf(r))}</div><div class="grow"><b>${esc(vName(r))}${r.type?" · "+esc(r.type):""}</b>
      <small>${esc(r.id)} · Driver ${esc(r.driver||"—")}${r.attendant?" · Attendant "+esc(r.attendant):""} · ${kids} students${r.seats?" / "+r.seats+" seats":""}</small></div>
      ${T.inNow?pill("In campus since "+T.inNow.in,"ok"):pill("Out on route","mute")}</header>
    ${kpis([["Trips in all",T.total.toLocaleString("en-IN"),"out of the gate and back in"],["Days it ran",T.days.toLocaleString("en-IN"),"days with a trip"],["This month",mT.n+" trips",mT.days+" days"],
      ["Spent in all",inr(sumA(ok)),ok.length+" bill"+(ok.length===1?"":"s")],["Spent this month",inr(spentM),""],["Cost per trip",T.total?inr(perTrip):"—","spend ÷ trips"]])}
    <div class="pv-grid">
      ${panel("Trips · last 30 days",V.bars(byDay,{label:"Trips each day",kLabel:"Day",vLabel:"Trips"}))}
      ${panel("Trips · last 6 months",V.bars(tripM,{label:"Trips each month",labels:"all",kLabel:"Month",vLabel:"Trips"}))}
      ${panel("Spend · last 6 months",V.bars(spendM,{label:"Spend each month",labels:"all",kLabel:"Month",vLabel:"Rupees",fmt:inr}))}
      ${panel("Spend by kind",bt.length?V.donut(bt,{label:"Spend by kind",center:inr(sumA(ok)),sub:"spent",fmt:inr}):`<p class="sub">No expenses yet.</p>`)}
    </div>
    <section class="vh-papers">${pp("FC (fitness)",papers.fc)}${pp("Insurance",papers.ins)}${pp("Road tax",papers.tax)}${pp("Permit",papers.permit)}</section>
    ${block("Expense history",bills.length?expTable(bills,{noBus:true}):`<p class="sub">No expenses written for this vehicle yet.</p>`,bills.length+" bills · "+inr(sumA(ok)))}
    ${block("Gate trips",(tripRows.length?table(["Date","Left the gate (OUT)","Came back (IN)","Security"],tripRows,620):`<p class="sub">No trips in the last 30 days. Security taps OUT when the bus leaves and IN when it comes back: that is one trip.</p>`)
      +(past.length?`<div class="vh-past">${past.map(([m,v])=>`<span><b>${esc(mLabel(m))}</b>${v.n} trips · ${v.days} days</span>`).join("")}</div>`:""),T.trips.length+" trips in the last 30 days")}
  </div>`;
}
ACT.vehHist=(d,el,e)=>{
  /* a call link or a chip inside a tappable card keeps working */
  const t=e&&e.target;if(t&&t.closest){const a=t.closest("a[href]");if(a&&el.contains(a)&&a!==el){location.href=a.href;return;}const u=t.closest("[data-ui]");if(u&&el.contains(u)&&u!==el){ACT.noop&&ACT.noop({},u);return;}}
  const r=ROUTES.find(x=>x.id===d.id);if(!r)return;
  if(!VZ_()){toast("Charts didn't load. Reload the page.");return;}
  openModal(()=>modalFrame(esc(regOf(r))+" · complete history",vehHistory(r),{sub:esc(vName(r))+" · "+esc(r.id)+" · trips are counted from the gate log"}),{wide:true});
};
READ_ACTS.add("vehHist");

/* ---------------- expense table and one bill ---------------- */
function expTable(list,o={}){
  const fileA=b=>b.file?`<a href="/api/file/${esc(b.file.id)}" target="_blank" rel="noopener" class="sub">📎 bill</a>`:"";
  return `<div class="ec-desk">${table(["Bill","Date",...(o.noBus?[]:["Vehicle"]),"For","Details","#Amount","Status",""],list.map(b=>`<tr><td class="mono">${esc(b.id)}</td><td class="nowrap">${dShort(b.date)}</td>${o.noBus?"":`<td>${esc(b.bus)}</td>`}<td>${esc(b.type)}</td>
    <td class="wrap sub">${b.lines&&b.lines.length?"✍️ "+b.lines.length+" item"+(b.lines.length>1?"s":"")+" · ":""}${esc(b.vendor?b.vendor+" · ":"")}${esc(b.note||"")} ${fileA(b)}</td><td class="num">${inr(+b.amount)}</td><td>${pill(STAT[b.status]||b.status,TONE[b.status])}</td>
    <td><button class="btn sm" data-act="txBill" data-id="${esc(b.id)}">View</button></td></tr>`),o.noBus?720:900)}</div>
    <div class="ec-mob"><div class="ec-mlist">${list.map(b=>`<button type="button" class="ec-mrow tx-mrow" data-act="txBill" data-id="${esc(b.id)}"><div><b>${esc(b.type)} · ${inr(+b.amount)}</b><span>${esc(b.id)} · ${o.noBus?"":esc(b.bus)+" · "}${dShort(b.date)}</span><span>${esc(b.vendor||b.note||"")}</span></div>${pill(STAT[b.status]||b.status,TONE[b.status])}</button>`).join("")}</div></div>`;
}
ACT.txBill=d=>{const b=TBILLS.find(x=>x.id===d.id);if(!b)return;const r=ROUTES.find(x=>x.id===b.bus);
  const img=b.file&&/\.(png|jpe?g|webp|gif)$/i.test(b.file.name||"");
  const by=(typeof OFFICE!=="undefined"&&OFFICE.find(o=>o.id===b.by))||{};
  const body=`<article class="tx-bill">
    <header><div><b>${esc(b.vendor||"Vehicle bill")}</b><small>${b.billNo?"Bill no. "+esc(b.billNo)+" · ":""}${dShort(b.date)}</small></div>${pill(STAT[b.status]||b.status,TONE[b.status])}</header>
    <div class="tx-bmeta"><span>Vehicle <b>${esc(r?regOf(r):b.bus)}</b> · ${esc(b.bus)}</span><span>For <b>${esc(b.type)}</b></span>${b.km?`<span>Odometer <b>${(+b.km).toLocaleString("en-IN")} km</b></span>`:""}${b.litres?`<span>Fuel <b>${esc(b.litres)} litres</b></span>`:""}</div>
    ${b.lines&&b.lines.length?`<table class="tx-lines nostack"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>${b.lines.map(l=>`<tr><td>${esc(l.item)}</td><td class="num">${esc(l.qty)}</td><td class="num">${rs(l.rate)}</td><td class="num">${rs((+l.qty)*(+l.rate))}</td></tr>`).join("")}</tbody></table>`:""}
    <div class="tx-total"><span>Total</span><b>${inr(+b.amount)}</b></div>
    ${b.note?`<p class="sub">${esc(b.note)}</p>`:""}
    ${b.file?(img?`<a href="/api/file/${esc(b.file.id)}" target="_blank" rel="noopener"><img class="tx-photo" src="/api/file/${esc(b.file.id)}" alt="Bill photo"></a>`:`<p><a class="btn sm" href="/api/file/${esc(b.file.id)}" target="_blank" rel="noopener">📎 Open the attached bill (${esc(b.file.name||"file")})</a></p>`):""}
    <footer class="sub">Written by ${esc(by.n||b.by||"")} · ${esc(b.at||"")}${["paid","rejected"].includes(b.status)?" · "+esc(STAT[b.status])+" by "+esc(b.decidedBy||"")+(b.voucher?" · "+esc(b.voucher):"")+(b.reason?" · "+esc(b.reason):""):""}</footer></article>`;
  openModal(()=>modalFrame("Bill "+esc(b.id),body,{sub:esc(b.type)+" · "+inr(+b.amount)}));};
READ_ACTS.add("txBill");

/* ---------------- overall spend (transport head and director) ---------------- */
function overall(){
  const V=VZ_(),ok=TBILLS.filter(b=>b.status!=="rejected"),yr=TODAY().slice(0,4);
  const months=lastMonths(12),totT=ROUTES.reduce((s,r)=>s+tripsOf(r.id).total,0);
  const byV=ROUTES.map(r=>{const l=ok.filter(b=>b.bus===r.id),t=tripsOf(r.id);return {r,amt:sumA(l),n:l.length,trips:t.total,month:sumA(l.filter(b=>ym(b.date)===thisYM()))};});
  const max=Math.max(1,...byV.map(x=>x.amt));
  return `${kpis([["Spent this year",inr(sumA(ok.filter(b=>String(b.date).startsWith(yr)))),""],["Spent this month",inr(sumA(ok.filter(b=>ym(b.date)===thisYM()))),""],
      ["Bills this month",ok.filter(b=>ym(b.date)===thisYM()).length,ok.length+" in all"],["Cost per trip",totT?inr(Math.round(sumA(ok)/totT)):"—",totT+" trips in all"]])}
    <div class="pv-grid">
      ${panel("Spend by kind",V.donut(TYPES.map(k=>({k,v:sumA(ok.filter(b=>b.type===k))})).filter(x=>x.v>0),{label:"Spend by kind",center:inr(sumA(ok)),sub:"in all",fmt:inr}))}
      ${panel("Spend by vehicle",V.hbars(byV.slice().sort((a,b)=>b.amt-a.amt).map(x=>({k:regOf(x.r),sub:x.r.id+" · "+x.n+" bills",v:x.amt,txt:inr(x.amt)})),{label:"Spend by vehicle",kLabel:"Vehicle",vLabel:"Rupees"}))}
      ${panel("Spend · last 12 months",V.bars(months.map(m=>({k:mLabel(m),v:sumA(ok.filter(b=>ym(b.date)===m)),tip:mLabel(m)+" · "+inr(sumA(ok.filter(b=>ym(b.date)===m)))})),{label:"Spend each month",kLabel:"Month",vLabel:"Rupees",fmt:inr}),"wide")}
    </div>
    <h3 class="tx-h">Every vehicle <small>tap one for its complete history</small></h3>
    <div class="tx-vgrid">${byV.map(x=>`<button type="button" class="tx-veh" data-act="vehHist" data-id="${esc(x.r.id)}"><span class="vh-plate sm">${esc(regOf(x.r))}</span><b>${esc(vName(x.r))} · ${esc(x.r.id)}</b>
      <span class="tx-vbar"><i style="width:${Math.round(x.amt*100/max)}%"></i></span><span class="tx-vrow"><span>${inr(x.amt)} in all</span><span>${inr(x.month)} this month</span></span><span class="tx-vrow"><span>${x.trips} trips</span><span>${x.trips?inr(Math.round(x.amt/x.trips))+" a trip":"—"}</span></span></button>`).join("")}</div>`;
}
function history(){
  const vs=ROUTES.map(r=>r.id),v=vs.includes(S.ui.txV)?S.ui.txV:"",ty=TYPES.includes(S.ui.txT)?S.ui.txT:"",st=["pending","paid","rejected","recorded"].includes(S.ui.txS)?S.ui.txS:"";
  const ms=[...new Set(TBILLS.map(b=>ym(b.date)))].filter(Boolean).sort().reverse(),m=ms.includes(S.ui.txM)?S.ui.txM:"";
  const q=String(S.ui.txQ||"").toLowerCase().trim();
  const L=TBILLS.filter(b=>(!v||b.bus===v)&&(!ty||b.type===ty)&&(!st||b.status===st)&&(!m||ym(b.date)===m)&&(!q||(b.id+" "+b.note+" "+(b.vendor||"")+" "+(b.billNo||"")+" "+(b.lines||[]).map(l=>l.item).join(" ")).toLowerCase().includes(q)))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.id).localeCompare(String(a.id)));
  return `<div class="formgrid tx-filt">
      <div class="field"><label for="tx-q">Search</label><input id="tx-q" type="search" data-set="txQ" value="${esc(S.ui.txQ||"")}" placeholder="Shop, bill no., item"></div>
      <div class="field"><label for="tx-v">Vehicle</label><select id="tx-v" data-set="txV">${opts([["","All vehicles"],...ROUTES.map(r=>[r.id,r.id+" · "+regOf(r)])],v)}</select></div>
      <div class="field"><label for="tx-t">For</label><select id="tx-t" data-set="txT">${opts([["","Everything"],...TYPES],ty)}</select></div>
      <div class="field"><label for="tx-m">Month</label><select id="tx-m" data-set="txM">${opts([["","All months"],...ms.map(x=>[x,mLabel(x)])],m)}</select></div>
      <div class="field"><label for="tx-s">Status</label><select id="tx-s" data-set="txS">${opts([["","Any status"],["recorded","Recorded"],["pending","Waiting"],["paid","Paid"],["rejected","Rejected"]],st)}</select></div></div>
    <div class="row"><span class="sub">${L.length} bills · ${inr(sumA(L.filter(b=>b.status!=="rejected")))} (rejected not counted)</span><span style="flex:1"></span><button class="btn sm" data-act="txCsv">Download (CSV)</button></div>
    ${L.length?expTable(L):card(`<div class="empty">No bills match.</div>`)}`;
}
ACT.txCsv=()=>csvDownload("vidyaa-vikas-vehicle-expenses.csv",["Bill","Date","Vehicle","For","Shop","Bill no.","Items","Odometer km","Litres","Amount","Status","Details"],
  TBILLS.map(b=>[b.id,b.date,b.bus,b.type,b.vendor||"",b.billNo||"",(b.lines||[]).map(l=>`${l.item} ${l.qty}×${l.rate}`).join("; "),b.km||"",b.litres||"",b.amount,STAT[b.status]||b.status,b.note||""]));
READ_ACTS.add("txCsv");

/* ---------------- write or attach a bill (transport head) ---------------- */
const lineRow=i=>`<tr><td><input name="li_i_${i}" maxlength="80" placeholder="${i===0?"e.g. Diesel":"Item"}" aria-label="Item ${i+1}"></td><td><input name="li_q_${i}" type="number" min="0" step="any" inputmode="decimal" placeholder="1" aria-label="Quantity ${i+1}"></td><td><input name="li_r_${i}" type="number" min="0" step="any" inputmode="decimal" placeholder="0" aria-label="Rate ${i+1}"></td><td class="num tx-lt">—</td></tr>`;
function writeForm(){
  return `<form data-form="txSave" class="tx-form card" id="txForm" autocomplete="off">
    <input type="hidden" name="mode" value="write">
    <div class="formgrid">
      <div class="field"><label for="tx-d">Bill date</label><input id="tx-d" name="date" type="date" value="${TODAY()}" max="${TODAY()}" required></div>
      <div class="field"><label for="tx-bv">Vehicle</label><select id="tx-bv" name="bus">${opts(ROUTES.map(r=>[r.id,r.id+" · "+regOf(r)]))}</select></div>
      <div class="field"><label for="tx-bt">For</label><select id="tx-bt" name="type">${opts(TYPES)}</select></div>
      <div class="field"><label for="tx-vn">Shop or garage</label><input id="tx-vn" name="vendor" maxlength="80" placeholder="e.g. Indian Oil, Gandhi Road"></div>
      <div class="field"><label for="tx-bn">Bill number</label><input id="tx-bn" name="billNo" maxlength="30" placeholder="optional"></div>
      <div class="field"><label for="tx-km">Odometer (km)</label><input id="tx-km" name="km" type="number" min="0" inputmode="numeric" placeholder="optional"></div>
      <div class="field"><label for="tx-l">Litres (fuel)</label><input id="tx-l" name="litres" type="number" min="0" step="any" inputmode="decimal" placeholder="optional"></div>
    </div>
    <div class="tx-write">
      <table class="tx-lines tx-edit nostack"><thead><tr><th>Item</th><th>Qty</th><th>Rate (₹)</th><th class="num">Amount</th></tr></thead><tbody id="txLines">${[0,1,2].map(lineRow).join("")}</tbody></table>
      <div class="row"><button type="button" class="btn sm" data-act="txLine">+ Add a line</button><span style="flex:1"></span><span class="tx-total"><span>Total</span><b id="txSum">₹0</b></span></div>
      <div class="field"><label for="tx-fw">Photo or PDF of the bill (optional)</label><input id="tx-fw" type="file" name="file_w" accept="image/*,application/pdf"></div>
    </div>
    <div class="field"><label for="tx-nt">Details</label><input id="tx-nt" name="note" maxlength="160" placeholder="e.g. Front tyre changed after puncture"></div>
    <div class="row"><button class="btn primary">Save the expense</button><small class="sub">It goes into the vehicle's history at once. The director and principal see it too.</small></div>
  </form>`;
}
ACT.txLine=()=>{const tb=document.getElementById("txLines");if(!tb)return;const n=tb.children.length;if(n>=30){toast("30 lines at most");return;}tb.insertAdjacentHTML("beforeend",lineRow(n));tb.lastElementChild.querySelector("input").focus();};
const linesOf=d=>{const out=[];for(let i=0;i<30;i++){const it=String(d["li_i_"+i]||"").trim(),q=+d["li_q_"+i],r=+d["li_r_"+i];if(!it&&!q&&!r)continue;out.push({item:it,qty:isFinite(q)&&q>0?q:0,rate:isFinite(r)&&r>=0?r:0});}return out;};
document.addEventListener("input",e=>{const f=e.target.closest&&e.target.closest("#txForm");if(!f||!/^li_/.test(e.target.name||""))return;
  let tot=0;f.querySelectorAll("#txLines tr").forEach(tr=>{const [i,q,r]=tr.querySelectorAll("input");const a=(+q.value||0)*(+r.value||0);tot+=a;tr.querySelector(".tx-lt").textContent=a?rs(a):"—";});
  const s=document.getElementById("txSum");if(s)s.textContent=inr(tot);});
FORM.txSave=async(d,f)=>{
  if(!d.date||!ROUTES.some(r=>r.id===d.bus)){toast("Choose the date and vehicle");return;}
  const mode=d.mode==="attach"?"attach":"write";let lines=[],amount=0;
  if(mode==="write"){lines=linesOf(d);if(!lines.length){toast("Write at least one item");return;}
    if(lines.some(l=>!l.item||!l.qty)){toast("Every line needs an item and a quantity");return;}
    amount=Math.round(lines.reduce((s,l)=>s+l.qty*l.rate,0));}
  else amount=Math.round(n0(d.amount));
  if(!amount){toast(mode==="write"?"The total is zero. Enter the rates.":"Enter the total amount");return;}
  const fe=f.querySelector(`input[name="${mode==="write"?"file_w":"file_a"}"]`),has=fe&&fe.files&&fe.files[0];
  if(mode==="attach"&&!has){toast("Attach the photo or PDF of the bill");return;}
  let file=null;if(has){try{const r=await uploadFile(fe.files[0]);file={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  const id="TB-"+(Math.max(0,...TBILLS.map(b=>+String(b.id).split("-")[1]||0))+1);
  const dd=new Date();const at=dd.getDate()+" "+MONTHS[dd.getMonth()]+" "+now();
  const b={id,date:d.date,bus:d.bus,type:TYPES.includes(d.type)?d.type:"Other",amount,mode,note:String(d.note||"").trim(),by:S.user.id,at,status:"recorded"};
  if(lines.length)b.lines=lines;if(file)b.file=file;
  const vn=String(d.vendor||"").trim(),bn=String(d.billNo||"").trim();if(vn)b.vendor=vn;if(bn)b.billNo=bn;
  if(n0(d.km))b.km=Math.round(n0(d.km));if(n0(d.litres))b.litres=Math.round(n0(d.litres)*100)/100;
  TBILLS.unshift(b);
  audit(`Wrote expense ${id} (${b.type} ${inr(amount)}, ${b.bus})`,"Staff only");
  S.ui.txtab="hist";toast(`Expense ${id} saved · ${inr(amount)} for ${b.bus}`);save();
};

/* ---------------- pages ---------------- */
PAGES.trexp={name:"Expenses",icon:"money",mod:"core",title:"Vehicle expenses",
  sub:"Write a bill for any vehicle (a photo can be added), see every expense, and the overall spend. Tap a vehicle for its complete history.",
  view(){
    if(!VZ_())return note("Charts missing","Reload the page.","red");
    const t=tab("txtab",TRH()?"new":"all");
    const tabs=subtabs("txtab",[...(TRH()?[["new","Write a bill"]]:[]),["hist","Expense history"],["all","Overall spend"]]);
    return `<div class="ec-page tx-page">${tabs}${t==="new"&&TRH()?writeForm():t==="hist"?history():overall()}</div>`;
  }};
if(typeof OFFICE_ROLES!=="undefined"&&OFFICE_ROLES.transport){const m=OFFICE_ROLES.transport.menu;const g=m&&m.find(([n])=>n==="Transport");
  if(g&&!g[1].includes("trexp"))g[1].splice(Math.min(2,g[1].length),0,"trexp");
  if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.trexp="Expenses";}
/* transport head's Vehicles: tap a row or card */
if(PAGES.trveh){const old=PAGES.trveh.view;PAGES.trveh.view=function(){
  let h=old.apply(this,arguments),i=0,j=0;
  h=h.replace(/<tr><td><b>/g,m=>{const r=ROUTES[i++];return r?`<tr class="tx-tap" data-act="vehHist" data-id="${esc(r.id)}" title="Open the complete history"><td><b>`:m;});
  h=h.replace(/<div class="ec-mrow">/g,m=>{const r=ROUTES[j++];return r?`<div class="ec-mrow tx-tap" data-act="vehHist" data-id="${esc(r.id)}">`:m;});
  return h.replace(/(<span class="sub">\d+ vehicles)/,`<span class="sub">Tap a vehicle for its complete history · </span>$1`);
};}
/* director and principal: Transport → Buses (tap a bus) and a new Expenses tab */
if(PAGES.transport){const old=PAGES.transport.view;PAGES.transport.view=function(){
  if(!["director","principal"].includes(S.role)&&!(typeof isDirector==="function"&&isDirector()))return old.apply(this,arguments);
  const t=tab("trtab","papers");
  if(t==="exp"){S.ui.trtab="list";let h;try{h=old.apply(this,arguments);}finally{S.ui.trtab="exp";}
    const ch=(h.match(/<div class="dv-chips"[\s\S]*?<\/div>/)||[""])[0].replace(/ class="dv-chip on"/g,' class="dv-chip"').replace(/aria-selected="true"/g,'aria-selected="false"');
    if(!ch)return old.apply(this,arguments);
    const sub=tab("trx","all");
    return `<div class="dv">${addChip(ch,true)}${chipsX(sub)}<div class="tx-page">${sub==="hist"?history():overall()}</div></div>`;}
  let h=old.apply(this,arguments);
  h=h.replace(/<div class="dv-chips"[\s\S]*?<\/div>/,m=>addChip(m,false));
  if(t==="list")h=h.replace(/<article class="tp-bus">([\s\S]*?)<span class="tp-route">([^<]+)<\/span>/g,(m,a,id)=>`<article class="tp-bus tx-tap" data-act="vehHist" data-id="${esc(id.trim())}" title="Open the complete history">${a}<span class="tp-route">${id}</span>`)
    .replace(/(<div class="tp-buses">)/,`<p class="sub tx-hint">Tap a bus to see its complete history: trips from the gate log, days it ran, expenses and papers.</p>$1`);
  return h;
};}
const addChip=(m,on)=>m.replace(/<\/div>$/,`<button type="button" role="tab" class="dv-chip${on?" on":""}" data-ui="trtab:exp" aria-selected="${on}">Expenses</button></div>`);
const chipsX=v=>`<div class="seg ad-seg tx-seg" role="group" aria-label="Expenses view">${[["all","Overall spend"],["hist","Expense history"]].map(([k,l])=>`<button class="segbtn${v===k?" on":""}" data-ui="trx:${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
})();
