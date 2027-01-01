/* v27 · Exam work: its own login (Exam work tab) for the whole school.
   Dashboard · Exam timetable (create, modify, delete, publish, fill a draft automatically)
   Hall allocation (halls, seats with classes mixed, invigilators, seating chart, hall tickets)
   Result publish (lock marks, publish or withdraw, tell parents) · Exam circulars to parents. */
(function(){
const EC=()=>roleKey()==="exam"||S.role==="principal";
const EXCL=()=>CLASSES.filter(c=>!c.startsWith("UKG"));
const EXF=(e,c)=>typeof examForCls!=="function"||examForCls(e,c);
/* exam timetables are made for whole classes: "Class 10" means every section of class 10 */
const gOf=c=>String(c).split("-")[0];
const EGRADES=()=>[...new Set(EXCL().map(gOf))];
const secsOf=g=>EXCL().filter(c=>gOf(c)===g);
/* sections of a class that write a timetable: only its board's sections when the timetable is for one board */
const secsT=(t,g)=>secsOf(g).filter(c=>!t||!t.board||boardOf(c)===t.board);
const BDN={CBSE:"CBSE",Matric:"State Board"};
const boardSeg=v=>`<div class="seg">${[["","All boards"],["CBSE","CBSE"],["Matric","State Board"]].map(([x,l])=>`<label class="segbtn${(v||"")===x?" on":""}"><input type="radio" name="board" value="${x}"${(v||"")===x?" checked":""} class="vh"> ${l}</label>`).join("")}</div>`;
const gradeChecks=(pre,on)=>`<div class="checks ec-cls"><label class="ec-all"><input type="checkbox" data-allbox="${pre}"${!on||EGRADES().every(g=>on.includes(g))?" checked":""}> <b>All classes</b></label>${EGRADES().map(g=>`<label><input type="checkbox" name="${pre}${g}"${!on||on.includes(g)?" checked":""}> Class ${g}</label>`).join("")}</div>`;
const gradesFrom=(d,pre)=>EGRADES().filter(g=>d[pre+g]);
/* the classes come from the exam (chosen on the Exams page); the timetable screens only show them */
const exGrades=ex=>ex&&ex.grades&&ex.grades.length?EGRADES().filter(g=>ex.grades.includes(g)):EGRADES();
const gradesTxt=gs=>gs.length===EGRADES().length?"All classes":"Class "+gs.join(", ");
const ttGrades=t=>{const ex=t.examId?EXAMS.find(e=>e.id===t.examId):null;if(ex)return exGrades(ex);if(t.grades&&t.grades.length)return t.grades.slice();
  const inRows=[...new Set((t.rows||[]).map(r=>gOf(r.cls)))];return inRows.length?EGRADES().filter(g=>inRows.includes(g)):EGRADES();};
const clsFromExam=(gs,bd)=>`<div class="ec-clsro"><b>${esc((bd!==undefined?(BDN[bd]||"All boards")+" · ":"")+gradesTxt(gs))}</b><span class="sub">From the exam · to change the board or classes, edit the exam on the Exams page</span></div>`;
/* phones get a short list, larger screens the full table */
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const byBoard=list=>{const m={};list.forEach(c=>{const b=boardOf(c)==="CBSE"?"CBSE":"State Board";(m[b]=m[b]||[]).push(c);});return Object.entries(m).map(([b,l])=>`<b>${b}:</b> ${l.map(esc).join(", ")}`).join(" · ");};
const newId=p=>p+"-"+Date.now().toString(36).toUpperCase()+Math.floor(Math.random()*36).toString(36).toUpperCase();
const byDate=(a,b)=>(toDate(a.date)-toDate(b.date))||(a.session==="FN"?-1:1)-(b.session==="FN"?-1:1)||a.cls.localeCompare(b.cls,undefined,{numeric:true});
const sessLabel=s=>s==="FN"?"Forenoon (FN)":"Afternoon (AN)";
const clashes=rows=>{const seen={},bad=[];(rows||[]).forEach(r=>{if(!r||!r.date)return;const k=r.cls+"|"+r.date;if(seen[k])bad.push(cl(r.cls)+" on "+r.date);seen[k]=1;});return bad;};
const sessionsOf=t=>[...new Map((t.rows||[]).slice().sort(byDate).map(r=>[r.date+"|"+r.session,{date:r.date,session:r.session}])).values()];
const allocKey=(t,s)=>t.id+"|"+s.date+"|"+s.session;
const stuOf=c=>STUDENTS.filter(s=>s.cls===c).sort((a,b)=>a.roll-b.roll);
const hallName=id=>(HALLS.find(h=>h.id===id)||{name:id}).name;
/* exams created on the Exams page: the timetable form picks one and fills its name, dates and classes */
const ttOfExam=e=>EXAM_TT.find(t=>t.examId===e.id||String(t.exam||"").trim().toLowerCase()===String(e.name||"").trim().toLowerCase());
const exIso=s=>{const d=toDate(s);return d?d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"):"";};
/* newest first; exams that still have no timetable come before the rest */
const examChoices=()=>{const L=EXAMS.map((e,i)=>({e,i,has:!!ttOfExam(e)}));return L.sort((a,b)=>(a.has-b.has)||(b.i-a.i)).map(x=>x.e);};
/* a Class 11 or 12 student writes only the papers of their group (Bio-Maths students skip Computer Sc. and so on);
   a paper that belongs to no group (a typed name) is shown to everyone */
const GSUBS=new Set(Object.values(typeof GROUP_SUBS!=="undefined"?GROUP_SUBS:{}).flat());
const writes=(st,sub)=>!st||!SENIOR(st.cls)||!st.group||typeof GROUP_SUBS==="undefined"||!GROUP_SUBS[st.group]||!GSUBS.has(sub)||GROUP_SUBS[st.group].includes(sub);
window.writesPaper=writes;
const STATUS={draft:["Draft","mute"],sent:["Sent by in-charge","info"],approved:["Approved","acc"],returned:["Returned","warn"],published:["Published","ok"]};

/* ================= dashboard ================= */
PAGES.ecdash={name:"Dashboard",icon:"home",mod:"core",title:"Exam work",sub:()=>`${TODAY.long} · exams for the whole school`,
  view(){
    const pub=EXAM_TT.filter(t=>t.status==="published"),drafts=EXAM_TT.filter(t=>t.status!=="published");
    const up=pub.flatMap(t=>pubRows(t).map(r=>({...r,exam:t.exam,t}))).filter(r=>{const d=daysFrom(r.date);return d!=null&&d>=0&&d<=21;}).sort(byDate);
    const noHall=pub.flatMap(t=>sessionsOf(t).filter(s=>daysFrom(s.date)>=0&&!HALL_ALLOC[allocKey(t,s)]).map(s=>({t,s})));
    const cur=EXAMS.find(e=>e.state==="Marks entry")||EXAMS[0];
    const all=EXCL().filter(c=>EXF(cur,c)).flatMap(c=>SUBJECTS[c].map(s=>c+"|"+s)),locked=all.filter(k=>(LOCK[cur.id]||{})[k]).length;
    const done=all.filter(k=>{const [c,s]=k.split("|");return stuOf(c).every(x=>!takes(x,s)||((MARKS[x.id]||{})[cur.id]||{})[s]!=null);}).length;
    const readyToPublish=EXAMS.filter(e=>!PUBLISHED[e.id]&&EXCL().filter(c=>EXF(e,c)).flatMap(c=>SUBJECTS[c].map(s=>c+"|"+s)).every(k=>(LOCK[e.id]||{})[k]));
    const todo=[
      ...drafts.map(t=>[`${esc(t.exam)} timetable is ${STATUS[t.status][0].toLowerCase()}`,"ectt","Open"]),
      ...(noHall.length?[[`${noHall.length} exam session${noHall.length>1?"s have":" has"} no hall allocation yet`,"echall","Allocate"]]:[]),
      ...(done<all.length?[[`${cur.name}: marks pending for ${all.length-done} class-subjects`,"ecresults","See"]]:[]),
      ...readyToPublish.map(e=>[`${esc(e.name)}: all marks locked, results not published`,"ecresults","Publish"])];
    return `<div class="grid g4">${stat("Exam timetables",EXAM_TT.length,pub.length+" published")}${stat("Papers in 3 weeks",up.length,up[0]?"next: "+up[0].date:"none coming up")}
      ${stat(cur.name+" marks",done+" / "+all.length,locked+" locked",{bar:pct(done,all.length)})}${stat("Results published",EXAMS.filter(e=>PUBLISHED[e.id]).length+" of "+EXAMS.length,EXAMS.filter(e=>PUBLISHED[e.id]).map(e=>e.name).join(", ")||"none")}</div>
      <div class="grid split">${block("To do",card(todo.length?`<div class="list">${todo.map(([t,p,b])=>`<div><span class="dot"></span><div class="grow">${t}</div><button class="btn sm" data-go="${p}">${b}</button></div>`).join("")}</div>`:`<p class="sub">Nothing waiting. All timetables are published and halls allocated.</p>`))}
        ${block("Quick actions",card(`<div class="ec-quick">${[["ectt","New exam timetable","cap"],["echall","Allocate halls","grid"],["ecresults","Publish results","chart"],["eccirc","Send exam circular","bell"]].map(([p,t,i])=>`<button class="btn" data-go="${p}">${svg(i)} ${t}</button>`).join("")}</div>`))}</div>
      ${block("Papers in the next 3 weeks",up.length?table(["Date","Session","Class","Paper","Room","Invigilator"],up.slice(0,40).map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${r.session}</td><td>${cl(r.cls)}</td><td>${esc(r.sub)} <span class="sub">${esc(r.exam)}</span></td><td>${esc(r.room)}</td><td>${esc(nameOf(r.invig))}</td></tr>`),720):`<p class="sub">No published papers in the next 3 weeks.</p>`)}`;
  }};

/* ================= exam timetable ================= */
PAGES.ectt={name:"Exam timetable",icon:"cap",mod:"exams",title:"Exam timetable",sub:"Create, change, delete and publish exam timetables for every class. Published timetables reach faculty, parents and students at once.",
  view(){
    const edit=EXAM_TT.find(t=>t.id===S.ui.ecEdit);
    if(edit)return ecEditor(edit);
    const list=EXAM_TT.slice().sort((a,b)=>(toDate(b.from)||0)-(toDate(a.from)||0));
    const ch=examChoices(),pick=ch.find(e=>!ttOfExam(e))||null,grs=pick&&pick.grades&&pick.grades.length?pick.grades:null;
    return `${card(`<form data-form="ecttNew" class="formgrid">
        <div class="field"><label for="e1">Exam</label><select id="e1" name="examId" data-ecexam>${ch.map(e=>`<option value="${esc(e.id)}"${pick&&pick.id===e.id?" selected":""}>${esc(e.name)}${e.board?" ("+BDN[e.board]+")":""}${e.from?" · "+esc(e.from)+(e.to?" – "+esc(e.to):""):""}${ttOfExam(e)?" (has a timetable)":""}</option>`).join("")}<option value=""${pick?"":" selected"}>Other exam (type a name)</option></select>
          <input id="e1n" name="exam" placeholder="e.g. Annual exam" aria-label="Exam name" style="margin-top:6px${pick?";display:none":""}"></div>
        <div class="field"><label for="e2">From</label><input id="e2" name="from" type="date" required value="${pick?exIso(pick.from):""}"></div>
        <div class="field"><label for="e3">To</label><input id="e3" name="to" type="date" required value="${pick?exIso(pick.to):""}"></div>
        <fieldset class="field ec-board"${pick?" hidden":""}><legend>Board</legend>${boardSeg(pick&&pick.board)}</fieldset>
        <div class="field"><label for="e4">Session</label><select id="e4" name="session">${opts([["FN","Forenoon (FN)"],["AN","Afternoon (AN)"]])}</select></div>
        <div class="field"><label for="e5">Subject order</label><select id="e5" name="order">${opts([["random","Different for each class (random)"],["same","Same order for every class"]])}</select></div>
        <div class="field full"><span class="flabel">${pick?"Board and classes":"Classes"} <span class="sub">· both sections of a class are included</span></span><div data-ecclsro${pick?"":" hidden"}>${clsFromExam(exGrades(pick),pick?pick.board||"":undefined)}</div><div data-ecclspick${pick?" hidden":""}>${gradeChecks("g_",grs)}</div></div>
        <div class="field full"><label class="ec-opt"><input type="checkbox" name="auto" checked><span><b>Fill a draft for me</b><small>One paper a day for every class from the first date. Sundays are skipped and invigilators are shared out. You can change it after.</small></span></label></div>
        <div class="field"><button class="btn primary">Create timetable</button></div></form>`,"sheet")}
      ${list.length?list.map(t=>{const open=S.ui.ettOpen===t.id,bad=clashes(t.rows);
        return card(`<div class="row c" style="justify-content:space-between"><div><b>${esc(t.exam)}</b> ${pill(...(STATUS[t.status]||["?","mute"]))}${t.board?" "+pill(BDN[t.board],"info"):""} <span class="sub">${esc(t.from)} – ${esc(t.to)} · ${(t.rows||[]).length} papers · ${new Set((t.rows||[]).map(r=>r.cls)).size} classes · by ${esc(nameOf(t.by))}</span>${ttState(t)}${t.status==="published"?"<br>"+ettSeen(t):""}${bad.length?`<br><span class="sub" style="color:var(--red)">${bad.length} clash${bad.length>1?"es":""}</span>`:""}</div>
          <div class="row"><button class="btn sm primary" data-act="ecEdit" data-id="${t.id}">Edit</button>
            ${pubBtns(t,bad,true)}
            <button class="btn sm" data-act="ettView" data-id="${t.id}">${open?"Hide":"Show"} papers</button><button class="btn sm" data-act="ecDel" data-id="${t.id}">Delete</button></div></div>
          ${t.comments?note("Comments",esc(t.comments),"amber"):""}${open?ettTable(t):""}`);}).join(""):note("No exam timetables","Create the first one above.","blue")}`;
  }};
function ecEditor(t){
  let c=tab("ecc","all");const bad=clashes(t.rows),cls=EXCL(),gs=EGRADES();if(c!=="all"&&!gs.includes(c))c=S.ui.ecc=gOf(c);
  const fc=c==="all"?gs[0]:c;
  const rows=(t.rows||[]).map((r,i)=>({r,i})).filter(x=>c==="all"||gOf(x.r.cls)===c).sort((a,b)=>byDate(a.r,b.r)||a.r.cls.localeCompare(b.r.cls,undefined,{numeric:true}));
  return `<div class="row"><button class="btn" data-act="ecEdit" data-id="">← All timetables</button><b style="font-size:17px">${esc(t.exam)}</b> ${pill(...STATUS[t.status])}${t.board?" "+pill(BDN[t.board]+" only","info"):""} <span class="sub">${esc(t.from)} – ${esc(t.to)}</span></div>
    ${t.status==="published"?note(ttChanged(t)?"Changes not published yet":"This timetable is published",(NEEDS_OK()?"Faculty, parents and students still see the published version. Your changes reach them after the principal approves them: press <b>Send changes to the principal</b>.":"Faculty, parents and students still see the published version until you press <b>Publish changes</b>.")+" Tell parents about a change with an exam circular. <button class='btn sm' data-act='ecTellChange' data-id='"+t.id+"'>Send a change circular</button>","amber"):""}
    ${card(`<form data-form="ecttAdd" class="formgrid">
      <div class="field"><label for="y0">Class</label><select id="y0" name="grade">${opts(gs.map(g=>[g,"Class "+g]),fc)}</select></div>
      <div class="field"><label for="y1">Date</label><input id="y1" name="date" type="date" required></div>
      <div class="field"><label for="y2">Paper</label><input id="y2" name="sub" list="ecSubs" required placeholder="Subject"><datalist id="ecSubs">${[...new Set(cls.flatMap(x=>SUBJECTS[x]))].sort().map(s=>`<option value="${esc(s)}">`).join("")}</datalist></div>
      <div class="field"><label for="y3">Session</label><select id="y3" name="session">${opts([["FN","Forenoon (FN)"],["AN","Afternoon (AN)"]])}</select></div>
      
      <div class="field"><button class="btn primary">Add paper</button></div>
      <p class="sub field full">The paper is added for every ${t.board?BDN[t.board]+" ":""}section of the class, each in its own room. Invigilators are chosen for you; change them with ✎.</p></form>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="ecAuto" data-id="${t.id}">Fill dates automatically…</button>${(t.rows||[]).length?`<button class="btn sm" data-act="ecShuffle" data-id="${t.id}" title="Keep the dates, give each class a new random subject order">Shuffle subjects</button>`:""}${(t.rows||[]).length?`<button class="btn sm" data-act="ecClear" data-id="${t.id}">Remove all papers</button>`:""}</div>`,"sheet")}
    ${bad.length?note("One paper per class per day",esc(bad.join(", "))+" has two papers. Fix this before publishing.","red"):""}
    <div class="row">${selectUI("ecc","Show",[["all","All classes"],...gs.map(g=>[g,"Class "+g])],"all")}<span class="sub">${rows.length} papers</span></div>
    ${mob(ttMobile(t,rows))}${desk(table(["Date","Session","Class","Paper","Room","Invigilator",""],rows.map(({r,i})=>`<tr><td><b>${esc(r.date)}</b></td><td>${r.session}</td><td>${cl(r.cls)}</td><td>${esc(r.sub)}</td><td>${esc(r.room)}</td><td>${esc(nameOf(r.invig))}</td>
      <td class="nowrap"><button class="btn sm" data-act="ecRow" data-id="${t.id}" data-i="${i}" aria-label="Change ${esc(r.sub)} for ${cl(r.cls)}">✎</button> <button class="btn sm" data-act="ecRowDel" data-id="${t.id}" data-i="${i}" aria-label="Remove ${esc(r.sub)} for Class ${gOf(r.cls)}" title="Removes this paper for every section of Class ${gOf(r.cls)}">✕</button></td></tr>`),860))}
    <div class="row">${pubBtns(t,bad,false)}<button class="btn" data-act="ecEdit" data-id="">Done</button></div>`;
}
function ttMobile(t,rows){
  const groups=[];rows.forEach(x=>{const k=x.r.date+"|"+x.r.session;let g=groups.find(y=>y.k===k);if(!g)groups.push(g={k,date:x.r.date,session:x.r.session,list:[]});g.list.push(x);});
  if(!groups.length)return `<p class="sub">No papers yet.</p>`;
  return groups.map(g=>`<div class="ec-mday"><div class="ec-mday-h"><b>${esc(g.date)}</b><span>${sessLabel(g.session)}</span></div>${g.list.map(({r,i})=>`<div class="ec-mrow"><div><p class="ec-l1"><b>${esc(r.cls)}</b> ${esc(r.sub)}</p><span>${esc(r.room)} · ${esc(nameOf(r.invig))}</span></div>
    <button class="btn sm" data-act="ecRow" data-id="${t.id}" data-i="${i}" aria-label="Change ${esc(r.sub)} for ${esc(r.cls)}">✎</button><button class="btn sm" data-act="ecRowDel" data-id="${t.id}" data-i="${i}" aria-label="Remove ${esc(r.sub)} for Class ${gOf(r.cls)}">✕</button></div>`).join("")}</div>`).join("");
}
/* one paper a day for each class, Sundays skipped, invigilator not the subject teacher and not busy in that session */
/* random subject order: try many orders for a class and keep the one where the fewest other classes
   write the same subject on the same day, so each day different classes write different subjects */
const shuffle=a=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
function bestOrder(subs,dates,usedOn){
  let best=subs,bs=1e9;
  for(let n=0;n<80;n++){const o=n===0&&!usedOn?subs:shuffle(subs);let s=0;o.forEach((sub,i)=>{const m=usedOn&&usedOn[dates[i]];if(m&&m.has(sub))s+=m.get(sub);});if(s<bs){bs=s;best=o;if(!s)break;}}
  return best;
}
const sameDayMap=(rows,skipCls)=>{const skip=[].concat(skipCls),u={};rows.forEach(r=>{if(skip.includes(r.cls))return;const m=u[r.date]=u[r.date]||new Map();m.set(r.sub,(m.get(r.sub)||0)+1);});return u;};
function pickInvig(busySet,c,s,state){for(let n=0;n<TEACHERS.length;n++){const x=TEACHERS[(state.rr+n)%TEACHERS.length];if(!busySet.has(x.id)&&teacherFor(c,s)!==x.id){state.rr=(state.rr+n+1)%TEACHERS.length;return x.id;}}return TEACHERS[0].id;}
function autoFill(t,{from,classes,session,gap,order}){
  const busy={},start=toDate(from)||toDate(t.from),st={rr:0};let added=0;
  (t.rows||[]).forEach(r=>{(busy[r.date+"|"+r.session]=busy[r.date+"|"+r.session]||new Set()).add(r.invig);});
  const grades=[...new Set(classes.map(gOf))];
  (order==="random"?shuffle(grades):grades).forEach(g=>{const secs=classes.filter(x=>gOf(x)===g),c=secs[0];
    const mine=t.rows.filter(r=>secs.includes(r.cls));
    const have=new Set(mine.map(r=>r.sub)),taken=new Set(mine.map(r=>r.date));
    const subs=SUBJECTS[c].filter(s=>!have.has(s)),d=new Date(start),dates=[];
    subs.forEach(()=>{while(d.getDay()===0||taken.has(d.getDate()+" "+MONTHS[d.getMonth()]))d.setDate(d.getDate()+1);const date=d.getDate()+" "+MONTHS[d.getMonth()];dates.push(date);taken.add(date);d.setDate(d.getDate()+1+(gap?1:0));});
    const ord=order==="random"?bestOrder(subs,dates,sameDayMap(t.rows,secs)):subs;
    ord.forEach((s,i)=>{const date=dates[i],k=date+"|"+session,b=busy[k]=busy[k]||new Set();
      secs.forEach(sc=>{if(t.rows.some(r=>r.cls===sc&&r.date===date))return;const inv=pickInvig(b,sc,s,st);b.add(inv);
        t.rows.push({cls:sc,date,sub:s,session,room:ROOM[sc]||"",invig:inv});added++;});});
  });
  const last=t.rows.map(r=>toDate(r.date)).sort((a,b)=>b-a)[0];if(last&&toDate(t.to)<last)t.to=last.getDate()+" "+MONTHS[last.getMonth()];
  return added;
}
/* keep every date, session and room; give each class a new random subject order */
ACT.ecShuffle=d=>{
  const t=EXAM_TT.find(x=>x.id===d.id);if(!t||!t.rows.length)return;
  const st={rr:Math.floor(Math.random()*TEACHERS.length)};
  shuffle([...new Set(t.rows.map(r=>gOf(r.cls)))]).forEach(g=>{
    const secs=[...new Set(t.rows.filter(r=>gOf(r.cls)===g).map(r=>r.cls))],c=secs[0];
    const lead=t.rows.filter(r=>r.cls===c).sort(byDate),subs=lead.map(r=>r.sub),dates=lead.map(r=>r.date);
    const ord=bestOrder(shuffle(subs),dates,sameDayMap(t.rows,secs)),subOn={};dates.forEach((dt,i)=>subOn[dt]=ord[i]);
    const mine=t.rows.filter(r=>secs.includes(r.cls)&&subOn[r.date]);
    mine.forEach(r=>{r.sub=subOn[r.date];if(teacherFor(r.cls,r.sub)===r.invig){const busyNow=new Set(t.rows.filter(x=>x!==r&&x.date===r.date&&x.session===r.session).map(x=>x.invig));r.invig=pickInvig(busyNow,r.cls,r.sub,st);}});
  });
  audit("Shuffled subject order in "+t.exam,"Staff only");
  const most=Math.max(1,...Object.values(t.rows.reduce((m,r)=>{const k=r.date+"|"+r.sub;m[k]=(m[k]||0)+1;return m;},{})));
  toast(most>1?`Shuffled · at most ${most} classes write the same subject on one day`:"Shuffled · no two classes write the same subject on the same day");
  render(true);
};
FORM.ecttNew=d=>{
  if(!EC())return;const ex=d.examId?EXAMS.find(e=>e.id===d.examId):null;if(ex)d.exam=ex.name;d.exam=String(d.exam||"").trim();
  if(!d.exam||!d.from||!d.to){toast(ex?"Enter the dates":"Choose an exam, or type a name, and enter the dates");return;}
  if(ex&&ttOfExam(ex)&&!confirmTwice(ex))return;
  if(new Date(d.to)<new Date(d.from)){toast("The last date is before the first date");return;}
  const t={id:newId("ETT"),exam:d.exam,from:isoShort(d.from),to:isoShort(d.to),status:"draft",by:me().id,at:TODAY.short,comments:"",history:[["Today "+now(),me().n,"Created by Exam work"]],rows:[],seen:{}};if(ex)t.examId=ex.id;const bd=ex?ex.board:d.board;if(["CBSE","Matric"].includes(bd))t.board=bd;
  const gs=ex?exGrades(ex):gradesFrom(d,"g_");if(!gs.length){toast("Choose at least one class");return;}
  t.grades=gs;EXAM_TT.push(t);let n=0;if(d.auto)n=autoFill(t,{from:d.from,classes:gs.flatMap(g=>secsT(t,g)),session:d.session||"FN",gap:false,order:d.order||"random"});
  S.ui.ecEdit=t.id;S.ui.ecc="all";audit("Created exam timetable "+d.exam+(n?` (${n} papers filled in)`:""),"Staff only");toast(n?`Draft ready · ${n} papers. Check and change anything, then publish`:"Timetable created · add the papers");render(true);
};
/* a second timetable for the same exam: ask once (press Create again within 8 s) */
let twiceAt=0,twiceId="";
function confirmTwice(ex){if(twiceId===ex.id&&Date.now()-twiceAt<8000){twiceId="";return true;}twiceId=ex.id;twiceAt=Date.now();toast(ex.name+" already has a timetable. Press Create again to make another one.");return false;}
/* choosing an exam fills its dates and classes */
document.addEventListener("change",ev=>{const el=ev.target;if(!(el instanceof HTMLSelectElement)||el.dataset.ecexam===undefined)return;const f=el.form;if(!f)return;
  const ex=EXAMS.find(e=>e.id===el.value),nm=f.querySelector("#e1n");
  if(nm){nm.style.display=ex?"none":"";if(!ex)nm.focus();}
  const ro=f.querySelector("[data-ecclsro]"),pk=f.querySelector("[data-ecclspick]");
  if(ro){ro.hidden=!ex;if(ex)ro.innerHTML=clsFromExam(exGrades(ex),ex.board||"");}if(pk)pk.hidden=!!ex;
  const bf=f.querySelector(".ec-board");if(bf)bf.hidden=!!ex;const fl=ro&&ro.parentElement.querySelector(".flabel");if(fl&&fl.firstChild)fl.firstChild.textContent=ex?"Board and classes ":"Classes ";
  if(!ex)return;
  if(f.elements.from)f.elements.from.value=exIso(ex.from);if(f.elements.to)f.elements.to.value=exIso(ex.to);
  f.querySelectorAll('.ec-board input[name="board"]').forEach(b=>{b.checked=b.value===(ex.board||"");b.closest(".segbtn").classList.toggle("on",b.checked);});
  const on=ex.grades&&ex.grades.length?ex.grades:null,wrap=f.querySelector(".ec-cls");if(!wrap)return;
  EGRADES().forEach(g=>{const b=wrap.querySelector(`input[name="g_${g}"]`);if(b)b.checked=!on||on.includes(g);});
  const all=wrap.querySelector("[data-allbox]");if(all)all.checked=!on||EGRADES().every(g=>on.includes(g));});
ACT.ecEdit=d=>{S.ui.ecEdit=d.id||null;render(true);};
FORM.ecttAdd=d=>{
  const t=EXAM_TT.find(x=>x.id===S.ui.ecEdit);if(!t||!d.date||!d.sub){toast("Choose a date and paper");return;}
  const date=isoShort(d.date),secs=secsT(t,d.grade);if(!secs.length){toast(`Class ${d.grade} has no ${BDN[t.board]} section`);return;}
  if(t.rows.some(r=>secs.includes(r.cls)&&r.date===date)){toast(`Class ${d.grade} already has a paper on ${date}. One paper per class per day.`);return;}
  const busy=new Set(t.rows.filter(r=>r.date===date&&r.session===d.session).map(r=>r.invig)),st={rr:Math.floor(Math.random()*TEACHERS.length)};
  secs.forEach(sc=>{const inv=pickInvig(busy,sc,d.sub,st);busy.add(inv);t.rows.push({cls:sc,date,sub:d.sub,session:d.session,room:ROOM[sc]||"",invig:inv});});
  audit(`Added ${d.sub} for Class ${d.grade} on ${date} to ${t.exam}`,"Staff only");toast(`${d.sub} added for Class ${d.grade} (${secs.length} section${secs.length>1?"s":""})`);render(true);
};
ACT.ecRowDel=d=>{const t=EXAM_TT.find(x=>x.id===d.id),r=t&&t.rows[+d.i];if(!r)return;const g=gOf(r.cls);
  t.rows=t.rows.filter(x=>!(gOf(x.cls)===g&&x.date===r.date&&x.sub===r.sub));audit(`Removed ${r.sub} for Class ${g} on ${r.date} from ${t.exam}`,"Staff only");toast(`${r.sub} removed for Class ${g}`);render(true);};
ACT.ecClear=d=>openModal(()=>modalFrame("Remove all papers?",`<p>All ${(EXAM_TT.find(x=>x.id===d.id)||{rows:[]}).rows.length} papers of this timetable will be removed. The timetable itself stays.</p>`,{actions:`<button class="btn" data-act="closeModal">Keep them</button><button class="btn primary" data-act="ecClearYes" data-id="${d.id}">Remove all</button>`}));
ACT.ecClearYes=d=>{const t=EXAM_TT.find(x=>x.id===d.id);if(!t)return;t.rows=[];closeModal();audit("Removed all papers from "+t.exam,"Staff only");toast("All papers removed");render(true);};
ACT.ecRow=d=>{const t=EXAM_TT.find(x=>x.id===d.id),r=t&&t.rows[+d.i];if(!r)return;S.ui.ecRowAt=[d.id,+d.i];
  const iso=(()=>{const x=toDate(r.date);return x?`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`:"";})();
  const sis=t.rows.filter(x=>x!==r&&gOf(x.cls)===gOf(r.cls)&&x.date===r.date&&x.sub===r.sub);
  openModal(()=>modalFrame(`Change paper · Class ${gOf(r.cls)}`,`<form data-form="ecRowSave" class="formgrid">
    <div class="field"><label for="z1">Date</label><input id="z1" name="date" type="date" value="${iso}" required></div>
    <div class="field"><label for="z2">Session</label><select id="z2" name="session">${opts([["FN","Forenoon (FN)"],["AN","Afternoon (AN)"]],r.session)}</select></div>
    <div class="field"><label for="z3">Paper</label><input id="z3" name="sub" value="${esc(r.sub)}" required></div>
    ${sis.length?`<p class="sub field full">Date, session and paper change for every section of Class ${gOf(r.cls)}. Room and invigilator below are for ${esc(r.cls)} only.</p>`:""}
    <div class="field"><label for="z4">Room · ${esc(r.cls)}</label><input id="z4" name="room" value="${esc(r.room)}"></div>
    <div class="field"><label for="z5">Invigilator · ${esc(r.cls)}</label><select id="z5" name="invig">${opts(TEACHERS.map(x=>[x.id,x.n]),r.invig)}</select></div>
    <div class="field full row" style="gap:8px"><button class="btn primary">Save change</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`));};
FORM.ecRowSave=d=>{const [id,i]=S.ui.ecRowAt||[],t=EXAM_TT.find(x=>x.id===id),r=t&&t.rows[i];if(!r)return;
  const date=isoShort(d.date),grp=t.rows.filter(x=>x===r||(gOf(x.cls)===gOf(r.cls)&&x.date===r.date&&x.sub===r.sub));
  if(t.rows.some(x=>!grp.includes(x)&&gOf(x.cls)===gOf(r.cls)&&x.date===date)){toast(`Class ${gOf(r.cls)} already has a paper on ${date}`);return;}
  const was=`${r.sub} ${r.date} ${r.session}`;grp.forEach(x=>Object.assign(x,{date,session:d.session,sub:d.sub}));Object.assign(r,{room:d.room,invig:d.invig});
  closeModal();audit(`Changed Class ${gOf(r.cls)} paper in ${t.exam}: ${was} → ${r.sub} ${r.date} ${r.session}`,"Staff only");toast("Paper changed");render(true);};
ACT.ecAuto=d=>{const t=EXAM_TT.find(x=>x.id===d.id);if(!t)return;S.ui.ecAutoId=d.id;
  const f=toDate(t.from),iso=f?`${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,"0")}-${String(f.getDate()).padStart(2,"0")}`:"";
  openModal(()=>modalFrame("Fill dates automatically",`<form data-form="ecAutoGo" class="formgrid">
    <div class="field"><label for="a1">Start from</label><input id="a1" name="from" type="date" value="${iso}" required></div>
    <div class="field"><label for="a2">Session</label><select id="a2" name="session">${opts([["FN","Forenoon (FN)"],["AN","Afternoon (AN)"]])}</select></div>
    <div class="field"><label for="a3">Subject order</label><select id="a3" name="order">${opts([["random","Different for each class (random)"],["same","Same order for every class"]])}</select></div>
    <div class="field full"><label class="ec-opt"><input type="checkbox" name="gap"><span><b>Leave one free day between papers</b></span></label></div>
    <div class="field full"><span class="flabel">Board and classes</span>${clsFromExam(ttGrades(t),t.board||"")}</div>
    <p class="sub field full">Each class gets one paper a day for every subject it doesn't have yet. Sundays and days the class already has a paper are skipped. Invigilators are shared out, never the subject teacher.</p>
    <div class="field full row" style="gap:8px"><button class="btn primary">Fill dates</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`));};
FORM.ecAutoGo=d=>{const t=EXAM_TT.find(x=>x.id===S.ui.ecAutoId);if(!t)return;const classes=ttGrades(t).flatMap(g=>secsT(t,g));if(!classes.length){toast("This exam has no classes for "+(BDN[t.board]||"this board"));return;}
  const n=autoFill(t,{from:d.from,classes,session:d.session,gap:!!d.gap,order:d.order||"random"});closeModal();audit(`Filled ${n} papers in ${t.exam}`,"Staff only");toast(n?n+" papers added":"Every chosen class already has all its papers");render(true);};
ACT.ecPub=d=>{
  const t=EXAM_TT.find(x=>x.id===d.id);if(!t||!EC())return;const bad=clashes(t.rows);
  if(bad.length){toast("Fix the clashes first: "+bad[0]);return;}if(!t.rows.length){toast("Add papers first");return;}
  t.status="published";t.at=TODAY.short;t.history.push(["Today "+now(),me().n,"Published by Exam work"]);
  message("All faculty, parents and students",t.exam+" timetable is published","App","exam");
  audit("Published exam timetable "+t.exam,"Open");S.ui.ecEdit=null;render(true);
  openModal(()=>modalFrame("Published",`<p><b>${esc(t.exam)}</b> is now on the Exam timetable page of every faculty, parent and student.</p><p class="sub">Send parents an exam circular too, with the dates and instructions?</p>`,{actions:`<button class="btn" data-act="closeModal">Not now</button><button class="btn primary" data-act="ecCircFor" data-tpl="tt" data-id="${t.id}">Write the circular</button>`}));
};
ACT.ecUnpub=d=>{const t=EXAM_TT.find(x=>x.id===d.id);if(!t)return;t.status="draft";t.history.push(["Today "+now(),me().n,"Withdrawn by Exam work"]);audit("Withdrew exam timetable "+t.exam,"Staff only");toast("Withdrawn · faculty and families no longer see it");render(true);};
ACT.ecDel=d=>{const t=EXAM_TT.find(x=>x.id===d.id);if(!t)return;openModal(()=>modalFrame("Delete this timetable?",`<p><b>${esc(t.exam)}</b> · ${t.rows.length} papers${t.status==="published"?" · <b>published</b>: faculty and families will no longer see it":""}. Hall allocations for it are removed too. This can't be undone.</p>`,{actions:`<button class="btn" data-act="closeModal">Keep it</button><button class="btn primary" data-act="ecDelYes" data-id="${t.id}">Delete</button>`}));};
ACT.ecDelYes=d=>{const i=EXAM_TT.findIndex(x=>x.id===d.id);if(i<0)return;const t=EXAM_TT[i];EXAM_TT.splice(i,1);Object.keys(HALL_ALLOC).filter(k=>k.startsWith(t.id+"|")).forEach(k=>delete HALL_ALLOC[k]);
  closeModal();S.ui.ecEdit=null;audit("Deleted exam timetable "+t.exam,"Staff only");toast("Timetable deleted");render(true);};
