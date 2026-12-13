/* v41 · P.E.T: Teams and Sports items
   Teams: choose the sport, the age group and the members (search and tap); the chosen students are listed below with
   a captain star, and the list can be downloaded or printed. "Generate OD" at the bottom makes the on-duty letter
   (white sheet, school name and logo, the students, P.E.T and Principal signatures) and tells the class teachers.
   Sports items: the equipment register: how many, available, issued, damaged; issue to a team or a student, take back. */
(function(){
const page=h=>`<div class="ec-page pt-page">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const PET=()=>S.role==="teacher"&&((S.user.subs||[]).includes("Physical Education"))||S.role==="principal";
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const seq=(list,pre)=>pre+(Math.max(0,...list.map(x=>+String(x.id).split("-").pop()||0))+1);
const isoToday=()=>DAY_DATE[TODAY.day];
const SPORTS=["Football","Cricket","Volleyball","Basketball","Kabaddi","Kho-Kho","Athletics","Badminton","Table tennis","Throwball","Hockey","Handball","Chess","Yoga","Swimming","Carrom","Other"];
const ICON={Football:"⚽",Cricket:"🏏",Volleyball:"🏐",Basketball:"🏀",Kabaddi:"🤼","Kho-Kho":"🏃",Athletics:"🏃",Badminton:"🏸","Table tennis":"🏓",Throwball:"🏐",Hockey:"🏑",Handball:"🤾",Chess:"♟",Yoga:"🧘",Swimming:"🏊",Carrom:"🎯",General:"🧰",Other:"🏅"};
const AGES=["Under 11","Under 14","Under 17","Under 19","Open"],GEN=[["boys","Boys"],["girls","Girls"],["mixed","Mixed"]];
const ic=s=>ICON[s]||"🏅";
const ageOf=s=>{const m=/(\d{2})-(\d{2})-(\d{4})/.exec(s.dob||"");if(!m)return null;const d=new Date(+m[3],+m[2]-1,+m[1]);return Math.floor((DEMO_NOW-d)/31557600000);};

/* ================= menu ================= */
{const old=teacherMenu;teacherMenu=function(u){return old(u).map(([g,ids])=>{if(g!=="P.E.T")return [g,ids];const l=ids.filter(i=>!["petteam","petitems"].includes(i));
  const a=l.indexOf("petach");l.splice(a>=0?a+1:l.length,0,"petteam");const o=l.indexOf("petod");l.splice(o>=0?o+1:l.length,0,"petitems");return [g,l];});};}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{petteam:"Teams",petitems:"Items"});

/* ================= teams ================= */
const B=()=>S.ui.ptB||(S.ui.ptB={sport:"",age:"Under 14",gender:"boys",name:"",members:[],captain:"",edit:null,q:"",cls:"all",od:false});
PAGES.petteam={name:"Teams",icon:"staff",mod:"core",title:"Teams",sub:"Make a team for a match or a meet, then print its on-duty letter in one step.",
  view(){
    const b=S.ui.ptB;
    if(b&&b.open)return page(builder(b));
    const mine=TEAMS.slice().sort((a,c)=>String(c.at).localeCompare(String(a.at)));
    return page(`<div class="pt-top"><button class="btn primary" data-act="ptNew">+ Create team</button></div>
      ${mine.length?`<div class="pt-teams">${mine.map(t=>{const cap=sById(t.captain);return `<div class="card pt-team">
        <div class="pt-th"><span class="pt-ic" aria-hidden="true">${ic(t.sport)}</span><div class="grow"><b>${esc(t.name)}</b><small>${esc(t.sport)} · ${esc(t.age||"")} · ${(GEN.find(g=>g[0]===t.gender)||[0,""])[1]}</small></div><span class="pt-n">${t.members.length}<small>players</small></span></div>
        <div class="pt-chips">${t.members.slice(0,8).map(id=>{const s=sById(id);return s?`<span${id===t.captain?' class="cap"':""}>${id===t.captain?"★ ":""}${esc(s.first||s.name)} <small>${s.cls}</small></span>`:"";}).join("")}${t.members.length>8?`<span>+${t.members.length-8}</span>`:""}</div>
        <div class="pt-acts"><button class="btn sm" data-act="ptOpen" data-id="${t.id}">Open</button><button class="btn sm" data-act="ptList" data-id="${t.id}">Download list</button><button class="btn sm primary" data-act="ptOdGo" data-id="${t.id}">Generate OD</button></div></div>`;}).join("")}</div>`
        :card(`<div class="pt-empty"><span aria-hidden="true">🏅</span><b>No teams yet</b><p class="sub">Press <b>Create team</b>, choose the sport and add the players.</p></div>`)}`);
  }};
function builder(b){
  const T=b.edit?TEAMS.find(t=>t.id===b.edit):null;
  const q=nrm(b.q),sel=new Set(b.members);
  const pool=STUDENTS.filter(s=>(b.cls==="all"||s.cls===b.cls)&&(b.gender==="mixed"||(b.gender==="girls"?s.gender==="F":s.gender!=="F"))&&(!q||nrm(s.name+" "+s.id+" "+s.cls).includes(q)))
    .sort((a,c)=>clsSort(a.cls,c.cls)||a.roll-c.roll).slice(0,40);
  const step=b.sport?(b.members.length?3:2):1;
  const sportGrid=`<div class="pt-sports">${SPORTS.map(s=>`<button type="button" class="pt-sp${b.sport===s?" on":""}" data-act="ptSport" data-s="${esc(s)}" aria-pressed="${b.sport===s}"><span aria-hidden="true">${ic(s)}</span>${esc(s)}</button>`).join("")}</div>`;
  const chosen=b.members.map(sById).filter(Boolean).sort((a,c)=>clsSort(a.cls,c.cls)||a.roll-c.roll);
  return `<div class="pt-steps">${["Sport","Members","On-duty letter"].map((x,i)=>`<span class="${step>i?"done":""}${step===i+1?" now":""}"><i>${i+1}</i>${x}</span>`).join("")}</div>
    ${card(`<h3 class="pt-h">1 · Choose the sport</h3>${sportGrid}
      <div class="pt-f3"><div class="field"><label for="pt-age">Age group</label><select id="pt-age" data-chg="ptSet" data-k="age">${opts(AGES.map(a=>[a,a]),b.age)}</select></div>
      <div class="field"><label for="pt-g">Players</label><select id="pt-g" data-chg="ptSet" data-k="gender">${opts(GEN,b.gender)}</select></div>
      <div class="field"><label for="pt-n">Team name</label><input id="pt-n" data-chg="ptSet" data-k="name" value="${esc(b.name||autoName(b))}" maxlength="60"></div></div>`,"pt-card")}
    ${b.sport?card(`<h3 class="pt-h">2 · Add the members <small>${b.members.length} chosen</small></h3>
      <div class="pt-f2"><div class="field"><label for="pt-q">Search</label><input id="pt-q" type="search" value="${esc(b.q)}" placeholder="Name, admission no. or class" autocomplete="off"></div>
      <div class="field"><label for="pt-c">Class</label><select id="pt-c" data-chg="ptSet" data-k="cls">${opts([["all","All classes"],...CLASSES.slice().sort(clsSort).map(c=>[c,cl(c)])],b.cls)}</select></div></div>
      <div class="pt-pool">${pool.map(s=>{const on=sel.has(s.id),a=ageOf(s);return `<button type="button" class="pt-st${on?" on":""}" data-act="ptTog" data-id="${s.id}" aria-pressed="${on}"><span class="pt-ck" aria-hidden="true">${on?"✓":"+"}</span><span class="grow"><b>${esc(s.name)}</b><small>${s.cls} · roll ${s.roll}${a?" · "+a+" yrs":""} · ${esc(s.house||"")}</small></span></button>`;}).join("")||`<p class="sub">No students match.</p>`}</div>
      ${pool.length===40?`<p class="sub">Showing the first 40. Search to find others.</p>`:""}`,"pt-card"):""}
    ${chosen.length?card(`<div class="pt-selh"><h3 class="pt-h" style="margin:0">Team list · ${chosen.length} player${chosen.length>1?"s":""}</h3><div class="acts"><button class="btn sm" data-act="ptCsv">Download list</button><button class="btn sm" data-act="ptPrintList">Print list</button></div></div>
      <ol class="pt-sel">${chosen.map(s=>`<li><span class="grow"><b>${esc(s.name)}</b><small>${s.id} · ${s.cls} · roll ${s.roll}</small></span>
        <button type="button" class="pt-cap${b.captain===s.id?" on":""}" data-act="ptCap" data-id="${s.id}" aria-pressed="${b.captain===s.id}" title="Make captain">★<span>${b.captain===s.id?"Captain":"Captain?"}</span></button>
        <button type="button" class="pt-x" data-act="ptTog" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">✕</button></li>`).join("")}</ol>`,"pt-card"):""}
    <div class="pt-bar"><button class="btn" data-act="ptCancel">Cancel</button><button class="btn" data-act="ptSave"${b.sport&&b.members.length?"":" disabled"}>${T?"Save changes":"Save team"}</button><button class="btn primary" data-act="ptOdOpen"${b.sport&&b.members.length?"":" disabled"}>Generate OD ›</button></div>
    ${b.od?odPanel(b):""}`;
}
function odPanel(b){const f=b.odF||(b.odF={event:"",venue:"",from:isoToday(),to:"",time:"",purpose:""});
  return `<div class="card pt-card pt-od" id="pt-od"><h3 class="pt-h">3 · On-duty letter</h3>
    <div class="pt-f3"><div class="field"><label for="od-e">Event</label><input id="od-e" data-chg="ptOd" data-k="event" value="${esc(f.event)}" placeholder="e.g. Zonal ${esc(b.sport)} tournament"></div>
    <div class="field"><label for="od-v">Venue</label><input id="od-v" data-chg="ptOd" data-k="venue" value="${esc(f.venue)}" placeholder="e.g. District stadium, Karur"></div>
    <div class="field"><label for="od-t">Report at (time)</label><input id="od-t" data-chg="ptOd" data-k="time" value="${esc(f.time)}" placeholder="e.g. 8:30 am"></div>
    <div class="field"><label for="od-f">From</label><input id="od-f" type="date" data-chg="ptOd" data-k="from" value="${esc(f.from)}"></div>
    <div class="field"><label for="od-to">To (if more than one day)</label><input id="od-to" type="date" data-chg="ptOd" data-k="to" value="${esc(f.to)}"></div>
    <div class="field"><label for="od-p">Purpose (optional)</label><input id="od-p" data-chg="ptOd" data-k="purpose" value="${esc(f.purpose)}" placeholder="e.g. League match"></div></div>
    <div class="pt-preview"><div class="pt-pv-h"><img src="${SCHOOL.logo}" alt=""><div><b>${esc(SCHOOL.name)}</b><small>ON DUTY FORM</small></div></div>
      <p>${b.members.length} student${b.members.length>1?"s":""} of <b>${esc(b.name||autoName(b))}</b> · ${esc(b.sport)}</p>
      <table class="pt-pv-t"><thead><tr><th>S.No</th><th>Name of the student</th><th>Class</th><th>Roll</th></tr></thead><tbody>${listRows(b.members).map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.name)}${s.id===b.captain?" (Captain)":""}</td><td>${s.cls}</td><td>${s.roll}</td></tr>`).join("")}</tbody></table><div class="pt-pv-sign"><span>Physical Education Teacher</span><span>Principal</span></div></div>
    <div class="pt-bar"><button class="btn primary" data-act="ptOdMake">Save team and print the OD</button></div>
    <p class="sub" style="margin:6px 0 0">In the print window choose <b>Save as PDF</b> to download it. The class teachers are told which of their students are on duty.</p></div>`;}
const autoName=b=>[b.age!=="Open"?b.age.replace("Under ","U-"):"",(GEN.find(g=>g[0]===b.gender)||[0,""])[1],b.sport].filter(Boolean).join(" ")||"New team";
const keep=()=>{const b=B();document.querySelectorAll('[data-chg="ptOd"]').forEach(el=>{(b.odF=b.odF||{})[el.dataset.k]=el.value;});const n=document.getElementById("pt-n");if(n)b.name=n.value;};
ACT.ptNew=()=>{S.ui.ptB={sport:"",age:"Under 14",gender:"boys",name:"",members:[],captain:"",edit:null,q:"",cls:"all",od:false,open:true};render(true);};
ACT.ptOpen=d=>{const t=TEAMS.find(x=>x.id===d.id);if(!t)return;S.ui.ptB={sport:t.sport,age:t.age,gender:t.gender,name:t.name,members:[...t.members],captain:t.captain||"",edit:t.id,q:"",cls:"all",od:false,open:true};render(true);};
ACT.ptCancel=()=>{S.ui.ptB=null;render(true);};
ACT.ptSport=d=>{keep();const b=B();const auto=!b.name||b.name===autoName(b);b.sport=d.s;if(auto)b.name=autoName(b);render(true);};
ACT.ptSet=(d,el)=>{keep();const b=B();const auto=!b.name||b.name===autoName(b);b[d.k]=el.value;if(auto&&d.k!=="name"&&d.k!=="cls")b.name=autoName(b);render(true);};
ACT.ptOd=(d,el)=>{const b=B();(b.odF=b.odF||{})[d.k]=el.value;};
ACT.ptTog=d=>{keep();const b=B();const i=b.members.indexOf(d.id);if(i>=0){b.members.splice(i,1);if(b.captain===d.id)b.captain="";}else b.members.push(d.id);render(true);};
ACT.ptCap=d=>{keep();const b=B();b.captain=b.captain===d.id?"":d.id;render(true);};
function saveTeam(){keep();const b=B();if(!b.sport||!b.members.length)return null;
  const name=String(b.name||autoName(b)).trim().slice(0,60);let t=b.edit&&TEAMS.find(x=>x.id===b.edit);
  if(t)Object.assign(t,{name,sport:b.sport,age:b.age,gender:b.gender,members:[...b.members],captain:b.captain});
  else{t={id:seq(TEAMS,"TM-"),name,sport:b.sport,age:b.age,gender:b.gender,members:[...b.members],captain:b.captain,by:me().id,at:new Date().toISOString()};TEAMS.unshift(t);b.edit=t.id;}
  audit(`Team ${t.name}: ${t.members.length} players`,"Staff only");return t;}
ACT.ptSave=()=>{const t=saveTeam();if(!t)return;S.ui.ptB=null;toast(t.name+" saved");save();};
ACT.ptOdOpen=()=>{keep();const b=B();b.od=true;render(true);setTimeout(()=>{const e=document.getElementById("pt-od");if(e)e.scrollIntoView({behavior:"smooth",block:"start"});},50);};
ACT.ptOdGo=d=>{ACT.ptOpen(d);const b=B();b.od=true;render(true);setTimeout(()=>{const e=document.getElementById("pt-od");if(e)e.scrollIntoView({block:"start"});},50);};
ACT.ptOdMake=()=>{keep();const b=B(),f=b.odF||{};
  if(!String(f.event||"").trim()){toast("Enter the event");return;}if(!String(f.venue||"").trim()){toast("Enter the venue");return;}
  if(!f.from){toast("Enter the date");return;}if(f.to&&f.to<f.from){toast("The To date is before the From date");return;}
  const t=saveTeam();if(!t)return;
  const id=seq(OD_FORMS,"OD-"),rec={id,no:"OD/"+SCHOOL.year+"/"+String(id.split("-")[1]).padStart(3,"0"),event:f.event.trim(),venue:f.venue.trim(),from:f.from,to:f.to||f.from,time:String(f.time||"").trim(),purpose:String(f.purpose||"").trim(),
    sids:[...t.members],by:me().id,at:now(),team:t.name,sport:t.sport,teamId:t.id};
  OD_FORMS.unshift(rec);
  const byCls={};t.members.map(sById).filter(Boolean).forEach(s=>{(byCls[s.cls]=byCls[s.cls]||[]).push(s.roll);});
  Object.entries(byCls).forEach(([c,r])=>{const ct=TEACHERS.find(x=>x.ct===c);if(ct)message(ct.n,`On duty: ${r.length} student${r.length>1?"s":""} of ${c} (roll ${r.sort((a,b)=>a-b).join(", ")}) for ${rec.event} (${t.name}). Form ${rec.no}.`,"App","od");});
  audit(`On-duty form ${rec.no} for team ${t.name}: ${rec.event}`,"Staff only");
  S.ui.ptB=null;save();toast(rec.no+" saved · class teachers told");if(window.printOD)window.printOD(rec);};
const listRows=ids=>ids.map(sById).filter(Boolean).sort((a,c)=>clsSort(a.cls,c.cls)||a.roll-c.roll);
function csvTeam(name,sport,ids,cap){csvDownload((name||"team").replace(/[^\w-]+/g,"-")+".csv",["S.No","Admission no.","Name","Class","Roll","House","Captain","Sport"],listRows(ids).map((s,i)=>[i+1,s.id,s.name,s.cls,s.roll,s.house||"",s.id===cap?"Yes":"",sport]));}
ACT.ptCsv=()=>{keep();const b=B();csvTeam(b.name||autoName(b),b.sport,b.members,b.captain);};
ACT.ptList=d=>{const t=TEAMS.find(x=>x.id===d.id);if(t)csvTeam(t.name,t.sport,t.members,t.captain);};
ACT.ptPrintList=()=>{keep();const b=B(),list=listRows(b.members);
  const html=`<div class="od-sheet"><div class="od-head"><div class="od-brand"><img class="od-logo" src="${SCHOOL.logo}" alt=""><div><b>${esc(SCHOOL.name)}</b><small>${esc(SCHOOL.year||"")}</small></div></div><span>${esc(SCHOOL.phone||"")}</span></div>
    <h1>TEAM LIST</h1><p class="od-team">Team: <b>${esc(b.name||autoName(b))}</b> · ${esc(b.sport)} · ${esc(b.age)}</p>
    <table><thead><tr><th>S.No</th><th>Admission no.</th><th>Name of the student</th><th>Class</th><th>Roll</th><th>House</th></tr></thead><tbody>${list.map((s,i)=>`<tr><td>${i+1}</td><td>${s.id}</td><td>${esc(s.name)}${s.id===b.captain?" (Captain)":""}</td><td>${s.cls}</td><td>${s.roll}</td><td>${esc(s.house||"")}</td></tr>`).join("")}</tbody></table>
    <p class="od-total">Total: ${list.length} players</p><div class="od-sign"><div><i></i>${esc(me().n)}<br>Physical Education Teacher</div><div><i></i>Principal</div></div></div>`;
  let el=document.getElementById("ecPrint");if(!el){el=document.createElement("div");el.id="ecPrint";document.body.appendChild(el);}
  el.innerHTML=`<style>@page{size:A4 portrait;margin:14mm}</style>`+html;document.body.classList.add("ec-printing");
  const done=()=>{document.body.classList.remove("ec-printing");el.innerHTML="";window.removeEventListener("afterprint",done);};window.addEventListener("afterprint",done);setTimeout(()=>{try{window.print();}catch(e){done();}},60);};

/* the search box filters as you type */
document.addEventListener("input",e=>{const el=e.target;if(el&&el.id==="pt-q"){B().q=el.value;clearTimeout(S.ui.ptT);S.ui.ptT=setTimeout(()=>{render(true);const i=document.getElementById("pt-q");if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},200);}});

/* ================= sports items ================= */
const avail=x=>(+x.qty||0)-(+x.damaged||0)-(x.issues||[]).filter(i=>!i.back).reduce((a,i)=>a+(+i.qty||0),0);
const out=x=>(x.issues||[]).filter(i=>!i.back).reduce((a,i)=>a+(+i.qty||0),0);
PAGES.petitems={name:"Sports items",icon:"box",mod:"core",title:"Sports items",sub:"Every ball, bat and net the school has: how many are free, given out or damaged.",
  view(){
    const sp=tab("piS","all"),q=nrm(tab("piQ","")),list=SPORT_ITEMS.filter(x=>(sp==="all"||x.sport===sp)&&(!q||nrm(x.name+" "+x.sport+" "+x.place).includes(q)));
    const sports=[...new Set(SPORT_ITEMS.map(x=>x.sport))].sort();
    const tot=SPORT_ITEMS.reduce((a,x)=>a+(+x.qty||0),0),o=SPORT_ITEMS.reduce((a,x)=>a+out(x),0),dmg=SPORT_ITEMS.reduce((a,x)=>a+(+x.damaged||0),0);
    const overdue=SPORT_ITEMS.flatMap(x=>(x.issues||[]).filter(i=>!i.back&&i.due&&i.due<isoToday()).map(i=>[x,i]));
    const outList=SPORT_ITEMS.flatMap(x=>(x.issues||[]).filter(i=>!i.back).map(i=>[x,i]));
    return page(`<div class="grid g4">${stat("Items",SPORT_ITEMS.length,tot+" pieces in all")}${stat("Free to use",tot-o-dmg,"in the store")}${stat("Given out",o,outList.length+" issue"+(outList.length===1?"":"s"),{tone:overdue.length?"red":""})}${stat("Damaged",dmg,"to repair or replace",{tone:dmg?"amber":""})}</div>
      <div class="ad-bar"><div class="field"><label for="ui-piQ">Search</label><input id="ui-piQ" type="search" data-set="piQ" value="${esc(tab("piQ",""))}" placeholder="Item, sport or place"></div>
        ${selectUI("piS","Sport",[["all","All sports"],...sports.map(s=>[s,s])],"all")}<div class="row ad-btns"><button class="btn" data-act="piCsv">Download</button><button class="btn primary" data-act="piNew">+ Add item</button></div></div>
      <div class="pi-grid">${list.map(x=>{const a=avail(x);return `<div class="card pi-item"><div class="pi-h"><span class="pt-ic" aria-hidden="true">${ic(x.sport)}</span><div class="grow"><b>${esc(x.name)}</b><small>${esc(x.sport)} · ${esc(x.place||"")}</small></div><button class="btn sm" data-act="piEdit" data-id="${x.id}">Edit</button></div>
        <div class="pi-bar" aria-label="${a} free, ${out(x)} given out, ${x.damaged||0} damaged, of ${x.qty}">${x.qty?`<i class="f" style="width:${a/x.qty*100}%"></i><i class="o" style="width:${out(x)/x.qty*100}%"></i><i class="d" style="width:${(x.damaged||0)/x.qty*100}%"></i>`:""}</div>
        <div class="pi-n"><span><b>${a}</b> free</span><span><b>${out(x)}</b> out</span><span><b>${x.damaged||0}</b> damaged</span><span class="sub">of ${x.qty}</span></div>
        ${(x.issues||[]).filter(i=>!i.back).map(i=>`<div class="pi-iss"><span class="grow">${i.qty} with <b>${esc(i.toName)}</b><small>since ${esc(fmtShort(i.on))}${i.due?" · back by "+esc(fmtShort(i.due)):""}${i.due&&i.due<isoToday()?" · late":""}</small></span><button class="btn sm" data-act="piBack" data-id="${x.id}" data-i="${i.id}">Returned</button></div>`).join("")}
        <div class="pi-acts"><button class="btn sm primary" data-act="piIssue" data-id="${x.id}"${a>0?"":" disabled"}>Give out</button><button class="btn sm" data-act="piDmg" data-id="${x.id}"${a>0?"":" disabled"}>Mark damaged</button>${x.damaged?`<button class="btn sm" data-act="piFix" data-id="${x.id}">Repaired</button>`:""}</div></div>`;}).join("")||card(`<div class="empty">No items match.</div>`)}</div>`);
  }};
const fmtShort=iso=>{const d=new Date(String(iso||"")+"T00:00:00");return isNaN(d)?String(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short"});};
ACT.piNew=()=>{S.ui.piEd=null;openModal(itemForm);};
ACT.piEdit=d=>{S.ui.piEd=d.id;openModal(itemForm);};
function itemForm(){const x=SPORT_ITEMS.find(i=>i.id===S.ui.piEd);
  return modalFrame(x?esc(x.name):"Add an item",`<form data-form="piSave" class="formgrid">
    <div class="field full"><label for="pi-n">Item</label><input id="pi-n" name="name" required maxlength="60" value="${esc(x?x.name:"")}" placeholder="e.g. Football (size 5)"></div>
    <div class="field"><label for="pi-s">Sport</label><select id="pi-s" name="sport">${opts([...SPORTS.filter(s=>s!=="Other"),"General","Other"].map(s=>[s,s]),x?x.sport:"Football")}</select></div>
    <div class="field"><label for="pi-q">How many the school has</label><input id="pi-q" name="qty" type="number" min="0" max="10000" value="${x?x.qty:1}"></div>
    <div class="field full"><label for="pi-p">Kept in</label><input id="pi-p" name="place" maxlength="40" value="${esc(x?x.place:"Store room")}"></div>
    <div class="field full row" style="gap:8px"><button class="btn primary">Save</button>${x&&!out(x)?`<button type="button" class="btn" data-act="piDel" data-id="${x.id}">Remove item</button>`:""}</div></form>`);}
FORM.piSave=d=>{const name=String(d.name||"").trim(),qty=Math.max(0,parseInt(d.qty,10)||0);if(!name){toast("Enter the item");return;}
  let x=SPORT_ITEMS.find(i=>i.id===S.ui.piEd);if(x&&qty<out(x)+(+x.damaged||0)){toast(`${out(x)} are given out and ${x.damaged||0} damaged, so it can't be less than ${out(x)+(+x.damaged||0)}`);return;}
  if(x)Object.assign(x,{name,sport:d.sport,qty,place:String(d.place||"").trim()});else{x={id:seq(SPORT_ITEMS,"SI-"),name,sport:d.sport,qty,damaged:0,place:String(d.place||"").trim(),issues:[]};SPORT_ITEMS.push(x);}
  closeModal();audit(`Sports item ${x.name}: ${qty}`,"Staff only");toast(name+" saved");save();};
ACT.piDel=d=>{const i=SPORT_ITEMS.findIndex(x=>x.id===d.id);if(i<0||out(SPORT_ITEMS[i]))return;const x=SPORT_ITEMS.splice(i,1)[0];closeModal();audit("Removed sports item "+x.name,"Staff only");toast("Removed (kept in Deleted items for 30 days)");save();};
ACT.piIssue=d=>{const x=SPORT_ITEMS.find(i=>i.id===d.id);if(!x)return;S.ui.piEd=x.id;
  openModal(()=>modalFrame("Give out · "+esc(x.name),`<form data-form="piIssueSave" class="formgrid">
    <div class="field full"><label for="pi-to">To</label><select id="pi-to" name="to"><optgroup label="Teams">${TEAMS.map(t=>`<option value="T:${t.id}">${esc(t.name)}</option>`).join("")||'<option disabled>No teams yet</option>'}</optgroup>
      <optgroup label="Houses">${[...new Set(STUDENTS.map(s=>s.house).filter(Boolean))].map(h=>`<option value="H:${esc(h)}">${esc(h)} house</option>`).join("")}</optgroup><option value="O:">Someone else (type below)</option></select></div>
    <div class="field full"><label for="pi-who">Or a name (student or class)</label><input id="pi-who" name="who" maxlength="60" placeholder="e.g. Arun Kumar, 9-A"></div>
    <div class="field"><label for="pi-qn">How many</label><input id="pi-qn" name="qty" type="number" min="1" max="${avail(x)}" value="1"></div>
    <div class="field"><label for="pi-due">Back by</label><input id="pi-due" name="due" type="date" value="${isoToday()}"></div>
    <div class="field full"><button class="btn primary">Give out</button> <span class="sub">${avail(x)} free</span></div></form>`));};
FORM.piIssueSave=d=>{const x=SPORT_ITEMS.find(i=>i.id===S.ui.piEd);if(!x)return;const n=parseInt(d.qty,10)||0;
  if(n<1||n>avail(x)){toast("Only "+avail(x)+" free");return;}
  let toName=String(d.who||"").trim();const [k,v]=String(d.to||"O:").split(/:(.*)/);
  if(!toName){if(k==="T")toName=(TEAMS.find(t=>t.id===v)||{}).name||"";if(k==="H")toName=v+" house";}
  if(!toName){toast("Say who takes them");return;}
  x.issues=x.issues||[];x.issues.push({id:"IS-"+(x.issues.length+1),to:d.who?"":String(d.to||""),toName,qty:n,on:isoToday(),due:d.due||"",back:""});
  closeModal();audit(`Gave ${n} × ${x.name} to ${toName}`,"Staff only");toast(`${n} × ${x.name} given to ${toName}`);save();};
ACT.piBack=d=>{const x=SPORT_ITEMS.find(i=>i.id===d.id),i=x&&(x.issues||[]).find(y=>y.id===d.i);if(!i)return;i.back=isoToday();audit(`${i.qty} × ${x.name} returned by ${i.toName}`,"Staff only");toast("Returned");save();};
ACT.piDmg=d=>{const x=SPORT_ITEMS.find(i=>i.id===d.id);if(!x||avail(x)<1)return;x.damaged=(+x.damaged||0)+1;audit(`1 × ${x.name} marked damaged`,"Staff only");toast("1 marked damaged");save();};
ACT.piFix=d=>{const x=SPORT_ITEMS.find(i=>i.id===d.id);if(!x||!x.damaged)return;x.damaged--;audit(`1 × ${x.name} repaired`,"Staff only");toast("1 back in use");save();};
ACT.piCsv=()=>csvDownload("sports-items.csv",["Item","Sport","Kept in","Total","Free","Given out","Damaged","With"],SPORT_ITEMS.map(x=>[x.name,x.sport,x.place||"",x.qty,avail(x),out(x),x.damaged||0,(x.issues||[]).filter(i=>!i.back).map(i=>i.qty+" with "+i.toName).join("; ")]));
})();
