"use strict";
/* =====================================================================
   Principal dashboard, extra sections:
   attendance by class and by teacher, teachers away, today's assembly,
   upcoming events and the scheduling calendar.
   ===================================================================== */

function classAtt(c){
  const r=TODAY_REG[c],v=Object.entries(r.marks||{});
  const a=v.filter(([,x])=>x==="A").map(([id])=>id),l=v.filter(([,x])=>x==="L").length;
  return{marked:r.marked,at:r.at,by:r.by,tot:v.length,pres:v.length-a.length,abs:a,late:l,p:pct(v.length-a.length,v.length)};
}
function staffStatus(t){
  const x=STAFF_TODAY[t.id];
  return x?{state:x.state,why:x.why,tone:x.state==="Late"?"warn":"bad"}:{state:"Present",why:"In at 07:"+(30+t.id.charCodeAt(6)%20),tone:"ok"};
}

/* ---------- attendance: by class and by teacher ---------- */
function dashAttendance(){
  const t=tab("dat","class");
  let body="";
  if(t==="class"){
    body=table(["Class","Class teacher","Status","#Present","#Absent","#Late","Attendance",""],CLASSES.map(c=>{
      const a=classAtt(c),ct=STAFF.find(x=>x.ct===c);
      return `<tr><td><b>${cl(c)}</b></td><td>${ct?esc(ct.n):"—"}</td>
        <td>${a.marked?pill("Marked "+a.at,"ok"):pill("Not marked","warn")}</td>
        <td class="num">${a.marked?a.pres+" / "+a.tot:"—"}</td><td class="num">${a.marked?a.abs.length:"—"}</td><td class="num">${a.marked?a.late:"—"}</td>
        <td style="min-width:150px">${a.marked?`<div class="meter t-${a.p<75?"red":a.p<90?"amber":"green"}"><i style="width:${a.p}%"></i></div><span class="sub">${a.p}%</span>`:`<span class="sub">waiting</span>`}</td>
        <td>${a.marked?(a.abs.length?`<button class="btn sm" data-ui="datc:${c}">Absent list</button>`:""):`<button class="btn sm" data-act="remind" data-cls="${c}">Remind</button>`}</td></tr>`;}),720);
    const sel=S.ui.datc&&classAtt(S.ui.datc);
    if(sel&&sel.abs.length)body+=note("Absent today · "+cl(S.ui.datc),sel.abs.map(id=>{const s=sById(id);return `${esc(s.name)} (roll ${s.roll}) · parent ${esc(s.father)}, ${s.phone}`;}).join("<br>"),"red");
  }
  if(t==="teacher"){
    const list=TEACHERS.map(x=>[x,staffStatus(x)]);
    const n=k=>list.filter(([,s])=>s.state===k).length;
    body=`<div class="grid g4">${stat("Teachers",TEACHERS.length)}${stat("Present",n("Present"),"biometric and app",{tone:"green"})}${stat("Late",n("Late"),"",{tone:"amber"})}${stat("Absent or on leave",n("Absent")+n("On leave"),"cover arranged",{tone:"red"})}</div>`+
      table(["Teacher","Subjects","Class teacher of","Today","In time / reason","This month"],list.map(([x,s])=>`<tr><td><b>${esc(x.n)}</b> <span class="sub mono">${x.id}</span></td><td class="sub">${x.subs.join(", ")}</td><td>${x.ct?cl(x.ct):"—"}</td><td>${pill(s.state,s.tone)}</td><td class="sub">${esc(s.why)}</td><td>${attPill(STAFF_ATT[x.id])}</td></tr>`),760);
  }
  return block("School attendance today",subtabs("dat",[["class","By class"],["teacher","By teacher (staff)"]])+body,`${todayStats().p}% students present · ${TEACHERS.length-Object.keys(STAFF_TODAY).filter(i=>STAFF_TODAY[i].state!=="Late").length} of ${TEACHERS.length} teachers in`);
}

/* ---------- teachers away ---------- */
function dashTeachersAway(){
  const away=Object.keys(STAFF_TODAY).map(id=>[stf(id),STAFF_TODAY[id]]).filter(([t])=>t);
  return block("Teachers absent today",card(away.length?`<div class="list">${away.map(([t,x])=>`<div class="t-${x.state==="Late"?"amber":"red"}"><span class="av">${ini(t.n)}</span><div class="grow"><b>${esc(t.n)}</b><small>${esc(x.state)} · ${esc(x.why)}${x.state!=="Late"?" · "+subsFilled(t.id):""}</small></div>${x.state!=="Late"?`<button class="btn sm" data-go="substitution">Cover</button>`:pill("Late","warn")}</div>`).join("")}</div>`:`<p class="sub">Every teacher is in today.</p>`));
}