ACT.ecTellChange=d=>ACT.ecCircFor({tpl:"change",id:d.id});

/* ================= hall allocation ================= */
function allocate(t,s,hallIds,only,skip,usedInv){
  const rows=(t.rows||[]).filter(r=>r.date===s.date&&r.session===s.session&&(!only||only.includes(r.cls)));
  const queues=rows.map(r=>stuOf(r.cls).filter(x=>writes(x,r.sub)).map(x=>x.id).filter(id=>!skip||!skip.has(id)));
  const seq=[];let more=true;for(let i=0;more;i++){more=false;queues.forEach(q=>{if(i<q.length){seq.push(q[i]);more=true;}});}
  const halls=hallIds.map(id=>HALLS.find(h=>h.id===id)).filter(Boolean);
  const cap=halls.reduce((a,h)=>a+h.cap,0);
  const step=rows.length===1&&seq.length*2<=cap?2:1;/* one class alone: leave every other seat empty */
  const out=[];let k=0;
  for(const h of halls){if(k>=seq.length)break;const seats=[];for(let n=1;n<=h.cap&&k<seq.length;n+=step)seats.push({sid:seq[k++],seat:n});out.push({hall:h.id,invig:"",seats});}
  /* invigilators: those named in the timetable for this session first, never a teacher of a paper written in that hall */
  const named=[...new Set(rows.map(r=>r.invig).filter(Boolean))],used=new Set(usedInv||[]);
  const subjT=new Set(rows.map(r=>teacherFor(r.cls,r.sub)));
  out.forEach(h=>{const pool=[...named,...TEACHERS.map(x=>x.id)].filter(id=>!used.has(id)&&!subjT.has(id));h.invig=pool[0]||"";if(h.invig)used.add(h.invig);});
  return {placed:k,total:seq.length,halls:out};
}
/* ---- hall allocation: overview of every session, one button for all, simple check of each session ---- */
const sessRows=(t,s)=>(t.rows||[]).filter(r=>r.date===s.date&&r.session===s.session).sort(byDate);
const stuW=r=>stuOf(r.cls).filter(x=>writes(x,r.sub));
const sessNeed=(t,s)=>sessRows(t,s).reduce((a,r)=>a+stuW(r).length,0);
const capOf=ids=>HALLS.filter(h=>ids.includes(h.id)).reduce((a,h)=>a+h.cap,0);
const gradeOf=c=>String(c).split("-")[0];
const bName=c=>boardOf(c)==="CBSE"?"CBSE":"State Board";
const seatedIds=A=>new Set(A?A.halls.flatMap(h=>h.seats.map(x=>x.sid)):[]);
/* classes of a session that still have students without a seat */
const leftRows=(t,s)=>{const got=seatedIds(HALL_ALLOC[allocKey(t,s)]);return sessRows(t,s).filter(r=>stuW(r).some(x=>!got.has(x.id)));};
const leftCount=(t,s)=>{const got=seatedIds(HALL_ALLOC[allocKey(t,s)]);return sessRows(t,s).reduce((a,r)=>a+stuW(r).filter(x=>!got.has(x.id)).length,0);};
const usedHalls=(t,s)=>{const A=HALL_ALLOC[allocKey(t,s)];return new Set(A?A.halls.map(h=>h.hall):[]);};
const freeHalls=(t,s)=>{const u=usedHalls(t,s);return HALLS.filter(h=>!u.has(h.id));};
/* seat the given classes in the given halls, adding to what is already seated in this session */
function seatGroup(t,s,classes,hallIds){
  const key=allocKey(t,s),A=HALL_ALLOC[key],got=seatedIds(A);
  const usedInv=new Set(A?A.halls.map(h=>h.invig).filter(Boolean):[]);
  const r=allocate(t,s,hallIds,classes,got,usedInv);if(r.placed<r.total)return r;
  const label=groupLabel(t,s,classes);r.halls.forEach(h=>h.group=label);
  HALL_ALLOC[key]={ett:t.id,date:s.date,session:s.session,by:me().id,at:"Seated "+TODAY.short+" "+now(),halls:[...(A?A.halls:[]),...r.halls]};return r;
}
const groupLabel=(t,s,classes)=>{const by={};classes.forEach(c=>{(by[bName(c)]=by[bName(c)]||new Set()).add(gradeOf(c));});return Object.entries(by).map(([b,g])=>b+": Class "+[...g].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).join(", ")).join(" · ");};
/* everyone not yet seated goes into free halls, biggest halls first */
function seatRest(t,s){const out=seatRest0(t,s);const A=HALL_ALLOC[allocKey(t,s)];if(A&&out.halls)out.halls.forEach(h=>{const x=A.halls.find(y=>y.hall===h.hall);if(x)x.group="";});return out;}
function seatRest0(t,s){const rows=leftRows(t,s);if(!rows.length)return {placed:0,total:0};const need=leftCount(t,s);
  const off=new Set((t.seatRules||{}).off||[]);
  const ids=freeHalls(t,s).filter(h=>!off.has(h.id)).sort((a,b)=>b.cap-a.cap).reduce((acc,h)=>{if(acc.cap<need){acc.ids.push(h.id);acc.cap+=h.cap;}return acc;},{ids:[],cap:0}).ids;
  return seatGroup(t,s,rows.map(r=>r.cls),ids);}
