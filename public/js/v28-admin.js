/* v28 · Admin: its own login page at /admin (EMP-200).
   Data feeder   : add students one by one or many at once from a CSV file, keep staff contact details up to date
   Data modifier : correct student and staff records, class boards; every change is in History with the admin's name
   Data security : reset passwords, lock or unlock logins, sign people out, see History, make and download backups
   The server (rules.js adminGuard) lets this login change only these records; pay, duties, marks, fees and approvals stay with their owners. */
(function(){
const ADM=()=>roleKey()==="admin";
const BNAME=c=>boardOf(c)==="CBSE"?"CBSE":"State Board";
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const page=h=>`<div class="ec-page ad-page">${h}</div>`;
const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const blank=v=>v==null||!String(v).trim()||/^(—|-|not collected)$/i.test(String(v).trim());
const PHONE=/^\+?[\d\s-]{10,15}$/;
const fmtSize=n=>n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
const when=t=>t?new Date(t).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"—";
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};

/* ---------- what is missing or wrong in the records ---------- */
function studentIssues(s){
  const out=[];
  if(blank(s.father)&&blank(s.mother))out.push("parent name");
  if(blank(s.phone)||!PHONE.test(String(s.phone)))out.push("phone");
  if(blank(s.dob))out.push("date of birth");
  if(blank(s.aadhaar))out.push("Aadhaar");
  if(blank(s.blood))out.push("blood group");
  return out;
}
function staffIssues(t){const out=[];if(blank(t.phone))out.push("phone");if(blank(t.email))out.push("email");if(blank(t.emPhone)&&t.kind==="teacher")out.push("emergency contact");return out;}
function checks(){
  const rollDup=[];CLASSES.forEach(c=>{const seen={};STUDENTS.filter(s=>s.cls===c).forEach(s=>{if(seen[s.roll])rollDup.push(c+" roll "+s.roll);seen[s.roll]=1;});});
  const noCt=CLASSES.filter(c=>!TEACHERS.some(t=>t.ct===c)&&STUDENTS.some(s=>s.cls===c));
  const stu=STUDENTS.filter(s=>studentIssues(s).length),staff=[...TEACHERS,...OFFICE].filter(t=>staffIssues(t).length);
  return [
    {n:stu.length,t:"students with missing details",d:"parent name, phone, date of birth, Aadhaar or blood group · Reception fills these",go:null},
    {n:staff.length,t:"staff with missing contact details",d:"phone, email or emergency contact",go:["adstaff",{adsMiss:true}]},
    {n:rollDup.length,t:"repeated roll numbers",d:rollDup.slice(0,4).join(", ")+(rollDup.length?" · Reception corrects these":""),go:null},
    {n:noCt.length,t:"classes without a class teacher",d:noCt.slice(0,6).join(", ")+(noCt.length?" · the principal gives this duty":""),go:null}
  ];
}

/* ---------- dashboard ---------- */
PAGES.addash={name:"Dashboard",icon:"home",mod:"core",title:"Admin",sub:()=>`${TODAY.long} · records, logins and backups`,
  /* 2 Jan 2027 (user's request): redesigned: a clear status strip, four key numbers, what needs attention and one-tap actions */
  view(){
    const ck=checks(),bad=ck.filter(c=>c.n);
    const acc=ACC.rows||[],locked=acc.filter(a=>a.locked).length,live=acc.reduce((n,a)=>n+(a.sessions?1:0),0);
    if(!ACC.loaded)accLoad();if(!BAK.loaded)bakLoad();
    const last=(BAK.rows||[])[0],bakOld=!last||Date.now()-last.at>864e5;
    const sy=typeof SYS!=="undefined"?SYS:{},maint=!!sy.maint;
    const h=new Date().getHours(),hello=h<12?"Good morning":h<17?"Good afternoon":"Good evening";
    const me=(S.user&&S.user.n)||"Admin";
    const cls=new Set(STUDENTS.map(s=>s.cls)).size,allCls=CLASSES.length;
    const kpi=(ic,label,val,sub,go,tone)=>`<button type="button" class="ax-kpi${tone?" t-"+tone:""}" ${go?`data-go="${go}"`:"disabled"}><span class="ax-ic">${svg(ic)}</span><span class="ax-kv"><small>${label}</small><b>${val}</b><em>${sub}</em></span>${go?`<span class="ax-arr" aria-hidden="true">→</span>`:""}</button>`;
    const chip=(on,txt,tone)=>`<span class="ax-chip t-${tone}"><i></i>${txt}</span>`;
    const tiles=[["adsNew","staff","Add staff","New faculty or office"],["adGoSec","lock","Reset a password","Logins and security"],["adBackup","clip","Make a backup","A full copy, now"],["adGoSys","gear","System settings","Features, sessions"],["adGoHist","chart","History","Who did what"],["adGoCls","grid","Classes","Sections and in-charges"]];
    return `<div class="ax">
      <section class="ax-hero">
        <div class="ax-hi"><small>${esc(TODAY.long)}</small><h2>${hello}, ${esc(me.split(" ")[0])}</h2><p>Everything about the school's records, logins and backups in one place.</p></div>
        <div class="ax-status">${maint?chip(1,"Maintenance on · only you can sign in","bad"):chip(1,"ERP open for everyone","ok")}
          ${chip(1,last?(bakOld?"Backup over a day old":"Backed up "+when(last.at)):"No backup yet",last&&!bakOld?"ok":"warn")}
          ${chip(1,bad.length?bad.length+" record check"+(bad.length>1?"s":"")+" to look at":"All record checks pass",bad.length?"warn":"ok")}</div>
      </section>
      <section class="ax-kpis">
        ${kpi("students","Students",STUDENTS.length,"in "+cls+" class"+(cls===1?"":"es")+(allCls>cls?" · "+(allCls-cls)+" empty":""),null)}
        ${kpi("staff","Staff",TEACHERS.length+OFFICE.length,TEACHERS.length+" faculty · "+OFFICE.length+" office","adstaff")}
        ${kpi("user","Signed in now",ACC.loaded?live:"…",ACC.loaded?(locked?locked+" login"+(locked>1?"s":"")+" locked":"No locked logins"):"loading","adsec",locked?"bad":"")}
        ${kpi("clip","Last backup",last?new Date(last.at).toLocaleDateString("en-IN",{day:"numeric",month:"short"}):"None",last?new Date(last.at).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"})+" · "+fmtSize(last.size)+(bakOld?" · make a new one":""):"make one today","adbak",last&&!bakOld?"":"warn")}
      </section>
      <div class="ax-cols">
        <section class="ax-card"><header><h3>Needs attention</h3><span class="ax-badge${bad.length?" t-warn":" t-ok"}">${bad.length?bad.length+" open":"All clear"}</span></header>
          <ul class="ax-checks">${ck.map(c=>`<li class="${c.n?"warn":"ok"}"><span class="ax-ck" aria-hidden="true">${c.n?"!":"✓"}</span><div><b>${c.n?c.n+" "+c.t:"No "+c.t}</b>${c.n&&c.d?`<small>${esc(c.d)}</small>`:""}</div>${c.n&&c.go?`<button class="btn sm" data-act="adGo" data-p="${c.go[0]}" data-u='${esc(JSON.stringify(c.go[1]||{}))}'>Fix</button>`:""}</li>`).join("")}</ul></section>
        <section class="ax-card"><header><h3>Quick actions</h3></header>
          <div class="ax-tiles">${tiles.map(([a,i,t,d])=>`<button type="button" class="ax-tile" data-act="${a}"><span class="ax-ic">${svg(i)}</span><b>${t}</b><small>${d}</small></button>`).join("")}</div></section>
      </div>
      <p class="ax-foot">${svg("shield")}<span>Every change, password reset, lock and backup is written in <a href="#" data-go="history">History</a> with your name and the time.</span></p>
    </div>`;
  }};
ACT.adGoHist=()=>go("history");ACT.adGoCls=()=>go(PAGES.adcls?"adcls":"adsec");
ACT.adGo=d=>{try{Object.assign(S.ui,JSON.parse(d.u||"{}"));}catch(e){}go(d.p);};
ACT.adGoSec=()=>go("adsec");ACT.adGoUp=()=>go("adup");ACT.adGoSys=()=>go("adsys");

/* ---------- students ---------- */
PAGES.adstu={name:"Students",icon:"cap",mod:"core",title:"Student records",sub:"Add students, correct their details, move them between classes, and import many at once.",
  view(){
    /* v82: admin "Add students": add one, import many, and see the list (21 Dec 2026, user's request) */
    const t0=tab("adtab","add"),t=["add","import","list"].includes(t0)?t0:"add";
    const tabs=subtabs("adtab",[["add","Add a student"],["import","Import from a file"],["list","Student list"]]);
    if(t==="import")return page(tabs+importView());
    if(t==="add"){const rec=STUDENTS.slice().sort((a,b)=>String(b.id).localeCompare(String(a.id),undefined,{numeric:true})).slice(0,8);
      return page(tabs+`<div class="ad-addgrid">${card(`<b class="ad-h">New student</b><p class="sub">The admission number is given automatically. The parent and student logins are shown after saving.</p>${stuForm({cls:S.ui.adLastCls||"1-A"},true)}`,"")}
        ${card(`<b class="ad-h">Last added</b>${rec.map(s=>`<div class="ad-rec"><b>${esc(s.name)}</b><span>${s.id} · ${esc(s.cls)} · roll ${s.roll}</span></div>`).join("")||`<p class="sub">No students yet.</p>`}`,"")}</div>`);}
    const c=tab("adCls","all"),qq=String(tab("adQ","")).toLowerCase().trim(),miss=!!S.ui.adMiss;
    let list=STUDENTS.filter(s=>(c==="all"||s.cls===c)&&(!qq||(s.name+" "+s.id+" "+(s.phone||"")+" "+(s.father||"")+" "+(s.mother||"")).toLowerCase().includes(qq))&&(!miss||studentIssues(s).length));
    list=list.slice().sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
    const lim=+(S.ui.adLim||60),shown=list.slice(0,lim);
    const row=s=>{const iss=studentIssues(s);return `<tr><td class="mono">${s.id}</td><td><b>${esc(s.name)}</b>${iss.length?`<div class="sub" style="color:var(--red)">Missing: ${iss.join(", ")}</div>`:""}</td><td>${esc(s.cls)} <span class="sub">· roll ${s.roll}</span></td><td>${esc(s.father||"—")}</td><td class="nowrap">${esc(s.phone||"—")}</td><td></td></tr>`;};
    const mrow=s=>{const iss=studentIssues(s);return `<div class="ec-mrow"><div><b>${esc(s.name)}</b><span>${s.id} · ${esc(s.cls)} · roll ${s.roll}</span><span>${esc(s.father||"—")} · ${esc(s.phone||"—")}</span>${iss.length?`<span style="color:var(--red)">Missing: ${iss.join(", ")}</span>`:""}</div></div>`;};
    return page(tabs+`<div class="ad-bar">
        <div class="field"><label for="ui-adQ">Search</label><input id="ui-adQ" type="search" data-set="adQ" value="${esc(tab("adQ",""))}" placeholder="Name, admission no., parent or phone"></div>
        ${selectUI("adCls","Class",[["all","All classes"],...CLASSES.slice().sort(clsSort).map(x=>[x,x+" · "+BNAME(x)])],"all")}
        <label class="ec-opt ec-opt-in ad-miss"><input type="checkbox" data-act="adMissT"${miss?" checked":""}><span><b>Only missing details</b></span></label>
        <div class="row ad-btns"><button class="btn primary" data-ui="adtab:add">Add student</button><button class="btn" data-act="adCsv">Download CSV</button></div></div>
      <p class="sub">${list.length} student${list.length===1?"":"s"}${list.length>shown.length?` · showing ${shown.length}`:""}</p>
      ${list.length?mob(`<div class="ec-mlist">${shown.map(mrow).join("")}</div>`)+desk(table(["Adm. no.","Name","Class","Father","Phone",""],shown.map(row),760)):note("No students found","Try another class or search.","blue")}
      ${list.length>shown.length?`<button class="btn" data-act="adMore">Show ${Math.min(60,list.length-shown.length)} more</button>`:""}`);
  }};
ACT.adMissT=()=>{S.ui.adMiss=!S.ui.adMiss;S.ui.adLim=60;render(true);};
ACT.adMore=()=>{S.ui.adLim=(+(S.ui.adLim||60))+60;render(true);};
ACT.adCsv=()=>{const c=tab("adCls","all"),l=STUDENTS.filter(s=>c==="all"||s.cls===c).sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
  csvDownload("students"+(c==="all"?"":"-"+c)+".csv",["Admission no","Name","Class","Roll","Gender","Date of birth","Father","Mother","Phone","Phone 2","Blood group","House","Aadhaar","Joined"],
    l.map(s=>[s.id,s.name,s.cls,s.roll,s.gender,s.dob,s.father,s.mother,s.phone,s.phone2,s.blood,s.house,s.aadhaar,s.joined]));audit("Downloaded the student list"+(c==="all"?"":" of "+c),"Staff only");};

const F=(id,label,val,extra="")=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id.slice(3)}" value="${esc(val==null?"":val)}"${extra}></div>`;
function stuForm(s,isNew){
  const sel=(name,label,list,v)=>`<div class="field"><label for="af-${name}">${label}</label><select id="af-${name}" name="${name}">${opts(list,v)}</select></div>`;
  return `<form data-form="${isNew?"adAddSave":"adEditSave"}" class="formgrid">
    ${F("af-name","Full name",s.name," required")}
    ${sel("cls","Class",CLASSES.slice().sort(clsSort).map(c=>[c,c+" · "+BNAME(c)]),s.cls||"1-A")}
    ${isNew?"":F("af-roll","Roll number",s.roll,' type="number" min="1"')}
    ${sel("gender","Gender",[["M","Boy"],["F","Girl"]],s.gender||"M")}
    ${F("af-dob","Date of birth (DD-MM-YYYY)",s.dob,' placeholder="e.g. 14-08-2012"')}
    ${F("af-father","Father's name",s.father)}${F("af-mother","Mother's name",s.mother)}
    ${F("af-phone","Phone",s.phone,' inputmode="tel" placeholder="+91 98xxx xxxxx"')}${F("af-phone2","Second phone",s.phone2,' inputmode="tel"')}
    ${sel("blood","Blood group",["—","A+","A-","B+","B-","O+","O-","AB+","AB-"].map(x=>[x,x]),s.blood||"—")}
    ${sel("house","House",(typeof HOUSES!=="undefined"?HOUSES:["Neem","Banyan","Peepal","Mango"]).map(x=>[x,x]),s.house||"")}
    ${F("af-aadhaar","Aadhaar (last 4 digits shown)",s.aadhaar,' placeholder="XXXX-XXXX-1234"')}
    <div class="field full"><div class="row"><button class="btn primary">${isNew?"Add student":"Save changes"}</button>${isNew?"":`<button type="button" class="btn danger" data-act="adDel" data-id="${s.id}">Remove student</button>`}</div></div></form>`;
}
const cleanPhone=v=>String(v||"").trim();
function readForm(d,s){
  const out={name:String(d.name||"").trim().replace(/\s+/g," "),cls:d.cls,gender:d.gender==="F"?"F":"M",dob:String(d.dob||"").trim(),father:String(d.father||"").trim(),mother:String(d.mother||"").trim(),
    phone:cleanPhone(d.phone),phone2:cleanPhone(d.phone2),blood:d.blood,house:d.house,aadhaar:String(d.aadhaar||"").trim()};
  if(!out.name)return "Enter the student's name";
  if(out.dob&&!/^\d{2}-\d{2}-\d{4}$/.test(out.dob))return "Write the date of birth as DD-MM-YYYY";
  if(out.phone&&!PHONE.test(out.phone))return "The phone number doesn't look right";
  if(!CLASSES.includes(out.cls))return "Choose a class";
  return out;
}
FORM.adEditSave=d=>{if(!ADM())return;const s=sById(S.ui.adEditId);if(!s)return;const v=readForm(d,s);if(typeof v==="string"){toast(v);return;}
  const roll=Math.max(1,parseInt(d.roll,10)||s.roll);
  if(STUDENTS.some(x=>x.id!==s.id&&x.cls===v.cls&&x.roll===roll)){toast(`${v.cls} already has roll ${roll}. Choose another roll number`);return;}
  const moved=v.cls!==s.cls;const changes=Object.keys(v).filter(k=>String(s[k]||"")!==String(v[k]||"")).concat(roll!==s.roll?["roll"]:[]);
  Object.assign(s,v,{first:v.name.split(" ")[0],roll});
  if(s.pickup&&s.pickup.length){const f=s.pickup.find(p=>p.rel==="Father"),m=s.pickup.find(p=>p.rel==="Mother");if(f){f.name=s.father;f.phone=s.phone;}if(m){m.name=s.mother;if(s.phone2)m.phone=s.phone2;}}
  closeModal();audit(`Corrected ${s.id} ${s.name}: ${changes.join(", ")||"no change"}${moved?" (moved to "+s.cls+")":""}`,"Staff only");toast(changes.length?"Saved · "+changes.length+" field"+(changes.length>1?"s":"")+" changed":"Nothing changed");save();};
