"use strict";
/* =====================================================================
   Principal and office pages, part 3:
   safety and transport (ch.11), staff (ch.12), library and services
   (ch.13), reports (ch.14), data safety, modules and rollout (ch.15-17)
   ===================================================================== */

/* ---------------- gate: visitors and pickup ---------------- */
PAGES.gate={name:"Gate and pickup",icon:"gate",mod:"safety",title:"Gate, visitors and pickup",sub:"Only approved people collect a child, and every visitor is recorded.",
  view(){
    const t=tab("gtab","pickup");
    let body="";
    if(t==="pickup"){
      const r=S.ui.pickres;
      body=`<div class="grid split">${block("Check a pickup",card(`<form data-form="pickup" class="formgrid">
          <div class="field"><label for="g1">Admission number</label><input id="g1" name="sid" placeholder="e.g. ST24040" autocapitalize="characters"></div>
          <div class="field"><label for="g2">Pickup code</label><input id="g2" name="code" inputmode="numeric" placeholder="4 digits"></div>
          <div class="field"><button class="btn primary">Check</button></div></form>
          ${r?(r.ok?`<div class="note t-green" style="margin-top:14px"><b>Match · ${esc(r.p.name)} (${r.p.rel})</b>May collect ${esc(r.s.name)}, ${cl(r.s.cls)}. Check the face against the photo on file.<div class="row" style="margin-top:8px"><span class="av lg">${ini(r.p.name)}</span><button class="btn sm primary" data-act="handover" data-sid="${r.s.id}" data-who="${esc(r.p.name)}">Hand over and log</button></div></div>`
            :`<div class="note t-red" style="margin-top:14px"><b>No match</b>${esc(r.msg)} Do not release the child. Call the front office.</div>`):""}
          <p class="sub" style="margin-top:10px">Demo: open a student profile (Parents tab) to see who is approved. Codes are sent only to the pickup person; for the demo, ${esc(sById("ST24040").pickup[0].name)} uses code <code>${sById("ST24040").pickup[0].code}</code> for ST24040.</p>`,"sheet"))}
        ${block("Handovers today",HANDOVERS.length?table(["Time","Child","Collected by","Guard"],HANDOVERS.map(h=>`<tr><td class="mono">${h.t}</td><td>${esc(sname(h.sid))}</td><td>${esc(h.who)}</td><td>${esc(h.guard)}</td></tr>`),400):card(`<p class="sub">No handovers yet today.</p>`,"sheet"))}</div>
        ${block("Early leave requests",table(["Child","Leaves at","Reason","Collected by","Progress",""],EARLY.map(e=>{const s=sById(e.sid);
          return `<tr><td><b>${esc(s.name)}</b><div class="sub">${s.cls}</div></td><td>${e.time}</td><td>${esc(e.reason)}</td><td>${e.who}</td><td style="min-width:250px">${e.step<0?pill("Rejected","bad"):flow(EARLY_STEPS.map(x=>[x[0],""]),e.step,"red",true)}</td>
          <td>${e.step===3&&["gate","front","principal"].includes(roleKey())?`<button class="btn sm primary" data-act="earlyHand" data-id="${e.id}">Hand over</button>`:e.step===4?pill("Handed over "+e.done,"ok"):""}</td></tr>`;})))}
        ${block("Safe pickup step by step",flow([["Parent adds","pickup person"],["Code sent","to that person"],["Gate checks","photo and code"],["Teacher releases","the child"],["Handover logged","time and guard"]],-1,"red"))}`;
    }
    if(t==="visitors")body=`${card(`<form data-form="visitor" class="formgrid">
        <div class="field"><label for="v1">Visitor name</label><input id="v1" name="name" required></div>
        <div class="field"><label for="v2">Phone</label><input id="v2" name="phone"></div>
        <div class="field"><label for="v3">ID shown</label><select id="v3" name="idType">${opts(["Driving licence","Voter ID","Aadhaar (masked)","Company ID","PAN card"])}</select></div>
        <div class="field"><label for="v4">Purpose</label><input id="v4" name="purpose" required></div>
        <div class="field"><label for="v5">To meet</label><select id="v5" name="meet">${opts(STAFF.map(s=>[s.id,s.n]))}</select></div>
        <div class="field"><button class="btn primary">Sign in and print badge</button></div></form>`,"sheet")}
      ${table(["Badge","Visitor","ID","Purpose","Meeting","In","Out",""],VISITORS.map(v=>`<tr><td class="mono">${v.badge}</td><td><b>${esc(v.name)}</b><div class="sub mono">${esc(v.phone)}</div></td><td class="sub">${v.idType}</td><td>${esc(v.purpose)}</td><td>${esc(tname(v.meet))}</td><td class="mono">${v.in}</td><td class="mono">${v.out||"—"}</td><td>${v.out?"":`<button class="btn sm" data-act="visitorOut" data-b="${v.badge}">Sign out</button>`}</td></tr>`),900)}
      <p class="sub">${VISITORS.filter(v=>!v.out).length} visitors on campus now. The person they meet is told in the app. A photo is taken at the desk in the full build.</p>`;
    return `${subtabs("gtab",[["pickup","Pickup and early leave"],["visitors","Visitor register"]])}${body}`;
  }};
FORM.pickup=d=>{
  const s=sById((d.sid||"").toUpperCase());
  if(!s)S.ui.pickres={ok:false,msg:"No student with that admission number."};
  else{const p=s.pickup.find(x=>x.code===d.code);S.ui.pickres=p?{ok:true,s,p}:{ok:false,msg:`The code is not one of the ${s.pickup.length} approved pickup persons for ${s.name}.`};}
  audit("Pickup check for "+(d.sid||"?")+": "+(S.ui.pickres.ok?"match":"no match"),"Private");render(true);
};
ACT.handover=d=>{HANDOVERS.unshift({t:now(),sid:d.sid,who:d.who,guard:S.user.n});S.ui.pickres=null;audit("Handed over "+d.sid+" to "+d.who);toast("Handover logged with time and guard");render(true);};
ACT.earlyHand=d=>{const e=EARLY.find(x=>x.id===d.id);e.step=4;e.done=now();HANDOVERS.unshift({t:now(),sid:e.sid,who:e.who,guard:S.user.n});message(sById(e.sid).father,`${sById(e.sid).first} was handed over at ${now()}`,"App","pickup");audit("Early leave handover "+e.id);toast("Handed over · parent told");render(true);};
FORM.visitor=d=>{if(!d.name||!d.purpose){toast("Enter the name and purpose");return;}const b="V-0"+(VISITOR_SEQ++);VISITORS.unshift({badge:b,name:d.name,phone:d.phone||"—",idType:d.idType,purpose:d.purpose,meet:d.meet,in:now(),out:null});message(tname(d.meet),d.name+" is at the gate to meet you","App","visitor");audit("Visitor "+d.name+" signed in ("+b+")");toast("Badge "+b+" printed · "+tname(d.meet)+" told");render(true);};
ACT.visitorOut=d=>{VISITORS.find(v=>v.badge===d.b).out=now();toast("Signed out");render(true);};