PAGES.echall={name:"Hall allocation",icon:"grid",mod:"exams",title:"Hall allocation",sub:"Give every student a hall and seat for each exam. Parents and students see it in their app.",
  view(){
    const tb=tab("echt","alloc");
    const tabs=subtabs("echt",[["alloc","Seat students"],["halls","Halls and rooms"],["tickets","Hall tickets"]]);
    if(tb==="halls")return tabs+hallsView();
    const tts=EXAM_TT.filter(t=>(t.rows||[]).length);
    if(!tts.length)return tabs+note("No exam timetable yet","Make an exam timetable first (Exam timetable page). Then come back here to seat the students.","amber");
    if(!tts.some(t=>t.id===S.ui.echE)){const soon=tts.filter(t=>sessionsOf(t).some(s=>daysFrom(s.date)>=0)).sort((a,b)=>(toDate(a.from)||0)-(toDate(b.from)||0));S.ui.echE=(soon[0]||tts.slice().sort((a,b)=>(toDate(b.from)||0)-(toDate(a.from)||0))[0]).id;}
    const t=tts.find(x=>x.id===S.ui.echE),ss=sessionsOf(t);
    const sel=`<div class="row">${selectUI("echE","Exam",tts.map(x=>[x.id,x.exam+" · "+STATUS[x.status][0]]),t.id)}</div>`;
    if(tb==="tickets")return tabs+sel+seatCard(t)+ticketsView(t);
    const done=ss.filter(s=>HALL_ALLOC[allocKey(t,s)]&&!leftCount(t,s)).length,left=ss.length-done;
    const open=ss.find(s=>s.date+"|"+s.session===S.ui.echS);
    if(open)return tabs+sessionView(t,open);
    return tabs+sel+seatCard(t)+apCard(t)+`
      <div class="ec-steps"><div><b>1</b><span>Check your halls and seats in “Halls and rooms”.</span></div><div><b>2</b><span>Press <em>Seat all</em> to do it automatically, or open a session to choose board, classes and halls yourself.</span></div><div><b>3</b><span>Check invigilators, then print the seating and hall tickets.</span></div></div>
      ${card(`<div class="row c" style="justify-content:space-between;gap:12px"><div><b style="font-size:16px">${done} of ${ss.length} exam sessions seated</b><div class="meter" style="margin:8px 0 4px;max-width:360px"><i style="width:${pct(done,ss.length)}%"></i></div><span class="sub">${left?left+" still to seat · "+HALLS.length+" halls with "+HALLS.reduce((a,h)=>a+h.cap,0)+" seats available":"Every session is seated. Print the seating for each day below."}</span></div>
        <div class="row">${left?`<button class="btn primary" data-act="echAll">Seat all ${left} remaining session${left>1?"s":""}</button>`:""}${done?`<button class="btn" data-act="echRedoAll">Seat everything again</button>`:""}</div></div>`,"sheet")}
      ${block("Exam sessions",mob(ss.map(s=>{const A=HALL_ALLOC[allocKey(t,s)],left=leftCount(t,s),full=A&&!left,rows=sessRows(t,s);
        return `<div class="ec-mrow ec-msess"><div><b>${esc(s.date)} · ${sessLabel(s.session)}</b><span>${new Set(rows.map(r=>gOf(r.cls))).size} classes · ${sessNeed(t,s)} students</span>${full?pill("Seated · "+A.halls.length+" hall"+(A.halls.length>1?"s":""),"ok"):A?pill(left+" still to seat","warn"):pill("Not seated","warn")}</div><button class="btn sm${full?"":" primary"}" data-ui="echS:${s.date}|${s.session}">${full?"Open":"Seat"}</button>${A?`<button class="btn sm" data-act="ecPrintSeat" data-k="${s.date}|${s.session}">Print</button>`:""}</div>`;}).join(""))+desk(table(["Date","Session","Classes writing","#Students","Status",""],ss.map(s=>{const A=HALL_ALLOC[allocKey(t,s)],rows=sessRows(t,s),need=sessNeed(t,s);
        const cw=[...new Set(rows.map(r=>gOf(r.cls)))].map(g=>{const subs=[...new Set(rows.filter(r=>gOf(r.cls)===g).map(r=>r.sub))];return "Class "+g+" "+subs.join("/");}).join(" · ");
        return `<tr><td class="nowrap"><b>${esc(s.date||"No date")}</b></td><td class="nowrap">${sessLabel(s.session)}</td><td class="wrap"><span class="sub ec-clamp" title="${esc(cw)}">${esc(cw)}</span></td><td class="num">${need}</td>
          <td class="nowrap">${A&&!leftCount(t,s)?pill("Seated · "+A.halls.length+" hall"+(A.halls.length>1?"s":""),"ok"):A?pill(leftCount(t,s)+" still to seat","warn"):pill("Not seated","warn")}</td>
          <td class="nowrap"><button class="btn sm${A&&!leftCount(t,s)?"":" primary"}" data-ui="echS:${s.date}|${s.session}">${A&&!leftCount(t,s)?"Open":"Seat"}</button>${A?` <button class="btn sm" data-act="ecPrintSeat" data-k="${s.date}|${s.session}">Print</button>`:""}</td></tr>`;}),620)))}
      ${findView(t)}`;
  }};
function findView(t){
  const q=String(S.ui.echFind||"").trim().toLowerCase();
  let res="";
  if(q.length>=2){const hits=STUDENTS.filter(s=>s.name.toLowerCase().includes(q)||s.id.toLowerCase()===q||(s.cls+" "+s.roll).toLowerCase()===q).slice(0,8);
    res=hits.length?table(["Student","Class","Seats"],hits.map(st=>`<tr><td><b>${esc(st.name)}</b> <span class="sub">${st.id}</span></td><td>${cl(st.cls)} · Roll ${st.roll}</td><td class="wrap">${sessionsOf(t).map(s=>{const A=HALL_ALLOC[allocKey(t,s)];if(!A)return "";for(const h of A.halls){const x=h.seats.find(y=>y.sid===st.id);if(x)return `${esc(s.date)} ${s.session}: <b>${esc(hallName(h.hall))} · seat ${x.seat}</b>`;}return "";}).filter(Boolean).join("<br>")||'<span class="sub">Not seated yet</span>'}</td></tr>`),560):`<p class="sub">No student found.</p>`;}
  return block("Find a student's seat",card(`<div class="field" style="max-width:420px"><label for="echFind">Name, admission number or class and roll (e.g. 10-A 5)</label><input id="echFind" type="search" data-set="echFind" value="${esc(S.ui.echFind||"")}" placeholder="Type at least 2 letters"></div>${res}`),"for exam day");
}
const selOf=key=>{S.ui.echSel=S.ui.echSel||{};return S.ui.echSel[key]=S.ui.echSel[key]||{b:"both",g:[],h:[]};};
function sessionView(t,s){
  const key=allocKey(t,s),A=HALL_ALLOC[key],rows=sessRows(t,s),total=sessNeed(t,s),left=leftCount(t,s),sel=selOf(key);
  const ss=sessionsOf(t),i=ss.findIndex(x=>x.date===s.date&&x.session===s.session),prev=ss[i-1],next=ss[i+1];
  const nav=x=>x?`data-ui="echS:${x.date}|${x.session}"`:"disabled";
  const got=seatedIds(A),free=freeHalls(t,s);
  /* class choices: one chip per board + class (all its sections together) */
  const groups={};rows.forEach(r=>{const k=bName(r.cls)+"|"+gradeOf(r.cls);(groups[k]=groups[k]||[]).push(r.cls);});
  const boards=["CBSE","State Board"].filter(b=>Object.keys(groups).some(k=>k.startsWith(b+"|")));
  const showB=sel.b==="both"?boards:[sel.b==="cbse"?"CBSE":"State Board"];
  sel.g=sel.g.filter(k=>groups[k]&&showB.includes(k.split("|")[0]));sel.h=sel.h.filter(id=>free.some(h=>h.id===id));
  const leftIn=k=>groups[k].reduce((a,c)=>{const r=rows.find(x=>x.cls===c);return a+(r?stuW(r):[]).filter(x=>!got.has(x.id)).length;},0);
  const chosenCls=sel.g.flatMap(k=>groups[k]),need=sel.g.reduce((a,k)=>a+leftIn(k),0),cap=capOf(sel.h),ok=need>0&&cap>=need;
  const chip=(k)=>{const [b,g]=k.split("|"),n=leftIn(k),secs=groups[k];
    return n?`<button class="qpchip" data-act="echSelG" data-k="${esc(k)}" aria-pressed="${sel.g.includes(k)}"><span>Class ${esc(g)}</span> <small>${n} students${secs.length>1?" · "+secs.length+" sec":""}</small></button>`
      :`<button class="qpchip" disabled title="Already seated"><span>Class ${esc(g)}</span> <small>seated ✓</small></button>`;};
  const step=(n,txt,body)=>`<div class="ec-pick"><div class="ec-pick-h"><b>${n}</b><span>${txt}</span></div>${body}</div>`;
  const picker=left?card(`
      ${step(1,"Board",`<div class="seg">${[["both","Both"],["cbse","CBSE"],["state","State Board"]].filter(([v])=>v==="both"||boards.includes(v==="cbse"?"CBSE":"State Board")).map(([v,l])=>`<button class="segbtn${sel.b===v?" on":""}" data-act="echSelB" data-v="${v}" aria-pressed="${sel.b===v}">${l}</button>`).join("")}</div>`)}
      ${step(2,"Classes <span class=\"sub\">· all sections of a class come together</span>",showB.map(b=>{const ks=Object.keys(groups).filter(k=>k.startsWith(b+"|")).sort((x,y)=>x.split("|")[1].localeCompare(y.split("|")[1],undefined,{numeric:true}));
        return `<div class="ec-brow"><span class="ec-blabel">${b}</span><div class="qp-chips">${ks.map(chip).join("")}${ks.some(k=>leftIn(k))?`<button class="btn sm ghost" data-act="echSelAll" data-b="${b}">Select all</button>`:""}</div></div>`;}).join(""))}
      ${step(3,"Halls",free.length?`<div class="qp-chips">${free.map(h=>`<button class="qpchip" data-act="echSelH" data-id="${h.id}" aria-pressed="${sel.h.includes(h.id)}"><span>${esc(h.name)}</span> <small>${h.cap} seats</small></button>`).join("")}</div>`:`<p class="sub">Every hall is in use for this session. Empty a hall below, or add a hall in “Halls and rooms”.</p>`)}
      ${need===0?`<p class="sub" style="margin-top:8px">Choose classes and halls, then press Seat. Repeat for the next group, for example CBSE classes in Hall A and State Board classes in Hall B.</p>`:""}
      ${need&&cap<need?note("Not enough seats",`Choose halls with ${need-cap} more seats.`,"red"):""}
      <div class="ec-act"><div class="ec-need" style="margin-top:12px"><div><span>Students</span><b>${need}</b></div><div><span>Seats chosen</span><b>${cap}</b></div><div class="${need&&cap<need?"bad":"ok"}"><span>${need&&cap<need?"Seats short":"Spare seats"}</span><b>${need&&cap<need?need-cap:Math.max(cap-need,0)}</b></div></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="echGo"${ok?"":" disabled"}>Seat ${need||""} students${sel.h.length?" in "+sel.h.length+" hall"+(sel.h.length>1?"s":""):""}</button>
        <button class="btn" data-act="echRest"><span class="ec-di">Seat everyone left automatically</span><span class="ec-mi">Auto-seat the rest</span></button></div></div>`,"sheet")
    :note("Everyone is seated",`All ${total} students writing this session have a hall and seat. Print the seating, or empty a hall to change it.`,"green");
  return `<div class="ec-shead"><div class="ec-stitle"><b>${esc(s.date)} · ${sessLabel(s.session)}</b> ${!left?pill("Seated","ok"):A?pill(left+" still to seat","warn"):pill("Not seated","warn")}<span class="sub">Session ${i+1} of ${ss.length}</span></div>
      <div class="ec-snav"><button class="btn sm" ${nav(prev)} aria-label="Previous session">‹ Previous</button><button class="btn sm" data-ui="echS:">All sessions</button><button class="btn sm" ${nav(next)} aria-label="Next session">Next ›</button></div></div>
    <details class="ec-papers"><summary>${esc(t.exam)} · ${total} students · ${new Set(rows.map(r=>gOf(r.cls))).size} classes, ${rows.length} sections <span class="sub">· show papers</span></summary><div class="sub">${rows.map(r=>`${esc(r.cls)} ${esc(r.sub)} (${bName(r.cls)})`).join(" · ")}</div></details>
    ${picker}
    ${A?`<div class="row" style="margin:12px 0"><button class="btn" data-act="ecPrintSeat">Print seating</button><button class="btn" data-act="echClear">Remove all seating for this session</button></div>`+allocView(t,s,A):""}`;
}
function allocView(t,s,A){
  const door=doorList(A),show=S.ui.echShow||{};
  return `${block("Halls in use",`<div class="ec-hcards">${A.halls.map(h=>{const H=HALLS.find(x=>x.id===h.hall)||{cap:h.seats.length,name:h.hall};const cls=[...new Set(h.seats.map(x=>(sById(x.sid)||{}).cls))];
      return `<div class="ec-hcard"><div class="row c" style="justify-content:space-between"><b>${esc(H.name)}</b><span class="sub">${h.seats.length} / ${H.cap} seats</span></div>
        <div class="meter"><i style="width:${pct(h.seats.length,H.cap)}%"></i></div>
        ${h.group?`<span class="ec-glabel">${esc(h.group)}</span>`:""}<span class="sub ec-hcls">${byBoard(cls)}</span>
        <div class="field"><label for="inv-${h.hall}">Invigilator</label><select id="inv-${h.hall}" data-chg="echInvig" data-h="${h.hall}">${opts([["","— choose —"],...TEACHERS.map(x=>[x.id,x.n])],h.invig)}</select></div>
        <div class="row"><button class="btn sm" data-act="echShowH" data-h="${h.hall}">${show[h.hall]?"Hide seats":"Show seats"}</button><button class="btn sm" data-act="echEmptyH" data-h="${h.hall}">Empty this hall</button></div></div>`;}).join("")}</div>`)}
    ${A.halls.filter(h=>show[h.hall]).map(h=>{const H=HALLS.find(x=>x.id===h.hall)||{cap:h.seats.length,cols:5,name:h.hall},cells=[],bySeat={};h.seats.forEach(x=>bySeat[x.seat]=x);
      for(let n=1;n<=H.cap;n++){const x=bySeat[n],st=x&&sById(x.sid);cells.push(`<div class="ec-seat${st?"":" empty"}"${st?` style="--h:${(EXCL().indexOf(st.cls)*47)%360}"`:""}><i>${n}</i>${st?`<b>${esc(st.cls)} · ${st.roll}</b><span>${esc(st.name)}</span>`:""}</div>`);}
      return block(esc(H.name)+" · seats",card(`<div class="ec-gridbox"><div class="ec-front">Front of the hall · board</div><div class="ec-grid" style="--cols:${H.cols||5}">${cells.join("")}</div></div>`));}).join("")}
    ${block("Notice-board list · where each class sits",mob(Object.keys(door).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(c=>`<div class="ec-mrow ec-door"><div><p class="ec-l1"><b>${cl(c)}</b> ${esc((sessRows(t,s).find(r=>r.cls===c)||{}).sub||"")} <span class="sub">· ${bName(c)}</span></p><p class="ec-halls">${Object.entries(door[c]).map(([h,l])=>`<span><b>${esc(hallName(h))}</b> ${spanOf(l)}</span>`).join("")}</p></div></div>`).join(""))+desk(table(["Class","Board","Paper","Hall and roll numbers"],Object.keys(door).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(c=>`<tr><td><b>${cl(c)}</b></td><td>${bName(c)}</td><td>${esc((sessRows(t,s).find(r=>r.cls===c)||{}).sub||"")}</td><td>${Object.entries(door[c]).map(([h,l])=>`<b>${esc(hallName(h))}</b>: ${spanOf(l)}`).join(" · ")}</td></tr>`),560)),esc(A.at||""))}`;
}
const curAlloc=()=>{const t=EXAM_TT.find(x=>x.id===S.ui.echE);if(!t)return {};const [date,session]=String(S.ui.echS||"").split("|");return {t,s:{date,session},key:t.id+"|"+date+"|"+session};};
ACT.echShowH=d=>{S.ui.echShow=S.ui.echShow||{};S.ui.echShow[d.h]=!S.ui.echShow[d.h];render(true);};
ACT.echSelB=d=>{const {key}=curAlloc();selOf(key).b=d.v;render(true);};
ACT.echSelG=d=>{const {key}=curAlloc(),l=selOf(key).g,i=l.indexOf(d.k);if(i>=0)l.splice(i,1);else l.push(d.k);render(true);};
ACT.echSelH=d=>{const {key}=curAlloc(),l=selOf(key).h,i=l.indexOf(d.id);if(i>=0)l.splice(i,1);else l.push(d.id);render(true);};
ACT.echSelAll=d=>{const {t,s,key}=curAlloc();if(!t)return;const got=seatedIds(HALL_ALLOC[key]),sel=selOf(key);
  sessRows(t,s).filter(r=>bName(r.cls)===d.b&&stuW(r).some(x=>!got.has(x.id))).forEach(r=>{const k=d.b+"|"+gradeOf(r.cls);if(!sel.g.includes(k))sel.g.push(k);});render(true);};
