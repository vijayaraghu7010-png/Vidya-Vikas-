/* v60 · Principal portal (17 Dec 2026)
   1 Activity monitor (pmon): what Exam work, faculty, Reception and the HR office are doing: completed / ongoing / pending, per person, with a live activity feed.
   2 Approvals: attendance registers lock once submitted; the class teacher asks to unlock and only the principal approves.
     Every decision keeps its date and remark; a full history; Exam work's result publication is reviewed before approval.
   3 Signed circulars: the principal's circulars carry the digital signature (Settings → Digital signature).
   4 Meetings (pmeet): staff meetings and parent meetings with date, time, venue, participants and instructions; everyone invited is told.
   5 Data requests (preq / hreq): the principal asks, the HR office collects and sends the data back, and the principal tracks it.
   6 Performance analytics (pana): pie, bar and line charts for the whole school, a class, a subject, a comparison of classes, or one student.
   All of it reads and writes the same records as the rest of the ERP. */
(function(){
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const isP=()=>S.role==="principal";
const isHead=()=>S.role==="principal"||S.role==="director";
const RK=()=>roleKey();
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const iso=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const stamp=()=>{const d=new Date();return iso()+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};
const nice=s=>{if(!s)return "";const m=/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(String(s));if(!m)return String(s);const d=new Date(+m[1],+m[2]-1,+m[3]);return d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})+(m[4]?" · "+m[4]:"");};
const WK=()=>typeof WORKERS!=="undefined"?WORKERS:[];
const staffName=id=>{const x=[...TEACHERS,...OFFICE,...WK()].find(s=>s.id===id);return x?x.n:id||"";};
const short=(k,v)=>{if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES[k]=v;};
const tm=(h)=>{if(!h)return "";const [a,b]=h.split(":").map(Number);return (a%12||12)+":"+String(b).padStart(2,"0")+(a<12?" am":" pm");};
const chip=(k,t)=>`<span class="pv-st pv-${k}">${esc(t)}</span>`;
const ST={done:"Completed",doing:"Ongoing",todo:"Pending"};

/* every log line also keeps the date (older lines have only the time) */
if(typeof audit==="function"){const old=audit;audit=function(){const r=old.apply(this,arguments);try{if(AUDIT[0]&&!AUDIT[0].d)AUDIT[0].d=iso();}catch(e){}return r;};}

/* ======================================================================
   2a · Attendance lock and unlock requests
   ====================================================================== */
if(typeof APPROVAL_TYPES!=="undefined")Object.assign(APPROVAL_TYPES,{attunlock:"Attendance unlock",ecact:APPROVAL_TYPES.ecact||"Exam work"});
const REG=ses=>ses==="AN"?TODAY_REG_AN:TODAY_REG;
const locked=(c,ses)=>{const r=REG(ses)[c];return !!(r&&r.marked&&!r.auto&&!r.unlock);};
const unlockAsk=(c,ses)=>APPROVALS.find(a=>a.type==="attunlock"&&a.status!=="done"&&(a.data||{}).cls===c&&(a.data||{}).ses===ses);
["mark","allP"].forEach(n=>{const f=ACT[n];if(!f)return;ACT[n]=function(d){if(S.role==="teacher"&&locked(d.cls,d.ses||"FN")){toast("This register is locked. Ask the principal to unlock it.");return;}return f.apply(this,arguments);};});
if(ACT.submitReg){const f=ACT.submitReg;ACT.submitReg=function(d){const ses=d.ses||"FN";
  if(S.role==="teacher"&&locked(d.cls,ses)){toast("This register is locked. Ask the principal to unlock it.");return;}
  const was=(REG(ses)[d.cls]||{}).unlock;const r=f.apply(this,arguments);
  if(was){const R=REG(ses)[d.cls];if(R)delete R.unlock;audit("Submitted the "+ses+" register of "+d.cls+" again after the principal's unlock","Staff only");}
  return r;};}
if(PAGES.tattend){const ov=PAGES.tattend.view;PAGES.tattend.view=function(){let h=ov.apply(this,arguments);
  if(S.role!=="teacher")return h;const mine=attClasses();if(!mine.length)return h;
  const c=mine.includes(S.ui.tac)?S.ui.tac:mine[0],ses=tab("tas","FN"),R=REG(ses)[c]||{};
  let msg="";
  if(R.unlock)msg=`<div class="att-msg green pv-lock"><b>Unlocked by the principal.</b> Make the corrections, then submit the ${ses} register again. It locks again when you submit.</div>`;
  else if(locked(c,ses)){const w=unlockAsk(c,ses);
    msg=`<div class="att-msg amber pv-lock"><b>🔒 The ${ses} register is locked.</b> It was submitted ${esc(R.at||"")}. ${w?"Your unlock request is with the principal.":"To correct it, ask the principal to unlock it."}
      ${w?"":`<button class="btn sm primary" data-act="attUnAsk" data-cls="${c}" data-ses="${ses}">Request unlock</button>`}</div>`;
    h=h.replace(/(<button[^>]*data-act="(?:mark|allP|submitReg)"[^>]*)>/g,"$1 disabled>");}
  return msg?h.replace('<div class="card att-bar">',msg+'<div class="card att-bar">'):h;};}
ACT.attUnAsk=d=>openModal(()=>modalFrame("Ask to unlock the "+esc(d.ses)+" register",`<form data-form="attUnSave" class="formgrid"><input type="hidden" name="cls" value="${esc(d.cls)}"><input type="hidden" name="ses" value="${esc(d.ses)}">
  <div class="field full"><label for="au-r">Why does it need to change?</label><textarea id="au-r" name="reason" rows="3" required maxlength="300" placeholder="e.g. Ravi came at 9:10 and was marked absent by mistake."></textarea></div>
  <p class="sub full">Only the principal can unlock a submitted register. You are told when it is decided.</p>
  <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Send to the principal</button></div></form>`));
FORM.attUnSave=d=>{const r=String(d.reason||"").trim();if(r.length<5){toast("Write the reason");return;}
  if(unlockAsk(d.cls,d.ses)){closeModal();toast("Already with the principal");return;}
  newApproval("attunlock",`Unlock ${d.ses} attendance · ${cl(d.cls)}`,["principal"],"Same day",{cls:d.cls,ses:d.ses,reason:r,at:(REG(d.ses)[d.cls]||{}).at||""});
  closeModal();toast("Sent to the principal");save();};

/* decisions keep their date and remark; an approved unlock opens the register */
{const old=decide;decide=function(id,ok){
  const a=APPROVALS.find(x=>x.id===id);const before=a?a.status+"|"+a.step:"";
  const rem=String(S.ui.apRemark||"").trim().slice(0,300);S.ui.apRemark="";
  const r=old.apply(this,arguments);
  if(a&&a.status+"|"+a.step!==before){
    a.log=(a.log||[]).concat([{at:stamp(),by:S.user.n,role:roleLabel(),ok:!!ok,remark:rem}]);
    if(a.status==="done"){a.doneAt=stamp();if(rem)a.remark=rem;}
    if(a.type==="attunlock"&&a.status==="done"&&a.result==="Approved"){const x=a.data||{},R=REG(x.ses)[x.cls];
      if(R){R.unlock={by:S.user.n,at:stamp(),ap:a.id};audit("Unlocked the "+x.ses+" register of "+x.cls+(rem?" · "+rem:""),"Staff only");}}
    save();}
  return r;};}
if(typeof apDetail==="function"){const old=apDetail;apDetail=function(a){
  if(a.type==="attunlock"){const x=a.data||{};return `${esc(cl(x.cls))} · ${esc(x.ses)} register${x.at?" (submitted "+esc(x.at)+")":""} · <i>${esc(x.reason||"")}</i>`;}
  if(a.type==="ecact"&&(a.data||{}).kind==="resPub")return old(a)+` <button class="btn sm" data-act="pvRes" data-ex="${esc(a.data.ex)}">See the results</button>`;
  return old(a);};}
/* approve or reject with a remark */
ACT.pcYes=d=>{if(!isP())return;const a=APPROVALS.find(x=>x.id===d.id);if(!a)return;
  openModal(()=>modalFrame("Approve this request?",`<p><b>${esc(a.title)}</b></p><p class="sub" style="margin-top:6px">${(()=>{try{return apDetail(a);}catch(e){return "";}})()}</p>
    <div class="field" style="margin-top:12px"><label for="pv-rm">Remark (optional)</label><textarea id="pv-rm" rows="2" maxlength="300" data-set="apRemark">${esc(S.ui.apRemark||"")}</textarea></div>`,
    {actions:`<button class="btn primary" data-act="pvYes" data-id="${a.id}">Approve</button><button class="btn" data-act="closeModal">Not now</button>`}));};
ACT.pvYes=d=>{if(!isP())return;const t=document.getElementById("pv-rm");if(t)S.ui.apRemark=t.value;closeModal();decide(d.id,true);};
ACT.pcNo=d=>{if(!isP())return;const a=APPROVALS.find(x=>x.id===d.id);if(!a)return;
  openModal(()=>modalFrame("Reject this request?",`<p><b>${esc(a.title)}</b></p><p class="sub" style="margin-top:6px">${(()=>{try{return apDetail(a);}catch(e){return "";}})()}</p>
    <div class="field" style="margin-top:12px"><label for="pv-rm">Reason (the person who asked sees it)</label><textarea id="pv-rm" rows="2" maxlength="300" data-set="apRemark">${esc(S.ui.apRemark||"")}</textarea></div>`,
    {actions:`<button class="btn danger" data-act="pcNoYes" data-id="${a.id}">Reject</button><button class="btn" data-act="closeModal">Keep it</button>`}));};
