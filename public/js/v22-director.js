"use strict";
/* =====================================================================
   Version 2.2 · the director is the highest authority
   - sees every screen of the school (read only) and the full history
     of who did what, written by the server
   - gives the final decision on big requests: new employees, fee
     concessions above ₹5,000, purchases above ₹10,000, expenses of
     ₹25,000 or more and staff leave longer than 5 days
   The server checks all of this again and applies what the director
   approves (see server/rules.js).
   ===================================================================== */
const DIR_LIMITS={concession:5000,purchase:10000,expense:25000,leaveDays:5};
ROLE_NAME.director="Director";
Object.assign(APPROVAL_TYPES,{hire:"New employee",expense:"Expense"});
APPROVAL_RULES.push(
  ["New employee","HR or principal, then the director","3 working days"],
  ["Fee concession above ₹5,000","Accountant, principal, then the director","3 working days"],
  ["Purchase above ₹10,000","Stores, accounts, principal, then the director","3 working days"],
  ["Expense of ₹25,000 or more","Accountant or principal, then the director","3 working days"],
  ["Staff leave longer than 5 days","Principal, then the director","2 working days"]
);

/* the director sees every screen; changing records stays with the school */
MENUS.director=[
  ["Overview",["dirdash","dirapprovals","history","reports"]],
  ["Admissions & records",["admissions","students","certificates"]],
  ["Academics",["attendance","timetable","syllabus","examresults","exams","qpapers"]],
  ["Faculty",["staff","obsall","otherworks"]],
  ["Accounts",["fees","transacc","mess"]],
  ["Communication",["circulars","messages"]],
  ["Safety & transport",["gate","transport","health"]],
  ["Services",["library","services"]]
];
["approve","reject","dirBack","dirBackSend","apView","histView","histCsv","histMore","histReload","goPage"].forEach(a=>READ_ACTS.add(a));

/* ---------- who decides which step ---------- */
function needsDirector(type,data){
  const d=data||{};
  if(type==="hire"||type==="expense")return true;
  if(type==="concession")return (+d.amount||0)>DIR_LIMITS.concession;
  if(type==="leave")return (+d.days||0)>DIR_LIMITS.leaveDays;
  if(type==="purchase"){const p=PURCHASES.find(x=>x.id===d.pr);return (+(p?p.amount:d.amount)||0)>DIR_LIMITS.purchase;}
  return false;
}
{
  const oldNew=newApproval;
  newApproval=function(type,title,chain,sla,data){
    const c=[...chain];
    if(needsDirector(type,data)&&c[c.length-1]!=="director")c.push("director");
    const a=oldNew(type,title,c,needsDirector(type,data)?"3 working days":sla,data);
    /* a request raised by the principal skips the principal's own step */
    if(S.role==="principal"&&a.chain[a.step]==="principal"&&a.chain.length>1)a.step++;
    return a;
  };
  const oldCanAct=canAct;
  canAct=function(a){
    if(!a||a.status==="done")return false;
    const need=a.chain[a.step];
    if(need==="director")return isDirector();
    if(isDirector())return false;
    return oldCanAct(a);
  };
  const oldDecide=decide;
  decide=function(id,ok){
    const a=APPROVALS.find(x=>x.id===id);if(!a||!canAct(a))return;
    if(!isDirector()){
      const wasLast=a.step===a.chain.length-1;
      oldDecide(id,ok);
      if(ok&&!wasLast&&a.chain[a.step]==="director")toast("Accepted · sent to the director for the final decision");
      return;
    }
    /* the director only records the decision; the server applies it */
    a.status="done";a.result=ok?"Approved":"Rejected";a.doneBy="Director";if(ok)a.step=a.chain.length;
    audit(`Director ${ok?"approved":"rejected"} ${a.id} · ${a.title}`,"Staff only");
    toast(ok?(a.type==="hire"?"Approved · the new employee is added to staff":"Approved · the school is told"):"Rejected · the principal is told");
    closeModal();render(true);
  };
  const oldDetail=apDetail;
  apDetail=function(a){
    const d=a.data||{};let h;
    if(a.type==="hire")h=`${esc(d.n)} · ${d.kind==="office"?esc((OFFICE_ROLES[d.okey]||{}).t||"Office"):"Faculty, "+esc((d.subs||[]).join(", "))} · ${inr(+d.basic||0)} a month · joins ${esc(d.joined||"—")}${d.empId?` · <b class="mono">${d.empId}</b>`:""}`;
    else if(a.type==="expense")h=`${esc(d.head)} · ${esc(d.vendor||"—")} · ${inr(+d.amount||0)}${d.reason?" · "+esc(d.reason):""}`;
    else h=oldDetail(a);
    if(a.back&&a.status!=="done")h+=`<div class="sub sentback" style="margin-top:4px">Director sent back: ${esc(a.back.note)}</div>`;
    return h;
  };
}