/* ---------------- transport ---------------- */
function expiryPill(date){const d=new Date(date),today=new Date("2026-12-03"),days=Math.round((d-today)/864e5);return days<0?pill("Expired "+date,"bad"):days<=45?pill(date+" · "+days+" days","warn"):`<span class="sub">${date}</span>`;}
PAGES.transport={name:"Transport",icon:"bus",mod:"safety",title:"Bus routes and GPS",sub:"Assign students to routes and stops. Parents see the bus on a map.",
  view(){
    const t=tab("trtab","live");
    let body="";
    if(t==="live"){
      const rid=tab("trr","R4"),r=ROUTES.find(x=>x.id===rid);
      body=`<div class="tiles">${ROUTES.map(x=>{const st=STUDENTS.filter(s=>s.route===x.id),b=st.filter(s=>BOARDED[s.id]).length;return `<button class="tile t-${x.eta?"orange":"blue"}" data-ui="trr:${x.id}"><header>${x.id} · ${x.status}</header><div><b>${b} / ${st.length}</b>boarded · ${esc(x.driver)}</div></button>`;}).join("")}</div>
        <div class="grid split">${block(`${r.bus}`,busMap(r),`${r.status} · attendant ${r.attendant}`)}
        ${block("Boarding list",table(["Stop","Student","Boarded"],STUDENTS.filter(s=>s.route===rid).sort((a,b)=>a.stop-b.stop).map(s=>`<tr><td class="sub">${esc(r.stops[s.stop])}</td><td>${esc(s.name)} <span class="sub">${s.cls}</span></td><td>${BOARDED[s.id]?pill(BOARDED[s.id],"ok"):isAbsentToday(s)?pill("Absent · seat empty","mute"):pill("Not boarded","warn")}</td></tr>`),380))}</div>
        ${note("Boarding alerts","Parents get an app message when the child gets on and off the bus. When a child is marked absent, the bus is told and the seat is shown as empty.","blue")}`;
    }
    if(t==="routes")body=table(["Route","Bus","Driver","Attendant","Stops","#Students",""],ROUTES.map(x=>`<tr><td><b>${x.id}</b></td><td>${x.bus}</td><td>${esc(x.driver)}<div class="sub mono">${x.phone}</div></td><td>${esc(x.attendant)}</td><td class="wrap sub">${x.stops.join(" → ")} → School</td><td class="num">${STUDENTS.filter(s=>s.route===x.id).length}</td><td><button class="btn sm" data-ui="trtab:live" data-act="noop">Live</button></td></tr>`),1000);
    if(t==="papers")body=`${table(["Bus","Fitness","Insurance","Permit","Driver licence","Driver police check"],ROUTES.map(x=>`<tr><td><b>${x.id}</b> <span class="sub">${x.bus.split("·")[1]}</span></td><td>${expiryPill(x.papers.fitness)}</td><td>${expiryPill(x.papers.insurance)}</td><td>${expiryPill(x.papers.permit)}</td><td>${expiryPill(x.papers.licence)}</td><td>${pill("Verified","ok")}</td></tr>`),860)}
      ${note("Reminders are automatic","The transport in-charge gets an app and e-mail reminder 45 days before any vehicle or driver paper expires.","red")}`;
    return `${subtabs("trtab",[["live","Live buses"],["routes","Routes"],["papers","Vehicle papers"]])}${body}`;
  }};
ACT.noop=(d,el)=>{const u=el.dataset.ui;if(u){const i=u.indexOf(":");S.ui[u.slice(0,i)]=u.slice(i+1);render(true);}};

/* ---------------- health room and incidents ---------------- */
PAGES.health={name:"Health and incidents",icon:"heart",mod:"safety",title:"Health room and incidents",sub:"Record illness and injuries, call parents, and log any incident with a clear timeline.",
  view(){
    const t=tab("htab","room");
    let body="";
    if(t==="room")body=`<div class="grid g3">${stat("Visits today",HEALTH.length)}${stat("Sent home",HEALTH.filter(h=>h.home).length)}${stat("Cluster alert","None","3 or more similar cases in a class raise an alert",{tone:"green"})}</div>
      ${card(`<form data-form="health" class="formgrid"><div class="field full"><label for="h1">Student</label><select id="h1" name="sid">${studentOptions()}</select></div>
        <div class="field"><label for="h2">Complaint</label><input id="h2" name="what" required></div><div class="field"><label for="h3">Action taken</label><input id="h3" name="action" required></div>
        <div class="field"><label class="checks"><input type="checkbox" name="home"> Sent home (parent called)</label></div><div class="field"><button class="btn primary">Record visit</button></div></form>`,"sheet")}
      ${table(["Time","Student","Complaint","Action","Sent home"],HEALTH.map(h=>`<tr><td class="mono">${h.time}</td><td>${esc(sname(h.sid))} <span class="sub">${sById(h.sid).cls}</span></td><td>${esc(h.what)}</td><td class="wrap">${esc(h.action)}</td><td>${h.home?pill("Yes","warn"):"No"}</td></tr>`),760)}`;
    if(t==="inc")body=`${card(`<form data-form="incident" class="formgrid"><div class="field"><label for="i1">Type</label><select id="i1" name="type">${opts(["Minor injury","Behaviour","Property damage","Safety concern","Bullying report"])}</select></div>
        <div class="field"><label for="i2">Place</label><input id="i2" name="place" required></div><div class="field full"><label for="i3">What happened</label><input id="i3" name="summary" required></div><div class="field"><button class="btn primary">Log incident</button></div></form>`,"sheet")}
      ${INCIDENTS.map(i=>card(`<div class="row c" style="justify-content:space-between"><div><b>${i.id} · ${esc(i.type)}</b> <span class="sub">${i.date} · ${esc(i.place)}</span><p style="margin-top:4px">${esc(i.summary)}</p></div><div class="row c">${pill(i.sev,"warn")}${pill(i.status,i.status==="Closed"?"ok":"info")}${i.status!=="Closed"?`<button class="btn sm" data-act="closeInc" data-id="${i.id}">Close</button>`:""}</div></div>
        <div class="list" style="margin-top:10px">${i.timeline.map(([tm,x])=>`<div class="t-red"><span class="dot"></span><span class="mono">${tm}</span><div class="grow">${esc(x)}</div></div>`).join("")}</div>`)).join("")}`;
    if(t==="counsel"){
      const ok=can("health");
      body=!ok?lockedBox("Locked","Counselling notes are open only to the counsellor, nurse and principal.")
        :!S.ui.cview?lockedBox("Confidential support notes","Named persons only. Opening them writes your name to the audit log.","openCounsel")
        :table(["Date","Student","Note","By"],COUNSEL.map(c=>`<tr><td>${c.date}</td><td>${esc(sname(c.sid))}</td><td class="wrap">${esc(c.note)}</td><td>${esc(c.by)}</td></tr>`),640);
    }
    return `${subtabs("htab",[["room","Health room"],["inc","Incidents"],["counsel","Counselling (locked)"]])}${body}`;
  }};
