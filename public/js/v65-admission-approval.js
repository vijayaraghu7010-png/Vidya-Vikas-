/* v65 · New admissions wait for the principal's approval (17 Dec 2026, user's request)
   - Reception (or a teacher on the admission desk) fills the admission form and presses "Send to the principal".
     The documents are uploaded at once; nothing is added to the class yet. The request is kept in ADM_REQ.
   - The principal gets a pop-up with the full admission sheet: Approve (the student is admitted, admission number
     and parent login made) or Reject (with a reason). "Later" closes it; it comes back for a new request.
   - Reception sees each request's status under the form.
   The server refuses a new student from Reception without this approval (rules.js, STUDENTS and ADM_REQ). */
(function(){
const A=()=>window.vvAdm||{};
const isP=()=>S.role==="principal";
const SENDER=()=>roleKey()==="front"||(S.role==="teacher"&&!!((S.user||{}).duties||{}).adm);
const nrm=v=>String(v||"").toLowerCase().replace(/\s+/g," ").trim();
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const L=()=>typeof ADM_REQ!=="undefined"?ADM_REQ:[];
const pend=()=>L().filter(r=>r.status==="pending");
const clsTxt=v=>{const m=/^rule:([^|]+)\|(\w+)$/.exec(v||"");return m?(m[1]==="UKG"?"UKG":"Class "+m[1])+" · "+(m[2]==="CBSE"?"CBSE":"State board")+" · section by the rule":cl(v)+" · "+((typeof boardOf==="function"&&boardOf(v)==="CBSE")?"CBSE":"State board");};
const gradeC=v=>{const m=/^rule:([^|]+)\|/.exec(v||"");return m?m[1]:String(v).split("-")[0];};
const nowTxt=()=>{const d=new Date();return d.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+" "+d.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});};
const staffName=id=>((typeof TEACHERS!=="undefined"?TEACHERS:[]).concat(typeof OFFICE!=="undefined"?OFFICE:[]).find(x=>x.id===id)||{}).n||id;

/* ---------- 1 · Reception: the form now sends the admission to the principal ---------- */
const orig=FORM.acAdmit;
FORM.acAdmit=async function(d,f,e){
  if(isP())return orig.apply(this,arguments);   /* the principal may still admit directly */
  if(!SENDER()){toast("Only Reception sends admissions.");return;}
  const V=A(),bad=V.checkStu&&V.checkStu(d);if(bad){toast(bad);return;}
  const c=d.cls;if(!c||(!CLASSES.includes(c)&&!/^rule:/.test(c))){toast("Choose the class");return;}
  const rc=typeof effCls==="function"?effCls(c):c;
  const need=V.needDocs?V.needDocs(rc):[],files={};
  f.querySelectorAll('input[type="file"][name^="doc_"]').forEach(el=>{if(el.files&&el.files[0])files[el.name.slice(4)]=el.files[0];});
  const miss=need.filter(k=>!files[k]);
  const dob=V.isoToDob?V.isoToDob(d.dob):d.dob;
  const dup=STUDENTS.find(s=>nrm(s.name)===nrm(d.name)&&s.dob===dob)||pend().find(r=>nrm(r.d.name)===nrm(d.name)&&r.d.dob===d.dob);
  const dupId=dup&&(dup.id||"");
  if(dup&&S.ui.arDupOk!==dupId){S.ui.arDupOk=dupId;toast(dup.name?dup.name+" with the same date of birth is already "+dup.id+" in "+dup.cls+". Press Send again if this is a different child":"This child is already waiting for the principal. Press Send again to send another");return;}
  toast("Uploading documents…");
  const docs={};
  try{for(const [k,file] of Object.entries(files)){const r=await uploadFile(file);docs[k]={id:r.id,name:r.name,at:typeof isoShort==="function"&&typeof todayISO!=="undefined"?isoShort(todayISO):""};}}
  catch(err){toast("Upload failed: "+err.message);return;}
  const fields={};Object.entries(d).forEach(([k,v])=>{if(typeof v==="string"||typeof v==="number"||typeof v==="boolean")fields[k]=v;});
  const req={id:"AR-"+Date.now().toString(36).toUpperCase(),status:"pending",by:S.user.id,byName:S.user.n||S.user.name||"",at:nowTxt(),d:fields,docs};
  ADM_REQ.unshift(req);
  S.ui.arMissOk=null;S.ui.arDupOk=null;
  audit("Sent the admission of "+String(d.name).trim()+" ("+clsTxt(c)+") to the principal for approval","Staff only");
  try{f.reset();}catch(_){}
  save();
  openModal(()=>modalFrame("Sent to the principal",`<p>The admission of <b>${esc(String(d.name).trim())}</b> for ${esc(clsTxt(c))} is waiting for the principal's approval.</p>
    ${miss.length?note("Documents still to come",miss.map(k=>esc((V.DOC_NAME||{})[k]||k)).join(", ")+". HR can upload them after the admission.","amber"):""}
    <p class="sub">The admission number and the parent login are made when the principal approves. You will see the answer under the form.</p>`,{actions:`<button class="btn primary" data-act="closeModal">Done</button>`}));
};

