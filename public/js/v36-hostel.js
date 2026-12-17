/* v36 · Hostel and the warden portal
   Hostel students study in the school like everyone else; Reception ticks "Hostel student".
   The warden (office role "warden") gives rooms and beds, takes the morning and night roll call and runs outpasses.
   Parents of a hostel student see the room, last roll call and their outpasses, and can ask for an outpass.
   The principal (and director) see a summary. The hostel fee comes from the fee structure (accountant).
   Records: HSTL = {blocks, rooms:[{id,block,beds}], stay:{sid:{room,bed,since}}, roll:{date:{morning|night:{marks,at,by}}}, outpass:[...]} */
(function(){
const page=h=>`<div class="ec-page hs-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const W=()=>S.role==="office"&&S.okey==="warden";
const TODAY_ISO=()=>DAY_DATE[TODAY.day];
const nice=iso=>{const d=new Date(String(iso).slice(0,10)+"T00:00:00");return isNaN(d)?String(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short"});};
const nowT=()=>new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
const boarders=()=>STUDENTS.filter(s=>s.hostel);
const housed=()=>boarders().filter(s=>HSTL.stay[s.id]);
const waiting=()=>boarders().filter(s=>!HSTL.stay[s.id]);
const blockName=b=>(HSTL.blocks.find(x=>x.id===b)||{name:b}).name;
const roomOf=sid=>HSTL.stay[sid];
const occ=r=>Object.entries(HSTL.stay).filter(([,v])=>v.room===r.id);
const OP={pending:["Waiting for the principal","warn"],meet:["Principal asked to meet","warn"],approved:["Approved · at the gate","info"],rejected:["Not approved","bad"],out:["Out now","acc"],back:["Back","ok"]};
const outNow=()=>HSTL.outpass.filter(o=>o.status==="out");
const isOut=sid=>outNow().some(o=>o.sid===sid);
const ROLL=[["morning","Morning"],["night","Night"]];
const curRoll=()=>new Date().getHours()<14?"morning":"night";
const rollOf=(d,k)=>((HSTL.roll||{})[d]||{})[k];
const nm=s=>s?esc(s.name)+` <span class="sub">${s.cls}</span>`:"—";

/* ================= roles, menus, features ================= */
OFFICE_ROLES.warden={t:"Hostel warden",menu:[["Hostel",["hwdash","hwroom","hwroll","hwout"]]]};
MENUS.principal=MENUS.principal.map(([g,ids])=>[g,g==="Safety & transport"?[...ids,"hsum"]:ids]);
MENUS.director=MENUS.director.map(([g,ids])=>[g,g==="Transport"?[...ids,"hsum"]:ids]);
MENUS.parent=MENUS.parent.map(([g,ids])=>[g,ids.includes("pbus")?ids.flatMap(i=>i==="pbus"?["pbus","phostel"]:[i]):ids]);
/* parents see Hostel only for a hostel child, and School bus only for a day scholar */
{const old=menu;menu=function(){const m=old();if(S.role!=="student")return m;const k=typeof kid==="function"?kid():null;
  return m.map(([g,ids])=>[g,ids.filter(i=>i==="phostel"?!!(k&&k.hostel):i==="pbus"?!(k&&k.hostel&&!k.route):true)]);};}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{hwdash:"Hostel",hwroom:"Rooms",hwroll:"Roll call",hwout:"Outpass",phostel:"Hostel",hsum:"Hostel"});
/* the old placeholder hostel tab in Stores and services is replaced by the real hostel pages */
if(PAGES.services){const v=PAGES.services.view;PAGES.services.view=function(){if(S.ui.svtab==="hostel")S.ui.svtab="stock";return v.call(this).replace(/<button[^>]*data-ui="svtab:hostel"[^>]*>Hostel<\/button>/,"");};}

/* ================= warden: home ================= */
PAGES.hwdash={name:"Hostel home",icon:"home",mod:"core",title:"Hostel",sub:()=>`${TODAY.long} · rooms, roll call and outpasses`,
  view(){
    const b=boarders(),h=housed(),beds=HSTL.rooms.reduce((a,r)=>a+(+r.beds||0),0);
    const pend=HSTL.outpass.filter(o=>o.status==="pending"||o.status==="meet"),out=outNow(),late=out.filter(o=>o.back<TODAY_ISO());
    const k=curRoll(),r=rollOf(TODAY_ISO(),k),abs=r?Object.entries(r.marks||{}).filter(([,v])=>v==="A").map(([id])=>sById(id)).filter(Boolean):[];
    const opRow=o=>{const s=sById(o.sid);return `<div class="hs-op"><div class="grow"><b>${nm(s)}</b><small>To ${esc(o.to)} · ${nice(o.from)} → ${nice(o.back)}${o.with?" · with "+esc(o.with):""}${o.by==="parent"?" · asked by parent":""}</small>${o.reason?`<small>${esc(o.reason)}</small>`:""}</div>
      ${o.status==="pending"||o.status==="meet"?`<div class="acts">${pill(OP[o.status][0],"warn")}</div>`:
        `<div class="acts">${o.back<TODAY_ISO()?pill("Late","bad"):""}${pill("Out · checked at the gate","acc")}</div>`}</div>`;};
    return page(`<div class="grid g4">${stat("Hostel students",b.length,h.length+" in rooms"+(b.length-h.length?" · "+(b.length-h.length)+" waiting":""))}${stat("Beds",h.length+" / "+beds,beds-h.length+" free")}
        ${stat((k==="morning"?"Morning":"Night")+" roll call",r?(h.length-abs.length-out.length)+" present":"Not taken",r?"taken "+esc(r.at||""):"take it now",{tone:r?(abs.length?"red":"green"):"amber"})}${stat("Out on outpass",out.length,late.length?late.length+" late to return":"",{tone:late.length?"red":""})}</div>
      <div class="hs-quick"><button class="btn primary" data-act="hoGoRoll">Take ${k} roll call</button><button class="btn" data-act="hoNew">New outpass</button><button class="btn" data-act="hoGoRooms">Rooms and beds</button></div>
      ${abs.length?note("Absent at the "+k+" roll call",abs.map(s=>esc(s.name)+" ("+s.cls+")").join(", ")+". Inform the principal and the parents if they are not found.","red"):""}
      <div class="grid split">${block("Outpasses to decide",pend.length?`<div class="card hs-list">${pend.map(opRow).join("")}</div>`:`<p class="sub">None waiting.</p>`,pend.length?pend.length+"":"")}
        ${block("Out of the hostel now",out.length?`<div class="card hs-list">${out.map(opRow).join("")}</div>`:`<p class="sub">Everyone is in.</p>`)}</div>
      ${waiting().length?block("Waiting for a room",`<div class="card hs-list">${waiting().map(s=>`<div class="hs-op"><div class="grow"><b>${nm(s)}</b><small>${s.gender==="F"?"Girl":"Boy"} · joined ${esc(s.joined||"")}</small></div><button class="btn sm primary" data-act="hoGive" data-sid="${s.id}">Give a bed</button></div>`).join("")}</div>`,waiting().length+""):""}`);
  }};
ACT.hoGoRoll=()=>{S.ui.hrK=curRoll();go("hwroll");};
ACT.hoGoRooms=()=>go("hwroom");

/* ================= warden: rooms and beds ================= */
PAGES.hwroom={name:"Rooms and boarders",icon:"grid",mod:"core",title:"Rooms and boarders",sub:"Give each hostel student a bed. Tap a bed to change it.",
  view(){
    const bl=HSTL.blocks.some(b=>b.id===S.ui.hrB)?S.ui.hrB:HSTL.blocks[0].id,q=String(tab("hrQ","")).toLowerCase().trim();
    const rooms=HSTL.rooms.filter(r=>r.block===bl);
    const hit=sid=>{const s=sById(sid);return !q||(s&&(s.name+" "+s.id+" "+s.cls).toLowerCase().includes(q));};
    const tabs=`<div class="seg ad-seg">${HSTL.blocks.map(b=>{const rs=HSTL.rooms.filter(r=>r.block===b.id),n=rs.reduce((a,r)=>a+occ(r).length,0),t=rs.reduce((a,r)=>a+(+r.beds||0),0);return `<button class="segbtn${b.id===bl?" on":""}" data-ui="hrB:${b.id}" aria-pressed="${b.id===bl}">${esc(b.name)} <small>${n}/${t}</small></button>`;}).join("")}</div>`;
    const card1=r=>{const o=occ(r),bed=i=>{const e=o.find(([,v])=>+v.bed===i),s=e&&sById(e[0]);
        return s?`<button type="button" class="hs-bed on${hit(s.id)&&q?" hl":""}" data-act="hoBed" data-room="${r.id}" data-bed="${i}"><span class="hs-bn">${i+1}</span><span class="grow"><b>${esc(s.name)}</b><small>${s.cls}${isOut(s.id)?" · out on outpass":""}</small></span></button>`
          :`<button type="button" class="hs-bed" data-act="hoBed" data-room="${r.id}" data-bed="${i}"><span class="hs-bn">${i+1}</span><span class="grow"><small>Empty bed</small></span><span class="hs-add">+ Give</span></button>`;};
      return `<div class="card hs-room${q&&!o.some(([id])=>hit(id))?" dim":""}"><div class="hs-rh"><b>Room ${esc(r.id)}</b><small>${o.length} of ${r.beds}</small><button class="btn sm" data-act="hoRoomEdit" data-id="${r.id}" aria-label="Change room ${esc(r.id)}">Edit</button></div>${[...Array(+r.beds||0)].map((_,i)=>bed(i)).join("")}</div>`;};
    return page(tabs+`<div class="ad-bar"><div class="field"><label for="ui-hrQ">Find a student</label><input id="ui-hrQ" type="search" data-set="hrQ" value="${esc(tab("hrQ",""))}" placeholder="Name or admission no."></div><div class="row ad-btns"><button class="btn" data-act="hoRoomNew">Add a room</button></div></div>
      ${waiting().length?note(waiting().length+" hostel student"+(waiting().length>1?"s":"")+" waiting for a bed",waiting().map(s=>esc(s.name)+" ("+s.cls+")").join(", ")+". Tap an empty bed to give one.","amber"):""}
      <div class="hs-rooms">${rooms.map(card1).join("")||`<div class="card"><div class="empty">No rooms in this block yet. Press Add a room.</div></div>`}</div>
      ${note("Who is a hostel student","Reception ticks “Hostel student” when admitting; HR can change it later in Students. Then the student appears here to be given a bed, and the hostel fee is added to their bill.","blue")}`);
  }};
ACT.hoBed=d=>{if(!W())return;const e=Object.entries(HSTL.stay).find(([,v])=>v.room===d.room&&+v.bed===+d.bed),s=e&&sById(e[0]);
  S.ui.hoSpot=[d.room,+d.bed];
  if(!s){const list=waiting().concat(housed().filter(x=>true));const wt=waiting(),rest=housed();
    openModal(()=>modalFrame(`Room ${esc(d.room)} · bed ${+d.bed+1}`,`${wt.length?`<h4 style="margin:0 0 6px">Waiting for a bed</h4><div class="hs-pick">${wt.map(x=>`<button type="button" class="hs-pk" data-act="hoPut" data-sid="${x.id}"><b>${esc(x.name)}</b><small>${x.cls} · ${x.gender==="F"?"girl":"boy"}</small></button>`).join("")}</div>`:`<p class="sub">Nobody is waiting for a bed.</p>`}
      ${rest.length?`<details style="margin-top:12px"><summary>Move someone from another bed</summary><div class="hs-pick" style="margin-top:8px">${rest.map(x=>{const r=roomOf(x.id);return `<button type="button" class="hs-pk" data-act="hoPut" data-sid="${x.id}"><b>${esc(x.name)}</b><small>${x.cls} · now ${esc(r.room)} bed ${r.bed+1}</small></button>`;}).join("")}</div></details>`:""}`,{actions:`<button class="btn" data-act="closeModal">Close</button>`}));return;}
  const st=roomOf(s.id);
  openModal(()=>modalFrame(esc(s.name),`<div class="rows"><div><span>Class</span><b>${s.cls}</b></div><div><span>Room and bed</span><b>${esc(st.room)} · bed ${st.bed+1}</b></div><div><span>In the hostel since</span><b>${esc(st.since||"")}</b></div><div><span>Parent</span><b>${esc(s.father)} · ${esc(s.phone)}</b></div></div>
    <p class="sub">To move ${esc(s.first||s.name)}, take the bed away and give a new one, or open an empty bed and choose “Move someone”.</p>`,
    {actions:`<button class="btn" data-act="closeModal">Close</button><button class="btn" data-act="hoOff" data-sid="${s.id}">Take the bed away</button>`}));};
ACT.hoPut=d=>{if(!W())return;const [room,bed]=S.ui.hoSpot||[];const s=sById(d.sid);if(!s||!room)return;
  const r=HSTL.rooms.find(x=>x.id===room),bl=r&&r.block;if(bl&&HSTL.blocks.length>1&&((bl==="G")!==(s.gender==="F"))&&S.ui.hoMix!==s.id){S.ui.hoMix=s.id;toast(`${s.name} is a ${s.gender==="F"?"girl":"boy"} and this is the ${blockName(bl)}. Press again to place anyway`);return;}
  const was=roomOf(s.id);HSTL.stay[s.id]={room,bed,since:(was&&was.since)||nice(TODAY_ISO())+" "+DEMO_NOW.getFullYear()};closeModal();
  audit(`Hostel: ${s.name} (${s.id}) → room ${room} bed ${bed+1}${was?" (was "+was.room+" bed "+(was.bed+1)+")":""}`,"Staff only");toast(s.name+" → room "+room);save();};
ACT.hoOff=d=>{if(!W())return;const s=sById(d.sid),w=roomOf(d.sid);if(!w)return;delete HSTL.stay[d.sid];closeModal();
  audit(`Hostel: took bed ${w.room}/${w.bed+1} from ${s?s.name:d.sid}`,"Staff only");toast((s?s.name:"Student")+" is waiting for a bed now");save();};
ACT.hoRoomNew=()=>{if(!W())return;S.ui.hoRoom=null;openModal(roomForm);};
ACT.hoRoomEdit=d=>{if(!W())return;S.ui.hoRoom=d.id;openModal(roomForm);};
function roomForm(){const r=HSTL.rooms.find(x=>x.id===S.ui.hoRoom),bl=r?r.block:(S.ui.hrB||HSTL.blocks[0].id);
  return modalFrame(r?"Room "+esc(r.id):"Add a room",`<form data-form="hoRoomSave" class="formgrid"><input type="hidden" name="old" value="${r?esc(r.id):""}">
    <div class="field"><label for="hr-b">Block</label><select id="hr-b" name="block">${opts(HSTL.blocks.map(b=>[b.id,b.name]),bl)}</select></div>
    <div class="field"><label for="hr-n">Room number</label><input id="hr-n" name="id" required value="${r?esc(r.id):""}" placeholder="e.g. B-109" maxlength="12"></div>
    <div class="field"><label for="hr-c">Beds</label><input id="hr-c" name="beds" type="number" min="1" max="20" value="${r?r.beds:4}"></div>
    <div class="field full row" style="gap:8px"><button class="btn primary">Save room</button>${r&&!occ(r).length?`<button type="button" class="btn" data-act="hoRoomDel" data-id="${esc(r.id)}">Remove room</button>`:""}</div></form>`);}
FORM.hoRoomSave=d=>{if(!W())return;const id=String(d.id||"").trim().toUpperCase(),beds=Math.max(1,Math.min(20,parseInt(d.beds,10)||4));if(!id){toast("Enter the room number");return;}
  const old=HSTL.rooms.find(x=>x.id===d.old);if(HSTL.rooms.some(x=>x.id===id&&x!==old)){toast("Room "+id+" is already there");return;}
  if(old){const used=occ(old).map(([,v])=>v.bed);if(used.some(b=>b>=beds)){toast("Some beds above "+beds+" are in use. Move those students first");return;}
    Object.values(HSTL.stay).forEach(v=>{if(v.room===old.id)v.room=id;});Object.assign(old,{id,block:d.block,beds});}
  else HSTL.rooms.push({id,block:d.block,beds});
  HSTL.rooms.sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}));
  closeModal();audit(`Hostel: ${old?"changed":"added"} room ${id} (${beds} beds)`,"Staff only");toast("Room "+id+" saved");save();};
ACT.hoRoomDel=d=>{if(!W())return;const i=HSTL.rooms.findIndex(x=>x.id===d.id);if(i<0||occ(HSTL.rooms[i]).length)return;HSTL.rooms.splice(i,1);closeModal();audit("Hostel: removed room "+d.id,"Staff only");toast("Room removed");save();};
ACT.hoGive=d=>{S.ui.hrQ="";const s=sById(d.sid);S.ui.hrB=s&&s.gender==="F"&&HSTL.blocks.some(b=>b.id==="G")?"G":"B";go("hwroom");};

/* ================= warden: roll call ================= */
PAGES.hwroll={name:"Roll call",icon:"check",mod:"core",title:"Roll call",sub:"Morning and night roll call of hostel students. Students out on an outpass are marked for you.",
  view(){
    const d=TODAY_ISO(),k=ROLL.some(x=>x[0]===S.ui.hrK)?S.ui.hrK:curRoll(),r=rollOf(d,k);
    const dr=S.ui.hrDraft&&S.ui.hrDraft.k===k?S.ui.hrDraft:(S.ui.hrDraft={k,m:{...((r&&r.marks)||{})}});
    const list=housed().sort((a,b)=>roomOf(a.id).room.localeCompare(roomOf(b.id).room,undefined,{numeric:true})||roomOf(a.id).bed-roomOf(b.id).bed);
    list.forEach(s=>{if(!dr.m[s.id])dr.m[s.id]=isOut(s.id)?"O":"P";});
    const n={P:0,A:0,O:0};list.forEach(s=>n[dr.m[s.id]]=(n[dr.m[s.id]]||0)+1);
    const groups=[...new Set(list.map(s=>roomOf(s.id).room))];
    return page(`<div class="card hs-rbar"><div class="att-ses" role="group" aria-label="Roll call">${ROLL.map(([v,l])=>{const x=rollOf(d,v);return `<button type="button" class="att-s${k===v?" on":""}" data-act="hoRollK" data-k="${v}" aria-pressed="${k===v}"><span class="att-s-t">${l}</span><span class="att-s-st ${x?"ok":"todo"}">${x?"✓ Taken "+esc(x.at||""):"Not taken yet"}</span></button>`;}).join("")}</div>
        <div class="hs-tally"><span><b style="color:var(--green)">${n.P}</b> present</span><span><b style="color:var(--red)">${n.A}</b> absent</span><span><b>${n.O}</b> on outpass</span></div>
        <div class="att-acts"><button class="btn" data-act="hoAllP">All present</button><button class="btn primary" data-act="hoRollSave">${r?"Update":"Save"} ${k} roll call</button></div></div>
      ${groups.map(g=>`<div class="hs-rgrp"><h4>Room ${esc(g)}</h4>${list.filter(s=>roomOf(s.id).room===g).map(s=>`<div class="mrow"><span class="av">${esc((s.name||"?").split(" ").map(x=>x[0]).slice(0,2).join(""))}</span><div class="nm"><b>${esc(s.name)}</b><small>${s.cls} · bed ${roomOf(s.id).bed+1}</small></div>
        ${dr.m[s.id]==="O"?pill("Out on outpass","acc"):`<div class="seg" role="group" aria-label="${esc(s.name)}">${[["P","Present"],["A","Absent"]].map(([v,l])=>`<button class="${v.toLowerCase()}" data-act="hoMark" data-sid="${s.id}" data-v="${v}" aria-pressed="${dr.m[s.id]===v}">${l}</button>`).join("")}</div>`}</div>`).join("")}</div>`).join("")||card(`<div class="empty">No students have a bed yet.</div>`)}`);
  }};
ACT.hoRollK=d=>{S.ui.hrK=d.k;S.ui.hrDraft=null;render(true);};
ACT.hoMark=d=>{if(!W())return;S.ui.hrDraft.m[d.sid]=d.v;render(true);};
ACT.hoAllP=()=>{if(!W())return;Object.keys(S.ui.hrDraft.m).forEach(id=>{if(S.ui.hrDraft.m[id]!=="O")S.ui.hrDraft.m[id]="P";});render(true);};
ACT.hoRollSave=()=>{if(!W())return;const d=TODAY_ISO(),k=S.ui.hrDraft.k,m={...S.ui.hrDraft.m};
  HSTL.roll[d]=HSTL.roll[d]||{};HSTL.roll[d][k]={marks:m,at:nowT(),by:S.user.n};
  const abs=Object.keys(m).filter(id=>m[id]==="A");
  audit(`Hostel ${k} roll call: ${Object.values(m).filter(v=>v==="P").length} present, ${abs.length} absent`,"Staff only");
  toast(abs.length?`Saved · ${abs.length} absent`:"Saved · everyone present");S.ui.hrDraft=null;save();};

/* ================= warden: outpasses ================= */
PAGES.hwout={name:"Outpasses",icon:"leave",mod:"core",title:"Outpasses",sub:"Let a hostel student leave and come back. Parents can ask from their app.",
  view(){
    const t=tab("hoT","now"),L={now:HSTL.outpass.filter(o=>["pending","meet","approved","out"].includes(o.status)),all:HSTL.outpass};
    const list=L[t].slice().reverse(),T=TODAY_ISO();
    const acts=o=>o.status==="pending"?`<span class="sub">The principal decides</span>`:o.status==="meet"?`<span class="sub">The principal wants to meet${o.meet&&o.meet.when?" · "+esc(o.meet.when):""}</span>`
      :o.status==="approved"?`<span class="sub">Security checks the student out at the gate</span>`:"";
    const st=o=>pill(OP[o.status][0],OP[o.status][1])+(o.status==="out"&&o.back<T?" "+pill("Late","bad"):"");
    return page(`<div class="ad-bar"><div class="seg ad-seg" style="margin:0">${[["now","Open"],["all","All"]].map(([k,l])=>`<button class="segbtn${t===k?" on":""}" data-ui="hoT:${k}" aria-pressed="${t===k}">${l} <small>${L[k].length}</small></button>`).join("")}</div><div class="row ad-btns"><button class="btn primary" data-act="hoNew">New outpass</button></div></div>
      ${list.length?mob(`<div class="ec-mlist">${list.map(o=>{const s=sById(o.sid);return `<div class="ec-mrow"><div><b>${s?esc(s.name):o.sid}</b><span>${s?s.cls:""} · to ${esc(o.to)}</span><span>${nice(o.from)} → ${nice(o.back)}${o.with?" · with "+esc(o.with):""}</span>${st(o)}</div><div class="acts">${acts(o)}</div></div>`;}).join("")}</div>`)+
        desk(table(["Student","Going to","With","Leaves","Back by","Asked by","Status",""],list.map(o=>{const s=sById(o.sid);return `<tr><td><b>${s?esc(s.name):o.sid}</b> <span class="sub">${s?s.cls:""}</span>${o.reason?`<div class="sub">${esc(o.reason)}</div>`:""}</td><td>${esc(o.to)}</td><td>${esc(o.with||"—")}</td><td class="nowrap">${nice(o.from)}${o.outAt?`<div class="sub">left ${esc(o.outAt)}${o.outBy?" · "+esc(o.outBy):""}</div>`:""}</td><td class="nowrap">${nice(o.back)}${o.inAt?`<div class="sub">back ${esc(o.inAt)}${o.inBy?" · "+esc(o.inBy):""}</div>`:""}</td><td>${o.by==="parent"?"Parent":"Warden"}</td><td>${st(o)}</td><td><div class="acts">${acts(o)}</div></td></tr>`;}),960))
        :card(`<div class="empty">No outpasses.</div>`)}
      ${note("How it works","The principal approves, rejects or asks to meet first; you and the parent are told. At the gate, security checks the student's ID and the person collecting them, then lets the student out, and checks them back in on return. The parent is told at each step. A student who is out is marked for you in the roll call.","blue")}`);
  }};
ACT.hoNew=()=>{if(!W())return;if(S.page!=="hwout")go("hwout");openModal(()=>modalFrame("New outpass",opForm(housed(),"hoNewSave")));};
function opForm(list,form){const T=TODAY_ISO();
  return `<form data-form="${form}" class="formgrid">
    <div class="field full"><label for="op-s">Student</label><select id="op-s" name="sid" required>${opts(list.map(s=>[s.id,s.name+" · "+s.cls]))}</select></div>
    <div class="field full"><label for="op-t">Going to</label><input id="op-t" name="to" required maxlength="80" placeholder="e.g. Home, Karur"></div>
    <div class="field"><label for="op-w">With (who takes them)</label><input id="op-w" name="with" maxlength="60" placeholder="e.g. Father"></div>
    <div class="field"><label for="op-f">Leaves on</label><input id="op-f" name="from" type="date" required value="${T}"></div>
    <div class="field"><label for="op-b">Back by</label><input id="op-b" name="back" type="date" required value="${T}"></div>
    <div class="field full"><label for="op-r">Reason</label><input id="op-r" name="reason" maxlength="120" placeholder="e.g. Weekend at home"></div>
    <div class="field full"><button class="btn primary">${form==="hoNewSave"?"Save and approve":"Ask the warden"}</button></div></form>`;}
const opOk=d=>!String(d.to||"").trim()?"Say where the student is going":!d.from||!d.back?"Choose the dates":d.back<d.from?"The return date is before the leaving date":null;
FORM.hoNewSave=d=>{if(!W())return;const bad=opOk(d);if(bad){toast(bad);return;}const s=sById(d.sid);if(!s)return;
  HSTL.outpass.push({id:"OP-"+(HSTL.seq++),sid:s.id,to:String(d.to).trim(),with:String(d.with||"").trim(),from:d.from,back:d.back,reason:String(d.reason||"").trim(),by:"warden",status:"pending",at:nice(TODAY_ISO())+" "+nowT()});
  message(s.father,`Outpass for ${s.first}: to ${String(d.to).trim()}, ${nice(d.from)} to ${nice(d.back)}. Sent to the principal for approval.`,"App + SMS","hostel");
  closeModal();audit(`Hostel outpass for ${s.name}: ${d.to}, ${d.from} → ${d.back}`,"Staff only");toast("Sent to the principal for approval");save();};
const opOf=id=>HSTL.outpass.find(o=>o.id===id);
ACT.hoYes=d=>{if(!W())return;const o=opOf(d.id),s=o&&sById(o.sid);if(!o)return;o.status="approved";o.decidedBy=S.user.n;o.decidedAt=nowT();if(s)message(s.father,`Outpass for ${s.first} to ${o.to} (${nice(o.from)} – ${nice(o.back)}) is approved.`,"App + SMS","hostel");audit(`Approved outpass ${o.id}${s?" for "+s.name:""}`,"Staff only");toast("Approved · parent told");save();};
ACT.hoNo=d=>{if(!W())return;const o=opOf(d.id),s=o&&sById(o.sid);if(!o)return;o.status="rejected";o.decidedBy=S.user.n;o.decidedAt=nowT();if(s)message(s.father,`Outpass for ${s.first} to ${o.to} was not approved. Please call the warden.`,"App + SMS","hostel");audit(`Did not approve outpass ${o.id}${s?" for "+s.name:""}`,"Staff only");toast("Not approved · parent told");save();};
ACT.hoLeft=d=>{if(!W())return;const o=opOf(d.id),s=o&&sById(o.sid);if(!o)return;o.status="out";o.outAt=nice(TODAY_ISO())+" "+nowT();if(s)message(s.father,`${s.first} left the hostel at ${nowT()}${o.with?" with "+o.with:""}.`,"App + SMS","hostel");audit(`${s?s.name:o.sid} left the hostel on outpass ${o.id}`,"Staff only");toast("Marked out · parent told");save();};
ACT.hoBack=d=>{if(!W())return;const o=opOf(d.id),s=o&&sById(o.sid);if(!o)return;o.status="back";o.inAt=nice(TODAY_ISO())+" "+nowT();if(s)message(s.father,`${s.first} is back in the hostel (${nowT()}).`,"App + SMS","hostel");audit(`${s?s.name:o.sid} back in the hostel (${o.id})`,"Staff only");toast("Back in hostel · parent told");save();};

/* ================= gate security: check hostel students out and in ================= */
OFFICE_ROLES.gate.menu=[["Gate",["gout","gate"]]];
const G=()=>S.role==="office"&&S.okey==="gate";
const photoOf=s=>s&&s.docs&&s.docs.photo&&s.docs.photo.id?`/api/file/${s.docs.photo.id}`:"";
PAGES.gout={name:"Hostel outpass",icon:"gate",mod:"core",title:"Hostel outpass check",sub:"A hostel student may leave only with an outpass approved by the principal. Check the ID and the person collecting them.",
  view(){
    const T=TODAY_ISO(),q=String(tab("goQ","")).toLowerCase().trim();
    const match=s=>!q||(s&&(s.name+" "+s.id+" "+s.cls).toLowerCase().includes(q));
    const leave=HSTL.outpass.filter(o=>o.status==="approved"&&o.from<=T&&match(sById(o.sid))).sort((a,b)=>a.from.localeCompare(b.from));
    const later=HSTL.outpass.filter(o=>o.status==="approved"&&o.from>T&&match(sById(o.sid)));
    const out=outNow().filter(o=>match(sById(o.sid))).sort((a,b)=>a.back.localeCompare(b.back));
    const noPass=q?boarders().filter(s=>match(s)&&!HSTL.outpass.some(o=>o.sid===s.id&&["approved","out"].includes(o.status))):[];
    const today=HSTL.outpass.filter(o=>(o.outAt||"").startsWith(nice(T))||(o.inAt||"").startsWith(nice(T)));
    const ck=S.ui.goCk||(S.ui.goCk={});
    const who=(o,s)=>{const r=roomOf(o.sid),ph=photoOf(s);return `<div class="go-who">${ph?`<img src="${ph}" alt="Photo of ${esc(s.name)}" class="go-ph">`:`<span class="go-ph none" aria-hidden="true">${esc((s.name||"?").split(" ").map(x=>x[0]).slice(0,2).join(""))}</span>`}
      <div class="grow"><b>${esc(s.name)}</b><small>${s.cls} · ${s.id}${r?" · room "+esc(r.room):""}</small><small>Parent: ${esc(s.father)} · ${esc(s.phone)}</small></div></div>`;};
    const leaveCard=o=>{const s=sById(o.sid);if(!s)return "";const c=ck[o.id]||{};const ready=c.id&&c.person;
      return `<div class="card go-card">${who(o,s)}
        <div class="rows go-rows"><div><span>Going to</span><b>${esc(o.to)}</b></div><div><span>Collected by</span><b>${esc(o.with||"Going alone")}</b></div><div><span>Dates</span><b>${nice(o.from)} → ${nice(o.back)}</b></div><div><span>Approved by</span><b>${esc(o.decidedBy||"Warden")}</b></div></div>
        <div class="go-checks"><label><input type="checkbox" data-chg="goCk" data-id="${o.id}" data-k="id"${c.id?" checked":""}> Student's ID card checked</label>
          <label><input type="checkbox" data-chg="goCk" data-id="${o.id}" data-k="person"${c.person?" checked":""}> ${o.with?"Person collecting checked: "+esc(o.with):"Going alone: checked with the warden"}</label></div>
        <button class="btn primary go-btn" data-act="goOut" data-id="${o.id}"${ready?"":" disabled"}>Let out</button></div>`;};
    const outCard=o=>{const s=sById(o.sid);if(!s)return "";const late=o.back<T;
      return `<div class="card go-card${late?" late":""}">${who(o,s)}<div class="rows go-rows"><div><span>Went to</span><b>${esc(o.to)}</b></div><div><span>Left</span><b>${esc(o.outAt||"")}</b></div><div><span>Back by</span><b>${nice(o.back)}${late?" · late":""}</b></div></div>
        <button class="btn primary go-btn" data-act="goIn" data-id="${o.id}">Back in · checked</button></div>`;};
    return page(`<div class="ad-bar"><div class="field"><label for="ui-goQ">Student at the gate</label><input id="ui-goQ" type="search" data-set="goQ" value="${esc(tab("goQ",""))}" placeholder="Name or admission no." autocomplete="off"></div></div>
      ${noPass.map(s=>`<div class="go-stop"><b>STOP · ${esc(s.name)} (${s.cls}) has no approved outpass.</b> Do not let them out. Call the warden${HSTL.phone?" on "+esc(HSTL.phone):""}.</div>`).join("")}
      ${block("Leaving · approved by the principal",leave.length?`<div class="go-grid">${leave.map(leaveCard).join("")}</div>`:`<p class="sub">${q?"No approved outpass for this name.":"Nobody is due to leave."}</p>`,leave.length+"")}
      ${block("Out now · check them back in",out.length?`<div class="go-grid">${out.map(outCard).join("")}</div>`:`<p class="sub">Every hostel student is in.</p>`,out.length+"")}
      ${later.length?block("Approved for later days",table(["Student","Going to","Leaves","Back by"],later.map(o=>{const s=sById(o.sid);return `<tr><td><b>${s?esc(s.name):o.sid}</b> <span class="sub">${s?s.cls:""}</span></td><td>${esc(o.to)}</td><td>${nice(o.from)}</td><td>${nice(o.back)}</td></tr>`;}),560)):""}
      ${today.length?block("Today at the gate",table(["Student","Out","In"],today.map(o=>{const s=sById(o.sid);return `<tr><td>${s?esc(s.name):o.sid}</td><td>${esc(o.outAt||"—")}</td><td>${esc(o.inAt||"—")}</td></tr>`;}),480)):""}`);
  }};
ACT.goCk=(d,el)=>{const c=(S.ui.goCk=S.ui.goCk||{});c[d.id]=c[d.id]||{};c[d.id][d.k]=el.checked;render(true);};
ACT.goOut=d=>{if(!G())return;const o=opOf(d.id),s=o&&sById(o.sid),c=(S.ui.goCk||{})[d.id]||{};if(!o||o.status!=="approved")return;
  if(!(c.id&&c.person)){toast("Tick both checks first");return;}
  o.status="out";o.outAt=nice(TODAY_ISO())+" "+nowT();o.outBy=S.user.n;o.check={id:true,person:true,by:S.user.id};
  if(s)message(s.father,`${s.first} left the hostel at ${nowT()}${o.with?" with "+o.with:""}. Checked at the gate.`,"App + SMS","hostel");
  audit(`Gate: let ${s?s.name:o.sid} out on outpass ${o.id}`,"Staff only");toast((s?s.name:"Student")+" let out · parent told");delete S.ui.goCk[d.id];save();};
ACT.goIn=d=>{if(!G())return;const o=opOf(d.id),s=o&&sById(o.sid);if(!o||o.status!=="out")return;
  o.status="back";o.inAt=nice(TODAY_ISO())+" "+nowT();o.inBy=S.user.n;
  if(s)message(s.father,`${s.first} is back in the hostel (${nowT()}).`,"App + SMS","hostel");
  audit(`Gate: ${s?s.name:o.sid} back in (outpass ${o.id})`,"Staff only");toast((s?s.name:"Student")+" back in · parent told");save();};
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.gout="Outpass";

/* ================= parent: hostel ================= */
PAGES.phostel={name:"Hostel",icon:"home",mod:"core",title:"Hostel",sub:"Your child's room, the hostel roll call and outpasses.",
  view(){
    const st=kid();if(!st||!st.hostel)return kidsBar()+note("Day scholar",esc(st?st.first:"Your child")+" does not stay in the hostel.","blue");
    const r=HSTL.stay[st.id],d=TODAY_ISO();
    const last=["night","morning"].map(k=>[k,rollOf(d,k)]).find(([,x])=>x&&x.marks&&x.marks[st.id]);
    const mk=last?last[1].marks[st.id]:null;
    const ops=HSTL.outpass.filter(o=>o.sid===st.id).slice().reverse();
    return kidsBar()+page(`<div class="grid g3">${stat("Room",r?r.room:"Not given yet",r?blockName((HSTL.rooms.find(x=>x.id===r.room)||{}).block)+" · bed "+(r.bed+1):"the warden gives it soon")}
        ${stat("Last roll call",mk?({P:"Present",A:"Absent",O:"On outpass"})[mk]:"—",last?(last[0]==="night"?"Night":"Morning")+" · "+esc(last[1].at||""):"today",{tone:mk==="A"?"red":mk==="P"?"green":""})}
        ${stat("Warden",HSTL.phone||"—","call for anything urgent")}</div>
      <div class="grid split">${block("Ask for an outpass",card(S.parent?opForm([st],"hoAsk"):`<p class="sub">Only a parent can ask for an outpass.</p>`,"sheet"))}
        ${block("Outpasses",ops.length?`<div class="card hs-list">${ops.map(o=>`<div class="hs-op"><div class="grow"><b>To ${esc(o.to)}</b><small>${nice(o.from)} → ${nice(o.back)}${o.with?" · with "+esc(o.with):""}</small>${o.outAt?`<small>Left ${esc(o.outAt)}${o.inAt?" · back "+esc(o.inAt):""} · checked at the gate</small>`:""}</div>${pill(OP[o.status][0],OP[o.status][1])}</div>`).join("")}</div>`:`<p class="sub">No outpasses yet.</p>`)}</div>`);
  }};
FORM.hoAsk=d=>{if(!S.parent)return;const st=kid();if(!st||!st.hostel||d.sid!==st.id)return;const bad=opOk(d);if(bad){toast(bad);return;}
  HSTL.outpass.push({id:"OP-P"+Date.now().toString(36).toUpperCase(),sid:st.id,to:String(d.to).trim(),with:String(d.with||"").trim(),from:d.from,back:d.back,reason:String(d.reason||"").trim(),by:"parent",status:"pending",at:nice(TODAY_ISO())+" "+nowT()});
  toast("Sent to the warden");save();};

/* ================= principal and director: summary ================= */
PAGES.hsum={name:"Hostel",icon:"home",mod:"core",title:"Hostel",sub:"Hostel students, tonight's roll call and outpasses. The warden runs the hostel.",
  view(){
    const b=boarders(),beds=HSTL.rooms.reduce((a,r)=>a+(+r.beds||0),0),d=TODAY_ISO();
    const roll=ROLL.map(([k,l])=>{const r=rollOf(d,k);return [l,r];});
    const out=outNow(),pend=HSTL.outpass.filter(o=>o.status==="pending");
    const byCls={};b.forEach(s=>{byCls[s.cls]=(byCls[s.cls]||0)+1;});
    const absent=roll.flatMap(([l,r])=>r?Object.entries(r.marks||{}).filter(([,v])=>v==="A").map(([id])=>[l,sById(id)]):[]).filter(x=>x[1]);
    const w=OFFICE.find(o=>o.okey==="warden");
    return page(`<div class="grid g4">${stat("Hostel students",b.length,housed().length+" in rooms")}${stat("Beds used",housed().length+" / "+beds)}${stat("Out now",out.length,pend.length+" outpass"+(pend.length===1?"":"es")+" waiting")}${stat("Warden",w?w.n:"—",w?w.phone||"":"")}</div>
      <div class="grid split">${block("Roll call today",card(`<div class="rows">${roll.map(([l,r])=>`<div><span>${l}</span><b>${r?Object.values(r.marks||{}).filter(v=>v==="P").length+" present · "+Object.values(r.marks||{}).filter(v=>v==="A").length+" absent · "+esc(r.at||""):"Not taken yet"}</b></div>`).join("")}</div>${absent.length?`<p style="color:var(--red);margin-bottom:0"><b>Absent:</b> ${absent.map(([l,s])=>esc(s.name)+" ("+s.cls+", "+l.toLowerCase()+")").join(", ")}</p>`:""}`))}
        ${block("Hostel students by class",card(`<div class="hs-cls">${Object.keys(byCls).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(c=>`<span><b>${c}</b> ${byCls[c]}</span>`).join("")||"None"}</div>`))}</div>
      ${block("Out of the hostel now",out.length?table(["Student","Going to","With","Back by"],out.map(o=>{const s=sById(o.sid);return `<tr><td><b>${s?esc(s.name):o.sid}</b> <span class="sub">${s?s.cls:""}</span></td><td>${esc(o.to)}</td><td>${esc(o.with||"—")}</td><td>${nice(o.back)}${o.back<d?" "+pill("Late","bad"):""}</td></tr>`;}),620):`<p class="sub">Everyone is in.</p>`)}`);
  }};

/* ================= hostel students elsewhere ================= */
/* class teacher's attendance list: a small hostel tag */
if(PAGES.tattend){const v=PAGES.tattend.view;PAGES.tattend.view=function(){let h=v.call(this);
  boarders().forEach(s=>{h=h.replace(new RegExp('(<b>'+esc(s.name).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+'</b><small>Roll '+s.roll+' ·)'),'$1 🏠 hostel ·');});return h;};}
})();