FORM.health=d=>{if(!d.what||!d.action){toast("Enter the complaint and action");return;}HEALTH.unshift({time:now(),sid:d.sid,what:d.what,action:d.action,home:d.home,by:S.user.n});if(d.home)message(sById(d.sid).father,sById(d.sid).first+" is unwell and resting in the health room. Please collect.","Call + app","health");audit("Health room visit for "+d.sid,"Locked");toast(d.home?"Visit recorded · parent called":"Visit recorded");render(true);};
FORM.incident=d=>{if(!d.place||!d.summary){toast("Enter the place and what happened");return;}INCIDENTS.unshift({id:"INC-0"+(20+INCIDENTS.length-2),date:"Today",type:d.type,place:d.place,summary:d.summary,sev:"Minor",status:"Open",timeline:[[now(),"Logged by "+S.user.n]]});audit("Logged incident: "+d.type);toast("Incident logged · principal told");render(true);};
ACT.closeInc=d=>{const i=INCIDENTS.find(x=>x.id===d.id);i.status="Closed";i.timeline.push([now(),"Closed by "+S.user.n]);toast("Incident closed");render(true);};
ACT.openCounsel=()=>{S.ui.cview=true;audit("Opened counselling notes","Locked");toast("Opened. Your view is recorded");render(true);};

/* ---------------- staff ---------------- */
PAGES.staff={name:"Staff",icon:"staff",mod:"staff",title:"Staff, leave and payroll",sub:"Look after the people who teach.",
  view(){
    const t=tab("sftab","records");
    let body="";
    if(t==="records"){
      const exp=d=>{const x=new Date("1 "+d),days=Math.round((x-new Date("2026-12-03"))/864e5);return days<0?pill("Expired "+d,"bad"):days<120?pill("Till "+d,"warn"):`<b>Till ${d}</b>`;};
      body=`<div class="grid g4">${stat("Teaching staff",TEACHERS.length)}${stat("Office and support",OFFICE.length)}${stat("Student–teacher ratio",Math.round(STUDENTS.length/TEACHERS.length)+" : 1","board norm 30 : 1")}${stat("TET / CTET expiring",TEACHERS.filter(x=>new Date("1 "+x.tetTill)-new Date("2026-12-03")<120*864e5).length,"within 4 months",{tone:"amber"})}</div>
        <div class="people">${TEACHERS.map(x=>`<div class="person"><div class="top"><div class="av lg">${ini(x.n)}</div><div style="min-width:0"><b>${esc(x.n)}</b><div class="sub">${x.subs.join(", ")}${x.ct?" · class teacher "+x.ct:""}</div></div></div>
          <div class="kv"><span>Employee ID</span><b class="mono">${x.id}</b></div><div class="kv"><span>Qualification</span><b>${x.qual}</b></div>
          <div class="kv"><span>${x.tet}</span>${exp(x.tetTill)}</div><div class="kv"><span>Police verification</span><b>${x.police}</b></div>
          <div class="kv"><span>Sections</span><b>${x.sec.join(", ")}</b></div><div class="kv"><span>Experience</span><b>${x.exp} yrs · since ${x.joined}</b></div></div>`).join("")}</div>
        ${block("Office and support staff",table(["Name","Role","Qualification","Joined","Police verification"],OFFICE.map(o=>`<tr><td><b>${esc(o.n)}</b> <span class="sub mono">${o.id}</span></td><td>${o.okey==="principal"?"Principal":o.counsellor?"Counsellor":OFFICE_ROLES[o.okey].t}</td><td>${o.qual}</td><td>${o.joined}</td><td>${o.police}</td></tr>`),700))}`;
    }
    if(t==="leave"){
      body=`${block("Today",table(["Staff","Status","Note"],STAFF.map(s=>{const x=STAFF_TODAY[s.id];return `<tr><td><b>${esc(s.n)}</b></td><td>${x?pill(x.state,x.state==="Late"?"warn":"bad"):pill("Present","ok")}</td><td class="sub">${x?x.why:"Biometric 07:3"+(s.id.charCodeAt(5)%10)}</td></tr>`;}).slice(0,12),520),"biometric and app")}
        ${block("Leave requests",table(["Request","Details","Status","Time limit","Action"],approvalRows(APPROVALS.filter(a=>a.type==="leave")),980))}
        ${block("Leave history",table(["Staff","Type","From","To","#Days","Reason","Status"],LEAVE_HISTORY.map(l=>`<tr><td>${esc(tname(l.staff))}</td><td>${l.type}</td><td>${l.from}</td><td>${l.to}</td><td class="num">${l.days}</td><td>${esc(l.reason)}</td><td>${pill(l.state,l.state==="Approved"?"ok":"bad")}</td></tr>`),760))}
        ${block("Leave balance",table(["Staff","#Casual","#Sick","#Earned","Attendance this month"],TEACHERS.map(s=>`<tr><td>${esc(s.n)}</td><td class="num">${LEAVE_BAL[s.id].CL}</td><td class="num">${LEAVE_BAL[s.id].SL}</td><td class="num">${LEAVE_BAL[s.id].EL}</td><td>${attPill(STAFF_ATT[s.id])}</td></tr>`),560))}`;
    }
    if(t==="payroll"){
      if(!can("salary"))body=lockedBox("Salary details are locked","Open only to the principal, HR and accounts.");
      else if(!S.ui.payview)body=lockedBox("Payroll register","Salary details are locked. Opening them writes your name to the audit log.","openPay");
      else{const P=STAFF.map(s=>[s,payOf(s)]);
        body=`<div class="grid g4">${stat("Staff on payroll",STAFF.length)}${stat("Gross for December",lakh(sum(P.map(x=>x[1].gross))))}${stat("Deductions",lakh(sum(P.map(x=>x[1].gross-x[1].net))),"PF, ESI, PT, TDS")}${stat("Net pay",lakh(sum(P.map(x=>x[1].net))))}</div>
        <div class="row"><button class="btn primary" data-act="runPayroll">Run December payroll</button><button class="btn" data-act="exportPayroll">Download register (CSV)</button></div>
        ${table(["Staff","#Basic","#HRA","#DA","#Gross","#PF","#ESI","#PT","#TDS","#Net",""],P.map(([s,p])=>`<tr><td><b>${esc(s.n)}</b></td><td class="num">${inr(p.basic)}</td><td class="num">${inr(p.hra)}</td><td class="num">${inr(p.da)}</td><td class="num">${inr(p.gross)}</td><td class="num">${inr(p.pf)}</td><td class="num">${p.esi?inr(p.esi):"—"}</td><td class="num">${inr(p.pt)}</td><td class="num">${p.tds?inr(p.tds):"—"}</td><td class="num"><b>${inr(p.net)}</b></td><td><button class="btn sm" data-act="payslip" data-id="${s.id}">Payslip</button></td></tr>`),1100)}
        ${note("How payroll is worked out","HRA 20% and DA 12% of basic. PF 12% of basic up to ₹1,800. ESI 0.75% when gross is ₹21,000 or less. Professional tax ₹200. TDS is a simple estimate for the demo.","orange")}`;}
    }
    if(t==="duty"){
      const count={};Object.values(ROSTER).forEach(id=>{count[id]=(count[id]||0)+1;});
      body=`${table(["Duty",...DAYS],DUTIES.map(u=>`<tr><td><b>${u}</b></td>${DAYS.map(d=>`<td>${esc(tname(ROSTER[d+"|"+u]).split(" ").slice(-1)[0])}</td>`).join("")}</tr>`),760)}
        ${block("Shared fairly",card(hbars(TEACHERS.map(x=>({label:x.n,value:count[x.id]||0,max:4,show:(count[x.id]||0)+" duties",tone:"orange"})),true)),"duties this week")}`;
    }
    if(t==="training"){
      body=`${note("Training hours","CBSE asks each teacher to complete 50 hours of training in a year. Hours are recorded as sessions are attended.","orange")}
        ${card(hbars(TEACHERS.map(x=>({label:x.n,value:x.train,max:TRAINING_TARGET,show:x.train+" / "+TRAINING_TARGET+" h",tone:x.train>=TRAINING_TARGET?"green":x.train>=30?"orange":"red"})),true))}`;
    }
    return `${subtabs("sftab",[["records","Staff records"],["leave","Attendance and leave"],["payroll","Payroll"],["duty","Duty roster"],["training","Training hours"]])}${body}`;
  }};