/* the form's button and a list of what was sent */
const T={pending:["Waiting for the principal","warn"],approved:["Approved","ok"],rejected:["Rejected","bad"]};
if(PAGES.acnew){const v=PAGES.acnew.view;PAGES.acnew.view=function(){let h=v.apply(this,arguments);
  if(isP())return h;
  h=h.replace(/<button class="btn primary">Admit student<\/button>/,`<button class="btn primary">Send to the principal for approval</button><span class="sub ar-hint">The student is admitted when the principal approves.</span>`);
  const mine=L().filter(r=>!isRm(r)).slice(0,12);
  if(!mine.length)return h;
  return h+`<section class="block ar-sent"><h2>Sent to the principal <small>${pend().filter(r=>!isRm(r)).length} waiting</small></h2><ul class="ar-list">${mine.map(r=>{const t=T[r.status]||[r.status,"mute"];
    return `<li><div><b>${esc(r.d.name||"")}</b><span>${esc(clsTxt(r.d.cls))} · sent ${esc(r.at)}${r.byName?" by "+esc(r.byName):""}</span>
      ${r.status==="approved"&&r.sid?`<span>Admission number <b class="mono">${esc(r.sid)}</b> · parent login vvm${esc(String(r.sid).replace(/\D/g,"").slice(-4))} / vvmp</span>`:""}
      ${r.status==="rejected"&&r.note?`<span class="ar-why">Reason: ${esc(r.note)}</span>`:""}</div>${pill(t[0],t[1])}</li>`;}).join("")}</ul></section>`;};
  PAGES.acnew.sub="Enter the student's details and upload the documents, then send the admission to the principal. The admission number and parent login are made when the principal approves.";
}