/* ---------- director: approvals ---------- */
const forDirector=()=>APPROVALS.filter(a=>a.status!=="done"&&a.chain[a.step]==="director"&&!(window.isMoneyAp&&isMoneyAp(a)));
function apFacts(a){
  const d=a.data||{},rows=[["Request",esc(a.id)+" · "+(APPROVAL_TYPES[a.type]||a.type)],["Raised by",esc(nameOf(a.by))+" · "+esc(a.raised||"")]];
  if(a.type==="hire")rows.push(["Name",esc(d.n)],["Post",d.kind==="office"?esc((OFFICE_ROLES[d.okey]||{}).t||"Office"):"Faculty · "+esc((d.subs||[]).join(", "))],["Qualification",esc(d.qual||"—")],["Experience",(+d.exp||0)+" years"],["Monthly basic pay",inr(+d.basic||0)],["Joins",esc(d.joined||"—")],...(d.tet?[["Teacher eligibility",esc(d.tet)+(d.tetTill?" · till "+esc(d.tetTill):"")]]:[]),...(d.reason?[["Why",esc(d.reason)]]:[]));
  else if(a.type==="concession")rows.push(["Student",esc(sname(d.sid))+" ("+esc(d.sid)+")"],["Amount",inr(+d.amount||0)],["Reason",esc(d.reason)]);
  else if(a.type==="expense")rows.push(["Head",esc(d.head)],["Vendor",esc(d.vendor||"—")],["Amount",inr(+d.amount||0)],...(d.reason?[["Details",esc(d.reason)]]:[]));
  else if(a.type==="purchase"){const p=PURCHASES.find(x=>x.id===d.pr)||{};rows.push(["Item",esc(p.item||"")],["Quantity",esc(p.qty||"")],["Amount",inr(+p.amount||0)],["Department",esc(p.dept||"")]);}
  else if(a.type==="leave")rows.push(["Staff",esc(tname(d.staff))],["Leave",esc(d.type)+" · "+esc(d.from)+" to "+esc(d.to)+" · "+d.days+" days"],["Reason",esc(d.reason)]);
  else rows.push(["Details",apDetail(a)]);
  return `<div class="rows">${rows.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join("")}</div>`;
}
ACT.apView=d=>{
  const a=APPROVALS.find(x=>x.id===d.id);if(!a)return;
  if(d.cancel||S.ui.dirBack!==a.id)S.ui.dirBack=null;
  const mine=canAct(a);
  openModal(()=>modalFrame(esc(a.title),`${apFacts(a)}
    <div style="margin-top:12px">${apStatus(a)}</div>
    ${a.back&&a.status!=="done"?note("You sent this back",esc(a.back.note),"red"):""}
    ${mine&&S.ui.dirBack===a.id?`<div class="field" style="margin-top:12px"><label for="dirNote">What should the principal look at again?</label><textarea id="dirNote" rows="3" placeholder="For example: ask for two more quotes"></textarea></div>`:""}`,
    {sub:a.status==="done"?`${a.result} by ${esc(a.doneBy||"—")}`:(canAct(a)?"Waiting for you":"Waiting"),
     actions:mine?(S.ui.dirBack===a.id
       ?`<button class="btn primary" data-act="dirBackSend" data-id="${a.id}">Send back to the principal</button><button class="btn" data-act="apView" data-id="${a.id}" data-cancel="1">Cancel</button>`
       :`<button class="btn primary" data-act="approve" data-id="${a.id}">Approve</button><button class="btn" data-act="dirBack" data-id="${a.id}">Send back with a note</button><button class="btn danger" data-act="reject" data-id="${a.id}">Reject</button>`):""}));
};
ACT.dirBack=d=>{S.ui.dirBack=d.id;render(true);setTimeout(()=>$("#dirNote")?.focus(),30);};
ACT.dirBackSend=d=>{
  const a=APPROVALS.find(x=>x.id===d.id),txt=($("#dirNote")||{}).value||"";
  if(!a||!canAct(a))return;
  if(!txt.trim()){toast("Write a short note for the principal");return;}
  const i=a.chain.lastIndexOf("principal");a.step=i>=0&&i<a.step?i:Math.max(0,a.step-1);a.back={note:txt.trim().slice(0,400),at:"Today "+now()};
  audit(`Director sent back ${a.id} · ${a.title}: ${a.back.note}`,"Staff only");
  S.ui.dirBack=null;closeModal();toast("Sent back to the principal with your note");render(true);
};
function dirRows(list){
  return list.map(a=>`<tr><td class="wrap" style="min-width:200px"><b>${esc(a.title)}</b><div class="sub">${a.id} · ${APPROVAL_TYPES[a.type]||a.type}</div></td>
    <td class="wrap sub" style="min-width:180px">${apDetail(a)}</td>
    <td>${apStatus(a)}</td>
    <td class="sub">${esc(a.raised||"")}<div>by ${esc(nameOf(a.by))}</div></td>
    <td>${a.status==="done"?pill(a.result,a.result==="Approved"?"ok":"bad")+`<div class="sub">by ${esc(a.doneBy||"—")}</div>`
      :canAct(a)?`<div class="acts"><button class="btn sm primary" data-act="approve" data-id="${a.id}">Approve</button><button class="btn sm" data-act="apView" data-id="${a.id}">Open</button></div>`
      :`<button class="btn sm" data-act="apView" data-id="${a.id}">Open</button>`}</td></tr>`);
}
PAGES.dirapprovals={name:"Approvals",icon:"tick",mod:"core",title:"Approvals",sub:"Big decisions come to you last. Approve, send back with a note, or reject.",
  view(){
    const mine=forDirector(),open=APPROVALS.filter(a=>a.status!=="done"),done=APPROVALS.filter(a=>a.status==="done");
    const byDir=done.filter(a=>a.doneBy==="Director");
    const t=tab("dirap","mine");
    const list=t==="mine"?mine:t==="open"?open.filter(a=>a.chain[a.step]!=="director"):t==="done"?done:[];
    return `<div class="dirm"><div class="grid g4">${stat("Waiting for you",mine.length,mine.length?"needs your decision":"nothing waiting",{tone:mine.length?"red":""})}${stat("With the school",open.length-mine.length,"still at an earlier step")}${stat("You approved",byDir.filter(a=>a.result==="Approved").length)}${stat("You rejected",byDir.filter(a=>a.result==="Rejected").length)}</div>
      ${subtabs("dirap",[["mine",`Waiting for you (${mine.length})`],["open","With the school"],["done","Decided"],["rules","What comes to you"]])}
      ${t==="rules"?table(["Request","Time limit"],APPROVAL_RULES.map(r=>`<tr><td><b>${r[0]}</b></td><td>${r[2]}</td></tr>`),420)
        :table(["Request","Details","Status","Raised","Decision"],dirRows(list),1000)}
      ${t==="mine"?note("Your decision is final","When you approve, the server applies it at once: a new employee gets an employee ID and a login, a concession is added to the fee account, a purchase or expense is cleared. The principal and the person who asked are told.","teal"):""}</div>`;
  }};
{
  const oldBadge=badge;
  badge=function(id){
    if(id==="dirapprovals"){const n=forDirector().length;return n?`<span class="cnt">${n}</span>`:"";}
    return oldBadge(id);
  };
}

