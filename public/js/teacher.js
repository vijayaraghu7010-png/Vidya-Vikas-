"use strict";
/* =====================================================================
   Teacher portal: class teacher and subject teacher (ch.03, 07, 08, 12)
   ===================================================================== */
const me=()=>S.user;
const myPairs=()=>CLASSES.flatMap(c=>SUBJECTS[c].filter(s=>teacherFor(c,s)===me().id).map(s=>[c,s]));
function myGrid(){
  const g=teacherSlots(me().id);
  Object.entries(SUBS).forEach(([k,v])=>{if(v!==me().id)return;const [c,p]=k.split("|");const x=(GRID[c]&&GRID[c][TODAY.day]||{})[p];if(!x)return;g[TODAY.day][p]={sub:x.sub,cls:c,subFor:true};});
  return g;
}
const DRAFT={};
function draftFor(c,ses="FN"){
  const k=c+"|"+ses;
  if(!DRAFT[k]){DRAFT[k]={};const r=regOf(ses)[c],fn=TODAY_REG[c];STUDENTS.filter(s=>s.cls===c).forEach(s=>{DRAFT[k][s.id]=r.marked&&r.marks[s.id]?r.marks[s.id]:ses==="AN"&&fn.marked&&fn.marks[s.id]==="A"?"A":"P";});}
  return DRAFT[k];
}

/* ---------------- my day ---------------- */
PAGES.tday={name:"My day",icon:"home",mod:"core",title:()=>"Good morning, "+me().n.split(" ").slice(-1)[0],sub:`${TODAY.long} · your periods, covers and pending work`,
  view(){
    const g=myGrid()[TODAY.day],periods=PIDS.filter(p=>g[p]);
    const covers=periods.filter(p=>g[p].subFor);
    const EX=EXAMS.find(e=>e.state==="Marks entry")||EXAMS.find(e=>e.id==="UT2")||EXAMS[0]||null;
    const pending=EX?myPairs().filter(([c,s])=>STUDENTS.filter(x=>x.cls===c).some(x=>{const m=MARKS[x.id];return m&&m[EX.id]&&m[EX.id][s]==null;})):[];
    const reg=me().ct?TODAY_REG[me().ct]:null;
    const regDue=!!(me().ct&&reg&&!reg.marked);
    const hwToCheck=HOMEWORK.filter(h=>h.by===me().id).length;
    return `<div class="grid g4">
      ${stat("Periods today",periods.length,periods.length?"first at "+PTIME[periods[0]]:"free day")}
      ${stat("Cover periods",covers.length,covers.length?"period "+covers.join(", "):"none today",{tone:covers.length?"purple":undefined})}
      ${stat((EX?EX.name:"Marks")+" pending",pending.length,EX?("entry closes "+(EX.deadline||"—")):"no exams set up yet",{tone:pending.length?"amber":"green"})}
      ${stat("Homework posted",hwToCheck,"by you this week")}
    </div>
    <div class="grid split">
      ${block("Today's periods",table(["Period","Time","Subject","Class","Room"],periods.map(p=>`<tr${g[p].subFor?' style="background:var(--purple-wash)"':""}><td><b>${p}</b></td><td class="mono">${PTIME[p]}</td><td>${g[p].sub}${g[p].subFor?" "+pill("Cover","lock"):""}</td><td>${cl(g[p].cls)}</td><td class="mono">${ROOM[g[p].cls]}</td></tr>`),460))}
      ${block("To do",card(`<div class="list">
        ${regDue?`<div class="t-red"><span class="dot"></span><div class="grow"><b>Mark attendance for ${cl(me().ct)}</b><small>Parents of absent children are told the same morning</small></div><button class="btn sm primary" data-go="tattend">Mark now</button></div>`:(me().ct&&reg&&reg.marked)?`<div class="t-green"><span class="dot"></span><div class="grow">Attendance for ${cl(me().ct)} marked at ${reg.at}</div></div>`:""}
        ${pending.map(([c,s])=>`<div class="t-orange"><span class="dot"></span><div class="grow">${EX?esc(EX.name):"Marks"} ${s} marks for ${cl(c)}<small>closes ${EX?(EX.deadline||"—"):"—"}</small></div><button class="btn sm" data-ui="tmp:${c}|${s}" data-act="goMarks">Enter</button></div>`).join("")}
        ${covers.map(p=>`<div class="t-purple"><span class="dot"></span><div class="grow">Cover ${cl(g[p].cls)} in period ${p}<small>${g[p].sub}, teacher away</small></div></div>`).join("")}
        ${APPROVALS.filter(a=>canAct(a)).map(a=>`<div class="t-purple"><span class="dot"></span><div class="grow">${esc(a.title)}<small>${apDetail(a)}</small></div><button class="btn sm" data-go="tclass">Open</button></div>`).join("")}
      </div>`))}
    </div>
    ${block("Notices for staff",feed(NOTICES.filter(n=>["All staff","Everyone"].includes(n.aud)||me().sec.some(c=>n.aud===cl(c))).slice(0,3)))}`;
  }};