ACT.pcNoYes=d=>{if(!isP())return;const t=document.getElementById("pv-rm");if(t)S.ui.apRemark=t.value;if(!String(S.ui.apRemark||"").trim()){toast("Write the reason for rejecting");return;}closeModal();decide(d.id,false);};

/* Exam work's results, read before they are published */
const exOfId=id=>(EXAMS||[]).find(e=>e.id===id);
ACT.pvRes=d=>{const E=exOfId(d.ex);if(!E)return;
  const rows=CLASSES.slice().sort(byNum).map(c=>{const st=STUDENTS.filter(s=>s.cls===c);const v=[];let pass=0,any=0;
    st.forEach(s=>{const m=((MARKS[s.id]||{})[E.id])||{};const ps=Object.values(m).filter(x=>x!=null&&x!==""&&!isNaN(+x)).map(x=>+x*100/(E.max||100));if(!ps.length)return;any++;v.push(...ps);if(ps.every(p=>p>=PASS))pass++;});
    return {c,n:st.length,any,avg:v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null,pass:any?Math.round(pass*100/any):null};}).filter(x=>x.any);
  const all=rows.reduce((a,x)=>a+x.any,0);
  openModal(()=>modalFrame(esc(E.name)+" · results to publish",`<p class="sub">Read the results before you approve. ${all} students have marks. Pass means ${PASS}% or more in every subject.</p>
    ${window.VZ?VZ.bars(rows.map(x=>({k:x.c,v:x.avg||0,bad:(x.avg||0)<50})),{label:"Average by class",fmt:v=>v+"%",labels:"all",kLabel:"Class",vLabel:"Average"}):""}
    ${table(["Class","#Students with marks","#Average","#Pass"],rows.map(x=>`<tr><td><b>${esc(cl(x.c))}</b></td><td class="num">${x.any} of ${x.n}</td><td class="num">${x.avg}%</td><td class="num${x.pass<80?" pv-bad":""}">${x.pass}%</td></tr>`),520)}`,{wide:true}));};