ACT.openPay=()=>{S.ui.payview=true;audit("Opened payroll register","Locked");toast("Opened. Your view is recorded");render(true);};
ACT.runPayroll=()=>{audit("Ran December payroll","Locked");toast("December payroll calculated · payslips ready for "+STAFF.length+" staff");};
ACT.exportPayroll=()=>csvDownload("payroll-december-2026.csv",["Employee","Name","Basic","HRA","DA","Gross","PF","ESI","PT","TDS","Net"],STAFF.map(s=>{const p=payOf(s);return[s.id,s.n,p.basic,p.hra,p.da,p.gross,p.pf,p.esi,p.pt,p.tds,p.net];}));
function payslipHTML(s){const p=payOf(s);return `<div class="cert" style="font-family:var(--body)"><div class="meta"><span>Payslip · December 2026</span><span>${s.id}</span></div><div class="doc-hd">${logoImg()}<div><b>${esc(SCHOOL.name)}</b><small>${SCHOOL.web} · ${SCHOOL.phone}</small></div></div>
  <div class="rows"><div><span>Name</span><b>${esc(s.n)}</b></div><div><span>Basic</span><b>${inr(p.basic)}</b></div><div><span>HRA</span><b>${inr(p.hra)}</b></div><div><span>DA</span><b>${inr(p.da)}</b></div><div><span>Gross</span><b>${inr(p.gross)}</b></div>
  <div><span>Provident fund</span><b>${inr(-p.pf)}</b></div><div><span>ESI</span><b>${inr(-p.esi)}</b></div><div><span>Professional tax</span><b>${inr(-p.pt)}</b></div><div><span>TDS</span><b>${inr(-p.tds)}</b></div><div><span>Net pay</span><b>${inr(p.net)}</b></div></div></div>`;}
ACT.payslip=d=>openModal(()=>modalFrame("Payslip",payslipHTML(stf(d.id)),{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}));