ACT.goMarks=(d,el)=>{const u=el.dataset.ui,i=u.indexOf(":");S.ui[u.slice(0,i)]=u.slice(i+1);go("tmarks");};

/* ---------------- take attendance ---------------- */
PAGES.tattend={name:"Take attendance (FN / AN)",icon:"check",mod:"teaching",title:"Take attendance",sub:"Mark the forenoon (FN) and afternoon (AN) registers. Parents of absent children are told at once.",
  view(){
    const mine=attClasses();
    if(!mine.length)return note("Only the class in-charge takes attendance",`Each class's register is marked by its class in-charge. If the class in-charge is away, the faculty covering period I marks it for that day.`,"blue");
    const c=mine.includes(S.ui.tac)?S.ui.tac:mine[0],covering=c!==me().ct,ses=tab("tas","FN"),R=regOf(ses);
    const list=STUDENTS.filter(s=>s.cls===c).sort(byName),reg=draftFor(c,ses),done=R[c].marked;
    const n={P:0,A:0,L:0,O:0};list.forEach(s=>n[reg[s.id]]++);
    const rate=pct(n.P+n.L+n.O,list.length);
    const other=regOf(ses==="FN"?"AN":"FN")[c];
    return `<div class="row">${selectUI("tac","Class",mine.map(x=>[x,cl(x)+(x===me().ct?" (my class)":"")]),c)}
        <div class="field"><span class="flabel">Session</span><div class="seg" role="group" aria-label="Session">${[["FN","Forenoon (FN)"],["AN","Afternoon (AN)"]].map(([k,t])=>`<button data-ui="tas:${k}" aria-pressed="${ses===k}">${t}${regOf(k)[c].marked?" ✓":""}</button>`).join("")}</div></div>
        <button class="btn" data-act="allP" data-cls="${c}" data-ses="${ses}">Mark all present</button><button class="btn primary" data-act="submitReg" data-cls="${c}" data-ses="${ses}">${done?"Update "+ses+" register":"Submit "+ses+" register"}</button></div>
      ${covering?note("Covering for "+esc(tname((STAFF.find(x=>x.ct===c)||{}).id)),`You can mark ${cl(c)} today because its class in-charge is away and you take its first period.`,"purple"):""}
      ${done?note(ses+" register submitted",`Marked at ${R[c].at} by ${esc(R[c].by)}. You can still correct it today.`,"green"):""}
      ${other.marked?`<p class="sub">${ses==="FN"?"AN":"FN"} register: marked at ${other.at}. A child absent in only one session is counted as a half-day.</p>`:""}
      <div class="card sheet"><div class="tally"><div><span>Present</span><b style="color:var(--green)">${n.P}</b></div><div><span>Absent</span><b style="color:var(--red)">${n.A}</b></div><div><span>Late</span><b style="color:var(--amber)">${n.L}</b></div>${n.O?`<div><span>On duty</span><b style="color:var(--blue)">${n.O}</b></div>`:""}<div><span>${ses} attendance</span><b>${rate}%</b></div>
        <div style="flex:1 1 170px"><span>&nbsp;</span><div class="meter t-${rate<75?"red":rate<90?"amber":"green"}"><i style="width:${rate}%"></i></div></div></div></div>
      <div class="marks">${list.map(s=>{const o=other.marked&&other.marks[s.id];return `<div class="mrow"><span class="av">${ini(s.name)}</span><div class="nm"><b>${esc(s.name)}</b><small>Roll ${s.roll} · term ${s.att}%${s.route?" · bus "+s.route:""}${o?" · "+(ses==="FN"?"AN":"FN")+": "+({P:"present",A:"absent",L:"late"})[o]:""}</small></div>
        ${s.att<75?pill("Below 75%","bad"):""}${o&&((o==="A")!==(reg[s.id]==="A"))?pill("Half-day","warn"):""}
        <div class="seg" role="group" aria-label="Attendance for ${esc(s.name)}">${[["P","Present"],["A","Absent"],["L","Late"]].map(([k,t])=>`<button class="${k.toLowerCase()}" data-act="mark" data-cls="${c}" data-ses="${ses}" data-sid="${s.id}" data-v="${k}" aria-pressed="${reg[s.id]===k}">${t}</button>`).join("")}</div></div>`;}).join("")}</div>
      `;
  }};
