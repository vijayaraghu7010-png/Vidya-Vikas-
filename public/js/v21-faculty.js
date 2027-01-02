"use strict";
/* =====================================================================
   Version 2.1 screens for faculty, parents and students:
   day schedule, exam timetable (in-charge and published), question-paper
   forwarding, observation, other works, circulars, class fee reminders,
   class circular, parent meetings with a minimum of 3, work handover.
   ===================================================================== */
/* the dates of this school week; on a Sunday, of the week that starts tomorrow */
const DAY_DATE=(i=>Object.fromEntries(DAYS.map((d,k)=>[d,isoPlus(i<0?k+1:k-i)])))(DAYS.indexOf(TODAY.day));
const nextDay=d=>DAYS[(DAYS.indexOf(d)+1)%DAYS.length];

/* ---------- day schedule ---------- */
function daySchedule(id,day){
  if(!DAYS.includes(day))return{periods:[],duties:[],meetings:[],works:[]}; /* Sunday */
  const own=teacherSlots(id)[day]||{},iso=DAY_DATE[day];
  const covers=day===TODAY.day?Object.entries(SUBS).filter(([,v])=>v===id).map(([k])=>{const [c,p]=k.split("|");return[p,c];}):[];
  const periods=PIDS.map(p=>{const o=own[p],cv=covers.find(x=>x[0]===p);
    return o?{p,kind:"class",cls:o.cls,sub:o.sub}:cv?{p,kind:"cover",cls:cv[1],sub:(GRID[cv[1]][day][p]||{}).sub}:{p,kind:"free"};});
  const duties=DUTIES.filter(u=>ROSTER[day+"|"+u]===id);
  const meetings=[...CAL.filter(c=>calISO(c)===iso&&["Meeting","PTM"].includes(c.type)).map(c=>c.title),
    ...OBSERVATIONS.filter(o=>o.date===iso&&o.observer===id).map(o=>`Observe ${nameOf(o.faculty)} · ${o.cls} period ${o.period}`),
    ...OBSERVATIONS.filter(o=>o.date===iso&&o.faculty===id).map(o=>`You are observed · ${o.cls} period ${o.period}`),
    ...(day==="Sat"&&STAFF.find(x=>x.id===id&&x.ct)?["Parent-teacher meeting 09:00"]:[])];
  const works=OTHER_WORKS.filter(w=>w.to===id&&w.status!=="closed").map(w=>`${w.title} · due ${isoShort(w.due)}${owOverdue(w)?" (overdue)":""}`);
  return{periods,duties,meetings,works};
}
function schedHTML(id,day){
  const d=daySchedule(id,day),free=d.periods.filter(x=>x.kind==="free").length;
  return `<div class="grid split">${card(`<div class="list">${d.periods.map(x=>`<div><span class="mono" style="min-width:54px"><b>${x.p}</b> <small>${PTIME[x.p]}</small></span><div class="grow">${x.kind==="free"?`<span class="sub">Free period</span>`:`<b>${cl(x.cls)}</b> · ${esc(x.sub||"")}`}</div>${x.kind==="cover"?pill("Substitution","warn"):x.kind==="free"?pill("Free","ok"):""}</div>`).join("")}</div>`)}
    <div class="block">${card(`<div class="rows"><div><span>Periods</span><b>${d.periods.length-free}</b></div><div><span>Free periods</span><b>${free}</b></div><div><span>Substitutions</span><b>${d.periods.filter(x=>x.kind==="cover").length}</b></div></div>`)}
      ${block("Duties",d.duties.length?`<div class="chips-row">${d.duties.map(u=>`<span class="chip">${esc(u)}</span>`).join("")}</div>`:`<p class="sub">No gate, bus, assembly or invigilation duty.</p>`)}
      ${block("Meetings",d.meetings.length?card(`<div class="list">${d.meetings.map(m=>`<div><span class="dot"></span><div class="grow">${esc(m)}</div></div>`).join("")}</div>`):`<p class="sub">No meetings.</p>`)}
      ${block("Other works",d.works.length?card(`<div class="list">${d.works.map(m=>`<div><span class="dot"></span><div class="grow">${esc(m)}</div></div>`).join("")}</div>`):`<p class="sub">Nothing pending.</p>`)}</div></div>`;
}
PAGES.tsched={name:"Day schedule",icon:"grid",mod:"teaching",title:"Day schedule",sub:"Periods, substitutions, duties, meetings and other works.",
  view(){
    const v=tab("tsv","today"),id=me().id;
    const handed=WORK_HANDOVERS.filter(w=>w.to===id&&w.status==="approved");
    let body;
    if(v==="week")body=table(["Day",...PIDS],DAYS.map(d=>{const s=daySchedule(id,d);return `<tr><td><b>${d}</b><div class="sub">${isoShort(DAY_DATE[d])}${s.duties.length?" · "+esc(s.duties.join(", ")):""}</div></td>${s.periods.map(x=>`<td class="${x.kind==="free"?"sub":""}">${x.kind==="free"?"Free":`${x.cls}<div class="sub">${esc(x.sub||"")}</div>`}</td>`).join("")}</tr>`;}),900);
    else{const sun=TODAY.day===(v==="today"?"Sun":"Sat"),d=v==="today"?TODAY.day:nextDay(TODAY.day);body=sun?card(`<b>Sunday</b><p class="sub">No classes ${v==="today"?"today":"tomorrow"}.</p>`):`<h3 style="margin:6px 0 12px">${d} ${isoShort(DAY_DATE[d])}</h3>`+schedHTML(id,d);}
    return `<div class="seg" role="group" aria-label="View">${[["today","Today"],["tomorrow","Tomorrow"],["week","Week"]].map(([k,t])=>`<button data-ui="tsv:${k}" aria-pressed="${v===k}">${t}</button>`).join("")}</div>
      ${handed.length?block("Work handed over to you",handed.map(w=>card(`<b>${cl(w.cls)} · ${esc(w.sub)}</b> <span class="sub">from ${esc(nameOf(w.from))} · approved ${esc(w.decided||"")}</span>${packHTML(w.pack)}`)).join("")):""}
      ${body}`;
  }};

