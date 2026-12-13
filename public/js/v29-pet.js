/* v29 · P.E.T (physical education teacher) dashboard.
   Only these tools are in a P.E.T's menu (core.js teacherMenu):
   - Achievements : add sports achievements one by one or upload many from a CSV file
   - Students     : find any student by name, admission number, class, parent or phone and see their details
   - On-duty forms: pick students, fill the event, and print the on-duty (OD) form for the principal to sign
   The server (rules.js) lets a P.E.T change only the achievements and forms they made. */
(function(){
const PE="Physical Education";
const page=h=>`<div class="ec-page pet-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const LEVELS=["School","Zone","District","State","National","International"];
const POS=["Winner","Runner-up","Third place","Participation"];
const SPORTS=["Athletics 100 m","Athletics 200 m","Athletics 400 m","Relay 4 × 100 m","Long jump","High jump","Shot put","Discus throw","Kabaddi","Kho-kho","Football","Volleyball","Basketball","Throwball","Cricket","Hockey","Handball","Badminton","Table tennis","Chess","Carrom","Yoga","Silambam","Karate","Swimming","Skating"];
const canEdit=x=>S.role==="principal"||(x&&x.by===me().id);
const posTone=p=>p==="Winner"?"ok":p==="Runner-up"?"info":p==="Third place"?"acc":"mute";
const lvlRank=l=>LEVELS.indexOf(l);
const parseD=s=>{const d=new Date(s);return isNaN(d)?0:d.getTime();};
const fmtD=iso=>{if(!iso)return "";const d=new Date(iso);return isNaN(d)?String(iso):d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const sLine=s=>`${esc(s.name)} · ${s.cls} · ${s.id}`;
const byName=id=>id?nameOf(id):"P.E. department";
const seqNo=(list,pre)=>{const n=Math.max(0,...list.map(x=>+String(x.id).split("-").pop()||0))+1;return pre+n;};
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const PETS=()=>TEACHERS.filter(t=>(t.subs||[]).includes(PE));

/* the student search used on every page: name, admission no., class, parents, phone, house */
function findStudents(q,cls){
  q=String(q||"").toLowerCase().trim();
  return STUDENTS.filter(s=>(!cls||cls==="all"||s.cls===cls)&&(!q||[s.name,s.id,s.cls,s.father,s.mother,s.phone,s.phone2,s.house].join(" ").toLowerCase().includes(q)))
    .sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
}
const clsList=()=>[...new Set(STUDENTS.map(s=>s.cls))].sort(clsSort);

/* ---------- home ---------- */
PAGES.petdash={name:"P.E.T home",icon:"home",mod:"core",title:"Physical education",sub:"Sports achievements, student details and on-duty forms.",
  view(){
    const mine=ACHIEVE.slice().sort((a,b)=>parseD(b.date)-parseD(a.date));
    const wins=ACHIEVE.filter(a=>a.pos==="Winner").length,big=ACHIEVE.filter(a=>lvlRank(a.level)>=lvlRank("District")).length;
    const today=new Date(DEMO_NOW).toISOString().slice(0,10);
    const soon=OD_FORMS.filter(f=>(f.to||f.from)>=today).sort((a,b)=>a.from.localeCompare(b.from));
    return page(`<div class="grid g4">${stat("Achievements",ACHIEVE.length,"this year")}${stat("Winners",wins,"first place")}${stat("District and above",big,"achievements")}${stat("On-duty forms",OD_FORMS.length,soon.length?soon.length+" coming up":"none coming up")}</div>
      <div class="pet-quick">
        <button class="pet-q" data-act="petAchNew">${svg("cap")}<b>Add an achievement</b><small>One student, or upload a file</small></button>
        <button class="pet-q" data-act="ptNew" onclick="go('petteam')">${svg("students")}<b>Create a team</b><small>Choose the sport and the players</small></button>
        <button class="pet-q" data-act="petOdNew">${svg("doc")}<b>New on-duty form</b><small>Pick students and send to the principal</small></button>
      </div>
      ${block("Coming up · students on duty",soon.length?`<div class="ec-mlist">${soon.map(f=>`<div class="ec-mrow"><div><b>${esc(f.event)}</b><span>${fmtD(f.from)}${f.to&&f.to!==f.from?" – "+fmtD(f.to):""} · ${esc(f.venue)}</span><span>${f.sids.length} student${f.sids.length===1?"":"s"} · ${f.no}</span></div><button class="btn sm" data-act="petOdPrint" data-id="${f.id}">Print</button></div>`).join("")}</div>`:`<p class="sub">No students are on duty in the coming days.</p>`)}
      ${block("Latest achievements",achList(mine.slice(0,6)),`<a href="#" data-go="petach">See all</a>`)}`);
  }};

/* ---------- achievements ---------- */
function achList(list){
  if(!list.length)return `<p class="sub">No achievements yet.</p>`;
  return mob(`<div class="ec-mlist">${list.map(a=>{const s=sById(a.sid)||{name:"?",cls:""};return `<div class="ec-mrow"><div><b>${esc(s.name)} <small class="sub">${s.cls}</small></b><span>${esc(a.event)} · ${esc(a.level)}</span><span>${esc(a.date)}${a.venue?" · "+esc(a.venue):""}</span></div><div class="pet-acts">${pill(a.pos,posTone(a.pos))}${canEdit(a)?`<button class="btn sm" data-act="petAchDel" data-id="${a.id}" aria-label="Remove">Remove</button>`:""}</div></div>`;}).join("")}</div>`)+
    desk(table(["Student","Class","Event","Level","Result","Date","Venue",""],list.map(a=>{const s=sById(a.sid)||{name:"?",cls:""};return `<tr><td><a href="#" data-act="petStu" data-id="${a.sid}"><b>${esc(s.name)}</b></a> <span class="sub">${a.sid}</span></td><td>${s.cls}</td><td>${esc(a.event)}</td><td>${esc(a.level)}</td><td>${pill(a.pos,posTone(a.pos))}</td><td class="nowrap">${esc(a.date)}</td><td class="wrap">${esc(a.venue||"—")}</td><td>${canEdit(a)?`<button class="btn sm" data-act="petAchDel" data-id="${a.id}">Remove</button>`:""}</td></tr>`;}),860));
}
PAGES.petach={name:"Achievements",icon:"cap",mod:"core",title:"Sports achievements",sub:"Every prize and participation, for report cards, the school magazine and certificates.",
  view(){
    const v=tab("pav","list");
    const tabs=subtabs("pav",[["list","All achievements"],["upload","Upload a file"]]);
    if(v==="upload"){
      const P=S.ui.petImp;
      return page(tabs+note("The file","A CSV file (save from Excel as CSV). The first row has the column names: <b>Admission No</b>, <b>Event</b>, <b>Level</b>, <b>Result</b>, <b>Date</b>, <b>Venue</b>. Level is School, Zone, District, State, National or International. Result is Winner, Runner-up, Third place or Participation.","blue")+
        `<div class="row"><label class="btn primary ad-file">Choose a CSV file<input type="file" accept=".csv,text/csv" data-chg="petFile" class="vh"></label><button class="btn" data-act="petTpl">Download a sample file</button></div>`+
        (P?block("Check before saving",`<p class="sub">${P.ok.length} ready · ${P.bad.length} with a problem (these are skipped)</p>`+
          table(["Row","Student","Event","Level","Result","Date",""],[...P.ok.map(r=>`<tr><td>${r.row}</td><td>${esc(r.s.name)} · ${r.s.cls}</td><td>${esc(r.event)}</td><td>${esc(r.level)}</td><td>${pill(r.pos,posTone(r.pos))}</td><td>${esc(r.date)}</td><td>${pill("Ready","ok")}</td></tr>`),
            ...P.bad.map(r=>`<tr><td>${r.row}</td><td colspan="5">${esc(r.raw)}</td><td>${pill(r.why,"bad")}</td></tr>`)],700)+
          `<div class="row" style="margin-top:12px"><button class="btn primary" data-act="petImpGo"${P.ok.length?"":" disabled"}>Save ${P.ok.length} achievement${P.ok.length===1?"":"s"}</button><button class="btn" data-act="petImpX">Cancel</button></div>`):""));
    }
    const qq=String(tab("paq","")).toLowerCase().trim(),lv=tab("pal","all"),cls=tab("pac","all");
    const list=ACHIEVE.filter(a=>{const s=sById(a.sid)||{};return (lv==="all"||a.level===lv)&&(cls==="all"||s.cls===cls)&&(!qq||[s.name,a.sid,s.cls,a.event,a.venue,a.pos].join(" ").toLowerCase().includes(qq));})
      .sort((a,b)=>parseD(b.date)-parseD(a.date));
    return page(tabs+`<div class="ad-bar"><div class="field"><label for="ui-paq">Search</label><input id="ui-paq" type="search" data-set="paq" value="${esc(tab("paq",""))}" placeholder="Student, event or venue"></div>
      ${selectUI("pal","Level",[["all","All levels"],...LEVELS],"all")}${selectUI("pac","Class",[["all","All classes"],...clsList()],"all")}
      <div class="row ad-btns"><button class="btn primary" data-act="petAchNew">Add achievement</button><button class="btn" data-act="petAchCsv">Download CSV</button></div></div>
      <p class="sub">${list.length} achievement${list.length===1?"":"s"}</p>${achList(list)}`);
  }};
ACT.petAchNew=()=>{S.ui.petPick=null;S.ui.petQ="";openModal(achForm);};
function pickerHTML(){
  const s=S.ui.petPick&&sById(S.ui.petPick);
  if(s)return `<div class="pet-picked"><div><b>${esc(s.name)}</b><span>${s.cls} · roll ${s.roll} · ${s.id}</span></div><button type="button" class="btn sm" data-act="petPickX">Change</button></div>`;
  const q=S.ui.petQ||"",hits=q.trim().length>=2?findStudents(q).slice(0,8):[];
  return `<div class="field full"><label for="pet-q">Student</label><input id="pet-q" type="search" autocomplete="off" placeholder="Type a name, admission no. or class" value="${esc(q)}" data-chg="petQ" data-live="1">
    <div class="pet-hits">${hits.map(x=>`<button type="button" class="pet-hit" data-act="petPick" data-id="${x.id}"><b>${esc(x.name)}</b><span>${x.cls} · ${x.id}</span></button>`).join("")}${q.trim().length>=2&&!hits.length?`<p class="sub">No student found.</p>`:""}</div></div>`;
}
function achForm(){
  return modalFrame("Add an achievement",`<form data-form="petAchSave" class="formgrid">
    <div class="field full" id="pet-pick">${pickerHTML()}</div>
    <div class="field full"><label for="pa-event">Event</label><input id="pa-event" name="event" list="pet-sports" required placeholder="e.g. Kabaddi (boys)"><datalist id="pet-sports">${SPORTS.map(x=>`<option value="${esc(x)}">`).join("")}</datalist></div>
    <div class="field"><label for="pa-level">Level</label><select id="pa-level" name="level">${opts(LEVELS,"Zone")}</select></div>
    <div class="field"><label for="pa-pos">Result</label><select id="pa-pos" name="pos">${opts(POS,"Winner")}</select></div>
    <div class="field"><label for="pa-date">Date</label><input id="pa-date" name="date" type="date" required></div>
    <div class="field full"><label for="pa-venue">Venue</label><input id="pa-venue" name="venue" placeholder="Where it was held"></div>
    <div class="field full"><button class="btn primary">Save achievement</button></div></form>`,{sub:"It shows in the student's record and the school's list"});
}
/* typing in the search box updates only the result list, so the keyboard stays open */
document.addEventListener("input",e=>{const el=e.target;if(!el||el.id!=="pet-q")return;S.ui.petQ=el.value;const box=el.parentElement.querySelector(".pet-hits");if(!box)return;
  const q=el.value,hits=q.trim().length>=2?findStudents(q).slice(0,8):[];
  box.innerHTML=hits.map(x=>`<button type="button" class="pet-hit" data-act="petPick" data-id="${x.id}"><b>${esc(x.name)}</b><span>${x.cls} · ${x.id}</span></button>`).join("")+(q.trim().length>=2&&!hits.length?`<p class="sub">No student found.</p>`:"");});
ACT.petQ=()=>{};
ACT.petPick=d=>{S.ui.petPick=d.id;const box=document.getElementById("pet-pick");if(box)box.innerHTML=pickerHTML();};
ACT.petPickX=()=>{S.ui.petPick=null;S.ui.petQ="";const box=document.getElementById("pet-pick");if(box){box.innerHTML=pickerHTML();const i=document.getElementById("pet-q");if(i)i.focus();}};
FORM.petAchSave=d=>{const s=sById(S.ui.petPick);if(!s){toast("Choose the student");return;}
  if(!String(d.event||"").trim()){toast("Enter the event");return;}if(!d.date){toast("Enter the date");return;}
  const a={id:seqNo(ACHIEVE,"ACH-"),sid:s.id,event:String(d.event).trim(),level:d.level,pos:d.pos,date:fmtD(d.date),venue:String(d.venue||"").trim(),by:me().id,at:now()};
  ACHIEVE.unshift(a);closeModal();audit(`Added achievement: ${s.name} (${s.cls}) · ${a.event} · ${a.level} · ${a.pos}`,"Staff only");
  toast("Saved · "+s.name+" · "+a.pos);save();};
ACT.petAchDel=d=>{const i=ACHIEVE.findIndex(x=>x.id===d.id);if(i<0||!canEdit(ACHIEVE[i]))return;const a=ACHIEVE[i],s=sById(a.sid)||{name:a.sid};
  if(S.ui.petDel!==d.id){S.ui.petDel=d.id;toast("Press Remove again to remove "+s.name+"'s "+a.event);return;}
  ACHIEVE.splice(i,1);S.ui.petDel=null;audit(`Removed achievement: ${s.name} · ${a.event}`,"Staff only");toast("Removed");save();render(true);};
ACT.petAchCsv=()=>{csvDownload("achievements.csv",["Admission No","Name","Class","Event","Level","Result","Date","Venue"],
  ACHIEVE.map(a=>{const s=sById(a.sid)||{};return [a.sid,s.name,s.cls,a.event,a.level,a.pos,a.date,a.venue];}));};
ACT.petTpl=()=>{const s=STUDENTS.slice(0,2);csvDownload("achievements-sample.csv",["Admission No","Event","Level","Result","Date","Venue"],
  [[s[0].id,"Kabaddi (boys)","Zone","Winner","12 Sep 2026","District stadium"],[s[1].id,"Chess (under-14)","School","Participation","5 Aug 2026","School hall"]]);};
function readCsv(text){
  const rows=[];let row=[],cell="",q=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;continue;}
    if(ch==='"')q=true;else if(ch===","){row.push(cell);cell="";}else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell="";}else cell+=ch;}
  if(cell||row.length){row.push(cell);rows.push(row);}
  return rows.filter(r=>r.some(c=>String(c).trim()));
}
const norm=(v,list)=>{const x=String(v||"").trim().toLowerCase();if(!x)return null;
  if(list===POS){if(/^(1|1st|first|gold|winner|won)/.test(x))return "Winner";if(/^(2|2nd|second|silver|runner)/.test(x))return "Runner-up";if(/^(3|3rd|third|bronze)/.test(x))return "Third place";if(/^partic/.test(x))return "Participation";}
  return list.find(l=>l.toLowerCase()===x)||list.find(l=>l.toLowerCase().startsWith(x.slice(0,4)))||(x.includes("first")||x==="1"||x==="gold"?"Winner":x.includes("second")||x==="2"||x==="silver"?"Runner-up":x.includes("third")||x==="3"||x==="bronze"?"Third place":null);};
ACT.petFile=(d,el)=>{const f=el.files&&el.files[0];if(!f)return;if(f.size>2e6){toast("The file is too big (over 2 MB)");return;}
  const rd=new FileReader();rd.onload=()=>{const all=readCsv(String(rd.result).replace(/^﻿/,""));if(all.length<2){toast("The file has no rows");return;}
    const h=all[0].map(x=>x.trim().toLowerCase()),col=(...k)=>h.findIndex(x=>k.some(y=>x.startsWith(y)));
    const ix={id:col("admission","adm","id","student"),event:col("event","sport","game"),level:col("level"),pos:col("result","position","place","prize"),date:col("date"),venue:col("venue","place held","where")};
    if(ix.id<0||ix.event<0){toast("The file needs Admission No and Event columns");return;}
    const ok=[],bad=[];
    all.slice(1).forEach((r,i)=>{const g=k=>ix[k]<0?"":String(r[ix[k]]||"").trim(),row=i+2,raw=r.join(", ");
      const s=sById(g("id").toUpperCase());if(!s){bad.push({row,raw,why:"No such admission no."});return;}
      if(!g("event")){bad.push({row,raw,why:"Event missing"});return;}
      const level=norm(g("level"),LEVELS)||"School",pos=norm(g("pos"),POS)||"Participation";
      if(ACHIEVE.some(a=>a.sid===s.id&&a.event.toLowerCase()===g("event").toLowerCase()&&a.date===(g("date")||""))){bad.push({row,raw,why:"Already saved"});return;}
      ok.push({row,s,event:g("event"),level,pos,date:g("date")?fmtD(g("date")):"",venue:g("venue")});});
    S.ui.petImp={ok,bad};render(true);};rd.readAsText(f);};
ACT.petImpX=()=>{S.ui.petImp=null;render(true);};
ACT.petImpGo=()=>{const P=S.ui.petImp;if(!P||!P.ok.length)return;let n=+String(seqNo(ACHIEVE,"ACH-")).split("-")[1];
  P.ok.forEach(r=>ACHIEVE.unshift({id:"ACH-"+(n++),sid:r.s.id,event:r.event,level:r.level,pos:r.pos,date:r.date,venue:r.venue,by:me().id,at:now()}));
  audit(`Uploaded ${P.ok.length} achievements from a file`,"Staff only");toast(P.ok.length+" achievements saved");S.ui.petImp=null;S.ui.pav="list";save();render(true);};

/* ---------- students: search and see details ---------- */
PAGES.petstu={name:"Students",icon:"students",mod:"core",title:"Find a student",sub:"Search by name, admission number, class, parent's name, phone or house.",
  view(){
    const q=tab("psq",""),cls=tab("psc","all"),hs=tab("psh","all");
    const list=findStudents(q,cls).filter(s=>hs==="all"||s.house===hs),show=list.slice(0,80);
    const cnt=id=>ACHIEVE.filter(a=>a.sid===id).length;
    return page(`<div class="ad-bar"><div class="field"><label for="ui-psq">Search</label><input id="ui-psq" type="search" data-set="psq" value="${esc(q)}" placeholder="Name, admission no., parent or phone"></div>
      ${selectUI("psc","Class",[["all","All classes"],...clsList()],"all")}${selectUI("psh","House",[["all","All houses"],...HOUSES],"all")}
      <div class="row ad-btns"><button class="btn" data-act="petStuCsv">Download CSV</button></div></div>
      <p class="sub">${list.length} student${list.length===1?"":"s"}${list.length>show.length?" · showing the first "+show.length+", search to narrow down":""}</p>
      ${mob(`<div class="ec-mlist">${show.map(s=>`<button type="button" class="ec-mrow pet-srow" data-act="petStu" data-id="${s.id}"><div><b>${esc(s.name)}</b><span>${s.cls} · roll ${s.roll} · ${s.id}</span><span>${esc(s.house)} house · ${s.gender==="F"?"Girl":"Boy"}${cnt(s.id)?" · "+cnt(s.id)+" achievement"+(cnt(s.id)>1?"s":""):""}</span></div><span class="pet-go">›</span></button>`).join("")}</div>`)}
      ${desk(table(["Adm. no.","Name","Class","Roll","Gender","House","Blood","Parent's phone","Achievements",""],show.map(s=>`<tr><td class="mono">${s.id}</td><td><b>${esc(s.name)}</b></td><td>${s.cls}</td><td class="num">${s.roll}</td><td>${s.gender==="F"?"Girl":"Boy"}</td><td>${esc(s.house)}</td><td>${esc(s.blood||"—")}</td><td class="nowrap">${esc(s.phone||"—")}</td><td class="num">${cnt(s.id)||""}</td><td><button class="btn sm" data-act="petStu" data-id="${s.id}">View</button></td></tr>`),900))}`);
  }};
const age=dob=>{const m=String(dob||"").match(/^(\d\d)-(\d\d)-(\d{4})$/);if(!m)return "";const b=new Date(+m[3],+m[2]-1,+m[1]),n=new Date(DEMO_NOW);let a=n.getFullYear()-b.getFullYear();if(n<new Date(n.getFullYear(),b.getMonth(),b.getDate()))a--;return a;};
ACT.petStu=d=>{const s=sById(d.id);if(!s)return;
  const ach=ACHIEVE.filter(a=>a.sid===s.id).sort((a,b)=>parseD(b.date)-parseD(a.date)),od=OD_FORMS.filter(f=>f.sids.includes(s.id));
  const row=(k,v)=>`<div><span>${k}</span><b>${esc(v==null||v===""?"—":String(v))}</b></div>`;
  openModal(()=>modalFrame(esc(s.name),`<div class="rows pet-rows">${row("Admission no.",s.id)}${row("Class",s.cls+" · roll "+s.roll)}${row("Gender",s.gender==="F"?"Girl":"Boy")}${row("Date of birth",s.dob+(age(s.dob)!==""?" · "+age(s.dob)+" years":""))}
      ${row("House",s.house)}${row("Blood group",s.blood)}${row("Father",s.father)}${row("Mother",s.mother)}${row("Parent's phone",s.phone)}${row("Other phone",s.phone2)}${row("Attendance",s.att!=null?s.att+"%":"")}${row("School bus",s.route?"Route "+s.route.slice(1):"No")}</div>
    ${typeof studentDocsHTML==="function"?studentDocsHTML(s):""}
    <h3 class="pet-h">Achievements</h3>${ach.length?`<div class="ec-mlist">${ach.map(a=>`<div class="ec-mrow"><div><b>${esc(a.event)}</b><span>${esc(a.level)} · ${esc(a.date)}${a.venue?" · "+esc(a.venue):""}</span></div>${pill(a.pos,posTone(a.pos))}</div>`).join("")}</div>`:`<p class="sub">None yet.</p>`}
    <h3 class="pet-h">On duty</h3>${od.length?`<div class="ec-mlist">${od.map(f=>`<div class="ec-mrow"><div><b>${esc(f.event)}</b><span>${fmtD(f.from)}${f.to&&f.to!==f.from?" – "+fmtD(f.to):""} · ${f.no}</span></div></div>`).join("")}</div>`:`<p class="sub">No on-duty forms.</p>`}`,
    {sub:s.cls+" · "+s.id,actions:`<button class="btn" data-act="closeModal">Close</button><button class="btn" data-act="petStuOd" data-id="${s.id}">Add to an on-duty form</button><button class="btn primary" data-act="petStuAch" data-id="${s.id}">Add achievement</button>`}));};
ACT.petStuAch=d=>{S.ui.petPick=d.id;openModal(achForm);};
ACT.petStuOd=d=>{const sel=new Set(S.ui.odSel||[]);sel.add(d.id);S.ui.odSel=[...sel];S.ui.odOpen=true;closeModal();go("petod");};
ACT.petStuCsv=()=>{const q=tab("psq",""),cls=tab("psc","all"),hs=tab("psh","all");const list=findStudents(q,cls).filter(s=>hs==="all"||s.house===hs);
  csvDownload("students.csv",["Admission No","Name","Class","Roll","Gender","Date of birth","House","Blood group","Father","Mother","Phone"],list.map(s=>[s.id,s.name,s.cls,s.roll,s.gender,s.dob,s.house,s.blood,s.father,s.mother,s.phone]));
  audit(`Downloaded ${list.length} student records`,"Staff only");};

/* ---------- on-duty forms ---------- */
PAGES.petod={name:"On-duty forms",icon:"doc",mod:"core",title:"On-duty forms",sub:"Choose the students going for a match or meet, and print the on-duty form for the principal to sign.",
  view(){
    if(S.ui.odOpen)return page(odBuilder());
    const list=OD_FORMS.slice().sort((a,b)=>b.from.localeCompare(a.from));
    return page(`<div class="row"><button class="btn primary" data-act="petOdNew">New on-duty form</button></div>
      ${list.length?mob(`<div class="ec-mlist">${list.map(f=>`<div class="ec-mrow"><div><b>${esc(f.event)}</b><span>${f.no} · ${fmtD(f.from)}${f.to&&f.to!==f.from?" – "+fmtD(f.to):""}</span><span>${esc(f.venue)} · ${f.sids.length} student${f.sids.length===1?"":"s"}</span></div><div class="pet-acts"><button class="btn sm" data-act="petOdPrint" data-id="${f.id}">Print</button>${canEdit(f)?`<button class="btn sm" data-act="petOdEdit" data-id="${f.id}">Edit</button>`:""}</div></div>`).join("")}</div>`)+
        desk(table(["Form no.","Event","Date","Venue","Students","By",""],list.map(f=>`<tr><td class="mono">${f.no}</td><td><b>${esc(f.event)}</b></td><td class="nowrap">${fmtD(f.from)}${f.to&&f.to!==f.from?" – "+fmtD(f.to):""}</td><td class="wrap">${esc(f.venue)}</td><td class="num">${f.sids.length}</td><td>${esc(byName(f.by))}</td><td class="nowrap"><button class="btn sm" data-act="petOdPrint" data-id="${f.id}">Print</button> ${canEdit(f)?`<button class="btn sm" data-act="petOdEdit" data-id="${f.id}">Edit</button>`:""}</td></tr>`),800))
        :note("No forms yet","Press New on-duty form, choose the students and fill in the event. The form is ready to print.","blue")}`);
  }};
function odBuilder(){
  const f=S.ui.odF||{},sel=S.ui.odSel||[],q=tab("odq",""),cls=tab("odc","all");
  const res=findStudents(q,cls),show=res.slice(0,60),set=new Set(sel);
  const chosen=sel.map(sById).filter(Boolean).sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
  return `<div class="row" style="justify-content:space-between"><h2 style="margin:0">${S.ui.odEdit?"Edit "+esc((OD_FORMS.find(x=>x.id===S.ui.odEdit)||{}).no||""):"New on-duty form"}</h2><button class="btn" data-act="petOdCancel">Cancel</button></div>
    <section class="block"><h2>1 · The event</h2><form id="odForm" class="formgrid" onsubmit="return false">
      <div class="field full"><label for="od-event">Event</label><input id="od-event" name="event" list="pet-sports2" value="${esc(f.event||"")}" placeholder="e.g. Zonal Kabaddi tournament (under-17 boys)"><datalist id="pet-sports2">${SPORTS.map(x=>`<option value="${esc(x)}">`).join("")}</datalist></div>
      <div class="field full"><label for="od-venue">Venue</label><input id="od-venue" name="venue" value="${esc(f.venue||"")}" placeholder="e.g. District stadium, Salem"></div>
      <div class="field"><label for="od-from">From</label><input id="od-from" name="from" type="date" value="${esc(f.from||"")}"></div>
      <div class="field"><label for="od-to">To</label><input id="od-to" name="to" type="date" value="${esc(f.to||"")}"></div>
      <div class="field"><label for="od-time">Report at</label><input id="od-time" name="time" value="${esc(f.time||"")}" placeholder="e.g. 7:30 am at the school gate"></div>
      <div class="field full"><label for="od-purpose">Purpose (optional)</label><input id="od-purpose" name="purpose" value="${esc(f.purpose||"")}" placeholder="e.g. Representing the school in the zonal meet"></div>
    </form></section>
    <section class="block"><h2>2 · The students <small>${sel.length} chosen</small></h2>
      ${chosen.length?`<div class="pet-chips">${chosen.map(s=>`<button type="button" class="pet-chip" data-act="odTog" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">${esc(s.name)} <small>${s.cls}</small> ✕</button>`).join("")}</div>`:`<p class="sub">No students yet. Search below and tick them.</p>`}
      <div class="ad-bar" style="margin-top:10px"><div class="field"><label for="ui-odq">Search</label><input id="ui-odq" type="search" data-set="odq" value="${esc(q)}" placeholder="Name, admission no., class or house"></div>
        ${selectUI("odc","Class",[["all","All classes"],...clsList()],"all")}
        ${cls!=="all"?`<div class="row ad-btns"><button class="btn" data-act="odAll" data-c="${cls}">Tick all of ${cls}</button></div>`:""}</div>
      <div class="pet-pick">${show.map(s=>`<label class="ec-opt pet-opt"><input type="checkbox" data-act="odTog" data-id="${s.id}"${set.has(s.id)?" checked":""}><span><b>${esc(s.name)}</b><small>${s.cls} · roll ${s.roll} · ${esc(s.house)}</small></span></label>`).join("")}</div>
      ${res.length>show.length?`<p class="sub">Showing ${show.length} of ${res.length}. Search or choose a class to find others.</p>`:""}
    </section>
    <div class="ec-act pet-bar"><span><b>${sel.length}</b> student${sel.length===1?"":"s"}</span><button class="btn primary" data-act="petOdSave">Save and print</button></div>`;
}
const keepForm=()=>{const fm=document.getElementById("odForm");if(!fm)return;const o={};["event","venue","from","to","time","purpose"].forEach(k=>{o[k]=fm[k].value;});S.ui.odF=o;};
/* keep what was typed when the page redraws (search, ticks) */
document.addEventListener("input",e=>{if(e.target&&e.target.form&&e.target.form.id==="odForm")keepForm();},true);
ACT.petOdNew=()=>{S.ui.odOpen=true;S.ui.odEdit=null;S.ui.odF={};S.ui.odSel=S.ui.odSel&&S.page==="petod"?[]:(S.ui.odSel||[]);if(S.page!=="petod")go("petod");else render(true);};
ACT.petOdCancel=()=>{S.ui.odOpen=false;S.ui.odEdit=null;S.ui.odSel=[];S.ui.odF={};render(true);};
ACT.odTog=d=>{keepForm();const s=new Set(S.ui.odSel||[]);s.has(d.id)?s.delete(d.id):s.add(d.id);S.ui.odSel=[...s];render(true);};
ACT.odAll=d=>{keepForm();const s=new Set(S.ui.odSel||[]);STUDENTS.filter(x=>x.cls===d.c).forEach(x=>s.add(x.id));S.ui.odSel=[...s];render(true);};
ACT.petOdEdit=d=>{const f=OD_FORMS.find(x=>x.id===d.id);if(!f||!canEdit(f))return;S.ui.odOpen=true;S.ui.odEdit=f.id;S.ui.odSel=[...f.sids];S.ui.odF={event:f.event,venue:f.venue,from:f.from,to:f.to,time:f.time,purpose:f.purpose};render(true);};
ACT.petOdSave=()=>{keepForm();const f=S.ui.odF||{},sel=S.ui.odSel||[];
  if(!String(f.event||"").trim()){toast("Enter the event");return;}if(!String(f.venue||"").trim()){toast("Enter the venue");return;}
  if(!f.from){toast("Enter the date");return;}if(f.to&&f.to<f.from){toast("The To date is before the From date");return;}
  if(!sel.length){toast("Choose at least one student");return;}
  let rec;
  if(S.ui.odEdit){rec=OD_FORMS.find(x=>x.id===S.ui.odEdit);Object.assign(rec,{event:f.event.trim(),venue:f.venue.trim(),from:f.from,to:f.to||f.from,time:(f.time||"").trim(),purpose:(f.purpose||"").trim(),sids:[...sel]});}
  else{const id=seqNo(OD_FORMS,"OD-");rec={id,no:"OD/"+SCHOOL.year+"/"+String(id.split("-")[1]).padStart(3,"0"),event:f.event.trim(),venue:f.venue.trim(),from:f.from,to:f.to||f.from,time:(f.time||"").trim(),purpose:(f.purpose||"").trim(),sids:[...sel],by:me().id,at:now()};OD_FORMS.unshift(rec);}
  /* tell each class teacher which of their students are on duty */
  const byCls={};sel.map(sById).filter(Boolean).forEach(s=>{(byCls[s.cls]=byCls[s.cls]||[]).push(s.roll);});
  Object.entries(byCls).forEach(([c,rolls])=>{const ct=TEACHERS.find(t=>t.ct===c);if(ct)message(ct.n,`On duty: ${rolls.length} student${rolls.length>1?"s":""} of ${c} (roll ${rolls.sort((a,b)=>a-b).join(", ")}) for ${rec.event}, ${fmtD(rec.from)}${rec.to!==rec.from?" – "+fmtD(rec.to):""}. Form ${rec.no}.`,"App","od");});
  audit(`${S.ui.odEdit?"Updated":"Made"} on-duty form ${rec.no}: ${rec.event}, ${sel.length} students`,"Staff only");
  S.ui.odOpen=false;S.ui.odEdit=null;S.ui.odSel=[];S.ui.odF={};save();render(true);toast(rec.no+" saved · class teachers told");printOD(rec);};
ACT.petOdPrint=d=>{const f=OD_FORMS.find(x=>x.id===d.id);if(f)printOD(f);};
function printOD(f){
  const list=f.sids.map(sById).filter(Boolean).sort((a,b)=>clsSort(a.cls,b.cls)||a.roll-b.roll);
  const by=TEACHERS.find(t=>t.id===f.by),days=f.to&&f.to!==f.from?`from ${fmtD(f.from)} to ${fmtD(f.to)}`:`on ${fmtD(f.from)}`;
  const html=`<div class="od-sheet"><div class="od-head"><div class="od-brand"><img class="od-logo" src="${SCHOOL.logo}" alt=""><div><b>${esc(SCHOOL.name)}</b><small>${esc(SCHOOL.board||"")} · ${esc(SCHOOL.year||"")}</small></div></div><span>${esc(SCHOOL.phone||"")}</span></div>
    <h1>ON DUTY FORM</h1><div class="od-meta"><span>Form no.: <b>${esc(f.no)}</b></span><span>Date: <b>${f.status==="approved"&&f.approvedAt?esc(String(f.approvedAt).split(",")[0]):fmtD(DEMO_NOW)}</b></span></div>
    ${f.team?`<p class="od-team">Team: <b>${esc(f.team)}</b>${f.sport?" · "+esc(f.sport):""}</p>`:""}
    <p>To the class teachers,</p>
    <p>The students listed below are on duty ${days} to take part in <b>${esc(f.event)}</b> at <b>${esc(f.venue)}</b>${f.purpose?" ("+esc(f.purpose)+")":""}. Please mark them <b>On duty (OD)</b> in the attendance register and not absent.${f.time?" They report at "+esc(f.time)+".":""}</p>
    <table><thead><tr><th>S.No</th><th>Admission no.</th><th>Name of the student</th><th>Class</th><th>Roll</th><th>House</th></tr></thead><tbody>
    ${list.map((s,i)=>`<tr><td>${i+1}</td><td>${s.id}</td><td>${esc(s.name)}</td><td>${s.cls}</td><td>${s.roll}</td><td>${esc(s.house)}</td></tr>`).join("")}</tbody></table>
    <p class="od-total">Total: ${list.length} student${list.length===1?"":"s"}</p>
    <div class="od-sign"><div><i></i>${esc(by?by.n:"")}<br>Physical Education Teacher</div><div class="od-psign">${f.status==="approved"&&typeof SIGNS!=="undefined"&&SIGNS.principal?`<img class="od-sig" src="${SIGNS.principal}" alt="Principal's signature">`:""}<i></i>${esc(f.approvedBy||"")}${f.approvedBy?"<br>":""}Principal${f.status==="approved"&&f.approvedAt?`<br><small>Approved digitally · ${esc(f.approvedAt)}</small>`:""}</div></div></div>`;
  let el=document.getElementById("ecPrint");if(!el){el=document.createElement("div");el.id="ecPrint";document.body.appendChild(el);}
  el.innerHTML=`<style>@page{size:A4 portrait;margin:14mm}</style>`+html;document.body.classList.add("ec-printing");
  const done=()=>{document.body.classList.remove("ec-printing");el.innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);setTimeout(()=>{try{window.print();}catch(e){done();}},60);
}
window.printOD=printOD;
})();