/* who may mark a register: the class teacher, or the period-I cover teacher when the class teacher is away today */
function attClasses(){
  const u=me(),out=u.ct?[u.ct]:[];
  CLASSES.forEach(c=>{if(c===u.ct)return;const ct=STAFF.find(x=>x.ct===c);if(!ct||!STAFF_TODAY[ct.id]||STAFF_TODAY[ct.id].state==="Late")return;
    const p1=(GRID[c][TODAY.day]||{}).I,who=SUBS[c+"|I"]||(p1&&p1.t);if(who===u.id)out.push(c);});
  return out;
}
const mayMark=c=>["teacher","principal"].includes(S.role)&&attClasses().includes(c)||(toast("Only the class teacher can mark "+cl(c)),false);
ACT.mark=d=>{if(!mayMark(d.cls))return;draftFor(d.cls,d.ses)[d.sid]=d.v;render(true);};
ACT.allP=d=>{if(!mayMark(d.cls))return;const r=draftFor(d.cls,d.ses);Object.keys(r).forEach(k=>{r[k]="P";});toast("All marked present");render(true);};
ACT.submitReg=d=>{
  if(!mayMark(d.cls))return;
  const ses=d.ses||"FN",r=draftFor(d.cls,ses),R=regOf(ses);
  R[d.cls]={marked:true,at:now(),by:me().n,marks:{...r},...(d.cls!==me().ct?{cover:me().id}:{})};
  const absent=Object.keys(r).filter(k=>r[k]==="A");
  absent.forEach(id=>{const s=sById(id);if(rule("absent"))message(s.father,`${s.first} was marked absent in the ${ses==="FN"?"forenoon":"afternoon"} session today`,"App + SMS","absent");if(s.route&&ses==="FN"){delete BOARDED[id];message("Bus "+s.route+" attendant",`${s.first} absent today · seat empty`,"App","bus");}});
  audit(`Submitted ${ses} attendance for ${d.cls}: ${absent.length} absent`);
  toast(absent.length?`Saved · ${absent.length} parent${absent.length>1?"s":""} told by app and SMS`:"Saved · everyone present");
  render(true);
};

/* ---------------- homework and diary ---------------- */
PAGES.thomework={name:"Homework and diary",icon:"book",mod:"teaching",title:"Homework and class diary",sub:"Post homework and notes by subject. Parents and students see them in the app.",
  view(){
    const pairs=myPairs();
    const mine=HOMEWORK.filter(h=>h.by===me().id);
    return `<div class="grid split">${block("Post homework",card(`<form data-form="homework" class="formgrid">
        <div class="field full"><label for="hw1">Class and subject</label><select id="hw1" name="pair">${opts(pairs.map(([c,s])=>[c+"|"+s,cl(c)+" · "+s]))}</select></div>
        <div class="field full"><label for="hw2">Work</label><textarea id="hw2" name="text" required rows="2" class="grow" placeholder="e.g. Exercise 4.2, questions 1-10"></textarea></div>
        <div class="field"><label for="hw3">Due</label><select id="hw3" name="due">${opts(nextSchoolDays(6))}</select></div>
        <div class="field"><button class="btn primary">Post</button></div></form>`,"sheet"))}
      ${block("Class diary note",card(`<form data-form="diary" class="formgrid"><div class="field full"><label for="dy1">Class</label><select id="dy1" name="cls">${opts(me().sec.map(c=>[c,cl(c)]),me().ct||me().sec[0])}</select></div><div class="field full"><label for="dy2">Note for parents</label><textarea id="dy2" name="text" required rows="2" class="grow" placeholder="e.g. Bring a geometry box tomorrow"></textarea></div><div class="field"><button class="btn primary">Add to diary</button></div></form>`,"sheet"))}</div>
      ${block("Posted by you",table(["Class","Subject","Work","Posted","Due","Done"],mine.map(h=>{const n=STUDENTS.filter(s=>s.cls===h.cls).length,dn=Object.keys(h.done).length;return `<tr><td>${cl(h.cls)}</td><td>${h.sub}</td><td class="wrap"><b>${esc(h.text)}</b></td><td>${h.posted}</td><td>${h.due}</td><td style="min-width:130px"><div class="meter"><i style="width:${pct(dn,n)}%"></i></div><span class="sub">${dn} of ${n}</span></td></tr>`;}),760))}
      ${block("Diary",feed(DIARY.filter(x=>me().sec.includes(x.cls)).map(x=>({tag:cl(x.cls),title:x.text,body:"by "+tname(x.by),date:x.date}))))}`;
  }};