/* ---------- morning assembly ---------- */
function dashAssembly(){
  const c=ASSEMBLY.cls,ct=STAFF.find(x=>x.ct===c),roles=assemblyList(c);
  const away=ct&&STAFF_TODAY[ct.id]&&STAFF_TODAY[ct.id].state!=="Late";
  return block("Today's prayer assembly",card(`
    <span class="sub">Conducted by</span><div style="font-family:var(--display);font-size:22px;font-weight:600">${cl(c)}</div>
    <span class="sub">${ASSEMBLY.time} · ${ASSEMBLY.place} · in charge ${ct?esc(ct.n):"—"}</span>
    ${away?`<div style="margin-top:6px">${pill(ct.n.split(" ")[0]+" is "+STAFF_TODAY[ct.id].state.toLowerCase()+" today · vice-principal will supervise","warn")}</div>`:""}
    <div class="rows" style="margin-top:10px"><div><span>Theme</span><b>${esc(ASSEMBLY.theme)}</b></div><div><span>Status</span><b>${ASSEMBLY.done?"Held":"Planned"}</b></div></div>
    ${table(["Role","Student","Roll"],roles.map(([r,id])=>{const s=sById(id);return `<tr><td>${r}</td><td><b>${s?esc(s.name):"—"}</b>${s&&isAbsentToday(s)?" "+pill("Absent today","bad"):""}</td><td class="num">${s?s.roll:""}</td></tr>`;}),360)}
    <p class="sub" style="margin-top:10px">Weekly rota: ${Object.entries(ASSEMBLY_ROTA).map(([d,x])=>d===TODAY.day?`<b>${d} ${x}</b>`:`${d} ${x}`).join(" · ")}</p>
    <p class="sub">View only. The class teacher plans the assembly and chooses the students.</p>`),"view only");
}
ACT.asmClass=(d,el)=>{ASSEMBLY.cls=el.value;ASSEMBLY.done=false;audit("Changed today's assembly to "+el.value,"Staff only");toast("Assembly given to "+cl(el.value));render(true);};
ACT.asmSwap=(d,el)=>{const c=ASSEMBLY.cls;(ASSEMBLY.overrides[c]=ASSEMBLY.overrides[c]||{})[d.i]=el.value;toast(ASSEMBLY_ROLES[d.i]+": "+sname(el.value));render(true);};
ACT.asmDone=()=>{ASSEMBLY.done=true;audit("Assembly held by "+ASSEMBLY.cls,"Open");toast("Assembly marked as held");render(true);};
ACT.asmSend=()=>{const ct=STAFF.find(x=>x.ct===ASSEMBLY.cls);message(ct?ct.n:"Class teacher, "+cl(ASSEMBLY.cls),"Assembly list for "+cl(ASSEMBLY.cls)+" sent","App","assembly");toast("List sent to "+(ct?ct.n:"the class teacher"));};
ACT.asmPrint=()=>openModal(()=>modalFrame("Assembly · "+cl(ASSEMBLY.cls),`<p class="sub">${TODAY.long} · ${ASSEMBLY.time} · ${ASSEMBLY.place} · theme: ${esc(ASSEMBLY.theme)}</p>`+table(["Role","Student","Roll"],assemblyList(ASSEMBLY.cls).map(([r,id])=>{const s=sById(id);return `<tr><td>${r}</td><td>${s?esc(s.name):"—"}</td><td>${s?s.roll:""}</td></tr>`;})),{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}));

/* ---------- events ---------- */
function dashEvents(){
  const today=+TODAY.short.split(" ")[0];
  const up=CAL.filter(e=>e.d>=today).sort((a,b)=>a.d-b.d).slice(0,7);
  return block("Upcoming events",card(`<div class="list">${up.map(e=>{const ev=EVENTS.find(x=>e.title.toLowerCase().includes(x.title.split(" ")[0].toLowerCase())&&e.type==="Event");
    const cons=ev?Object.values(CONSENT[ev.id]).filter(Boolean).length:null;
    return `<div class="t-${CAL_TYPES[e.type]}"><span class="dot"></span><div class="grow"><b>${esc(e.title)}</b><small>${e.d===today?"Today":e.d+" Dec"} · ${e.type}${cons!=null?" · "+cons+" consents in":""}</small></div><button class="btn sm" data-ui="cald:${e.d}">Calendar</button></div>`;}).join("")}</div>`));
}