/* ---------- question papers: forward the final paper to the HR office (v59: no principal approval) ---------- */
{
  const old=PAGES.tqpaper.view;
  PAGES.tqpaper.view=function(){
    let h=old.call(this);
    const k=S.ui.qpk,P=QP[k];if(!P)return h;
    const q=QPAPERS[k]||{status:"draft"},st=q.status==="forwarded"?"forwarded":"draft";
    const bar=`<div class="card qp-status" style="margin:10px 0"><div class="row c" style="justify-content:space-between"><div>${pill(...QP_STATUS[st])} <span class="sub">${st==="draft"?"Check the paper, then forward the final copy to the HR office. HR downloads and prints it.":q.hr&&q.hr.printed?"The HR office printed it on "+esc(q.hr.printed)+".":q.hr&&q.hr.recv?"The HR office received it on "+esc(q.hr.recv)+". Take it back if you need to change something.":"Sent to the HR office. Take it back if you need to change something."}</span></div>
      ${st==="draft"?`<button class="btn primary" data-act="qpFwd">Forward to HR office</button>`:q.hr&&q.hr.printed?"":`<button class="btn" data-act="qpBack">Take back</button>`}</div></div>`;
    h=h.replace(/<div class="row qp-dl">[\s\S]*?<\/div>/,m=>bar+m);
    if(st==="forwarded")h=h.replace(/<span class="qp-tools noprint">[\s\S]*?<\/span>/g,"").replace(/<div class="card sheet">\s*<b>Add your own question<\/b>[\s\S]*?<\/form><\/div>/,"");
    return h;
  };
  const READ=new Set(["qpDoc","qpPdf","qpKeyToggle","qpTopic","qpCount","qpFwd","qpBack"]);
  Object.keys(ACT).filter(n=>/^qp/.test(n)&&!READ.has(n)).forEach(n=>{const f=ACT[n];ACT[n]=function(d,el,e){const q=QPAPERS[S.ui.qpk];if(q&&q.status==="forwarded"){toast("This paper is with the HR office. Take it back first to change it.");return;}return f.call(this,d,el,e);};});
}
ACT.qpFwd=()=>{
  const k=S.ui.qpk,P=QP[k];if(!P)return;
  const prev=QPAPERS[k];
  QPAPERS[k]={key:k,by:me().id,exam:P.exam||tab("qpx","Unit test"),status:"forwarded",at:"Today "+now(),comments:"",history:[...((prev&&prev.history)||[]),["Today "+now(),me().n,"Forwarded the final paper to the HR office"]]};
  audit("Forwarded question paper "+k+" to the HR office","Staff only");toast("Forwarded · the HR office is emailed");render(true);
};
ACT.qpBack=()=>{const k=S.ui.qpk,q=QPAPERS[k];if(!q||q.status!=="forwarded")return;if(q.hr&&q.hr.printed){toast("The HR office has already printed it. Ask them first.");return;}
  q.status="draft";delete q.hr;q.at="Today "+now();q.history=(q.history||[]).concat([["Today "+now(),me().n,"Took the paper back from the HR office"]]);
  audit("Took back question paper "+k,"Staff only");toast("Taken back · you can change it now");render(true);};
/* a paper changed after approval or return goes back to draft */
function qpReconcile(){
  if(S.role!=="teacher"||SYNC.snap.QP===undefined)return;
  const old=JSON.parse(SYNC.snap.QP);
  Object.keys(QP).forEach(k=>{const q=QPAPERS[k];if(!q||!["approved","returned"].includes(q.status))return;
    if(JSON.stringify(old[k])!==JSON.stringify(QP[k])){const was=q.status;q.status="draft";q.history.push(["Today "+now(),me().n,"Changed after "+(was==="approved"?"approval":"return")+", back to draft"]);}});
}

