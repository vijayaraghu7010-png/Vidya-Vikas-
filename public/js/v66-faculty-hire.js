/* v66 · New faculty: principal → director → admin (17 Dec 2026, user's request)
   1. The principal adds a new faculty member with only the name, qualification and salary (subject optional).
      The request goes straight to the director (APPROVALS type "hire", data.short).
   2. The director gets a pop-up: Approve or Reject.
   3. After approval the admin panel gets a pop-up to fill in the other details and choose the employee ID and password.
      The server makes the faculty record and the login (POST /api/admin/hire). */
(function(){
const isP=()=>S.role==="principal";
const isD=()=>typeof isDirector==="function"&&isDirector();
const isA=()=>S.role==="office"&&S.okey==="admin";
const money=v=>typeof inr==="function"?inr(+v||0):"₹"+(+v||0).toLocaleString("en-IN");
const who=id=>((typeof nameOf==="function"&&nameOf(id))||id);
const atDir=a=>a.type==="hire"&&a.status!=="done"&&(a.chain||[])[a.step]==="director";
const forDir=()=>APPROVALS.filter(atDir);
const forAdm=()=>APPROVALS.filter(a=>a.type==="hire"&&a.status==="done"&&a.result==="Approved"&&(a.data||{}).short&&!(a.data||{}).empId);
const ALL_SUBS=()=>[...new Set([...Object.values(SUBJECTS).flat(),"Physical Education"])].sort();

/* ---------- 1 · principal: a short form ---------- */
const oldOpen=ACT.hireOpen;
ACT.hireOpen=function(){
  if(!isP())return oldOpen&&oldOpen.apply(this,arguments);
  openModal(()=>modalFrame("Add new faculty",`<form data-form="hfReq" class="formgrid">
    <div class="field full"><label for="hf-n">Full name</label><input id="hf-n" name="n" required maxlength="80" autocomplete="off" placeholder="e.g. R. Karthik"></div>
    <div class="field"><label for="hf-q">Qualification</label><input id="hf-q" name="qual" required maxlength="80" placeholder="e.g. M.Sc, B.Ed"></div>
    <div class="field"><label for="hf-b">Monthly salary (₹)</label><input id="hf-b" name="basic" type="number" min="1000" max="500000" step="500" required inputmode="numeric" placeholder="e.g. 42000"></div>
    <div class="field full"><label for="hf-s">Subject (optional)</label><input id="hf-s" name="subs" maxlength="80" placeholder="e.g. Physics"></div>
    <div class="field full"><label for="hf-r">Note for the director (optional)</label><textarea id="hf-r" name="reason" rows="2" maxlength="300" placeholder="e.g. Physics load for Classes 9 to 12 is too high"></textarea></div>
    <p class="sub full">The director approves it. Then the admin adds the other details and makes the employee ID and password.</p>
    <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Send to the director</button></div></form>`));
};
FORM.hfReq=d=>{if(!isP())return;
  const n=String(d.n||"").trim().replace(/\s+/g," "),qual=String(d.qual||"").trim(),basic=parseInt(d.basic,10);
  if(!n||!qual||!(basic>=1000)){toast("Fill in the name, qualification and salary");return;}
  const subs=String(d.subs||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,4);
  const a=newApproval("hire","New faculty: "+n+(subs.length?" ("+subs.join(", ")+")":""),["director"],"3 working days",
    {kind:"teacher",short:true,n,qual,basic,subs,reason:String(d.reason||"").trim().slice(0,300)});
  closeModal();toast("Sent to the director for approval");render(true);if(typeof queueFlush==="function")queueFlush();
};
/* the button on Staff says "Add new faculty" for the principal, and shows where each request is */
if(PAGES.staff){const v=PAGES.staff.view;PAGES.staff.view=function(){let h=v.apply(this,arguments);if(!isP())return h;
  h=h.replace('data-act="hireOpen">Add new employee</button><span class="sub">New staff join after the director approves. The employee ID and login are made then.</span>',
    'data-act="hireOpen">Add new faculty</button><span class="sub">Name, qualification and salary go to the director. After approval the admin makes the employee ID and password.</span>');
  const L=APPROVALS.filter(a=>a.type==="hire"&&(a.data||{}).short).slice(0,6);
  if(!L.length)return h;
  const st=a=>a.status!=="done"?["With the director","warn"]:a.result!=="Approved"?["Rejected by the director","bad"]:a.data.empId?["Joined · "+a.data.empId,"ok"]:["Approved · admin is adding details","info"];
  const box=`<section class="block hf-list"><h2>New faculty requests</h2><ul class="ar-list">${L.map(a=>{const s=st(a);return `<li><div><b>${esc(a.data.n)}</b><span>${esc(a.data.qual)} · ${money(a.data.basic)} a month${(a.data.subs||[]).length?" · "+esc(a.data.subs.join(", ")):""} · sent ${esc(a.raised||"")}</span></div>${pill(s[0],s[1])}</li>`;}).join("")}</ul></section>`;
  const i=h.indexOf('data-act="hireOpen"');if(i<0)return box+h;const j=h.indexOf("</div>",i);return h.slice(0,j+6)+box+h.slice(j+6);};}

/* ---------- 2 · director: approval pop-up ---------- */
function dirPop(){
  const L=forDir();if(!L.length)return modalFrame("Nothing waiting",`<p>Every new faculty request is decided.</p>`,{actions:`<button class="btn primary" data-act="closeModal">Close</button>`});
  let i=Math.max(0,L.findIndex(a=>a.id===S.ui.hfCur));const a=L[i],d=a.data||{};S.ui.hfCur=a.id;
  const row=(l,v)=>`<div><span>${l}</span><b>${v}</b></div>`;
  const nav=L.length>1?`<div class="ar-nav"><button class="btn sm" data-act="hfGo" data-d="-1"${i?"":" disabled"} aria-label="Previous">‹</button><span>${i+1} of ${L.length}</span><button class="btn sm" data-act="hfGo" data-d="1"${i<L.length-1?"":" disabled"} aria-label="Next">›</button></div>`:"";
  return modalFrame("New faculty for your approval",`${nav}<div class="ar-sheet">
    <div class="ar-top"><span class="ar-av" aria-hidden="true">${esc(ini(d.n||"?"))}</span><div><b>${esc(d.n||"")}</b><span>${esc(d.qual||"—")}${(d.subs||[]).length?" · "+esc(d.subs.join(", ")):""}</span><small>Asked by ${esc(who(a.by))} · ${esc(a.raised||"")}</small></div></div>
    <div class="hf-pay"><span>Monthly salary</span><b>${money(d.basic)}</b><small>${money((+d.basic||0)*12)} a year</small></div>
    <div class="rows hf-rows">${row("Qualification",esc(d.qual||"—"))}${(d.subs||[]).length?row("Subject",esc(d.subs.join(", "))):""}${d.exp!=null&&!d.short?row("Experience",(+d.exp||0)+" years"):""}${d.joined&&!d.short?row("Joins",esc(d.joined)):""}${d.reason?row("Why",esc(d.reason)):""}${row("Request",esc(a.id))}</div>
    <p class="sub">${d.short?"After you approve, the admin adds the other details and makes the employee ID and password.":"After you approve, the employee is added to staff."}</p></div>`,
    {sub:L.length>1?L.length+" requests are waiting":"Approve or reject",
     actions:`<div class="ar-btns"><button class="btn" data-act="hfLater">Later</button><button class="btn danger-ghost" data-act="hfNo" data-id="${a.id}">Reject</button><button class="btn primary" data-act="hfYes" data-id="${a.id}">Approve</button></div>`});
}
ACT.hfGo=d=>{const L=forDir(),i=L.findIndex(a=>a.id===S.ui.hfCur),n=L[i+(+d.d)];if(n){S.ui.hfCur=n.id;render(true);}};
const nextDir=()=>{const L=forDir();if(L.length){S.ui.hfCur=L[0].id;openModal(dirPop,{wide:true});}};
/* v88: the decision is saved on the server before the next one opens (before, it could stay only on this screen
   when the server was asleep, and came back after the page was opened again) */
async function hfDecide(d,ok){if(!isD()||S.ui.hfSaving)return;
  S.ui.hfSaving=true;decide(d.id,ok);SEEN.add(d.id);
  document.querySelectorAll("#overlay .ar-btns .btn").forEach(b=>{b.disabled=true;});
  const btn=document.querySelector(`#overlay [data-act="${ok?"hfYes":"hfNo"}"]`);if(btn)btn.textContent="Saving…";
  const saved=await saveNow(90000);S.ui.hfSaving=false;
  if(!saved){toast("Not saved yet: the school server is not answering. Keep this page open, it is tried again.");}
  else toast(ok?"Approved and saved":"Rejected and saved");
  closeModal();setTimeout(nextDir,200);}
ACT.hfYes=d=>hfDecide(d,true);
ACT.hfNo=d=>hfDecide(d,false);
ACT.hfLater=()=>{if(isD()){forDir().forEach(a=>SEEN.add(a.id));closeModal();return;}
  /* admin: keep it in the Later vault (saved, so it does not pop up again on any device) */
  const a=APPROVALS.find(x=>x.id===S.ui.hfCur);
  if(a&&isA()&&!a.later){a.later={at:new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}),by:String((S.user&&S.user.id)||"admin")};toast("Kept in Later · open it from the dashboard when ready");}
  forAdm().forEach(x=>SEEN.add(x.id));closeModal();render(true);};