/* ---------- scheduling calendar ---------- */
function dashCalendar(){
  const Y=2026,M=11,today=+TODAY.short.split(" ")[0],sel=+(S.ui.cald||today);
  const first=new Date(Y,M,1).getDay(),days=new Date(Y,M+1,0).getDate();
  const cells=[];for(let i=0;i<(first+6)%7;i++)cells.push(`<span class="d off"></span>`);
  for(let d=1;d<=days;d++){const items=CAL.filter(e=>e.d===d),sun=new Date(Y,M,d).getDay()===0;
    cells.push(`<button class="d${d===today?" today":""}${d===sel?" sel":""}${sun?" sun":""}" data-ui="cald:${d}" aria-label="${d} December: ${items.length} items"><span class="n">${d}</span>${items.slice(0,2).map(e=>`<span class="ev t-${CAL_TYPES[e.type]}" title="${esc(e.title)}">${esc(e.title)}</span>`).join("")}${items.length>2?`<span class="more">+${items.length-2} more</span>`:""}</button>`);}
  const dayItems=CAL.map((e,i)=>[e,i]).filter(([e])=>e.d===sel);
  const dow=new Date(Y,M,sel).toLocaleDateString("en-IN",{weekday:"long"});
  return block("December 2026 · school calendar",`<div class="grid split">
    ${card(`<div class="cal">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(x=>`<span class="hd">${x}</span>`).join("")}${cells.join("")}</div>
      <div class="key" style="margin-top:12px">${Object.entries(CAL_TYPES).map(([k,t])=>`<span class="t-${t}"><i style="background:var(--c)"></i>${k}</span>`).join("")}</div>`)}
    ${card(`<b style="font-family:var(--display);font-size:18px">${dow} ${sel} December</b>
      <div class="list" style="margin-top:8px">${dayItems.length?dayItems.map(([e,i])=>`<div class="t-${CAL_TYPES[e.type]}"><span class="dot"></span><div class="grow">${esc(e.title)}<small>${e.type}${e.time?" · "+e.time:""}${e.by?" · added by "+esc(e.by):""}</small></div><button class="btn sm danger" data-act="calDel" data-i="${i}">Remove</button></div>`).join(""):`<p class="sub">Nothing scheduled.${new Date(Y,M,sel).getDay()===0?" Sunday.":""}</p>`}</div>
      <form data-form="calAdd" class="formgrid" style="margin-top:12px"><input type="hidden" name="d" value="${sel}">
        <div class="field full"><label for="cl1">Schedule on ${sel} Dec</label><input id="cl1" name="title" required placeholder="e.g. Board exam briefing for Class 10"></div>
        <div class="field"><label for="cl2">Type</label><select id="cl2" name="type">${opts(Object.keys(CAL_TYPES),"Event")}</select></div>
        <div class="field"><label for="cl3">Time</label><input id="cl3" name="time" type="time"></div>
        <div class="field"><label class="checks"><input type="checkbox" name="notify" checked> Tell parents and staff</label></div>
        <div class="field"><button class="btn primary">Add to calendar</button></div></form>`,"sheet")}
  </div>`,"click a day to see or schedule");
}
FORM.calAdd=d=>{if(!d.title){toast("Give it a title");return;}const e={d:+d.d,title:d.title,type:d.type,time:d.time||"",by:S.user.n};CAL.push(e);
  if(d.notify)NOTICES.unshift({id:"N-"+(90+NOTICES.length),title:d.title+" on "+d.d+" December",body:(d.time?"At "+d.time+". ":"")+"Added to the school calendar.",tag:d.type==="Exam"?"Exams":"Events",aud:"Everyone",ch:["App"],date:"Today",by:S.user.n,read:0,total:330});
  audit("Scheduled "+d.title+" on "+d.d+" Dec","Open");toast("Added to "+d.d+" December"+(d.notify?" · notice sent":""));render(true);};
ACT.calDel=d=>{const e=CAL[d.i];CAL.splice(+d.i,1);audit("Removed "+e.title+" from calendar","Open");toast("Removed");render(true);};

function dashCards(){
  const t=todayStats(),notIn=t.unmarked.reduce((a,c)=>a+STUDENTS.filter(s=>s.cls===c).length,0);
  return `<div class="grid g5">
    ${stat("Total students",STUDENTS.length,CLASSES.length+" classes")}
    ${stat("Present today",t.pres,t.p+"% of marked registers",{tone:"green"})}
    ${stat("Absent today",t.abs,t.abs?"parents told by app and SMS":"none",{tone:"red"})}
    ${stat("Late today",t.late,"counted as present",{tone:"amber"})}
    ${stat("Not yet marked",notIn,t.unmarked.length?t.unmarked.length+" classes: "+t.unmarked.join(", "):"all registers in",{tone:"orange"})}
  </div>`;
}
function dashToday(){
  return `${dashCards()}${dashAttendance()}
    <div class="grid split">${dashAssembly()}<div>${dashTeachersAway()}${dashEvents()}</div></div>
    ${dashCalendar()}`;
}