FORM.homework=d=>{if(!d.text){toast("Describe the work");return;}const [c,s]=d.pair.split("|");HOMEWORK.unshift({id:"HW"+(HW_SEQ++),cls:c,sub:s,text:d.text,due:d.due,by:me().id,posted:"Today",done:{}});if(rule("homework"))message("Parents and students of "+cl(c),`${s} homework: ${d.text} (due ${d.due})`,"App","homework");audit(`Posted homework for ${c} ${s}`,"Staff only");toast("Posted · parents and students told in the app");render(true);};
FORM.diary=d=>{if(!d.text){toast("Write a note");return;}DIARY.unshift({cls:d.cls,date:"Today",by:me().id,text:d.text});toast("Added to the class diary");render(true);};

/* ---------------- marks entry ---------------- */
PAGES.tmarks={name:"Enter marks",icon:"doc",mod:"exams",title:"Enter marks",sub:"Enter marks once. Totals, grades and report cards are made by the system.",
  view(){
    const pairs=myPairs();if(!pairs.length)return note("No classes given yet","You can enter marks once the timetable in-charge gives you classes for your subjects.","blue");
    if(!EXAMS.length)return note("No exams yet","Marks entry opens once the office creates the exams (Unit Test, Half-yearly and so on).","blue");
    const key=pairs.some(p=>p.join("|")===S.ui.tmp)?S.ui.tmp:pairs[0].join("|");
    const [c,s]=key.split("|"),ex=tab("tme",(EXAMS.find(e=>e.id==="UT2")||EXAMS[0]).id),E=EXAMS.find(e=>e.id===ex)||EXAMS[0],shut=!LOCK[ex][key]&&typeof entryOpen==="function"&&!entryOpen(E),locked=!!LOCK[ex][key]||shut;
    const list=STUDENTS.filter(x=>x.cls===c&&takes(x,s)),vals=list.map(x=>MARKS[x.id][ex][s]);
    const entered=vals.filter(v=>v!=null),mean=entered.length?round1(sum(entered.map(mNum))/entered.length):0;
    return `<div class="row">${selectUI("tmp","Class and subject",pairs.map(([a,b])=>[a+"|"+b,cl(a)+" · "+b]),key)}${selectUI("tme","Exam",EXAMS.filter(e=>e.id!=="ANN"&&(typeof examForCls!=="function"||examForCls(e,c))).map(e=>[e.id,e.name+" (out of "+e.max+")"]),"UT2")}
        ${shut?pill("Entry closed","warn"):locked?pill("Locked","lock"):`<button class="btn primary" data-act="saveMarks" data-k="${key}" data-ex="${ex}">Save marks</button>`}</div>
      <div class="grid g3">${stat("Entered",entered.length+" / "+list.length,shut?"entry closed":locked?"locked by Exam work":"closes "+(E.deadline||"—")+(E.dtime?" "+E.dtime:""),{bar:pct(entered.length,list.length)})}${stat("Class average",entered.length?mean+" / "+E.max:"—",entered.length?pct(mean,E.max)+"%":"")}${stat("Below pass",entered.filter(v=>mNum(v)<E.max*0.33).length,"33% is the pass line")}</div>
      ${shut?note("Marks entry is closed",`Exam work has closed marks entry for ${esc(E.name)}${E.deadline?" (deadline "+esc(E.deadline)+" "+esc(E.dtime||"17:00")+")":""}. To change a mark, send a change request; Exam work approves it.`,"amber"):locked?note("Marks are locked","To change a mark now, give a reason. The exam coordinator approves it within one working day, and the change is recorded.","purple")
        :marksImportCard(key,ex,E)}
      ${table(["#Roll","Student",`Marks out of ${E.max}`,""],list.map(x=>{const v=MARKS[x.id][ex][s];
        return `<tr><td class="num">${x.roll}</td><td><b>${esc(x.name)}</b> <span class="sub">${x.id}</span></td>
          <td>${locked?`<b>${v==null?"—":v}</b>`:`<input type="number" min="0" max="${E.max}" value="${typeof v==="number"?v:""}" placeholder="${v==="AB"?"AB":""}" aria-label="Marks for ${esc(x.name)}" data-chg="markIn" data-sid="${x.id}" data-sub="${esc(s)}" data-ex="${ex}" data-max="${E.max}">`}</td>
          <td>${locked?`<button class="btn sm" data-act="askChange" data-sid="${x.id}" data-sub="${esc(s)}" data-ex="${ex}">Request change</button>`:""}</td></tr>`;}),620)}`;
  }};