ACT.adDel=d=>{const s=sById(d.id);if(!s)return;openModal(()=>modalFrame("Remove "+esc(s.name)+"?",`<p>${s.id} · ${esc(s.cls)} · roll ${s.roll}. The student's login stops working and they leave every class list. Their marks and fee records stay in the backups.</p><div class="field"><label for="adDelOk">Type the admission number <b>${s.id}</b> to confirm</label><input id="adDelOk" autocomplete="off"></div>`,
  {actions:`<button class="btn" data-act="closeModal">Keep</button><button class="btn danger" data-act="adDelYes" data-id="${s.id}">Remove</button>`}));};
ACT.adDelYes=d=>{if(!ADM())return;const v=(document.getElementById("adDelOk")||{}).value||"";if(v.trim().toUpperCase()!==d.id){toast("Type the admission number to confirm");return;}
  const i=STUDENTS.findIndex(s=>s.id===d.id);if(i<0)return;const s=STUDENTS[i];STUDENTS.splice(i,1);closeModal();audit(`Removed student ${s.id} ${s.name} (${s.cls})`,"Staff only");toast("Removed "+s.name);save();};
ACT.adAdd=()=>{if(S.page!=="adstu")go("adstu");openModal(()=>modalFrame("Add a student",stuForm({cls:tab("adCls","all")!=="all"?tab("adCls","all"):"1-A"},true),{sub:"An admission number is given automatically"}));};
window.vvNewStudent=v=>newStudent(v);
function newStudent(v){
  const id="ST"+(ADM_SEQ++),num=id.slice(2);
  const roll=Math.max(0,...STUDENTS.filter(s=>s.cls===v.cls).map(s=>s.roll))+1;
  const st={id,cls:v.cls,roll,name:v.name,first:v.name.split(" ")[0],gender:v.gender,dob:v.dob||"",father:v.father||"",mother:v.mother||"",phone:v.phone||"",phone2:v.phone2||v.phone||"",
    house:v.house||((typeof HOUSES!=="undefined"?HOUSES:["Neem"])[STUDENTS.length%4]),blood:v.blood||"—",route:null,stop:null,att:100,rte:false,aadhaar:v.aadhaar||"Not collected",fam:"FAM-"+num,ability:.6,
    joined:new Date(DEMO_NOW).toLocaleDateString("en-IN",{month:"short",year:"numeric"}),photoConsent:true,
    pickup:[v.father?{name:v.father,rel:"Father",phone:v.phone||"",code:String(1000+Math.floor(Math.random()*9000)),ok:true}:null,v.mother?{name:v.mother,rel:"Mother",phone:v.phone2||v.phone||"",code:String(1000+Math.floor(Math.random()*9000)),ok:true}:null].filter(Boolean)};
  STUDENTS.push(st);
  /* an empty marks sheet for every exam, as the front office does on admission */
  MARKS[id]={};EXAMS.forEach(E=>{MARKS[id][E.id]={};subsOf(v).forEach(sb=>{MARKS[id][E.id][sb]=null;});});
  return st;
}
FORM.adAddSave=d=>{if(!ADM())return;const v=readForm(d,{});if(typeof v==="string"){toast(v);return;}
  const dup=STUDENTS.find(s=>s.name.toLowerCase()===v.name.toLowerCase()&&s.cls===v.cls);
  if(dup&&S.ui.adDupOk!==v.name+v.cls){S.ui.adDupOk=v.name+v.cls;toast(`${dup.id} ${dup.name} is already in ${v.cls}. Press Add again if this is a different child`);return;}
  const st=newStudent(v);S.ui.adLastCls=v.cls;closeModal();audit(`Added student ${st.id} ${st.name} to ${st.cls}`,"Staff only");
  openModal(()=>modalFrame("Student added",`<p><b>${esc(st.name)}</b> is in ${esc(st.cls)} with roll ${st.roll}.</p><div class="rows"><div><span>Admission number</span><b class="mono">${st.id}</b></div><div><span>Parent login</span><b>${"vvm"+String(st.id).replace(/\D/g,"").slice(-4)} · vvmp</b></div><div><span>Student login</span><b>${st.id} · vvm1234</b></div></div><p class="sub">Give these to the family and ask them to change the password after the first login.</p>`,{actions:`<button class="btn" data-act="closeModal">Done</button><button class="btn primary" data-act="adAdd">Add another</button>`}));save();};


/* ---------- classes and boards ---------- */