/* ---------- 2 · the principal: a pop-up with the admission sheet ---------- */
const V2=(r,k)=>{const x=r.d[k];return x==null||x===""?"—":esc(x);};
function sheet(r){
  const d=r.d,V=A(),rc=typeof effCls==="function"?effCls(d.cls):d.cls,need=V.needDocs?V.needDocs(rc):[];
  const g=gradeC(d.cls),sib=STUDENTS.find(s=>V.digits&&V.digits(s.phone)&&V.digits(s.phone)===V.digits(d.phone));
  const inCls=STUDENTS.filter(s=>s.cls===rc).length;
  const row=(l,v)=>`<div><span>${l}</span><b>${v}</b></div>`;
  const route=d.route?(ROUTES.find(x=>x.id===d.route)||{}).id||d.route:"";
  const docs=[...new Set([...need,...Object.keys(r.docs||{})])];
  return `<div class="ar-sheet">
    <div class="ar-top"><span class="ar-av" aria-hidden="true">${esc(ini(d.name||"?"))}</span><div><b>${esc(d.name||"")}</b><span>${esc(clsTxt(d.cls))}</span><small>Sent by ${esc(r.byName||staffName(r.by))} · ${esc(r.at)}</small></div></div>
    <div class="ar-cols">
      <div><h3>Student</h3><div class="rows">${row("Class",esc(clsTxt(d.cls)))}${row("Gender",d.gender==="F"?"Girl":"Boy")}${row("Date of birth",V2(r,"dob"))}${row("Blood group",V2(r,"blood"))}${row("Aadhaar",V2(r,"aadhaar"))}
        ${d.group?row("Group",esc(d.group)):""}${row("Previous school",V2(r,"prevSchool"))}${d.prevMarks!==""&&d.prevMarks!=null?row("Previous marks",esc(d.prevMarks)+" / "+esc(d.prevMax||500)):""}
        ${row("Mother tongue",V2(r,"lang"))}${row("Community",V2(r,"community"))}${row("Religion",V2(r,"religion"))}</div></div>
      <div><h3>Parents</h3><div class="rows">${row("Father",V2(r,"father"))}${row("Father's work",V2(r,"fJob"))}${row("Mother",V2(r,"mother"))}${row("Mother's work",V2(r,"mJob"))}${row("Phone",V2(r,"phone"))}${row("Other phone",V2(r,"phone2"))}${row("Email",V2(r,"email"))}${row("Address",V2(r,"addr"))}</div></div>
      <div><h3>School</h3><div class="rows">${row("Students in the class now",inCls)}${row("Hostel",d.hostel?"Yes":"No")}${row("School bus",route&&!d.hostel?esc(route)+(d.stop?" · stop "+esc(d.stop):""):"No")}${row("RTE seat",d.rte?"Yes":"No")}
        ${sib?row("Brother or sister here",esc(sib.name)+" ("+sib.id+", "+esc(sib.cls)+")"):""}</div>
        <h3>Documents</h3><ul class="ar-docs">${docs.map(k=>{const f=(r.docs||{})[k];return `<li class="${f?"ok":"no"}">${f?`<a href="/api/file/${esc(f.id)}" target="_blank" rel="noopener">✓ ${esc((V.DOC_NAME||{})[k]||k)}</a>`:`✕ ${esc((V.DOC_NAME||{})[k]||k)} <small>not given</small>`}</li>`;}).join("")}</ul></div>
    </div></div>`;
}
function popup(){
  const P=pend();if(!P.length)return modalFrame("No admissions waiting",`<p>Every admission has been decided.</p>`,{actions:`<button class="btn primary" data-act="closeModal">Close</button>`});
  let i=Math.max(0,P.findIndex(r=>r.id===S.ui.arCur));const r=P[i];S.ui.arCur=r.id;
  const nav=P.length>1?`<div class="ar-nav"><button class="btn sm" data-act="arGo" data-d="-1"${i?"":" disabled"} aria-label="Previous admission">‹</button><span>${i+1} of ${P.length}</span><button class="btn sm" data-act="arGo" data-d="1"${i<P.length-1?"":" disabled"} aria-label="Next admission">›</button></div>`:"";
  const rej=S.ui.arRej===r.id,rm=isRm(r);
  return modalFrame(isMv(r)?"Move a student? Your confirmation is needed":rm?"Remove a student? Your confirmation is needed":"New admission for your approval",`${nav}${rm?rmSheet(r):sheet(r)}
    ${rej?`<form class="ar-rej" data-form="arRejSave"><input type="hidden" name="id" value="${r.id}"><div class="field"><label for="ar-why">${rm?"Why the student stays (the class in-charge sees this)":"Reason for rejecting (Reception sees this)"}</label><textarea id="ar-why" name="why" rows="2" required maxlength="300" placeholder="${rm?"e.g. Meet the parents first":"e.g. No seat in this class, documents not right"}"></textarea></div>
      <div class="row ar-btns"><button type="button" class="btn" data-act="arRejNo">Back</button><button class="btn danger">${isMv(r)?"Don't move":rm?"Keep the student":"Reject the admission"}</button></div></form>`:""}`,
    {sub:P.length>1?P.length+" requests are waiting":"Check the details and decide",
     actions:rej?"":rm?`<div class="ar-btns"><button class="btn" data-act="arLater">Later</button><button class="btn" data-act="arRej" data-id="${r.id}">${isMv(r)?"Don't move":"Keep the student"}</button><button class="btn ${isMv(r)?"primary":"danger"}" data-act="arRmYes" data-id="${r.id}">${isMv(r)?"Confirm move":"Confirm removal"}</button></div>`
       :`<div class="ar-btns"><button class="btn" data-act="arLater">Later</button><button class="btn danger-ghost" data-act="arRej" data-id="${r.id}">Reject</button><button class="btn primary" data-act="arYes" data-id="${r.id}">Approve and admit</button></div>`});
}
const show=()=>{S.ui.arRej=null;openModal(popup,{wide:true});};
window.vvAdmPopup=show;
ACT.arOpen=()=>show();
ACT.arGo=d=>{const P=pend(),i=P.findIndex(r=>r.id===S.ui.arCur);const n=P[i+(+d.d)];if(n){S.ui.arCur=n.id;S.ui.arRej=null;render(true);}};
ACT.arLater=()=>{pend().forEach(r=>SEEN.add(r.id));closeModal();};
ACT.arRej=d=>{S.ui.arRej=d.id;render(true);setTimeout(()=>{const t=document.getElementById("ar-why");if(t)t.focus();},30);};
ACT.arRejNo=()=>{S.ui.arRej=null;render(true);};
const next=()=>{S.ui.arRej=null;const P=pend();if(P.length){S.ui.arCur=P[0].id;render(true);}else closeModal();};
FORM.arRejSave=d=>{if(!isP())return;const r=L().find(x=>x.id===d.id);if(!r||r.status!=="pending")return;const why=String(d.why||"").trim();if(!why){toast("Write the reason");return;}
  Object.assign(r,{status:"rejected",note:why.slice(0,300),decidedBy:S.user.id,decidedAt:nowTxt()});
  if(isRm(r)){audit((isMv(r)?"Did not move ":"Kept ")+r.name+" ("+r.sid+") in "+r.cls+": "+why,"Staff only");toast(r.name+" stays in "+r.cls+" · the class in-charge is told");}
  else{audit("Rejected the admission of "+r.d.name+" ("+clsTxt(r.d.cls)+"): "+why,"Staff only");toast("Admission rejected · "+(r.kind==="admit"?"the class in-charge":"Reception")+" is told");}if(typeof queueFlush==="function")queueFlush();next();};