ACT.hfUnlater=d=>{const a=APPROVALS.find(x=>x.id===d.id);if(a&&isA()){delete a.later;S.ui.hfCur=a.id;S.ui.hfDone=null;openModal(admPop,{wide:true});}};
ACT.hfOpenOne=d=>{S.ui.hfCur=d.id;S.ui.hfDone=null;openModal(admPop,{wide:true});};
/* the director's login allows only listed actions */
["hfGo","hfYes","hfNo","hfLater","hfOpenDir"].forEach(a=>{if(typeof READ_ACTS!=="undefined")READ_ACTS.add(a);});
ACT.hfOpenDir=()=>{S.ui.hfCur=null;openModal(dirPop,{wide:true});};

/* ---------- 3 · admin: the details, employee ID and password ---------- */
const nextId=()=>{const n=[...TEACHERS,...OFFICE,...(typeof WORKERS!=="undefined"?WORKERS:[])].map(s=>+String(s.id).split("-")[1]||0).filter(x=>x<1000);return "EMP-"+String(Math.max(0,...n)+1).padStart(3,"0");};
const newPw=()=>{const a="abcdefghjkmnpqrstuvwxyz",g="23456789";let p="";for(let i=0;i<5;i++)p+=a[Math.floor(Math.random()*a.length)];p=p[0].toUpperCase()+p.slice(1);for(let i=0;i<3;i++)p+=g[Math.floor(Math.random()*g.length)];return p;};
function admPop(){
  const done=S.ui.hfDone;
  if(done)return modalFrame("Login ready",`<div class="hf-done"><p><b>${esc(done.n)}</b> is added to the faculty.</p>
    <div class="rows"><div><span>Employee ID (username)</span><b class="mono">${esc(done.id)}</b></div><div><span>Password</span><b class="mono">${esc(done.pw)}</b></div><div><span>Login</span><b>Faculty tab on the school ERP</b></div></div>
    ${note("Give this to the teacher","Write the ID and password down or print this page now. The password is not shown again. The teacher can change it from My profile.","amber")}</div>`,
    {actions:`<div class="ar-btns"><button class="btn" data-act="print">Print</button><button class="btn primary" data-act="hfDoneOk">Done</button></div>`});
  const L=[...forAdm().filter(a=>!a.later),...forAdm().filter(a=>a.later)];if(!L.length)return modalFrame("Nothing waiting",`<p>Every approved faculty member has an ID.</p>`,{actions:`<button class="btn primary" data-act="closeModal">Close</button>`});
  let i=Math.max(0,L.findIndex(a=>a.id===S.ui.hfCur));const a=L[i],d=a.data||{};S.ui.hfCur=a.id;
  if(!S.ui.hfId||S.ui.hfFor!==a.id){S.ui.hfFor=a.id;S.ui.hfId=nextId();S.ui.hfPw=newPw();}
  const mine=new Set((d.subs||[]).map(x=>x.toLowerCase()));
  const F=(id,l,v,x="",full)=>`<div class="field${full?" full":""}"><label for="hfa-${id}">${l}</label><input id="hfa-${id}" name="${id}" value="${esc(v==null?"":v)}"${x}></div>`;
  return modalFrame("New faculty approved · add the details",`<div class="ar-sheet">
    <div class="ar-top"><span class="ar-av" aria-hidden="true">${esc(ini(d.n||"?"))}</span><div><b>${esc(d.n)}</b><span>${esc(d.qual)} · ${money(d.basic)} a month</span><small>Asked by ${esc(who(a.by))} · approved by the director${L.length>1?" · "+(i+1)+" of "+L.length:""}</small></div></div>
    <form data-form="hfAdm" class="formgrid hf-form"><input type="hidden" name="ap" value="${a.id}">
      <div class="field full ad-sec-h"><b>Login</b></div>
      <div class="field"><label for="hfa-id">Employee ID (username)</label><input id="hfa-id" name="id" value="${esc(S.ui.hfId)}" required pattern="EMP-[0-9]{3,4}" class="mono" autocomplete="off"></div>
      <div class="field"><label for="hfa-pw">Password</label><div class="hf-pw"><input id="hfa-pw" name="password" value="${esc(S.ui.hfPw)}" required minlength="8" maxlength="64" class="mono" autocomplete="new-password"><button type="button" class="btn sm" data-act="hfPwNew">New</button></div></div>
      <div class="field full ad-sec-h"><b>Teaching</b></div>
      <div class="field full"><span class="flabel">Subjects</span><div class="checks ec-cls">${ALL_SUBS().map(x=>`<label><input type="checkbox" name="sub_${esc(x)}"${mine.has(x.toLowerCase())?" checked":""}> ${esc(x)}</label>`).join("")}</div></div>
      <div class="field"><label for="hfa-board">Board</label><select id="hfa-board" name="board">${opts([["both","Both boards"],["CBSE","CBSE"],["Matric","State board"]],"both")}</select></div>
      ${F("exp","Experience (years)","0",' type="number" min="0" max="50"')}
      ${F("joined","Joins (month and year)",""," required placeholder='e.g. Jan 2027'")}
      <div class="field full ad-sec-h"><b>Personal</b></div>
      <div class="field"><label for="hfa-gender">Gender</label><select id="hfa-gender" name="gender">${opts([["","—"],["F","Female"],["M","Male"]],"")}</select></div>
      ${F("dob","Date of birth","",' type="date"')}
      ${F("phone","Phone","",' inputmode="tel" required maxlength="15"')}${F("email","Email","",' type="email" maxlength="80"')}
      ${F("addr","Address","",' maxlength="200"',true)}
      ${F("emName","Emergency contact name","")}${F("emPhone","Emergency contact phone","",' inputmode="tel" maxlength="15"')}
      <div class="field full ar-btns"><button type="button" class="btn" data-act="hfLater" title="Keep it in the Later box on the dashboard">Later</button><button class="btn primary">Add the faculty and make the login</button></div>
    </form></div>`,{sub:"The principal asked, the director approved. Fill in the rest to make the login."});
}
ACT.hfPwNew=()=>{const el=document.getElementById("hfa-pw");S.ui.hfPw=newPw();if(el)el.value=S.ui.hfPw;};
ACT.hfDoneOk=()=>{S.ui.hfDone=null;closeModal();};
FORM.hfAdm=async(d,f)=>{if(!isA())return;
  const subs=Object.keys(d).filter(k=>k.startsWith("sub_")&&d[k]===true).map(k=>k.slice(4));
  if(!subs.length){toast("Choose at least one subject");return;}
  if(!/^EMP-\d{3,4}$/i.test(String(d.id||"").trim())){toast("The employee ID must look like EMP-261");return;}
  if(String(d.password||"").length<8){toast("Use a password of at least 8 characters");return;}
  if(!/^\+?[\d\s-]{10,15}$/.test(String(d.phone||"").trim())){toast("Enter the phone number (10 digits)");return;}
  if(!String(d.joined||"").trim()){toast("Enter the joining month");return;}
  const btn=f&&f.querySelector("button.btn.primary");if(btn){btn.disabled=true;btn.textContent="Saving…";}
  try{const r=await apiCall("POST","/api/admin/hire",{ap:d.ap,id:String(d.id).trim().toUpperCase(),password:d.password,subs,board:d.board,exp:d.exp,joined:d.joined,tet:d.tet,tetTill:d.tetTill,gender:d.gender,dob:d.dob,phone:d.phone,email:d.email,addr:d.addr,emName:d.emName,emPhone:d.emPhone});
    if(r.data&&typeof applyRemote==="function")applyRemote(r.data);
    const a=APPROVALS.find(x=>x.id===d.ap);S.ui.hfDone={id:r.id,pw:d.password,n:a?a.data.n:""};S.ui.hfId=null;
    toast("Added · login "+r.id+" is ready");render(true);}
  catch(e){toast(e.message||"Could not add the faculty");if(btn){btn.disabled=false;btn.textContent="Add the faculty and make the login";}}};

