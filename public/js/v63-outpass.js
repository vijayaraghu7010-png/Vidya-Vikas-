/* v63 · Hostel outpasses are decided by the principal (17 Dec 2026, user's request)
   A request (from the parent's app or typed by the warden) comes to the principal with the student's recent marks
   and the class teachers' feedback. Three choices: Reject, Come to meet, Approve.
   "Come to meet" tells the parent (and the warden) to see the principal first; the request stays open until approved or rejected.
   Outpass fields added: pnote (principal's reason), meet {when,note,at}. Server: warden may no longer decide (rules.js HSTL). */
(function(){
const isP=()=>S.role==="principal";
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const open=()=>HSTL.outpass.filter(o=>o.status==="pending"||o.status==="meet");
const nice=iso=>{const d=new Date(String(iso).slice(0,10)+"T00:00:00");return isNaN(d)?String(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short"});};
const days=(a,b)=>{const x=new Date(a+"T00:00:00"),y=new Date(b+"T00:00:00");return isNaN(x)||isNaN(y)?0:Math.round((y-x)/864e5)+1;};
const nowT=()=>new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
const RT={excellent:["Excellent","ok"],good:["Good","ok"],improve:["Needs to improve","warn"],concern:["Concern","bad"]};
const warden=()=>OFFICE.find(o=>o.okey==="warden");
window.vvOutpassOpen=open;

/* ---------- the student's recent marks ---------- */
function marksOf(s){
  const M=MARKS[s.id]||{},L=[];
  (EXAMS||[]).forEach(E=>{const subs=M[E.id]||{},row=Object.entries(subs).filter(([,v])=>v!=null&&v!==""&&!isNaN(+v)).map(([k,v])=>[k,+v]);
    if(row.length){const max=E.max||100,p=Math.round(row.reduce((a,[,v])=>a+v,0)*100/(row.length*max));L.push({E,max,row,p});}});
  return L;}
const tone=p=>p>=75?"ok":p>=35?"warn":"bad";
function marksBox(s){
  const L=marksOf(s),last=L[L.length-1],prev=L[L.length-2];
  if(!last)return `<div class="op-box"><h4>Recent marks</h4><p class="sub">No marks entered yet.</p>${attLine(s)}</div>`;
  const tr=prev?last.p-prev.p:null;
  return `<div class="op-box"><h4>Recent marks · ${esc(last.E.name)}</h4>
    <div class="op-big"><b class="op-${tone(last.p)}">${last.p}%</b>${tr!=null?`<span class="${tr>=0?"op-up":"op-down"}">${tr>=0?"▲":"▼"} ${Math.abs(tr)}% vs ${esc(prev.E.name)}</span>`:""}</div>
    <div class="op-subs">${last.row.map(([k,v])=>{const p=Math.round(v*100/last.max);return `<span class="op-sub op-${tone(p)}"><small>${esc(k)}</small><b>${v}/${last.max}</b></span>`;}).join("")}</div>
    ${attLine(s)}</div>`;}
const attLine=s=>{const a=+s.att;return isNaN(a)?"":`<p class="op-att">Attendance <b class="op-${a>=90?"ok":a>=75?"warn":"bad"}">${a}%</b></p>`;};

/* ---------- teacher feedback ---------- */
function fbBox(s){
  const L=(typeof FEEDBACK!=="undefined"?FEEDBACK:[]).filter(f=>f.sid===s.id).sort((a,b)=>String(b.date+b.at).localeCompare(String(a.date+a.at)));
  const bad=L.filter(f=>f.rating==="concern"||f.rating==="improve").length;
  return `<div class="op-box"><h4>Student feedback${L.length?` · ${L.length} note${L.length>1?"s":""}`:""}</h4>
    ${L.length?`${bad?`<p class="op-flag">⚠ ${bad} behaviour complaint${bad>1?"s":""}</p>`:`<p class="op-good">✓ No behaviour complaints</p>`}
    <ul class="op-fb">${L.slice(0,3).map(f=>{const r=RT[f.rating]||[f.rating,"mute"];return `<li>${pill(r[0],r[1])} <small>${nice(f.date)} · ${esc(f.byName||"")}</small>${(f.tags||[]).length?`<div class="op-tags">${f.tags.map(t=>`<span>${esc(t)}</span>`).join("")}</div>`:""}${f.text?`<p>${esc(f.text)}</p>`:""}</li>`;}).join("")}</ul>`
      :`<p class="sub">No feedback from the class teacher yet.</p>`}</div>`;}

/* ---------- one request ---------- */
function hostelLine(s){
  let a=0;Object.values(HSTL.roll||{}).forEach(d=>Object.values(d||{}).forEach(r=>{if(r&&r.marks&&r.marks[s.id]==="A")a++;}));
  const past=HSTL.outpass.filter(o=>o.sid===s.id&&["approved","out","back"].includes(o.status)).length;
  const st=HSTL.stay[s.id],room=st?(HSTL.rooms.find(r=>r.id===st.room)||{}).id||st.room:"";
  return [room?"Room "+room:"No room yet",past+" outpass"+(past===1?"":"es")+" before",a?a+" roll-call absence"+(a>1?"s":""):"never absent at roll call"];}
function reqCard(o){
  const s=sById(o.sid);if(!s)return "";
  const meet=o.status==="meet",n=days(o.from,o.back);
  return `<article class="op-card${meet?" meet":""}">
    <header class="op-hd"><span class="v62-av" aria-hidden="true">${esc(ini(s.name))}</span><div class="op-who"><b data-student="${s.id}" role="button" tabindex="0">${esc(s.name)}</b><small>${esc(cl(s.cls))} · ${esc(s.id)} · ${hostelLine(s).map(esc).join(" · ")}</small></div>
      ${pill(meet?"Asked to meet":"Waiting for you",meet?"info":"warn")}</header>
    <div class="op-trip"><div><small>Going to</small><b>${esc(o.to)}</b></div><div><small>With</small><b>${esc(o.with||"—")}</b></div>
      <div><small>Leaves → back</small><b>${nice(o.from)} → ${nice(o.back)}</b><small>${n} day${n===1?"":"s"}</small></div><div><small>Asked by</small><b>${o.by==="parent"?"Parent ("+esc(s.father||"")+")":"Warden"}</b><small>${esc(o.at||"")}</small></div></div>
    ${o.reason?`<p class="op-why"><b>Reason:</b> ${esc(o.reason)}</p>`:""}
    ${meet&&o.meet?`<p class="op-meetnote">📅 You asked the parent to come and meet you${o.meet.when?" · <b>"+esc(o.meet.when)+"</b>":""}${o.meet.note?" · "+esc(o.meet.note):""}</p>`:""}
    <div class="op-info">${marksBox(s)}${fbBox(s)}</div>
    <div class="op-acts"><button type="button" class="btn danger" data-act="opNo" data-id="${o.id}">✕ Reject</button>
      <button type="button" class="btn" data-act="opMeet" data-id="${o.id}">👥 ${meet?"Change meeting":"Come to meet"}</button>
      <button type="button" class="btn primary" data-act="opYes" data-id="${o.id}">✓ Approve</button></div></article>`;}
window.vvOutpassDesk=function(){const L=open().sort((a,b)=>(a.status==="meet")-(b.status==="meet")||String(a.from).localeCompare(String(b.from)));
  if(!L.length)return "";
  return `<section class="op-desk"><h3>Hostel outpass requests · ${L.length}</h3><p class="sub">Check the marks and the teacher's feedback, then decide. The parent and the warden are told at once.</p>${L.map(reqCard).join("")}</section>`;};

/* ---------- decisions ---------- */
const tell=(o,txt)=>{const s=sById(o.sid);if(s)message(s.father,txt,"App + SMS","hostel");const w=warden();if(w)message(w.n,(s?s.name+" ("+s.cls+"): ":"")+txt,"App","hostel");};
ACT.opYes=d=>{if(!isP())return;const o=HSTL.outpass.find(x=>x.id===d.id),s=o&&sById(o.sid);if(!o||!["pending","meet"].includes(o.status))return;
  o.status="approved";o.decidedBy=S.user.n;o.decidedAt=nice(DAY_DATE[TODAY.day])+" "+nowT();
  tell(o,`Outpass for ${s?s.first:"your child"} to ${o.to} (${nice(o.from)} – ${nice(o.back)}) is approved by the principal. Show the ID at the gate.`);
  audit(`Approved hostel outpass ${o.id} for ${s?s.name:o.sid}`,"Staff only");toast("Approved · parent and warden told");save();};
ACT.opNo=d=>{if(!isP())return;const o=HSTL.outpass.find(x=>x.id===d.id),s=o&&sById(o.sid);if(!o)return;
  openModal(()=>modalFrame("Reject the outpass",`<form data-form="opNoSave" class="formgrid"><input type="hidden" name="id" value="${o.id}">
    <p class="full">${esc(s?s.name:"")} · to ${esc(o.to)} · ${nice(o.from)} → ${nice(o.back)}</p>
    <div class="field full"><label for="op-r">Reason for the parent (optional)</label><textarea id="op-r" name="r" rows="3" maxlength="400" placeholder="e.g. Exams start next week"></textarea></div>
    <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn danger">Reject</button></div></form>`));};
FORM.opNoSave=d=>{if(!isP())return;const o=HSTL.outpass.find(x=>x.id===d.id),s=o&&sById(o.sid);if(!o||!["pending","meet"].includes(o.status))return;
  const r=String(d.r||"").trim();o.status="rejected";o.pnote=r;o.decidedBy=S.user.n;o.decidedAt=nice(DAY_DATE[TODAY.day])+" "+nowT();
  tell(o,`Outpass for ${s?s.first:"your child"} to ${o.to} was not approved by the principal.${r?" Reason: "+r:""}`);
  audit(`Rejected hostel outpass ${o.id} for ${s?s.name:o.sid}`,"Staff only");closeModal();toast("Rejected · parent and warden told");save();};
ACT.opMeet=d=>{if(!isP())return;const o=HSTL.outpass.find(x=>x.id===d.id),s=o&&sById(o.sid);if(!o)return;const m=o.meet||{};
  openModal(()=>modalFrame("Ask the parent to come and meet you",`<form data-form="opMeetSave" class="formgrid"><input type="hidden" name="id" value="${o.id}">
    <p class="full">${esc(s?s.name:"")} · ${esc(s?s.father:"")} · to ${esc(o.to)}</p>
    <div class="field"><label for="op-md">Day</label><input id="op-md" type="date" name="day" value="${esc(m.day||DAY_DATE[TODAY.day]||"")}"></div>
    <div class="field"><label for="op-mt">Time</label><input id="op-mt" type="time" name="time" value="${esc(m.time||"15:30")}"></div>
    <div class="field full"><label for="op-mn">Note for the parent (optional)</label><textarea id="op-mn" name="note" rows="2" maxlength="300" placeholder="e.g. Please bring the student along">${esc(m.note||"")}</textarea></div>
    <p class="sub full">The outpass stays open. After the meeting, approve or reject it here.</p>
    <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Ask to meet</button></div></form>`));};
FORM.opMeetSave=d=>{if(!isP())return;const o=HSTL.outpass.find(x=>x.id===d.id),s=o&&sById(o.sid);if(!o||!["pending","meet"].includes(o.status))return;
  const tm=d.time?(()=>{const [h,mi]=d.time.split(":").map(Number);return (h%12||12)+":"+String(mi).padStart(2,"0")+(h<12?" am":" pm");})():"";
  const when=[d.day?nice(d.day):"",tm].filter(Boolean).join(", ");
  o.status="meet";o.meet={day:d.day||"",time:d.time||"",when,note:String(d.note||"").trim(),at:nice(DAY_DATE[TODAY.day])+" "+nowT(),by:S.user.n};
  tell(o,`About the outpass for ${s?s.first:"your child"} to ${o.to}: please come and meet the principal${when?" on "+when:""}.${o.meet.note?" "+o.meet.note:""}`);
  audit(`Asked to meet about hostel outpass ${o.id} for ${s?s.name:o.sid}`,"Staff only");closeModal();toast("Parent asked to come and meet you");save();};

/* ---------- where the principal sees them ---------- */
if(PAGES.hsum){const v=PAGES.hsum.view;PAGES.hsum.view=function(){const h=v.apply(this,arguments);if(!isP())return h;const desk=window.vvOutpassDesk();
  return desk?h.replace(/(<div class="v62-kpis">)/,desk+"$1"):h;};}
if(PAGES.approvals){const v=PAGES.approvals.view;PAGES.approvals.view=function(){const h=v.apply(this,arguments);if(!isP()||(S.ui.pcv&&S.ui.pcv!=="desk"))return h;
  const L=open();return L.length?`<div class="op-jump">🏠 ${L.length} hostel outpass request${L.length>1?"s":""} waiting · <button type="button" class="linkish" data-go="hsum">Decide on the Hostel page</button></div>`+h:h;};}
if(typeof badge==="function"){const ob=badge;badge=function(id){if(id==="hsum"&&isP()){const n=open().filter(o=>o.status==="pending").length;return n?`<span class="cnt">${n}</span>`:"";}return ob(id);};}
})();