ACT.arYes=async d=>{if(!isP())return;const r=L().find(x=>x.id===d.id);if(!r||r.status!=="pending")return;
  const V=A(),dd={...r.d},dob=V.isoToDob?V.isoToDob(dd.dob):dd.dob;
  const dup=STUDENTS.find(s=>nrm(s.name)===nrm(dd.name)&&s.dob===dob);
  S.ui.acMissOk=dd.name;S.ui.acDupOk=dup?dup.id:null;
  const before=new Set(STUDENTS.map(s=>s.id));
  const empty={querySelector:()=>null,querySelectorAll:()=>[],reset(){}};
  await FORM.acAdmit(dd,empty);   /* the full admission: number, roll, family, parent login, section rule */
  const st=STUDENTS.find(s=>!before.has(s.id));
  if(!st){return;}  /* the admission's own check said why (toast) */
  st.docs=Object.assign({},r.docs||{},st.docs||{});st.admBy=r.by;st.apprBy=S.user.id;
  Object.assign(r,{status:"approved",sid:st.id,decidedBy:S.user.id,decidedAt:nowTxt()});
  audit("Approved the admission of "+st.name+" as "+st.id+" in "+st.cls+" (sent by "+(r.byName||staffName(r.by))+")","Staff only");
  save();
  /* the admission's own "Admitted" window is showing; more waiting → offer the next one */
  if(pend().length)setTimeout(()=>toast(pend().length+" more admission"+(pend().length>1?"s":"")+" waiting · open Admissions to review"),400);
};
["arOpen","arGo","arLater","arRej","arRejNo"].forEach(a=>{if(typeof READ_ACTS!=="undefined")READ_ACTS.add(a);});

