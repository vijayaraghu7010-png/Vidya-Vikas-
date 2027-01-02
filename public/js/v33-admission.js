/* v33 · Reception (was "Front office")
   Every new student is added here: student details, documents (Aadhaar, birth certificate, and the 10th mark sheet
   for Classes 11 and 12) and the fee structure. The other front-office screens are removed from this login.
   The documents can be downloaded from the student's details by the P.E.T, the principal and the office. */
(function(){
const page=h=>`<div class="ec-page ad-page sp-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const AC=()=>["front","principal"].includes(roleKey())||(S.role==="teacher"&&!!((S.user||{}).duties||{}).adm);
/* student records (details and documents) are kept by HR; Reception only admits */
const ED=()=>["hr","principal"].includes(roleKey());
/* the fee structure is set by the accountant (and the principal); Reception only sees it */
const FE=()=>["accounts","principal"].includes(roleKey());
const n0=v=>{const x=Math.round(+v);return isFinite(x)&&x>=0?x:0;};
const nrm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

OFFICE_ROLES.front={t:"Reception",menu:[["Reception",["acnew","acfees"]]]};
/* early leave used to stop at the front office: now the class teacher, then the principal */
EARLY_STEPS[2]=["Principal","releases"];

/* register lists (Tamil Nadu) */
const COMMUNITIES=["OC","BC","BCM","MBC","DNC","SC","SCA","ST"];
const RELIGIONS=["Hindu","Christian","Muslim","Jain","Sikh","Buddhist","Other"];
const LANGS=["Tamil","Telugu","Kannada","Malayalam","Hindi","Urdu","English","Marathi","Gujarati","Bengali","Other"];
window.REG_LISTS={COMMUNITIES,RELIGIONS,LANGS};
/* ---------- documents ---------- */
const DOCS=[["aadhaar","Aadhaar card"],["birth","Birth certificate"],["mark10","10th mark sheet"],["tc","Transfer certificate (old school)"],["photo","Photo"]];
const DOC_NAME=Object.fromEntries(DOCS);
/* Classes 11 and 12 also need the 10th mark sheet */
const needDocs=c=>SENIOR(c)?["aadhaar","birth","mark10"]:["aadhaar","birth"];
const docsOk=s=>needDocs(s.cls).every(k=>(s.docs||{})[k]);
const missing=s=>needDocs(s.cls).filter(k=>!(s.docs||{})[k]);
function studentDocsHTML(s,{edit}={}){
  const d=s.docs||{},keys=[...needDocs(s.cls),...["tc","photo"].filter(k=>d[k]||edit)];
  return `<h3 class="pet-h">Documents</h3><div class="ec-mlist ac-docs">${keys.map(k=>{const f=d[k],req=needDocs(s.cls).includes(k);
    return `<div class="ec-mrow"><div><b>${DOC_NAME[k]}${req?"":" <span class='sub'>(optional)</span>"}</b><span>${f?esc(f.name)+(f.at?" · "+esc(f.at):""):req?"<span style='color:var(--red)'>Not uploaded</span>":"Not uploaded"}</span></div>
      <div class="pet-acts">${f?`<a class="btn sm" href="/api/file/${esc(f.id)}" download>Download</a>`:""}${edit?`<label class="btn sm${f?"":" primary"}">${f?"Replace":"Upload"}<input type="file" class="vh" accept="image/*,application/pdf" data-chg="acDocUp" data-id="${s.id}" data-k="${k}"></label>`:""}</div></div>`;}).join("")}</div>`;
}
window.studentDocsHTML=studentDocsHTML;
ACT.acDocUp=async(d,el)=>{const f=el.files&&el.files[0],s=sById(d.id);if(!f||!s)return;toast("Uploading…");
  try{const r=await uploadFile(f);s.docs=Object.assign({},s.docs||{},{[d.k]:{id:r.id,name:r.name,at:isoShort(todayISO)}});audit(`Uploaded ${DOC_NAME[d.k]} for ${s.id} ${s.name}`,"Staff only");toast(DOC_NAME[d.k]+" saved");save();}
  catch(e){toast(e.message);}};
/* the student's details (principal and office drawer) show the documents too */
{const old=profileHTML;profileHTML=function(id){const h=old(id),s=sById(id);if(!s||tab("ptab","profile")!=="profile"||S.role==="student")return h;return h.replace(/(<div class="rows">[\s\S]*?<\/div>\s*<\/div>)/,"$1"+studentDocsHTML(s,{edit:ED()}));};}

/* ---------- fee structure: kept in FEE_PLAN, used by every fee screen ---------- */
const LV=[["pre","UKG and LKG"],["primary","Classes 1 to 5"],["middle","Classes 6 to 8"],["secondary","Classes 9 to 12"]];
function applyPlan(){
  const P=FEE_PLAN;if(!P||!P.levels)return;
  Object.keys(P.levels).forEach(k=>{if(FEE_STRUCT[k])Object.assign(FEE_STRUCT[k],P.levels[k]);});
  if(P.board)Object.assign(BOARD_FEE,P.board);
}
{const old=deriveAll;deriveAll=function(){old();applyPlan();};}
applyPlan();
const curTerm=()=>(TERMS.find(t=>!t.past)||TERMS[TERMS.length-1]).id;
billsOf=function(st){
  const P=FEE_PLAN&&FEE_PLAN.levels?FEE_PLAN:{levels:FEE_STRUCT,board:BOARD_FEE,transport:TRANSPORT_TERM,sibling:SIBLING_DISCOUNT*100};
  const fs=P.levels[LEVEL(st.cls)]||FEE_STRUCT[LEVEL(st.cls)],out=[];
  const from=Math.max(0,TERMS.findIndex(t=>t.id===st.fromTerm));
  TERMS.forEach((t,i)=>{
    if(i<from)return;
    const tu=st.rte?0:fs.tuition+((P.board||{})[BOARDS[st.cls]]||0);
    out.push({term:t.id,item:"Tuition",amount:tu});
    if(!st.rte&&isYoungerSibling(st))out.push({term:t.id,item:"Sibling discount",amount:-Math.round(tu*(+P.sibling||0)/100)});
    if(st.route)out.push({term:t.id,item:"Transport",amount:st.rte?0:+P.transport||0});
    if(st.hostel)out.push({term:t.id,item:"Hostel",amount:+P.hostel||0});
    if(i===from&&!st.rte){out.push({term:t.id,item:"Books",amount:fs.books});out.push({term:t.id,item:"Activity",amount:fs.activity});}
    if(i===from&&!st.rte&&st.admFee)out.push({term:t.id,item:"Admission fee",amount:+st.admFee});
    if(t.id==="T3"&&CONCESSIONS[st.id])out.push({term:t.id,item:"Concession",amount:-CONCESSIONS[st.id].amount});
  });
  return out.filter(b=>b.amount!==0);
};
const yearFee=(lv,board,bus)=>{const P=FEE_PLAN,f=P.levels[lv];return f.tuition*TERMS.length+(P.board[board]||0)*TERMS.length+f.books+f.activity+(bus?(+P.transport||0)*TERMS.length:0);};
PAGES.acfees={name:"Fee structure",icon:"money",mod:"core",title:"Fee structure",sub:"Fees for each group of classes. Every fee screen and every bill uses these amounts.",
  view(){
    if(!FE())return feeSheet();
    const P=FEE_PLAN,ro=false;
    const inp=(name,v,label)=>`<input class="sp-num" type="number" min="0" step="50" name="${name}" value="${v}" aria-label="${esc(label)}"${ro?" disabled":""}>`;
    return page(`<form data-form="acFeeSave">${table(["Classes","#Tuition each term","#Books (once a year)","#Activity (once a year)","#Year · State Board","#Year · CBSE"],LV.map(([k,l])=>{const f=P.levels[k];return `<tr><td><b>${l}</b></td><td class="num">${inp("t_"+k,f.tuition,l+" tuition")}</td><td class="num">${inp("b_"+k,f.books,l+" books")}</td><td class="num">${inp("a_"+k,f.activity,l+" activity")}</td><td class="num">${inr(yearFee(k,"Matric"))}</td><td class="num">${inr(yearFee(k,"CBSE"))}</td></tr>`;}),760)}
      <div class="formgrid ac-feeg">
        <div class="field"><label for="fp-c">CBSE extra tuition each term (₹)</label>${inp("cbse",P.board.CBSE,"CBSE extra").replace("<input","<input id=\"fp-c\"")}</div>
        <div class="field"><label for="fp-m">State Board extra each term (₹)</label>${inp("matric",P.board.Matric,"State Board extra").replace("<input","<input id=\"fp-m\"")}</div>
        <div class="field"><label for="fp-t">School bus each term (₹)</label>${inp("transport",P.transport,"Transport").replace("<input","<input id=\"fp-t\"")}</div>
        <div class="field"><label for="fp-h">Hostel each term (₹, hostel students)</label>${inp("hostel",+P.hostel||0,"Hostel").replace("<input","<input id=\"fp-h\"")}</div>
        <div class="field"><label for="fp-s">Sibling discount on tuition (%)</label><input id="fp-s" class="sp-num" type="number" min="0" max="50" step="1" name="sibling" value="${P.sibling}"${ro?" disabled":""}></div>
        <div class="field"><label for="fp-a">Admission fee, new students (₹, once)</label>${inp("admission",P.admission,"Admission fee").replace("<input","<input id=\"fp-a\"")}</div>
      </div>${ro?"":`<div class="row"><button class="btn primary">Save fee structure</button></div>`}</form>
      ${note("Who pays what",`Year = tuition for ${TERMS.length} terms + books + activity, without the bus. Students on RTE seats pay nothing. A brother or sister who joined later gets the sibling discount. A student who joins mid-year pays from the term they join, plus the admission fee.${P.at?" Last changed "+esc(P.at)+(P.by?" by "+esc(P.by):"")+".":""}`,"teal")}
      ${note("Changes apply to every bill","Changing an amount changes the bills of every student in that group for this year, including terms already billed. The principal and the accountant get an email.","amber")}`);
  }};
FORM.acFeeSave=d=>{if(!FE())return;const P=FEE_PLAN;
  LV.forEach(([k])=>{P.levels[k]={tuition:n0(d["t_"+k]),books:n0(d["b_"+k]),activity:n0(d["a_"+k])};});
  P.board={CBSE:n0(d.cbse),Matric:n0(d.matric)};P.transport=n0(d.transport);P.hostel=n0(d.hostel);P.sibling=Math.min(50,n0(d.sibling));P.admission=n0(d.admission);
  P.by=S.user.n;const t=new Date();P.at=t.getDate()+" "+MONTHS[t.getMonth()]+" "+now();
  applyPlan();audit("Changed the fee structure","Staff only");toast("Fee structure saved");save();};

/* Reception's view: one clean sheet of every fee, ready to show parents or print */
function feeSheet(){
  const P=FEE_PLAN,T=TERMS.length,yr=(()=>{const d=new Date(DEMO_NOW||Date.now()),y=d.getFullYear()-(d.getMonth()<5?1:0);return y+"–"+String(y+1).slice(2);})();
  const row=([k,l])=>{const f=P.levels[k];return `<tr><td><b>${l}</b></td><td class="num">${inr(f.tuition)}</td><td class="num">${inr(f.books)}</td><td class="num">${inr(f.activity)}</td><td class="num"><b>${inr(yearFee(k,"Matric",false))}</b></td><td class="num"><b>${inr(yearFee(k,"CBSE",false))}</b></td></tr>`;};
  return `<div class="fee-sheet-wrap"><div class="fee-tools no-print"><span class="sub">${P.at?"Last changed "+esc(P.at)+(P.by?" by "+esc(P.by):""):"Set by the accountant"}</span><button class="btn" type="button" onclick="vvPrintSel('.fee-sheet')">Print</button></div>
  <article class="fee-sheet nostack">
    <header><div><b>Vidyaa Vikas</b><span>Fee structure · ${yr}</span></div><small>All amounts in rupees</small></header>
    <h3>School fees</h3>
    <table class="fs-t fs-main"><thead><tr><th>Classes</th><th class="num">Tuition<br><small>each term</small></th><th class="num">Books<br><small>once a year</small></th><th class="num">Activity<br><small>once a year</small></th><th class="num">Full year<br><small>State Board</small></th><th class="num">Full year<br><small>CBSE</small></th></tr></thead>
      <tbody>${LV.map(row).join("")}</tbody></table>
    <div class="fs-mob">${LV.map(([k,l])=>{const f=P.levels[k];return `<div class="fs-card"><b>${l}</b><div><span>Tuition, each term</span><span>${inr(f.tuition)}</span></div><div><span>Books, once a year</span><span>${inr(f.books)}</span></div><div><span>Activity, once a year</span><span>${inr(f.activity)}</span></div><div class="tot"><span>Full year · State Board</span><span>${inr(yearFee(k,"Matric",false))}</span></div><div class="tot"><span>Full year · CBSE</span><span>${inr(yearFee(k,"CBSE",false))}</span></div></div>`;}).join("")}</div>
    <p class="fs-note">Full year = tuition for ${T} terms + books + activity${(P.board.CBSE||P.board.Matric)?" + the board fee for "+T+" terms":""}. School bus is extra.</p>
    <h3>Other charges</h3>
    <table class="fs-t fs-2"><tbody>
      <tr><td>Admission fee (new students, once)</td><td class="num"><b>${inr(+P.admission||0)}</b></td></tr>
      <tr><td>School bus, each term</td><td class="num"><b>${inr(+P.transport||0)}</b> <small>(${inr((+P.transport||0)*T)} a year)</small></td></tr>
      <tr><td>Hostel, each term (hostel students only)</td><td class="num"><b>${inr(+P.hostel||0)}</b> <small>(${inr((+P.hostel||0)*T)} a year)</small></td></tr>
      <tr><td>CBSE board fee, each term</td><td class="num"><b>${inr(+P.board.CBSE||0)}</b></td></tr>
      <tr><td>State Board fee, each term</td><td class="num"><b>${inr(+P.board.Matric||0)}</b></td></tr>
      <tr><td>Brother or sister discount on tuition</td><td class="num"><b>${+P.sibling||0}%</b></td></tr>
    </tbody></table>
    <h3>Terms</h3>
    <table class="fs-t fs-2"><tbody>${TERMS.map(t=>`<tr><td>${esc(t.name)} <small>${esc(t.window||"")}</small></td><td class="num">Due ${esc(t.due||"")}</td></tr>`).join("")}</tbody></table>
    <footer>Students on RTE seats pay no fees. A student who joins mid-year pays from the term they join. For any change, please contact the accounts office.</footer>
  </article></div>`;
}

/* ---------- new admission ---------- */
const BLOODS=["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const isoToDob=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||"");return m?m[3]+"-"+m[2]+"-"+m[1]:"";};
const dobToIso=v=>{const m=/^(\d{2})-(\d{2})-(\d{4})$/.exec(v||"");return m?m[3]+"-"+m[2]+"-"+m[1]:"";};
/* Class 11 and 12: the group (department). The list follows the board of the chosen class; hidden for other classes. */
function groupField(c,cur){
  const all=["Matric","CBSE"].map(b=>`<optgroup label="${b==="CBSE"?"CBSE":"State Board"}" data-board="${b}">${GROUPS[b].map(([k,n,sub])=>`<option value="${k}" data-subs="${esc(sub)}"${k===cur?" selected":""}>${esc(n)}</option>`).join("")}</optgroup>`).join("");
  return `<div class="field full ac-group" data-grp${SENIOR(c)?"":" hidden"}><label for="ac-group">Group (department) for Class 11 and 12</label>
    <select id="ac-group" name="group"><option value="">Choose the group</option>${all}</select><small class="ac-group-subs" aria-live="polite"></small></div>`;
}
function syncGroup(root){
  const box=root&&root.querySelector("[data-grp]"),cs=root&&root.querySelector('[name="cls"]');if(!box||!cs)return;
  const c=typeof effCls==="function"?effCls(cs.value):cs.value,on=SENIOR(c),b=boardOf(c)==="CBSE"?"CBSE":"Matric",sel=box.querySelector("select");
  box.hidden=!on;sel.required=on;sel.disabled=!on;
  sel.querySelectorAll("optgroup").forEach(g=>{const ok=g.dataset.board===b;g.hidden=!ok;g.disabled=!ok;});
  const o=sel.selectedOptions[0];if(o&&o.value&&o.parentElement.dataset.board!==b)sel.value="";
  const so=sel.selectedOptions[0];box.querySelector(".ac-group-subs").textContent=on?(so&&so.value?"Subjects: "+so.dataset.subs+" · with "+GROUP_LANG[b]:"Choose one of the "+(b==="CBSE"?"CBSE":"State Board")+" groups."):"";
}
document.addEventListener("change",e=>{if(e.target&&(e.target.name==="cls"||e.target.name==="group")&&e.target.closest("form"))syncGroup(e.target.closest("form"));});
new MutationObserver(()=>document.querySelectorAll("form [data-grp]").forEach(b=>{if(!b.dataset.synced){b.dataset.synced=1;syncGroup(b.closest("form"));}})).observe(document.documentElement,{childList:true,subtree:true});
function stuFields(s,{isNew}){
  const c=s.cls||tab("acCls",CLASSES[0]);
  const F=(id,label,v,extra="",full)=>`<div class="field${full?" full":""}"><label for="ac-${id}">${label}</label><input id="ac-${id}" name="${id}" value="${esc(v==null?"":v)}"${extra}></div>`;
  return `<div class="field full ad-sec-h"><b>Student</b></div>
    ${F("name","Full name",s.name," required maxlength='80'")}
    <div class="field"><label for="ac-gender">Gender</label><select id="ac-gender" name="gender">${opts([["M","Boy"],["F","Girl"]],s.gender||"M")}</select></div>
    ${F("dob","Date of birth",dobToIso(s.dob)," type='date' required")}
    <div class="field"><label for="ac-cls">Class</label><select id="ac-cls" name="cls"${isNew?` data-chg="acClsPick"`:""}>${opts([...(isNew&&typeof ruleOptions==="function"?ruleOptions():[]),...CLASSES.map(x=>[x,cl(x)+" · "+(boardOf(x)==="CBSE"?"CBSE":"State Board")])],c)}</select></div>
    ${groupField(c,s.group)}
    <div class="field"><label for="ac-blood">Blood group</label><select id="ac-blood" name="blood">${opts([["","Not known"],...BLOODS],s.blood&&s.blood!=="—"?s.blood:"")}</select></div>
    ${/^X/i.test(s.aadhaar||"")?F("aadhaar","Aadhaar number","",` inputmode='numeric' maxlength='14' placeholder='On file: ${esc(s.aadhaar)} · type 12 digits to replace'`):F("aadhaar","Aadhaar number",s.aadhaar&&!/^not/i.test(s.aadhaar)?s.aadhaar:""," inputmode='numeric' maxlength='14' placeholder='12 digits'")}
    ${F("prevSchool","Previous school",s.prevSchool)}
    ${F("prevMarks","Marks in the previous class",s.prevMarks," type='number' min='0' max='2000' inputmode='numeric' placeholder='Total, e.g. 432'")}
    ${F("prevMax","Out of",s.prevMax||500," type='number' min='1' max='2000' inputmode='numeric'")}
    <div class="field"><span class="flabel">Seat</span><label class="ec-opt ec-opt-in"><input type="checkbox" name="rte"${s.rte?" checked":""}><span><b>RTE seat</b><small>no fees</small></span></label></div>
    <div class="field full ad-sec-h"><b>For the school register</b></div>
    ${F("emis","EMIS number",s.emis," inputmode='numeric' maxlength='20' placeholder='Tamil Nadu EMIS ID'")}
    <div class="field"><label for="ac-community">Community</label><select id="ac-community" name="community">${opts([["","Choose"],...COMMUNITIES.map(x=>[x,x])],s.community||"")}</select></div>
    ${F("caste","Caste",s.caste," maxlength='60'")}
    <div class="field"><label for="ac-religion">Religion</label><select id="ac-religion" name="religion">${opts([["","Choose"],...RELIGIONS.map(x=>[x,x])],s.religion||"")}</select></div>
    <div class="field"><label for="ac-lang">Mother tongue</label><select id="ac-lang" name="lang">${opts([["","Choose"],...LANGS.map(x=>[x,x])],s.lang||"")}</select></div>
    ${F("idm1","Identification mark 1",s.idm1," maxlength='80' placeholder='e.g. A mole on the right cheek'","")}
    ${F("idm2","Identification mark 2",s.idm2," maxlength='80'")}
    <div class="field full ad-sec-h"><b>Parents</b></div>
    ${F("father","Father's name",s.father&&s.father!=="—"?s.father:"")}${F("mother","Mother's name",s.mother&&s.mother!=="—"?s.mother:"")}
    ${F("fQual","Father's qualification",s.fQual," maxlength='60' placeholder='e.g. B.Com'")}${F("fJob","Father's occupation",s.fJob," maxlength='60'")}
    ${F("mQual","Mother's qualification",s.mQual," maxlength='60'")}${F("mJob","Mother's occupation",s.mJob," maxlength='60'")}
    ${F("phone","Parent's phone",s.phone," inputmode='tel' required placeholder='+91'")}${F("phone2","Other phone",s.phone2&&s.phone2!==s.phone?s.phone2:""," inputmode='tel'")}
    ${F("email","Parent's email",s.email," type='email'")}${F("addr","Home address",s.addr,"",true)}
    <div class="field full ad-sec-h"><b>Hostel</b></div>
    <label class="field full ac-hostel"><input type="checkbox" name="hostel"${s.hostel?" checked":""}> <span><b>Hostel student</b> <small>Stays in the school hostel. The warden gives the room. Hostel students don't use the school bus.</small></span></label>
    <div class="field full ad-sec-h"><b>School bus</b></div>
    <div class="field full"><label for="ac-route">Route</label><select id="ac-route" name="route" required>${opts([["",ROUTES.length?"— Choose a bus route —":"No bus routes yet · ask the transport in-charge"],...ROUTES.map(r=>[r.id,r.id+" · "+String(r.bus.split("·")[1]||r.bus).trim()])],s.route||"")}</select></div>
    <input type="hidden" name="stop" value="${s.route?(+s.stop||0)+1:""}">`;
}
function docInputs(c){return `<div class="field full ad-sec-h"><b>Documents</b> <span class="sub">${SENIOR(c)?"Class 11 and 12: Aadhaar, birth certificate and 10th mark sheet":"Aadhaar and birth certificate"} · photo or PDF, up to 5 MB each</span></div>
  ${[...needDocs(c),"tc","photo"].map(k=>`<div class="field"><label for="ac-d-${k}">${DOC_NAME[k]}${needDocs(c).includes(k)?"":" (optional)"}</label><input id="ac-d-${k}" type="file" name="doc_${k}" accept="${k==="photo"?"image/*":"image/*,application/pdf"}"></div>`).join("")}`;}
PAGES.acnew={name:"New admission",icon:"cap",mod:"core",title:"New admission",sub:"Enter the student's details, upload the documents and admit. The admission number and parent login are made at once.",
  view(){
    const c=tab("acCls",CLASSES[0]),P=FEE_PLAN,lv=LEVEL(c),f=P.levels[lv];
    const termFee=f.tuition+(P.board[boardOf(c)]||0);
    return page(`<div class="grid split ac-new"><div>${card(`<form data-form="acAdmit" class="formgrid">${stuFields({cls:c},{isNew:true})}${docInputs(c)}
        <div class="field full"><button class="btn primary">Admit student</button></div></form>`,"sheet")}</div>
      <div>
        ${block("Seats in "+cl(c),card(`<div class="rows"><div><span>Students now</span><b>${STUDENTS.filter(s=>s.cls===c).length}</b></div><div><span>Class teacher</span><b>${esc((TEACHERS.find(t=>t.ct===c)||{}).n||"not given")}</b></div>${groupsFor(c).map(([k,n])=>`<div><span>${esc(n)}</span><b>${STUDENTS.filter(x=>x.cls===c&&x.group===k).length}</b></div>`).join("")}</div>`))}
        ${note("Brother or sister already here?","If the parent's phone number matches a student already in the school, the new student joins the same family with one parent login.","blue")}</div></div>`);
  }};
/* picking the class redraws the form: keep everything already typed */
ACT.acClsPick=(d,el)=>{const keep={},f=el.form;
  if(f)[...f.elements].forEach(e=>{if(!e.name||e.type==="file"||e.name==="cls")return;keep[e.name]=e.type==="checkbox"?e.checked:e.value;});
  S.ui.acCls=el.value;render(true);
  const g=document.querySelector('form[data-form="acAdmit"]');if(!g)return;
  Object.entries(keep).forEach(([k,v])=>{const e=g.elements[k];if(!e||!e.tagName)return;
    if(e.type==="checkbox")e.checked=v;else if(e.tagName==="SELECT"){if([...e.options].some(o=>o.value===v))e.value=v;}else if(v!=="")e.value=v;});};
function checkStu(d){
  if(!String(d.name||"").trim())return "Enter the student's name";
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.dob||""))return "Enter the date of birth";
  if(!/^\+?[\d\s-]{10,15}$/.test(String(d.phone||"").trim()))return "Enter the parent's phone number (10 digits)";
  if(d.phone2&&!/^\+?[\d\s-]{10,15}$/.test(String(d.phone2).trim()))return "The other phone number doesn't look right";
  if(d.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email).trim()))return "The email address doesn't look right";
  /* 2 Jan 2027 (user's request): no "own transport" — every student takes a school bus; only hostel students don't */
  if(!d.hostel&&!d.route)return ROUTES.length?"Choose the student's school bus route":"There are no bus routes yet. Ask the transport in-charge to add the routes first";
  if(!d.hostel&&d.route&&!ROUTES.some(r=>r.id===d.route))return "Choose the student's school bus route";
  if(d.aadhaar&&!/^\d{12}$/.test(String(d.aadhaar).replace(/\s/g,"")))return "An Aadhaar number has 12 digits";
  if(d.prevMarks!==""&&d.prevMarks!=null&&!(+d.prevMarks>=0&&+d.prevMarks<=(+d.prevMax||500)))return "The previous marks can't be more than the total ("+(+d.prevMax||500)+")";
  const dc=typeof effCls==="function"?effCls(d.cls):d.cls;
  if(dc&&SENIOR(dc)&&!groupsFor(dc).some(g=>g[0]===d.group))return "Choose the group (department) for "+cl(dc);
  return null;
}
const digits=p=>String(p||"").replace(/\D/g,"").slice(-10);
function applyStu(s,d){
  const stops=d.route?(ROUTES.find(r=>r.id===d.route)||{stops:[]}).stops.length:0;
  Object.assign(s,{name:String(d.name).trim().replace(/\s+/g," "),gender:d.gender==="F"?"F":"M",dob:isoToDob(d.dob),blood:d.blood||"—",aadhaar:d.aadhaar?String(d.aadhaar).replace(/\s/g,""):/^X/i.test(s.aadhaar||"")?s.aadhaar:"Not collected",
    prevSchool:String(d.prevSchool||"").trim(),rte:!!d.rte,father:String(d.father||"").trim()||"—",mother:String(d.mother||"").trim()||"—",phone:String(d.phone).trim(),phone2:String(d.phone2||"").trim()||String(d.phone).trim(),
    email:String(d.email||"").trim(),addr:String(d.addr||"").trim(),route:d.route&&!d.hostel?d.route:null,stop:d.route&&!d.hostel?Math.max(0,Math.min(stops-1,(parseInt(d.stop,10)||1)-1)):null,hostel:!!d.hostel});
  if(d.prevMarks===""||d.prevMarks==null){delete s.prevMarks;}else{s.prevMarks=Math.round(+d.prevMarks);s.prevMax=Math.round(+d.prevMax||500);}
  const gc=d.cls||s.cls;if(SENIOR(gc)&&groupsFor(gc).some(g=>g[0]===d.group))s.group=d.group;else if(!SENIOR(gc))delete s.group;
  ["emis","community","caste","religion","lang","idm1","idm2","fQual","fJob","mQual","mJob"].forEach(k=>{const v=String(d[k]||"").trim().slice(0,80);if(v)s[k]=v;else delete s[k];});
  s.first=s.name.split(" ")[0];
}
FORM.acAdmit=async(d,f)=>{
  if(!AC())return;const bad=checkStu(d);if(bad){toast(bad);return;}
  const c=d.cls;if(!CLASSES.includes(c)){toast("Choose the class");return;}
  const need=needDocs(c),files={};
  for(const k of [...need,"tc","photo"]){const el=f.querySelector(`input[name="doc_${k}"]`);if(el&&el.files&&el.files[0])files[k]=el.files[0];}
  const miss=need.filter(k=>!files[k]);
  if(miss.length&&S.ui.acMissOk!==d.name){S.ui.acMissOk=d.name;toast("Missing: "+miss.map(k=>DOC_NAME[k]).join(", ")+". Press Admit again to admit now and upload them later");return;}
  const dup=STUDENTS.find(s=>nrm(s.name)===nrm(d.name)&&s.dob===isoToDob(d.dob));
  if(dup&&S.ui.acDupOk!==dup.id){S.ui.acDupOk=dup.id;toast(dup.name+" with the same date of birth is already "+dup.id+" in "+dup.cls+". Press Admit again if this is a different child");return;}
  toast("Uploading documents…");
  const docs={};
  try{for(const [k,file] of Object.entries(files)){const r=await uploadFile(file);docs[k]={id:r.id,name:r.name,at:isoShort(todayISO)};}}
  catch(e){toast("Upload failed: "+e.message);return;}
  const sib=STUDENTS.find(s=>digits(s.phone)&&digits(s.phone)===digits(d.phone));
  const st={id:"ST"+(ADM_SEQ++),cls:c,roll:Math.max(0,...STUDENTS.filter(s=>s.cls===c).map(s=>+s.roll||0))+1,house:HOUSES[STUDENTS.length%HOUSES.length],att:100,ability:.6,
    joined:MONTHS[DEMO_NOW.getMonth()]+" "+DEMO_NOW.getFullYear(),photoConsent:true,fromTerm:curTerm(),admFee:d.rte?0:(+FEE_PLAN.admission||0),admBy:S.user.id,docs};
  applyStu(st,d);
  st.fam=sib?sib.fam:"FAM-"+st.id.slice(2);
  st.pickup=sib?JSON.parse(JSON.stringify(sib.pickup||[])):[{name:st.father!=="—"?st.father:st.mother,rel:"Parent",phone:st.phone,code:String(1000+Math.floor(Math.random()*9000)),ok:true}];
  STUDENTS.push(st);
  MARKS[st.id]={};EXAMS.forEach(e=>{MARKS[st.id][e.id]={};});
  if(TODAY_REG[c]&&TODAY_REG[c].marks)TODAY_REG[c].marks[st.id]="P";
  if(FUNNEL[4])FUNNEL[4][1]++;
  S.ui.acMissOk=null;S.ui.acDupOk=null;
  audit(`Admitted ${st.name} as ${st.id} in ${c}${sib?" (sibling of "+sib.id+")":""}`,"Staff only");
  deriveAll();save();
  openModal(()=>modalFrame("Admitted",`<p><b>${esc(st.name)}</b> is admitted to ${cl(c)}.</p><div class="rows"><div><span>Admission number</span><b class="mono">${st.id}</b></div><div><span>Roll number</span><b>${st.roll}</b></div><div><span>Parent login</span><b>${"vvm"+String(st.id).replace(/\D/g,"").slice(-4)} · vvmp (Parent tab)</b></div><div><span>First bill</span><b>${inr(billsOf(st).filter(b=>b.term===st.fromTerm).reduce((a,b)=>a+b.amount,0))}</b></div>${sib?`<div><span>Family</span><b>Joined ${esc(sib.name)}'s family (${sib.id})</b></div>`:""}</div>
    ${missing(st).length?note("Documents still to come",missing(st).map(k=>DOC_NAME[k]).join(", ")+". HR can upload them later from Students.","amber"):""}`,{actions:`<button class="btn primary" data-act="closeModal">Done</button>`}));
};

/* ---------- students ---------- */
PAGES.acstu={name:"Students",icon:"students",mod:"core",title:"Students",sub:"Every student's record: correct details, move class, and upload or download documents. New students come from Reception.",
  view(){
    const q=nrm(tab("acQ","")),c=tab("acC","all"),dm=tab("acDm","all");
    const list=STUDENTS.filter(s=>(c==="all"||s.cls===c)&&(!q||nrm(s.name+" "+s.id+" "+s.father+" "+s.phone+" "+((groupOf(s)||{}).name||"")).includes(q))&&(dm==="all"||(dm==="miss"?!docsOk(s):docsOk(s)))).sort((a,b)=>a.cls.localeCompare(b.cls,undefined,{numeric:true})||a.roll-b.roll);
    const show=list.slice(0,100),chip=s=>(s.hostel?`<span class="ac-chip hs" title="Hostel student">🏠 Hostel</span>`:"")+needDocs(s.cls).map(k=>`<span class="ac-chip${(s.docs||{})[k]?" ok":""}" title="${DOC_NAME[k]}">${(s.docs||{})[k]?"✓":"✕"} ${k==="mark10"?"10th":k==="birth"?"Birth":"Aadhaar"}</span>`).join("");
    return page(`<div class="ad-bar"><div class="field"><label for="ui-acQ">Search</label><input id="ui-acQ" type="search" data-set="acQ" value="${esc(tab("acQ",""))}" placeholder="Name, admission no., parent or phone"></div>
      ${selectUI("acC","Class",[["all","All classes"],...CLASSES.map(x=>[x,cl(x)])],"all")}${selectUI("acDm","Documents",[["all","All"],["miss","Documents missing"],["ok","All documents in"]],"all")}
      <div class="row ad-btns">${AC()?`<button class="btn primary" data-act="acGoNew">New admission</button>`:""}</div></div>
      <p class="sub">${list.length} students · ${STUDENTS.filter(s=>!docsOk(s)).length} with documents missing${list.length>show.length?" · showing the first "+show.length:""}</p>
      ${mob(`<div class="ec-mlist">${show.map(s=>`<button type="button" class="ec-mrow pet-srow" data-act="acOpen" data-id="${s.id}"><div><b>${esc(s.name)}</b><span>${s.cls}${groupOf(s)?" · "+esc(groupOf(s).name):""} · roll ${s.roll} · ${s.id}</span><span class="ac-chips">${chip(s)}</span></div><span class="pet-go">›</span></button>`).join("")}</div>`)}
      ${desk(table(["Adm. no.","Name","Class","Parent","Phone","Documents",""],show.map(s=>`<tr><td class="mono">${s.id}</td><td><b>${esc(s.name)}</b></td><td>${s.cls}${groupOf(s)?`<br><small class="muted">${esc(groupOf(s).name)}</small>`:""}</td><td>${esc(s.father)}</td><td class="nowrap">${esc(s.phone)}</td><td class="ac-chips">${chip(s)}</td><td><button class="btn sm" data-act="acOpen" data-id="${s.id}">Open</button></td></tr>`),900))}`);
  }};
ACT.acGoNew=()=>go("acnew");
ACT.acOpen=d=>{const s=sById(d.id);if(!s)return;if(S.page!=="acstu"&&roleKey()==="hr")go("acstu");
  openModal(()=>modalFrame(esc(s.name),`${studentDocsHTML(s,{edit:ED()})}${ED()?`<form data-form="acSave" class="formgrid"><input type="hidden" name="id" value="${s.id}">${stuFields(s,{isNew:false})}<div class="field full"><button class="btn primary">Save details</button></div></form>`:""}`,{sub:s.id+" · "+cl(s.cls)+" · roll "+s.roll}),{wide:true});};
FORM.acSave=d=>{if(!ED())return;const s=sById(d.id);if(!s)return;const bad=checkStu(d);if(bad){toast(bad);return;}
  const moved=d.cls&&d.cls!==s.cls&&CLASSES.includes(d.cls);
  if(moved){if(TODAY_REG[s.cls]&&TODAY_REG[s.cls].marks)delete TODAY_REG[s.cls].marks[s.id];s.cls=d.cls;s.roll=Math.max(0,...STUDENTS.filter(x=>x.cls===d.cls&&x.id!==s.id).map(x=>+x.roll||0))+1;if(TODAY_REG[s.cls]&&TODAY_REG[s.cls].marks)TODAY_REG[s.cls].marks[s.id]="P";}
  applyStu(s,d);closeModal();audit(`Updated student ${s.id} ${s.name}${moved?" · moved to "+s.cls:""}`,"Staff only");toast("Saved"+(moved?" · now in "+cl(s.cls):""));deriveAll();save();};
/* HR keeps the student records */
if(OFFICE_ROLES.hr){const g=OFFICE_ROLES.hr.menu[0][1];if(!g.includes("acstu"))g.splice(Math.max(0,g.indexOf("staff"))+1,0,"acstu");}
window.vvAdm={stuFields,checkStu,applyStu,digits,isoToDob,curTerm,needDocs,DOC_NAME,dobToIso};
})();