/* ---------- import many students from a CSV file ---------- */
const IMP={rows:null,err:[],name:""};
function importView(){
  const head="Name,Class,Gender,Date of birth,Father,Mother,Phone";
  const ok=(IMP.rows||[]).filter(r=>!r.err),bad=(IMP.rows||[]).filter(r=>r.err);
  return card(`<p style="margin-top:0"><b>Add many students at once.</b> Make a sheet in Excel with these columns, save it as <b>CSV</b>, and choose it here.</p>
      <p class="mono sub" style="overflow-wrap:anywhere">${head}</p>
      <div class="row"><button class="btn" data-act="adTpl">Download an empty sheet</button><label class="btn primary ad-file">Choose CSV file<input type="file" accept=".csv,text/csv" data-chg="adFile" hidden></label></div>`,"sheet")+
    (IMP.rows?block(`${esc(IMP.name)} · ${ok.length} ready${bad.length?" · "+bad.length+" with problems":""}`,
      (bad.length?note("These rows will be skipped",bad.slice(0,8).map(r=>`Row ${r.line}: ${esc(r.err)}`).join("<br>")+(bad.length>8?"<br>…":""),"amber"):"")+
      table(["Row","Name","Class","Gender","Father","Phone",""],IMP.rows.slice(0,200).map(r=>`<tr${r.err?' style="opacity:.55"':""}><td class="num">${r.line}</td><td><b>${esc(r.v.name||"")}</b></td><td>${esc(r.v.cls||"")}</td><td>${r.v.gender==="F"?"Girl":"Boy"}</td><td>${esc(r.v.father||"")}</td><td>${esc(r.v.phone||"")}</td><td>${r.err?pill("Skip","bad"):pill("Ready","ok")}</td></tr>`),620)+
      `<div class="row" style="margin-top:10px"><button class="btn primary" data-act="adImpGo"${ok.length?"":" disabled"}>Add ${ok.length} student${ok.length===1?"":"s"}</button><button class="btn" data-act="adImpClear">Cancel</button></div>`):"");
}
ACT.adTpl=()=>csvDownload("students-to-add.csv",["Name","Class","Gender","Date of birth","Father","Mother","Phone"],[["Example Child","6-A","F","14-08-2014","Father Name","Mother Name","+91 98450 12345"]]);
function parseCsv(text){
  const rows=[];let row=[],cell="",q=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;continue;}
    if(ch==='"')q=true;else if(ch===","){row.push(cell);cell="";}else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell="";}else cell+=ch;}
  if(cell||row.length){row.push(cell);rows.push(row);}
  return rows.filter(r=>r.some(c=>String(c).trim()));
}
ACT.adFile=(d,el)=>{const f=el.files&&el.files[0];if(!f)return;if(f.size>2e6){toast("The file is too big (over 2 MB)");return;}
  const rd=new FileReader();rd.onload=()=>{
    const all=parseCsv(String(rd.result).replace(/^﻿/,""));if(!all.length){toast("The file is empty");return;}
    const h=all[0].map(x=>x.trim().toLowerCase()),col=k=>h.findIndex(x=>x.startsWith(k));
    const ix={name:col("name"),cls:col("class"),gender:col("gender"),dob:col("date"),father:col("father"),mother:col("mother"),phone:col("phone")};
    if(ix.name<0||ix.cls<0){toast("The first row must have the column names, with at least Name and Class");return;}
    const seen=new Set();
    IMP.rows=all.slice(1).map((r,i)=>{const g=k=>ix[k]>=0?String(r[ix[k]]||"").trim():"";
      const cls=g("cls").toUpperCase().replace(/\s+/g,"").replace(/^CLASS/,"");
      const v={name:g("name").replace(/\s+/g," "),cls,gender:/^(f|g|girl|female)/i.test(g("gender"))?"F":"M",dob:g("dob"),father:g("father"),mother:g("mother"),phone:g("phone"),blood:"—"};
      let err="";if(!v.name)err="no name";else if(!CLASSES.includes(cls))err=`class "${g("cls")}" is not a class of the school (use e.g. 6-A)`;else if(v.dob&&!/^\d{2}-\d{2}-\d{4}$/.test(v.dob))err="date of birth must be DD-MM-YYYY";
      else if(v.phone&&!PHONE.test(v.phone))err="phone number doesn't look right";else if(seen.has(v.name.toLowerCase()+cls)||STUDENTS.some(s=>s.cls===cls&&s.name.toLowerCase()===v.name.toLowerCase()))err="already in "+cls;
      seen.add(v.name.toLowerCase()+cls);return {line:i+2,v,err};});
    IMP.name=f.name;render(true);};rd.readAsText(f);};
ACT.adImpClear=()=>{IMP.rows=null;render(true);};
ACT.adImpGo=()=>{if(!ADM()||!IMP.rows)return;const ok=IMP.rows.filter(r=>!r.err);const made=ok.map(r=>newStudent(r.v));
  audit(`Imported ${made.length} students from ${IMP.name} (${made[0].id} to ${made[made.length-1].id})`,"Staff only");IMP.rows=null;S.ui.adtab="list";S.ui.adQ="";S.ui.adCls="all";
  toast(`Added ${made.length} students · ${made[0].id} to ${made[made.length-1].id}`);save();};

/* ---------- staff ---------- */
PAGES.adstaff={name:"Staff and roles",icon:"staff",mod:"core",title:"Staff and roles",sub:"Add staff, give them their role, subjects and duties, and keep their details up to date.",
  view(){
    const qq=String(tab("adsQ","")).toLowerCase().trim(),kind=tab("adsK","all"),miss=!!S.ui.adsMiss;
    const DU=t=>{const d=t.duties||{};return [d.ew&&"Exam work",d.adm&&"Admission desk",ttLabel(t).replace("Timetable in-charge","Timetable"),d.obs&&"Observer"].filter(Boolean);};
    const all=[...TEACHERS.filter(t=>!t.left).map(t=>({...t,_k:"teacher",_r:(t.subs||[]).join(", ")||"Faculty",_ct:t.ct||"",_du:DU(t)})),...OFFICE.map(o=>({...o,_k:"office",_r:o.okey==="principal"?"Principal":o.okey==="exam"?"Old exam cell login (closed)":(OFFICE_ROLES[o.okey]||{t:"Office"}).t,_ct:"",_du:[]}))];
    const cnt={all:all.length,teacher:all.filter(t=>t._k==="teacher").length,office:all.filter(t=>t._k==="office").length},nMiss=all.filter(t=>staffIssues(t).length).length;
    const list=all.filter(t=>(kind==="all"||t._k===kind)&&(!qq||(t.n+" "+t.id+" "+(t.phone||"")+" "+(t.email||"")+" "+t._r+" "+t._du.join(" ")).toLowerCase().includes(qq))&&(!miss||staffIssues(t).length)).sort((a,b)=>a.n.localeCompare(b.n));
    const av=t=>`<span class="as-av${t._k==="office"?" off":""}" aria-hidden="true">${esc(ini(t.n))}</span>`;
    const tags=t=>[t._ct?`<span class="as-tag ct">Class teacher ${esc(t._ct)}</span>`:"",...t._du.map(x=>`<span class="as-tag${x==="Exam work"?" ew":""}">${esc(x)}</span>`)].join("");
    const missTxt=t=>{const i=staffIssues(t);return i.length?`<span class="as-miss" title="Missing: ${esc(i.join(", "))}">Missing ${esc(i.join(", "))}</span>`:"";};
    return page(`<div class="as-head">
        <div class="as-seg" role="group" aria-label="Show">${[["all","All staff"],["teacher","Faculty"],["office","Office"]].map(([k,l])=>`<button type="button" data-ui="adsK:${k}" aria-pressed="${kind===k}">${l} <b>${cnt[k]}</b></button>`).join("")}
          <button type="button" class="as-misst" data-act="adsMissT" aria-pressed="${miss}">Missing details <b>${nMiss}</b></button></div>
        <div class="as-acts"><button class="btn" data-act="adsCsv">Download CSV</button><button class="btn" data-act="spWelcomePick">Email logins</button><button class="btn" data-act="spImport">Upload staff data</button><button class="btn primary" data-act="adsNew">+ Add staff</button></div></div>
      <div class="field as-q"><label class="vh" for="ui-adsQ">Search staff</label><input id="ui-adsQ" type="search" data-set="adsQ" value="${esc(tab("adsQ",""))}" placeholder="Search by name, ID, subject, duty, phone or email" autocomplete="off"></div>
      <p class="as-count">${list.length} of ${cnt[kind]||cnt.all} ${kind==="office"?"office staff":kind==="teacher"?"faculty":"staff"}${qq?` matching “${esc(tab("adsQ",""))}”`:""}<span class="sub"> · Pay changes after joining need the director's approval.</span></p>
      ${list.length?`<ul class="as-list">${list.map(t=>`<li class="as-row">
        <div class="as-who">${av(t)}<div><b>${esc(t.n)}</b><span class="mono">${esc(t.id)}</span></div></div>
        <div class="as-role"><span>${esc(t._r)}</span><div class="as-tags">${tags(t)}</div></div>
        <div class="as-con">${t.phone?`<span class="nowrap">${esc(t.phone)}</span>`:`<span class="sub">No phone</span>`}${t.email?`<span class="as-mail" title="${esc(t.email)}">${esc(t.email)}</span>`:""}${missTxt(t)}</div>
        <div class="as-ed"><button class="btn sm" data-act="adsEdit" data-id="${t.id}" aria-label="Edit ${esc(t.n)}">Edit</button></div></li>`).join("")}</ul>`
        :note("Nobody matches","Clear the search or choose All staff.","blue")}`);
  }};
ACT.adsMissT=()=>{S.ui.adsMiss=!S.ui.adsMiss;render(true);};
const staffOf=id=>TEACHERS.find(t=>t.id===id)||OFFICE.find(o=>o.id===id);
const PE="Physical Education";
const ALL_SUBS=()=>[...new Set([...Object.values(SUBJECTS).flat(),PE])].sort();
const OFF_ROLES=()=>Object.entries(OFFICE_ROLES).filter(([k])=>k!=="admin"&&k!=="exam").map(([k,v])=>[k,v.t]);
const DUTIES=[["ew","Exam work","Runs exams: exam list, exam timetable, halls, results and exam circulars"],["tt","Timetable in-charge","Makes the class timetable and substitutions"],["obs","Observer","Observes and rates classes"]];
/* v90 · the classes a teacher teaches, per subject (saved into the subject allotment and the timetable) */
const pairsOf=id=>CLASSES.flatMap(c=>subsOfClass(c).filter(s=>(ASSIGN[c+"|"+s]||teacherFor(c,s))===id).map(s=>c+"|"+s));
function classPicker(t){
  /* v95 · every class UKG to 12 under each subject; the Board choice above filters them (ticked classes always stay in view) */
  const mine=new Set(t.subs||[]),have=new Set(t.id?pairsOf(t.id):[]),tb=t.id?boardOfT(t):"both";
  const bdOf=c=>boardOf(c)==="CBSE"?"CBSE":"Matric",show=(c,k)=>tb==="both"||bdOf(c)===tb||have.has(k);
  const grp=s=>{const cls=CLASSES.slice().sort((a,b)=>(b.startsWith("UKG")-a.startsWith("UKG"))||clsSort(a,b)),vis=cls.filter(c=>show(c,c+"|"+s));
    const allOn=vis.length&&vis.every(c=>have.has(c+"|"+s));
    const n=cls.filter(c=>have.has(c+"|"+s)).length;
    return `<div class="sf-cgrp sfx-card" data-sub="${esc(s)}"${mine.has(s)?"":" hidden"}><div class="sf-cgh"><div><b>${esc(SUBN(s))}</b><span class="sfx-cnt">${n?n+" class"+(n>1?"es":""):"No class yet"}</span></div><label class="sf-all"><input type="checkbox" data-chg="sfAllTog"${allOn?" checked":""}><span>All classes</span></label></div><div class="sfx-tiles">${cls.map(c=>{const k=c+"|"+s,has=subsOfClass(c).includes(s),cur=has?(ASSIGN[k]||teacherFor(c,s)):ASSIGN[k],o=cur&&cur!==t.id?TEACHERS.find(x=>x.id===cur):null;
      const who=o?esc(o.n):cur===t.id?"This teacher":has?"No teacher":"New subject",cl2=!has&&!have.has(k)?" new":!o&&cur!==t.id?" free":"";
      return `<label class="sfx-tile${cl2}" data-bd="${bdOf(c)}"${show(c,k)?"":" hidden"} title="${esc(c)} · ${who}"><input class="vh" type="checkbox" name="cls_${esc(k)}" data-chg="sfClsTog"${have.has(k)?" checked":""}><b>${c}</b><small>${who}</small></label>`;}).join("")}</div></div>`;};
  return `<div class="sf-classes"><div class="sfx-legend"><span><i class="on"></i>Teaches</span><span><i></i>Another teacher</span><span><i class="free"></i>No teacher</span><span><i class="new"></i>New subject for that class</span></div>${ALL_SUBS().map(grp).join("")}
    <p class="sfx-empty sf-cnone"${[...mine].length?" hidden":""}>Choose a subject above to pick its classes.</p>
    <p class="sfx-hint">Picked classes go to this teacher in the subject allotment and the timetable. A class you drop goes to another teacher of that subject. A new subject gets its periods from the timetable in-charge.</p></div>`;}
/* the Board choice shows that board's classes (ticked ones stay) */
ACT.sfBoardTog=(ds,el)=>{const f=el.form;if(!f)return;const b=el.value;
  f.querySelectorAll(".sf-cgrp .sfx-tiles label[data-bd]").forEach(l=>{const i=l.querySelector("input");l.hidden=!(b==="both"||l.dataset.bd===b||i.checked);});
  f.querySelectorAll(".sf-cgrp").forEach(g=>ACT.sfClsTog({},g.querySelector('.sfx-tiles input[name^="cls_"]')||g));};