ACT.echGo=()=>{if(!EC())return;const {t,s,key}=curAlloc();if(!t)return;const sel=selOf(key),got=seatedIds(HALL_ALLOC[key]);
  const classes=sessRows(t,s).filter(r=>sel.g.includes(bName(r.cls)+"|"+gradeOf(r.cls))&&stuW(r).some(x=>!got.has(x.id))).map(r=>r.cls);
  const r=seatGroup(t,s,classes,sel.h);if(r.placed<r.total){toast(`Only ${r.placed} of ${r.total} fit. Choose another hall`);return;}
  const label=groupLabel(t,s,classes);sel.g=[];sel.h=[];
  audit(`Seated ${label} for ${t.exam} ${s.date} ${s.session} (${r.placed} students)`,"Staff only");toast(`${r.placed} students seated · ${label}`);render(true);};
ACT.echRest=()=>{if(!EC())return;const {t,s,key}=curAlloc();if(!t)return;const r=seatRest(t,s);
  if(r.placed<r.total){toast("Not enough free halls for everyone left. Add a hall or empty one");return;}selOf(key).g=[];selOf(key).h=[];
  audit(`Seated the rest of ${t.exam} ${s.date} ${s.session} (${r.placed} students)`,"Staff only");toast(`${r.placed} students seated`);render(true);};
ACT.echEmptyH=d=>{if(!EC())return;const {key}=curAlloc(),A=HALL_ALLOC[key];if(!A)return;A.halls=A.halls.filter(h=>h.hall!==d.h);if(!A.halls.length)delete HALL_ALLOC[key];
  audit(`Emptied ${hallName(d.h)} for a session`,"Staff only");toast(hallName(d.h)+" emptied. Its students can be seated again");render(true);};
function seatMany(redo){
  if(!EC())return;const t=EXAM_TT.find(x=>x.id===S.ui.echE);if(!t)return;let n=0,short=[];
  sessionsOf(t).forEach(s=>{const k=allocKey(t,s);if(redo)delete HALL_ALLOC[k];if(!leftCount(t,s))return;const r=seatRest(t,s);if(r.placed<r.total)short.push(s.date+" "+s.session);else n++;});
  closeModal();audit(`Seated ${n} sessions of ${t.exam}`,"Staff only");
  toast(short.length?`${n} sessions seated · not enough halls for ${short.join(", ")}`:`${n} session${n>1?"s":""} seated`);render(true);
}
ACT.echAll=()=>seatMany(false);
ACT.echRedoAll=()=>openModal(()=>modalFrame("Seat everything again?",`<p>All seating for this exam is removed and every session is seated again automatically. Groups you made by board and class are lost, seat numbers change, and hall tickets printed earlier will be out of date.</p>`,{actions:`<button class="btn" data-act="closeModal">Keep as it is</button><button class="btn primary" data-act="echRedoYes">Seat again</button>`}));
ACT.echRedoYes=()=>seatMany(true);
ACT.echClear=()=>{const {key}=curAlloc();delete HALL_ALLOC[key];audit("Removed a hall seating","Staff only");toast("Seating removed");render(true);};
ACT.echInvig=(d,el)=>{const {key}=curAlloc(),A=HALL_ALLOC[key];if(!A)return;const h=A.halls.find(x=>x.hall===d.h);if(!h)return;
  const other=A.halls.find(x=>x!==h&&x.invig===el.value&&el.value);if(other){toast(nameOf(el.value)+" is already in "+hallName(other.hall));el.value=h.invig;return;}
  h.invig=el.value;toast("Invigilator set for "+hallName(h.hall));};
/* ================= auto plan (26 Dec 2026) =================
   Exam work sets a few rules once, then one button seats every session of the exam by those rules and
   gives each hall an invigilator, shared out fairly. The rules are kept with the timetable (t.seatRules). */
const AP_DEF={boards:"separate",mix:"on",halls:"fewest",gap:"auto",invig:"on"};
const apRules=t=>Object.assign({},AP_DEF,t.seatRules||{});
const AP_OPTS=[
  ["boards","CBSE and State Board",[["separate","Separate halls"],["mix","Can share a hall"]],"Separate halls keep each board's students together."],
  ["mix","Neighbours",[["on","Different papers side by side"],["off","Class by class"]],"Students of different classes sit next to each other, so the person beside them writes another paper."],
  ["halls","Halls",[["fewest","Use the fewest halls"],["spread","Use halls in list order"]],"Fewest halls fills the biggest halls first, so fewer invigilators are needed."],
  ["gap","Empty seat between students",[["auto","When there is room"],["never","Never"]],"Only inside the halls that are needed anyway: an empty seat never takes an extra hall."],
  ["invig","Hall invigilators",[["on","Choose fairly for me"],["off","I will choose"]],"Fewest duties first, never a teacher of a paper written in that hall, never someone marked Away on the Invigilators screen."]];
/* students of a session row who write that paper */
const writers=r=>stuOf(r.cls).filter(x=>writes(x,r.sub));
/* seat one session by the rules: returns {halls,need,placed,short} without saving */
function apSeat(t,s,R){
  const rows=sessRows(t,s),parts=[];
  if(R.boards==="separate"){const by={};rows.forEach(r=>{(by[bName(r.cls)]=by[bName(r.cls)]||[]).push(r);});Object.entries(by).forEach(([b,l])=>parts.push({label:b,rows:l}));}
  else parts.push({label:"",rows});
  const used=new Set(),out=[];let need=0,placed=0,short=0;
  const off=new Set(R.off||[]);
  const pool=()=>{const l=HALLS.filter(h=>!used.has(h.id)&&!off.has(h.id));return R.halls==="fewest"?l.slice().sort((a,b)=>b.cap-a.cap):l;};
  parts.forEach(p=>{
    /* one queue per paper (all sections of a class writing it together), then take one from each queue in turn */
    let seq=[];
    if(R.mix==="on"){const q={};p.rows.forEach(r=>{const k=gradeOf(r.cls)+"|"+r.sub;(q[k]=q[k]||[]).push(...writers(r).map(x=>x.id));});
      const qs=Object.values(q).filter(l=>l.length);let more=true;for(let i=0;more;i++){more=false;qs.forEach(l=>{if(i<l.length){seq.push(l[i]);more=true;}});}}
    else p.rows.slice().sort((a,b)=>a.cls.localeCompare(b.cls,undefined,{numeric:true})).forEach(r=>seq.push(...writers(r).map(x=>x.id)));
    if(!seq.length)return;need+=seq.length;
    /* take only the halls needed to seat everyone; leave a gap seat only if those same halls have room for it */
    const free=pool(),take=[];let cap=0;for(const h of free){if(cap>=seq.length)break;take.push(h);cap+=h.cap;}
    const step=R.gap==="auto"&&take.reduce((a,h)=>a+Math.ceil(h.cap/2),0)>=seq.length?2:1;
    let k=0;take.forEach(h=>{if(k>=seq.length)return;const seats=[];for(let n=1;n<=h.cap&&k<seq.length;n+=step)seats.push({sid:seq[k++],seat:n});used.add(h.id);
      out.push({hall:h.id,invig:"",seats,group:p.label?p.label+": "+[...new Set(p.rows.map(r=>"Class "+gradeOf(r.cls)))].join(", "):""});});
    placed+=k;short+=seq.length-k;});
  return {halls:out,need,placed,short};
}
/* hall invigilators for the whole exam: fewest duties first; never twice in a session, never a teacher of a paper in that hall, never someone away */
function apInvig(t){
  const away=new Set(t.noInvig||[]),cnt={};TEACHERS.forEach(x=>{if(!away.has(x.id))cnt[x.id]=0;});
  const ss=sessionsOf(t).filter(s=>s.date);
  /* rooms of sessions that are not seated in halls still count as duties */
  ss.forEach(s=>{if(!HALL_ALLOC[allocKey(t,s)])sessRows(t,s).forEach(r=>{if(r.invig in cnt)cnt[r.invig]++;});});
  let n=0;
  ss.forEach(s=>{const A=HALL_ALLOC[allocKey(t,s)];if(!A)return;const busy=new Set();
    A.halls.forEach(h=>{const subjT=new Set(h.seats.map(x=>{const st=sById(x.sid),r=st&&sessRows(t,s).find(y=>y.cls===st.cls);return r?teacherFor(r.cls,r.sub):null;}).filter(Boolean));
      const ok=Object.keys(cnt).filter(id=>!busy.has(id)&&!subjT.has(id));if(!ok.length){h.invig="";return;}
      const low=Math.min(...ok.map(id=>cnt[id])),best=ok.filter(id=>cnt[id]===low),id=best[Math.floor(Math.random()*best.length)];
      h.invig=id;busy.add(id);cnt[id]++;n++;});});
  return n;
}
/* halls the plan may use: all, except the ones Exam work switches off */
function apHalls(t,R){const off=new Set(R.off||[]),on=HALLS.filter(h=>!off.has(h.id)),seats=on.reduce((a,h)=>a+h.cap,0);
  const ss=sessionsOf(t).filter(s=>s.date),most=Math.max(0,...ss.map(s=>sessNeed(t,s)));
  return `<div class="ap-halls"><div class="ap-hh"><span class="ap-l">Halls the plan may use</span><span class="sub">${on.length} of ${HALLS.length} halls · ${seats} seats${most?` · the biggest session needs ${most}`:""}</span>
      <span class="ap-hq"><button type="button" class="linkbtn" data-act="apHallAll" data-id="${t.id}" data-v="on">Use all</button> · <button type="button" class="linkbtn" data-act="apHallAll" data-id="${t.id}" data-v="off">Clear</button></span></div>
    ${most>seats?note("Not enough seats",`The biggest session has ${most} students but the halls switched on have ${seats} seats. Switch on more halls.`,"red"):""}
    <div class="qp-chips">${HALLS.map(h=>`<button type="button" class="qpchip" data-act="apHall" data-id="${t.id}" data-h="${h.id}" aria-pressed="${!off.has(h.id)}">${esc(h.name)} <small>${h.cap}</small></button>`).join("")}</div>
    <small class="sub">Tap a hall to switch it off (for example a hall that is busy or under repair). The plan never puts students in a hall that is off.</small></div>`;}
ACT.apHall=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;const R=apRules(t),off=new Set(R.off||[]);if(off.has(d.h))off.delete(d.h);else off.add(d.h);
  t.seatRules=Object.assign({},t.seatRules||{},{off:[...off]});render(true);};