ACT.markIn=(d,el)=>{const v=el.value===""?null:Math.max(0,Math.min(+d.max,parseInt(el.value,10)||0));MARKS[d.sid][d.ex][d.sub]=v;render(true);};
ACT.saveMarks=d=>{audit(`Saved ${d.ex} marks for ${d.k.replace("|"," ")}`);toast("Marks saved. Totals updated");};
ACT.askChange=d=>openModal(()=>modalFrame("Request a marks change",`<form data-form="markChange" class="formgrid"><input type="hidden" name="sid" value="${d.sid}"><input type="hidden" name="sub" value="${esc(d.sub)}"><input type="hidden" name="ex" value="${d.ex}">
  <div class="field full"><span class="flabel">${esc(sname(d.sid))} · ${esc(d.sub)} · now ${MARKS[d.sid][d.ex][d.sub]}</span></div>
  <div class="field"><label for="mc1">New mark</label><input id="mc1" name="to" type="number" min="0" max="${EXAMS.find(e=>e.id===d.ex).max}" style="width:100%" required></div>
  <div class="field full"><label for="mc2">Reason</label><input id="mc2" name="reason" required placeholder="e.g. totalling error on page 2"></div>
  <div class="field"><button class="btn primary">Send to exam coordinator</button></div></form>`));
FORM.markChange=d=>{const to=parseInt(d.to,10);if(isNaN(to)||!d.reason){toast("Enter the new mark and a reason");return;}newApproval("marks",`Marks change after lock · ${EXAMS.find(e=>e.id===d.ex).name} ${d.sub}`,["exam","principal"],"1 working day",{sid:d.sid,exam:d.ex,sub:d.sub,from:MARKS[d.sid][d.ex][d.sub],to,reason:d.reason});S.overlay=null;toast("Sent for approval");render(true);};

/* ---------------- syllabus ---------------- */
PAGES.tsyllabus={name:"Syllabus",icon:"clip",mod:"teaching",title:"Syllabus tracker",sub:"Mark chapters as finished. The head can see if a class is falling behind.",
  view(){
    return `<div class="grid g3">${myPairs().map(([c,s])=>{const y=SYLLABUS[c+"|"+s],p=pct(y.done,y.total),behind=p<SYL_EXPECTED*100-10;
      return card(`<div class="row c" style="justify-content:space-between"><div><b>${s}</b><div class="sub">${cl(c)}</div></div>${behind?pill("Behind","bad"):pill("On track","ok")}</div>
        <div style="margin:12px 0 6px" class="meter t-${behind?"red":"green"}"><i style="width:${p}%"></i></div><div class="sub">${y.done} of ${y.total} chapters · plan ${Math.round(SYL_EXPECTED*y.total)} by today</div>
        <div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="syl" data-k="${c}|${s}" data-d="1"${y.done>=y.total?" disabled":""}>Chapter ${Math.min(y.total,y.done+1)} finished</button><button class="btn sm" data-act="syl" data-k="${c}|${s}" data-d="-1"${y.done<=0?" disabled":""}>Undo</button></div>`);}).join("")}</div>`;
  }};
ACT.syl=d=>{const y=SYLLABUS[d.k];y.done=Math.max(0,Math.min(y.total,y.done+parseInt(d.d,10)));audit("Updated syllabus "+d.k.replace("|"," ")+" to "+y.done+"/"+y.total,"Staff only");render(true);};

/* ---------------- timetable ---------------- */
PAGES.ttimetable={name:"My timetable",icon:"grid",mod:"teaching",title:"My timetable",sub:"Your week across sections. Today's cover periods are shown in purple.",
  view(){const g=myGrid(),load=sum(DAYS.map(d=>Object.keys(g[d]).length));return `<p class="sub">${load} periods this week · ${me().subs.join(", ")} · ${me().sec.join(", ")}</p>${timetableTable(g,"teacher")}`;}};