/* history of every decision, with dates and remarks */
if(PAGES.approvals){const ov=PAGES.approvals.view;PAGES.approvals.view=function(){
  if(!isP()||tab("pcv","desk")!=="done")return ov.apply(this,arguments);
  const head=`<div class="pc-tabs" role="tablist">${[["desk","Waiting"],["dir","With the director"],["done","Decided"],["log","Full log"]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${k==="done"}" class="${k==="done"?"on":""}" data-ui="pcv:${k}">${l}</button>`).join("")}</div>`;
  const types=[...new Set(APPROVALS.filter(a=>a.status==="done").map(a=>a.type))].filter(t=>!(window.isMoneyAp&&isMoneyAp({type:t})));
  const ft=S.ui.pvT||"",fr=S.ui.pvR||"",q=nrm(S.ui.pvQ);
  const L=APPROVALS.filter(a=>a.status==="done"&&!(window.isMoneyAp&&isMoneyAp(a))&&(!ft||a.type===ft)&&(!fr||a.result===fr)&&(!q||nrm(a.title+" "+a.id+" "+staffName(a.by)+" "+(a.remark||"")).includes(q)));
  return `<div class="pc">${head}<div class="pv-filt">
      <div class="field"><label for="pv-t">Type</label><select id="pv-t" data-set="pvT">${opts([["","All types"],...types.map(t=>[t,typeName2(t)])],ft)}</select></div>
      <div class="field"><label for="pv-r">Result</label><select id="pv-r" data-set="pvR">${opts([["","Approved and rejected"],["Approved","Approved"],["Rejected","Rejected"]],fr)}</select></div>
      <div class="field pv-q"><label for="pv-q">Search</label><input id="pv-q" type="search" value="${esc(S.ui.pvQ||"")}" data-set="pvQ" placeholder="Title, person or remark" autocomplete="off"></div>
      <span class="sub">${L.length} decision${L.length===1?"":"s"}</span></div>
    ${L.length?table(["Request","Type","Asked by","Asked","Decided","Result","Remark"],L.map(a=>`<tr><td class="wrap"><b>${esc(a.title)}</b><div class="sub mono">${esc(a.id)}</div></td><td>${esc(typeName2(a.type))}</td><td>${esc(staffName(a.by))}</td>
      <td class="sub nowrap">${esc(a.raised||"")}</td><td class="nowrap">${esc(nice(a.doneAt)||"—")}<div class="sub">${esc(a.doneBy||"")}</div></td><td>${pill(a.result||"",a.result==="Approved"?"ok":"bad")}</td><td class="wrap">${esc(a.remark||"—")}</td></tr>`),1000)
      :note("Nothing here","No decision matches these filters.","blue")}</div>`;};}
const typeName2=t=>(typeof APPROVAL_TYPES!=="undefined"&&APPROVAL_TYPES[t])||({ecact:"Exam work",od:"On-duty"}[t])||t;

/* ======================================================================
   3 · Signed circulars
   ====================================================================== */
const SIG=()=>(typeof SIGNS!=="undefined"&&SIGNS.principal)||null;
const sigSrc=()=>{const s=SIG();return s?(typeof s==="string"?s:s.img||s.data||s.src||""):"";};
if(PAGES.circulars){const ov=PAGES.circulars.view;PAGES.circulars.view=function(){let h=ov.apply(this,arguments);
  if(isP()&&tab("cirtab","sent")==="new"){
    const box=sigSrc()?`<div class="field full pv-sign"><span class="flabel">Your digital signature is added to this circular</span><img src="${esc(sigSrc())}" alt="Your signature"></div>`
      :`<div class="field full">${note("No signature yet","Add your digital signature in Settings → Digital signature to sign circulars.","amber")}</div>`;
    h=h.replace(/(<div class="field"><button class="btn primary">Send circular<\/button><\/div><\/form>)/,box+"$1");}
  return signBadges(h);};}
if(FORM.circSend){const old=FORM.circSend;FORM.circSend=async function(d,f){const n0=NOTICES[0];await old.apply(this,arguments);
  const n=NOTICES[0];if(n&&n!==n0&&sigSrc()&&isP()){n.sign={n:S.user.n,role:"Principal",at:stamp()};audit("Signed circular "+n.title,"Open");save();}};}
/* every notice the principal sends (Messages → Send a notice) carries the signature too */
if(FORM.notice){const old=FORM.notice;FORM.notice=function(d,f){const n0=NOTICES[0],r=old.apply(this,arguments);
  const n=NOTICES[0];if(n&&n!==n0&&sigSrc()&&isP()){n.sign={n:S.user.n,role:"Principal",at:stamp()};save();}return r;};}
const signBadges=h=>{const img=sigSrc();NOTICES.filter(n=>n.sign).forEach(n=>{["b","strong"].forEach(tg=>{const t=`<${tg}>${esc(n.title)}</${tg}>`;if(h.includes(t))h=h.split(t).join(`${t} <button type="button" class="pv-signed" data-act="pvCirc" data-id="${esc(n.id)}">${img?`<img src="${esc(img)}" alt="" class="pv-signimg">`:"✓"} Signed by the principal · view</button>`);});});return h;};
["tcirc","tccirc","pnotices","snotices","messages"].forEach(p=>{if(PAGES[p]){const ov=PAGES[p].view;PAGES[p].view=function(){return signBadges(ov.apply(this,arguments));};}});
const circHTML=n=>`<article class="pv-letter"><header>${typeof logoImg==="function"?logoImg("pv-logo"):""}<div><b>${esc(SCHOOL.name)}</b><span>Circular · ${esc(n.date||"")}</span></div></header>
  <h2>${esc(n.title)}</h2><p class="pv-to">To: ${esc(n.aud||"")}</p><div class="pv-body">${esc(n.body||"").replace(/\n/g,"<br>")}</div>
  ${n.attach?`<p class="sub">📎 ${fileLink(n.attach)}</p>`:""}
  <footer>${sigSrc()?`<img src="${esc(sigSrc())}" alt="Signature of the principal">`:""}<b>${esc(n.sign.n)}</b><span>Principal</span><small>Signed digitally on ${esc(nice(n.sign.at))}</small></footer></article>`;
ACT.pvCirc=d=>{const n=NOTICES.find(x=>x.id===d.id);if(!n||!n.sign)return;
  openModal(()=>modalFrame("Signed circular",circHTML(n),{actions:`<button class="btn primary" data-act="pvCircPrint" data-id="${esc(n.id)}">Print</button><button class="btn" data-act="closeModal">Close</button>`}),{wide:true});};
ACT.pvCircPrint=d=>{const n=NOTICES.find(x=>x.id===d.id);if(n&&window.vvPrintHTML)window.vvPrintHTML(circHTML(n));};
if(typeof READ_ACTS!=="undefined")["pvCirc","pvCircPrint","pvRes","pvMeetView","pvReqView"].forEach(a=>READ_ACTS.add(a));

/* ======================================================================
   4 · Meetings
   ====================================================================== */
const AUDS=[["all","All staff"],["faculty","All faculty"],["office","Office staff"],["ct","Class in-charges"]];
const staffOf=m=>{const T=TEACHERS,O=OFFICE.filter(o=>!["admin","principal"].includes(o.okey)),A=m.aud||[],ids=new Set();
  if(A.includes("all")){T.forEach(t=>ids.add(t.id));O.forEach(o=>ids.add(o.id));}if(A.includes("faculty"))T.forEach(t=>ids.add(t.id));
  if(A.includes("office"))O.forEach(o=>ids.add(o.id));if(A.includes("ct"))T.filter(t=>t.ct).forEach(t=>ids.add(t.id));(m.staff||[]).forEach(id=>ids.add(id));return [...ids];};
const audText=m=>m.kind==="parent"?((m.aud||[]).includes("all")?"All parents":"Parents of "+(m.aud||[]).map(c=>c).join(", ")):[...(m.aud||[]).filter(a=>a!=="sel").map(a=>(AUDS.find(x=>x[0]===a)||[,a])[1]),...((m.staff||[]).length?[(m.staff||[]).length+" chosen staff"]:[])].join(", ");
const when=m=>nice(m.date)+" · "+tm(m.from)+(m.to?" – "+tm(m.to):"");
const famsOf=m=>{const cls=(m.aud||[]).includes("all")?CLASSES:(m.aud||[]);return new Set(STUDENTS.filter(s=>cls.includes(s.cls)).map(s=>s.fam)).size;};
function notifyMeeting(m,what){
  const pre=what==="new"?"":what==="cancel"?"Cancelled: ":"Changed: ";
  const body=(what==="cancel"?"This meeting is cancelled.\n\n":"")+`${m.title}\nWhen: ${when(m)}${m.venue?"\nWhere: "+m.venue:""}${m.instr?"\n\n"+m.instr:""}`;
  if(m.kind==="staff"){const to=staffOf(m);
    NOTICES.unshift({id:"N-M"+Date.now().toString(36).toUpperCase(),title:pre+"Staff meeting: "+m.title,body,tag:"Staff meeting",aud:(m.aud||[]).includes("all")?"All staff":(m.aud||[]).length===1&&m.aud[0]==="faculty"?"All faculty":"Staff meeting",kind:"meeting",to,mt:m.id,ch:["App","Email"],date:"Today, "+now(),by:S.user.n,read:0,total:to.length,sign:sigSrc()?{n:S.user.n,role:"Principal",at:stamp()}:undefined});
    message(to.length+" staff",pre+m.title,"App + Email","notice");}
  else{const all=(m.aud||[]).includes("all"),auds=all?["All parents"]:(m.aud||[]).map(c=>cl(c));
    auds.forEach((a,i)=>{const c=all?null:m.aud[i];NOTICES.unshift({id:"N-M"+Date.now().toString(36).toUpperCase()+i,title:pre+"Parent meeting: "+m.title,body,tag:"Parent meeting",aud:a,kind:"meeting",mt:m.id,ch:["App"],date:"Today, "+now(),by:S.user.n,read:0,total:all?famsOf(m):new Set(STUDENTS.filter(s=>s.cls===c).map(s=>s.fam)).size,sign:sigSrc()?{n:S.user.n,role:"Principal",at:stamp()}:undefined});});
    message(audText(m),pre+m.title,"App","notice");}
}
/* staff chosen by name see the meeting on their Circulars page too */
if(PAGES.tcirc){const ov=PAGES.tcirc.view;PAGES.tcirc.view=function(){const h=ov.apply(this,arguments);const id=S.user&&S.user.id;
  const mine=NOTICES.filter(n=>n.kind==="meeting"&&(n.to||[]).includes(id)&&!["All staff","All faculty"].includes(n.aud));
  if(!mine.length)return h;
  return block("Meetings you are invited to",mine.map(n=>card(`<span class="tag">${esc(n.tag)}</span> <b>${esc(n.title)}</b><p style="margin:6px 0;white-space:pre-line">${esc(n.body)}</p><span class="sub">${esc(n.date)} · ${esc(n.by)}</span>`)).join(""))+h;};}
/* a parent meeting scheduled here gives each chosen class its attendance checklist (PTM_ATT); only the principal creates them */
function syncPtm(m,cancel){if(typeof PTM_ATT!=="object"||m.kind!=="parent")return;
  const want=cancel?[]:(m.aud||[]).includes("all")?CLASSES.slice():(m.aud||[]).filter(c=>CLASSES.includes(c));
  const L=Object.values(PTM_ATT).filter(x=>x&&!x.of&&x.mt===m.id),fresh=x=>!Object.keys(x.marks||{}).length&&!Object.values(PTM_ATT).some(f=>f&&f.of===x.id);
  const clash=(c,id)=>Object.values(PTM_ATT).some(o=>o&&!o.of&&o.cls===c&&o.date===m.date&&o.id!==id);
  L.forEach(x=>{if(!want.includes(x.cls)){if(fresh(x))delete PTM_ATT[x.id];return;}
    x.title=m.title.slice(0,80);if(x.date!==m.date&&!Object.keys(x.marks||{}).length&&!clash(x.cls,x.id))x.date=m.date;});
  want.forEach((c,i)=>{if(L.some(x=>x.cls===c&&PTM_ATT[x.id]))return;
    const ex=Object.values(PTM_ATT).find(o=>o&&!o.of&&o.cls===c&&o.date===m.date);if(ex){if(!ex.mt)ex.mt=m.id;return;}
    const id="PM"+Date.now().toString(36).toUpperCase()+i.toString(36).toUpperCase()+Math.random().toString(36).slice(2,5).toUpperCase();
    PTM_ATT[id]={id,cls:c,title:m.title.slice(0,80),date:m.date,of:null,by:(S.user&&S.user.id)||"principal",byN:(S.user&&S.user.n)||"Principal",at:new Date().toISOString(),marks:{},closed:{},mt:m.id};});
}
PAGES.pmeet={name:"Meetings",icon:"cal",mod:"core",title:"Meetings",sub:"Schedule staff meetings and parent meetings. Everyone invited is told in the app, and staff by email.",
  view(){
    if(!isHead())return note("Principal only","Meetings are scheduled by the principal.","red");
    const t=["up","past","new"].includes(S.ui.pmT)?S.ui.pmT:"up",today=iso();
    const up=MEETINGS.filter(m=>m.status==="scheduled"&&m.date>=today).sort((a,b)=>(a.date+a.from).localeCompare(b.date+b.from));
    const past=MEETINGS.filter(m=>!(m.status==="scheduled"&&m.date>=today)).sort((a,b)=>(b.date+b.from).localeCompare(a.date+a.from));
    const tabs=subtabs("pmT",[["up","Coming up ("+up.length+")"],["past","Past and cancelled"],...(isP()?[["new",S.ui.pmEdit?"Edit meeting":"Schedule a meeting"]]:[])]);
    if(t==="new"&&isP())return tabs+meetForm();
    const L=t==="up"?up:past;
    return tabs+(L.length?`<div class="pv-meets">${L.map(meetCard).join("")}</div>`:note(t==="up"?"No meetings coming up":"Nothing here yet",t==="up"&&isP()?"Press “Schedule a meeting” to plan a staff or parent meeting.":"Meetings appear here once scheduled.","blue"));
  }};
function meetCard(m){const st=m.status==="cancelled"?["Cancelled","bad"]:m.status==="done"||m.date<iso()?["Held","ok"]:["Scheduled","info"];
  const n=m.kind==="staff"?staffOf(m).length+" staff":famsOf(m)+" families";
  return `<article class="pv-meet pv-${m.kind}"><div class="pv-md"><b>${esc(new Date(m.date+"T00:00").toLocaleDateString("en-IN",{day:"numeric"}))}</b><span>${esc(new Date(m.date+"T00:00").toLocaleDateString("en-IN",{month:"short"}))}</span></div>
    <div class="pv-mb"><div class="pv-mt"><span class="tag">${m.kind==="staff"?"Staff meeting":"Parent meeting"}</span>${pill(...st)}</div><h3>${esc(m.title)}</h3>
      <p class="sub">${esc(when(m))}${m.venue?" · "+esc(m.venue):""} · ${esc(audText(m))} (${n})</p>${m.instr?`<p class="pv-in">${esc(m.instr)}</p>`:""}${m.minutes?`<p class="pv-in"><b>Notes:</b> ${esc(m.minutes)}</p>`:""}</div>
    <div class="pv-ma">${isP()&&m.status==="scheduled"?`<button class="btn sm" data-act="pvMeetEdit" data-id="${m.id}">Change</button><button class="btn sm" data-act="pvMeetDone" data-id="${m.id}">Mark held</button><button class="btn sm danger" data-act="pvMeetCancel" data-id="${m.id}">Cancel</button>`:""}</div></article>`;}
function meetForm(){const m=S.ui.pmEdit?MEETINGS.find(x=>x.id===S.ui.pmEdit):null,k=S.ui.pmK||(m?m.kind:"staff");
  const A=m?m.aud||[]:k==="staff"?["all"]:["all"],sel=new Set(m?m.staff||[]:[]);
  const staffList=[...TEACHERS,...OFFICE.filter(o=>!["admin","principal"].includes(o.okey))].sort((a,b)=>a.n.localeCompare(b.n));
  return card(`<form data-form="pvMeetSave" class="formgrid pv-mf">${m?`<input type="hidden" name="id" value="${m.id}">`:""}
    <div class="field"><label for="mf-k">Meeting</label><select id="mf-k" name="kind" data-set="pmK"${m?" disabled":""}>${opts([["staff","Staff meeting"],["parent","Parent meeting"]],k)}</select></div>
    <div class="field full"><label for="mf-t">Title</label><input id="mf-t" name="title" required maxlength="120" value="${esc(m?m.title:"")}" placeholder="${k==="staff"?"e.g. Annual exam planning":"e.g. Term 2 results discussion"}"></div>
    <div class="field"><label for="mf-d">Date</label><input id="mf-d" type="date" name="date" required min="${iso()}" value="${esc(m?m.date:"")}"></div>
    <div class="field"><label for="mf-f">Starts</label><input id="mf-f" type="time" name="from" required value="${esc(m?m.from:"15:30")}"></div>
    <div class="field"><label for="mf-e">Ends</label><input id="mf-e" type="time" name="to" value="${esc(m?m.to:"16:30")}"></div>
    <div class="field"><label for="mf-v">Venue</label><input id="mf-v" name="venue" maxlength="80" value="${esc(m?m.venue:"")}" placeholder="e.g. Staff room / Auditorium"></div>
    <div class="field full"><span class="flabel">Who attends</span>${k==="staff"?`<div class="checks">${AUDS.map(([v,l])=>`<label><input type="checkbox" name="a_${v}"${A.includes(v)?" checked":""}> ${l}</label>`).join("")}</div>
      <details class="pv-pick"${sel.size?" open":""}><summary>Or choose staff by name${sel.size?" ("+sel.size+")":""}</summary><div class="pv-pl">${staffList.map(s=>`<label><input type="checkbox" name="s_${s.id}"${sel.has(s.id)?" checked":""}> ${esc(s.n)} <small>${esc((s.subs||[]).join(", ")||(OFFICE_ROLES[s.okey]||{}).t||"")}</small></label>`).join("")}</div></details>`
      :`<div class="checks"><label><input type="checkbox" name="c_all"${A.includes("all")?" checked":""}> All parents</label></div><div class="pv-pl pv-cls">${CLASSES.slice().sort(byNum).map(c=>`<label><input type="checkbox" name="c_${c}"${A.includes(c)?" checked":""}> ${esc(c)}</label>`).join("")}</div>`}</div>
    <div class="field full"><label for="mf-i">Instructions (optional)</label><textarea id="mf-i" name="instr" rows="3" maxlength="800" placeholder="${k==="staff"?"e.g. Bring your class result analysis.":"e.g. Please bring the report card. Meet the class teacher first."}">${esc(m?m.instr:"")}</textarea></div>
    <p class="sub full">${k==="staff"?"Everyone invited sees it under Circulars and gets an email.":"Parents of the chosen classes see it in their notices. Each class teacher gets the attendance checklist for it."}${sigSrc()?" It carries your digital signature.":""}</p>
    <div class="field full asc-btns">${m?`<button type="button" class="btn" data-act="pvMeetBack">Cancel changes</button>`:""}<button class="btn primary">${m?"Save and tell everyone":"Schedule and notify"}</button></div></form>`,"sheet");}
FORM.pvMeetSave=d=>{if(!isP())return;const m0=d.id?MEETINGS.find(x=>x.id===d.id):null,kind=m0?m0.kind:(d.kind||"staff");
  const title=String(d.title||"").trim();if(!title){toast("Give the meeting a title");return;}
  if(!d.date||d.date<iso()){toast("Choose today or a later date");return;}if(!d.from){toast("Choose the start time");return;}if(d.to&&d.to<=d.from){toast("The meeting must end after it starts");return;}
  let aud=[],staff=[];
  if(kind==="staff"){aud=AUDS.map(x=>x[0]).filter(v=>d["a_"+v]);staff=Object.keys(d).filter(k=>k.startsWith("s_")&&d[k]).map(k=>k.slice(2));if(staff.length)aud.push("sel");}
  else{aud=d.c_all?["all"]:CLASSES.filter(c=>d["c_"+c]);}
  if(!aud.length){toast("Choose who attends");return;}
  const rec={kind,title,date:d.date,from:d.from,to:d.to||"",venue:String(d.venue||"").trim(),aud,staff,instr:String(d.instr||"").trim()};
  if(m0){Object.assign(m0,rec,{edited:stamp()});syncPtm(m0);notifyMeeting(m0,"change");audit("Changed the meeting "+title,"Staff only");toast("Saved · everyone invited is told");}
  else{const m={id:"MT"+Date.now().toString(36).toUpperCase(),...rec,status:"scheduled",by:S.user.n,at:stamp()};MEETINGS.push(m);syncPtm(m);notifyMeeting(m,"new");audit("Scheduled "+(kind==="staff"?"staff":"parent")+" meeting "+title+" on "+d.date,"Staff only");toast("Meeting scheduled · invitations sent");}
  S.ui.pmEdit=null;S.ui.pmK=null;S.ui.pmT="up";save();};
ACT.pvMeetEdit=d=>{S.ui.pmEdit=d.id;S.ui.pmT="new";render(true);};
ACT.pvMeetBack=()=>{S.ui.pmEdit=null;S.ui.pmT="up";render(true);};
ACT.pvMeetCancel=d=>{const m=MEETINGS.find(x=>x.id===d.id);if(!m)return;openModal(()=>modalFrame("Cancel this meeting?",`<p><b>${esc(m.title)}</b> · ${esc(when(m))}</p><p class="sub">Everyone invited is told that it is cancelled.</p>`,
  {actions:`<button class="btn danger" data-act="pvMeetCancelYes" data-id="${m.id}">Cancel the meeting</button><button class="btn" data-act="closeModal">Keep it</button>`}));};
ACT.pvMeetCancelYes=d=>{if(!isP())return;const m=MEETINGS.find(x=>x.id===d.id);if(!m)return;m.status="cancelled";syncPtm(m,true);notifyMeeting(m,"cancel");audit("Cancelled the meeting "+m.title,"Staff only");closeModal();toast("Cancelled · everyone invited is told");save();};
ACT.pvMeetDone=d=>{const m=MEETINGS.find(x=>x.id===d.id);if(!m)return;openModal(()=>modalFrame("Mark as held",`<form data-form="pvMeetDoneSave" class="formgrid"><input type="hidden" name="id" value="${m.id}">
  <div class="field full"><label for="md-n">Notes or decisions (optional)</label><textarea id="md-n" name="minutes" rows="4" maxlength="1500"></textarea></div>
  <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Save</button></div></form>`));};
FORM.pvMeetDoneSave=d=>{if(!isP())return;const m=MEETINGS.find(x=>x.id===d.id);if(!m)return;m.status="done";m.minutes=String(d.minutes||"").trim();audit("Marked the meeting "+m.title+" as held","Staff only");closeModal();toast("Saved");save();};

/* ======================================================================
   5 · Data requests: principal → HR office
   ====================================================================== */
const RQS={sent:["Sent to HR","warn"],working:["HR is collecting","info"],submitted:["Data received","ok"],closed:["Closed","mute"]};
const logAdd=(r,what)=>{r.log=(r.log||[]).concat([{at:stamp(),by:S.user.n,what}]);};
const reqCard=(r,hr)=>{const late=r.due&&r.due<iso()&&!["submitted","closed"].includes(r.status);
  return `<article class="pv-rq"><div class="pv-rqh"><div><b>${esc(r.title)}</b><div class="sub">Asked ${esc(nice(r.at))}${r.due?" · needed by "+esc(nice(r.due)):""}${r.fmt?" · "+esc(r.fmt):""}</div></div><div>${pill(...RQS[r.status])}${late?" "+pill("Late","bad"):""}</div></div>
    ${r.detail?`<p class="pv-in">${esc(r.detail)}</p>`:""}${r.note?`<p class="pv-in"><b>Asked again:</b> ${esc(r.note)}</p>`:""}
    ${r.reply?`<div class="pv-rep"><b>HR's reply</b>${r.reply.text?`<p>${esc(r.reply.text)}</p>`:""}${r.reply.file?`<p>📎 ${fileLink(r.reply.file)}</p>`:""}<small>${esc(r.reply.byN||"")} · ${esc(nice(r.reply.at))}</small></div>`:""}
    <div class="pv-ma">${hr?(r.status==="sent"?`<button class="btn sm primary" data-act="pvReqStart" data-id="${r.id}">Start collecting</button>`:"")+(["sent","working"].includes(r.status)?`<button class="btn sm${r.status==="working"?" primary":""}" data-act="pvReqReply" data-id="${r.id}">Send the data</button>`:"")
      :(r.status==="submitted"?`<button class="btn sm primary" data-act="pvReqClose" data-id="${r.id}">Got it · close</button><button class="btn sm" data-act="pvReqAgain" data-id="${r.id}">Ask for more</button>`:"")+(["sent","working"].includes(r.status)&&isP()?`<button class="btn sm" data-act="pvReqWithdraw" data-id="${r.id}">Withdraw</button>`:"")}
      <button class="btn sm ghost" data-act="pvReqView" data-id="${r.id}">History</button></div></article>`;};
function reqList(hr){const f=S.ui.rqF||"open",L=DATAREQ.filter(r=>f==="all"||(f==="open"?!["closed"].includes(r.status):r.status===f)).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const n=k=>DATAREQ.filter(r=>r.status===k).length;
  return `<div class="sa-stats">${[["open","Open",DATAREQ.filter(r=>r.status!=="closed").length],["sent","Waiting for HR",n("sent")],["working","Being collected",n("working")],["submitted","Data received",n("submitted")]].map(([k,l,c])=>`<button type="button" class="sa-st" data-ui="rqF:${k}" aria-pressed="${f===k}"><b>${c}</b><span>${l}</span></button>`).join("")}</div>
    <div class="row" style="margin-bottom:10px"><button class="btn sm${f==="all"?" primary":""}" data-ui="rqF:all">Show all, closed too</button></div>
    ${L.length?`<div class="pv-rqs">${L.map(r=>reqCard(r,hr)).join("")}</div>`:note("Nothing here",hr?"Requests from the principal appear here.":"Your requests to the HR office appear here.","blue")}`;}
PAGES.preq={name:"Data requests",icon:"clip",mod:"core",title:"Data requests",sub:"Ask the HR office for any data. They collect it and send it back here.",
  view(){if(!isHead())return note("Principal only","This page is for the principal.","red");
    return (isP()?card(`<form data-form="pvReqSave" class="formgrid"><div class="field full"><label for="rq-t">What do you need?</label><input id="rq-t" name="title" required maxlength="150" placeholder="e.g. Staff attendance for November, all teachers"></div>
      <div class="field full"><label for="rq-d">Details (optional)</label><textarea id="rq-d" name="detail" rows="2" maxlength="1000" placeholder="Columns, classes, dates…"></textarea></div>
      <div class="field"><label for="rq-f">Format</label><select id="rq-f" name="fmt">${opts(["Excel","PDF","Printed copy","Any"],"Excel")}</select></div>
      <div class="field"><label for="rq-u">Needed by</label><input id="rq-u" type="date" name="due" min="${iso()}"></div>
      <div class="field"><button class="btn primary">Send to the HR office</button></div></form>`,"sheet"):"")+reqList(false);}};
PAGES.hreq={name:"Data requests",icon:"clip",mod:"core",title:"Data requests from the principal",sub:"Collect what the principal asks for and send it back: a note, a file, or both.",
  view(){if(RK()!=="hr")return note("HR only","This page is for the HR office.","red");return reqList(true);}};
FORM.pvReqSave=d=>{if(!isP())return;const t=String(d.title||"").trim();if(!t){toast("Write what you need");return;}
  const r={id:"RQ"+Date.now().toString(36).toUpperCase(),title:t,detail:String(d.detail||"").trim(),fmt:d.fmt||"Any",due:d.due||"",status:"sent",by:S.user.id,at:stamp()};logAdd(r,"Asked the HR office");
  DATAREQ.push(r);audit("Asked the HR office for data: "+t,"Staff only");toast("Sent · the HR office is emailed");document.querySelector('form[data-form="pvReqSave"]')?.reset();save();};
ACT.pvReqStart=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r)return;r.status="working";logAdd(r,"HR started collecting");audit("Started on data request "+r.title,"Staff only");toast("Marked as being collected");save();};
ACT.pvReqReply=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r)return;openModal(()=>modalFrame("Send the data",`<form data-form="pvReqReplySave" class="formgrid"><input type="hidden" name="id" value="${r.id}">
  <p class="full"><b>${esc(r.title)}</b>${r.detail?`<br><span class="sub">${esc(r.detail)}</span>`:""}</p>
  <div class="field full"><label for="rr-t">Note</label><textarea id="rr-t" name="text" rows="3" maxlength="3000">${esc((r.reply||{}).text||"")}</textarea></div>
  <div class="field full"><label for="rr-f">File (Excel, PDF…, up to 5 MB)</label><input id="rr-f" type="file" name="file"></div>
  <p class="sub full">Tip: Records → Browse a table downloads any part of the school's data as Excel.</p>
  <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Send to the principal</button></div></form>`));};
FORM.pvReqReplySave=async(d,f)=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r)return;const text=String(d.text||"").trim();let file=(r.reply||{}).file||null;
  const fe=f.querySelector("input[type=file]");if(fe&&fe.files&&fe.files[0]){try{const u=await uploadFile(fe.files[0]);file={id:u.id,name:u.name};}catch(e){toast(e.message);return;}}
  if(!text&&!file){toast("Write a note or attach the file");return;}
  r.reply={text,file,by:S.user.id,byN:S.user.n,at:stamp()};r.status="submitted";logAdd(r,"HR sent the data");audit("Sent data to the principal: "+r.title,"Staff only");closeModal();toast("Sent · the principal is emailed");save();};
ACT.pvReqClose=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r||!isP())return;r.status="closed";logAdd(r,"Principal closed it");toast("Closed");save();};
ACT.pvReqWithdraw=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r||!isP())return;r.status="closed";logAdd(r,"Principal withdrew the request");toast("Withdrawn");save();};
ACT.pvReqAgain=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r)return;openModal(()=>modalFrame("Ask for more",`<form data-form="pvReqAgainSave" class="formgrid"><input type="hidden" name="id" value="${r.id}">
  <div class="field full"><label for="ra-n">What is missing?</label><textarea id="ra-n" name="note" rows="3" required maxlength="800"></textarea></div>
  <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Send back to HR</button></div></form>`));};
FORM.pvReqAgainSave=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r||!isP())return;const n=String(d.note||"").trim();if(!n){toast("Say what is missing");return;}
  r.note=n;r.status="working";logAdd(r,"Principal asked for more: "+n);closeModal();toast("Sent back to the HR office");save();};
ACT.pvReqView=d=>{const r=DATAREQ.find(x=>x.id===d.id);if(!r)return;openModal(()=>modalFrame(esc(r.title),table(["When","Who","What"],(r.log||[]).map(l=>`<tr><td class="nowrap">${esc(nice(l.at))}</td><td>${esc(l.by)}</td><td>${esc(l.what)}</td></tr>`),480)));};

/* ======================================================================
   1 · Activity monitor
   ====================================================================== */
const PASS=35;
const openExams=()=>(EXAMS||[]).filter(e=>e.state==="Marks entry"||e.entry==="open");
const takes2=(st,s)=>typeof takes!=="function"||!SENIOR(st.cls)||takes(st,s);
function marksProgress(tid){let need=0,got=0;const ex=openExams();
  Object.entries(ASSIGN||{}).forEach(([k,t])=>{if(t!==tid)return;const [c,s]=k.split("|");if(s==="Physical Education")return;
    STUDENTS.filter(x=>x.cls===c&&takes2(x,s)).forEach(x=>ex.forEach(e=>{need++;const v=((MARKS[x.id]||{})[e.id]||{})[s];if(v!=null&&v!=="")got++;}));});
  return {need,got};}
function sylProgress(tid){const v=[];Object.entries(ASSIGN||{}).forEach(([k,t])=>{if(t!==tid)return;const [c,s]=k.split("|");try{const i=sylInfo(c,s);if(i&&i.total)v.push(i.p);}catch(e){}});return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null;}
function facultyRows(){const away=typeof STAFF_TODAY!=="undefined"?STAFF_TODAY:{};
  return TEACHERS.filter(t=>!t.left).map(t=>{const tasks=[];
    if(t.ct){const r=TODAY_REG[t.ct]||{};tasks.push({t:"FN attendance "+t.ct,s:r.marked?"done":"todo"});}
    const mp=marksProgress(t.id);if(mp.need)tasks.push({t:"Marks entry "+mp.got+"/"+mp.need,s:mp.got>=mp.need?"done":mp.got?"doing":"todo"});
    const qp=Object.values(QPAPERS||{}).filter(q=>q.by===t.id);qp.forEach(q=>tasks.push({t:"Question paper "+q.key.replace("|"," "),s:q.status==="forwarded"?(q.hr&&q.hr.printed?"done":"doing"):"todo"}));
    Object.entries(QP||{}).forEach(([k,P])=>{if(ASSIGN[k]===t.id&&!(QPAPERS||{})[k])tasks.push({t:"Question paper "+k.replace("|"," ")+" (draft)",s:"todo"});});
    const inc=t.ct?STUDENTS.filter(s=>s.cls===t.ct&&s.inc).length:0;if(inc)tasks.push({t:inc+" promoted students to accept",s:"todo"});
    (OTHER_WORKS||[]).filter(w=>w.to===t.id).forEach(w=>tasks.push({t:"Other work: "+(w.title||""),s:["done","approved","closed"].includes(w.status)?"done":w.status==="submitted"?"doing":"todo"}));
    const syl=sylProgress(t.id),st=away[t.id];
    const c={done:tasks.filter(x=>x.s==="done").length,doing:tasks.filter(x=>x.s==="doing").length,todo:tasks.filter(x=>x.s==="todo").length};
    return {t,tasks,c,syl,away:st&&/leave|absent/i.test(st.state)?st.state:""};});}
function deptData(){
  const ex=EXAMS||[],ett=EXAM_TT||[];
  const exam=[...ex.map(e=>({t:e.name+" · "+(PUBLISHED[e.id]?"results published":e.state),s:PUBLISHED[e.id]?"done":["Marks entry","Locked"].includes(e.state)||e.entry==="open"?"doing":"todo"})),
    ...ett.map(x=>({t:"Exam timetable "+x.exam+" · "+x.status,s:x.status==="published"?"done":x.status==="sent"?"doing":"todo"})),
    ...APPROVALS.filter(a=>a.type==="ecact"&&a.status!=="done").map(a=>({t:"Waiting for you: "+a.title,s:"doing"}))];
  const F=facultyRows(),fac={done:0,doing:0,todo:0};F.forEach(r=>{fac.done+=r.c.done;fac.doing+=r.c.doing;fac.todo+=r.c.todo;});
  const stages=APP_STAGES||[];
  const rec=[...(APPLICATIONS||[]).map(a=>({t:"Application "+a.child+" · "+(stages[a.stage]||""),s:a.stage>=stages.length-1?"done":a.stage>0?"doing":"todo"})),
    ...(ENQUIRIES||[]).map(e=>({t:"Enquiry "+e.child+" · "+e.status,s:/admit|closed|lost|joined/i.test(e.status)?"done":/new/i.test(e.status)?"todo":"doing"})),
    ...STUDENTS.filter(s=>s.inc).length?[{t:STUDENTS.filter(s=>s.inc).length+" promoted students waiting for class in-charges",s:"doing"}]:[]];
  const hr=[...DATAREQ.map(r=>({t:"Data request: "+r.title,s:["submitted","closed"].includes(r.status)?"done":r.status==="working"?"doing":"todo"})),
    ...Object.values(QPAPERS||{}).filter(q=>q.status==="forwarded").map(q=>({t:"Question paper "+q.key.replace("|"," "),s:q.hr&&q.hr.printed?"done":q.hr&&q.hr.recv?"doing":"todo"}))];
  const sum=l=>({done:l.filter(x=>x.s==="done").length,doing:l.filter(x=>x.s==="doing").length,todo:l.filter(x=>x.s==="todo").length});
  return {exam:{n:"Exam work",l:exam,c:sum(exam),re:/exam/i},fac:{n:"Faculty",F,c:fac,re:/faculty/i},rec:{n:"Reception (admissions)",l:rec,c:sum(rec),re:/reception|admission|front/i},hr:{n:"HR office",l:hr,c:sum(hr),re:/^hr/i}};
}
PAGES.pmon={name:"Activity monitor",icon:"chart",mod:"core",title:"Activity monitor",sub:"What every department and staff member is doing: completed, ongoing and pending work, and the latest actions. It updates as people work.",
  view(){if(!isHead())return note("Principal only","This page is for the principal and the director.","red");
    /* the director sees only Exam work here */
    const D0=deptData(),D=S.role==="director"?{exam:D0.exam}:D0,k=Object.keys(D).includes(S.ui.pmD)?S.ui.pmD:"exam";
    const att=(()=>{const m=CLASSES.filter(c=>(TODAY_REG[c]||{}).marked).length;return {m,n:CLASSES.length};})();
    const tot={done:0,doing:0,todo:0};Object.values(D).forEach(x=>{tot.done+=x.c.done;tot.doing+=x.c.doing;tot.todo+=x.c.todo;});
    const tiles=`<div class="pv-deps">${Object.entries(D).map(([key,x])=>`<button type="button" class="pv-dep${k===key?" on":""}" data-ui="pmD:${key}" aria-pressed="${k===key}">
      <b>${esc(x.n)}</b><div class="pv-cnt">${["done","doing","todo"].map(s=>`<span class="pv-${s}"><i>${x.c[s]}</i>${ST[s]}</span>`).join("")}</div>
      ${window.VZ?VZ.split([{k:"Completed",v:x.c.done,c:"#869952"},{k:"Ongoing",v:x.c.doing,c:"#C5A78B"},{k:"Pending",v:x.c.todo,c:"var(--vz-bad,#8B2E2A)"}],{label:x.n}):""}</button>`).join("")}</div>`;
    const kp=`<div class="pv-kpis"><div><span>Work completed</span><b>${tot.done}</b></div><div><span>Ongoing</span><b>${tot.doing}</b></div><div class="${tot.todo?"bad":""}"><span>Pending</span><b>${tot.todo}</b></div>
      <div class="${att.m<att.n?"bad":""}"><span>Registers marked today</span><b>${att.m}/${att.n}</b></div><div><span>Decisions waiting for you</span><b>${APPROVALS.filter(a=>a.status!=="done"&&(()=>{try{return canAct(a);}catch(e){return false;}})()).length}</b></div></div>`;
    const x=D[k];let body="";
    if(k==="fac"){const q=nrm(S.ui.pmQ),fs=S.ui.pmS||"all";
      const R=x.F.filter(r=>(!q||nrm(r.t.n+" "+(r.t.subs||[]).join(" ")+" "+(r.t.ct||"")).includes(q))&&(fs==="all"||(fs==="todo"?r.c.todo:fs==="doing"?r.c.doing&&!r.c.todo:!r.c.todo&&!r.c.doing))).sort((a,b)=>b.c.todo-a.c.todo||a.t.n.localeCompare(b.t.n));
      body=`<div class="pv-filt"><div class="field pv-q"><label for="pm-q">Find a teacher</label><input id="pm-q" type="search" value="${esc(S.ui.pmQ||"")}" data-set="pmQ" placeholder="Name, subject or class" autocomplete="off"></div>
        <div class="field"><label for="pm-s">Show</label><select id="pm-s" data-set="pmS">${opts([["all","Everyone"],["todo","With pending work"],["doing","Only ongoing"],["done","All done"]],fs)}</select></div><span class="sub">${R.length} teachers</span></div>
        ${table(["Teacher","Attendance","Marks entry","Syllabus","Other work","Status"],R.map(r=>{const tk=re=>r.tasks.filter(t=>re.test(t.t));const att=tk(/attendance/),mk=tk(/Marks entry/),oth=r.tasks.filter(t=>!/attendance|Marks entry/.test(t.t));
          const s=r.c.todo?"todo":r.c.doing?"doing":"done";
          return `<tr><td><b>${esc(r.t.n)}</b><div class="sub">${esc((r.t.subs||[]).join(", "))}${r.t.ct?" · class in-charge "+esc(r.t.ct):""}${r.away?` · <span class="pv-bad">${esc(r.away)}</span>`:""}</div></td>
            <td>${att.length?chip(att[0].s,att[0].s==="done"?"Submitted":"Not marked"):'<span class="sub">—</span>'}</td><td>${mk.length?chip(mk[0].s,mk[0].t.replace("Marks entry ","")):'<span class="sub">No open exam</span>'}</td>
            <td style="min-width:120px">${r.syl==null?'<span class="sub">—</span>':`<div class="meter"><i style="width:${r.syl}%"></i></div><span class="sub">${r.syl}% of chapters</span>`}</td>
            <td title="${esc(oth.map(t=>t.t+" ("+ST[t.s]+")").join("\n"))}">${oth.length?["done","doing","todo"].map(s=>{const n=oth.filter(t=>t.s===s).length;return n?chip(s,n+" "+ST[s].toLowerCase()):"";}).join(" ")+`<div class="sub">${esc(oth.length>1?oth.length+" tasks":oth[0].t)}</div>`:'<span class="sub">—</span>'}</td><td>${chip(s,ST[s])}</td></tr>`;}),1000)}`;}
    else{const L=x.l.slice().sort((a,b)=>({todo:0,doing:1,done:2}[a.s]-{todo:0,doing:1,done:2}[b.s]));
      body=L.length?`<ul class="pv-tasks">${L.map(t=>`<li class="pv-t-${t.s}">${chip(t.s,ST[t.s])}<span>${esc(t.t)}</span></li>`).join("")}</ul>`:note("Nothing to show","No work recorded for this department yet.","blue");}
    const feed=(AUDIT||[]).filter(a=>!/^(System)$/.test(a.who)&&!/^Logged (in|out)/i.test(a.action||"")&&(k==="fac"?/faculty|class in-charge/i.test(a.role||""):x.re.test(a.role||""))).slice(0,25);
    return `<div class="pv-mon">${kp}${tiles}<div class="pv-mon-g"><section class="card"><h3 class="pv-h">${esc(x.n)} · work</h3>${body}</section>
      <section class="card pv-feed"><h3 class="pv-h">Latest actions</h3>${feed.length?`<ul>${feed.map(a=>`<li><b>${esc(a.who)}</b><span>${esc(a.action)}</span><small>${esc(a.d?nice(a.d)+" · ":"")}${esc(a.t||"")} · ${esc(a.role||"")}</small></li>`).join("")}</ul>`:`<p class="sub">No actions logged yet.</p>`}</section></div></div>`;}};

/* ======================================================================
   6 · Performance analytics
   ====================================================================== */
const curYear=()=>{if(typeof PROMO!=="undefined"&&PROMO.year)return PROMO.year;const d=typeof DEMO_NOW!=="undefined"?DEMO_NOW:new Date(),y=d.getMonth()>=5?d.getFullYear():d.getFullYear()-1;return y+"-"+String(y+1).slice(2);};
const MN=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
const semOf=e=>{const s=String(e.from||e.date||"");let m=/^\d{4}-(\d{2})/.exec(s);let mo=m?+m[1]-1:MN.findIndex(x=>s.toLowerCase().includes(x));if(mo<0)return 0;return mo>=5&&mo<=10?1:2;};
function rowsFor(year){const out=[],EX=new Map((EXAMS||[]).map(e=>[e.id,e]));
  const push=(s,cls,M)=>Object.entries(M||{}).forEach(([ex,subs])=>{const E=EX.get(ex);if(!E)return;Object.entries(subs||{}).forEach(([sub,v])=>{if(v==null||v===""||isNaN(+v))return;out.push({sid:s.id,name:s.name,cls,ex,exName:E.name,sem:semOf(E),sub,pct:Math.min(100,+v*100/(E.max||100))});});});
  if(year===curYear())STUDENTS.forEach(s=>push(s,s.cls,MARKS[s.id]));
  else [...STUDENTS,...(typeof ALUMNI!=="undefined"?ALUMNI:[])].forEach(s=>(s.hist||[]).filter(h=>h.y===year&&h.marks).forEach(h=>push(s,h.cls,h.marks)));
  return out;}
const avg=l=>l.length?Math.round(l.reduce((a,b)=>a+b,0)/l.length*10)/10:null;
const grp=(l,f)=>{const m=new Map();l.forEach(r=>{const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);});return m;};
const bands=l=>{const B=[["75% and above",75,101],["60 – 74%",60,75],["35 – 59%",35,60],["Below 35%",0,35]];return B.map(([k,lo,hi],i)=>({k,v:l.filter(p=>p>=lo&&p<hi).length,c:i===3?"var(--vz-bad,#8B2E2A)":undefined}));};
function studentPcts(R){const m=grp(R,r=>r.sid),o=[];m.forEach((l,sid)=>{const bySub=grp(l,r=>r.sub),subs=[...bySub.values()].map(x=>avg(x.map(r=>r.pct)));o.push({sid,name:l[0].name,cls:l[0].cls,avg:avg(subs),pass:subs.every(p=>p>=PASS)});});return o;}
const exOrder=()=>(EXAMS||[]).map(e=>e.id);
function trend(R){const m=grp(R,r=>r.ex);return exOrder().filter(id=>m.has(id)).map(id=>({k:(EXAMS.find(e=>e.id===id)||{}).name||id,v:avg(m.get(id).map(r=>r.pct))}));}
const kpis=(R)=>{const sp=studentPcts(R);return `<div class="pv-kpis"><div><span>Average</span><b>${avg(R.map(r=>r.pct))??"—"}${R.length?"%":""}</b></div><div><span>Students with marks</span><b>${sp.length}</b></div>
  <div><span>Passed every subject</span><b>${sp.length?Math.round(sp.filter(x=>x.pass).length*100/sp.length)+"%":"—"}</b></div><div class="${sp.filter(x=>!x.pass).length?"bad":""}"><span>Need support</span><b>${sp.filter(x=>!x.pass).length}</b></div></div>`;};
const panel=(t,h,cls="")=>`<section class="card pv-ch ${cls}"><h3 class="pv-h">${esc(t)}</h3>${h}</section>`;
const fmtP=v=>v==null?"—":v+"%";
PAGES.pana={name:"Performance analytics",icon:"chart",mod:"core",title:"Student performance",sub:"Results by school, class, subject or student, from the marks entered. Move over a chart to see the numbers.",
  view(){if(!isHead())return note("Principal only","This page is for the principal and the director.","red");
    if(!window.VZ)return note("Charts missing","The chart kit didn't load. Reload the page.","red");
    const years=[curYear(),...new Set([...STUDENTS,...(typeof ALUMNI!=="undefined"?ALUMNI:[])].flatMap(s=>(s.hist||[]).filter(h=>h.marks).map(h=>h.y)))].filter((v,i,a)=>a.indexOf(v)===i);
    const y=years.includes(S.ui.paY)?S.ui.paY:years[0],v=["all","cls","sub","cmp","stu"].includes(S.ui.paV)?S.ui.paV:"all";
    let R=rowsFor(y);const bdf=["CBSE","State board"].includes(S.ui.paB)?S.ui.paB:"",exf=S.ui.paE||"";
    if(bdf)R=R.filter(r=>(boardOf(r.cls)==="CBSE"?"CBSE":"State board")===bdf);if(exf)R=R.filter(r=>r.ex===exf);
    const clsAll=[...new Set(R.map(r=>r.cls))].sort(byNum),grades=[...new Set(clsAll.map(c=>c.split("-")[0]))].sort(byNum);
    const g=grades.includes(S.ui.paG)?S.ui.paG:"",secs=clsAll.filter(c=>!g||c.split("-")[0]===g);
    const sec=secs.includes(S.ui.paC)?S.ui.paC:"";const subsAll=[...new Set(R.map(r=>r.sub))].sort();const sub=subsAll.includes(S.ui.paU)?S.ui.paU:"";
    const tabsH=`<div class="seg ad-seg pv-vt" role="group" aria-label="View">${[["all","Whole school"],["cls","One class"],["sub","One subject"],["cmp","Compare classes"],["stu","One student"]].map(([k,l])=>`<button class="segbtn${v===k?" on":""}" data-ui="paV:${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
    const F=`<div class="pv-filt pv-af">
      <div class="field"><label for="pa-y">Academic year</label><select id="pa-y" data-set="paY">${opts(years,y)}</select></div>
      <div class="field"><label for="pa-b">Board</label><select id="pa-b" data-set="paB">${opts([["","Both boards"],["CBSE","CBSE"],["State board","State board"]],bdf)}</select></div>
      <div class="field"><label for="pa-e">Exam</label><select id="pa-e" data-set="paE">${opts([["","All exams"],...(EXAMS||[]).map(e=>[e.id,e.name])],exf)}</select></div>
      ${v!=="stu"?`<div class="field"><label for="pa-g">Class</label><select id="pa-g" data-set="paG">${opts([["","All classes"],...grades.map(x=>[x,x==="UKG"?"UKG":"Class "+x])],g)}</select></div>
      <div class="field"><label for="pa-c">Section</label><select id="pa-c" data-set="paC">${opts([["","All sections"],...secs.map(c=>[c,c])],sec)}</select></div>
      <div class="field"><label for="pa-u">Subject</label><select id="pa-u" data-set="paU">${opts([["","All subjects"],...subsAll.map(s=>[s,s])],sub)}</select></div>`:""}</div>`;
    if(!R.length)return tabsH+F+note("No marks for these filters","Choose another year, board or exam. Marks appear here as teachers enter them.","blue");
    let Rf=R.filter(r=>(!g||r.cls.split("-")[0]===g)&&(!sec||r.cls===sec)&&(!sub||r.sub===sub));
    let out="";
    if(v==="all"){const bc=grp(Rf,r=>r.cls),bs=grp(Rf,r=>r.sub);
      out=kpis(Rf)+`<div class="pv-grid">${panel("Students by marks band",VZ.donut(bands(studentPcts(Rf).map(x=>x.avg)),{label:"Students by band",center:studentPcts(Rf).length,sub:"students"}))}
        ${panel("Average by exam",VZ.line(trend(Rf),{label:"Average by exam",fmt:fmtP,min:0,max:100,kLabel:"Exam",vLabel:"Average"}))}
        ${panel("Class-wise average",VZ.bars([...bc.keys()].sort(byNum).map(c=>({k:c,v:avg(bc.get(c).map(r=>r.pct)),bad:avg(bc.get(c).map(r=>r.pct))<50})),{label:"Average by class",fmt:fmtP,labels:"max",kLabel:"Class",vLabel:"Average"}),"wide")}
        ${panel("Subject-wise average",VZ.hbars([...bs.keys()].map(s=>({k:s,v:avg(bs.get(s).map(r=>r.pct)),bad:avg(bs.get(s).map(r=>r.pct))<50,max:100})).sort((a,b)=>b.v-a.v),{label:"Average by subject",fmt:fmtP,max:100,kLabel:"Subject",vLabel:"Average"}))}
        ${panel("Students needing support",(()=>{const L=studentPcts(Rf).filter(x=>!x.pass).sort((a,b)=>a.avg-b.avg).slice(0,12);return L.length?table(["Student","Class","#Average"],L.map(x=>`<tr><td><button class="linkbtn" data-act="pvStu" data-id="${x.sid}">${esc(x.name)}</button></td><td>${esc(x.cls)}</td><td class="num pv-bad">${x.avg}%</td></tr>`),360):`<p class="sub">Every student passed every subject.</p>`;})())}</div>`;}
    if(v==="cls"){const c=sec||secs[0];const Rc=R.filter(r=>r.cls===c&&(!sub||r.sub===sub)),bs=grp(Rc,r=>r.sub),sp=studentPcts(Rc).sort((a,b)=>b.avg-a.avg);
      out=`<p class="pv-ctx">Showing <b>${esc(cl(c))}</b>${sec?"":" · choose a section above to change"}</p>`+kpis(Rc)+`<div class="pv-grid">
        ${panel("Average of each subject",VZ.bars([...bs.keys()].sort().map(s=>({k:s,v:avg(bs.get(s).map(r=>r.pct)),bad:avg(bs.get(s).map(r=>r.pct))<50})),{label:"Subject averages for "+c,fmt:fmtP,labels:"all",kLabel:"Subject",vLabel:"Average"}),"wide")}
        ${panel("Students by marks band",VZ.donut(bands(sp.map(x=>x.avg)),{label:"Bands",center:sp.length,sub:"students"}))}
        ${panel("Average by exam",VZ.line(trend(Rc),{label:"Trend",fmt:fmtP,min:0,max:100,kLabel:"Exam",vLabel:"Average"}))}
        ${panel("Students, best first",table(["#","Student","#Average",""],sp.map((x,i)=>`<tr><td class="num">${i+1}</td><td><button class="linkbtn" data-act="pvStu" data-id="${x.sid}">${esc(x.name)}</button></td><td class="num${x.pass?"":" pv-bad"}">${x.avg}%</td><td>${x.pass?"":pill("Needs support","bad")}</td></tr>`),360),"wide")}</div>`;}
    if(v==="sub"){const s=sub||subsAll[0];const Rs=R.filter(r=>r.sub===s&&(!g||r.cls.split("-")[0]===g)),bc=grp(Rs,r=>r.cls),sp=studentPcts(Rs).sort((a,b)=>b.avg-a.avg);
      const others=grp(R.filter(r=>!g||r.cls.split("-")[0]===g),r=>r.sub);
      out=`<p class="pv-ctx">Showing <b>${esc(s)}</b>${sub?"":" · choose a subject above to change"}</p>`+kpis(Rs)+`<div class="pv-grid">
        ${panel(s+" in each class",VZ.bars([...bc.keys()].sort(byNum).map(c=>({k:c,v:avg(bc.get(c).map(r=>r.pct)),bad:avg(bc.get(c).map(r=>r.pct))<50})),{label:s+" by class",fmt:fmtP,labels:"all",kLabel:"Class",vLabel:"Average"}),"wide")}
        ${panel("Compared with other subjects",VZ.hbars([...others.keys()].map(k=>({k,v:avg(others.get(k).map(r=>r.pct)),hi:k===s,max:100,bad:k===s})).sort((a,b)=>b.v-a.v),{label:"All subjects",fmt:fmtP,max:100,kLabel:"Subject",vLabel:"Average"}))}
        ${panel("Students by marks band",VZ.donut(bands(sp.map(x=>x.avg)),{label:"Bands",center:sp.length,sub:"students"}))}
        ${panel("Average by exam",VZ.line(trend(Rs),{label:"Trend",fmt:fmtP,min:0,max:100,kLabel:"Exam",vLabel:"Average"}))}
        ${panel("Top 10 in "+s,table(["#","Student","Class","#Average"],sp.slice(0,10).map((x,i)=>`<tr><td class="num">${i+1}</td><td><button class="linkbtn" data-act="pvStu" data-id="${x.sid}">${esc(x.name)}</button></td><td>${esc(x.cls)}</td><td class="num">${x.avg}%</td></tr>`),360))}</div>`;}
    if(v==="cmp"){const pick=(S.ui.paCmp||[]).filter(c=>clsAll.includes(c));const chosen=pick.length?pick:(secs.length>1?secs:clsAll).slice(0,6);
      const Rm=R.filter(r=>chosen.includes(r.cls)&&(!sub||r.sub===sub)),bc=grp(Rm,r=>r.cls),subs=[...new Set(Rm.map(r=>r.sub))].sort();
      out=`<div class="pv-cmp"><span class="flabel">Classes to compare</span><div class="pv-chips">${clsAll.map(c=>`<button type="button" class="pv-chip${chosen.includes(c)?" on":""}" data-act="pvCmp" data-c="${c}" aria-pressed="${chosen.includes(c)}">${esc(c)}</button>`).join("")}</div></div>
        <div class="pv-grid">${panel("Overall average",VZ.bars(chosen.filter(c=>bc.has(c)).map(c=>({k:c,v:avg(bc.get(c).map(r=>r.pct)),bad:avg(bc.get(c).map(r=>r.pct))<50})),{label:"Average by class",fmt:fmtP,labels:"all",kLabel:"Class",vLabel:"Average"}))}
        ${panel("Pass rate",VZ.hbars(chosen.filter(c=>bc.has(c)).map(c=>{const sp=studentPcts(bc.get(c));const p=sp.length?Math.round(sp.filter(x=>x.pass).length*100/sp.length):0;return {k:c,v:p,max:100,bad:p<80};}),{label:"Pass rate",fmt:v=>v+"%",max:100,kLabel:"Class",vLabel:"Passed every subject"}))}
        ${panel("Subject by subject",table(["Subject",...chosen.filter(c=>bc.has(c))],subs.map(s=>{const vals=chosen.filter(c=>bc.has(c)).map(c=>avg(bc.get(c).filter(r=>r.sub===s).map(r=>r.pct)));const best=Math.max(...vals.filter(x=>x!=null));
          return `<tr><td><b>${esc(s)}</b></td>${vals.map(x=>`<td class="num${x===best?" pv-best":x!=null&&x<50?" pv-bad":""}">${fmtP(x)}</td>`).join("")}</tr>`;}),420),"wide")}</div>`;}
    if(v==="stu"){const q=nrm(S.ui.paQ),all=studentPcts(R);const hits=q?all.filter(x=>nrm(x.name+" "+x.sid).includes(q)).slice(0,30):[];
      const sid=all.some(x=>x.sid===S.ui.paSid)?S.ui.paSid:"";
      const finder=`<div class="pv-filt"><div class="field pv-q"><label for="pa-q">Find a student</label><input id="pa-q" type="search" value="${esc(S.ui.paQ||"")}" data-set="paQ" placeholder="Name or admission number" autocomplete="off"></div></div>
        ${q?(hits.length?`<div class="pv-chips">${hits.map(x=>`<button type="button" class="pv-chip${x.sid===sid?" on":""}" data-act="pvStu" data-id="${x.sid}">${esc(x.name)} · ${esc(x.cls)}</button>`).join("")}</div>`:`<p class="sub">No student matches.</p>`):""}`;
      /* or pick a class and click a student (no need to know the name) */
      const sc=[...new Set(all.map(x=>x.cls))].sort(byNum),pc=sc.includes(S.ui.paSC)?S.ui.paSC:(all.find(x=>x.sid===sid)||{}).cls||"";
      const picker=q?"":`<div class="pv-filt"><div class="field"><label for="pa-sc">Or pick a class</label><select id="pa-sc" data-set="paSC">${opts([["","Choose a class"],...sc.map(c=>[c,"Class "+c])],pc)}</select></div></div>
        ${pc?`<div class="pv-chips">${all.filter(x=>x.cls===pc).sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<button type="button" class="pv-chip${x.sid===sid?" on":""}${x.pass?"":" bad"}" data-act="pvStu" data-id="${x.sid}">${esc(x.name)} · ${x.avg}%</button>`).join("")}</div>`:""}`;
      const finder2=finder+picker;
      if(!sid)out=finder2+note("Choose a student","Search by name, or pick a class and click a student. You can also open a student from the other views.","blue");
      else{const Ru=R.filter(r=>r.sid===sid),me2=all.find(x=>x.sid===sid),st=sById(sid)||{name:me2.name,cls:me2.cls},mates=all.filter(x=>x.cls===me2.cls).sort((a,b)=>b.avg-a.avg),rank=mates.findIndex(x=>x.sid===sid)+1;
        const bs=grp(Ru,r=>r.sub),ex=exOrder().filter(id=>Ru.some(r=>r.ex===id)),subs=[...bs.keys()].sort();
        out=finder2+`<div class="pv-stu"><div><h3>${esc(me2.name)}</h3><span class="sub">${esc(sid)} · ${esc(cl(me2.cls))}</span></div></div>
          <div class="pv-kpis"><div><span>Average</span><b>${me2.avg}%</b></div><div><span>Rank in class</span><b>${rank} of ${mates.length}</b></div><div><span>Attendance</span><b>${st.att!=null?st.att+"%":"—"}</b></div><div class="${me2.pass?"":"bad"}"><span>Result</span><b>${me2.pass?"Passed all":"Needs support"}</b></div></div>
          <div class="pv-grid">${panel("Average by exam",VZ.line(trend(Ru),{label:"Trend",fmt:fmtP,min:0,max:100,kLabel:"Exam",vLabel:"Average"}))}
          ${panel("Subjects by marks band",VZ.donut(bands(subs.map(s=>avg(bs.get(s).map(r=>r.pct)))),{label:"Subjects by band",center:subs.length,sub:"subjects"}))}
          ${panel("Subject averages",VZ.hbars(subs.map(s=>({k:s,v:avg(bs.get(s).map(r=>r.pct)),max:100,bad:avg(bs.get(s).map(r=>r.pct))<PASS})),{label:"Subjects",fmt:fmtP,max:100,kLabel:"Subject",vLabel:"Average"}))}
          ${panel("Marks in every exam (%)",table(["Exam",...subs],ex.map(id=>`<tr><td><b>${esc((EXAMS.find(e=>e.id===id)||{}).name||id)}</b></td>${subs.map(s=>{const r=Ru.find(x=>x.ex===id&&x.sub===s);return `<td class="num${r&&r.pct<PASS?" pv-bad":""}">${r?Math.round(r.pct)+"%":"—"}</td>`;}).join("")}</tr>`),420),"wide")}</div>`;}}
    return `<div class="pv-ana">${tabsH}${F}${out}</div>`;}};