/* ---------------- library ---------------- */
const bookAvail=b=>b.copies-ISSUES.filter(i=>i.acc===b.acc&&!i.ret).length;
PAGES.library={name:"Library",icon:"book",mod:"services",title:"Library",sub:"Book catalogue, issue and return by scan, fines and overdue books.",
  view(){
    const t=tab("ltab","issue");
    const out=ISSUES.filter(i=>!i.ret),over=out.filter(i=>i.issued>LIB_DAYS);
    let body="";
    if(t==="issue")body=`<div class="grid g4">${stat("Titles",BOOKS.length)}${stat("Copies",sum(BOOKS.map(b=>b.copies)))}${stat("Issued now",out.length)}${stat("Overdue",over.length,"fine ₹"+FINE_PER_DAY+" a day",{tone:over.length?"red":"green"})}</div>
      <div class="grid g2">${block("Issue a book",card(`<form data-form="issue" class="formgrid"><div class="field"><label for="l1">Admission number</label><input id="l1" name="sid" placeholder="Scan or type"></div><div class="field"><label for="l2">Accession number</label><input id="l2" name="acc" placeholder="e.g. ACC-1003"></div><div class="field"><button class="btn primary">Issue for ${LIB_DAYS} days</button></div></form>`,"sheet"))}
        ${block("Return a book",card(`<form data-form="ret" class="formgrid"><div class="field"><label for="l3">Accession number</label><input id="l3" name="acc" placeholder="Scan or type"></div><div class="field"><button class="btn primary">Return</button></div></form>`,"sheet"))}</div>
      ${block("Books out",table(["Book","Accession","Student","Issued","Due",""],out.slice(0,14).map(i=>{const b=BOOKS.find(x=>x.acc===i.acc);return `<tr><td><b>${esc(b.title)}</b></td><td class="mono">${b.acc}</td><td>${esc(sname(i.sid))} <span class="sub">${i.sid}</span></td><td>${i.issued?i.issued+" days ago":"Today"}</td><td>${i.issued>LIB_DAYS?pill((i.issued-LIB_DAYS)+" days late","bad"):pill("in "+(LIB_DAYS-i.issued)+" days","ok")}</td><td><button class="btn sm" data-act="retBook" data-acc="${i.acc}" data-sid="${i.sid}">Return</button></td></tr>`;}),820))}`;
    if(t==="cat"){const q=(tab("lq","")||"").toLowerCase();body=`<div class="row"><div class="field" style="flex:1 1 260px"><label for="lq">Search the catalogue</label><input id="lq" type="search" data-set="lq" value="${esc(tab("lq",""))}" placeholder="Title, author or category"></div></div>
      ${table(["Accession","Title","Author","Category","#Copies","#Available"],BOOKS.filter(b=>!q||(b.title+b.author+b.cat).toLowerCase().includes(q)).map(b=>`<tr><td class="mono">${b.acc}</td><td><b>${esc(b.title)}</b></td><td>${esc(b.author)}</td><td>${b.cat}</td><td class="num">${b.copies}</td><td class="num">${bookAvail(b)}</td></tr>`),760)}`;}
    if(t==="over")body=`${table(["Student","Class","Book","#Days late","#Fine",""],over.map(i=>{const s=sById(i.sid),late=i.issued-LIB_DAYS;return `<tr><td><b>${esc(s.name)}</b></td><td>${s.cls}</td><td>${esc(BOOKS.find(b=>b.acc===i.acc).title)}</td><td class="num">${late}</td><td class="num">${inr(late*FINE_PER_DAY)}</td><td><button class="btn sm" data-act="libRemind" data-sid="${s.id}">Remind</button></td></tr>`;}),720)}
      ${note("Accession register","The library accession register is kept as your board requires. Unpaid fines show in the transfer certificate dues check.","teal")}`;
    return `${subtabs("ltab",[["issue","Issue and return"],["cat","Catalogue"],["over",`Overdue and fines (${over.length})`]])}${body}`;
  }};
FORM.issue=d=>{const s=sById((d.sid||"").toUpperCase()),b=BOOKS.find(x=>x.acc===(d.acc||"").toUpperCase());if(!s||!b){toast(!s?"No student with that admission number":"No book with that accession number");return;}if(bookAvail(b)<1){toast("No copies available");return;}ISSUES.unshift({acc:b.acc,sid:s.id,issued:0,ret:null});audit("Issued "+b.acc+" to "+s.id,"Staff only");toast(`${b.title} issued to ${s.name} · due in ${LIB_DAYS} days`);render(true);};
function returnBook(acc,sid){const i=ISSUES.find(x=>x.acc===acc&&!x.ret&&(!sid||x.sid===sid));if(!i){toast("That book is not issued");return;}i.ret="Today";const late=Math.max(0,i.issued-LIB_DAYS);audit("Returned "+acc,"Staff only");toast(late?`Returned ${late} days late · fine ${inr(late*FINE_PER_DAY)}`:"Returned on time");render(true);}
FORM.ret=d=>returnBook((d.acc||"").toUpperCase());
ACT.retBook=d=>returnBook(d.acc,d.sid);
ACT.libRemind=d=>{message(sById(d.sid).father,"A library book is overdue. Please return it.","App","library");toast("Reminder sent");};

/* ---------------- services: stores, purchase, helpdesk, rooms, hostel ---------------- */
PAGES.services={name:"Stores and services",icon:"box",mod:"services",title:"Stores, purchase, helpdesk and rooms",sub:"Track stock, repairs and room bookings in one system, so nothing is lost or double booked.",
  view(){
    const t=tab("svtab","stock");
    let body="";
    if(t==="stock"){const low=STOCK.filter(x=>x.qty<x.min);body=`<div class="grid g3">${stat("Items tracked",STOCK.length)}${stat("Low stock",low.length,"below the minimum level",{tone:low.length?"red":"green"})}${stat("Open purchase requests",PURCHASES.filter(p=>p.step>=0&&p.step<5).length)}</div>
      ${table(["Item","Category","#In stock","#Minimum","Status",""],STOCK.map((x,i)=>`<tr><td><b>${x.item}</b></td><td>${x.cat}</td><td class="num">${x.qty} ${x.unit}</td><td class="num">${x.min}</td><td>${x.qty<x.min?pill("Low","bad"):pill("OK","ok")}</td><td>${x.qty<x.min?`<button class="btn sm" data-act="reorder" data-i="${i}">Raise purchase request</button>`:""}</td></tr>`),760)}`;}
    if(t==="purchase")body=`${block("Purchase, step by step",flow(PURCHASE_STEPS,-1,"teal"))}
      ${table(["Request","Item","Department","#Amount","Raised by","Progress",""],PURCHASES.map(p=>`<tr><td class="mono">${p.id}</td><td><b>${esc(p.item)}</b><div class="sub">${esc(p.qty)}</div></td><td>${esc(p.dept)}</td><td class="num">${inr(p.amount)}</td><td>${esc(tname(p.by))}</td>
        <td style="min-width:250px">${p.step<0?pill("Rejected","bad"):flow(PURCHASE_STEPS.map(s=>[s[0],""]),p.step,"teal",true)}</td>
        <td>${p.step===1?`<button class="btn sm" data-go="approvals">In approvals</button>`:p.step>=2&&p.step<5&&["stores","accounts","principal"].includes(roleKey())?`<button class="btn sm primary" data-act="prNext" data-id="${p.id}">Mark ${PURCHASE_STEPS[p.step][0].toLowerCase()}</button>`:p.step>=5?pill("Closed","ok"):""}</td></tr>`),1100)}`;
    if(t==="help")body=`${card(`<form data-form="ticket" class="formgrid"><div class="field full"><label for="t1">Problem</label><input id="t1" name="title" required></div><div class="field"><label for="t2">Type</label><select id="t2" name="cat">${opts(["Repair","IT"])}</select></div><div class="field"><label for="t3">Room</label><input id="t3" name="room"></div><div class="field"><button class="btn primary">Report</button></div></form>`,"sheet")}
      ${helpdeskTable(TICKETS,true)}`;
    if(t==="rooms")body=roomsView();
    if(t==="hostel")body=!MODULES.hostel?note("Hostel is switched off","This school has no hostel, so the module is off. The principal can switch it on in Settings → Modules.","mute")
      :`<div class="grid g3">${stat("Rooms",HOSTEL.rooms)}${stat("Beds filled",HOSTEL.occupied+" / "+HOSTEL.beds)}${stat("Roll-call",HOSTEL.rollcall)}</div>${block("Outpass requests",table(["Student","Going to","From","Back","Status",""],HOSTEL.outpass.map((o,i)=>`<tr><td>${o.name}</td><td>${o.to}</td><td>${o.from}</td><td>${o.back}</td><td>${pill(o.state,o.state==="Approved"?"ok":"warn")}</td><td>${o.state==="Pending"?`<button class="btn sm primary" data-act="outpass" data-i="${i}">Approve</button>`:""}</td></tr>`),640))}`;
    return `${subtabs("svtab",[["stock","Stores and stock"],["purchase","Purchase requests"],["help","Helpdesk"],["rooms","Rooms and labs"],["hostel","Hostel"]])}${body}
      ${note("CBSE and State Board notes","Science lab records and equipment lists follow your board's lab rules. Switch off any module you do not use.","teal")}`;
  }};