/* "All classes" ticks or unticks every class in view for that subject; it follows the single boxes */
const sfVis=g=>[...g.querySelectorAll('.sfx-tiles label:not([hidden]) input[name^="cls_"]')];
ACT.sfAllTog=(ds,el)=>{const g=el.closest(".sf-cgrp");if(!g)return;sfVis(g).forEach(x=>{x.checked=el.checked;});ACT.sfClsTog({},el);};
ACT.sfClsTog=(ds,el)=>{const g=el&&el.closest(".sf-cgrp"),a=g&&g.querySelector(".sf-all input");if(a){const v=sfVis(g);a.checked=!!v.length&&v.every(x=>x.checked);}
  const c=g&&g.querySelector(".sfx-cnt");if(c){const n=g.querySelectorAll('input[name^="cls_"]:checked').length;c.textContent=n?n+" class"+(n>1?"es":""):"No class yet";}};
ACT.sfSubTog=(ds,el)=>{const f=el.form;if(!f)return;const sub=el.name.slice(4);
  f.querySelectorAll(".sf-cgrp").forEach(g=>{if(g.dataset.sub===sub)g.hidden=!el.checked;});
  const none=f.querySelector(".sf-cnone");if(none)none.hidden=[...f.querySelectorAll('input[name^="sub_"]')].some(x=>x.checked);};
/* applies the ticked classes; returns what changed, in words */
function applyClasses(t,d){
  const subs=new Set(t.subs||[]),out=[],kept=[];
  const want=new Set(Object.keys(d).filter(k=>k.startsWith("cls_")&&d[k]===true).map(k=>k.slice(4)).filter(k=>subs.has(k.split("|")[1])));
  const have=new Set(pairsOf(t.id));
  const give=(k,id)=>{const [c,s]=k.split("|");addSubToClass(c,s);ASSIGN[k]=id;cellsOf(c,s).forEach(([dd,p])=>{const x=GRID[c][dd][p];x.t=s===PE&&busyAt(id,dd,p,c)?null:id;});};
  const add=[...want].filter(k=>!have.has(k)).sort(clsSort);
  add.forEach(k=>give(k,t.id));
  const drop=[...have].filter(k=>!want.has(k)).sort(clsSort);
  drop.forEach(k=>{const [c0,s]=k.split("|");
    if(extraSub(c0,s)){delete ASSIGN[k];SUBJECTS[c0].splice(SUBJECTS[c0].indexOf(s),1);if(TTQ[c0])delete TTQ[c0][s];out.push(s+" taken off "+c0);return;}const o=TEACHERS.filter(x=>x.id!==t.id&&!x.left&&(x.subs||[]).includes(s)).sort((a,b)=>loadOf(a.id)-loadOf(b.id))[0];
    if(o){give(k,o.id);out.push(k.replace("|"," ")+" → "+o.n);}else kept.push(k.replace("|"," "));});
  if(add.length)out.unshift("now teaches "+add.map(k=>k.replace("|"," ")).join(", "));
  if(kept.length)toast(`No other teacher teaches ${kept.join(", ")}, so it stays with ${t.n}. Add a teacher for it, then change it here or in Subject allotment`);
  return out;}
const sfSec=(h,sub,body)=>`<section class="sfx-sec"><header><h3>${h}</h3>${sub?`<p>${sub}</p>`:""}</header>${body}</section>`;
/* 2 Jan 2027 (user's request): the admin gives any role (faculty, principal, admin, office roles) from Change role */
/* 2 Jan 2027 (user's request): the role names are the portals' current names (OFFICE_ROLES, e.g. Reception, HR office,
   Security), and only roles that have a portal of their own can be given (no Accountant: that portal was removed in v52) */
const ROLE_BASE=[["teacher","Faculty","Teaches subjects; duties and class in-charge are set in the staff editor"],["principal","Principal","Runs the school. The current principal becomes faculty"],
  ["director","Director","Final approvals; sees everything. The current director becomes faculty"],
  ["admin","Admin","Records, logins and backups"],["front","Reception","Admissions and the fee sheet"],
  ["hr","HR office","Staff records and reports"],["transport","Transport head","Buses, routes and drivers"],["gate","Security","Gate register"],
  ["stores","Stores & admin","Stock and purchases"],["warden","Hostel warden","Hostel rooms and roll call"]];
const roleLive=k=>["teacher","principal","director","admin"].includes(k)||!!(OFFICE_ROLES[k]&&(OFFICE_ROLES[k].menu||[]).some(m=>(m[1]||[]).length));
const roleList=()=>ROLE_BASE.filter(([k])=>roleLive(k)).map(([k,l,h])=>[k,OFFICE_ROLES[k]&&OFFICE_ROLES[k].t&&!["admin"].includes(k)?OFFICE_ROLES[k].t:l,h]);
const roleOfStaff=t=>TEACHERS.includes(t)?"teacher":t.okey;
const roleName=k=>(roleList().find(r=>r[0]===k)||[k,(OFFICE_ROLES[k]&&OFFICE_ROLES[k].t)||k])[1];
const roleRow=t=>sfSec("Role","",`<div class="sfx-role"><div><b>${esc(roleName(roleOfStaff(t)))}</b><span class="sfx-hint">Which screens they see after logging in</span></div>
  ${t.id===(S.user||{}).id?`<span class="sfx-hint">Your own role is changed by another admin</span>`:`<button type="button" class="btn sm" data-act="adsRole" data-id="${esc(t.id)}">Change role</button>`}</div>`);