/* pops up by itself for the principal when a request is waiting that was not put off with "Later" */
const SEEN=new Set();
{const r0=render;render=function(){const out=r0.apply(this,arguments);
  if(isP()&&!S.overlay&&!S.ui.arBusy){const fresh=pend().filter(r=>!SEEN.has(r.id));
    if(fresh.length){S.ui.arBusy=true;setTimeout(()=>{S.ui.arBusy=false;if(isP()&&!S.overlay&&pend().some(r=>!SEEN.has(r.id))){S.ui.arCur=fresh[0].id;show();}},250);}}
  return out;};}
/* closing the pop-up (X, Escape, outside) counts as "Later" */
{const c0=closeModal;closeModal=function(){if(isP()&&S.overlay&&S.overlay.fn===popup)pend().forEach(r=>SEEN.add(r.id));return c0.apply(this,arguments);};}

/* a banner on the principal's Admissions page and Decisions page to open it again */
const banner=()=>{const P=pend(),n=P.length,rmN=P.filter(isRm).length,adN=n-rmN;return n?`<div class="ar-banner"><div><b>${[adN?adN+" new admission"+(adN>1?"s":""):"",rmN?rmN+" student removal or move"+(rmN>1?"s":""):""].filter(Boolean).join(" and ")} waiting for you</b><span>${adN?"Admissions come with the admission sheet and documents. ":""}${rmN?"Removals are asked by the class in-charge with the reason.":""}</span></div><button class="btn primary" data-act="arOpen">Review now</button></div>`:"";};
["admissions","approvals","students"].forEach(id=>{const P=PAGES[id];if(!P)return;const v=P.view;P.view=function(){const h=v.apply(this,arguments);return isP()?banner()+h:h;};});
/* ---------- 3 · class in-charge: remove a student (the principal confirms) and admit a new child (the principal approves) ---------- */
const CTc=()=>["teacher","principal"].includes(S.role)&&typeof me==="function"&&me()&&me().ct;
const isRm=r=>r.kind==="remove"||r.kind==="move";const isMv=r=>r.kind==="move";
const WHYMV=["Section change asked by the parents","Change of group (subjects)","Change of board (CBSE / State board)","Moved to another class","Other"];
const WHY=["Left the school","Transfer certificate (TC) taken","Moved to another town","Long absence, not coming back","Other"];
if(PAGES.tclass){const v=PAGES.tclass.view;PAGES.tclass.view=function(){let h=v.apply(this,arguments);if(!CTc()||(S.ui.tctab&&S.ui.tctab!=="list"))return h;
  h=h.replace(/<button type="button" class="btn primary" data-act="ctAdd">\+ Add a student<\/button>/,`<div class="ar-ctb"><button type="button" class="btn" data-act="rmOpen">− Remove or move a student</button><button type="button" class="btn primary" data-act="ctAdd">+ Add a student</button></div>`);
  const mine=L().filter(r=>r.by===S.user.id).slice(0,6);
  if(!mine.length)return h;
  const i=h.indexOf("</div>",h.indexOf('class="ct-addbar"'));
  const list=`<section class="block ar-sent"><h2>Sent to the principal <small>${mine.filter(r=>r.status==="pending").length} waiting</small></h2><ul class="ar-list">${mine.map(r=>{const t=isRm(r)?({pending:["Waiting for the principal","warn"],approved:[isMv(r)?"Moved to "+r.to:"Removed","ok"],rejected:["Kept in the class","bad"]})[r.status]:T[r.status];
    return `<li><div><b>${isMv(r)?"Move ":isRm(r)?"Remove ":"Admit "}${esc(isRm(r)?r.name:r.d.name)}${isMv(r)?" to "+esc(r.to):""}</b><span>${isRm(r)?esc(r.reason)+" · ":""}sent ${esc(r.at)}</span>${r.status==="rejected"&&r.note?`<span class="ar-why">Principal: ${esc(r.note)}</span>`:""}${!isRm(r)&&r.sid?`<span>Admission number <b class="mono">${esc(r.sid)}</b></span>`:""}</div>${pill((t||[r.status])[0],(t||[0,"mute"])[1])}</li>`;}).join("")}</ul></section>`;
  /* after the whole add bar */
  const end=h.indexOf("</div>",h.indexOf('class="ar-ctb"'));const close=end>0?h.indexOf("</div>",end+6):-1;
  return close>0?h.slice(0,close+6)+list+h.slice(close+6):list+h;};}