function helpdeskTable(list,manage){
  return table(["Ticket","Problem","Type","Room","Reported by","Opened","Status",""],list.map(x=>`<tr><td class="mono">${x.id}</td><td><b>${esc(x.title)}</b></td><td>${x.cat}</td><td>${esc(x.room)}</td><td>${esc(tname(x.by))}</td><td>${x.opened}</td><td>${pill(x.status,x.status==="Closed"?"ok":x.status==="Open"?"warn":"info")}</td>
    <td>${manage&&x.status!=="Closed"?`<button class="btn sm" data-act="ticketNext" data-id="${x.id}">${x.status==="Open"?"Start work":"Close"}</button>`:""}</td></tr>`),900);
}
function roomsView(){
  const room=tab("rmr",ROOMS[0]);
  return `<div class="grid split">${block(room+" · this week",`<div class="row">${selectUI("rmr","Room",ROOMS,ROOMS[0])}</div>`+table(["Period",...DAYS],PIDS.map(p=>`<tr><td><b>${p}</b> <span class="sub">${PTIME[p]}</span></td>${DAYS.map(d=>{const b=BOOKINGS.find(x=>x.room===room&&x.day===d&&x.p===p);return `<td${d===TODAY.day?' class="now"':""}>${b?`<span class="slot"><b>${esc(b.what)}</b><small>${esc(tname(b.by))}</small></span>`:`<span class="sub">—</span>`}</td>`;}).join("")}</tr>`),760))}
    ${block("Book a room",card(`<form data-form="booking" class="formgrid"><div class="field full"><label for="b1">Room</label><select id="b1" name="room">${opts(ROOMS,room)}</select></div><div class="field"><label for="b2">Day</label><select id="b2" name="day">${opts(DAYS,"Fri")}</select></div><div class="field"><label for="b3">Period</label><select id="b3" name="p">${opts(PIDS)}</select></div><div class="field full"><label for="b4">For</label><input id="b4" name="what" placeholder="e.g. 10-A practical" required></div><div class="field"><button class="btn primary">Book</button></div></form>`,"sheet")+`<p class="sub">No double booking: a taken slot is refused.</p>`)}</div>`;
}
ACT.reorder=d=>{const x=STOCK[d.i];const id="PR-"+(PR_SEQ++);PURCHASES.unshift({id,item:x.item,qty:(x.min*2-x.qty)+" "+x.unit,amount:Math.round((x.min*2-x.qty)*120),by:S.user.id,step:1,dept:x.cat});newApproval("purchase",`${x.item} · ${inr(Math.round((x.min*2-x.qty)*120))}`,["stores","accounts","principal"],"3 working days",{pr:id});toast(id+" raised · waiting for approval");render(true);};
ACT.prNext=d=>{const p=PURCHASES.find(x=>x.id===d.id);p.step++;if(p.step===4)STOCK.forEach(x=>{if(p.item.toLowerCase().includes(x.item.split(" ")[0].toLowerCase()))x.qty+=x.min;});audit(p.id+" → "+(PURCHASE_STEPS[p.step]||["Closed"])[0]);toast(p.step>=5?"Bill matched and paid · request closed":PURCHASE_STEPS[p.step-1][0]);render(true);};
FORM.ticket=d=>{if(!d.title){toast("Describe the problem");return;}TICKETS.unshift({id:"HD-"+(HD_SEQ++),title:d.title,cat:d.cat,by:S.user.id,room:d.room||"—",status:"Open",opened:"Today"});audit("Reported helpdesk ticket","Staff only");toast("Reported · you can follow the status here");render(true);};
ACT.ticketNext=d=>{const x=TICKETS.find(t=>t.id===d.id);x.status=x.status==="Open"?"In progress":"Closed";toast(x.id+" "+x.status.toLowerCase());render(true);};
FORM.booking=d=>{if(!d.what){toast("Say what the booking is for");return;}if(BOOKINGS.some(b=>b.room===d.room&&b.day===d.day&&b.p===d.p)){toast("Already booked. Choose another period");return;}BOOKINGS.push({room:d.room,day:d.day,p:d.p,by:S.user.id,what:d.what});S.ui.rmr=d.room;audit(`Booked ${d.room} ${d.day} period ${d.p}`,"Staff only");toast("Booked");render(true);};
ACT.outpass=d=>{HOSTEL.outpass[d.i].state="Approved";toast("Outpass approved · parent told");render(true);};