/* ---------------- my class (class teacher) ---------------- */
PAGES.tclass={name:"My class",icon:"students",mod:"core",title:()=>me().ct?"My class · "+cl(me().ct):"My class",sub:"Students, approvals, report card remarks, parent messages and marks import.",
  view(){
    if(!me().ct)return note("You are a subject teacher","Class teacher pages appear for teachers who have a class of their own. Your sections: "+me().sec.join(", ")+".","blue");
    const c=me().ct,list=STUDENTS.filter(s=>s.cls===c);
    const t=tab("tctab","list");
    let body="";
    if(t==="list"){const a=avgOf(list.map(s=>s.att)),m=avgOf(list.map(term1Pct));
      body=`<div class="grid g3">${stat("Students",list.length,ROOM[c])}${stat("Attendance",a+"%","term to date",{bar:a})}${stat("Term 1 average",m+"%","term to date",{bar:m})}</div>${studentTable(list,false)}`;}
    if(t==="approve"){const ap=APPROVALS.filter(a=>a.chain.includes("teacher")&&apStudent(a)&&apStudent(a).cls===c);
      const tcs=TC_REQ.filter(r=>(sById(r.sid)||{}).cls===c);
      body=`${block("Early leave",table(["Request","Details","Status","Time limit","Action"],approvalRows(ap),960))}
        ${block("Transfer certificates",tcs.length?table(["Student","Reason","Progress",""],tcs.map(r=>`<tr><td><b>${esc(sname(r.sid))}</b></td><td>${esc(r.reason)}</td><td style="min-width:250px">${flow(TC_STEPS.map(x=>[x[0],""]),r.step,"blue",true)}</td><td>${r.step===2?`<button class="btn sm primary" data-act="tcNext" data-id="${r.id}">Approve</button>`:""}</td></tr>`),760):`<p class="sub">No TC requests for your class.</p>`)}`;}
    const none=()=>note("No students yet","Add the students of "+esc(cl(c))+" in the Students tab first. Then this page opens.","blue");
    if(t==="remarks"&&!list.length)body=none();
    else if(t==="remarks"){const sid=list.some(s=>s.id===S.ui.trs)?S.ui.trs:list[0].id;
      body=`<div class="row"><div class="field"><label for="ui-trs">Student</label><select id="ui-trs" data-set="trs">${opts(list.map(s=>[s.id,s.roll+". "+s.name+(REMARKS[s.id]?" ✓":"")]),sid)}</select></div><span class="sub" style="align-self:center">${Object.keys(REMARKS).filter(k=>(sById(k)||{}).cls===c).length} of ${list.length} remarks edited</span></div>${reportCard(sById(sid),{edit:true})}`;}
    if(t==="chat"&&!list.length)body=none();
    else if(t==="chat"){const sid=list.some(s=>s.id===S.ui.tcs)?S.ui.tcs:list[0].id;
      body=`<div class="row"><div class="field"><label for="ui-tcs">Parent of</label><select id="ui-tcs" data-set="tcs">${opts(list.map(s=>[s.id,s.name+((CHATS[s.id]||[]).length?" · "+(CHATS[s.id]||[]).length+" messages":"")]),sid)}</select></div></div>${chatBox(sid,"teacher")}`;}
    if(t==="feedback"&&typeof fbTeacherHTML==="function")body=fbTeacherHTML(c,list);
    if(t==="import"){
      const subs=(SUBJECTS[c]||[]).slice();
      if(!EXAMS.length)body=note("No exams set up yet","Marks are imported into an exam (Unit Test, Half-yearly and so on). Ask the office to create the exams first, then you can import marks for your class here.","blue");
      else if(!subs.length)body=note("No subjects yet","This class has no subjects set up, so there is nothing to import marks for.","blue");
      else{
        const ALL="__ALL__";
        const sub=(S.ui.tcims===ALL||subs.includes(S.ui.tcims))?S.ui.tcims:ALL;
        const ex=tab("tcimex",(EXAMS.find(e=>e.id==="UT2")||EXAMS[0]).id),E=EXAMS.find(e=>e.id===ex)||EXAMS[0];
        const exOpts=EXAMS.filter(e=>e.id!=="ANN"&&(typeof examForCls!=="function"||examForCls(e,c))).map(e=>[e.id,e.name+" (out of "+e.max+")"]);
        const subSel=selectUI("tcims","Subject",[[ALL,"All subjects (one sheet)"],...subs.map(s=>[s,s])],sub);
        const Lx=LOCK[ex]||{};
        if(sub===ALL){
          const open=typeof entryOpen!=="function"||entryOpen(E);
          const mk=(x,s)=>{const m=MARKS[x.id];return m&&m[ex]?m[ex][s]:null;};
          const lockedN=subs.filter(s=>Lx[c+"|"+s]).length;
          const head=["#Roll","Student",...subs.map(s=>"#"+s)];
          const rows=list.slice().sort((a,b)=>a.roll-b.roll).map(x=>`<tr><td class="num">${x.roll}</td><td><b>${esc(x.name)}</b></td>${subs.map(s=>{if(!takes(x,s))return '<td></td>';/* not this student's stream subject: empty cell is hidden on the stacked (phone) view */const v=mk(x,s);return `<td class="num">${v==null?"—":v}</td>`;}).join("")}</tr>`);
          body=`<p class="sub">Upload <b>one</b> sheet with a column for each subject (and a Name, Roll or ID column). Every subject is matched automatically, and you check everything before anything is saved. Locked subjects are skipped.</p>
            <div class="row">${subSel}${selectUI("tcimex","Exam",exOpts,ex)}</div>
            <div class="grid g3">${stat("Students",list.length,cl(c))}${stat("Subjects",subs.length,subs.join(", "))}${stat("Exam",E.name,E.from+" – "+E.to)}</div>
            ${!open?note("Marks entry is closed","Exam work has closed entry for "+esc(E.name)+", so marks cannot be imported now.","amber")
              :(typeof marksImportAllCard==="function"?marksImportAllCard(c,ex,E):note("Importer not ready","Reload the page and try again.","amber"))}
            ${lockedN?note(lockedN+" subject"+(lockedN>1?"s are":" is")+" locked",`Locked subjects for ${esc(E.name)} are skipped on import. To change them, the subject teacher sends a change request through Exam work.`,"purple"):""}
            ${table(head,rows,900)}`;
        } else {
          const key=c+"|"+sub,shut=!Lx[key]&&typeof entryOpen==="function"&&!entryOpen(E),locked=!!Lx[key]||shut;
          const mk=x=>{const m=MARKS[x.id];return m&&m[ex]?m[ex][sub]:null;};
          const slist=list.filter(x=>takes(x,sub)),entered=slist.map(mk).filter(v=>v!=null).length;
          body=`<p class="sub">Upload a marks sheet (Excel, CSV or PDF) for your class. Pick the subject and exam, then choose the file — each row is matched to the student by ID, name or roll number, so the order does not matter, and you check everything before anything is saved.</p>
            <div class="row">${subSel}${selectUI("tcimex","Exam",exOpts,ex)}</div>
            <div class="grid g3">${stat("Students",slist.length,cl(c)+" · "+esc(sub))}${stat("Marks entered",entered+" / "+slist.length,locked?"locked":"out of "+E.max,{bar:slist.length?pct(entered,slist.length):0})}${stat("Exam",E.name,E.from+" – "+E.to)}</div>
            ${shut?note("Marks entry is closed","Exam work has closed entry for "+esc(E.name)+", so "+esc(sub)+" marks cannot be imported now.","amber")
              :locked?note("These marks are locked",esc(sub)+" marks for "+cl(c)+" are locked for "+esc(E.name)+". To change them, the subject teacher sends a change request through Exam work.","purple")
              :marksImportCard(key,ex,E)}
            ${table(["#Roll","Student","#"+esc(sub)+" / "+E.max],slist.map(x=>{const v=mk(x);
              return `<tr><td class="num">${x.roll}</td><td><b>${esc(x.name)}</b> <span class="sub">${x.id}</span></td><td class="num">${v==null?"—":v}</td></tr>`;}),560)}`;
        }
      }
    }
    const n=APPROVALS.filter(a=>canAct(a)&&(S.role!=="principal"||(a.chain.includes("teacher")&&(apStudent(a)||{}).cls===c))).length;
    return `${subtabs("tctab",[["list","Students"],["approve","Approvals"+(n?" ("+n+")":"")],["remarks","Report card remarks"],["chat","Parent messages"],["import","Import marks"]])}${body}`;
  }};