ACT.pvStu=d=>{S.ui.paV="stu";S.ui.paSid=d.id;render(true);};
ACT.pvCmp=d=>{const all=S.ui.paCmp&&S.ui.paCmp.length?S.ui.paCmp:[];const L=all.length?all.slice():[];const i=L.indexOf(d.c);if(i>=0)L.splice(i,1);else L.push(d.c);S.ui.paCmp=L;render(true);};
if(typeof READ_ACTS!=="undefined")["pvStu","pvCmp"].forEach(a=>READ_ACTS.add(a));

/* ======================================================================
   menus
   ====================================================================== */
const ins=(menu,grpRe,after,ids)=>{const g=menu.find(([n])=>grpRe.test(n))||menu[0];ids.slice().reverse().forEach(id=>{if(!g[1].includes(id)){const i=g[1].indexOf(after);g[1].splice(i<0?g[1].length:i+1,0,id);}});};
if(MENUS.principal){ins(MENUS.principal,/^Command/,"dash",["pmon"]);ins(MENUS.principal,/^Command/,"approvals",["pana"]);ins(MENUS.principal,/^Communicate/,"circulars",["pmeet","preq"]);}
if(MENUS.director){ins(MENUS.director,/./,MENUS.director[0][1][0],["pmon","pana"]);}
if(OFFICE_ROLES.hr){const g=OFFICE_ROLES.hr.menu[0][1];const i=g.indexOf("hqp");if(!g.includes("hreq"))g.splice(i<0?g.length:i+1,0,"hreq");}
short("pmon","Monitor");short("pana","Analytics");short("pmeet","Meetings");short("preq","Requests");short("hreq","Requests");
/* the menu badge: HR sees new requests */
if(typeof badge==="function"){const ob=badge;badge=function(id){if(id==="hreq"&&RK()==="hr"){const n=DATAREQ.filter(r=>r.status==="sent").length;return n?`<span class="cnt">${n}</span>`:"";}
  if(id==="preq"&&isP()){const n=DATAREQ.filter(r=>r.status==="submitted").length;return n?`<span class="cnt">${n}</span>`:"";}return ob(id);};}
})();

/* v60b (17 Dec): screens the user removed from the principal portal. Other logins keep them. */
(function(){
const OFF=["acsec","promo","tassess","library","glog","gate","settings","messages","reports"];
if(MENUS.principal)MENUS.principal=MENUS.principal.map(([g,ids])=>[g,ids.filter(id=>!OFF.includes(id))]).filter(([,ids])=>ids.length);
/* an old link or the search box leads to the home page instead */
OFF.forEach(id=>{const P=PAGES[id];if(!P)return;const v=P.view;P.view=function(){if(S.role==="principal"&&!(id==="tassess"&&S.user&&S.user.ct)){/* a principal who holds a class keeps its assessment record */S.page="dash";return PAGES.dash.view.apply(PAGES.dash,arguments);}return v.apply(this,arguments);};});
})();