/* ---------------- reports ---------------- */
PAGES.reports={name:"Reports",icon:"chart",mod:"core",title:"Reports",sub:"Ready any day from the daily records, so nobody prepares them by hand.",
  view(){
    const groups=[
      ["Attendance",[["Daily attendance by class","att-daily"],["Students below 75%","att-low"]]],
      ["Exams",[["Half-yearly marks list","exam-hy"],["Pass percentage and weak subjects","exam-analysis"]]],
      ["Fees",[["Collection by day and mode","fee-mode"],["Dues by class","fee-dues"],["Concessions given","fee-conc"]]],
      ["Staff",[["Staff list with certificate expiry","staff-list"],["Leave register","staff-leave"]]],
      ["Government and board",[["UDISE+ enrolment by grade and gender","udise"],["Board disclosure: staff and ratio","disclosure"]]]
    ];
    const g={},grades=[...new Set(CLASSES.map(c=>c.split("-")[0]))];
    return `<div class="grid g2">${groups.map(([h,list])=>block(h,card(`<div class="list">${list.map(([n,k])=>`<div><span class="dot"></span><div class="grow">${n}</div><button class="btn sm" data-act="csv" data-k="${k}">Excel (CSV)</button><button class="btn sm" data-act="pdf" data-k="${k}" data-n="${esc(n)}">PDF</button></div>`).join("")}</div>`))).join("")}
      ${block("UDISE+ summary",table(["Grade","#Boys","#Girls","#Total","#RTE"],grades.map(x=>{const l=STUDENTS.filter(s=>s.cls.split("-")[0]===x);g[x]=l;return `<tr><td>${x}</td><td class="num">${l.filter(s=>s.gender==="M").length}</td><td class="num">${l.filter(s=>s.gender==="F").length}</td><td class="num">${l.length}</td><td class="num">${l.filter(s=>s.rte).length}</td></tr>`;}),380),"live from the records")}</div>
      ${block("How it works",flow([["Work is entered","every day"],["Data collects","automatically"],["Dashboard shows","today's numbers"],["Report exported","PDF or Excel"],["Filed or shared","on time"]],3,"mute"))}
      ${note("CBSE and State Board notes","Check the latest return formats every year with your board or state department.","mute")}`;
  }};