ACT.rmOpen=()=>{if(!CTc())return;const c=me().ct,kids=STUDENTS.filter(s=>s.cls===c).sort((a,b)=>(+a.roll||0)-(+b.roll||0));
  const waiting=new Set(pend().filter(isRm).map(r=>r.sid));
  const others=[...CLASSES].filter(x=>x!==c).sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true}));
  const gr=x=>String(x).split("-")[0],bd=x=>(typeof boardOf==="function"&&boardOf(x)==="CBSE")?"CBSE":"State board";
  const same=others.filter(x=>gr(x)===gr(c)),rest=others.filter(x=>gr(x)!==gr(c));
  const oc=x=>`<option value="${x}">${esc(cl(x))} · ${bd(x)} · ${STUDENTS.filter(s=>s.cls===x).length} students</option>`;
  openModal(()=>modalFrame("Remove or move a student · "+esc(c),`<form data-form="rmSend" class="formgrid rm-form">
    <div class="field full"><span class="flabel">What should happen?</span><div class="rm-mode">
      <label><input type="radio" name="mode" value="remove" checked><span><b>Remove from the school</b><small>Left, TC taken, moved town</small></span></label>
      <label><input type="radio" name="mode" value="move"><span><b>Move to another section or class</b><small>Stays in the school</small></span></label></div></div>
    <div class="field full"><label for="rm-s">Student</label><select id="rm-s" name="sid" required><option value="">Choose the student</option>${kids.map(s=>`<option value="${s.id}"${waiting.has(s.id)?" disabled":""}>${esc(s.roll)}. ${esc(s.name)} · ${s.id}${waiting.has(s.id)?" (already sent)":""}</option>`).join("")}</select></div>
    <div class="field full rm-only-mv"><label for="rm-to">Move to</label><select id="rm-to" name="to"><option value="">Choose the section or class</option>${same.length?`<optgroup label="Other sections of ${esc(cl(c).replace(/-.*/,""))}">${same.map(oc).join("")}</optgroup>`:""}<optgroup label="Other classes">${rest.map(oc).join("")}</optgroup></select></div>
    <div class="field full rm-only-rm"><label for="rm-w">Reason</label><select id="rm-w" name="reason">${opts(WHY.map(x=>[x,x]),WHY[0])}</select></div>
    <div class="field full rm-only-mv"><label for="rm-wm">Reason</label><select id="rm-wm" name="reasonMv">${opts(WHYMV.map(x=>[x,x]),WHYMV[0])}</select></div>
    <div class="field full"><label for="rm-n">Note for the principal</label><textarea id="rm-n" name="note" rows="2" maxlength="300" placeholder="e.g. Father transferred to Chennai, parents met on 2 Dec"></textarea></div>
    <p class="sub full rm-only-rm">The student stays in your class until the principal confirms. Then they leave every class list and are kept in the former students' records.</p>
    <p class="sub full rm-only-mv">The student stays in your class until the principal confirms. Then they move with all their marks and records, and get the next roll number there.</p>
    <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn danger">Send to the principal</button></div></form>`));};