function chatBox(sid,side){
  const th=CHATS[sid]||[],s=sById(sid),ct=STAFF.find(x=>x.ct===s.cls);
  return card(`<div class="chat">${th.length?th.map(m=>`<div class="msg ${m.from===side?"me":"them"}">${esc(m.text)}<small>${m.from==="parent"?esc(s.father):esc(ct?ct.n:"Class teacher")} · ${m.at}</small></div>`).join(""):`<p class="sub">No messages yet. ${side==="parent"?"Write to "+esc(ct?ct.n:"the class teacher")+".":"Start a conversation with "+esc(s.father)+"."}</p>`}</div>
    <form data-form="chat" class="row" style="margin-top:12px"><input type="hidden" name="sid" value="${sid}"><input type="hidden" name="side" value="${side}"><div class="field" style="flex:1 1 260px"><label for="ch-${sid}">Message</label><input id="ch-${sid}" name="text" autocomplete="off"></div><button class="btn primary">Send</button></form>`);
}
FORM.chat=d=>{if(!d.text)return;(CHATS[d.sid]=CHATS[d.sid]||[]).push({from:d.side,text:d.text,at:now()});audit("Sent a parent-teacher message about "+d.sid,"Private");render(true);const el=document.getElementById("ch-"+d.sid);if(el)el.focus();};

/* ---------------- parent meetings ---------------- */
PAGES.tptm={name:"Parent meetings",icon:"chat",mod:"parents",title:"Parent-teacher meetings",sub:"Parents book a time slot in the app. You keep notes.",
  view(){
    if(!me().ct)return note("Parent meetings","Slots are booked with class teachers. You have no class of your own.","blue");
    return `${note(PTM.date,"10-minute slots from 09:00. Notes are private to the school.","pink")}
      ${table(["Slot","Parent","Child","Notes"],PTM.slots.map(sl=>{const sid=PTM.booked[me().id+"|"+sl],s=sid&&sById(sid);
        return `<tr><td class="mono"><b>${sl}</b></td><td>${s?esc(s.father):`<span class="sub">Free</span>`}</td><td>${s?esc(s.name):""}</td>
          <td style="min-width:300px">${s?`<form data-form="ptmNote" class="row c"><input type="hidden" name="k" value="${me().id}|${sl}"><input name="text" aria-label="Notes" value="${esc(PTM.notes[me().id+"|"+sl]||"")}" placeholder="Notes" style="flex:1"><button class="btn sm">Save</button></form>`:""}</td></tr>`;}),760)}`;
  }};