/* ---------- history (read from the server) ---------- */
const HIST={rows:[],loaded:false,loading:false,rev:-1,err:"",more:false,at:0};
async function histLoad(force){
  if(!(isDirector()||roleKey()==="admin")||HIST.loading)return;
  if(!force&&HIST.rev===SYNC.rev&&HIST.loaded&&Date.now()-HIST.at<20000)return;
  HIST.loading=true;HIST.rev=SYNC.rev;HIST.at=Date.now();
  try{const r=await apiCall("GET","/api/history?limit=1500");HIST.rows=r.rows||[];HIST.more=!!r.more;HIST.loaded=true;HIST.err="";}
  catch(e){HIST.err=e.message;}
  finally{HIST.loading=false;}
  if(["history","dirdash"].includes(S.page))softRender();
}
ACT.histMore=async()=>{
  const last=HIST.rows[HIST.rows.length-1];if(!last)return;
  try{const r=await apiCall("GET","/api/history?limit=1500&before="+last.id);HIST.rows.push(...(r.rows||[]));HIST.more=!!r.more;render(true);}catch(e){toast(e.message);}
};
ACT.histReload=()=>{histLoad(true);toast("Refreshing history");};
const histTime=ms=>{const d=new Date(ms);return d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+" · "+d.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:false});};
const dayKey=ms=>{const d=new Date(ms);return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();};
const HKIND={change:["Change","info"],login:["Login","mute"],failed:["Wrong password","bad"],blocked:["Blocked","bad"]};
function histFiltered(){
  const who=tab("hwho",""),role=tab("hrole",""),kind=tab("hkind",""),when=tab("hwhen","7"),qq=String(tab("hq","")).toLowerCase().trim();
  const now=Date.now(),cut=when==="today"?new Date(new Date().setHours(0,0,0,0)).getTime():when==="all"?0:now-(+when)*864e5;
  return HIST.rows.filter(r=>r.at>=cut&&(!who||r.uid===who||(!r.uid&&r.name===who))&&(!role||r.role===role)&&(!kind||r.kind===kind)&&(!qq||(r.text+" "+r.area+" "+r.name).toLowerCase().includes(qq)));
}
function histRow(r){
  return `<tr><td class="sub" style="white-space:nowrap">${histTime(r.at)}</td><td><b>${esc(r.name||"—")}</b><div class="sub">${esc(r.role||"")}${r.uid&&r.uid!==r.name?" · "+esc(r.uid):""}</div></td>
    <td>${pill(...(HKIND[r.kind]||[r.kind,"mute"]))}</td><td class="wrap" style="min-width:260px">${esc(r.text)}</td><td class="sub">${esc(r.area)}</td>
    <td><button class="btn sm" data-act="histView" data-id="${r.id}">Details</button></td></tr>`;
}
function histItem(r){
  const t=new Date(r.at).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:false});
  return `<button type="button" class="hitem" data-act="histView" data-id="${r.id}"><span class="hdot k-${r.kind}"></span><span class="grow"><b>${esc(r.text)}</b><small>${esc(r.name||"—")} · ${esc(r.role||"")} · ${esc(r.area)}</small></span><time>${t}</time></button>`;
}
ACT.histView=d=>{
  const r=HIST.rows.find(x=>String(x.id)===String(d.id));if(!r)return;
  const det=r.detail||{};
  openModal(()=>modalFrame("What happened",`<div class="rows">
      <div><span>When</span><b>${histTime(r.at)}</b></div><div><span>Who</span><b>${esc(r.name||"—")} · ${esc(r.role||"")}${r.uid?" · "+esc(r.uid):""}</b></div>
      <div><span>Kind</span><b>${(HKIND[r.kind]||[r.kind])[0]}</b></div><div><span>Area</span><b>${esc(r.area)}</b></div>
      <div><span>What</span><b>${esc(r.text)}</b></div>
      ${(det.changes||[]).length?`<div><span>Records changed</span><b>${det.changes.map(esc).join("<br>")}</b></div>`:""}
      ${det.server?`<div><span>Then</span><b>${esc(det.server)}</b></div>`:""}
      <div><span>Computer</span><b class="mono">${esc(r.ip||"—")}</b></div><div><span>Entry number</span><b class="mono">${r.id}</b></div></div>`,
    {sub:"Written by the school server. It can't be edited or deleted from any login."}));
};
ACT.histCsv=()=>csvDownload("vidyaa-vikas-history.csv",["Time","Person","ID","Role","Kind","Area","What happened","Computer"],histFiltered().map(r=>[new Date(r.at).toLocaleString("en-IN"),r.name,r.uid,r.role,(HKIND[r.kind]||[r.kind])[0],r.area,r.text,r.ip]));
PAGES.history={name:"History",icon:"clip",mod:"core",title:"History",sub:"Everything that was done in the ERP: who, what and when. Written by the server, so nobody can edit it.",
  view(){
    histLoad();
    if(!HIST.loaded)return HIST.err?note("Couldn't load the history",esc(HIST.err),"red"):card(`<div class="empty">Loading history…</div>`);
    const rows=histFiltered(),today=dayKey(Date.now()),tRows=HIST.rows.filter(r=>dayKey(r.at)===today);
    const people=[...new Map(HIST.rows.map(r=>[r.uid||r.name,r.name+(r.role?" · "+r.role:"")])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    const roles=[...new Set(HIST.rows.map(r=>r.role).filter(Boolean))].sort();
    const groups=[];let cur=null;
    rows.slice(0,600).forEach(r=>{const k=dayKey(r.at);if(!cur||cur.k!==k){cur={k,label:new Date(r.at).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"}),rows:[]};groups.push(cur);}cur.rows.push(r);});
    const moreOn=tab("hmore","0")==="1",nExtra=[tab("hwho",""),tab("hrole",""),tab("hkind","")].filter(Boolean).length;
    return `<div class="dirm"><div class="grid g4">
        ${stat("Actions today",tRows.filter(r=>r.kind==="change").length,new Set(tRows.filter(r=>r.kind==="change").map(r=>r.uid)).size+" people made changes")}
        ${stat("Logins today",tRows.filter(r=>r.kind==="login"&&r.text==="Logged in").length,new Set(tRows.filter(r=>r.kind==="login").map(r=>r.uid)).size+" people")}
        ${stat("Wrong passwords today",tRows.filter(r=>r.kind==="failed").length,"failed login tries",{tone:tRows.some(r=>r.kind==="failed")?"red":""})}
        ${stat("Blocked by the rules today",tRows.filter(r=>r.kind==="blocked").length,"changes the server refused",{tone:tRows.some(r=>r.kind==="blocked")?"red":""})}
      </div>
      <div class="formgrid hist-filt">
        <div class="field"><label for="ui-hq">Search</label><input id="ui-hq" type="search" data-set="hq" value="${esc(tab("hq",""))}" placeholder="Name, record or words"></div>
        ${selectUI("hwhen","When",[["today","Today"],["1","Last 24 hours"],["7","Last 7 days"],["30","Last 30 days"],["all","Everything"]],"7")}
        <button type="button" class="btn sm hist-more" data-ui="hmore:${moreOn?"0":"1"}">${moreOn?"Fewer filters":"More filters"}${nExtra?" ("+nExtra+")":""}</button>
        <div class="hist-extra${moreOn?" open":""}">
        ${selectUI("hwho","Person",[["","Everyone"],...people],"")}
        ${selectUI("hrole","Role",[["","All roles"],...roles.map(r=>[r,r])],"")}
        ${selectUI("hkind","Kind",[["","Everything"],["change","Changes"],["login","Logins and logouts"],["failed","Wrong passwords"],["blocked","Blocked by the rules"]],"")}
        </div>
      </div>
      <div class="row"><span class="sub">${rows.length} entr${rows.length===1?"y":"ies"}${rows.length>600?" · showing the latest 600":""}</span><span style="flex:1"></span>
        <button class="btn sm" data-act="histReload">Refresh</button><button class="btn sm" data-act="histCsv">Download (CSV)</button></div>
      ${groups.length?groups.map(g=>block(g.label,`<div class="hist-tbl">${table(["Time","Person","Kind","What happened","Area",""],g.rows.map(histRow),900)}</div><div class="hist-feed card">${g.rows.map(histItem).join("")}</div>`,g.rows.length+" entries")).join(""):card(`<div class="empty">Nothing matches. Try “Everything” under When.</div>`)}
      ${HIST.more?`<div class="row"><button class="btn" data-act="histMore">Load older history</button></div>`:""}</div>`;
  }};

/* ---------- director dashboard: decisions and live activity first ---------- */
{
  const old=PAGES.dirdash.view;
  PAGES.dirdash.sub=()=>`${TODAY.long} · ${TODAY.term} · you see everything and give the final approval`;
  PAGES.dirdash.view=function(){
    histLoad();
    const mine=forDirector();
    const feed=(HIST.rows.some(r=>r.kind!=="login")?HIST.rows.filter(r=>r.kind!=="login"):HIST.rows).slice(0,8);
    return `<div class="dirm"><div class="grid split dir-top">
        ${block("Needs your decision",mine.length?card(`<div class="list">${mine.slice(0,6).map(a=>`<div><span class="dot"></span><div class="grow"><b>${esc(a.title)}</b><div class="sub">${APPROVAL_TYPES[a.type]||a.type} · ${esc(nameOf(a.by))} · ${esc(a.raised||"")}</div></div><button class="btn sm primary" data-act="apView" data-id="${a.id}">Decide</button></div>`).join("")}</div>`)
          :card(`<div class="empty">Nothing is waiting for you.</div>`),mine.length?`<button class="btn sm" data-go="dirapprovals">${mine.length} waiting · see all</button>`:"")}
        ${block("Latest activity",card(HIST.loaded?(feed.length?`<div class="list">${feed.map(r=>`<div><span class="hdot k-${r.kind}"></span><div class="grow">${esc(r.text)}<div class="sub">${esc(r.name)} · ${esc(r.role)} · ${histTime(r.at)}</div></div></div>`).join("")}</div>`:`<div class="empty">No activity yet.</div>`):`<div class="empty">Loading…</div>`),`<button class="btn sm" data-go="history">Full history</button>`)}
      </div>${old.call(this)}</div>`;
  };
}

/* ---------- staff: add a new employee (goes to the director) ---------- */
{
  const old=PAGES.staff.view;
  PAGES.staff.view=function(){
    let h=old.call(this);
    if(tab("sftab","records")!=="records")return h;
    const hires=APPROVALS.filter(a=>a.type==="hire");
    const open=hires.filter(a=>a.status!=="done"),recent=hires.filter(a=>a.status==="done").slice(0,5);
    const canAdd=S.role==="principal"||roleKey()==="hr";
    const top=`${canAdd?`<div class="row"><button class="btn primary" data-act="hireOpen">Add new employee</button><span class="sub">New staff join after the director approves. The employee ID and login are made then.</span></div>`:""}
      ${open.length||recent.length?block("New employees",table(["Request","Details","Status","Raised","Decision"],(isDirector()?dirRows:x=>approvalRows(x))([...open,...recent]),980),open.length+" waiting"):""}`;
    return h.replace(/(<\/div>)/,"$1"+top);
  };
}
ACT.hireOpen=()=>openModal(()=>modalFrame("Add new employee",`<form data-form="hireReq" class="formgrid">
    <div class="field full"><label for="hn">Full name</label><input id="hn" name="n" required maxlength="80"></div>
    <div class="field"><label for="hk">Post</label><select id="hk" name="post">${opts([["teacher","Faculty (teacher)"],...Object.entries(OFFICE_ROLES).map(([k,r])=>["office:"+k,r.t])],"teacher")}</select></div>
    <div class="field"><label for="hs">Subjects (faculty)</label><input id="hs" name="subs" placeholder="e.g. Physics, Science"></div>
    <div class="field"><label for="hq">Qualification</label><input id="hq" name="qual" placeholder="e.g. M.Sc, B.Ed"></div>
    <div class="field"><label for="he">Experience (years)</label><input id="he" name="exp" type="number" min="0" max="45" value="0"></div>
    <div class="field"><label for="hb">Monthly basic pay (₹)</label><input id="hb" name="basic" type="number" min="1000" step="500" required></div>
    <div class="field"><label for="hj">Joins (month and year)</label><input id="hj" name="joined" placeholder="e.g. Jan 2027" required></div>
    <div class="field"><label for="ht">Teacher eligibility</label><select id="ht" name="tet">${opts(["CTET","TNTET","—"],"CTET")}</select></div>
    <div class="field"><label for="htt">Valid till</label><input id="htt" name="tetTill" placeholder="e.g. Jun 2030"></div>
    <div class="field"><label for="hp">Phone</label><input id="hp" name="phone" inputmode="tel" maxlength="15"></div>
    <div class="field"><label for="hm">Email</label><input id="hm" name="email" type="email" maxlength="80"></div>
    <div class="field full"><label for="hr">Why we need this person</label><textarea id="hr" name="reason" rows="2" required></textarea></div>
    <div class="field full row"><button class="btn primary">Send for approval</button></div>
  </form>`,{sub:"The director gives the final approval. The server then creates the employee ID and login."}));
FORM.hireReq=d=>{
  const basic=parseInt(d.basic,10);
  if(!d.n||!basic||!d.joined||!d.reason){toast("Fill in name, pay, joining month and the reason");return;}
  const office=d.post.startsWith("office:"),okey=office?d.post.split(":")[1]:null;
  const subs=office?[]:String(d.subs||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(!office&&!subs.length){toast("Enter at least one subject for a faculty post");return;}
  const data={kind:office?"office":"teacher",n:d.n,subs,okey,qual:d.qual||"—",exp:+d.exp||0,basic,joined:d.joined,tet:office?"":d.tet,tetTill:office?"":d.tetTill,phone:d.phone||"",email:d.email||"",reason:d.reason};
  newApproval("hire",`New ${office?(OFFICE_ROLES[okey]||{}).t.toLowerCase():"faculty"}: ${d.n}${subs.length?" ("+subs.join(", ")+")":""}`,["principal","director"],"3 working days",data);
  closeModal();toast("Sent for approval");render(true);
};

/* ---------- big expenses go to the director ---------- */
{
  const old=FORM.expense;
  FORM.expense=d=>{
    const a=parseInt(d.amount,10);
    if(!d.head||!a||a<DIR_LIMITS.expense)return old(d);
    newApproval("expense",`${d.head} · ${inr(a)}`,S.role==="principal"?["principal","director"]:["accounts","principal","director"],"3 working days",{head:d.head,vendor:d.vendor||"—",amount:a});
    toast("Expenses of "+inr(DIR_LIMITS.expense)+" or more need the director · request sent");render(true);
  };
}

/* ---------- keep derived lists safe when a new employee arrives ---------- */
{
  const old=deriveAll;
  deriveAll=function(){old();STAFF.forEach(s=>{if(STAFF_ATT[s.id]==null)STAFF_ATT[s.id]=100;});};
}

/* text boxes grow with what is typed (for browsers without CSS field-sizing) */
(function(){
  if(window.CSS&&CSS.supports&&CSS.supports("field-sizing","content"))return;
  const fit=t=>{t.style.height="auto";t.style.height=Math.min(t.scrollHeight+2,320)+"px";};
  document.addEventListener("input",e=>{if(e.target.tagName==="TEXTAREA")fit(e.target);});
})();