FORM.rmSend=d=>{if(!CTc())return;const c=me().ct,s=STUDENTS.find(x=>x.id===d.sid&&x.cls===c);if(!s){toast("Choose the student");return;}
  if(pend().some(r=>isRm(r)&&r.sid===s.id)){toast(s.name+" is already waiting for the principal");return;}
  if(d.mode==="move"){const to=d.to;if(!to||!CLASSES.includes(to)||to===c){toast("Choose the section or class to move to");return;}
    const why=WHYMV.includes(d.reasonMv)?d.reasonMv:"Other";
    ADM_REQ.unshift({id:"AR-"+Date.now().toString(36).toUpperCase(),kind:"move",status:"pending",by:S.user.id,byName:S.user.n||"",at:nowTxt(),sid:s.id,name:s.name,cls:c,roll:s.roll,to,reason:why,note:String(d.note||"").trim().slice(0,300),d:{}});
    audit("Asked the principal to move "+s.name+" ("+s.id+") from "+c+" to "+to+": "+why,"Staff only");
    closeModal();toast("Sent to the principal · "+s.name+" stays in "+c+" until confirmed");save();return;}
  ADM_REQ.unshift({id:"AR-"+Date.now().toString(36).toUpperCase(),kind:"remove",status:"pending",by:S.user.id,byName:S.user.n||"",at:nowTxt(),sid:s.id,name:s.name,cls:c,roll:s.roll,reason:WHY.includes(d.reason)?d.reason:"Other",note:String(d.note||"").trim().slice(0,300),d:{}});
  audit("Asked the principal to remove "+s.name+" ("+s.id+") from "+c+": "+d.reason,"Staff only");
  closeModal();toast("Sent to the principal · "+s.name+" stays in "+c+" until confirmed");save();};
/* the class in-charge's own admission form also goes to the principal */
if(FORM.ctAdmit){const direct=FORM.ctAdmit;FORM.ctAdmit=function(d){if(!CTc())return;
  /* a principal is the one who approves, so their own new student is added at once */
  if(S.role==="principal")return direct.apply(this,arguments);
  const c=me().ct;d.cls=c;const bad=A().checkStu&&A().checkStu(d);if(bad){toast(bad);return;}
  const fields={};Object.entries(d).forEach(([k,v])=>{if(typeof v==="string"||typeof v==="number"||typeof v==="boolean")fields[k]=v;});
  ADM_REQ.unshift({id:"AR-"+Date.now().toString(36).toUpperCase(),kind:"admit",status:"pending",by:S.user.id,byName:S.user.n||"",at:nowTxt(),d:fields,docs:{}});
  audit("Sent the admission of "+String(d.name).trim()+" ("+c+") to the principal for approval","Staff only");
  closeModal();toast("Sent to the principal for approval");save();};}
["rmOpen"].forEach(a=>{if(typeof READ_ACTS!=="undefined")READ_ACTS.add(a);});