/* ---------- pop-ups open by themselves ---------- */
const SEEN=new Set();
const want=()=>isD()?forDir():isA()?forAdm().filter(a=>!a.later):[];
{const r0=render;render=function(){const out=r0.apply(this,arguments);
  if((isD()||isA())&&!S.overlay&&!S.ui.hfBusy){const fresh=want().filter(a=>!SEEN.has(a.id));
    if(fresh.length){S.ui.hfBusy=true;setTimeout(()=>{S.ui.hfBusy=false;if(S.overlay)return;const f2=want().filter(a=>!SEEN.has(a.id));if(!f2.length)return;S.ui.hfCur=f2[0].id;openModal(isD()?dirPop:admPop,{wide:true});},250);}}
  return out;};}
{const c0=closeModal;closeModal=function(){if(S.overlay&&(S.overlay.fn===dirPop||S.overlay.fn===admPop)){want().forEach(a=>SEEN.add(a.id));S.ui.hfDone=null;}return c0.apply(this,arguments);};}

/* banners so it can be opened again */
const bannerD=()=>{const n=forDir().length;return n?`<div class="ar-banner"><div><b>${n} new faculty request${n>1?"s":""} waiting for your approval</b><span>Sent by the principal with the name, qualification and salary.</span></div><button class="btn primary" data-act="hfOpenDir">Review now</button></div>`:"";};
const vaultA=()=>{const L=forAdm().filter(a=>a.later);if(!L.length)return "";
  return `<div class="hf-vault"><div class="hf-vault-h"><b>Later</b><span>${L.length} approved faculty member${L.length>1?"s":""} kept for later. Nothing is lost: add the details when ready.</span></div>
  ${L.map(a=>{const d=a.data||{};return `<div class="hf-vault-row"><div><b>${esc(d.n||"")}</b><span>${esc(d.qual||"")}${(d.subs||[]).length?" · "+esc(d.subs.join(", ")):""} · ${money(d.basic)} a month</span><small>Approved by the director · kept ${esc(a.later.at||"")}</small></div><button class="btn sm primary" data-act="hfOpenOne" data-id="${a.id}">Add details</button></div>`;}).join("")}</div>`;};
const bannerA=()=>{const n=forAdm().filter(a=>!a.later).length;return n?`<div class="ar-banner"><div><b>${n} approved faculty member${n>1?"s":""} waiting for details and a login</b><span>The director approved. Add the details, employee ID and password.</span></div><button class="btn primary" data-act="hfOpenAdm">Add details</button></div>`:"";};
ACT.hfOpenAdm=()=>{S.ui.hfCur=null;S.ui.hfDone=null;openModal(admPop,{wide:true});};
Object.keys(PAGES).forEach(id=>{const P=PAGES[id],v=P.view;if(typeof v!=="function")return;
  if(!["dirdash","dirapprovals","addash","adstaff","staff"].includes(id))return;
  P.view=function(){const h=v.apply(this,arguments);return isD()&&["dirdash","dirapprovals","staff"].includes(id)?bannerD()+h:isA()&&["addash","adstaff"].includes(id)?bannerA()+vaultA()+h:h;};});
})();