FORM.ptmNote=d=>{PTM.notes[d.k]=d.text;toast("Note saved");render(true);};

/* ---------------- leave, payslip, training ---------------- */
PAGES.tleave={name:"Leave and payslip",icon:"leave",mod:"staff",title:"Leave, payslip and training",sub:"Apply for leave in the app. Class cover is arranged automatically.",
  view(){
    const b=LEAVE_BAL[me().id];
    const mine=APPROVALS.filter(a=>a.type==="leave"&&a.data.staff===me().id);
    const duties=Object.entries(ROSTER).filter(([,v])=>v===me().id).map(([k])=>k.split("|"));
    return `<div class="grid g4">${stat("Casual leave left",b.CL)}${stat("Sick leave left",b.SL)}${stat("Earned leave",b.EL)}${stat("Training hours",me().train+" / "+TRAINING_TARGET,"this year",{bar:pct(me().train,TRAINING_TARGET)})}</div>
      <div class="grid split">${block("Apply for leave",card(`<form data-form="leave" class="formgrid">
          <div class="field"><label for="lv1">Type</label><select id="lv1" name="type">${opts([["CL","Casual"],["SL","Sick"],["EL","Earned"]])}</select></div>
          <div class="field"><label for="lv2">From</label><input id="lv2" name="from" type="date" value="${isoPlus(1)}"></div>
          <div class="field"><label for="lv3">Days</label><input id="lv3" name="days" type="number" min="1" max="30" value="1" style="width:100%"></div>
          <div class="field full"><label for="lv4">Reason</label><input id="lv4" name="reason" required></div>
          <div class="field"><button class="btn primary">Apply</button></div></form>`,"sheet")+`<p class="sub">Leave goes straight to the principal. Cover is arranged by the timetable in-charge.</p>`)}
        ${block("My duties this week",duties.length?table(["Day","Duty"],duties.map(([d,u])=>`<tr><td>${d}</td><td>${u}</td></tr>`),260):`<p class="sub">No duties this week.</p>`)}</div>
      ${block("My requests",table(["Request","Details","Status","Status","Action"],approvalRows(mine,false),900))}
      ${block("Payslip",card(`<div class="row c" style="justify-content:space-between"><div><b>${TODAY.month} ${TODAY.y}</b><div class="sub">Net pay ${inr(payOf(me()).net)} · your own details only</div></div><button class="btn" data-act="payslip" data-id="${me().id}">Open payslip</button></div>`))}
      ${block("How it works",flow([["Leave applied","in the app"],["Head approves","within a day"],["Cover arranged","automatically"],["Salary updated","if needed"],["Payslip","every month"]],1,"orange"))}`;
  }};
FORM.leave=d=>{const days=parseInt(d.days,10);if(!d.reason||!days){toast("Enter the days and a reason");return;}const dt=new Date(d.from),f=isNaN(dt)?d.from:dt.getDate()+" "+dt.toLocaleString("en",{month:"short"});const end=isNaN(dt)?"":new Date(dt.getTime()+(days-1)*864e5),t=end?end.getDate()+" "+end.toLocaleString("en",{month:"short"}):f;
  newApproval("leave",`${{CL:"Casual",SL:"Sick",EL:"Earned"}[d.type]} leave, ${f}${days>1?" to "+t:""} (${days} day${days>1?"s":""})`,["principal"],"1 working day",{staff:me().id,type:d.type,from:f,to:t,days,reason:d.reason});toast("Applied · sent to the principal");render(true);};

/* ---------------- helpdesk and rooms ---------------- */
PAGES.thelp={name:"Helpdesk and rooms",icon:"box",mod:"services",title:"Helpdesk and room booking",sub:"Report a repair or IT problem and follow it until it is closed. Book labs and halls.",
  view(){
    return `${card(`<form data-form="ticket" class="formgrid"><div class="field full"><label for="t1">Problem</label><input id="t1" name="title" required placeholder="e.g. Projector not working"></div><div class="field"><label for="t2">Type</label><select id="t2" name="cat">${opts(["Repair","IT"])}</select></div><div class="field"><label for="t3">Room</label><input id="t3" name="room" value="${me().ct?ROOM[me().ct]:""}"></div><div class="field"><button class="btn primary">Report</button></div></form>`,"sheet")}
      ${block("My tickets",helpdeskTable(TICKETS.filter(x=>x.by===me().id),false))}
      ${roomsView()}`;
  }};