/* the principal's side of a removal */
function rmSheet(r){
  const s=STUDENTS.find(x=>x.id===r.sid)||{};const row=(l,v)=>`<div><span>${l}</span><b>${v}</b></div>`;
  const EXm=new Map((EXAMS||[]).map(e=>[e.id,e]));let t=0,n=0;Object.entries(MARKS[r.sid]||{}).forEach(([e,subs])=>{const E=EXm.get(e);if(!E)return;Object.values(subs||{}).forEach(v=>{if(v!=null&&v!==""&&!isNaN(+v)){t+=+v*100/(E.max||100);n++;}});});
  const fb=(typeof FEEDBACK!=="undefined"?FEEDBACK:[]).filter(f=>f.sid===r.sid).length;
  return `<div class="ar-sheet">
    <div class="ar-top${isMv(r)?" ar-mv":" ar-rm"}"><span class="ar-av" aria-hidden="true">${esc(ini(r.name||"?"))}</span><div><b>${esc(r.name)}</b><span>${esc(cl(r.cls))} · roll ${esc(r.roll)} · ${esc(r.sid)}</span><small>Asked by ${esc(r.byName||staffName(r.by))} (class in-charge) · ${esc(r.at)}</small></div></div>
    ${isMv(r)?`<div class="ar-move"><span>${esc(cl(r.cls))}</span><i aria-hidden="true">→</i><span><b>${esc(cl(r.to))}</b> · ${(typeof boardOf==="function"&&boardOf(r.to)==="CBSE")?"CBSE":"State board"} · ${STUDENTS.filter(x=>x.cls===r.to).length} students now</span></div>`:""}
    <div class="ar-reason${isMv(r)?" mv":""}"><b>${esc(r.reason)}</b>${r.note?`<p>${esc(r.note)}</p>`:""}</div>
    ${s.id?`<div class="ar-cols">
      <div><h3>Student</h3><div class="rows">${row("Class",esc(cl(s.cls)))}${row("Joined",esc(s.joined||"—"))}${row("Date of birth",esc(s.dob||"—"))}${row("Hostel",s.hostel?"Yes":"No")}${row("School bus",s.route&&!s.hostel?esc(s.route):"No")}</div></div>
      <div><h3>Parents</h3><div class="rows">${row("Father",esc(s.father||"—"))}${row("Mother",esc(s.mother||"—"))}${row("Phone",esc(s.phone||"—"))}</div></div>
      <div><h3>In school</h3><div class="rows">${row("Attendance",s.att!=null?esc(s.att)+"%":"—")}${row("Average marks",n?Math.round(t/n*10)/10+"%":"—")}${row("Teacher feedback notes",fb)}</div></div></div>`
      :note("Already gone","This student is no longer in the school list.","blue")}</div>`;
}
ACT.arRmYes=d=>{if(!isP())return;const r=L().find(x=>x.id===d.id);if(!r||r.status!=="pending")return;
  if(isMv(r)){const s=STUDENTS.find(x=>x.id===r.sid);if(!s){toast("This student is no longer in the school");return;}
    if(!CLASSES.includes(r.to)){toast(r.to+" is not a class any more");return;}
    const from=s.cls;s.cls=r.to;s.roll=Math.max(0,...STUDENTS.filter(x=>x.cls===r.to&&x.id!==s.id).map(x=>+x.roll||0))+1;
    if(typeof SENIOR==="function"&&!SENIOR(r.to))delete s.group;
    Object.assign(r,{status:"approved",decidedBy:S.user.id,decidedAt:nowTxt()});
    audit("Moved "+s.name+" ("+s.id+") from "+from+" to "+r.to+": "+r.reason+" (asked by "+(r.byName||staffName(r.by))+")","Staff only");
    toast(s.name+" moved to "+r.to+" · roll "+s.roll);try{deriveAll();}catch(e){}
    if(typeof queueFlush==="function")queueFlush();next();return;}
  const i=STUDENTS.findIndex(s=>s.id===r.sid);
  if(i>=0){const s=STUDENTS[i];
    if(typeof ALUMNI!=="undefined")ALUMNI.push(Object.assign(JSON.parse(JSON.stringify(s)),{marks:JSON.parse(JSON.stringify(MARKS[s.id]||{})),left:{y:SCHOOL.year,at:nowTxt(),why:r.reason+(r.note?" · "+r.note:""),by:S.user.id,askedBy:r.by}}));
    STUDENTS.splice(i,1);delete MARKS[s.id];}
  Object.assign(r,{status:"approved",decidedBy:S.user.id,decidedAt:nowTxt()});
  audit("Confirmed the removal of "+r.name+" ("+r.sid+") from "+r.cls+": "+r.reason+" (asked by "+(r.byName||staffName(r.by))+")","Staff only");
  toast(r.name+" removed from "+r.cls+" · kept in former students");try{deriveAll();}catch(e){}
  if(typeof queueFlush==="function")queueFlush();next();};

})();