ACT.adsRole=d=>{const t=staffOf(d.id);if(!t||!ADM())return;const cur=roleOfStaff(t),P=OFFICE.find(o=>o.okey==="principal"),Dr=OFFICE.find(o=>o.okey==="director");
  openModal(()=>modalFrame("Change the role of "+esc(t.n),`<div class="rl-list" role="radiogroup" aria-label="Role">${roleList().map(([k,l,h])=>`<label class="rl-opt"><input type="radio" name="rl" value="${k}"${k===cur?" checked":""}><span><b>${l}${k===cur?" · now":""}</b><small>${k==="principal"&&P&&P.id!==t.id?"Now "+esc(P.n)+", who becomes faculty":k==="director"&&Dr&&Dr.id!==t.id?"Now "+esc(Dr.n)+", who becomes faculty":h}</small></span></label>`).join("")}</div>
    <p class="sub">${esc(t.n)} is signed out and uses the new role at the next sign-in${cur==="teacher"?". Moving off faculty takes them off their classes and timetable periods":""}.</p>`,
    {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="adsRoleGo" data-id="${esc(t.id)}">Change role</button>`}));};
ACT.adsRoleGo=async d=>{if(!ADM())return;const el=document.querySelector('input[name="rl"]:checked');if(!el)return;const t=staffOf(d.id);if(!t)return;
  if(el.value===roleOfStaff(t)){closeModal();return;}
  try{if(typeof syncFlush==="function")await syncFlush(true);
    const r=await apiCall("POST","/api/admin/role",{id:t.id,role:el.value});await loadState();closeModal();
    toast(t.n+" is now "+roleName(el.value)+((r.moved||[]).length?" · "+r.moved.join("; "):""));render(true);}
  catch(e){toast(e.message||"Could not change the role");}};
function roleFields(t,isT){
  if(!isT){
    if(!t.id)return sfSec("Role","Which screens they see after logging in",`<div class="sfx-f"><label class="sfx-l" for="sf-okey">Office role</label><select id="sf-okey" name="okey">${opts(OFF_ROLES(),t.okey||"front")}</select></div>`);
    return roleRow(t);
  }
  const mine=new Set(t.subs||[]),ctOwner=c=>TEACHERS.find(x=>x.ct===c&&x.id!==t.id);
  const tb=t.id?boardOfT(t):"both";
  return (t.id?roleRow(t):"")+sfSec("Teaching","Board and the subjects they teach",`
      <div class="sfx-f"><span class="sfx-l" id="sfx-bl">Board</span><div class="sfx-seg" role="radiogroup" aria-labelledby="sfx-bl">${[["both","Both boards"],["CBSE","CBSE"],["Matric","State Board"]].map(([v,l])=>`<label><input class="vh" type="radio" name="board" value="${v}" data-chg="sfBoardTog"${tb===v?" checked":""}><span>${l}</span></label>`).join("")}</div></div>
      <div class="sfx-f"><span class="sfx-l">Subjects</span><div class="sfx-pills">${ALL_SUBS().map(x=>`<label><input class="vh" type="checkbox" name="sub_${esc(x)}" data-chg="sfSubTog"${mine.has(x)?" checked":""}><span>${esc(x)}</span></label>`).join("")}</div></div>`)
    +sfSec("Classes","Pick the classes for each subject",classPicker(t))
    +sfSec("Class teacher and duties","",`
      <div class="sfx-f"><label class="sfx-l" for="sf-ct">Class teacher of</label><select id="sf-ct" name="ct">${opts([["","Not a class teacher"],...CLASSES.slice().sort((a,b)=>(b.startsWith("UKG")-a.startsWith("UKG"))||clsSort(a,b)).map(c=>{const o=ctOwner(c);return [c,c+" · "+BNAME(c)+(o?" · now "+o.n:" · free")];})],t.ct||"")}</select><p class="sfx-hint">A class has one class teacher. Picking a class that has one moves the duty here.</p></div>
      <div class="sfx-duties">${DUTIES.map(([k,l,h])=>`<label><input class="vh" type="checkbox" name="duty_${k}"${(t.duties||{})[k]?" checked":""}><span class="sfx-sw" aria-hidden="true"></span><span><b>${l}</b><small>${h}</small></span></label>`).join("")}</div>`);
}
const contactFields=(t,isT)=>`${F("sf-n","Full name",t.n," required")}${F("sf-phone","Phone",t.phone,' inputmode="tel"')}${F("sf-email","Email",t.email,' type="email"')}${F("sf-qual","Qualification",t.qual)}
    ${F("sf-addr","Address",t.addr)}${F("sf-emName","Emergency contact name",t.emName)}${F("sf-emPhone","Emergency contact phone",t.emPhone,' inputmode="tel"')}${F("sf-police","Police verification (month year)",t.police)}`;
ACT.adsEdit=d=>{const t=staffOf(d.id);if(!t)return;S.ui.adsId=t.id;const T=TEACHERS.includes(t);
  const ini=String(t.n||"").split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join("").toUpperCase();
  openModal(()=>modalFrame(`<span class="sfx-av" aria-hidden="true">${esc(ini)}</span><span>${esc(t.n)}</span>`,`<form data-form="adsSave" class="sfx">
    ${roleFields(t,T)}
    ${sfSec("Contact details","",`<div class="formgrid">${contactFields(t,T)}</div>`)}
    <div class="sfx-foot"><span class="sfx-note">Pay is changed only with the director's approval</span><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Save changes</button></div></form>`,{sub:`<span class="sfx-id">${esc(t.id)}</span> · ${T?"Faculty":"Office staff"}`}));};
function checkContact(d){
  if(!String(d.n||"").trim())return "Enter the name";
  if(d.phone&&!PHONE.test(d.phone.trim()))return "The phone number doesn't look right";
  if(d.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim()))return "The email address doesn't look right";
  return null;
}
/* applies role fields; returns what changed, in words */
function applyRole(t,d,isT){
  const out=[];
  if(!isT){if(d.okey&&t.okey!=="principal"&&t.okey!=="admin"&&d.okey!==t.okey){out.push("role "+((OFFICE_ROLES[t.okey]||{}).t||t.okey||"none")+" → "+OFFICE_ROLES[d.okey].t);t.okey=d.okey;}return out;}
  const subs=ALL_SUBS().filter(x=>d["sub_"+x]);
  if(JSON.stringify(subs)!==JSON.stringify((t.subs||[]).slice().sort())){out.push("subjects: "+(subs.join(", ")||"none"));t.subs=subs;}
  const ct=d.ct||null;
  if((t.ct||null)!==ct){
    if(ct){const o=TEACHERS.find(x=>x.ct===ct&&x.id!==t.id);if(o){o.ct=null;out.push(o.n+" is no longer class teacher of "+ct);}}
    out.push(ct?"class teacher of "+ct:"no longer a class teacher");t.ct=ct;}
  if(d.board&&d.board!==(t.id?boardOfT(t):"")){if(t.id)out.push("board: "+bLabel(d.board));t.board=d.board;}
  const du={};DUTIES.forEach(([k])=>{du[k]=!!d["duty_"+k];});
  const was=t.duties||{};const dd=DUTIES.filter(([k])=>!!was[k]!==du[k]).map(([k,l])=>(du[k]?"+ ":"− ")+l);
  if(dd.length){out.push(dd.join(", "));t.duties=du;}
  return out;
}
FORM.adsSave=d=>{if(!ADM())return;const t=staffOf(S.ui.adsId);if(!t)return;const T=TEACHERS.includes(t);
  const bad=checkContact(d);if(bad){toast(bad);return;}
  if(T&&!ALL_SUBS().some(x=>d["sub_"+x])){toast("Choose at least one subject");return;}
  const keys=["n","phone","email","qual","addr","emName","emPhone","police","tet","tetTill"].filter(k=>k in d);
  const ch=keys.filter(k=>String(t[k]||"")!==String(d[k]||"").trim());ch.forEach(k=>{t[k]=String(d[k]||"").trim();});
  const roles=applyRole(t,d,T);if(T)roles.push(...applyClasses(t,d));
  closeModal();audit(`Updated staff ${t.id} ${t.n}: ${[...roles,...(ch.length?["details: "+ch.join(", ")]:[])].join("; ")||"no change"}`,"Staff only");
  toast(roles.length||ch.length?"Saved"+(roles.length?" · "+roles[roles.length-1]:""):"Nothing changed");save();};
/* ---------- add a new staff member ---------- */
ACT.adsNew=()=>{S.ui.adsNewK=S.ui.adsNewK||"teacher";if(S.page!=="adstaff")go("adstaff");openModal(()=>{const k=S.ui.adsNewK,T=k==="teacher",t={okey:"front",duties:{}};
  return modalFrame("Add staff",`<div class="seg ad-kind">${[["teacher","Faculty (teacher)"],["office","Office staff"]].map(([v,l])=>`<button type="button" class="segbtn${k===v?" on":""}" data-act="adsNewK" data-v="${v}" aria-pressed="${k===v}">${l}</button>`).join("")}</div>
    <form data-form="adsAdd" class="sfx">
    ${sfSec("Contact details","",`<div class="formgrid">${contactFields(t,T)}</div>`)}
    ${roleFields(t,T)}
    ${sfSec("Joining and pay","Pay changes after joining need the director's approval",`<div class="formgrid">${T?F("sf-exp","Years of experience","",' type="number" min="0"'):""}
    ${F("sf-joined","Joins (month year)",new Date(DEMO_NOW).toLocaleDateString("en-IN",{month:"short",year:"numeric"}))}
    ${F("sf-basic","Monthly basic pay (₹)","",' type="number" min="0" step="100" required')}</div>`)}
    <div class="sfx-foot"><span class="sfx-note">A staff ID is given automatically</span><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Add ${T?"teacher":"office staff"}</button></div></form>`,{sub:"A staff ID is given automatically · the password is the demo one until they change it"});});};
ACT.adsNewK=d=>{S.ui.adsNewK=d.v;render(true);};
FORM.adsAdd=d=>{if(!ADM())return;const T=S.ui.adsNewK!=="office";
  const bad=checkContact(d);if(bad){toast(bad);return;}
  const basic=parseInt(d.basic,10);if(!(basic>0)){toast("Enter the monthly pay");return;}
  if(T&&!ALL_SUBS().some(x=>d["sub_"+x])){toast("Choose at least one subject");return;}
  if(!T&&!OFFICE_ROLES[d.okey]){toast("Choose an office role");return;}
  if([...TEACHERS,...OFFICE].some(x=>x.n.toLowerCase()===String(d.n).trim().toLowerCase())&&S.ui.adsDup!==d.n){S.ui.adsDup=d.n;toast(d.n+" is already on the staff list. Press Add again if this is a different person");return;}
  const taken=new Set([...TEACHERS,...OFFICE,...(typeof WORKERS!=="undefined"?WORKERS:[])].map(x=>x.id)),nums=[...taken].map(x=>+String(x).split("-")[1]||0).filter(n=>n<400);let nn=Math.max(0,...nums)+1;while(taken.has("EMP-"+String(nn).padStart(3,"0")))nn++;const id="EMP-"+String(nn).padStart(3,"0");
  const base={id,n:String(d.n).trim(),qual:String(d.qual||"").trim()||"—",joined:String(d.joined||"").trim()||"—",basic,police:String(d.police||"").trim()||"Pending",phone:String(d.phone||"").trim(),email:String(d.email||"").trim(),
    addr:String(d.addr||"").trim(),emName:String(d.emName||"").trim(),emPhone:String(d.emPhone||"").trim()};
  let rec;
  if(T){rec={...base,subs:[],exp:Math.max(0,parseInt(d.exp,10)||0),tet:String(d.tet||"").trim()||"—",tetTill:String(d.tetTill||"").trim()||"—",train:0,duties:{tt:false,et:false,obs:false},ct:null};applyRole(rec,d,true);TEACHERS.push(rec);const cl=applyClasses(rec,d);if(cl.length)rec._cl=cl[0];}
  else{rec={...base,okey:d.okey};OFFICE.push(rec);}
  LEAVE_BAL[id]={CL:12,SL:12,EL:0};
  const cl=rec._cl||"";delete rec._cl;
  closeModal();audit(`Added ${T?"faculty":"office staff"} ${id} ${rec.n}${T?" · "+rec.subs.join(", ")+(rec.ct?" · class teacher "+rec.ct:"")+(cl?" · "+cl:""):" · "+OFFICE_ROLES[rec.okey].t}`,"Staff only");
  const how=T?"Faculty tab":rec.okey==="exam"?"no login of their own (exam work is a duty the admin gives to a teacher)":"Office staff tab";
  openModal(()=>modalFrame("Staff added",`<p><b>${esc(rec.n)}</b> is added as ${T?"faculty":esc(OFFICE_ROLES[rec.okey].t)}.</p><div class="rows"><div><span>Staff ID</span><b class="mono">${id}</b></div><div><span>Login</span><b>${id} · vvm1234 · ${how}</b></div></div><p class="sub">vvm1234 is the first password. They choose their own password right after the first login. The director and principal are told by email.${T?" Subject classes are given in the timetable (subject allotment).":""}</p>`,{actions:`<button class="btn" data-act="closeModal">Done</button><button class="btn primary" data-act="adsNew">Add another</button>`}));
  save();};
ACT.adsCsv=()=>{csvDownload("staff.csv",["ID","Name","Type","Role or subjects","Phone","Email","Qualification","Joined","Emergency contact","Emergency phone"],
  [...TEACHERS.map(t=>[t.id,t.n,"Faculty",(t.subs||[]).join("; "),t.phone,t.email,t.qual,t.joined,t.emName,t.emPhone]),...OFFICE.map(o=>[o.id,o.n,"Office",o.okey,o.phone,o.email,o.qual,o.joined,o.emName,o.emPhone])]);audit("Downloaded the staff list","Staff only");};

/* ---------- subject allotment: who teaches which subject in which class ---------- */
const cellsOf=(c,s)=>{const out=[];DAYS.forEach(d=>PIDS.forEach(p=>{const x=GRID[c]&&GRID[c][d]&&GRID[c][d][p];if(x&&(s===PE?x.sub==="Games":(x.sub===s&&!x.extra)))out.push([d,p]);}));return out;};
const loadOf=id=>{let n=0;CLASSES.forEach(c=>DAYS.forEach(d=>PIDS.forEach(p=>{const x=GRID[c][d][p];if(x&&x.t===id)n++;})));return n;};
const busyAt=(id,d,p,cls)=>CLASSES.find(o=>o!==cls&&GRID[o][d][p]&&GRID[o][d][p].t===id);
const subsOfClass=c=>[...SUBJECTS[c],PE];
/* v95 · a subject given to a class from Staff and roles that the class didn't have; ASSIGN keeps it, so it comes back after each load */
const BASE_SUBS={};CLASSES.forEach(c=>{BASE_SUBS[c]=new Set(SUBJECTS[c]||[]);});
function addSubToClass(c,s){if(s===PE||!SUBJECTS[c]||SUBJECTS[c].includes(s))return;SUBJECTS[c].push(s);TTQ[c]=TTQ[c]||{};if(TTQ[c][s]==null)TTQ[c][s]=0;}
const extraSub=(c,s)=>s!==PE&&!(BASE_SUBS[c]&&BASE_SUBS[c].has(s))&&!(SENIOR(c)&&STUDENTS.some(x=>x.cls===c&&subsOf(x).includes(s)))&&!cellsOf(c,s).length;
function mergeAssignedSubs(){Object.keys(ASSIGN).forEach(k=>{const [c,s]=k.split("|");if(ASSIGN[k]&&CLASSES.includes(c))addSubToClass(c,s);});}
{const od=deriveAll;deriveAll=function(){const r=od.apply(this,arguments);try{mergeAssignedSubs();}catch(e){console.error(e);}return r;};}
try{mergeAssignedSubs();}catch(e){}
const BOARD_OPTS=[["Matric","State Board"],["CBSE","CBSE"],["both","Both boards"]];
const bLabel=b=>b==="CBSE"?"CBSE":b==="Matric"?"State Board":"Both boards";
const boardOfT=t=>typeof staffBoard==="function"?staffBoard(t):(t.board||"both");
const SUBN=s=>s===PE?"Physical Education":s;
const ini=n=>String(n||"?").replace(/^(dr|mr|mrs|ms)\.?\s+/i,"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const MAXP=32;
const loadBar=n=>`<span class="al-load"><i style="width:${Math.min(100,n/MAXP*100)}%" class="${n>MAXP?"over":n>28?"high":""}"></i></span><small>${n} of ${MAXP} periods</small>`;
function missing(){const out=[];CLASSES.slice().sort(clsSort).forEach(c=>subsOfClass(c).forEach(s=>{const cur=ASSIGN[c+"|"+s]||teacherFor(c,s);if(!cur||!TEACHERS.some(t=>t.id===cur))if(cellsOf(c,s).length)out.push([c,s]);}));return out;}
PAGES.adallot={name:"Subject allotment",icon:"grid",mod:"core",title:"Subject allotment",sub:"Who teaches which subject in each class. Tap a subject to change its teacher.",
  view(){
    if(!CLASSES.length)return note("No classes yet","Add a class in Class management first. Subjects and teachers are given class by class.","blue");
    /* v95 · clean layout, same look as the staff window */
    const v=tab("alv","class")==="byt"?"byt":"class";
    const seg=(items,cur,attr)=>`<div class="sfx-seg al-sw" role="radiogroup">${items.map(([k,l])=>`<label><input class="vh" type="radio" name="${attr.name}" value="${k}"${attr.extra||""}${cur===k?" checked":""}><span>${l}</span></label>`).join("")}</div>`;
    const viewSw=`<div class="sfx-seg al-sw" role="group" aria-label="View">${[["class","By class"],["byt","By teacher"]].map(([k,l])=>`<label><input class="vh" type="radio" name="alv" value="${k}" data-chg="alV"${v===k?" checked":""}><span>${l}</span></label>`).join("")}</div>`;
    const miss=missing();
    const missNote=miss.length?`<div class="alx-miss"><div><b>${miss.length} subject${miss.length>1?"s have":" has"} no teacher</b><span>Tap one to choose a teacher</span></div><div class="alx-chips">${miss.slice(0,12).map(([c,s])=>`<button class="alx-chip" data-act="alPick" data-c="${c}" data-s="${esc(s)}">${c} · ${esc(SUBN(s))}</button>`).join("")}${miss.length>12?`<span class="sub">+${miss.length-12} more</span>`:""}</div></div>`:"";
    const ord=(a,b)=>(b.startsWith("UKG")-a.startsWith("UKG"))||clsSort(a,b);
    if(v==="byt"){
      const list=TEACHERS.filter(t=>!t.left).sort((a,b)=>a.n.localeCompare(b.n)),tid=list.some(t=>t.id===S.ui.alt)?S.ui.alt:list[0].id,t=list.find(x=>x.id===tid),b=boardOfT(t);
      const subs=t.subs||[],cls=CLASSES.slice().sort(ord).filter(c=>b==="both"||boardOf(c)===b);
      const groups=subs.map(s=>{const L=cls.filter(c=>subsOfClass(c).includes(s));let mineN=0;
        const tiles=L.map(c=>{const cur=ASSIGN[c+"|"+s]||teacherFor(c,s),mine=cur===t.id;if(mine)mineN++;
          return `<button type="button" class="sfx-tile${mine?" on":cur?"":" free"}" data-act="alTile" data-c="${c}" data-s="${esc(s)}" aria-pressed="${mine}" title="${c} · ${mine?"teaching":cur?esc(nameOf(cur)):"no teacher"}"><b>${c}</b><small>${mine?"Teaching":cur?esc(nameOf(cur)):"No teacher"}</small></button>`;}).join("");
        return `<div class="sfx-card"><div class="sf-cgh"><div><b>${esc(SUBN(s))}</b><span class="sfx-cnt">${mineN?mineN+" class"+(mineN>1?"es":""):"No class yet"}</span></div></div>${tiles?`<div class="sfx-tiles">${tiles}</div>`:'<p class="sfx-hint">No class on this board has this subject.</p>'}</div>`;}).join("");
      const odd=Object.keys(ASSIGN).filter(k=>ASSIGN[k]===t.id&&b!=="both"&&boardOf(k.split("|")[0])!==b);
      const n=loadOf(t.id);
      return page(`<div class="alx-bar">${viewSw}<div class="field alx-pick"><label class="vh" for="ui-alt">Teacher</label><select id="ui-alt" data-chg="alT">${list.map(x=>`<option value="${x.id}"${x.id===tid?" selected":""}>${esc(x.n)} · ${loadOf(x.id)} periods</option>`).join("")}</select></div></div>
        ${missNote}
        <section class="alx-who"><span class="sfx-av">${ini(t.n)}</span><div class="alx-wm"><h2>${esc(t.n)}</h2><p>${esc(t.id)}${t.ct?" · class teacher of "+esc(t.ct):""}</p>
          <div class="alx-sp">${subs.map(x=>`<span>${esc(SUBN(x))}</span>`).join("")||'<span class="none">No subjects yet</span>'}</div></div>
          <div class="alx-load"><b>${n}</b><small>periods a week</small>${loadBar(n)}</div>
          <div class="alx-wa"><span class="sfx-l">Teaches in</span>${seg([["both","Both boards"],["CBSE","CBSE"],["Matric","State Board"]],b,{name:"altb",extra:` data-chg="alTB" data-id="${t.id}"`})}<button class="btn" data-act="alSubs" data-id="${t.id}">Change subjects</button></div></section>
        ${odd.length?note("Classes on the other board",esc(t.n)+" still teaches "+odd.map(k=>k.replace("|"," ")).join(", ")+". Give those classes to someone else, or set Teaches in to Both boards.","red"):""}
        ${subs.length?`<div class="alx-head"><p class="sfx-hint"><b>Tap a class</b> to give it to ${esc(t.n.split(" ")[0])}. Tap a filled one to hand it to someone else.</p><div class="sfx-legend"><span><i class="on"></i>Teaching</span><span><i></i>Another teacher</span><span><i class="free"></i>No teacher</span></div></div><div class="alx-groups">${groups}</div>`:note("No subjects","Give this teacher subjects first with Change subjects.","blue")}`);
    }
    const cb=["CBSE","Matric"].includes(S.ui.alcb)?S.ui.alcb:"both";
    const all=CLASSES.slice().sort(ord).filter(x=>cb==="both"||(boardOf(x)==="CBSE"?"CBSE":"Matric")===cb),c=all.includes(S.ui.alc)?S.ui.alc:all[0],ix=all.indexOf(c);
    const cards=subsOfClass(c).map(s=>{const cur=ASSIGN[c+"|"+s]||teacherFor(c,s),t=TEACHERS.find(x=>x.id===cur),n=cellsOf(c,s).length;
      const free=s===PE?cellsOf(c,s).filter(([d,p])=>!GRID[c][d][p].t).length:0;
      return `<button type="button" class="alx-card${t?"":" none"}" data-act="alPick" data-c="${c}" data-s="${esc(s)}" aria-label="Change the ${esc(SUBN(s))} teacher of ${c}">
        <div class="alx-ch"><b>${esc(SUBN(s))}</b><span class="alx-per">${n} a week${s===PE?" · Games":""}</span></div>
        <div class="alx-t">${t?`<span class="sfx-av sm">${ini(t.n)}</span><span class="alx-tn"><b>${esc(t.n)}</b><small>${loadOf(t.id)} periods a week in all</small></span>`:`<span class="sfx-av sm none">?</span><span class="alx-tn"><b>No teacher yet</b><small>Tap to choose one</small></span>`}<span class="alx-go">${t?"Change":"Choose"}</span></div>
        ${free?`<small class="alx-warn">${free} Games period${free>1?"s":""} without a P.E.T</small>`:""}</button>`;}).join("");
    const none=subsOfClass(c).filter(s=>{const cur=ASSIGN[c+"|"+s]||teacherFor(c,s);return !cur||!TEACHERS.some(t=>t.id===cur);}).length;
    const ct=TEACHERS.find(x=>x.ct===c);
    return page(`<div class="alx-bar">${viewSw}${seg([["both","All boards"],["CBSE","CBSE"],["Matric","State Board"]],cb,{name:"alcb",extra:' data-chg="alCB"'})}</div>
      ${missNote}
      <section class="alx-cls"><div class="alx-step"><button class="btn" data-act="alStep" data-n="-1"${ix>0?"":" disabled"} aria-label="Previous class">‹</button>
        <div class="field"><label class="vh" for="al-c">Class</label><select id="al-c" data-chg="alC">${all.map(x=>`<option value="${x}"${x===c?" selected":""}>${x} · ${BNAME(x)}</option>`).join("")}</select></div>
        <button class="btn" data-act="alStep" data-n="1"${ix<all.length-1?"":" disabled"} aria-label="Next class">›</button></div>
        <div class="alx-stats"><span><b>${subsOfClass(c).length}</b> subjects</span><span class="${none?"bad":"good"}">${none?`<b>${none}</b> without a teacher`:"Every subject has a teacher"}</span><span>Class teacher <b>${ct?esc(ct.n):"none"}</b></span></div></section>
      <div class="alx-grid">${cards}</div>
      <p class="sfx-hint alx-foot">When you change a teacher, the new one takes every period of that subject in this class's timetable at once. If they are busy at one of those periods, you are told first.</p>`);
  }};
ACT.alV=(d,el)=>{S.ui.alv=el.value;render(true);};
ACT.alCB=(d,el)=>{S.ui.alcb=el.value;render(true);};
ACT.alC=(d,el)=>{S.ui.alc=el.value;render(true);};
ACT.alStep=d=>{const cb=["CBSE","Matric"].includes(S.ui.alcb)?S.ui.alcb:"both",all=CLASSES.slice().sort((a,b)=>(b.startsWith("UKG")-a.startsWith("UKG"))||clsSort(a,b)).filter(x=>cb==="both"||(boardOf(x)==="CBSE"?"CBSE":"Matric")===cb),i=all.indexOf(all.includes(S.ui.alc)?S.ui.alc:all[0])+(+d.n);if(all[i]){S.ui.alc=all[i];render(true);}};
/* choose a teacher: the best choices first (teaches the subject, free at those periods, fewer periods) */
ACT.alPick=d=>{const c=d.c,s=d.s;S.ui.alPickAll=false;S.ui.alPk=[c,s];openModal(pickModal);};
ACT.alPickAll=()=>{S.ui.alPickAll=true;openModal(pickModal);};
function pickModal(){
  const [c,s]=S.ui.alPk||[];if(!c)return "";
  const cur=ASSIGN[c+"|"+s]||teacherFor(c,s),cells=cellsOf(c,s);
  const info=t=>{const busy=cells.filter(([d,p])=>busyAt(t.id,d,p,c)).length,b=boardOfT(t);return {t,busy,n:loadOf(t.id),fits:(t.subs||[]).includes(s),board:b==="both"||b===boardOf(c)};};
  const rank=x=>(x.t.id===cur?-1e6:0)+(x.board?0:5e4)+x.busy*1000+x.n;
  const subT=TEACHERS.filter(t=>(t.subs||[]).includes(s)).map(info).sort((a,b)=>rank(a)-rank(b));
  const others=S.ui.alPickAll?TEACHERS.filter(t=>!(t.subs||[]).includes(s)).map(info).sort((a,b)=>rank(a)-rank(b)):[];
  const row=x=>`<button type="button" class="al-opt${x.t.id===cur?" cur":""}" data-act="alChoose" data-id="${x.t.id}"${x.t.id===cur?" disabled":""}>
      <span class="al-av">${ini(x.t.n)}</span><span class="grow"><b>${esc(x.t.n)}</b><small>${(x.t.subs||[]).map(y=>esc(SUBN(y))).join(", ")}</small>${loadBar(x.n)}</span>
      <span class="al-tag">${x.t.id===cur?pill("Teaching now","info"):!x.board?pill("Other board","warn"):x.busy?pill("Busy at "+x.busy+" period"+(x.busy>1?"s":""),"warn"):pill("Free at all "+cells.length,"ok")}</span></button>`;
  return modalFrame(`${esc(SUBN(s))} in ${c}`,`<p class="sub" style="margin-top:0">Choose who teaches it. The best choices are at the top.</p>
    <div class="al-opts">${subT.map(row).join("")||'<p class="sub">No teacher has this subject yet.</p>'}</div>
    ${S.ui.alPickAll?(others.length?`<h4 style="margin:14px 0 6px">Other teachers</h4><div class="al-opts">${others.map(row).join("")}</div>`:""):`<button class="btn sm" data-act="alPickAll" style="margin-top:10px">Show teachers of other subjects too</button>`}`,
    {actions:`<button class="btn" data-act="closeModal">Close</button>`});
}
ACT.alChoose=d=>{const [c,s]=S.ui.alPk||[];closeModal();if(c)allotTo(c,s,d.id);};
ACT.alT=(d,el)=>{S.ui.alt=el.value;render(true);};
/* change which subjects a teacher teaches, right here */
ACT.alSubs=d=>{if(!ADM())return;const t=TEACHERS.find(x=>x.id===d.id);if(!t)return;S.ui.alSubT=t.id;S.ui.alSubSel=[...(t.subs||[])];openModal(subsModal);};
function subsModal(){const t=TEACHERS.find(x=>x.id===S.ui.alSubT);if(!t)return "";const sel=new Set(S.ui.alSubSel||[]);
  const teaching=s=>Object.keys(ASSIGN).filter(k=>ASSIGN[k]===t.id&&k.split("|")[1]===s).map(k=>k.split("|")[0]);
  return modalFrame(`Subjects of ${esc(t.n)}`,`<p class="sub" style="margin-top:0">Tap to add or remove a subject. Then give classes in By class or By teacher.</p>
    <div class="al-subpick">${ALL_SUBS().map(s=>{const on=sel.has(s),cls=teaching(s);return `<button type="button" class="al-sp${on?" on":""}" data-act="alSubTog" data-s="${esc(s)}" aria-pressed="${on}"><b>${on?"✓ ":""}${esc(SUBN(s))}</b>${cls.length?`<small>teaches ${cls.join(", ")}</small>`:""}</button>`;}).join("")}</div>
    ${[...sel].length?"":'<p style="color:var(--red)">Choose at least one subject.</p>'}`,
    {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="alSubSave"${sel.size?"":" disabled"}>Save subjects</button>`});}
ACT.alSubTog=d=>{const a=S.ui.alSubSel||[],i=a.indexOf(d.s);if(i>=0)a.splice(i,1);else a.push(d.s);S.ui.alSubSel=a;openModal(subsModal);};
ACT.alSubSave=()=>{if(!ADM())return;const t=TEACHERS.find(x=>x.id===S.ui.alSubT);if(!t)return;const now=S.ui.alSubSel||[];if(!now.length)return;
  const removed=(t.subs||[]).filter(s=>!now.includes(s)),still=Object.keys(ASSIGN).filter(k=>ASSIGN[k]===t.id&&removed.includes(k.split("|")[1]));
  if(still.length&&S.ui.alSubOk!==t.id+now.join()){S.ui.alSubOk=t.id+now.join();toast(`${t.n} still teaches ${still.map(k=>k.replace("|"," ")).join(", ")}. Give those classes to someone else, or press Save again to keep them as they are`);return;}
  const was=(t.subs||[]).join(", ");t.subs=ALL_SUBS().filter(s=>now.includes(s));closeModal();
  audit(`Changed ${t.n}'s subjects: ${was||"none"} → ${t.subs.join(", ")}`,"Staff only");toast(t.n+": "+t.subs.map(SUBN).join(", "));save();};
ACT.alTB=(d,el)=>{if(!ADM())return;const t=TEACHERS.find(x=>x.id===d.id);if(!t)return;const was=boardOfT(t);t.board=el.value;
  audit(`Set ${t.n}'s board: ${bLabel(was)} → ${bLabel(el.value)}`,"Staff only");toast(t.n+": "+bLabel(el.value));save();render(true);};
ACT.alTile=d=>{if(!ADM())return;const t=TEACHERS.find(x=>x.id===S.ui.alt)||TEACHERS.slice().sort((a,b)=>a.n.localeCompare(b.n))[0];const k=d.c+"|"+d.s,cur=ASSIGN[k]||teacherFor(d.c,d.s);
  if(cur!==t.id){allotTo(d.c,d.s,t.id);return;}
  /* taking a class away: someone else must take it */
  const others=TEACHERS.filter(x=>x.id!==t.id&&(x.subs||[]).includes(d.s));
  if(!others.length){toast("No other teacher teaches "+d.s+". Add one in Staff and roles first.");return;}
  S.ui.alBack=[d.c,d.s];
  openModal(()=>modalFrame(`Who takes ${d.c} ${d.s===PE?"P.E.":esc(d.s)} instead?`,`<div class="field"><label for="al-back">Teacher</label><select id="al-back">${others.map(x=>`<option value="${x.id}">${esc(x.n)} · ${loadOf(x.id)} periods · ${bLabel(boardOfT(x))}</option>`).join("")}</select></div>`,
    {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="alBackGo">Give the class</button>`}));};
ACT.alBackGo=()=>{const [c,s]=S.ui.alBack||[];const id=(document.getElementById("al-back")||{}).value;closeModal();if(c&&id)allotTo(c,s,id);};
function allotTo(c,s,tid){if(!ADM())return;const t=TEACHERS.find(x=>x.id===tid);if(!t)return;
  const was=ASSIGN[c+"|"+s]||teacherFor(c,s);if(was===t.id)return;
  const hits=cellsOf(c,s).map(([dd,p])=>[dd,p,busyAt(t.id,dd,p,c)]).filter(x=>x[2]);
  const bo=boardOfT(t);if(bo!=="both"&&bo!==boardOf(c)&&S.ui.alBoardOk!==t.id+c){S.ui.alBoardOk=t.id+c;toast(`${t.n} is set to ${bLabel(bo)}, and ${c} is ${BNAME(c)}. Choose again to give it anyway`);render(true);return;}
  if(!hits.length){doAllot(c,s,t.id,was,0);return;}
  S.ui.alPend=[c,s,t.id,was,hits.length];
  openModal(()=>modalFrame(s===PE?"Some Games periods stay without a P.E.T":"This makes a clash in the timetable",
    `<p><b>${esc(t.n)}</b> already teaches at ${hits.length} of these periods:</p><p class="sub">${hits.slice(0,10).map(([dd,p,o])=>`${dd} ${p} (${o})`).join(" · ")}${hits.length>10?" …":""}</p>
     <p>${s===PE?"Those Games periods will have no P.E. teacher.":"Save anyway, and the timetable in-charge moves those periods? Or choose another teacher."}</p>`,
    {actions:`<button class="btn" data-act="alNo">Choose another</button><button class="btn primary" data-act="alYes">Save anyway</button>`}));};
ACT.alNo=()=>{S.ui.alPend=null;closeModal();render(true);};
ACT.alYes=()=>{const p=S.ui.alPend;if(!p)return;S.ui.alPend=null;closeModal();doAllot(...p);};
function doAllot(c,s,id,was,clash){
  ASSIGN[c+"|"+s]=id;
  /* the timetable follows now on this screen; the server does the same for everyone */
  cellsOf(c,s).forEach(([d,p])=>{const x=GRID[c][d][p];x.t=s===PE&&busyAt(id,d,p,c)?null:id;});
  const t=TEACHERS.find(x=>x.id===id);
  audit(`Subject allotment: ${c} ${s} → ${t.n}${was?" (was "+nameOf(was)+")":""}`,"Staff only");
  toast(`${c} ${s===PE?"P.E.":s}: ${t.n}${clash&&s!==PE?" · "+clash+" period"+(clash>1?"s":"")+" clash, tell the timetable in-charge":""}`);save();
}

/* ---------- logins and security ---------- */
const ACC={rows:[],loaded:false,loading:false,err:""};
window.vvAccReload=()=>{ACC.loaded=false;};
async function accLoad(force){if(ACC.loading||(!force&&ACC.loaded&&Date.now()-ACC.at<15000))return;ACC.loading=true;
  try{const r=await apiCall("GET","/api/admin/accounts");ACC.rows=r.rows||[];ACC.loaded=true;ACC.err="";ACC.at=Date.now();}catch(e){ACC.err=e.message;}ACC.loading=false;render(true);}
PAGES.adsec={name:"Logins and security",icon:"lock",mod:"core",title:"Logins and security",sub:"Reset a forgotten password, lock a login that should not be used, or sign someone out of every device.",
  view(){
    accLoad();
    if(!ACC.loaded)return page(ACC.err?note("Couldn't load the logins",esc(ACC.err),"red"):card(`<div class="empty">Loading logins…</div>`));
    const k=tab("aaK","staff"),qq=String(tab("aaQ","")).toLowerCase().trim();
    const of={staff:a=>["principal","office","teacher","director"].includes(a.kind),parent:a=>a.kind==="parent",student:a=>a.kind==="student",locked:a=>a.locked,live:a=>a.sessions>0};
    const list=ACC.rows.filter(a=>of[k](a)&&(!qq||(a.name+" "+a.uid+" "+a.who).toLowerCase().includes(qq)));
    const lim=+(S.ui.aaLim||50),shown=list.slice(0,lim);
    const unameBtn=a=>a.loginName?`<button class="btn sm" data-act="aaUname" data-k="${esc(a.key)}">Reset username</button>`:"";
    const acts=a=>a.protect?`<div class="acts"><span class="sub">${a.kind==="director"?"changed by the director only":"your own login · use My account"}</span>${unameBtn(a)}</div>`
      :`<div class="acts"><button class="btn sm" data-act="aaReset" data-k="${esc(a.key)}">Reset password</button><button class="btn sm${a.locked?" primary":""}" data-act="aaLock" data-k="${esc(a.key)}" data-on="${a.locked?0:1}">${a.locked?"Unlock":"Lock"}</button>${a.sessions?`<button class="btn sm" data-act="aaOut" data-k="${esc(a.key)}">Sign out</button>`:""}${unameBtn(a)}</div>`;
    const st=a=>(a.locked?pill("Locked","bad")+" ":"")+(a.sessions?pill("Signed in"+(a.sessions>1?" on "+a.sessions:""),"ok"):"")+`<div class="sub">Password: ${esc(a.pw)}</div>`+(a.loginName?`<div class="sub">Logs in as: <b>${esc(a.loginName)}</b></div>`:"");
    const cnt=x=>ACC.rows.filter(of[x]).length;
    return page(`<div class="grid g4">${stat("Logins",ACC.rows.length,"staff, parents and students")}${stat("Signed in now",cnt("live"),"people")}${stat("Locked",cnt("locked"),"logins",{tone:cnt("locked")?"red":""})}${stat("Still on the demo password",ACC.rows.filter(a=>a.pw==="demo password").length,"should be changed",{tone:"red"})}</div>
      <div class="seg ad-seg">${[["staff","Staff"],["parent","Parents"],["student","Students"],["live","Signed in"],["locked","Locked"]].map(([v,l])=>`<button class="segbtn${k===v?" on":""}" data-ui="aaK:${v}" aria-pressed="${k===v}">${l} <small>${cnt(v)}</small></button>`).join("")}</div>
      <div class="ad-bar"><div class="field"><label for="ui-aaQ">Search</label><input id="ui-aaQ" type="search" data-set="aaQ" value="${esc(tab("aaQ",""))}" placeholder="Name or login ID"></div><div class="row ad-btns"><button class="btn" data-act="aaRefresh">Refresh</button></div></div>
      ${mob(`<div class="ec-mlist">${shown.map(a=>`<div class="ec-mrow ad-acc"><div><b>${esc(a.name)}</b><span>${esc(a.uid)} · ${esc(a.who)}</span>${st(a)}</div>${acts(a)}</div>`).join("")}</div>`)}
      ${desk(table(["Name","Login ID","Who","Status","Action"],shown.map(a=>`<tr><td><b>${esc(a.name)}</b></td><td class="mono">${esc(a.uid)}${a.kind==="parent"?" <span class='sub'>parent</span>":a.kind==="student"?" <span class='sub'>student</span>":""}</td><td class="wrap">${esc(a.who)}</td><td>${st(a)}</td><td>${acts(a)}</td></tr>`),820))}
      ${list.length>shown.length?`<button class="btn" data-act="aaMore">Show ${Math.min(50,list.length-shown.length)} more</button>`:""}
      ${note("How this is kept safe","A reset makes a new one-time password and signs the person out everywhere; tell them to change it after logging in (My account → Password). A locked login can't be used until you unlock it. Every reset, lock and sign-out is written in History.","blue")}`);
  }};
ACT.aaMore=()=>{S.ui.aaLim=(+(S.ui.aaLim||50))+50;render(true);};
ACT.aaRefresh=()=>accLoad(true);
const accOf=k=>ACC.rows.find(a=>a.key===k);
ACT.aaReset=d=>{const a=accOf(d.k);if(!a)return;openModal(()=>modalFrame("Reset the password?",`<p>A new password is made for <b>${esc(a.name)}</b> (${esc(a.uid)}${a.kind==="parent"?", parent login":a.kind==="student"?", student login":""}). Their old password stops working and they are signed out.</p>`,
  {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="aaResetYes" data-k="${esc(a.key)}">Reset password</button>`}));};
ACT.aaResetYes=async d=>{const a=accOf(d.k);if(!a)return;try{const r=await apiCall("POST","/api/admin/reset",{key:a.key});
  openModal(()=>modalFrame("New password",`<p>Give this to <b>${esc(a.name)}</b>. It is shown only once.</p><div class="ad-pw mono">${esc(r.password)}</div><div class="rows"><div><span>Login</span><b>${esc(a.uid)}${a.kind==="parent"?" · Parent tab":a.kind==="student"?" · Student (Parent tab)":""}</b></div></div><p class="sub">Ask them to change it after logging in.</p>`,{actions:`<button class="btn primary" data-act="closeModal">Done</button>`}));
  accLoad(true);}catch(e){toast(e.message);}};
ACT.aaLock=async d=>{const a=accOf(d.k);if(!a)return;try{await apiCall("POST","/api/admin/lock",{key:a.key,on:d.on==="1"});toast(d.on==="1"?a.name+" can't log in now":a.name+" can log in again");accLoad(true);}catch(e){toast(e.message);}};
ACT.aaOut=async d=>{const a=accOf(d.k);if(!a)return;try{const r=await apiCall("POST","/api/admin/signout",{key:a.key});toast(`Signed out on ${r.n} device${r.n===1?"":"s"}`);accLoad(true);}catch(e){toast(e.message);}};
ACT.aaUname=d=>{const a=accOf(d.k);if(!a)return;openModal(()=>modalFrame("Reset username?",`<p>Clear the custom username for <b>${esc(a.name)}</b>. They will log in with their ID <b>${esc(a.uid)}</b> again, and can set a new one from their profile.</p>`,
  {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="aaUnameYes" data-k="${esc(a.key)}">Reset username</button>`}));};
ACT.aaUnameYes=async d=>{const a=accOf(d.k);if(!a)return;try{await apiCall("POST","/api/admin/username",{key:a.key});closeModal();toast("Username reset · "+a.name+" logs in with "+a.uid+" again");accLoad(true);}catch(e){toast(e.message);}};

/* ---------- backups ---------- */
const BAK={rows:[],loaded:false,loading:false,folder:""};
async function bakLoad(force){if(BAK.loading||(!force&&BAK.loaded))return;BAK.loading=true;try{const r=await apiCall("GET","/api/admin/backups");BAK.rows=r.rows||[];BAK.folder=r.folder||"";BAK.loaded=true;}catch(e){BAK.err=e.message;}BAK.loading=false;render(true);}
PAGES.adbak={name:"Backups",icon:"clip",mod:"core",title:"Backups",sub:"A backup is a full copy of the school's data at that moment. Open any backup as a sheet, or save it as a PDF.",
  /* 2 Jan 2027 (user's request): a backup opens as a readable sheet and saves as a PDF (no raw files to download) */
  view(){
    bakLoad();
    const rows=BAK.rows||[],last=rows[0],old=!last||Date.now()-last.at>864e5;
    const d=t=>new Date(t),day=t=>d(t).toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"}),tm=t=>d(t).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
    return `<div class="ax">
      <section class="ax-hero ax-bak">
        <div class="ax-hi"><small>Backups</small><h2>${last?"Last backup "+when(last.at):"No backup yet"}</h2><p>${last?(old?"It is more than a day old. Make a fresh one before big changes.":"Your data is copied. Make another one before big changes."):"Make the first backup now. It takes a few seconds."}</p></div>
        <div class="ax-hact"><button class="btn primary" data-act="adBackup">${svg("clip")} Make a backup now</button>
          <button class="btn" data-act="bkSheet" data-f="">${svg("grid")} Current records as a sheet</button><button class="btn" data-act="bkPdf" data-f="">${svg("doc")} PDF</button></div>
      </section>
      <section class="ax-card"><header><h3>Saved backups</h3><span class="ax-badge">${BAK.loaded?rows.length+" kept":"loading…"}</span></header>
        ${!BAK.loaded?`<div class="empty">Loading backups…</div>`:rows.length?`<ul class="ax-baks">${rows.map((b,i)=>`<li><span class="ax-ic">${svg("clip")}</span><div class="ax-bi"><b>${day(b.at)}</b><small>${tm(b.at)} · ${fmtSize(b.size)}${i===0?" · newest":""}</small></div>
            <div class="ax-ba"><button class="btn sm" data-act="bkSheet" data-f="${esc(b.file)}">${svg("grid")} Sheet</button><button class="btn sm" data-act="bkPdf" data-f="${esc(b.file)}">${svg("doc")} PDF</button></div></li>`).join("")}</ul>`
          :`<div class="ax-empty">${svg("clip")}<b>No backups yet</b><span>Press “Make a backup now”. A backup is also made every day by itself.</span></div>`}
      </section>
      <p class="ax-foot">${svg("shield")}<span>Backups stay on the school's server. A sheet or PDF shows the students, staff and classes in it, without passwords or Aadhaar numbers.</span></p>
    </div>`;
  }};
/* ---- a backup (or the current records) as a sheet, and as a PDF ---- */
const SH={f:null,data:null,err:"",loading:false};
async function shLoad(f){SH.f=f;SH.data=null;SH.err="";SH.loading=true;
  try{SH.data=await apiCall("GET","/api/admin/backup/sheet"+(f?"?f="+encodeURIComponent(f):""));}catch(e){SH.err=e.message||"Couldn't open it.";}finally{SH.loading=false;}}
const SH_COLS={students:[["id","Adm. no."],["name","Name"],["cls","Class"],["roll","Roll"],["gender","Gender"],["dob","Date of birth"],["father","Father"],["mother","Mother"],["phone","Phone"]],
  staff:[["id","Code"],["name","Name"],["role","Role"],["subs","Subjects"],["phone","Phone"],["email","Email"]],
  classes:[["cls","Class"],["board","Board"],["ct","Class teacher"],["room","Room"],["students","Students"]]};
const SH_NAME={students:"Students",staff:"Staff",classes:"Classes"};
const j=(...x)=>x.filter(v=>v!=null&&v!=="").join(" · ");
const SH_CARD={students:r=>[r.name,j(r.id,r.cls,r.roll?"roll "+r.roll:"",r.gender),j(r.father&&"Father "+r.father,r.phone,r.dob&&"born "+r.dob)],
  staff:r=>[r.name,j(r.id,r.role),j(r.subs,r.phone,r.email)],classes:r=>[r.cls+" · "+r.board,j(r.students+" students",r.room&&"room "+r.room),r.ct?"Class teacher "+r.ct:"No class teacher"]};
const fmtMade=iso=>{const d=new Date(iso);return d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})+", "+d.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});};
const shTitle=()=>SH.f?"Backup · "+(SH.data?fmtMade(SH.data.made):""):"Current records";
function shBody(){
  if(SH.loading||(!SH.data&&!SH.err))return `<div class="empty">Opening…</div>`;
  if(SH.err)return note("Couldn't open it",esc(SH.err),"red");
  const D=SH.data,t=tab("shT","students"),qq=String(tab("shQ","")).toLowerCase().trim();
  const list=(D[t]||[]).filter(r=>!qq||Object.values(r).join(" ").toLowerCase().includes(qq));
  const sum=[["Students",D.counts.students],["Staff",D.counts.staff],["Faculty",D.counts.faculty],["Office",D.counts.office],["Classes",D.counts.classes]];
  return `<div class="sh">
    <div class="sh-sum">${sum.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join("")}</div>
    <div class="sh-bar"><div class="seg" role="group" aria-label="Sheet">${Object.keys(SH_NAME).map(k=>`<button type="button" class="segbtn${t===k?" on":""}" data-ui="shT:${k}" aria-pressed="${t===k}">${SH_NAME[k]} <small>${(D[k]||[]).length}</small></button>`).join("")}</div>
      <input type="search" class="sh-q" data-set="shQ" value="${esc(tab("shQ",""))}" placeholder="Search this sheet" aria-label="Search this sheet"></div>
    ${list.length?`<ul class="sh-cards">${list.slice(0,300).map(r=>{const [a,b,c2]=SH_CARD[t](r);return `<li><b>${esc(a)}</b><span>${esc(b)}</span>${c2?`<small>${esc(c2)}</small>`:""}</li>`;}).join("")}</ul><div class="sh-wrap"><table class="sh-tb"><thead><tr><th>#</th>${SH_COLS[t].map(([,h])=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${list.slice(0,500).map((r,i)=>`<tr><td class="sh-n">${i+1}</td>${SH_COLS[t].map(([k])=>`<td>${esc(String(r[k]==null?"":r[k]))||"<span class='sub'>—</span>"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${list.length>500?`<p class="sub">Showing 500 of ${list.length}. The PDF has all of them.</p>`:""}`
      :`<div class="ax-empty"><b>${qq?"Nothing matches":"Nothing here"}</b><span>${qq?"Try another word.":"This sheet is empty in "+(SH.f?"this backup":"the records")+"."}</span></div>`}
  </div>`;
}
const shModal=()=>modalFrame(esc(shTitle()),shBody(),{sub:SH.data?(SH.f?"Backup made ":"As of ")+fmtMade(SH.data.made)+" · read only":"",actions:`<button type="button" class="btn" data-act="closeModal">Close</button><button type="button" class="btn primary" data-act="bkPdf" data-f="${esc(SH.f||"")}">${svg("doc")} Save as PDF</button>`});
ACT.bkSheet=async d=>{S.ui.shT="students";S.ui.shQ="";const f=d.f||"";openModal(shModal,{wide:true});await shLoad(f);if(S.overlay&&S.overlay.fn===shModal)render(true);};
ACT.bkPdf=async d=>{const f=d.f||"";if(SH.f!==f||!SH.data){toast("Preparing the PDF…");await shLoad(f);}
  if(SH.err){toast(SH.err);return;}const D=SH.data,made=fmtMade(D.made);
  const sec=k=>`<h2>${SH_NAME[k]} <span>${(D[k]||[]).length}</span></h2>${(D[k]||[]).length?`<table><thead><tr><th>#</th>${SH_COLS[k].map(([,h])=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${D[k].map((r,i)=>`<tr><td>${i+1}</td>${SH_COLS[k].map(([c])=>`<td>${esc(String(r[c]==null?"":r[c]))}</td>`).join("")}</tr>`).join("")}</tbody></table>`:`<p class="none">None.</p>`}`;
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Vidyaa Vikas · ${esc(shTitle())}</title><style>
    @page{size:A4 landscape;margin:12mm}html,body{background:#fff;color-scheme:light}body{font:11px/1.4 Inter,system-ui,sans-serif;color:#2B3320;margin:0}td{background:#fff}
    header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #526135;padding-bottom:8px;margin-bottom:10px}
    header h1{font-size:18px;margin:0;color:#4F5E34}header p{margin:2px 0 0;color:#6A4F3B}
    .sum{display:flex;gap:8px;margin:0 0 12px}.sum div{border:1px solid #D3C49E;border-radius:8px;padding:6px 10px}.sum b{display:block;font-size:15px}
    h2{font-size:13px;margin:16px 0 6px;color:#4F5E34}h2 span{font-weight:500;color:#6A4F3B}
    table{border-collapse:collapse;width:100%;page-break-inside:auto}tr{page-break-inside:avoid}th{background:#ECE4D5;text-align:left}
    th,td{border:1px solid #D3C49E;padding:4px 6px;vertical-align:top}tbody tr:nth-child(even) td{background:#FAF7F0}.none{color:#6A4F3B}
    footer{margin-top:14px;color:#6A4F3B;font-size:10px}</style></head><body>
    <header><div><h1>Vidyaa Vikas Educational Institution</h1><p>${SH.f?"Backup made ":"Current records as of "}${esc(made)}</p></div><p>Printed ${esc(fmtMade(new Date().toISOString()))}</p></header>
    <div class="sum">${[["Students",D.counts.students],["Staff",D.counts.staff],["Faculty",D.counts.faculty],["Office",D.counts.office],["Classes",D.counts.classes]].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join("")}</div>
    ${["classes","staff","students"].map(sec).join("")}<footer>Read-only copy from the school ERP. Passwords and Aadhaar numbers are not included.</footer></body></html>`;
  const f0=document.createElement("iframe");f0.setAttribute("aria-hidden","true");f0.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";document.body.appendChild(f0);
  const w=f0.contentWindow;w.document.open();w.document.write(html);w.document.close();
  setTimeout(()=>{try{w.focus();w.print();}catch(e){toast("Couldn't open the print window");}setTimeout(()=>f0.remove(),60000);},300);
  toast("Choose “Save as PDF” in the print window");};
ACT.adBackup=async()=>{if(S.page!=="adbak")go("adbak");try{const r=await apiCall("POST","/api/admin/backup",{});toast("Backup made · "+r.file);BAK.loaded=false;bakLoad(true);}catch(e){toast(e.message);}};
})();