function reportData(k){
  if(k==="att-daily")return[["Class","Marked","Present","Absent","Late"],CLASSES.map(c=>{const v=Object.values(TODAY_REG[c].marks);return[c,TODAY_REG[c].marked?"Yes":"No",v.filter(x=>x!=="A").length,v.filter(x=>x==="A").length,v.filter(x=>x==="L").length];})];
  if(k==="att-low")return[["Admission no","Name","Class","Attendance %"],STUDENTS.filter(s=>s.att<75).map(s=>[s.id,s.name,s.cls,s.att])];
  if(k==="exam-hy")return[["Admission no","Name","Class",...["Sub 1","Sub 2","Sub 3","Sub 4","Sub 5"],"Percent"],STUDENTS.map(s=>[s.id,s.name,s.cls,...SUBJECTS[s.cls].map(x=>x+": "+MARKS[s.id].HY[x]),examPct(s,"HY")])];
  if(k==="exam-analysis")return[["Class","Students","Pass %","Average %"],CLASSES.map(c=>{const l=STUDENTS.filter(s=>s.cls===c);return[c,l.length,pct(l.filter(s=>examPct(s,"HY")>=33).length,l.length),avgOf(l.map(s=>examPct(s,"HY")))];})];
  if(k==="fee-mode")return[["Mode","Receipts","Amount"],MODES.map(m=>{const l=PAYMENTS.filter(p=>p.mode===m);return[m,l.length,sum(l.map(p=>p.amount))];})];
  if(k==="fee-dues")return[["Class","Students with dues","Overdue","Term 3 due"],CLASSES.map(c=>{const l=STUDENTS.filter(s=>s.cls===c);return[c,l.filter(s=>feeOf(s).bal>0).length,sum(l.map(s=>feeOf(s).overdue)),sum(l.map(s=>feeOf(s).upcoming))];})];
  if(k==="fee-conc")return[["Admission no","Name","Amount","Reason"],Object.entries(CONCESSIONS).map(([id,c])=>[id,sname(id),c.amount,c.reason])];
  if(k==="staff-list")return[["Employee","Name","Qualification","TET/CTET","Valid till","Police verification"],TEACHERS.map(t=>[t.id,t.n,t.qual,t.tet,t.tetTill,t.police])];
  if(k==="staff-leave")return[["Staff","Type","From","To","Days","Status"],LEAVE_HISTORY.map(l=>[tname(l.staff),l.type,l.from,l.to,l.days,l.state])];
  if(k==="udise")return[["Grade","Boys","Girls","Total","RTE"],[...new Set(CLASSES.map(c=>c.split("-")[0]))].map(x=>{const l=STUDENTS.filter(s=>s.cls.split("-")[0]===x);return[x,l.filter(s=>s.gender==="M").length,l.filter(s=>s.gender==="F").length,l.length,l.filter(s=>s.rte).length];})];
  return[["Item","Value"],[["Teaching staff",TEACHERS.length],["Students",STUDENTS.length],["Student-teacher ratio",Math.round(STUDENTS.length/TEACHERS.length)+":1"],["Qualified (B.Ed + TET/CTET)",TEACHERS.length]]];
}
ACT.csv=d=>{const [h,rows]=reportData(d.k);audit("Exported report "+d.k,"Staff only");csvDownload("school-"+d.k+".csv",h,rows);};
ACT.pdf=d=>{const [h,rows]=reportData(d.k);audit("Opened report "+d.k,"Staff only");openModal(()=>modalFrame(esc(d.n),`<p class="sub">School · ${TODAY.long} · from live records</p>`+table(h,rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join("")}</tr>`)),{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}),{wide:true});};

/* ---------------- settings: roles, data safety, audit, modules, rollout ---------------- */
PAGES.settings={name:"Settings",icon:"gear",mod:"core",title:"Settings and data safety",sub:"Roles, who can see what, the audit log, modules and the rollout plan.",
  view(){
    const t=tab("settab","roles");
    let body="";
    if(t==="roles")body=`${table(["Role","What they do in the system","Log in here as"],[
        ["Principal","Daily dashboard, approvals, notices, reports","principal"],["Vice-principal / coordinator","Timetable, discipline, substitution, results of their wing","EMP-002, or EMP-104 using the role switch"],
        ["Class teacher","Attendance, remarks, parent messages, report card of own class","EMP-131"],["Subject teacher","Period attendance, homework, marks for own subjects","EMP-122"],
        ["Parent","Attendance, homework, marks, fees, bus, notices for own children","ST24037 / parent123"],["Student (higher classes)","Timetable, homework, results, library","ST24082 / student123"],
        ["Front office / admissions","Enquiries, applications, certificates, visitors","EMP-210"],["Accountant","Fee collection, receipts, concessions, expenses","EMP-215"],
        ["Exam coordinator","Exam schedule, marks lock, report cards","EMP-220"],["HR / office admin","Staff records, leave, payroll","EMP-225"],
        ["Transport in-charge and driver","Routes, trips, vehicle papers, boarding list","EMP-235"],
        ["Gate security","Visitor entry, child pickup check","EMP-240"],
      ].map(r=>`<tr><td><b>${r[0]}</b></td><td class="wrap">${r[1]}</td><td class="mono">${r[2]}</td></tr>`),760)}
      <div class="grid g2">${note("Two jobs, one login","A teacher who is also a coordinator switches between the two roles with one tap. Try EMP-104.","green")}${note("Parents see only their child","A parent can never see another family's details.","green")}</div>`;
    if(t==="safety")body=`<div class="grid g3">${PROTECTIONS.map(([h,x,s])=>card(`<div class="row c" style="justify-content:space-between"><b>${h}</b>${pill(s,s==="On"?"ok":"info")}</div><p class="sub" style="margin-top:6px">${x}</p>`)).join("")}</div>
      ${block("Who can see what",table(["Level","Examples","Visible to"],[["Open","Holiday list, events, notices","Everyone"],["Staff only","Timetable, syllabus, staff directory","All staff"],["Private","Marks, attendance, fee dues, phone numbers","The child's teachers, the office when needed, and the child's parents"],["Locked","Health, counselling, salary, ID numbers","Named persons only. Every view is recorded"]].map(r=>`<tr><td>${pill(r[0],r[0]==="Locked"?"lock":r[0]==="Private"?"warn":r[0]==="Open"?"ok":"info")}</td><td>${r[1]}</td><td class="wrap">${r[2]}</td></tr>`),720))}
      ${block("Parent consent",card(`<div class="rows"><div><span>Photo consent given</span><b>${STUDENTS.filter(s=>s.photoConsent).length} of ${STUDENTS.length} students</b></div><div><span>Data protection notice</span><b>Shared with all families on 1 Jun 2026</b></div></div>`,"sheet"))}
      ${note("Data protection law","India's Digital Personal Data Protection Act, 2023 expects parent consent for children's data and care in how it is used. Ask your legal adviser what applies to your school before go-live.","red")}`;
    if(t==="audit")body=`${table(["Time","Who","Role","What","Level"],AUDIT.map(a=>`<tr><td class="mono">${a.t}</td><td>${esc(a.who)}</td><td class="sub">${esc(a.role)}</td><td class="wrap">${esc(a.action)}</td><td>${pill(a.level,a.level==="Locked"?"lock":a.level==="Private"?"warn":a.level==="Open"?"ok":"info")}</td></tr>`),760)}
      <p class="sub">Every change, and every view of locked information, is written here. This log cannot be switched off.</p>`;
    if(t==="modules")body=`${note("Start small, grow later","Begin with admissions, student records, attendance, fees and parent messages. Add exams, transport and staff next. Switch a module off and its pages disappear for every role.","blue")}
      ${table(["Module","What it covers","On"],MODULE_INFO.map(([k,n,x,tone])=>`<tr><td>${pill(n,"").replace('class="pill "',`class="pill t-${tone}"`)}</td><td class="wrap">${x}</td><td><input type="checkbox" aria-label="${esc(n)}" data-chg="toggleModule" data-k="${k}"${MODULES[k]?" checked":""}${S.role==="principal"?"":" disabled"}></td></tr>`),720)}`;
    if(t==="rollout"){
      const done=CHECKLIST.filter(c=>c[1]).length,t2=todayStats();
      const onlinePaid=pct(sum(PAYMENTS.filter(p=>p.mode!==MODES[3]).map(p=>p.amount)),sum(PAYMENTS.map(p=>p.amount)));
      body=`${block("A 24-week rollout plan",card(`<div class="gantt"><span></span><div class="weeks"><span>Week 1</span><span>Week 5</span><span>Week 9</span><span>Week 13</span><span>Week 17</span><span>Week 21</span><span>24</span></div>
          ${ROLLOUT.map(([n,a,b,tone])=>`<b style="font-weight:600">${n}</b><div class="track t-${tone}"><i style="left:${(a-1)/24*100}%;width:${(b-a+1)/24*100}%"></i></div>`).join("")}</div>`))}
        <div class="grid g2">${block("Before go-live checklist",card(`<div class="list">${CHECKLIST.map(([x,ok],i)=>`<div><input type="checkbox" aria-label="${esc(x)}" data-chg="checkItem" data-i="${i}"${ok?" checked":""}><div class="grow">${x}</div></div>`).join("")}</div><div class="foot"><span>${done} of ${CHECKLIST.length} done</span></div>`),"")}
        ${block("How to know it is working",table(["Measure","Target","Now"],[
          ["Classes with attendance marked within 15 minutes","95% of classes",pct(CLASSES.length-t2.unmarked.length,CLASSES.length)+"%"],
          ["Parents using the app","90% of families in 3 months","84%"],["Fees paid online","80% or more",onlinePaid+"%"],
          ["Report cards ready after last exam","Within 5 working days","3 days"],["Government or board return prepared","In one day from live records","Same day"],
          ["Teacher absences covered","90% within 15 minutes",pct(Object.keys(SUBS).length,Object.keys(STAFF_TODAY).filter(i=>STAFF_TODAY[i].state!=="Late").reduce((a,id)=>a+Object.keys(teacherSlots(id)[TODAY.day]).length,0))+"%"]
        ].map(r=>`<tr><td class="wrap">${r[0]}</td><td>${r[1]}</td><td><b>${r[2]}</b></td></tr>`),520))}</div>
        ${note("Common mistakes to avoid","<ul><li>Loading unchecked data. Always verify with the class teacher.</li><li>Switching on every module at once. Add modules in stages.</li><li>Skipping training. Thirty minutes per teacher saves weeks of problems.</li><li>Sharing one login. Every person needs their own.</li></ul>","orange")}`;
    }
    return `${subtabs("settab",[["roles","Roles"],["safety","Data safety"],["audit","Audit log"],["modules","Modules"],["rollout","Rollout and go-live"]])}${body}`;
  }};
ACT.toggleModule=(d,el)=>{MODULES[d.k]=el.checked;audit((el.checked?"Switched on":"Switched off")+" module: "+d.k,"Staff only");toast(MODULE_INFO.find(m=>m[0]===d.k)[1]+(el.checked?" switched on":" switched off for every role"));render(true);};
ACT.checkItem=(d,el)=>{CHECKLIST[d.i][1]=el.checked;render(true);};