/* ---------- exam timetable: published (faculty, parents, students) ---------- */
function markSeen(id){const pub=EXAM_TT.filter(t=>t.status==="published"&&!(t.seen||{})[id]);if(!pub.length)return;setTimeout(()=>{pub.forEach(t=>{t.seen=t.seen||{};t.seen[id]=TODAY.short;});queueFlush();},0);}
PAGES.texamtt={name:"Exam timetable",icon:"cap",mod:"exams",title:"Exam timetable",sub:"Exam dates for your class and your subjects, once the principal approves the timetable.",
  view(){
    const u=me(),id=u.id,pub=EXAM_TT.filter(t=>t.status==="published");markSeen(id);
    if(!pub.length)return note("Nothing published yet","You will see your class and subject exam dates here after the principal approves the timetable.","blue");
    const rowsOf=t=>(typeof pubRows==="function"?pubRows(t):t.rows||[]).slice().sort((a,b)=>(toDate(a.date)-toDate(b.date))||(a.session==="FN"?-1:1)-(b.session==="FN"?-1:1)||a.cls.localeCompare(b.cls,undefined,{numeric:true}));
    const sess=r=>r.session==="FN"?"Forenoon":"Afternoon";
    const out=pub.map(t=>{
      const rows=rowsOf(t),parts=[];
      if(u.ct){const c=rows.filter(r=>r.cls===u.ct);
        parts.push(block("My class · "+cl(u.ct),c.length?table(["Date","Session","Paper","Subject teacher","Room"],c.map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${sess(r)}</td><td>${esc(r.sub)}</td><td>${esc(nameOf(teacherFor(r.cls,r.sub))||"—")}</td><td>${esc(r.room||"")}</td></tr>`),560):`<p class="sub">No papers for ${cl(u.ct)} in this exam.</p>`,"class in-charge"));}
      const my=rows.filter(r=>teacherFor(r.cls,r.sub)===id);
      if(my.length)parts.push(block("My subjects",table(["Date","Session","Class","Paper"],my.map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${sess(r)}</td><td>${cl(r.cls)}</td><td>${esc(r.sub)}</td></tr>`),480),"papers you teach"));
      const inv=rows.filter(r=>r.invig===id);
      if(inv.length)parts.push(block("My invigilation",table(["Date","Session","Class","Paper","Room"],inv.map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${sess(r)}</td><td>${cl(r.cls)}</td><td>${esc(r.sub)}</td><td>${esc(r.room||"")}</td></tr>`),520)));
      if(!parts.length)return "";
      return `<h2 class="ec-exh" style="margin:6px 0 0;font-size:18px">${esc(t.exam)} <span class="sub" style="font-size:13px;font-weight:400">· ${esc(t.from)} – ${esc(t.to)}</span></h2>`+parts.join("");}).join("");
    return out||note("No exams for you","None of the published exams has a paper for your class or your subjects.","blue");
  }};
function famExamTT(st){
  const pub=EXAM_TT.filter(t=>t.status==="published");markSeen(S.user.id);
  if(!pub.length)return note("Nothing published yet","You will see the exam timetable here when the school publishes it.","blue");
  return pub.map(t=>block(esc(t.exam)+" · "+cl(st.cls),table(["Date","Session","Paper","Room"],(t.rows||[]).filter(r=>r.cls===st.cls).sort((a,b)=>toDate(a.date)-toDate(b.date)).map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${r.session==="FN"?"Forenoon (FN)":"Afternoon (AN)"}</td><td>${esc(r.sub)}</td><td>${esc(r.room)}</td></tr>`),520))).join("");
}
PAGES.pexamtt={name:"Exam timetable",icon:"cap",mod:"exams",title:"Exam timetable",sub:"Dates and sessions of your child's exams.",view(){return kidsBar()+famExamTT(kid());}};
PAGES.sexamtt={name:"Exam timetable",icon:"cap",mod:"exams",title:"Exam timetable",sub:"Your exam dates and sessions.",view(){return famExamTT(S.user);}};

/* ---------- exam timetable in-charge ---------- */
PAGES.examtt={name:"Exam timetable",icon:"cap",mod:"exams",title:"Exam timetable (in-charge)",sub:"Build it, check one paper per class per day, send it to the principal. It is published after approval.",
  view(){
    const edit=EXAM_TT.find(t=>t.id===S.ui.ettEdit&&["draft","returned"].includes(t.status));
    if(edit)return ettEditor(edit);
    return `${card(`<form data-form="ettNew" class="formgrid"><div class="field"><label for="x1">Exam</label><input id="x1" name="exam" required placeholder="e.g. Unit Test 3"></div><div class="field"><label for="x2">From</label><input id="x2" name="from" type="date" required></div><div class="field"><label for="x3">To</label><input id="x3" name="to" type="date" required></div><div class="field"><button class="btn primary">Start a new timetable</button></div></form>`,"sheet")}
      ${EXAM_TT.map(t=>card(`<div class="row c" style="justify-content:space-between"><div><b>${esc(t.exam)}</b> ${pill(...ETT_STATUS[t.status])} <span class="sub">${t.from} – ${t.to} · ${(t.rows||[]).length} papers</span>${t.status==="published"?"<br>"+ettSeen(t):""}</div>
        <div class="row">${["draft","returned"].includes(t.status)?`<button class="btn sm primary" data-act="ettEdit" data-id="${t.id}">Edit</button>`:""}<button class="btn sm" data-act="ettView" data-id="${t.id}">${S.ui.ettOpen===t.id?"Hide":"Show"} papers</button></div></div>
        ${t.comments?note("Principal's comments",esc(t.comments),"amber"):""}${S.ui.ettOpen===t.id?ettTable(t):""}`)).join("")}
      ${flow([["Draft","by the in-charge"],["Sent","to the principal"],["Approved","or returned"],["Published","to all faculty and students"]],1,"purple")}`;
  }};
function ettClashes(rows){const seen={},bad=[];rows.forEach(r=>{const k=r.cls+"|"+r.date;if(seen[k])bad.push(k);seen[k]=1;});return bad;}
function ettEditor(t){
  const c=tab("ettc","10-A"),bad=ettClashes(t.rows||[]);
  return `<div class="row"><button class="btn" data-act="ettEdit" data-id="">← All timetables</button><b style="font-size:17px">${esc(t.exam)}</b> ${pill(...ETT_STATUS[t.status])}</div>
    ${t.comments?note("Principal's comments",esc(t.comments),"amber"):""}
    ${card(`<div class="row">${selectUI("ettc","Class",CLASSES.filter(x=>!x.startsWith("UKG")),c)}</div>
      <form data-form="ettAdd" class="formgrid"><input type="hidden" name="cls" value="${c}">
      <div class="field"><label for="y1">Date</label><input id="y1" name="date" type="date" required></div>
      <div class="field"><label for="y2">Paper</label><select id="y2" name="sub">${opts(SUBJECTS[c])}</select></div>
      <div class="field"><label for="y3">Session</label><select id="y3" name="session">${opts([["FN","Forenoon (FN)"],["AN","Afternoon (AN)"]])}</select></div>
      <div class="field"><label for="y4">Room</label><input id="y4" name="room" value="${ROOM[c]||""}"></div>
      <div class="field"><label for="y5">Invigilator</label><select id="y5" name="invig">${opts(TEACHERS.map(x=>[x.id,x.n]))}</select></div>
      <div class="field"><button class="btn primary">Add paper</button></div></form>`,"sheet")}
    ${bad.length?note("One paper per class per day",bad.map(k=>k.replace("|"," on ")).join(", ")+" has two papers. Fix this before sending.","red"):""}
    ${table(["Date","Session","Class","Paper","Room","Invigilator",""],(t.rows||[]).map((r,i)=>({r,i})).sort((a,b)=>(toDate(a.r.date)-toDate(b.r.date))||a.r.cls.localeCompare(b.r.cls,undefined,{numeric:true})).map(({r,i})=>`<tr><td>${esc(r.date)}</td><td>${r.session}</td><td>${r.cls}</td><td>${esc(r.sub)}</td><td>${esc(r.room)}</td><td>${esc(nameOf(r.invig))}</td><td><button class="btn sm" data-act="ettDel" data-id="${t.id}" data-i="${i}" aria-label="Remove">✕</button></td></tr>`),820)}
    <div class="row"><button class="btn primary" data-act="ettSend" data-id="${t.id}"${bad.length||!(t.rows||[]).length?" disabled":""}>Send to principal</button></div>`;
}
FORM.ettNew=d=>{if(!d.exam||!d.from||!d.to){toast("Enter the exam and dates");return;}const t={id:nid("ETT"),exam:d.exam,from:isoShort(d.from),to:isoShort(d.to),status:"draft",by:me().id,at:TODAY.short,comments:"",history:[],rows:[],seen:{}};EXAM_TT.push(t);S.ui.ettEdit=t.id;audit("Started exam timetable "+d.exam,"Staff only");render(true);};
ACT.ettEdit=d=>{S.ui.ettEdit=d.id||null;render(true);};
FORM.ettAdd=d=>{
  const t=EXAM_TT.find(x=>x.id===S.ui.ettEdit);if(!t||!d.date){toast("Choose a date");return;}
  const date=isoShort(d.date);
  if(t.rows.some(r=>r.cls===d.cls&&r.date===date)){toast(`${cl(d.cls)} already has a paper on ${date}. One paper per class per day.`);return;}
  t.rows.push({cls:d.cls,date,sub:d.sub,session:d.session,room:d.room||ROOM[d.cls]||"",invig:d.invig});toast("Paper added");render(true);
};
ACT.ettDel=d=>{const t=EXAM_TT.find(x=>x.id===d.id);t.rows.splice(+d.i,1);render(true);};
ACT.ettSend=d=>{const t=EXAM_TT.find(x=>x.id===d.id);if(ettClashes(t.rows).length){toast("Fix the clashes first");return;}t.status="sent";t.at="Today "+now();t.history.push(["Today "+now(),me().n,"Sent to the principal"]);S.ui.ettEdit=null;audit("Sent exam timetable "+t.exam,"Staff only");toast("Sent · the principal is emailed");render(true);};

/* ---------- my observation ---------- */
PAGES.tobs={name:"My observation",icon:"user",mod:"staff",title:"My observation",sub:"Your classroom observation results. Only you, the principal and the director see them.",
  view(){
    const l=OBSERVATIONS.filter(o=>o.faculty===me().id&&o.status==="submitted");
    if(!l.length)return note("No observations yet","When an observer scores your class, your score appears here.","blue");
    l.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    return `${l.map(o=>card(`<div class="row c" style="justify-content:space-between"><div><b>${isoLong(o.date)}</b> <span class="sub">${o.cls?cl(o.cls)+" · ":""}${o.period?"period "+o.period+" · ":""}observer ${esc(nameOf(o.observer))}</span></div>${o.ack?pill("Acknowledged","ok"):`<button class="btn sm primary" data-act="obsAck" data-id="${o.id}">Acknowledge</button>`}</div>${obsCard(o)}`)).join("")}`;
  }};
ACT.obsAck=d=>{const o=OBSERVATIONS.find(x=>x.id===d.id);if(!o||o.faculty!==me().id)return;o.ack=true;if(typeof queueFlush==="function")queueFlush();toast("Acknowledged");render(true);};

/* ---------- observer (an extra duty): choose a staff member, score them, send it to the principal ---------- */
const obsToday=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const OBS_SCORES=[["","Choose a score"],["5","5 · Excellent"],["4","4 · Good"],["3","3 · Satisfactory"],["2","2 · Needs improvement"],["1","1 · Poor"]];
PAGES.tobserve={name:"Observation",icon:"user",mod:"staff",title:"Observation",sub:"Choose a staff member, score six areas from 1 to 5 and submit. It goes to the principal, and the staff member sees their own score.",
  view(){
    const mine=OBSERVATIONS.filter(o=>o.observer===me().id&&o.status==="submitted").sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const staff=TEACHERS.filter(t=>t.id!==me().id&&!t.left).sort((a,b)=>a.n.localeCompare(b.n));
    const f=S.ui.obF&&staff.some(t=>t.id===S.ui.obF)?S.ui.obF:"",ft=f&&TEACHERS.find(t=>t.id===f);
    const cls=ft?((ft.sec&&ft.sec.length?ft.sec:CLASSES).slice()):CLASSES;
    return card(`<form data-form="obsSubmit" class="formgrid">
        <div class="field"><label for="ob-f">Staff</label><select id="ob-f" name="faculty" data-set="obF" required>${opts([["","Choose a staff member"],...staff.map(t=>[t.id,t.n+" · "+((t.subs||[]).join(", ")||t.id)])],f)}</select></div>
        <div class="field"><label for="ob-d">Date</label><input id="ob-d" type="date" name="date" required value="${obsToday()}" max="${obsToday()}"></div>
        <div class="field"><label for="ob-c">Class</label><select id="ob-c" name="cls">${opts([["","—"],...cls.map(c=>[c,cl(c)])])}</select></div>
        <div class="field"><label for="ob-p">Period</label><select id="ob-p" name="period">${opts([["","—"],...PIDS.map(p=>[p,p])])}</select></div>
        ${OBS_AREAS.map(([k,l])=>`<div class="field"><label for="ob-${k}">${l}</label><select id="ob-${k}" name="${k}" required>${opts(OBS_SCORES,"")}</select></div>`).join("")}
        <div class="field full"><label for="ob-r">Remarks</label><textarea id="ob-r" name="remarks" rows="3" maxlength="800" required placeholder="What went well, and what to improve"></textarea></div>
        <div class="field full"><button class="btn primary">Submit to the principal</button></div></form>`,"sheet")
      +block("Submitted by you",mine.length?table(["Date","Staff","Class · period","#Average",""],mine.map(o=>`<tr><td>${isoShort(o.date)}</td><td><b>${esc(nameOf(o.faculty))}</b></td><td>${o.cls?cl(o.cls):"—"}${o.period?" · "+o.period:""}</td><td class="num">${obsAvg(o)}</td><td><button class="btn sm" data-act="obsView" data-id="${o.id}">View</button></td></tr>`),600):`<p class="sub">Nothing submitted yet.</p>`);
  }};
FORM.obsSubmit=d=>{if(!duty("obs"))return;const t=TEACHERS.find(x=>x.id===d.faculty);if(!t){toast("Choose the staff member");return;}if(t.id===me().id){toast("You can't observe yourself");return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")){toast("Choose the date");return;}
  const sc={};for(const [k,l] of OBS_AREAS){const v=parseInt(d[k],10);if(!(v>=1&&v<=5)){toast("Give a score for "+l);return;}sc[k]=v;}
  const remarks=String(d.remarks||"").trim();if(!remarks){toast("Add remarks");return;}
  const o={id:"OB-"+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,5).toUpperCase(),faculty:t.id,observer:me().id,cls:d.cls||"",period:d.period||"",date:d.date,status:"submitted",scores:sc,remarks:remarks.slice(0,800),ack:false,at:new Date().toISOString()};
  OBSERVATIONS.push(o);message("Principal","Observation of "+t.n+" by "+me().n+" · average "+obsAvg(o)+" / 5","App","obs");message(t.n,"Your classroom observation score is ready","App","obs");
  audit("Submitted observation of "+t.n,"Staff only");S.ui.obF="";toast("Submitted · the principal and "+t.n+" can see it");render(true);if(typeof queueFlush==="function")queueFlush();};

/* ---------- other works (faculty) ---------- */
PAGES.tworks={name:"Other works",icon:"clip",mod:"staff",title:"Other works",sub:"Work given by the principal. Upload your report; it goes to the principal.",
  view(){
    const l=OTHER_WORKS.filter(w=>w.to===me().id);
    if(!l.length)return note("No other works","Work the principal gives you appears here.","blue");
    return l.map(w=>card(`<div class="row c" style="justify-content:space-between"><div><b>${esc(w.title)}</b> ${pill(...(OW_STATUS[w.status]||[w.status]))} ${owOverdue(w)?pill("Overdue","bad"):""}<div class="sub">${esc(w.details)} · allotted ${esc(w.allotted)} · due ${esc(isoShort(w.due))}</div>${w.attach?`<div class="sub">📎 ${fileLink(w.attach)}</div>`:""}</div></div>
      ${w.comments?note("Principal's comments",esc(w.comments),w.status==="closed"?"green":"amber"):""}
      ${w.report?`<p class="sub">Report: ${fileLink(w.report.file?{id:w.report.file,name:w.report.name}:null,w.report.name)} · ${esc(w.report.notes)} · ${esc(w.report.at)}</p>`:""}
      ${["in progress","returned","allotted"].includes(w.status)?`<form data-form="owReport" class="formgrid"><input type="hidden" name="id" value="${w.id}"><div class="field"><label for="r-${w.id}">Report file</label><input id="r-${w.id}" type="file" name="file" required></div><div class="field full"><label for="n-${w.id}">Notes</label><input id="n-${w.id}" name="notes"></div><div class="field"><button class="btn primary">Upload and forward to principal</button></div></form>`:""}`)).join("");
  }};
FORM.owReport=async(d,f)=>{
  const w=OTHER_WORKS.find(x=>x.id===d.id),fe=f.querySelector("input[type=file]");
  if(!fe||!fe.files||!fe.files[0]){toast("Choose the report file");return;}
  let r;try{r=await uploadFile(fe.files[0]);}catch(e){toast(e.message);return;}
  w.report={name:r.name,size:r.size,notes:d.notes||"",at:TODAY.short+" "+now(),file:r.id};w.status="submitted";
  message("Principal",`${me().n} submitted the report for "${w.title}"`,"App","work");toast("Report forwarded to the principal");render(true);queueFlush();
};

/* ---------- circulars (faculty) ---------- */
const FAC_AUD=["All faculty","All staff","Everyone","Faculty and parents"];
PAGES.tcirc={name:"Circulars",icon:"bell",mod:"core",title:"Circulars",sub:"Circulars from the principal and office. Mark each one as read.",
  view(){
    const l=NOTICES.filter(n=>FAC_AUD.includes(n.aud));
    const read=n=>!!(READ_BY[n.id]||{})[me().id];
    return l.length?l.map(n=>card(`<div class="row c" style="justify-content:space-between"><div style="min-width:0"><span class="tag">${esc(n.tag||"Circular")}</span> <b>${esc(n.title)}</b><p style="margin:6px 0">${esc(n.body)}</p>${n.attach?`<div class="sub">📎 ${fileLink(n.attach)}</div>`:""}<span class="sub">${esc(n.date)} · ${esc(n.by)} · to ${esc(n.aud)}</span></div>
      ${read(n)?pill("Read","ok"):`<button class="btn sm primary" data-act="circRead" data-id="${n.id}">Mark read</button>`}</div>`)).join(""):note("No circulars","Circulars for faculty appear here.","blue");
  }};
ACT.circRead=d=>{READ_BY[d.id]=READ_BY[d.id]||{};READ_BY[d.id][me().id]=true;render(true);};

/* ---------- class in-charge: fee reminders ---------- */
PAGES.tfees={name:"Fee reminders",icon:"money",mod:"fees",title:"Fee reminders",sub:"Dues of your own class. Remind one parent or all of them.",
  view(){
    const c=me().ct;if(!c)return note("For class in-charges","Only a class in-charge sees fee reminders.","blue");
    const list=STUDENTS.filter(s=>s.cls===c).map(s=>{const t3=Math.max(0,termBill(s,"T3")-termPaid(s,"T3")),arr=arrearsTotal(s);return{s,t3,arr,lr:FEE_REMIND_LOG.find(r=>r.sid===s.id)};}).filter(x=>x.t3||x.arr).sort((a,b)=>b.arr-a.arr||a.s.name.localeCompare(b.s.name));
    const ch=tab("frch","App + SMS");
    return `<div class="grid g3">${stat("Students with dues",list.length,cl(c))}${stat("Term 3 due",inr(sum(list.map(x=>x.t3))),"by 10 Dec")}${stat("Arrears",inr(sum(list.map(x=>x.arr))),"earlier terms and last year",{tone:"red"})}</div>
      <div class="row">${selectUI("frch","Send by",["App","App + SMS","App + WhatsApp","App + SMS + WhatsApp"],"App + SMS")}<button class="btn primary" data-act="ctRemind" data-all="1"${list.length?"":" disabled"}>Remind all (${list.length})</button></div>
      ${table(["Student","Term","#Amount","#Arrears","Last reminder",""],list.map(x=>`<tr><td><b>${esc(x.s.name)}</b><div class="sub">${esc(x.s.father)} · ${x.s.phone}</div></td><td>${x.t3?"Term 3":"—"}</td><td class="num">${x.t3?inr(x.t3):"—"}</td><td class="num"${x.arr?' style="color:var(--red)"':""}>${x.arr?inr(x.arr):"—"}</td><td class="sub">${x.lr?esc(x.lr.at)+" · "+esc(x.lr.ch):"—"}</td><td><button class="btn sm" data-act="ctRemind" data-sid="${x.s.id}">Remind</button></td></tr>`),820)}
      ${block("Reminder log",table(["When","Student","#Amount","Channel","By"],FEE_REMIND_LOG.filter(r=>(sById(r.sid)||{}).cls===c).map(r=>`<tr><td>${esc(r.at)}</td><td>${esc(sname(r.sid))}</td><td class="num">${inr(r.amount)}</td><td class="sub">${esc(r.ch)}</td><td>${esc(nameOf(r.by))}</td></tr>`),620))}`;
    void ch;
  }};
ACT.ctRemind=d=>{
  const c=me().ct,ch=tab("frch","App + SMS");
  const l=d.all?STUDENTS.filter(s=>s.cls===c&&(arrearsTotal(s)||termBill(s,"T3")>termPaid(s,"T3"))):[sById(d.sid)];
  l.forEach(s=>{const amt=arrearsTotal(s)+Math.max(0,termBill(s,"T3")-termPaid(s,"T3"));FEE_REMIND_LOG.unshift({id:nid("FR"),sid:s.id,by:me().id,at:"Today "+now(),ch,amount:amt});});
  message(d.all?l.length+" parents of "+c:l[0].father,"Fee reminder from the class in-charge",ch,"feedue");REMINDERS.sent+=l.length;
  audit(`Fee reminder to ${l.length} parent(s) of ${c}`,"Staff only");toast(`Reminder sent to ${l.length} parent${l.length>1?"s":""} by ${ch}`);render(true);
};

/* ---------- class in-charge: class circular ---------- */
PAGES.tccirc={name:"Class circular",icon:"bell",mod:"parents",title:"Class circular",sub:"Send a circular to the parents of your own class only.",
  view(){
    const c=me().ct;if(!c)return note("For class in-charges","Only a class in-charge sends class circulars.","blue");
    const l=NOTICES.filter(n=>n.kind==="class"&&n.aud===cl(c));
    return `${card(`<form data-form="ccSend" class="formgrid"><div class="field full"><label for="cc1">Title</label><input id="cc1" name="title" required></div><div class="field full"><label for="cc2">Message</label><textarea id="cc2" name="body" rows="3" required></textarea></div>
      <div class="field full"><span class="flabel">Channels</span><div class="checks">${["App","SMS","WhatsApp"].map((x,i)=>`<label><input type="checkbox" name="ch_${x}"${i<1?" checked":""}> ${x}</label>`).join("")}</div></div><div class="field"><button class="btn primary">Send to parents of ${cl(c)}</button></div></form>`,"sheet")}
      ${block("Sent",table(["Circular","Sent","Read by"],l.map(n=>`<tr><td class="wrap"><b>${esc(n.title)}</b><div class="sub">${esc(n.body)}</div></td><td>${esc(n.date)}</td><td style="min-width:140px"><div class="meter"><i style="width:${pct(readCount(n),n.total)}%"></i></div><span class="sub">${readCount(n)} of ${n.total} families</span></td></tr>`),620))}`;
  }};
FORM.ccSend=d=>{const c=me().ct;if(!d.title||!d.body){toast("Enter a title and message");return;}const ch=["App","SMS","WhatsApp"].filter(x=>d["ch_"+x]);if(!ch.length){toast("Choose a channel");return;}
  NOTICES.unshift({id:nid("N"),title:d.title,body:d.body,tag:"Class circular",aud:cl(c),kind:"class",ch,date:"Today, "+now(),by:me().n,read:0,total:new Set(STUDENTS.filter(s=>s.cls===c).map(s=>s.fam)).size});
  message("Parents of "+cl(c),d.title,ch.join(" + "),"notice");audit("Sent class circular to "+c,"Open");toast("Sent to the parents of "+cl(c));render(true);};

/* ---------- parent meetings: confirmed with at least 3 bookings ---------- */
const ptmBooked=tid=>PTM.slots.filter(s=>PTM.booked[tid+"|"+s]).length;
const ptmMeet=tid=>PTM_MEET[tid]||(PTM_MEET[tid]={status:"draft",invited:0,at:""});
{
  const old=PAGES.tptm.view;
  PAGES.tptm.view=function(){
    if(!me().ct)return old.call(this);
    const m=ptmMeet(me().id),n=ptmBooked(me().id),ok=n>=PTM_MIN;
    return `<div class="grid g3">${stat("Booked",n+" of "+PTM.slots.length,"minimum "+PTM_MIN+" to confirm",{bar:pct(n,PTM_MIN)})}${stat("Status",m.status==="confirmed"?"Confirmed":"Not confirmed",m.at||"")}${stat("Invitations sent",m.invited)}</div>
      <div class="row"><button class="btn" data-act="ptmInvite">Invite parents of ${cl(me().ct)}</button>${m.status==="confirmed"?"":`<button class="btn primary" data-act="ptmConfirm"${ok?"":" disabled"}>Confirm meeting</button>`}</div>
      ${ok||m.status==="confirmed"?"":note("Waiting for bookings",`The meeting can be confirmed when at least ${PTM_MIN} parents have booked. ${PTM_MIN-n} more needed.`,"amber")}
      ${old.call(this)}`;
  };
}
ACT.ptmInvite=()=>{const m=ptmMeet(me().id);m.invited++;message("Parents of "+cl(me().ct),"Please book a parent-teacher meeting slot for "+PTM.date,"App + SMS","ptm");toast("Invitation sent to the parents of "+cl(me().ct));render(true);};
ACT.ptmConfirm=()=>{const n=ptmBooked(me().id);if(n<PTM_MIN){toast(`At least ${PTM_MIN} parents must book first`);return;}const m=ptmMeet(me().id);m.status="confirmed";m.at="Confirmed "+TODAY.short;message("Booked parents of "+cl(me().ct),"The parent-teacher meeting on "+PTM.date+" is confirmed","App + SMS","ptm");toast("Meeting confirmed");render(true);};
{
  const old=PAGES.pptm.view;
  PAGES.pptm.view=function(){
    const st=kid(),t=STAFF.find(x=>x.ct===st.cls);if(!t)return old.call(this);
    const n=ptmBooked(t.id),m=PTM_MEET[t.id]||{status:"draft"};
    const h=old.call(this),i=h.indexOf('<div class="note');
    const box=note(m.status==="confirmed"?"Meeting confirmed":"Not confirmed yet",`${n} of ${PTM_MIN} minimum parents booked.${m.status==="confirmed"?"":" The class in-charge confirms the meeting when "+PTM_MIN+" or more parents book."}`,m.status==="confirmed"?"green":"amber");
    return i<0?box+h:h.slice(0,i)+box+h.slice(i);
  };
}

/* ---------- work handover (timetable in-charge) ---------- */
{
  const old=PAGES.substitution.view;
  PAGES.substitution.name="Substitution and handover";
  PAGES.substitution.view=function(){
    const t=tab("subtab","cover");
    const tabs=subtabs("subtab",[["cover","Today's cover"],["handover","Work handover"]]);
    if(t==="cover")return tabs+old.call(this);
    const pairs=CLASSES.flatMap(c=>SUBJECTS[c].map(s=>[c+"|"+s,cl(c)+" · "+s+" · "+(teacherFor(c,s)?nameOf(teacherFor(c,s)):"not allotted")]));
    if(!pairs.length)return tabs+note("No classes yet","Work can be handed over once classes and subjects are set up.","blue");
    const k=S.ui.whk||pairs[0][0],[c,s]=k.split("|"),from=teacherFor(c,s),y=sylInfo(c,s);
    const hw=HOMEWORK.filter(h=>h.cls===c&&h.sub===s)[0];
    const pend=STUDENTS.filter(x=>x.cls===c&&MARKS[x.id]&&MARKS[x.id].UT2&&MARKS[x.id].UT2[s]==null).length;
    return tabs+`<div class="grid split">${card(`<form data-form="whNew" class="formgrid"><input type="hidden" name="k" value="${esc(k)}">
        <div class="field full"><label for="wh0">Class and subject</label><select id="wh0" data-set="whk">${opts(pairs,k)}</select></div>
        <div class="field"><label>From</label><input value="${esc(nameOf(from))}" readonly tabindex="-1"></div>
        <div class="field"><label for="wh1">To</label><select id="wh1" name="to">${opts(TEACHERS.filter(x=>x.id!==from).map(x=>[x.id,x.n+(x.subs.includes(s)?" · teaches "+s:"")]))}</select></div>
        <div class="field full"><label for="wh2">Reason</label><input id="wh2" name="reason" required placeholder="e.g. on leave till 9 Dec"></div>
        <div class="field"><label for="wh3">Syllabus done</label><input id="wh3" name="syl" value="${y.done} of ${y.total} chapters"></div>
        <div class="field"><label for="wh4">Last lesson</label><input id="wh4" name="last" required></div>
        <div class="field"><label for="wh5">Homework</label><input id="wh5" name="hw" value="${esc(hw?hw.text||hw.title||"":"")}"></div>
        <div class="field"><label for="wh6">Pending marks</label><input id="wh6" name="marks" value="${pend?"UT-2: "+pend+" students not entered":"All entered"}"></div>
        <div class="field full"><label for="wh7">Notes</label><textarea id="wh7" name="notes" rows="2"></textarea></div>
        <div class="field"><button class="btn primary">Send to principal</button></div></form>`,"sheet")}
      ${note("How it works","The previous work is packed and sent to the principal. After approval it is forwarded to the new faculty, the class is moved to them, and their day schedule updates.","purple")}</div>
      ${block("Handovers",table(["Class · subject","From","To","Raised","Status"],WORK_HANDOVERS.map(w=>`<tr><td><b>${cl(w.cls)} · ${esc(w.sub)}</b><div class="sub">${esc(w.reason)}</div></td><td>${esc(nameOf(w.from))}</td><td>${esc(nameOf(w.to))}</td><td>${esc(w.raised)}</td><td>${pill(w.status==="pending"?"With principal":w.status==="approved"?"Approved":"Rejected",w.status==="pending"?"info":w.status==="approved"?"ok":"bad")}</td></tr>`),760))}`;
  };
}
FORM.whNew=d=>{const [c,s]=d.k.split("|");if(!d.reason||!d.last){toast("Enter the reason and last lesson");return;}
  WORK_HANDOVERS.unshift({id:nid("WH"),cls:c,sub:s,from:teacherFor(c,s),to:d.to,reason:d.reason,raised:"Today "+now(),by:me().id,status:"pending",pack:{syl:d.syl,last:d.last,hw:d.hw,marks:d.marks,notes:d.notes||""}});
  audit(`Work handover ${c} ${s} sent to principal`,"Staff only");toast("Sent to the principal for approval");render(true);};

/* ---------- parent fees: terms, arrears and reminders ---------- */
{
  const old=PAGES.pfees.view;
  PAGES.pfees.view=function(){
    const k=kids(),h=old.call(this);
    const rows=k.flatMap(c=>[...TERMS.map(t=>{const b=termBill(c,t.id),p=termPaid(c,t.id);return `<tr><td>${esc(c.first)} · ${c.cls}</td><td>${t.name}</td><td class="num">${inr(b)}</td><td class="num">${inr(p)}</td><td class="num"${b-p>0&&t.past?' style="color:var(--red)"':""}>${b-p>0?inr(b-p):"Paid"}</td></tr>`;}),
      ...(prevDue(c)?[`<tr><td>${esc(c.first)} · ${c.cls}</td><td>Previous year (2025-26)</td><td class="num">${inr(PREV_DUES[c.id].amount)}</td><td class="num">${inr(PREV_DUES[c.id].amount-prevDue(c))}</td><td class="num" style="color:var(--red)">${inr(prevDue(c))}</td></tr>`]:[])]);
    const rem=FEE_REMIND_LOG.filter(r=>k.some(c=>c.id===r.sid));
    const prev=sum(k.map(prevDue));
    return h+block("Term 1, Term 2, Term 3 and arrears",table(["Child","For","#Billed","#Paid","#Balance"],rows,620))
      +(prev?note("Previous year dues",`${inr(prev)} from 2025-26 is pending. Pay it at the office counter.`,"red"):"")
      +block("Reminders from the school",rem.length?table(["When","Child","#Amount","Channel","From"],rem.map(r=>`<tr><td>${esc(r.at)}</td><td>${esc((sById(r.sid)||{}).first)}</td><td class="num">${inr(r.amount)}</td><td class="sub">${esc(r.ch)}</td><td>${esc(nameOf(r.by))}</td></tr>`),620):`<p class="sub">No reminders.</p>`);
  };
}

/* ---------- parent and student attendance: FN and AN today ---------- */
function fnAnLine(st){
  const f=TODAY_REG[st.cls],a=TODAY_REG_AN[st.cls];
  const one=(r,l)=>!r.marked?`${l}: not marked yet`:`${l}: ${({P:"present",A:"absent",L:"late"})[r.marks[st.id]]||"—"}`;
  const half=f.marked&&a.marked&&((f.marks[st.id]==="A")!==(a.marks[st.id]==="A"));
  return note("Today · "+esc(st.first),`${one(f,"Forenoon (FN)")} · ${one(a,"Afternoon (AN)")}${half?" · counted as a half-day":""}`,half?"amber":"green");
}
{
  const old=PAGES.patt.view;PAGES.patt.view=function(){const h=old.call(this),bar=kidsBar();return bar+fnAnLine(kid())+h.slice(bar.length);};
  if(PAGES.shome){const o2=PAGES.shome.view;PAGES.shome.view=function(){return fnAnLine(S.user)+o2.call(this);};}
}