ACT.apHallAll=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;t.seatRules=Object.assign({},t.seatRules||{},{off:d.v==="on"?[]:HALLS.map(h=>h.id)});render(true);};
function apCard(t){
  const R=apRules(t),ss=sessionsOf(t).filter(s=>s.date),seated=ss.filter(s=>HALL_ALLOC[allocKey(t,s)]).length;
  return card(`<div class="ap-head"><div><b style="font-size:16px">⚡ Auto plan</b><p class="sub" style="margin:2px 0 0">Choose the rules once. One press seats every session of ${esc(t.exam)} and gives each hall an invigilator.</p></div>
      <button class="btn primary" data-act="apRun" data-id="${t.id}">Run auto plan</button></div>
    <div class="ap-rules">${AP_OPTS.map(([k,label,opts2,help])=>`<div class="ap-rule"><span class="ap-l">${label}</span><div class="seg">${opts2.map(([v,l])=>`<button class="segbtn${R[k]===v?" on":""}" data-act="apSet" data-id="${t.id}" data-k="${k}" data-v="${v}" aria-pressed="${R[k]===v}">${l}</button>`).join("")}</div><small class="sub">${help}</small></div>`).join("")}</div>
    ${apHalls(t,R)}
    ${t.autoAt?`<p class="sub" style="margin:8px 0 0">Last run ${esc(t.autoAt)}</p>`:""}${seated?`<p class="sub" style="margin:4px 0 0">${seated} of ${ss.length} sessions are seated now. Running the plan seats them all again.</p>`:""}`,"sheet");
}
ACT.apSet=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;t.seatRules=Object.assign({},t.seatRules||{},{[d.k]:d.v});render(true);};
ACT.apRun=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;const ss=sessionsOf(t).filter(s=>s.date);if(!ss.length){toast("This timetable has no dated papers");return;}
  if(!HALLS.length){toast("Add halls first, in Halls and rooms");return;}
  {const off=new Set(apRules(t).off||[]);if(!HALLS.some(h=>!off.has(h.id))){toast("Switch on at least one hall for the plan");return;}}
  const seated=ss.filter(s=>HALL_ALLOC[allocKey(t,s)]).length;
  if(!seated)return ACT.apGo(d);
  openModal(()=>modalFrame("Run the auto plan?",`<p>${seated} of ${ss.length} sessions of <b>${esc(t.exam)}</b> are already seated. The plan seats every session again by your rules: seat numbers change, and hall tickets printed earlier will be out of date.</p>`,{actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="apGo" data-id="${t.id}">Run auto plan</button>`}));};
ACT.apGo=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;const R=apRules(t),ss=sessionsOf(t).filter(s=>s.date);
  let done=0,students=0,halls=0;const short=[];
  ss.forEach(s=>{const k=allocKey(t,s),res=apSeat(t,s,R);if(!res.need){delete HALL_ALLOC[k];return;}
    if(res.short){short.push(`${s.date} ${s.session} (${res.short} without a seat)`);}
    if(!res.halls.length)return;
    HALL_ALLOC[k]={ett:t.id,date:s.date,session:s.session,by:me().id,at:"Auto plan "+TODAY.short+" "+now(),halls:res.halls};done++;students+=res.placed;halls+=res.halls.length;});
  const inv=R.invig==="on"?apInvig(t):0;
  t.autoAt=TODAY.short+" "+now()+" · "+done+" sessions";
  if(S.overlay)closeModal();
  audit(`Auto plan for ${t.exam}: ${done} sessions, ${students} seats${inv?", "+inv+" invigilators":""}`,"Staff only");
  if(short.length)openModal(()=>modalFrame("Not enough seats",`<p>${done} sessions are seated, but these need more seats:</p><ul>${short.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><p>Add a hall in <b>Halls and rooms</b>, or choose <b>Can share a hall</b> or <b>Never</b> for the empty seat, then run the plan again.</p>`,{actions:`<button class="btn primary" data-act="closeModal">OK</button>`}));
  else toast(`Done · ${done} sessions seated · ${students} seats in ${halls} hall bookings${inv?" · "+inv+" invigilators chosen":""}`);
  render(true);};
function hallsView(){
  return `${card(`<form data-form="echAdd" class="formgrid"><div class="field"><label for="h1">Hall or room</label><input id="h1" name="name" required placeholder="e.g. Hall C"></div>
      <div class="field"><label for="h2">Seats</label><input id="h2" name="cap" type="number" min="1" max="300" value="30" required></div>
      <div class="field"><label for="h3">Seats in a row</label><input id="h3" name="cols" type="number" min="1" max="12" value="5"></div>
      <div class="field"><button class="btn primary">Add hall</button></div></form>`,"sheet")}
    ${table(["Hall","#Seats","#In a row",""],HALLS.map(h=>`<tr><td><b>${esc(h.name)}</b></td><td class="num">${h.cap}</td><td class="num">${h.cols||5}</td><td class="nowrap"><button class="btn sm" data-act="echEditH" data-id="${h.id}">Change</button> <button class="btn sm" data-act="echDelH" data-id="${h.id}">Remove</button></td></tr>`),480)}
    <p class="sub">${HALLS.length} halls · ${HALLS.reduce((a,h)=>a+h.cap,0)} seats in all.</p>`;
}
FORM.echAdd=d=>{const cap=parseInt(d.cap,10);if(!d.name||!(cap>0)){toast("Enter the name and seats");return;}if(HALLS.some(h=>h.name.toLowerCase()===d.name.toLowerCase())){toast("There is already a hall with that name");return;}
  HALLS.push({id:newId("H"),name:d.name,cap,cols:Math.max(1,Math.min(12,parseInt(d.cols,10)||5))});audit("Added exam hall "+d.name,"Staff only");toast("Hall added");render(true);};
ACT.echEditH=d=>{const h=HALLS.find(x=>x.id===d.id);if(!h)return;S.ui.echHid=d.id;openModal(()=>modalFrame("Change hall",`<form data-form="echSaveH" class="formgrid"><div class="field"><label for="hh1">Name</label><input id="hh1" name="name" value="${esc(h.name)}" required></div><div class="field"><label for="hh2">Seats</label><input id="hh2" name="cap" type="number" min="1" max="300" value="${h.cap}"></div><div class="field"><label for="hh3">Seats in a row</label><input id="hh3" name="cols" type="number" min="1" max="12" value="${h.cols||5}"></div><div class="field full row" style="gap:8px"><button class="btn primary">Save</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`));};
FORM.echSaveH=d=>{const h=HALLS.find(x=>x.id===S.ui.echHid);if(!h)return;h.name=d.name||h.name;h.cap=Math.max(1,parseInt(d.cap,10)||h.cap);h.cols=Math.max(1,Math.min(12,parseInt(d.cols,10)||h.cols));closeModal();toast("Hall saved. Allocate again where it is used");render(true);};
ACT.echDelH=d=>{const used=Object.values(HALL_ALLOC).some(a=>a.halls.some(h=>h.hall===d.id));if(used){toast("This hall is used in an allocation. Clear that allocation first");return;}const i=HALLS.findIndex(h=>h.id===d.id);if(i<0)return;const h=HALLS.splice(i,1)[0];audit("Removed exam hall "+h.name,"Staff only");toast("Hall removed");render(true);};
function ticketsView(t){
  const c=tab("echC",EXCL()[0]),list=stuOf(c),rows=t.rows.filter(r=>r.cls===c).sort(byDate);
  const seatOf=(sid,r)=>{const A=HALL_ALLOC[t.id+"|"+r.date+"|"+r.session];if(!A)return null;for(const h of A.halls){const x=h.seats.find(y=>y.sid===sid);if(x)return hallName(h.hall)+" · seat "+x.seat;}return null;};
  const missing=rows.filter(r=>!HALL_ALLOC[t.id+"|"+r.date+"|"+r.session]).length;
  return `<div class="row">${selectUI("echC","Class",EXCL().map(x=>[x,cl(x)]),c)}<button class="btn primary" data-act="ecPrintTickets">Print hall tickets</button></div>
    ${missing?note("Halls missing",`${missing} of ${rows.length} papers for ${cl(c)} have no hall yet. Those show “Hall to be announced”.`,"amber"):""}
    <div class="ec-tickets">${list.map(st=>ticketCard(t,st,rows,seatOf)).join("")}</div>`;
}
function ticketCard(t,st,rows,seatOf){return `<div class="ec-ticket"><div class="ec-th">${logoImg("ec-logo")}<div><b>${esc(SCHOOL.name)}</b><span>Hall ticket · ${esc(t.exam)} · ${SCHOOL.year}</span></div></div>
      <div class="ec-who"><div><b>${esc(st.name)}</b><span>${st.id} · ${cl(st.cls)} · Roll ${st.roll} · ${esc(boardOf(st.cls)==="CBSE"?"CBSE":"State Board")}</span></div><div class="ec-photo">Photo</div></div>
      <table class="ec-tt"><thead><tr><th>Date</th><th>Session</th><th>Paper</th><th>Hall and seat</th></tr></thead><tbody>${rows.filter(r=>writes(st,r.sub)).map(r=>`<tr><td>${esc(r.date)}</td><td>${r.session}</td><td>${esc(r.sub)}</td><td>${esc(seatOf(st.id,r)||"Hall to be announced")}</td></tr>`).join("")}</tbody></table>
      <div class="ec-sign"><span>Student's signature</span><span>Exam work</span></div></div>`;
}

/* ================= result publish ================= */
PAGES.ecresults={name:"Result publish",icon:"chart",mod:"exams",title:"Result publish",sub:"Check that every mark is entered and locked, then publish the results to parents and students. Unpublished marks never leave the school's server.",
  view(){
    const ex=tab("ecrx",(EXAMS.find(e=>e.state==="Marks entry")||EXAMS[0]).id),E=EXAMS.find(e=>e.id===ex)||EXAMS[0];
    const cls=EXCL().filter(c=>EXF(E,c)),L=LOCK[E.id]||{};
    const rows=cls.map(c=>{const list=stuOf(c),subs=SUBJECTS[c];
      const done=subs.filter(s=>list.every(x=>!takes(x,s)||((MARKS[x.id]||{})[E.id]||{})[s]!=null)).length,lk=subs.filter(s=>L[c+"|"+s]).length;
      const pp=done===subs.length?pct(list.filter(x=>(examPct(x,E.id)||0)>=33).length,list.length):null;
      const pend=subs.filter(s=>!list.every(x=>!takes(x,s)||((MARKS[x.id]||{})[E.id]||{})[s]!=null));
      return {c,list,subs,done,lk,pp,avg:done===subs.length?avgOf(list.map(x=>examPct(x,E.id))):null,pend};});
    const tot=rows.reduce((a,r)=>a+r.subs.length,0),done=rows.reduce((a,r)=>a+r.done,0),lk=rows.reduce((a,r)=>a+r.lk,0),pub=!!PUBLISHED[E.id];
    const ready=lk===tot;
    return `<div class="row">${selectUI("ecrx","Exam",EXAMS.map(e=>[e.id,e.name+(PUBLISHED[e.id]?" · published":"")]),E.id)}</div>
      <div class="grid g4">${stat("Marks entered",done+" / "+tot,"class-subjects",{bar:pct(done,tot)})}${stat("Locked",lk+" / "+tot,"no change without approval",{bar:pct(lk,tot)})}
        ${stat("Pass percentage",rows.some(r=>r.pp!=null)?avgOf(rows.filter(r=>r.pp!=null).map(r=>r.pp))+"%":"—","classes with all marks")}${stat("Status",pub?"Published":"Not published",pub?"parents and students see it":"only staff see it",{tone:pub?"green":"amber"})}</div>
      ${card(pub?`<div class="row c" style="justify-content:space-between"><div><b>${esc(E.name)} results are published.</b><div class="sub">Parents and students see the marks and report card.</div></div><button class="btn" data-act="ecUnpublish" data-ex="${E.id}">Withdraw results</button></div>`
        :`<div class="row c" style="justify-content:space-between;gap:12px"><div><b>${ready?"All marks are locked. Ready to publish.":`${tot-lk} class-subjects are not locked yet.`}</b><div class="sub">${ready?"Parents and students will see the marks at once.":"Results can be published once every class-subject is entered and locked."}</div></div>
          <div class="row">${done>lk?`<button class="btn" data-act="lockAll" data-ex="${E.id}">Lock all complete (${done-lk})</button>`:""}<label class="ec-opt ec-opt-in"><input type="checkbox" id="ecTell" checked><span><b>Send a circular to parents</b></span></label><button class="btn primary" data-act="ecPublish" data-ex="${E.id}"${ready?"":" disabled"}>Publish results</button></div></div>`,"sheet")}
      ${mob(rows.map(r=>`<div class="ec-mrow"><div><b>${cl(r.c)}</b><span class="sub">${boardOf(r.c)==="CBSE"?"CBSE":"State Board"} · ${r.list.length} students${r.pp!=null?" · pass "+r.pp+"%":""}</span><span class="ec-pills">${r.done===r.subs.length?pill("Marks: all "+r.subs.length,"ok"):pill("Marks: "+r.done+" of "+r.subs.length,"warn")} ${r.lk===r.subs.length?pill("Locked","lock"):pill("Locked "+r.lk+" of "+r.subs.length,"mute")}</span></div>${r.pend.length?`<button class="btn sm" data-act="ecChase" data-c="${r.c}" data-ex="${E.id}">Remind ${r.pend.length}</button>`:""}</div>`).join(""))}${desk(table(["Class","Board","#Students","Marks entered","Locked","#Pass %","#Average %",""],rows.map(r=>`<tr><td><b>${cl(r.c)}</b></td><td>${boardOf(r.c)==="CBSE"?"CBSE":"State Board"}</td><td class="num">${r.list.length}</td>
        <td>${r.done===r.subs.length?pill("All "+r.subs.length,"ok"):pill(r.done+" of "+r.subs.length,"warn")}</td><td>${r.lk===r.subs.length?pill("Locked","lock"):pill(r.lk+" of "+r.subs.length,"mute")}</td>
        <td class="num"${r.pp!=null&&r.pp<90?' style="color:var(--red)"':""}>${r.pp==null?"—":r.pp+"%"}</td><td class="num">${r.avg==null?"—":r.avg+"%"}</td>
        <td>${r.pend.length?`<button class="btn sm" data-act="ecChase" data-c="${r.c}" data-ex="${E.id}">Remind ${r.pend.length} teacher${r.pend.length>1?"s":""}</button>`:""}</td></tr>`),860))}`;
  }};
ACT.ecChase=d=>{const E=EXAMS.find(e=>e.id===d.ex);const list=stuOf(d.c);const pend=SUBJECTS[d.c].filter(s=>!list.every(x=>!takes(x,s)||((MARKS[x.id]||{})[d.ex]||{})[s]!=null));
  pend.forEach(s=>{const t=teacherFor(d.c,s);if(t)message(tname(t),`${cl(d.c)} ${s}: ${E.name} marks are pending. Please enter them.`,"App","marks");});
  audit(`Reminded teachers of ${d.c} about ${E.name} marks`,"Staff only");toast("Reminder sent for "+pend.join(", "));};
ACT.ecPublish=d=>{
  if(!EC())return;const E=EXAMS.find(e=>e.id===d.ex);const L=LOCK[E.id]||{};
  const all=EXCL().filter(c=>EXF(E,c)).flatMap(c=>SUBJECTS[c].map(s=>c+"|"+s));if(!all.every(k=>L[k])){toast("Lock every class-subject first");return;}
  const tell=document.getElementById("ecTell");const sendIt=!tell||tell.checked;
  PUBLISHED[E.id]=true;
  if(sendIt){const total=circTotal("All parents");NOTICES.unshift({id:newId("N"),title:`${E.name} results are published`,body:`The ${E.name} results are now available in the app under Marks and report card. Please go through them with your child. For any question about a mark, meet the class in-charge.`,tag:"Exam",aud:"All parents",kind:"exam",ch:["App"],date:"Today, "+now(),by:S.user.n,read:0,total});}
  message("All parents and students",E.name+" results are published","App","exam");
  audit("Published "+E.name+" results"+(sendIt?" and sent a circular to parents":""),"Open");toast(E.name+" results published"+(sendIt?" · parents told":""));render(true);
};
ACT.ecUnpublish=d=>openModal(()=>modalFrame("Withdraw results?",`<p>Parents and students will no longer see the ${esc((EXAMS.find(e=>e.id===d.ex)||{}).name||"")} marks until you publish again.</p>`,{actions:`<button class="btn" data-act="closeModal">Keep published</button><button class="btn primary" data-act="ecUnpubYes" data-ex="${d.ex}">Withdraw</button>`}));
ACT.ecUnpubYes=d=>{PUBLISHED[d.ex]=false;closeModal();const E=EXAMS.find(e=>e.id===d.ex);audit("Withdrew "+E.name+" results","Staff only");toast("Results withdrawn");render(true);};

/* ================= exam circulars ================= */
function tplText(k,id){
  const t=EXAM_TT.find(x=>x.id===id)||EXAM_TT.filter(x=>x.status==="published").sort((a,b)=>(toDate(b.from)||0)-(toDate(a.from)||0))[0];
  const ex=t?t.exam:"the exam",dates=t?`${t.from} to ${t.to}`:"(dates)";
  return ({
    tt:[`${ex} timetable`,`The ${ex} will be held from ${dates}. The full timetable for your child's class is in the app under Exam timetable. Forenoon papers start at 9:30 am; students must be in school by 9:00 am.`],
    change:[`Change in the ${ex} timetable`,`Please note a change in the ${ex} timetable. The updated dates are in the app under Exam timetable. We regret the inconvenience.`],
    ticket:[`${ex}: hall tickets`,`Hall tickets for the ${ex} are ready. Your child's hall and seat for each paper are shown in the app under Exam timetable. Students must bring the hall ticket to every exam.`],
    rules:[`${ex}: instructions for students`,`Students must carry their hall ticket, ID card, pens, pencil, scale and eraser. Mobile phones, calculators and smart watches are not allowed in the hall. Students who come more than 15 minutes late will not be allowed to write.`],
    result:[`Results published`,`The results are now available in the app under Marks and report card. For any question about a mark, please meet the class in-charge.`],
    custom:["",""]})[k]||["",""];
}
ACT.ecCircFor=d=>{S.ui.ecTpl=d.tpl;S.ui.ecTplId=d.id;S.ui.ecFill=tplText(d.tpl,d.id);closeModal();go("eccirc");};
PAGES.eccirc={name:"Exam circulars",icon:"bell",mod:"parents",title:"Exam circulars",sub:"Send exam circulars to parents of the whole school, a board or one class, and see who has read them.",
  view(){
    const k=S.ui.ecTpl||"tt";const [ti,bo]=S.ui.ecFill||tplText(k,S.ui.ecTplId);
    const aud=["All parents","Faculty and parents","Matric board parents","CBSE board parents",...EXCL().map(cl)];
    const audL=a=>a==="Matric board parents"?"State Board parents":a;
    const sent=NOTICES.filter(n=>n.kind==="exam");
    return `<div class="grid split">${card(`<form data-form="ecCircSend" class="formgrid">
        <div class="field full"><label for="t0">Start from</label><select id="t0" data-chg="ecTpl">${opts([["tt","Exam timetable"],["change","Change in timetable"],["ticket","Hall tickets"],["rules","Exam instructions"],["result","Results published"],["custom","Blank"]],k)}</select></div>
        <div class="field full"><label for="t1">Title</label><input id="t1" name="title" value="${esc(ti)}" required></div>
        <div class="field full"><label for="t2">Message</label><textarea id="t2" name="body" rows="6" class="grow" required>${esc(bo)}</textarea></div>
        <div class="field"><label for="t3">Send to</label><select id="t3" name="aud">${aud.map(a=>`<option value="${esc(a)}">${esc(audL(a))}</option>`).join("")}</select></div>
        <div class="field"><label for="t4">Attachment (optional)</label><input id="t4" type="file" name="file"></div>
        <div class="field full"><span class="flabel">Channels</span><div class="checks">${["App","SMS","WhatsApp","Email"].map((c,i)=>`<label><input type="checkbox" name="ch_${c}"${i<1?" checked":""}> ${c}</label>`).join("")}</div></div>
        <div class="field"><button class="btn primary">Send circular</button></div></form>`)}
      <div class="block">${note("Who gets it","Parents see it under Circulars in their app and mark it read. “Faculty and parents” also reaches every faculty member.","pink")}${note("SMS and WhatsApp","These are logged here. Sending by SMS or WhatsApp needs the school's message account, which is not set up yet.","amber")}</div></div>
      ${block("Exam circulars sent",sent.length?table(["Circular","To","Sent","Read by"],sent.map(n=>`<tr><td class="wrap"><b>${esc(n.title)}</b><div class="sub">${esc(n.body)}</div>${n.attach?`<div class="sub">📎 ${fileLink(n.attach)}</div>`:""}</td><td>${esc(audL(n.aud))}</td><td>${esc(n.date)}<div class="sub">${esc(n.by)}</div></td><td style="min-width:140px"><div class="meter"><i style="width:${pct(readCount(n),n.total)}%"></i></div><span class="sub">${readCount(n)} of ${n.total}</span></td></tr>`),760):`<p class="sub">No exam circulars yet.</p>`)}`;
  }};
ACT.ecTpl=(d,el)=>{S.ui.ecTpl=el.value;S.ui.ecFill=tplText(el.value,S.ui.ecTplId);render(true);};
FORM.ecCircSend=async(d,f)=>{
  if(!d.title||!d.body){toast("Enter a title and message");return;}
  const ch=["App","SMS","WhatsApp","Email"].filter(c=>d["ch_"+c]);if(!ch.length){toast("Choose at least one channel");return;}
  let attach=null;const fe=f.querySelector("input[type=file]");if(fe&&fe.files&&fe.files[0]){try{const r=await uploadFile(fe.files[0]);attach={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  const total=circTotal(d.aud);
  NOTICES.unshift({id:newId("N"),title:d.title,body:d.body,tag:"Exam",aud:d.aud,kind:"exam",ch,date:"Today, "+now(),by:S.user.n,read:0,total,...(attach?{attach}:{})});
  message(d.aud,d.title,ch.join(" + "),"exam");audit("Sent exam circular to "+d.aud+": "+d.title,"Open");S.ui.ecFill=null;S.ui.ecTpl="tt";toast(`Sent to ${total} by ${ch.join(", ")}`);render(true);queueFlush();
};

/* ================= what faculty and families see ================= */
window.famExamTT=function(st){
  const pub=EXAM_TT.filter(t=>t.status==="published");markSeen(S.user.id);
  if(!pub.length)return note("Nothing published yet","You will see the exam timetable here when the school publishes it.","blue");
  const seat=(t,r)=>{const A=HALL_ALLOC[t.id+"|"+r.date+"|"+r.session];if(!A)return null;for(const h of A.halls){const x=(h.seats||[]).find(y=>y.sid===st.id);if(x)return hallName(h.hall)+" · seat "+x.seat;}return null;};
  return pub.map(t=>{const rows=pubRows(t).filter(r=>r.cls===st.cls&&writes(st,r.sub)).sort(byDate);if(!rows.length)return "";
    const g=SENIOR(st.cls)&&typeof groupOf==="function"?groupOf(st):null;
    return block(esc(t.exam)+" · "+cl(st.cls)+(g?" · "+esc(g.name):""),table(["Date","Session","Paper","Hall and seat"],rows.map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${sessLabel(r.session)}</td><td>${esc(r.sub)}</td><td>${esc(seat(t,r)||r.room||"To be announced")}</td></tr>`),520));}).join("");
};
{
  const base=PAGES.texamtt.view;
  PAGES.texamtt.view=function(){
    const id=me().id,mine=[];
    Object.values(HALL_ALLOC).forEach(a=>{const t=EXAM_TT.find(x=>x.id===a.ett);if(!t||t.status!=="published"||!seatOk(t))return;a.halls.forEach(h=>{if(h.invig===id)mine.push({t,a,h});});});
    mine.sort((x,y)=>byDate({date:x.a.date,session:x.a.session,cls:""},{date:y.a.date,session:y.a.session,cls:""}));
    const rooms=[];EXAM_TT.filter(t=>t.status==="published").forEach(t=>{const P=pubRows(t);
      (t.rows||[]).forEach(r=>{if(r.invig!==id||HALL_ALLOC[t.id+"|"+r.date+"|"+r.session])return;
        if(!P.some(x=>x.cls===r.cls&&x.date===r.date&&x.session===r.session&&x.sub===r.sub))return;rooms.push({t,r});});});
    rooms.sort((x,y)=>byDate(x.r,y.r));
    const roomHtml=rooms.length?block("Your invigilation",table(["Date","Session","Exam","Class","Paper","Room"],rooms.map(({t,r})=>`<tr><td><b>${esc(r.date)}</b></td><td>${r.session}</td><td>${esc(t.exam)}</td><td>${cl(r.cls)}</td><td>${esc(r.sub)}</td><td>${esc(r.room||"")}</td></tr>`),560),"from Exam work"):"";
    if(rooms.length&&!mine.length)return roomHtml;
    return roomHtml+(mine.length?block("Your hall duties",table(["Date","Session","Exam","Hall","#Students"],mine.map(({t,a,h})=>`<tr><td><b>${esc(a.date)}</b></td><td>${a.session}</td><td>${esc(t.exam)}</td><td>${esc(hallName(h.hall))}</td><td class="num">${h.seats.length}</td></tr>`),520),"from Exam work"):note("No exam hall duty yet","When Exam work publishes an exam timetable and gives you a hall to watch, it shows here.","blue"));
  };
}
/* ---------- printing: the app page is hidden when printing, so print a clean sheet made for paper ---------- */
function printOut(html,orient){
  let el=document.getElementById("ecPrint");if(!el){el=document.createElement("div");el.id="ecPrint";document.body.appendChild(el);}
  el.innerHTML=`<style>@page{size:A4 ${orient||"portrait"};margin:12mm}</style>`+html;document.body.classList.add("ec-printing");
  const done=()=>{document.body.classList.remove("ec-printing");el.innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);setTimeout(()=>window.print(),60);
}
const doorList=A=>{const door={};A.halls.forEach(h=>h.seats.forEach(x=>{const st=sById(x.sid);if(!st)return;const d=door[st.cls]=door[st.cls]||{};(d[h.hall]=d[h.hall]||[]).push(st.roll);}));return door;};
const spanOf=l=>{l=l.slice().sort((a,b)=>a-b);const out=[];let a=l[0],p=l[0];for(const n of l.slice(1).concat([null])){if(n===p+1){p=n;continue;}out.push(a===p?a:a+"–"+p);a=p=n;}return out.join(", ");};
ACT.ecPrintSeat=d=>{
  if(d&&d.k)S.ui.echS=d.k;const {t,s,key}=curAlloc(),A=HALL_ALLOC[key];if(d&&d.k)S.ui.echS="";if(!A){toast("Allocate the seats first");return;}
  const head=sub=>`<div class="pr-hd">${logoImg("pr-logo")}<div><b>${esc(SCHOOL.name)}</b><span>${esc(t.exam)} · ${esc(s.date)} · ${sessLabel(s.session)}</span></div><em>${sub}</em></div>`;
  const door=doorList(A);
  let html=`<section class="pr-page">${head("Seating plan")}<h3>Where each class sits</h3>
    <table class="pr-tb"><thead><tr><th>Class</th><th>Paper</th><th>Hall and roll numbers</th></tr></thead><tbody>${Object.keys(door).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(c2=>`<tr><td><b>${cl(c2)}</b></td><td>${esc((t.rows.find(r=>r.cls===c2&&r.date===s.date&&r.session===s.session)||{}).sub||"")}</td><td>${Object.entries(door[c2]).map(([h,l])=>`<b>${esc(hallName(h))}</b>: ${spanOf(l)}`).join(" · ")}</td></tr>`).join("")}</tbody></table>
    <h3>Halls</h3><table class="pr-tb"><thead><tr><th>Hall</th><th>Students</th><th>Invigilator</th></tr></thead><tbody>${A.halls.map(h=>`<tr><td><b>${esc(hallName(h.hall))}</b></td><td>${h.seats.length}</td><td>${esc(h.invig?nameOf(h.invig):"—")}</td></tr>`).join("")}</tbody></table></section>`;
  A.halls.forEach(h=>{const H=HALLS.find(x=>x.id===h.hall)||{cap:h.seats.length,cols:5,name:h.hall},bySeat={};h.seats.forEach(x=>bySeat[x.seat]=x);const cells=[];
    for(let n=1;n<=H.cap;n++){const x=bySeat[n],st=x&&sById(x.sid);cells.push(st?`<div class="pr-seat"><i>${n}</i><b>${esc(st.cls)} · Roll ${st.roll}</b><span>${esc(st.name)}</span></div>`:`<div class="pr-seat empty"><i>${n}</i></div>`);}
    html+=`<section class="pr-page">${head(esc(H.name))}<div class="pr-meta"><span>Invigilator: <b>${esc(h.invig?nameOf(h.invig):"________________")}</b></span><span>Students: <b>${h.seats.length}</b></span><span>Present: ______ Absent: ______</span></div>
      <div class="pr-front">Front of the hall · board</div><div class="pr-grid" style="--cols:${H.cols||5}">${cells.join("")}</div>
      <div class="pr-sign"><span>Invigilator's signature</span><span>Exam work</span></div></section>`;});
  printOut(html,"portrait");
};
ACT.ecPrintTickets=()=>{
  const t=EXAM_TT.find(x=>x.id===S.ui.echE);if(!t)return;if(NEEDS_OK()&&!seatOk(t)){toast("Hall tickets are printed after the principal approves the seating plan");return;}const c2=tab("echC",EXCL()[0]),rows=t.rows.filter(r=>r.cls===c2).sort(byDate);
  const seatOf=(sid,r)=>{const A=HALL_ALLOC[t.id+"|"+r.date+"|"+r.session];if(!A)return null;for(const h of A.halls){const x=h.seats.find(y=>y.sid===sid);if(x)return hallName(h.hall)+" · seat "+x.seat;}return null;};
  printOut(`<div class="pr-tickets">${stuOf(c2).map(st=>ticketCard(t,st,rows,seatOf)).join("")}</div>`,"portrait");
};
READ_ACTS.add("echSelB");READ_ACTS.add("echSelG");READ_ACTS.add("echSelH");READ_ACTS.add("echShowH");READ_ACTS.add("ecPrintSeat");READ_ACTS.add("ecPrintTickets");
/* ================= exam settings: marks entry deadline and locking ================= */
/* when marks entry for an exam closes: the deadline date and time, shared with the teacher page and the server */
window.entryDue=E=>{const d=E&&toDate(E.deadline);if(!d)return null;const [h,m]=String(E.dtime||"17:00").split(":").map(Number);d.setHours(h||0,m||0,0,0);return d;};
window.entryOpen=E=>{if(!E)return false;const open=E.entry?E.entry==="open":E.state==="Marks entry";if(!open)return false;const due=entryDue(E);return !(due&&E.autoLock!==false&&new Date()>due);};
const allKeys=()=>CLASSES.flatMap(c=>SUBJECTS[c].map(s=>c+"|"+s));
const lockedN=ex=>allKeys().filter(k=>(LOCK[ex]||{})[k]).length;
const enteredN=ex=>allKeys().filter(k=>{const [c,s]=k.split("|");const l=stuOf(c);return l.length&&l.every(x=>!takes(x,s)||(MARKS[x.id]||{})[ex]&&MARKS[x.id][ex][s]!=null);}).length;
const syncState=E=>{const all=allKeys().length,lk=lockedN(E.id);E.state=lk===all?"Locked":entryOpen(E)?"Marks entry":E.entry==="closed"||E.deadline?"Entry closed":E.state;};
const isoOf=s=>{const x=toDate(s);return x?`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`:"";};
const entryPill=E=>{const all=allKeys().length,lk=lockedN(E.id);if(lk===all)return pill("All marks locked","lock");if(entryOpen(E))return pill("Open for marks entry","ok");
  const due=entryDue(E),open=E.entry?E.entry==="open":E.state==="Marks entry";if(open&&due&&new Date()>due)return pill("Closed · deadline passed","warn");return E.entry==="closed"?pill("Closed","warn"):pill("Not open yet","mute");};
PAGES.ecset={name:"Exam settings",icon:"gear",mod:"exams",title:"Exam settings",sub:"Set when teachers must finish entering marks, close or reopen marks entry, and lock marks so they can't be changed.",
  view(){
    const cur=EXAMS.find(e=>e.id===S.ui.ecsE)||EXAMS.find(e=>entryOpen(e))||EXAMS.find(e=>e.state==="Marks entry")||EXAMS[0];S.ui.ecsE=cur.id;
    const E=cur,all=allKeys().length,lk=lockedN(E.id),en=enteredN(E.id),due=entryDue(E),open=entryOpen(E);
    const left=due?Math.round((due-new Date())/36e5):null;
    const when=due?`${esc(E.deadline)} at ${esc(E.dtime||"17:00")}`+(left!=null?(left>0?` · ${left>=48?Math.round(left/24)+" days":left+" hours"} left`:" · passed"):""):"No deadline set";
    const tabs=`<div class="ec-extabs">${EXAMS.map(e=>`<button class="qpchip" data-ui="ecsE:${e.id}" aria-pressed="${e.id===E.id}">${esc(e.name)}</button>`).join("")}</div>`;
    const grades=[...new Set(CLASSES.map(gOf))];
    return tabs+`
      ${card(`<div class="row c" style="justify-content:space-between;gap:10px"><div><b style="font-size:17px">${esc(E.name)}</b> ${entryPill(E)}<div class="sub">${esc(E.from)} – ${esc(E.to)} · out of ${E.max}</div></div>
        <div class="row">${open?`<button class="btn" data-act="ecsClose">Close marks entry now</button>`:`<button class="btn primary" data-act="ecsOpen"${lk===all?" disabled":""}>Open marks entry</button>`}</div></div>
        <div class="grid g3" style="margin-top:12px">${stat("Deadline",due?esc(E.deadline):"—",due?esc(E.dtime||"17:00")+(left!=null?(left>0?" · "+(left>=48?Math.round(left/24)+" days":left+" hours")+" left":" · passed"):""):"not set")}
          ${stat("Marks entered",en+" / "+all,"class-subjects complete",{bar:pct(en,all)})}${stat("Locked",lk+" / "+all,"class-subjects",{bar:pct(lk,all)})}</div>`,"sheet")}
      ${block("Marks entry deadline",card(`<form data-form="ecsDeadline" class="formgrid">
        <div class="field"><label for="sd1">Last date</label><input id="sd1" name="date" type="date" value="${isoOf(E.deadline)}" required></div>
        <div class="field"><label for="sd2">Last time</label><input id="sd2" name="time" type="time" value="${esc(E.dtime||"17:00")}" required></div>
        <div class="field full"><label class="ec-opt"><input type="checkbox" name="auto"${E.autoLock!==false?" checked":""}><span><b>Close marks entry automatically</b><small>Teachers can't enter marks after the deadline.</small></span></label></div>
        <div class="field full"><label class="ec-opt"><input type="checkbox" name="tell" checked><span><b>Tell all teachers</b><small>They get an app message with the deadline.</small></span></label></div>
        <div class="field"><button class="btn primary">Save deadline</button></div></form>
        <p class="sub" style="margin-top:8px">Now: ${when}. After the deadline teachers can't enter or change marks; they can only ask Exam work for a change.</p>`))}
      ${block("Lock marks",card(`<p class="sub" style="margin-top:0">Locked marks can't be changed by teachers, even when entry is open. A teacher can only send a change request, which Exam work approves. Results can be published once every class-subject is locked.</p>
        <div class="row" style="margin-top:8px"><button class="btn primary" data-act="ecsLockAll"${lk===all?" disabled":""}>Lock all marks${lk<all?` (${all-lk} left)`:""}</button>
          <button class="btn" data-act="ecsLockDone"${en===0?" disabled":""}>Lock only complete class-subjects</button>
          <button class="btn" data-act="ecsUnlockAll"${lk===0?" disabled":""}>Unlock all</button></div>`))}
      ${(()=>{const reqs=APPROVALS.filter(a=>a.type==="marks"&&a.status!=="done"&&a.chain[a.step]==="exam");
        return block("Marks change requests"+(reqs.length?" · "+reqs.length+" waiting":""),reqs.length?table(["Request","Details","Status","Time limit","Action"],approvalRows(reqs)):`<p class="sub">No requests waiting. When a teacher asks to change a locked mark, it appears here for you to approve or reject.</p>`);})()}
      ${block("Lock by class",card(`<div class="ec-lockgrid">${grades.map(g=>{const keys=allKeys().filter(k=>gOf(k.split("|")[0])===g),n=keys.filter(k=>(LOCK[E.id]||{})[k]).length,done=n===keys.length;
          return `<div class="ec-lockc"><div><b>Class ${esc(g)}</b><span class="sub">${n} of ${keys.length} locked</span></div><button class="btn sm${done?"":" primary"}" data-act="ecsLockG" data-g="${esc(g)}" data-on="${done?0:1}">${done?"Unlock":"Lock"}</button></div>`;}).join("")}</div>`),"both sections of each class")}`;
  }};
const EX=()=>EXAMS.find(e=>e.id===S.ui.ecsE);
const fmtDue=E=>`${E.deadline} at ${E.dtime||"17:00"}`;
FORM.ecsDeadline=d=>{if(!EC())return;const E=EX();if(!E||!d.date){toast("Choose the last date");return;}
  E.deadline=isoShort(d.date);E.dtime=d.time||"17:00";E.autoLock=!!d.auto;if(!E.entry)E.entry=E.state==="Marks entry"?"open":"closed";syncState(E);
  if(d.tell)message("All teachers",`${E.name}: marks entry closes ${fmtDue(E)}. Enter and save your marks before then.`,"App","exam");
  audit(`Set ${E.name} marks deadline to ${fmtDue(E)}${E.autoLock?" (closes automatically)":""}`,"Staff only");toast(`Deadline saved · ${fmtDue(E)}${d.tell?" · teachers told":""}`);render(true);};
ACT.ecsOpen=()=>{if(!EC())return;const E=EX();if(!E)return;const due=entryDue(E);
  if(due&&new Date()>due&&E.autoLock!==false){toast("The deadline has passed. Set a later deadline first");return;}
  E.entry="open";syncState(E);message("All teachers",`${E.name}: marks entry is open${E.deadline?" until "+fmtDue(E):""}.`,"App","exam");audit(`Opened marks entry for ${E.name}`,"Staff only");toast("Marks entry is open");render(true);};
ACT.ecsClose=()=>{if(!EC())return;const E=EX();if(!E)return;E.entry="closed";syncState(E);audit(`Closed marks entry for ${E.name}`,"Staff only");toast("Marks entry closed · teachers can no longer change marks");render(true);};
const setLocks=(E,keys,on)=>{LOCK[E.id]=LOCK[E.id]||{};keys.forEach(k=>{if(on)LOCK[E.id][k]=true;else delete LOCK[E.id][k];});syncState(E);};
ACT.ecsLockAll=()=>openModal(()=>modalFrame("Lock all marks?",`<p>Every class-subject of ${esc(EX().name)} is locked, including ones where some marks are still missing. Teachers then need your approval to change any mark.</p>`,{actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="ecsLockAllYes">Lock all</button>`}));
ACT.ecsLockAllYes=()=>{if(!EC())return;const E=EX();setLocks(E,allKeys(),true);closeModal();audit(`Locked all marks of ${E.name}`,"Staff only");toast("All marks locked");render(true);};
ACT.ecsLockDone=()=>{if(!EC())return;const E=EX();const keys=allKeys().filter(k=>{const [c,s]=k.split("|");const l=stuOf(c);return l.length&&l.every(x=>!takes(x,s)||((MARKS[x.id]||{})[E.id])&&MARKS[x.id][E.id][s]!=null);});
  const n=keys.filter(k=>!(LOCK[E.id]||{})[k]).length;setLocks(E,keys,true);audit(`Locked ${n} complete class-subjects of ${E.name}`,"Staff only");toast(n?n+" complete class-subjects locked":"Every complete class-subject is already locked");render(true);};
ACT.ecsUnlockAll=()=>openModal(()=>modalFrame("Unlock all marks?",`<p>Teachers can change ${esc(EX().name)} marks again while marks entry is open.${PUBLISHED[EX().id]?" <b>These results are already published</b>; parents will see any change.":""}</p>`,{actions:`<button class="btn" data-act="closeModal">Keep locked</button><button class="btn primary" data-act="ecsUnlockYes">Unlock all</button>`}));
ACT.ecsUnlockYes=()=>{if(!EC())return;const E=EX();setLocks(E,allKeys(),false);closeModal();audit(`Unlocked all marks of ${E.name}`,"Staff only");toast("All marks unlocked");render(true);};
ACT.ecsLockG=d=>{if(!EC())return;const E=EX();const keys=allKeys().filter(k=>gOf(k.split("|")[0])===d.g);setLocks(E,keys,d.on==="1");
  audit(`${d.on==="1"?"Locked":"Unlocked"} Class ${d.g} marks of ${E.name}`,"Staff only");toast(`Class ${d.g} ${d.on==="1"?"locked":"unlocked"}`);render(true);};
PAGES.ecset.view=(v=>function(){return `<div class="ec-page">${v.apply(this,arguments)}</div>`;})(PAGES.ecset.view);

/* ================= principal approval =================
   Exam work prepares the work; anything that reaches teachers, parents or students, or changes marks rules,
   goes to the principal first and happens when the principal approves it. The principal acts directly.
   Drafts, filling dates, trying seating, halls and reminders to teachers need no approval. */
APPROVAL_TYPES.ecact="Exam work";
const NEEDS_OK=()=>S.role!=="principal";
const TT=id=>EXAM_TT.find(x=>x.id===id);
const cloneJ=v=>JSON.parse(JSON.stringify(v==null?null:v));
const ecReqs=()=>APPROVALS.filter(a=>a.type==="ecact"&&a.data);
const ecWait=key=>ecReqs().find(a=>a.status!=="done"&&a.data.key===key);
/* families see the rows the principal approved; Exam work keeps editing its own copy */
window.pubRows=t=>(t.status==="published"&&t.pub&&t.pub.rows)||t.rows||[];
/* the invigilator is left out: families don't see it, and a swap reaches the teacher at once */
const rowKey=rows=>(rows||[]).map(r=>[r.date,r.session,r.cls,r.sub,r.room].join("|")).sort().join(";");
const ttChanged=t=>t.status==="published"&&!!t.pub&&rowKey(t.pub.rows)!==rowKey(t.rows);
const pubFix=()=>EXAM_TT.forEach(t=>{if(t.status==="published"&&!t.pub)t.pub={rows:cloneJ(t.rows||[]),at:t.at||""};});
/* seating: the same signature as seatSig() in server/rules.js */
window.seatSig=t=>{const s=JSON.stringify(Object.keys(HALL_ALLOC).filter(k=>k.startsWith(t.id+"|")).sort().map(k=>[k,((HALL_ALLOC[k]||{}).halls||[]).map(h=>[h.hall,h.invig||"",(h.seats||[]).map(x=>[x.sid,x.seat])])]));
  let h=5381;for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return h.toString(36)+"."+s.length;};
const hasSeats=t=>Object.keys(HALL_ALLOC).some(k=>k.startsWith(t.id+"|"));
window.seatOk=t=>!!(t&&t.seatSig&&t.seatSig===seatSig(t));
const seatFacts=t=>{const ks=Object.keys(HALL_ALLOC).filter(k=>k.startsWith(t.id+"|"));const n=ks.reduce((a,k)=>a+HALL_ALLOC[k].halls.reduce((b,h)=>b+h.seats.length,0),0);
  const hs=new Set(ks.flatMap(k=>HALL_ALLOC[k].halls.map(h=>h.hall)));return `${ks.length} of ${sessionsOf(t).length} sessions · ${n} seats · ${hs.size} halls`;};
const allKeysOf=E=>EXCL().filter(c=>!E||EXF(E,c)).flatMap(c=>SUBJECTS[c].map(s=>c+"|"+s));
const lockKeys=(E,d)=>d.scope==="g"?allKeysOf(E).filter(k=>gOf(k.split("|")[0])===d.g)
  :d.scope==="done"?allKeysOf(E).filter(k=>{const [c,s]=k.split("|");const l=stuOf(c);return l.length&&l.every(x=>!takes(x,s)||((MARKS[x.id]||{})[E.id])&&MARKS[x.id][E.id][s]!=null);}):allKeysOf(E);
const exOf=id=>EXAMS.find(e=>e.id===id);

/* what each request does once the principal approves it: check() says why it can't be done now */
const EC_DO={
  ttPub:{check:d=>{const t=TT(d.id);if(!t)return "This timetable was deleted";if(!(t.rows||[]).length)return "It has no papers";const b=clashes(t.rows);return b.length?"It has two papers on one day: "+b[0]:null;},
    run:(d,by)=>{const t=TT(d.id),first=t.status!=="published";t.status="published";t.at=TODAY.short;t.pub={rows:cloneJ(t.rows),at:TODAY.short};t.history=t.history||[];
      t.history.push(["Today "+now(),me().n,(first?"Published":"Changes published")+(by?" · asked by "+nameOf(by):"")]);
      message("All faculty, parents and students",t.exam+(first?" timetable is published":" timetable has changed. See the new dates in the app."),"App","exam");
      audit((first?"Published exam timetable ":"Published changes to exam timetable ")+t.exam,"Open");}},
  ttUnpub:{check:d=>{const t=TT(d.id);return t&&t.status==="published"?null:"It is not published";},
    run:(d,by)=>{const t=TT(d.id);t.status="draft";delete t.pub;t.history=t.history||[];t.history.push(["Today "+now(),me().n,"Withdrawn"+(by?" · asked by "+nameOf(by):"")]);audit("Withdrew exam timetable "+t.exam,"Staff only");}},
  ttDel:{check:d=>TT(d.id)?null:"It is already deleted",
    run:d=>{const i=EXAM_TT.findIndex(x=>x.id===d.id),t=EXAM_TT[i];EXAM_TT.splice(i,1);Object.keys(HALL_ALLOC).filter(k=>k.startsWith(t.id+"|")).forEach(k=>delete HALL_ALLOC[k]);if(S.ui.ecEdit===t.id)S.ui.ecEdit=null;audit("Deleted exam timetable "+t.exam,"Staff only");}},
  seat:{check:d=>{const t=TT(d.id);if(!t)return "This timetable was deleted";if(!hasSeats(t))return "No seats are allocated";return seatSig(t)!==d.sig?"Exam work changed the seating after sending it. It has to send it again":null;},
    run:d=>{const t=TT(d.id);t.seatSig=d.sig;if(t.status==="published")message("All faculty, parents and students",`${t.exam}: halls and seats are ready. See them under Exam timetable.`,"App","exam");audit("Approved the seating plan for "+t.exam,"Staff only");}},
  resPub:{check:d=>{const E=exOf(d.ex);if(!E)return "Unknown exam";if(PUBLISHED[E.id])return "These results are already published";const L=LOCK[E.id]||{};return allKeysOf(E).every(k=>L[k])?null:"Some class-subjects are not locked";},
    run:d=>{const E=exOf(d.ex);PUBLISHED[E.id]=true;
      if(d.tell){const total=circTotal("All parents");NOTICES.unshift({id:newId("N"),title:`${E.name} results are published`,body:`The ${E.name} results are now available in the app under Marks and report card. Please go through them with your child. For any question about a mark, meet the class in-charge.`,tag:"Exam",aud:"All parents",kind:"exam",ch:["App"],date:"Today, "+now(),by:S.user.n,read:0,total});}
      message("All parents and students",E.name+" results are published","App","exam");audit("Published "+E.name+" results"+(d.tell?" and sent a circular to parents":""),"Open");}},
  resUnpub:{check:d=>PUBLISHED[d.ex]?null:"They are not published",run:d=>{PUBLISHED[d.ex]=false;audit("Withdrew "+exOf(d.ex).name+" results","Staff only");}},
  circ:{run:(d,by)=>{const n=d.n,total=circTotal(n.aud);NOTICES.unshift({...n,id:newId("N"),date:"Today, "+now(),by:by?nameOf(by):S.user.n,read:0,total});message(n.aud,n.title,n.ch.join(" + "),"exam");audit("Sent exam circular to "+n.aud+": "+n.title,"Open");}},
  deadline:{check:d=>exOf(d.ex)?null:"Unknown exam",
    run:d=>{const E=exOf(d.ex);E.deadline=d.deadline;E.dtime=d.dtime;E.autoLock=d.auto;if(!E.entry)E.entry=E.state==="Marks entry"?"open":"closed";syncState(E);
      if(d.tell)message("All teachers",`${E.name}: marks entry closes ${E.deadline} at ${E.dtime}. Enter and save your marks before then.`,"App","exam");
      audit(`Set ${E.name} marks deadline to ${E.deadline} at ${E.dtime}`,"Staff only");}},
  entry:{check:d=>{const E=exOf(d.ex);if(!E)return "Unknown exam";const due=entryDue(E);return d.open&&due&&new Date()>due&&E.autoLock!==false?"The deadline has passed. Set a later deadline first":null;},
    run:d=>{const E=exOf(d.ex);E.entry=d.open?"open":"closed";syncState(E);if(d.open)message("All teachers",`${E.name}: marks entry is open${E.deadline?" until "+E.deadline+" at "+(E.dtime||"17:00"):""}.`,"App","exam");
      audit(`${d.open?"Opened":"Closed"} marks entry for ${E.name}`,"Staff only");}},
  lock:{check:d=>exOf(d.ex)?null:"Unknown exam",
    run:d=>{const E=exOf(d.ex),keys=lockKeys(E,d);LOCK[E.id]=LOCK[E.id]||{};keys.forEach(k=>{if(d.on)LOCK[E.id][k]=true;else delete LOCK[E.id][k];});syncState(E);
      audit(`${d.on?"Locked":"Unlocked"} ${d.scope==="g"?"Class "+d.g:d.scope==="done"?"complete class-subjects of":"all"} marks${d.scope==="done"?"":" of"} ${E.name}`,"Staff only");}}
};
window.EC_DO=EC_DO;

/* Exam work asks; the principal does it at once */
function ecAsk(kind,key,title,what,data,doneMsg){
  const job=EC_DO[kind],d={kind,key,what,...data};
  const why=job.check&&job.check(d);if(why){toast(why);return;}
  if(!NEEDS_OK()){job.run(d,null);closeModal();toast(doneMsg||"Done");render(true);return;}
  const w=ecWait(key);
  if(w&&kind==="seat"){w.data={...w.data,sig:d.sig,what};w.title=title;closeModal();toast("Your latest seating is sent to the principal");render(true);return;}
  if(w){closeModal();toast("Already sent · waiting for the principal");return;}
  newApproval("ecact",title,["principal"],"1 working day",d);
  closeModal();toast("Sent to the principal · it happens when the principal approves");render(true);
}
/* the principal's approval runs the action */
{
  const old=decide;
  decide=function(id,ok){
    const a=APPROVALS.find(x=>x.id===id);
    if(!a||a.type!=="ecact"||a.status==="done")return old(id,ok);
    const job=EC_DO[a.data.kind];
    if(ok&&job){const why=job.check&&job.check(a.data);if(why){
      /* v78: the timetable or exam it is about no longer exists: close the request instead of leaving it stuck */
      if(/deleted|Unknown exam|no longer/i.test(why)){a.status="done";a.result="Withdrawn";a.doneBy=S.user.n;a.doneAt=new Date().toLocaleString("en-IN");
        audit("Closed "+a.id+" · "+a.title+" ("+why+")","Staff only");toast("Closed: "+why+". Nothing to approve.");render(true);if(typeof queueFlush==="function")queueFlush();return;}
      toast("Can't approve: "+why);return;}}
    old(id,ok);
    if(ok&&a.status==="done"&&a.result==="Approved"&&job){try{job.run(a.data,a.by);}catch(e){console.error(e);toast("Approved, but it could not be done: "+e.message);}render(true);}
  };
  const oldDetail=apDetail;
  apDetail=function(a){
    if(a.type!=="ecact")return oldDetail(a);
    const d=a.data||{},see=["ttPub","ttDel","ttUnpub","seat","circ"].includes(d.kind)?` <button class="btn sm" data-act="ecReqSee" data-id="${a.id}">See</button>`:"";
    return esc(d.what||"")+see;
  };
}
ACT.ecReqSee=d=>{
  const a=APPROVALS.find(x=>x.id===d.id);if(!a)return;const x=a.data,t=TT(x.id);let body;
  if(x.kind==="circ")body=`<p><b>${esc(x.n.title)}</b></p><p>${esc(x.n.body)}</p><p class="sub">To ${esc(x.n.aud)} · by ${esc(x.n.ch.join(", "))}${x.n.attach?" · attachment "+esc(x.n.attach.name):""}</p>`;
  else if(!t)body=`<p class="sub">This timetable no longer exists.</p>`;
  else if(x.kind==="seat")body=table(["Date","Session","Halls","Students"],sessionsOf(t).map(s=>{const A=HALL_ALLOC[allocKey(t,s)];return `<tr><td><b>${esc(s.date)}</b></td><td>${s.session}</td><td class="wrap">${A?A.halls.map(h=>esc(hallName(h.hall))+" ("+h.seats.length+")").join(", "):"not seated"}</td><td class="num">${A?A.halls.reduce((n,h)=>n+h.seats.length,0):0}</td></tr>`;}),520);
  else body=(x.kind==="ttPub"&&t.pub&&ttChanged(t)?`<p class="sub">Changed papers are shown below. Families now see the old version.</p>`:"")+ettTable(t);
  openModal(()=>modalFrame(esc(a.title),body,{sub:esc(x.what||""),actions:canAct(a)?`<button class="btn primary" data-act="ecReqOk" data-id="${a.id}">Approve</button><button class="btn danger" data-act="ecReqNo" data-id="${a.id}">Reject</button>`:`<button class="btn" data-act="closeModal">Close</button>`}));
};
ACT.ecReqOk=d=>{closeModal();decide(d.id,true);};
ACT.ecReqNo=d=>{closeModal();decide(d.id,false);};

/* ---------- Exam work's buttons now send requests ---------- */
const sendWord=(principal,direct)=>NEEDS_OK()?principal:direct;
const ttState=t=>{const w=ecWait("tt:"+t.id);return w?" "+pill("Waiting for the principal","info"):ttChanged(t)?" "+pill("Changes not published","warn"):"";};
function pubBtns(t,bad,sm){
  const b=sm?"btn sm":"btn primary",dis=bad.length||!(t.rows||[]).length?" disabled":"";
  if(ecWait("tt:"+t.id))return `<span class="sub">Sent to the principal</span>`;
  if(t.status!=="published")return `<button class="${b}" data-act="ecPub" data-id="${t.id}"${dis}>${sendWord("Send to the principal to publish",sm?"Publish":"Publish to faculty, parents and students")}</button>`;
  return (ttChanged(t)?`<button class="${b}" data-act="ecPub" data-id="${t.id}"${dis}>${sendWord("Send changes to the principal","Publish changes")}</button>`:"")+`<button class="btn${sm?" sm":""}" data-act="ecUnpub" data-id="${t.id}">${sendWord("Ask to withdraw","Withdraw")}</button>`;
}
ACT.ecPub=d=>{const t=TT(d.id);if(!t||!EC())return;pubFix();const first=t.status!=="published";
  ecAsk("ttPub","tt:"+t.id,(first?"Publish exam timetable: ":"Publish changes to the timetable: ")+t.exam,`${(t.rows||[]).length} papers · ${new Set((t.rows||[]).map(r=>gOf(r.cls))).size} classes · ${t.from} – ${t.to}`,{id:t.id},first?"Published to faculty, parents and students":"Changes published");};
ACT.ecUnpub=d=>{const t=TT(d.id);if(!t||!EC())return;openModal(()=>modalFrame("Withdraw this timetable?",`<p>Faculty, parents and students will no longer see <b>${esc(t.exam)}</b>.${NEEDS_OK()?" This is sent to the principal and happens when the principal approves.":""}</p>`,{actions:`<button class="btn" data-act="closeModal">Keep it</button><button class="btn primary" data-act="ecUnpubGo" data-id="${t.id}">${sendWord("Send to the principal","Withdraw")}</button>`}));};
ACT.ecUnpubGo=d=>{const t=TT(d.id);if(!t)return;ecAsk("ttUnpub","tt:"+t.id,"Withdraw exam timetable: "+t.exam,"Faculty, parents and students will no longer see it",{id:t.id},"Withdrawn · faculty and families no longer see it");};
{const oldDel=ACT.ecDelYes;ACT.ecDelYes=d=>{const t=TT(d.id);if(!t)return;
  if(t.status!=="published")return oldDel(d);
  ecAsk("ttDel","tt:"+t.id,"Delete published exam timetable: "+t.exam,`${(t.rows||[]).length} papers · its hall seating is removed too`,{id:t.id},"Timetable deleted");};}
/* seating plan */
ACT.ecSeatSend=()=>{const t=TT(S.ui.echE);if(!t||!EC())return;if(!hasSeats(t)){toast("Seat the students first");return;}
  ecAsk("seat","seat:"+t.id,"Seating plan: "+t.exam,seatFacts(t),{id:t.id,sig:seatSig(t)},"Seating plan approved · students see their seats");};
function seatCard(t){
  if(!t||!hasSeats(t))return "";
  const w=ecWait("seat:"+t.id),ok=seatOk(t),was=!!t.seatSig&&!ok;
  const st=w?(w.data.sig===seatSig(t)?pill("Waiting for the principal","info"):pill("Changed after sending","warn")):ok?pill("Approved","ok"):was?pill("Changed after approval","warn"):pill("Not approved yet","mute");
  const msg=w?(w.data.sig===seatSig(t)?"The principal has it. Students, parents and invigilators see it after approval.":"You changed seats after sending. Send it again so the principal approves the latest one.")
    :ok?"Students and parents see their hall and seat; invigilators see their duties. Hall tickets can be printed."
    :was?"You changed the seating after the principal approved it. Students still see nothing new until the principal approves again."
    :"Students, parents and invigilators see seats, and hall tickets can be printed, after the principal approves.";
  const btn=ok&&!w?"":(w&&w.data.sig===seatSig(t))?"":`<button class="btn primary" data-act="ecSeatSend">${sendWord(w?"Send the latest seating":"Send seating plan to the principal","Approve seating plan")}</button>`;
  return card(`<div class="row c" style="justify-content:space-between;gap:10px"><div><b>Seating plan</b> ${st}<div class="sub">${seatFacts(t)} · ${msg}</div></div>${btn}</div>`);
}
/* results */
ACT.ecPublish=d=>{if(!EC())return;const E=exOf(d.ex);if(!E)return;const tell=document.getElementById("ecTell");
  ecAsk("resPub","res:"+E.id,"Publish results: "+E.name,`Every class-subject is locked${!tell||tell.checked?" · a circular goes to all parents":""}`,{ex:E.id,tell:!tell||tell.checked},E.name+" results published");};
ACT.ecUnpubYes=d=>{const E=exOf(d.ex);if(!E)return;ecAsk("resUnpub","res:"+E.id,"Withdraw results: "+E.name,"Parents and students will no longer see these marks",{ex:E.id},"Results withdrawn");};
/* circulars */
FORM.ecCircSend=async(d,f)=>{
  if(!d.title||!d.body){toast("Enter a title and message");return;}
  const ch=["App","SMS","WhatsApp","Email"].filter(c=>d["ch_"+c]);if(!ch.length){toast("Choose at least one channel");return;}
  let attach=null;const fe=f.querySelector("input[type=file]");if(fe&&fe.files&&fe.files[0]){try{const r=await uploadFile(fe.files[0]);attach={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  const n={title:d.title,body:d.body,tag:"Exam",aud:d.aud,kind:"exam",ch,...(attach?{attach}:{})};
  ecAsk("circ","circ:"+newId("C"),"Exam circular: "+d.title,`To ${d.aud} by ${ch.join(", ")}`,{n},`Sent to ${circTotal(d.aud)} by ${ch.join(", ")}`);
  S.ui.ecFill=null;S.ui.ecTpl="tt";render(true);if(typeof queueFlush==="function")queueFlush();
};
/* exam settings */
const EXs=()=>exOf(S.ui.ecsE);
FORM.ecsDeadline=d=>{if(!EC())return;const E=EXs();if(!E||!d.date){toast("Choose the last date");return;}
  const dl=isoShort(d.date),tm=d.time||"17:00";
  ecAsk("deadline","set:"+E.id+":deadline",`Marks deadline: ${E.name}`,`Close marks entry on ${dl} at ${tm}${d.auto?", automatically":""}${d.tell?" · teachers are told":""}`,{ex:E.id,deadline:dl,dtime:tm,auto:!!d.auto,tell:!!d.tell},`Deadline saved · ${dl} at ${tm}`);};
ACT.ecsOpen=()=>{const E=EXs();if(!E||!EC())return;ecAsk("entry","set:"+E.id+":entry","Open marks entry: "+E.name,"Teachers can enter and change marks"+(E.deadline?" until "+E.deadline+" at "+(E.dtime||"17:00"):""),{ex:E.id,open:true},"Marks entry is open");};
ACT.ecsClose=()=>{const E=EXs();if(!E||!EC())return;ecAsk("entry","set:"+E.id+":entry","Close marks entry: "+E.name,"Teachers can no longer enter or change marks",{ex:E.id,open:false},"Marks entry closed");};
const askLock=(scope,on,g,label,doneMsg)=>{const E=EXs();if(!E||!EC())return;
  ecAsk("lock","set:"+E.id+":lock:"+scope+(g||""),label+": "+E.name,(on?"Teachers can't change these marks":"Teachers can change these marks again while entry is open"),{ex:E.id,scope,on,g:g||""},doneMsg);};
ACT.ecsLockAllYes=()=>askLock("all",true,"","Lock all marks","All marks locked");
ACT.ecsLockDone=()=>askLock("done",true,"","Lock complete class-subjects","Complete class-subjects locked");
ACT.ecsUnlockYes=()=>askLock("unlock",false,"","Unlock all marks","All marks unlocked");
ACT.ecsLockG=d=>askLock("g",d.on==="1",d.g,`${d.on==="1"?"Lock":"Unlock"} Class ${d.g} marks`,`Class ${d.g} ${d.on==="1"?"locked":"unlocked"}`);

/* ---------- what is with the principal, shown on each exam work page ---------- */
function reqList(pre,title){
  const mine=ecReqs().filter(a=>pre.some(p=>String(a.data.key).startsWith(p)));
  const wait=mine.filter(a=>a.status!=="done"),done=mine.filter(a=>a.status==="done").slice(0,3);
  if(!wait.length&&!done.length)return "";
  const row=a=>`<div><span class="dot"></span><div class="grow"><b>${esc(a.title)}</b><div class="sub">${esc(a.data.what||"")} · sent ${esc(a.raised||"")} by ${esc(nameOf(a.by))}</div></div>${a.status!=="done"?pill("Waiting for the principal","info"):pill(a.result==="Approved"?"Approved · done":"Rejected",a.result==="Approved"?"ok":"bad")}</div>`;
  return block(title+(wait.length?" · "+wait.length+" waiting":""),card(`<div class="list ec-reqs">${wait.map(row).join("")}${done.map(row).join("")}</div>`),NEEDS_OK()?"these happen when the principal approves them":"");
}
const PRE={ecdash:["tt:","seat:","res:","circ:","set:"],ectt:["tt:"],echall:["seat:"],ecresults:["res:"],eccirc:["circ:"],ecset:["set:"]};
Object.entries(PRE).forEach(([k,pre])=>{const v=PAGES[k].view;PAGES[k].view=function(){
  pubFix();
  if(k==="ecset")APPROVALS.forEach(a=>{if(a.type==="marks"&&a.status!=="done"&&a.chain.length===1&&a.chain[0]==="exam")a.chain=["exam","principal"];});
  let h=v.apply(this,arguments);
  let top=reqList(pre,k==="ecdash"?"Sent to the principal":"With the principal");
  const lead='<div class="ec-page">';
  return h.startsWith(lead)?lead+top+h.slice(lead.length):top+h;};});
/* ================= invigilators (25 Dec 2026) =================
   One screen for every invigilation duty of an exam: who watches which room in each session,
   teachers marked not available, a fair share-out, clash checks and the duty list sent to teachers.
   Rooms are the timetable rows (one per section); when a session is seated in halls, the hall
   invigilators come from Hall allocation and are shown here. */
const IV_SESS=t=>sessionsOf(t).filter(s=>s.date);
const ivNo=t=>new Set(t.noInvig||[]);
const ivRows=(t,s)=>(t.rows||[]).map((r,i)=>({r,i})).filter(x=>x.r.date===s.date&&x.r.session===s.session).sort((a,b)=>a.r.cls.localeCompare(b.r.cls,undefined,{numeric:true}));
const ivHalls=(t,s)=>{const A=HALL_ALLOC[allocKey(t,s)];return A&&A.halls&&A.halls.length?A.halls:null;};
/* every duty of an exam: [{id,date,session,where,kind}] (halls replace rooms in a seated session) */
function ivDuties(t){const out=[];IV_SESS(t).forEach(s=>{const H=ivHalls(t,s);
  if(H)H.forEach(h=>{if(h.invig)out.push({id:h.invig,date:s.date,session:s.session,where:hallName(h.hall),kind:"hall"});});
  else ivRows(t,s).forEach(({r})=>{if(r.invig)out.push({id:r.invig,date:s.date,session:s.session,where:(r.room||cl(r.cls))+" · "+cl(r.cls)+" "+r.sub,kind:"room"});});});return out;}
/* problems: a teacher twice in one session, watching their own subject, or marked not available */
function ivProblems(t){const no=ivNo(t),out=[];IV_SESS(t).forEach(s=>{if(ivHalls(t,s))return;const seen={};
  ivRows(t,s).forEach(({r})=>{const id=r.invig;if(!id){out.push(`${s.date} ${s.session}: ${cl(r.cls)} has no invigilator`);return;}
    if(seen[id])out.push(`${s.date} ${s.session}: ${nameOf(id)} is in ${seen[id]} and ${cl(r.cls)}`);seen[id]=cl(r.cls);
    if(teacherFor(r.cls,r.sub)===id)out.push(`${s.date} ${s.session}: ${nameOf(id)} teaches ${r.sub} to ${cl(r.cls)}`);
    if(no.has(id))out.push(`${s.date} ${s.session}: ${nameOf(id)} is marked not available`);});});return out;}
/* share out fairly: fewest duties first, never twice in a session, never their own subject, never someone not available */
function ivShare(t){const no=ivNo(t),count={};TEACHERS.forEach(x=>{if(!no.has(x.id))count[x.id]=0;});let n=0;
  IV_SESS(t).forEach(s=>{if(ivHalls(t,s))return;const busy=new Set();
    ivRows(t,s).forEach(({r})=>{const pool=Object.keys(count).filter(id=>!busy.has(id)&&teacherFor(r.cls,r.sub)!==id);
      if(!pool.length)return;const low=Math.min(...pool.map(id=>count[id])),best=pool.filter(id=>count[id]===low);
      const id=best[Math.floor(Math.random()*best.length)];if(r.invig!==id)n++;r.invig=id;busy.add(id);count[id]++;});});return n;}
/* the screen: search, day tabs, a card per room, and a teacher picker that puts the best choices first */
const ivInit=n=>String(n||"?").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
const ivFind=(t,id)=>(String(id||"").split(".")[0]==="h")?null:t.rows[+id];
/* why a room needs a look: "" when it is fine */
function ivWhy(t,r){if(!r.invig)return "No invigilator yet";const no=ivNo(t);
  if(no.has(r.invig))return nameOf(r.invig)+" is not available";
  if(teacherFor(r.cls,r.sub)===r.invig)return nameOf(r.invig)+" teaches this paper";
  const two=t.rows.find(x=>x!==r&&x.date===r.date&&x.session===r.session&&x.invig===r.invig);if(two)return nameOf(r.invig)+" is also in "+cl(two.cls);return "";}
PAGES.ecinvig={name:"Invigilators",icon:"staff",mod:"exams",title:"Invigilators",sub:"Give every exam room an invigilator. Search a teacher, class or paper, tap Change on a room, and pick from the list. The best choices are shown first.",
  view(){
    const list=EXAM_TT.filter(t=>(t.rows||[]).length).slice().sort((a,b)=>(toDate(b.from)||0)-(toDate(a.from)||0));
    if(!list.length)return note("No exam timetable yet","Make an exam timetable first. Invigilators are chosen for each paper, then you can change them here.","blue");
    let id=tab("ivT",list[0].id);if(!list.some(t=>t.id===id))id=S.ui.ivT=list[0].id;const t=TT(id),no=ivNo(t),ss=IV_SESS(t);
    const duties=ivDuties(t),cnt={};duties.forEach(d=>{cnt[d.id]=(cnt[d.id]||0)+1;});
    const dates=[...new Set(ss.map(s=>s.date))];let day=S.ui.ivDay||"all";if(day!=="all"&&!dates.includes(day))day=S.ui.ivDay="all";
    const only=S.ui.ivF==="bad",q=String(S.ui.ivQ||"");
    const probOn=dt=>ss.filter(s=>s.date===dt&&!ivHalls(t,s)).reduce((a,s)=>a+ivRows(t,s).filter(({r})=>ivWhy(t,r)).length,0);
    const allBad=dates.reduce((a,dt)=>a+probOn(dt),0),avail=TEACHERS.filter(x=>!no.has(x.id));
    const fewest=avail.length?Math.min(...avail.map(x=>cnt[x.id]||0)):0,most=Math.max(0,...Object.values(cnt));
    /* rooms */
    const sessHtml=ss.filter(s=>day==="all"||s.date===day).map(s=>{const H=ivHalls(t,s);
      if(H)return `<section class="iv-sess"><h3 class="iv-sh"><span>${esc(s.date)}</span><small>${sessLabel(s.session)}</small><em>seated in halls</em></h3>
        <div class="iv-grid">${H.map(h=>{const nm=h.invig?nameOf(h.invig):"";return `<div class="iv-room" data-ivs="${esc((hallName(h.hall)+" hall "+nm+" "+s.date).toLowerCase())}"><div class="iv-rt"><b>${esc(hallName(h.hall))}</b><span>${(h.seats||[]).length} students</span></div>
          <div class="iv-who">${nm?`<i>${esc(ivInit(nm))}</i><span>${esc(nm)}</span>`:`<span class="iv-none">No invigilator</span>`}<button class="btn sm" data-go="echall">Change in halls</button></div></div>`;}).join("")}</div></section>`;
      const rows=ivRows(t,s).filter(({r})=>!only||ivWhy(t,r));if(!rows.length)return "";
      return `<section class="iv-sess"><h3 class="iv-sh"><span>${esc(s.date)}</span><small>${sessLabel(s.session)}</small><em data-ivn="${rows.length}">${rows.length} room${rows.length>1?"s":""}</em></h3><div class="iv-grid">${rows.map(({r,i})=>{
        const why=ivWhy(t,r),nm=r.invig?nameOf(r.invig):"",srch=[cl(r.cls),r.cls,r.sub,r.room,nm,s.date,s.session].join(" ").toLowerCase();
        return `<div class="iv-room${why?" bad":""}" data-ivs="${esc(srch)}"><div class="iv-rt"><b>${cl(r.cls)} · ${esc(r.sub)}</b><span>${esc(r.room||"No room")}</span></div>
          <div class="iv-who">${nm?`<i>${esc(ivInit(nm))}</i><span>${esc(nm)}<small>${cnt[r.invig]||0} dut${(cnt[r.invig]||0)===1?"y":"ies"}</small></span>`:`<span class="iv-none">Not assigned</span>`}
            <button class="btn sm${nm?"":" primary"}" data-act="ivOpen" data-id="${t.id}" data-i="${i}" aria-label="${nm?"Change":"Choose"} invigilator for ${esc(cl(r.cls))} ${esc(r.sub)} on ${esc(s.date)}">${nm?"Change":"Choose"}</button></div>
          ${why?`<p class="iv-why">⚠ ${esc(why)}</p>`:""}</div>`;}).join("")}</div></section>`;}).join("");
    /* teachers */
    const load=TEACHERS.slice().sort((a,b)=>(cnt[b.id]||0)-(cnt[a.id]||0)||a.n.localeCompare(b.n)).map(x=>{const c=cnt[x.id]||0,off=no.has(x.id);
      return `<div class="iv-t${off?" off":""}" data-ivs="${esc(x.n.toLowerCase())}"><button type="button" class="iv-tn" data-act="ivWho" data-n="${esc(x.n)}" title="Show ${esc(x.n)}'s duties"><i>${esc(ivInit(x.n))}</i><span>${esc(x.n)}${off?"<small>Not available</small>":""}</span></button>
        <div class="iv-bar"><b style="width:${most?Math.round(c/most*100):0}%"></b></div><span class="iv-c">${c}</span>
        <button type="button" class="linkbtn" data-act="ivAvail" data-id="${t.id}" data-t="${x.id}">${off?"Make available":"Away"}</button></div>`;}).join("");
    return `<div class="iv-top">${selectUI("ivT","Exam timetable",list.map(x=>[x.id,x.exam+" · "+x.from+" – "+x.to+(x.status==="published"?" · published":"")]),list[0].id)}
        <div class="iv-acts"><button class="btn primary iv-share" data-act="ivShare" data-id="${t.id}">✨ Share out fairly</button>
        <button class="btn" data-act="ivSend" data-id="${t.id}"${t.status==="published"?"":" disabled title=\"Publish the timetable first\""}>Send duty list</button>
        <button class="btn" data-act="ivPrint" data-id="${t.id}">Print chart</button></div></div>
      <div class="iv-sum"><span><b>${duties.length}</b> duties in ${ss.length} sessions</span><span><b>${Object.keys(cnt).length}</b> of ${TEACHERS.length} teachers on duty</span><span>${fewest}–${most} duties each</span>
        ${allBad?`<button class="iv-badge" data-act="ivBad" data-v="${only?"":"bad"}">⚠ ${allBad} room${allBad>1?"s":""} need a look${only?" · show all":""}</button>`:`<span class="iv-ok">✓ Every room is fine</span>`}${t.dutyAt?`<span class="sub">Duty list sent ${esc(t.dutyAt)}</span>`:""}</div>
      <div class="iv-search"><span aria-hidden="true">🔍</span><input type="search" data-ivq placeholder="Search a teacher, class, paper or room" aria-label="Search invigilation duties" value="${esc(q)}" autocomplete="off">
        <button type="button" class="linkbtn" data-act="ivClear"${q?"":" hidden"}>Clear</button></div>
      <div class="iv-days" role="tablist" aria-label="Exam days"><button class="qpchip" data-act="ivDay" data-v="all" aria-pressed="${day==="all"}">All days</button>${dates.map(dt=>{const b=probOn(dt);return `<button class="qpchip" data-act="ivDay" data-v="${esc(dt)}" aria-pressed="${day===dt}">${esc(dt)}${b?` <span class="iv-dot" title="${b} to check">${b}</span>`:""}</button>`;}).join("")}</div>
      <div class="iv-layout"><div class="iv-main">${sessHtml||note(only?"Nothing to fix":"No rooms",only?"Every room on this day has a good invigilator.":"No papers on this day.","blue")}<p class="sub iv-empty" hidden>Nothing matches your search.</p></div>
        <aside class="iv-side">${block("Teachers",`<p class="sub" style="margin:0 0 8px">Tap a name to see only their duties. Mark a teacher <b>Away</b> to keep them off duty.</p><div class="iv-tl">${load}</div>`,"duties each")}</aside></div>`;
  }};
/* live search: hides rooms and teachers that don't match, without redrawing (the cursor stays in the box) */
function ivApply(){const box=document.querySelector("[data-ivq]");if(!box)return;const q=box.value.trim().toLowerCase(),words=q.split(/\s+/).filter(Boolean);
  let shown=0;document.querySelectorAll(".iv-main [data-ivs]").forEach(el=>{const ok=words.every(w=>el.dataset.ivs.includes(w));el.hidden=!ok;if(ok)shown++;});
  document.querySelectorAll(".iv-main .iv-sess").forEach(s=>{const n=s.querySelectorAll("[data-ivs]:not([hidden])").length,em=s.querySelector("[data-ivn]");s.hidden=!n;
    if(em){const all=+em.dataset.ivn,tx=n===all?`${all} room${all>1?"s":""}`:`${n} of ${all} rooms`;if(em.textContent!==tx)em.textContent=tx;}});
  /* teachers: narrow the list only when the search names a teacher */
  const ts=[...document.querySelectorAll(".iv-side [data-ivs]")],tm=ts.filter(el=>words.length&&words.every(w=>el.dataset.ivs.includes(w)));
  ts.forEach(el=>{el.hidden=!!tm.length&&!tm.includes(el);});
  const e=document.querySelector(".iv-empty");if(e)e.hidden=!(words.length&&!shown);const c=document.querySelector('[data-act="ivClear"]');if(c)c.hidden=!q;}
document.addEventListener("input",e=>{if(e.target.matches&&e.target.matches("[data-ivq]")){S.ui.ivQ=e.target.value;ivApply();}
  else if(e.target.matches&&e.target.matches("[data-ivpq]")){const q=e.target.value.trim().toLowerCase();let n=0;
    document.querySelectorAll(".iv-pick [data-ivs]").forEach(el=>{const ok=!q||el.dataset.ivs.includes(q);el.hidden=!ok;if(ok)n++;});
    document.querySelectorAll(".iv-pick .iv-pg").forEach(g=>{g.hidden=!g.querySelector("[data-ivs]:not([hidden])");});
    const em=document.querySelector(".iv-pick .iv-pe");if(em)em.hidden=!!n;}});
/* after each draw, keep the search applied */
/* only when the page is redrawn (a new search box appears), never for the changes ivApply makes itself */
let ivBox=null;new MutationObserver(()=>{const b=document.querySelector("[data-ivq]");if(b===ivBox)return;ivBox=b;if(b&&S.ui.ivQ)ivApply();}).observe(document.documentElement,{childList:true,subtree:true});
ACT.ivDay=d=>{S.ui.ivDay=d.v;render(true);};
ACT.ivBad=d=>{S.ui.ivF=d.v;render(true);};
ACT.ivClear=()=>{S.ui.ivQ="";const b=document.querySelector("[data-ivq]");if(b){b.value="";b.focus();}ivApply();};
ACT.ivWho=d=>{S.ui.ivQ=S.ui.ivQ===d.n?"":d.n;S.ui.ivDay="all";S.ui.ivF="";render(true);setTimeout(()=>{const b=document.querySelector("[data-ivq]");if(b){b.value=S.ui.ivQ;ivApply();b.scrollIntoView({block:"center"});}},0);};
/* the picker: free teachers with the fewest duties first; busy, subject teachers and away teachers below */
ACT.ivOpen=d=>{const t=TT(d.id),r=t&&t.rows[+d.i];if(!r)return;S.ui.ivAt=[t.id,+d.i];
  const no=ivNo(t),cnt={};ivDuties(t).forEach(x=>{cnt[x.id]=(cnt[x.id]||0)+1;});
  const busyIn={};t.rows.forEach(x=>{if(x!==r&&x.date===r.date&&x.session===r.session&&x.invig)busyIn[x.invig]=cl(x.cls);});
  const subjT=teacherFor(r.cls,r.sub);
  const g={best:[],subj:[],busy:[],away:[]};
  TEACHERS.forEach(x=>{const k=no.has(x.id)?"away":busyIn[x.id]?"busy":x.id===subjT?"subj":"best";g[k].push(x);});
  Object.values(g).forEach(l=>l.sort((a,b)=>(cnt[a.id]||0)-(cnt[b.id]||0)||a.n.localeCompare(b.n)));
  const item=(x,note,warn)=>`<button type="button" class="iv-opt${x.id===r.invig?" cur":""}${warn?" warn":""}" data-act="ivPick" data-t="${x.id}" data-ivs="${esc((x.n+" "+(x.subs||[]).join(" ")).toLowerCase())}">
      <i>${esc(ivInit(x.n))}</i><span><b>${esc(x.n)}</b><small>${esc((x.subs||[]).join(", ")||"Faculty")}${note?" · "+esc(note):""}</small></span><em>${cnt[x.id]||0}</em>${x.id===r.invig?`<span class="iv-curtag">Now</span>`:""}</button>`;
  const grp=(title,l,fn)=>l.length?`<div class="iv-pg"><h4>${title}</h4>${l.map(fn).join("")}</div>`:"";
  openModal(()=>modalFrame(`Invigilator · ${esc(cl(r.cls))} ${esc(r.sub)}`,`<div class="iv-pick">
      <p class="sub" style="margin:0 0 8px">${esc(r.date)} · ${sessLabel(r.session)} · ${esc(r.room||"No room")}. The number on the right is how many duties the teacher has.</p>
      <div class="iv-search"><span aria-hidden="true">🔍</span><input type="search" data-ivpq placeholder="Search teacher or subject" aria-label="Search teachers" autocomplete="off" autofocus></div>
      <div class="iv-plist">${grp("Best choices · free in this session",g.best,x=>item(x,"",false))}
        ${grp("Teaches this paper",g.subj,x=>item(x,"subject teacher",true))}
        ${grp("Already on duty in this session",g.busy,x=>item(x,"in "+busyIn[x.id],true))}
        ${grp("Away",g.away,x=>item(x,"marked away",true))}<p class="sub iv-pe" hidden>No teacher matches.</p></div>
      ${r.invig?`<button type="button" class="linkbtn" data-act="ivPick" data-t="" style="margin-top:8px">Remove the invigilator</button>`:""}</div>`));
  setTimeout(()=>{const b=document.querySelector("[data-ivpq]");if(b)b.focus();},30);};
ACT.ivPick=d=>{if(!EC())return;const [id,i]=S.ui.ivAt||[],t=TT(id),r=t&&t.rows[i];if(!r)return;const v=d.t||"";
  const other=v&&t.rows.find(x=>x!==r&&x.date===r.date&&x.session===r.session&&x.invig===v);
  if(other){other.invig="";}
  r.invig=v;closeModal();audit(`Invigilator for ${r.cls} ${r.sub} on ${r.date} in ${t.exam}: ${v?nameOf(v):"none"}`,"Staff only");
  toast(v?nameOf(v)+" will invigilate "+cl(r.cls)+(other?` · ${cl(other.cls)} now needs someone`:""):"Invigilator removed");render(true);};
ACT.ivAvail=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;const s=ivNo(t);if(s.has(d.t))s.delete(d.t);else s.add(d.t);t.noInvig=[...s];
  const off=!s.has(d.t)?0:t.rows.filter(r=>r.invig===d.t).length;
  audit(`${nameOf(d.t)} marked ${s.has(d.t)?"not available":"available"} for invigilation in ${t.exam}`,"Staff only");
  toast(s.has(d.t)?nameOf(d.t)+" is away"+(off?` · ${off} dut${off>1?"ies":"y"} to give to someone else. Press Share out fairly`:""):nameOf(d.t)+" is available again");render(true);};
ACT.ivShare=d=>{if(!EC())return;const t=TT(d.id);if(!t)return;
  openModal(()=>modalFrame("Share out duties again?",`<p>Every room invigilator in <b>${esc(t.exam)}</b> is chosen again so each teacher gets about the same number of duties. Halls in Hall allocation are not changed.</p>`,{actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="ivShareYes" data-id="${t.id}">Share out</button>`}));};
ACT.ivShareYes=d=>{const t=TT(d.id);if(!t)return;const n=ivShare(t);closeModal();audit(`Shared out invigilation duties in ${t.exam} (${n} changed)`,"Staff only");toast(n?`${n} dut${n>1?"ies":"y"} changed · duties are now shared fairly`:"Duties were already shared fairly");render(true);};
ACT.ivSend=d=>{if(!EC())return;const t=TT(d.id);if(!t||t.status!=="published"){toast("Publish the timetable first");return;}
  const per={};ivDuties(t).forEach(x=>{(per[x.id]=per[x.id]||[]).push(`${x.date} ${x.session} ${x.where}`);});const ids=Object.keys(per);if(!ids.length){toast("No duties to send");return;}
  ids.forEach(id=>message(nameOf(id),`${t.exam} invigilation: ${per[id].join("; ")}`,"App","exam"));
  t.dutyAt=TODAY.short+" "+now();audit(`Sent ${t.exam} invigilation duties to ${ids.length} teachers`,"Staff only");toast(`Duty list sent to ${ids.length} teachers · they see it under Exam timetable`);render(true);if(typeof queueFlush==="function")queueFlush();};
ACT.ivPrint=d=>{const t=TT(d.id);if(!t)return;const ss=IV_SESS(t);
  const html=`<section class="pr-page"><h2>${esc(SCHOOL.name)} · ${esc(t.exam)} · Invigilation duty chart</h2>${ss.map(s=>{const H=ivHalls(t,s);
    const rows=H?H.map(h=>[hallName(h.hall),"Hall · "+(h.seats||[]).length+" students",h.invig]):ivRows(t,s).map(({r})=>[r.room||cl(r.cls),cl(r.cls)+" · "+r.sub,r.invig]);
    return `<h3>${esc(s.date)} · ${sessLabel(s.session)}</h3><table class="pr-tb"><thead><tr><th>Room</th><th>Class and paper</th><th>Invigilator</th><th>Signature</th></tr></thead><tbody>${rows.map(([a,b,c])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c?nameOf(c):"—")}</td><td></td></tr>`).join("")}</tbody></table>`;}).join("")}</section>`;
  const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print");return;}
  w.document.write(`<!DOCTYPE html><html><head><title>${esc(t.exam)} invigilation</title><style>body{font:13px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%;margin-bottom:12px}th,td{border:1px solid #999;padding:5px 8px;text-align:left}h3{margin:16px 0 6px}</style></head><body>${html}</body></html>`);w.document.close();w.focus();w.print();};

/* a short reminder of the rule in each page's heading */
["ectt","echall","ecresults","eccirc","ecset"].forEach(k=>{const s0=PAGES[k].sub;PAGES[k].sub=()=>(typeof s0==="function"?s0():s0)+(NEEDS_OK()?" What reaches teachers and families is sent to the principal first.":"");});

})();

/* "All classes" box ticks or clears every class box next to it, and follows them */
document.addEventListener("change",e=>{const el=e.target;if(!(el instanceof HTMLInputElement)||el.type!=="checkbox")return;const wrap=el.closest(".ec-cls");if(!wrap)return;
  const boxes=[...wrap.querySelectorAll('input[type="checkbox"]:not([data-allbox])')],all=wrap.querySelector("[data-allbox]");
  if(el.dataset.allbox!==undefined)boxes.forEach(b=>{b.checked=el.checked;});else if(all)all.checked=boxes.every(b=>b.checked);});

["ecdash","ectt","echall","ecinvig","ecresults","eccirc"].forEach(k=>{const v=PAGES[k].view;PAGES[k].view=function(){return `<div class="ec-page">${v.apply(this,arguments)}</div>`;};});

