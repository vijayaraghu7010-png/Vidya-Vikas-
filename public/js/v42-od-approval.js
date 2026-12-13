/* v42 · On-duty forms go to the principal first
   P.E.T fills the form (On-duty forms, or Teams → Generate OD) and sends it. The principal approves or returns it
   (Approvals → On-duty forms). Only an approved form can be printed, and it carries the principal's digital signature.
   The class teachers are told when it is approved. Principal → My signature: upload a photo of the signature; the
   paper is removed in the browser and a clean ink-only picture is kept. */
(function(){
const page=h=>`<div class="ec-page">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const isP=()=>S.role==="principal";
const fmtD=iso=>{const d=new Date(String(iso||"")+(String(iso).length===10?"T00:00:00":""));return isNaN(d)?String(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const seq=(list,pre)=>pre+(Math.max(0,...list.map(x=>+String(x.id).split("-").pop()||0))+1);
const stOf=f=>f.status||"approved";   /* forms made before approval existed count as approved */
const ST={pending:["With the principal","warn"],approved:["Approved","ok"],returned:["Returned","bad"]};
const pillOf=f=>pill(ST[stOf(f)][0],ST[stOf(f)][1]);
const stamp=()=>new Date().toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});

/* ---------- P.E.T: send instead of print ---------- */
function sendOD(x){
  const edit=x.editId&&OD_FORMS.find(f=>f.id===x.editId);
  let rec;
  if(edit){rec=edit;Object.assign(rec,{event:x.event,venue:x.venue,from:x.from,to:x.to||x.from,time:x.time||"",purpose:x.purpose||"",sids:[...x.sids],status:"pending",note:""});delete rec.approvedBy;delete rec.approvedAt;}
  else{const id=seq(OD_FORMS,"OD-");rec={id,no:"OD/"+SCHOOL.year+"/"+String(id.split("-")[1]).padStart(3,"0"),event:x.event,venue:x.venue,from:x.from,to:x.to||x.from,time:x.time||"",purpose:x.purpose||"",sids:[...x.sids],by:me().id,at:now(),status:"pending",...(x.team?{team:x.team,sport:x.sport,teamId:x.teamId}:{})};OD_FORMS.unshift(rec);}
  rec.sentAt=stamp();
  audit(`Sent on-duty form ${rec.no} to the principal: ${rec.event}, ${rec.sids.length} students`,"Staff only");
  return rec;
}
ACT.petOdSave=()=>{const f=S.ui.odF||{},sel=S.ui.odSel||[];
  if(!String(f.event||"").trim()){toast("Enter the event");return;}if(!String(f.venue||"").trim()){toast("Enter the venue");return;}
  if(!f.from){toast("Enter the date");return;}if(f.to&&f.to<f.from){toast("The To date is before the From date");return;}
  if(!sel.length){toast("Choose at least one student");return;}
  const rec=sendOD({event:f.event.trim(),venue:f.venue.trim(),from:f.from,to:f.to,time:String(f.time||"").trim(),purpose:String(f.purpose||"").trim(),sids:sel,editId:S.ui.odEdit});
  S.ui.odOpen=false;S.ui.odEdit=null;S.ui.odSel=[];S.ui.odF={};save();toast(rec.no+" sent to the principal for approval");};
ACT.petOdEdit=d=>{const f=OD_FORMS.find(x=>x.id===d.id);if(!f||f.by!==me().id||stOf(f)==="approved")return;S.ui.odOpen=true;S.ui.odEdit=f.id;S.ui.odSel=[...f.sids];S.ui.odF={event:f.event,venue:f.venue,from:f.from,to:f.to,time:f.time,purpose:f.purpose};go("petod");render(true);};
{const old=ACT.petOdPrint;ACT.petOdPrint=d=>{const f=OD_FORMS.find(x=>x.id===d.id);if(!f)return;if(stOf(f)!=="approved"){toast("The principal has not approved this form yet");return;}old(d);};}
/* team OD (Teams page) */
{const keepT=()=>{const b=S.ui.ptB||{};document.querySelectorAll('[data-chg="ptOd"]').forEach(el=>{(b.odF=b.odF||{})[el.dataset.k]=el.value;});const n=document.getElementById("pt-n");if(n)b.name=n.value;};
 ACT.ptOdMake=()=>{keepT();const b=S.ui.ptB,f=(b&&b.odF)||{};if(!b)return;
  if(!String(f.event||"").trim()){toast("Enter the event");return;}if(!String(f.venue||"").trim()){toast("Enter the venue");return;}
  if(!f.from){toast("Enter the date");return;}if(f.to&&f.to<f.from){toast("The To date is before the From date");return;}
  if(!b.sport||!b.members.length)return;
  /* save the team the same way the Teams page does */
  const name=String(b.name||"").trim()||"New team";let t=b.edit&&TEAMS.find(x=>x.id===b.edit);
  if(t)Object.assign(t,{name,sport:b.sport,age:b.age,gender:b.gender,members:[...b.members],captain:b.captain});
  else{t={id:seq(TEAMS,"TM-"),name,sport:b.sport,age:b.age,gender:b.gender,members:[...b.members],captain:b.captain,by:me().id,at:new Date().toISOString()};TEAMS.unshift(t);}
  const rec=sendOD({event:f.event.trim(),venue:f.venue.trim(),from:f.from,to:f.to,time:String(f.time||"").trim(),purpose:String(f.purpose||"").trim(),sids:t.members,team:t.name,sport:t.sport,teamId:t.id});
  S.ui.ptB=null;save();toast(rec.no+" sent to the principal for approval");};}
/* wording on the P.E.T screens */
if(PAGES.petteam){const v=PAGES.petteam.view;PAGES.petteam.view=function(){let h=v.call(this)
   .replace(/Save team and print the OD/g,"Send to the principal")
   .replace(/In the print window choose <b>Save as PDF<\/b> to download it\. The class teachers are told which of their students are on duty\./,"The principal approves it with a digital signature. Then print it here, or save it as PDF. The class teachers are told when it is approved.")
   .replace(/<div class="pt-pv-sign"><span>Physical Education Teacher<\/span><span>Principal<\/span><\/div>/,`<div class="pt-pv-sign"><span>Physical Education Teacher</span><span class="pt-pv-p">${SIGNS.principal?`<em>Signed after approval</em>`:""}Principal</span></div>`);
  /* each team card shows its latest on-duty form */
  TEAMS.forEach(t=>{const f=OD_FORMS.find(x=>x.teamId===t.id);if(!f)return;
    h=h.replace(new RegExp(`(<button class="btn sm primary" data-act="ptOdGo" data-id="${t.id}">Generate OD</button>)`),`$1</div><div class="pt-odst">${pillOf(f)} <span class="sub">${esc(f.no)} · ${esc(f.event)}</span>${stOf(f)==="approved"?` <button class="btn sm" data-act="petOdPrint" data-id="${f.id}">Print OD</button>`:stOf(f)==="returned"&&f.note?` <span class="sub">“${esc(f.note)}”</span>`:""}`);});
  return h;};}
if(PAGES.petod){const v=PAGES.petod.view;PAGES.petod.sub="Choose the students, send the form to the principal, and print it once it is approved with the principal's signature.";
  PAGES.petod.view=function(){
    if(S.ui.odOpen)return v.call(this).replace(/>Save and print</,">Send to the principal<");
    const list=OD_FORMS.slice().sort((a,b)=>String(b.from).localeCompare(String(a.from)));
    const acts=f=>`${stOf(f)==="approved"?`<button class="btn sm primary" data-act="petOdPrint" data-id="${f.id}">Print</button>`:""}${f.by===me().id&&stOf(f)!=="approved"?`<button class="btn sm" data-act="petOdEdit" data-id="${f.id}">${stOf(f)==="returned"?"Change and send again":"Edit"}</button>`:""}`;
    return page(`<div class="row"><button class="btn primary" data-act="petOdNew">New on-duty form</button></div>
      ${list.length?`<div class="od-list">${list.map(f=>`<div class="card od-card"><div class="od-ch"><div class="grow"><b>${esc(f.event)}</b><small>${esc(f.no)} · ${fmtD(f.from)}${f.to&&f.to!==f.from?" – "+fmtD(f.to):""} · ${esc(f.venue)}</small>${f.team?`<small>Team: ${esc(f.team)}</small>`:""}</div>${pillOf(f)}</div>
        <div class="sub">${f.sids.length} student${f.sids.length===1?"":"s"}${stOf(f)==="approved"&&f.approvedAt?` · approved ${esc(f.approvedAt)}`:stOf(f)==="pending"&&f.sentAt?` · sent ${esc(f.sentAt)}`:""}</div>
        ${stOf(f)==="returned"&&f.note?`<div class="od-note"><b>Principal:</b> ${esc(f.note)}</div>`:""}<div class="acts">${acts(f)}</div></div>`).join("")}</div>`
        :note("No forms yet","Press New on-duty form, choose the students and fill in the event. It goes to the principal, and you print it once it is approved.","blue")}`);
  };}

/* ---------- principal: approve or return ---------- */
MENUS.principal=MENUS.principal.map(([g,ids])=>[g,g==="Overview"?ids.flatMap(i=>i==="approvals"?["approvals","podapp"]:[i]):g==="Settings"?[...ids,"psign"]:ids]);
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{podapp:"OD forms",psign:"Signature"});
PAGES.podapp={name:"On-duty forms",icon:"doc",mod:"core",title:"On-duty forms",sub:"Forms from the P.E.T for matches and meets. Approve to sign them digitally; the class teachers are told at once.",
  view(){
    const t=tab("poT","pending")==="all"?"all":"pending";
    const list=OD_FORMS.filter(f=>t==="all"||stOf(f)==="pending").slice().sort((a,b)=>String(a.from).localeCompare(String(b.from)));
    const pend=OD_FORMS.filter(f=>stOf(f)==="pending").length;
    const tabs=`<div class="seg ad-seg">${[["pending","Waiting"],["all","All forms"]].map(([k,l])=>`<button class="segbtn${t===k?" on":""}" data-ui="poT:${k}" aria-pressed="${t===k}">${l}${k==="pending"?` <small>${pend}</small>`:""}</button>`).join("")}</div>`;
    const signNote=SIGNS.principal?"":note("No signature yet","Upload your signature in Settings → My signature, so approved forms carry it.","amber");
    return page(tabs+signNote+(list.length?`<div class="od-list">${list.map(f=>{const by=TEACHERS.find(x=>x.id===f.by),studs=f.sids.map(sById).filter(Boolean).sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
      return `<div class="card od-card"><div class="od-ch"><div class="grow"><b>${esc(f.event)}</b><small>${esc(f.no)} · ${fmtD(f.from)}${f.to&&f.to!==f.from?" – "+fmtD(f.to):""}${f.time?" · "+esc(f.time):""}</small><small>${esc(f.venue)}${f.team?" · Team "+esc(f.team):""} · from ${esc(by?by.n:"P.E.T")}</small></div>${pillOf(f)}</div>
        ${f.purpose?`<div class="sub">${esc(f.purpose)}</div>`:""}
        <details${stOf(f)==="pending"?" open":""}><summary>${studs.length} student${studs.length===1?"":"s"}</summary><div class="od-studs">${studs.map(s=>`<span>${esc(s.name)} <small>${s.cls} · ${s.roll}</small></span>`).join("")}</div></details>
        ${stOf(f)==="returned"&&f.note?`<div class="od-note"><b>You said:</b> ${esc(f.note)}</div>`:""}
        <div class="acts">${stOf(f)==="pending"?`<button class="btn sm" data-act="podNo" data-id="${f.id}">Return</button><button class="btn sm primary" data-act="podYes" data-id="${f.id}">Approve and sign</button>`:stOf(f)==="approved"?`<span class="sub">Approved ${esc(f.approvedAt||"")}</span><button class="btn sm" data-act="petOdPrint" data-id="${f.id}">Print</button>`:""}</div></div>`;}).join("")}</div>`
      :card(`<div class="empty">${t==="pending"?"No forms waiting.":"No on-duty forms yet."}</div>`)));
  }};
ACT.podYes=d=>{if(!isP())return;const f=OD_FORMS.find(x=>x.id===d.id);if(!f||stOf(f)!=="pending")return;
  f.status="approved";f.approvedBy=S.user.n||"Principal";f.approvedAt=stamp();f.note="";
  const byCls={};f.sids.map(sById).filter(Boolean).forEach(s=>{(byCls[s.cls]=byCls[s.cls]||[]).push(s.roll);});
  Object.entries(byCls).forEach(([c,r])=>{const ct=TEACHERS.find(x=>x.ct===c);if(ct)message(ct.n,`On duty: ${r.length} student${r.length>1?"s":""} of ${c} (roll ${r.sort((a,b)=>a-b).join(", ")}) for ${f.event}, ${fmtD(f.from)}. Form ${f.no}, approved by the principal.`,"App","od");});
  const pet=TEACHERS.find(x=>x.id===f.by);if(pet)message(pet.n,`Your on-duty form ${f.no} (${f.event}) is approved. You can print it now.`,"App","od");
  audit(`Approved on-duty form ${f.no}: ${f.event}`,"Staff only");toast(f.no+" approved and signed · class teachers told");save();};
ACT.podNo=d=>{if(!isP())return;const f=OD_FORMS.find(x=>x.id===d.id);if(!f)return;S.ui.podId=f.id;
  openModal(()=>modalFrame("Return "+esc(f.no),`<form data-form="podNoGo" class="formgrid"><div class="field full"><label for="pod-n">What should the P.E.T change?</label><textarea id="pod-n" name="note" rows="3" required maxlength="200"></textarea></div><div class="field full"><button class="btn primary">Return the form</button></div></form>`));};
FORM.podNoGo=d=>{if(!isP())return;const f=OD_FORMS.find(x=>x.id===S.ui.podId);if(!f)return;f.status="returned";f.note=String(d.note||"").trim().slice(0,200);
  const pet=TEACHERS.find(x=>x.id===f.by);if(pet)message(pet.n,`Your on-duty form ${f.no} was returned: ${f.note}`,"App","od");
  closeModal();audit(`Returned on-duty form ${f.no}: ${f.note}`,"Staff only");toast(f.no+" returned to the P.E.T");save();};

/* ---------- principal: my signature ---------- */
PAGES.psign={name:"My signature",icon:"doc",mod:"core",title:"My signature",sub:"Your signature is printed on the letters you approve. Upload a clear photo of it on white or plain paper.",
  view(){
    const P=S.ui.psNew;
    return page(`<div class="grid split"><div>${block("Now in use",card(SIGNS.principal?`<div class="ps-sheet"><img src="${SIGNS.principal}" alt="Your signature"><i></i><span>Principal</span></div><p class="sub">Added ${esc(SIGNS.by||"")} ${SIGNS.at?"· "+esc(fmtD(String(SIGNS.at).slice(0,10))):""}</p>`
        :`<div class="empty">No signature yet.</div>`))}</div>
      <div>${block("Upload a new one",card(`<label class="btn primary ad-file">Choose a photo<input type="file" accept="image/*" data-chg="psFile" hidden></label>
        <p class="sub">Sign with a dark pen on white paper and take a straight, well-lit photo. The paper is removed automatically.</p>
        ${P?`<div class="ps-cmp"><div><small>Your photo</small><img src="${P.raw}" alt=""></div><div><small>Cleaned</small><div class="ps-sheet"><img src="${P.clean}" alt="Cleaned signature"><i></i><span>Principal</span></div></div></div>
          <div class="row" style="gap:8px;margin-top:10px"><button class="btn primary" data-act="psSave">Use this signature</button><button class="btn" data-act="psCancel">Cancel</button></div>`:""}`))}</div></div>
      ${note("Keep it safe","Only your login can change your signature, and every change is written in History. It is printed only on letters you approve.","blue")}`);
  }};
function clean(dataUrl){return new Promise((ok,no)=>{const img=new Image();img.onload=()=>{
  const max=1400,k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  const x=c.getContext("2d");x.drawImage(img,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),a=d.data,lum=new Float32Array(c.width*c.height);
  for(let i=0,j=0;i<a.length;i+=4,j++)lum[j]=.299*a[i]+.587*a[i+1]+.114*a[i+2];
  const s=Array.from(lum).sort((p,q)=>p-q),paper=s[Math.floor(s.length*.6)],ink=paper-70;let minx=1e9,miny=1e9,maxx=-1,maxy=-1;
  for(let j=0;j<lum.length;j++){const L=lum[j];let al=L<=ink?1:L>=paper-30?0:(paper-30-L)/(paper-30-ink);al=Math.max(0,Math.min(1,al));const i=j*4;a[i]=20;a[i+1]=28;a[i+2]=82;a[i+3]=Math.round(al*255);
    if(al>.5){const px=j%c.width,py=(j/c.width)|0;if(px<minx)minx=px;if(px>maxx)maxx=px;if(py<miny)miny=py;if(py>maxy)maxy=py;}}
  if(maxx<0){no(new Error("No ink found in the photo. Try a darker pen or better light."));return;}
  x.putImageData(d,0,0);const m=12;minx=Math.max(0,minx-m);miny=Math.max(0,miny-m);maxx=Math.min(c.width-1,maxx+m);maxy=Math.min(c.height-1,maxy+m);
  const w=maxx-minx+1,h=maxy-miny+1,sc=Math.min(1,480/w),o=document.createElement("canvas");o.width=Math.round(w*sc);o.height=Math.round(h*sc);
  o.getContext("2d").drawImage(c,minx,miny,w,h,0,0,o.width,o.height);ok(o.toDataURL("image/png"));};img.onerror=()=>no(new Error("That file is not a picture."));img.src=dataUrl;});}
ACT.psFile=(d,el)=>{const f=el.files&&el.files[0];el.value="";if(!f)return;if(f.size>12e6){toast("The photo is too big (over 12 MB)");return;}
  const r=new FileReader();r.onload=async()=>{try{const c=await clean(r.result);if(c.length>400000){toast("The signature picture is too detailed. Crop the photo closer to the signature.");return;}S.ui.psNew={raw:r.result,clean:c};render(true);}catch(e){toast(e.message);}};r.readAsDataURL(f);};
ACT.psSave=()=>{if(!isP()||!S.ui.psNew)return;SIGNS.principal=S.ui.psNew.clean;SIGNS.at=new Date().toISOString();SIGNS.by=S.user.n||"Principal";S.ui.psNew=null;audit("Changed the principal's signature","Staff only");toast("Signature saved");save();};
ACT.psCancel=()=>{S.ui.psNew=null;render(true);};
window.vvCleanSign=clean;
/* print any sheet on its own page (the same way as the on-duty letter), whatever the screen is scrolled to */
window.vvPrintHTML=(html,orient)=>{let el=document.getElementById("ecPrint");if(!el){el=document.createElement("div");el.id="ecPrint";document.body.appendChild(el);}
  el.innerHTML=`<style>@page{size:A4 ${orient||"portrait"};margin:12mm}</style>`+html;document.body.classList.add("ec-printing");
  const done=()=>{document.body.classList.remove("ec-printing");el.innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);setTimeout(()=>{try{window.print();}catch(e){done();}},60);};
window.vvPrintSel=sel=>{const n=document.querySelector(sel);if(n)window.vvPrintHTML(n.outerHTML);};
})();

/* ---------- On duty (OD) in the class attendance ----------
   A student on an approved on-duty form is marked "O" (On duty) for those days: counted as present, never as absent. */
(function(){
const today=()=>DAY_DATE[TODAY.day];
const odFor=sid=>OD_FORMS.find(f=>(f.status||"approved")==="approved"&&(f.sids||[]).includes(sid)&&f.from<=today()&&(f.to||f.from)>=today());
window.vvOdFor=odFor;
/* the class teacher's register: OD students are set to "O" and can't be changed */
{const old=draftFor;draftFor=function(c,ses){const d=old.apply(this,arguments);STUDENTS.filter(s=>s.cls===c&&odFor(s.id)).forEach(s=>{d[s.id]="O";});return d;};}
["mark"].forEach(n=>{const f=ACT[n];ACT[n]=function(d){if(odFor(d.sid)){toast("On duty for "+odFor(d.sid).event+" (approved by the principal)");return;}return f.apply(this,arguments);};});
if(PAGES.tattend){const v=PAGES.tattend.view;PAGES.tattend.view=function(){let h=v.call(this);
  STUDENTS.forEach(s=>{const f=odFor(s.id);if(!f)return;
    const re=new RegExp('<div class="seg" role="group" aria-label="Attendance for '+esc(s.name).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+'">[\\s\\S]*?</div>');
    h=h.replace(re,`<span class="od-mark" title="${esc(f.no)}">On duty (OD) · ${esc(f.event)}</span>`);});
  return h.replace(/(FN|AN): undefined/g,"$1: on duty");};}
/* the parent's "today" line */
if(typeof todayLine==="function"){const old=todayLine;todayLine=function(st){const f=odFor(st.id);if(f)return ["On duty (OD)",f.event+" · approved by the principal","info"];return old.apply(this,arguments);};}
/* when the principal approves: today's registers show OD at once, and the parents are told */
{const old=ACT.podYes;ACT.podYes=function(d){const f=OD_FORMS.find(x=>x.id===d.id),was=f&&(f.status||"approved");old.apply(this,arguments);
  if(!f||was!=="pending"||f.status!=="approved")return;
  f.sids.map(sById).filter(Boolean).forEach(s=>{
    if(f.from<=today()&&(f.to||f.from)>=today())[TODAY_REG,TODAY_REG_AN].forEach(R=>{const r=R[s.cls];if(r&&r.marked){r.marks=r.marks||{};r.marks[s.id]="O";}});
    message(s.father,`${s.first} is on duty (OD) for ${f.event} at ${f.venue}, ${f.from===f.to||!f.to?f.from:f.from+" to "+f.to}. The school marks this as on duty, not absent.`,"App + SMS","od");});
  if(typeof DRAFT!=="undefined")Object.keys(DRAFT).forEach(k=>delete DRAFT[k]);
  render(true);if(typeof queueFlush==="function")queueFlush();};}
})();
