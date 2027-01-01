/* v59 · Portal changes (16 Dec 2026)
   1 Promotion: each promoted student waits for the new class in-charge, who reads a short summary of last year and accepts them.
   2 The Admission cell is now "Reception". Reception also sees which teachers are free or busy, and what they are doing.
   3 Admin → Class management: classes and sections, class in-charges (automatic or by hand), class settings and staff roles
     (including the Admission desk duty, given like a class in-charge).
   4 Class in-charge: forward circulars from other departments to the class; Student feedback inside the Assessment record.
   5 Faculty: Help desk removed; question papers go to the HR office (no principal approval); teachers can add exam names.
   6 HR office: Records (find any student or staff member, print, download, browse every table), Data upload and Final question papers.
   7 Security: only School bus entry. */
(function(){
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const RK=()=>roleKey();
const WK=()=>typeof WORKERS!=="undefined"?WORKERS:[];
const staffName=id=>{const x=[...TEACHERS,...OFFICE,...WK()].find(s=>s.id===id);return x?x.n:id;};
const isoToday=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const nice=iso=>{if(!iso)return "";const d=new Date(String(iso).slice(0,10)+"T00:00:00");return isNaN(d)?String(iso):d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
/* a class in-charge: a teacher, or a principal who holds a class (v111) */
const isCT=()=>["teacher","principal"].includes(S.role)&&!!(S.user&&S.user.ct);
const addAfter=(list,after,id)=>{if(!list||list.includes(id))return;const i=list.indexOf(after);list.splice(i<0?list.length:i+1,0,id);};
const short=(k,v)=>{if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES[k]=v;};

/* ======================================================================
   1 · Promotion: summary to the new class in-charge, who accepts
   ====================================================================== */
function yearSummary(s){
  const subs={};let exams=0;
  (EXAMS||[]).forEach(e=>{const m=(MARKS[s.id]||{})[e.id];if(!m)return;let any=false;
    Object.entries(m).forEach(([sb,v])=>{if(v==null||v===""||isNaN(+v))return;any=true;(subs[sb]=subs[sb]||[]).push(+v*100/(e.max||100));});if(any)exams++;});
  const avg={};Object.entries(subs).forEach(([k,l])=>{avg[k]=Math.round(l.reduce((a,b)=>a+b,0)/l.length);});
  const all=Object.values(avg),A=(typeof ASSESS!=="undefined"&&ASSESS[s.id])||{};
  const fb=(typeof FEEDBACK!=="undefined"?FEEDBACK:[]).filter(f=>f.sid===s.id).sort((a,b)=>String(b.date||b.at||"").localeCompare(String(a.date||a.at||"")));
  const R={excellent:0,good:0,improve:0,concern:0};fb.forEach(f=>{if(R[f.rating]!=null)R[f.rating]++;});
  return {att:s.att!=null?s.att:null,pct:all.length?Math.round(all.reduce((a,b)=>a+b,0)/all.length):null,subs:avg,exams,
    remark:String(A.remark||"").slice(0,400),talents:String(A.talents||"").slice(0,200),sports:String(A.sports||"").slice(0,200),clubs:String(A.clubs||"").slice(0,200),
    health:[A.vision&&"Vision: "+A.vision,A.hearing&&"Hearing: "+A.hearing,A.dental&&"Dental: "+A.dental,A.healthNote].filter(Boolean).join(" · ").slice(0,300),
    hw:[A.height&&A.height+" cm",A.weight&&A.weight+" kg"].filter(Boolean).join(" · "),
    fb:fb.length,fbR:R,fbLast:fb[0]?{d:fb[0].date||"",r:fb[0].rating||"",t:String(fb[0].text||"").slice(0,240),tags:(fb[0].tags||[]).slice(0,4)}:null,
    ach:(typeof ACHIEVE!=="undefined"?ACHIEVE:[]).filter(a=>a.sid===s.id).length};
}
window.vvYearSummary=yearSummary;
if(typeof FORM!=="undefined"&&FORM.prDo){const old=FORM.prDo;FORM.prDo=function(d){
  if(RK()!=="principal")return old.apply(this,arguments);
  const yr=PROMO.year||"",was=new Map(STUDENTS.map(s=>[s.id,{cls:s.cls,sum:yearSummary(s)}]));
  const r=old.apply(this,arguments);
  const at=isoToday();let n=0;
  STUDENTS.forEach(s=>{const b=was.get(s.id);if(!b||b.cls===s.cls)return;
    s.inc={from:b.cls,y:yr,at,sum:b.sum,ct:(TEACHERS.find(t=>t.ct===s.cls)||{}).id||null};n++;});
  if(n){toast(n+" promoted students are waiting for their new class in-charges to accept them");save();}
  return r;};}

const RLAB={excellent:"Excellent",good:"Good",improve:"Needs support",concern:"Concern"};
function sumHTML(sm){
  if(!sm)return `<p class="sub">No summary was sent.</p>`;
  const subs=Object.entries(sm.subs||{}).sort((a,b)=>a[0].localeCompare(b[0]));
  const tone=v=>v>=75?"inc-hi":v>=50?"":v>=35?"inc-mid":"inc-lo";
  return `<div class="inc-k">
      <div><span>Attendance</span><b>${sm.att!=null?sm.att+"%":"—"}</b></div>
      <div><span>Year average</span><b>${sm.pct!=null?sm.pct+"%":"—"}</b><small>${sm.exams||0} exam${sm.exams===1?"":"s"}</small></div>
      <div><span>Teacher feedback</span><b>${sm.fb||0}</b><small>${sm.fb?Object.entries(sm.fbR||{}).filter(([,n])=>n).map(([k,n])=>n+" "+RLAB[k].toLowerCase()).join(", "):"none written"}</small></div>
      <div><span>Sports wins</span><b>${sm.ach||0}</b></div></div>
    ${subs.length?`<div class="inc-subs">${subs.map(([k,v])=>`<span class="${tone(v)}">${esc(k)} <b>${v}%</b></span>`).join("")}</div>`:`<p class="sub">No marks last year.</p>`}
    <dl class="inc-dl">${[["Class teacher's remark",sm.remark],["Talents",sm.talents],["Sports",sm.sports],["Clubs",sm.clubs],["Health",sm.health],["Height and weight",sm.hw],
      ["Latest feedback",sm.fbLast?(RLAB[sm.fbLast.r]||"")+(sm.fbLast.tags&&sm.fbLast.tags.length?" · "+sm.fbLast.tags.join(", "):"")+(sm.fbLast.t?" · "+sm.fbLast.t:"")+(sm.fbLast.d?" ("+nice(sm.fbLast.d)+")":""):""]]
      .filter(([,v])=>v).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")||`<div><dt>Record</dt><dd>Nothing else was written last year.</dd></div>`}</dl>`;
}
function incPanel(list){
  const c=me().ct;
  return `<section class="inc-panel" aria-labelledby="inc-h">
    <header class="inc-head"><div><h3 id="inc-h">New students waiting for you · ${list.length}</h3>
      <p>They were promoted to ${esc(cl(c))}. Read each one's summary from last year, then accept them. Once you accept, they are on your class list and you manage their record.</p></div>
      ${list.length>1?`<button class="btn primary" data-act="incAll">Accept all ${list.length}</button>`:""}</header>
    <div class="inc-list">${list.map(s=>{const x=s.inc||{};return `<article class="inc-card">
      <div class="inc-top"><div class="cell"><span class="av">${ini(s.name)}</span><div><b>${esc(s.name)}</b><div class="sub mono">${s.id} · roll ${s.roll}${s.group&&typeof groupOf==="function"&&groupOf(s)?" · "+esc(groupOf(s)):""}</div></div></div>
        <span class="pill info">From ${esc(cl(x.from||"?"))}${x.y?" · "+esc(x.y):""}</span></div>
      ${sumHTML(x.sum)}
      <div class="inc-acts"><button class="btn primary" data-act="incAcc" data-id="${s.id}">Accept into ${esc(cl(c))}</button></div></article>`;}).join("")}</div></section>`;
}
const accept=s=>{const x=s.inc||{};s.acc={by:me().id,at:isoToday(),from:x.from||"",y:x.y||"",sum:x.sum||null};delete s.inc;};
if(typeof ACT!=="undefined"){
  ACT.incAcc=d=>{if(!isCT())return;const s=sById(d.id);if(!s||!s.inc||s.cls!==me().ct)return;accept(s);audit("Accepted promoted student "+s.name+" into "+s.cls,"Staff only");toast(s.name+" is now in your class");save();};
  ACT.incAll=()=>{if(!isCT())return;const l=STUDENTS.filter(s=>s.cls===me().ct&&s.inc);l.forEach(accept);audit("Accepted "+l.length+" promoted students into "+me().ct,"Staff only");toast(l.length+" students accepted into your class");save();};
}
if(PAGES.tclass){const ov=PAGES.tclass.view;PAGES.tclass.view=function(){const h=ov.apply(this,arguments);
  if(!isCT()||(S.ui.tctab&&S.ui.tctab!=="list"))return h;
  const w=STUDENTS.filter(s=>s.cls===me().ct&&s.inc);return w.length?incPanel(w)+h:h;};}
/* the principal sees who is still waiting, class by class */
if(PAGES.promo){const ov=PAGES.promo.view;PAGES.promo.view=function(){const h=ov.apply(this,arguments);
  const w=STUDENTS.filter(s=>s.inc);if(!w.length)return h;
  const per={};w.forEach(s=>{(per[s.cls]=per[s.cls]||[]).push(s);});
  const rows=Object.keys(per).sort(byNum).map(c=>{const t=TEACHERS.find(x=>x.ct===c);
    return `<tr><td><b>${esc(cl(c))}</b></td><td>${t?esc(t.n):`<span class="pm-bad">No class in-charge</span>`}</td><td class="num">${per[c].length}</td><td class="wrap sub">${per[c].slice(0,6).map(s=>esc(s.name)).join(", ")}${per[c].length>6?" …":""}</td></tr>`;});
  const none=Object.keys(per).filter(c=>!TEACHERS.some(x=>x.ct===c));
  return h+block("Waiting for the new class in-charge · "+w.length,`${none.length?note("Give these classes a class in-charge",esc(none.join(", "))+" have no class in-charge, so nobody can accept their students yet. The admin sets one in Class management.","red"):""}
    ${table(["Class","Class in-charge","#Waiting","Students"],rows,620)}
    <p class="sub">Each class in-charge sees the summary of last year on My class and accepts the students there.</p>`);};}

/* ======================================================================
   2 · Reception (was the Admission cell) and the staff board
   ====================================================================== */
if(OFFICE_ROLES.front){OFFICE_ROLES.front.t="Reception";const g=OFFICE_ROLES.front.menu[0];g[0]="Reception";addAfter(g[1],"acnew","rcstaff");}
const PMIN=45;
const toMin=t=>{const [h,m]=String(t).split(":").map(Number);return h*60+m;};
const fromMin=m=>{const h=Math.floor(m/60),mm=String(m%60).padStart(2,"0");return (h%12||12)+":"+mm+(h<12?" am":" pm");};
const pEnd=i=>{const nx=PERIODS[i+1];return nx?toMin(nx[1]):toMin(PERIODS[i][1])+PMIN;};
/* which period is running now (by the clock) */
function periodNow(){if(TODAY.day==="Sun")return {after:true};const d=new Date(),m=d.getHours()*60+d.getMinutes();
  for(let i=0;i<PERIODS.length;i++){const s=toMin(PERIODS[i][1]);if(m>=s&&m<pEnd(i))return {p:PERIODS[i][0],i};}
  return m<toMin(PERIODS[0][1])?{before:true}:{after:true};}
const DAY=()=>TODAY.day;
function cellOf(c,p){const g=(GRID[c]||{})[DAY()];return g?g[p]:null;}
function teachingAt(id,p){
  for(const c of CLASSES){const sub=(typeof SUBS!=="undefined"?SUBS:{})[c+"|"+p];const x=cellOf(c,p);
    if(sub===id&&x)return {c,sub:x.sub,cover:true};
    if(x&&x.t===id&&!(sub&&sub!==id))return {c,sub:x.sub};}
  return null;}
function awayOf(t){
  const st=(typeof STAFF_TODAY!=="undefined"?STAFF_TODAY:{})[t.id];
  if(st&&/leave|absent/i.test(st.state))return {k:"away",t:st.state,why:st.why||""};
  const sa=typeof SATT!=="undefined"?(SATT[isoToday()]||SATT[typeof todayISO==="string"?todayISO:""]||{}):{};
  if(sa[t.id]==="A")return {k:"away",t:"Absent",why:"Marked by HR"};if(sa[t.id]==="L")return {k:"away",t:"On leave",why:"Marked by HR"};
  if(sa[t.id]==="H")return {k:"half",t:"Half day",why:"Marked by HR"};
  if(st&&/late/i.test(st.state))return {k:"late",t:"Late",why:st.why||""};
  return null;}
function nextClass(id,fromI){for(let i=fromI+1;i<PERIODS.length;i++){const p=PERIODS[i][0];if(p==="Break")continue;const x=teachingAt(id,p);if(x)return {p,start:PERIODS[i][1],...x};}return null;}
const dutyList=t=>{const d=t.duties||{};return [t.ct&&"Class in-charge "+t.ct,d.adm&&"Admission desk",d.ew&&"Exam work",ttLabel(t),d.obs&&"Observer"].filter(Boolean);};
function staffState(t,sel){
  const aw=awayOf(t);if(aw&&aw.k==="away")return {k:"away",head:aw.t,line:aw.why};
  const extraNote=aw?aw.t+(aw.why?" · "+aw.why:""):"";
  if(sel.before||sel.after){const nx=sel.before?nextClass(t.id,-1):null;
    return {k:"free",head:sel.before?"Not started yet":"School day over",line:[nx?"First class: period "+nx.p+" · "+cl(nx.c)+" "+nx.sub+" at "+fromMin(toMin(nx.start)):"",extraNote].filter(Boolean).join(" · ")};}
  if(sel.p==="Break")return {k:"free",head:"Break",line:[extraNote].filter(Boolean).join("")||"Everyone is on break"};
  const x=teachingAt(t.id,sel.p),end=fromMin(pEnd(sel.i));
  if(x){const ex=EXTRA.includes(x.sub);return {k:"busy",head:(x.cover?"Covering ":ex?"":"Teaching ")+x.sub+" · "+cl(x.c),line:["Period "+sel.p+" until "+end,x.cover?"substitution":"",extraNote].filter(Boolean).join(" · ")};}
  const nx=nextClass(t.id,sel.i);
  return {k:"free",head:"Free in period "+sel.p,line:[nx?"Next: period "+nx.p+" · "+cl(nx.c)+" "+nx.sub:"No more classes today",extraNote].filter(Boolean).join(" · ")};
}
PAGES.rcstaff={name:"Staff availability",icon:"staff",mod:"core",title:"Staff availability",
  sub:()=>"Who is free, who is teaching and who is away, from today's timetable ("+TODAY.day+"). Updates by the clock.",
  view(){
    const now=periodNow(),pick=S.ui.rcP||"now";
    const sel=pick==="now"?now:(()=>{const i=PERIODS.findIndex(p=>p[0]===pick);return i<0?now:{p:pick,i};})();
    const q=nrm(S.ui.rcQ),f=S.ui.rcF||"all";
    const T0=TEACHERS.filter(t=>!t.left).map(t=>({t,s:staffState(t,sel)}));
    const cnt=k=>T0.filter(x=>x.s.k===k).length;
    const L=T0.filter(x=>(f==="all"||x.s.k===f)&&(!q||nrm(x.t.n+" "+x.t.id+" "+(x.t.subs||[]).join(" ")+" "+(x.t.ct||"")).includes(q)))
      .sort((a,b)=>({free:0,busy:1,away:2}[a.s.k]-{free:0,busy:1,away:2}[b.s.k])||a.t.n.localeCompare(b.t.n));
    const label=pick==="now"?(now.before?"Before school":now.after?"After school":now.p==="Break"?"Break now":"Now · period "+now.p):(pick==="Break"?"Break":"Period "+pick);
    return `<div class="sa-bar">
        <div class="field"><label for="sa-p">Time</label><select id="sa-p" data-set="rcP">${opts([["now","Now"],...PERIODS.map(([p,t])=>[p,(p==="Break"?"Break":"Period "+p)+" · "+fromMin(toMin(t))])],pick)}</select></div>
        <div class="field sa-q"><label for="sa-q">Find a teacher</label><input id="sa-q" type="search" placeholder="Name, subject or class" value="${esc(S.ui.rcQ||"")}" data-set="rcQ" autocomplete="off"></div>
        <div class="sa-when"><b>${esc(label)}</b><span>${esc(TODAY.long||TODAY.day)}</span></div></div>
      <div class="sa-stats">${[["all","Teachers",T0.length],["free","Free",cnt("free")],["busy","Teaching",cnt("busy")],["away","Away",cnt("away")]].map(([k,l,n])=>`<button type="button" class="sa-st sa-${k}" data-ui="rcF:${k}" aria-pressed="${f===k}"><b>${n}</b><span>${l}</span></button>`).join("")}</div>
      ${L.length?`<ul class="sa-list">${L.map(({t,s})=>{const du=dutyList(t);return `<li class="sa-row sa-${s.k}">
        <div class="cell"><span class="av">${ini(t.n)}</span><div><b>${esc(t.n)}</b><div class="sub">${esc((t.subs||[]).join(", ")||"—")}</div></div></div>
        <div class="sa-now"><span class="sa-dot" aria-hidden="true"></span><div><b>${esc(s.head)}</b><small>${esc(s.line||"")}</small></div></div>
        <div class="sa-du">${du.map(x=>`<span>${esc(x)}</span>`).join("")}${t.phone?`<a class="mono" href="tel:${esc(String(t.phone).replace(/\s+/g,""))}">${esc(t.phone)}</a>`:""}</div></li>`;}).join("")}</ul>`
        :note("No teacher matches","Clear the search or choose another filter.","blue")}
      <p class="sub sa-tip">Free means no class in the timetable for that period. A teacher may still be busy with other school work, so call before sending a visitor.</p>`;
  }};
short("rcstaff","Staff");
/* a teacher with the Admission desk duty (given by the admin) works the admission pages */
{const old=teacherMenu;teacherMenu=function(u){const m=old(u).map(([g,ids])=>[g,ids.filter(i=>i!=="thelp")]);
  if((u.duties||{}).adm)m.push(["Admission desk",["acnew","acsec","rcstaff"]]);return m;};}

/* ======================================================================
   3 · Admin → Class management
   ====================================================================== */
const ADMIN=()=>S.role==="office"&&S.okey==="admin";
const allCls=()=>[...CLASSES].sort(byNum);
const bName=c=>BOARDS[c]==="CBSE"?"CBSE":"State Board";
const staffBd=t=>typeof staffBoard==="function"?staffBoard(t):(t.board||"both");
const petOnly=t=>(t.subs||[]).length&&t.subs.every(s=>s==="Physical Education");
const loadIn=(t,c)=>{let n=0;DAYS.forEach(d=>PIDS.forEach(p=>{const x=((GRID[c]||{})[d]||{})[p];if(x&&x.t===t.id)n++;}));return n;};
const loadAll=t=>{let n=0;CLASSES.forEach(c=>{n+=loadIn(t,c);});return n;};
/* the automatic rule: a teacher who is not yet a class in-charge, on the class's board, who teaches that class the most periods a week (fewest periods overall breaks a tie) */
function suggestCT(c,taken){
  const b=BOARDS[c]||"Matric";
  return TEACHERS.filter(t=>!t.left&&!t.ct&&!taken.has(t.id)&&!petOnly(t)&&["both",b].includes(staffBd(t)))
    .map(t=>({t,n:loadIn(t,c),all:loadAll(t)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n||a.all-b.all)[0]||null;
}
function autoPlan(){const taken=new Set(),out=[];allCls().filter(c=>!TEACHERS.some(t=>t.ct===c)).forEach(c=>{const s=suggestCT(c,taken);if(s){taken.add(s.t.id);out.push({c,t:s.t,n:s.n});}else out.push({c,t:null});});return out;}
const reDerive=()=>{try{if(typeof deriveAll==="function")deriveAll();}catch(e){}};
const DUTY=[["adm","Admission desk"],["ew","Exam work"],["ttj","Timetable UKG–8"],["tts","Timetable 9–12"],["obs","Observer"]];
const dutyOn=(t,k)=>{const d=t.duties||{};return !!(d[k]||(d.tt&&(k==="ttj"||k==="tts")));};
const OROLE=()=>Object.keys(OFFICE_ROLES).filter(k=>!["admin","principal"].includes(k)&&!(typeof NO_ROLE!=="undefined"&&NO_ROLE.includes(k))&&["front","accounts","hr","transport","gate","stores","warden"].includes(k));
PAGES.adclass={name:"Class management",icon:"students",mod:"core",title:"Class management",
  sub:"Choose class in-charges, set each class's group and marks, and give staff their roles.",
  view(){
    if(!ADMIN()&&S.role!=="principal")return note("Admin only","This page is for the admin login.","red");
    const t=["ct","set","roles"].includes(S.ui.cmT)?S.ui.cmT:"ct";
    const empty=allCls().filter(c=>!TEACHERS.some(x=>x.ct===c)).length;
    const tabs=subtabs("cmT",[["ct","Class in-charges"+(empty?" ("+empty+" empty)":"")],["set","Class settings"],["roles","Staff roles"]]);
    let body="";
    if(t==="sec")body=(PAGES.acsec?PAGES.acsec.view():note("Not available","The sections page is missing.","red"));
    if(t==="ct")body=ctView();
    if(t==="set")body=setView();
    if(t==="roles")body=rolesView();
    return `<div class="cm-page">${tabs}${body}</div>`;
  }};
function ctView(){
  const plan=autoPlan(),fill=plan.filter(x=>x.t).length;
  const rows=allCls().map(c=>{const cur=TEACHERS.find(x=>x.ct===c),n=STUDENTS.filter(s=>s.cls===c).length;
    const list=TEACHERS.filter(x=>!x.left&&!petOnly(x)).sort((a,b)=>a.n.localeCompare(b.n));
    return `<tr${cur?"":' class="cm-empty"'}><td><b>${esc(cl(c))}</b><div class="sub">${bName(c)}</div></td><td class="num">${n}</td>
      <td><select aria-label="Class in-charge of ${esc(c)}" data-chg="cmCt" data-c="${c}">${opts([["","— No class in-charge —"],...list.map(x=>[x.id,x.n+(x.ct&&x.ct!==c?" (now "+x.ct+")":"")+" · "+loadIn(x,c)+" periods here"])],cur?cur.id:"")}</select></td>
      <td class="sub">${cur?loadIn(cur,c)+" periods a week in this class":`<span class="pm-bad">Empty</span>`}</td></tr>`;});
  return `<div class="cm-head"><div><b>Automatic allocation</b><p class="sub">For each class without a class in-charge, the ERP picks a teacher on the same board who is not yet a class in-charge and teaches that class the most periods a week. Fewest periods overall breaks a tie. You can change any choice by hand below.</p></div>
      <button class="btn primary" data-act="cmAuto"${fill?"":" disabled"}>${fill?"Fill "+fill+" empty class"+(fill>1?"es":"")+" automatically":"No empty class to fill"}</button></div>
    ${table(["Class","#Students","Class in-charge","Load"],rows,760)}`;
}
function setView(){
  const set=(SECTIONS&&SECTIONS.set)||{};
  const rows=allCls().map(c=>{const x=set[c]||{},g=x.group,st=STUDENTS.filter(s=>s.cls===c);
    const grp=g?((Object.values(typeof GROUPS!=="undefined"?GROUPS:{}).flat().find(y=>y[0]===g))||[g,g])[1]:"";
    return `<tr><td><b>${esc(cl(c))}</b><div class="sub">${bName(c)}</div></td><td class="num">${st.length}</td><td>${SENIOR(c)?(grp?esc(grp):'<span class="sub">Any group</span>'):'<span class="sub">—</span>'}</td>
      <td class="num">${x.min!=null?x.min:"—"}</td><td>${(TEACHERS.find(t=>t.ct===c)||{}).n?esc(TEACHERS.find(t=>t.ct===c).n):'<span class="pm-bad">None</span>'}</td>
      <td><button class="btn sm" data-act="ascSet" data-c="${c}">Settings</button></td></tr>`;});
  return `${note("Group and marks","For Classes 11 and 12, each section can take one group, and a minimum of last year's marks. Saving a section's settings places the students of that class and board in the right sections automatically. Students already placed by hand stay where they are when there is a tie.","blue")}
    ${table(["Class","#Students","Group","#Marks from","Class in-charge",""],rows,760)}`;
}
function rolesView(){
  const q=nrm(S.ui.cmQ);
  const T0=TEACHERS.filter(t=>!t.left&&(!q||nrm(t.n+" "+t.id+" "+(t.subs||[]).join(" ")).includes(q))).sort((a,b)=>a.n.localeCompare(b.n));
  const O0=OFFICE.filter(o=>!["admin","principal"].includes(o.okey)&&(!q||nrm(o.n+" "+o.id).includes(q))).sort((a,b)=>a.n.localeCompare(b.n));
  const adm=TEACHERS.filter(t=>(t.duties||{}).adm).length;
  return `<div class="field cm-q"><label for="cm-q">Find staff</label><input id="cm-q" type="search" placeholder="Name, ID or subject" value="${esc(S.ui.cmQ||"")}" data-set="cmQ" autocomplete="off"></div>
    ${note("Admission desk","A teacher given the Admission desk duty sees the admission form next to their own work, the same as Reception. "+adm+" teacher"+(adm===1?" has":"s have")+" it now.","blue")}
    ${block("Faculty duties",table(["Teacher","Class in-charge",...DUTY.map(d=>d[1])],T0.map(t=>`<tr><td><b>${esc(t.n)}</b><div class="sub mono">${t.id} · ${esc((t.subs||[]).join(", ")||"—")}</div></td><td>${t.ct?esc(cl(t.ct)):'<span class="sub">—</span>'}</td>
      ${DUTY.map(([k,l])=>`<td><label class="cm-tog"><input type="checkbox" data-chg="cmDuty" data-id="${t.id}" data-k="${k}"${dutyOn(t,k)?" checked":""}${ADMIN()?"":" disabled"}><span class="vh">${l} for ${esc(t.n)}</span></label></td>`).join("")}</tr>`),860))}
    ${block("Office roles",table(["Staff","Role"],O0.map(o=>`<tr><td><b>${esc(o.n)}</b><div class="sub mono">${o.id}</div></td>
      <td><select aria-label="Role of ${esc(o.n)}" data-chg="cmOkey" data-id="${o.id}"${ADMIN()?"":" disabled"}>${opts(OROLE().map(k=>[k,OFFICE_ROLES[k].t]),o.okey)}</select></td></tr>`),560))}
    <p class="sub">Class in-charges are chosen on the Class in-charges tab. Every change is written in History with your name.</p>`;
}
if(typeof ACT!=="undefined"){
  ACT.cmCt=(d,el)=>{if(!ADMIN())return;const c=d.c,id=el.value,cur=TEACHERS.find(x=>x.ct===c),t=TEACHERS.find(x=>x.id===id);
    if(t&&t.ct&&t.ct!==c){openModal(()=>modalFrame("Move "+esc(t.n)+"?",`<p>${esc(t.n)} is now the class in-charge of ${esc(cl(t.ct))}. Moving them to ${esc(cl(c))} leaves ${esc(cl(t.ct))} without a class in-charge until you choose one.</p>
      <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn" data-act="cmCtNo">Cancel</button><button class="btn primary" data-act="cmCtYes" data-c="${c}" data-id="${id}">Move to ${esc(cl(c))}</button></div>`));return;}
    setCT(c,id,cur);};
  ACT.cmCtNo=()=>{closeModal();render(true);};
  ACT.cmCtYes=d=>{closeModal();setCT(d.c,d.id,TEACHERS.find(x=>x.ct===d.c));};
  ACT.cmAuto=()=>{if(!ADMIN())return;const plan=autoPlan();
    openModal(()=>modalFrame("Fill the empty classes",`<p class="sub">Check the choices. Nothing changes until you press Apply.</p>
      ${table(["Class","Suggested class in-charge","Why"],plan.map(x=>`<tr><td><b>${esc(cl(x.c))}</b></td><td>${x.t?esc(x.t.n):'<span class="pm-bad">Nobody free on this board</span>'}</td><td class="sub">${x.t?x.n+" periods a week in this class":"Choose by hand"}</td></tr>`),520)}
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="cmAutoYes">Apply</button></div>`));};
  ACT.cmAutoYes=()=>{if(!ADMIN())return;const plan=autoPlan().filter(x=>x.t);plan.forEach(x=>{x.t.ct=x.c;});closeModal();reDerive();
    audit("Class management: gave "+plan.length+" class in-charges automatically ("+plan.map(x=>x.c+" "+x.t.n).join(", ")+")","Staff only");toast(plan.length+" class in-charges given");save();};
  ACT.cmDuty=(d,el)=>{if(!ADMIN())return;const t=TEACHERS.find(x=>x.id===d.id);if(!t)return;t.duties=Object.assign({},t.duties);if(t.duties.tt&&(d.k==="ttj"||d.k==="tts")){delete t.duties.tt;t.duties.ttj=true;t.duties.tts=true;}if(el.checked)t.duties[d.k]=true;else delete t.duties[d.k];
    const l=(DUTY.find(x=>x[0]===d.k)||[,""])[1];audit((el.checked?"Gave ":"Took back ")+l+(el.checked?" to ":" from ")+t.n,"Staff only");toast(t.n+": "+l+(el.checked?" given":" taken back"));reDerive();save();};
  ACT.cmOkey=(d,el)=>{if(!ADMIN())return;const o=OFFICE.find(x=>x.id===d.id);if(!o||!OFFICE_ROLES[el.value])return;const was=o.okey;o.okey=el.value;
    audit("Changed the role of "+o.n+": "+((OFFICE_ROLES[was]||{}).t||was)+" → "+OFFICE_ROLES[el.value].t,"Staff only");toast(o.n+" is now "+OFFICE_ROLES[el.value].t);save();};
}
function setCT(c,id,cur){
  if(cur&&cur.id===id)return;
  if(cur)cur.ct=null;const t=TEACHERS.find(x=>x.id===id);
  const from=t&&t.ct;if(t)t.ct=c;reDerive();
  audit("Class management: "+(t?t.n+" is class in-charge of "+c+(from?" (moved from "+from+")":""):c+" has no class in-charge")+(cur?" · was "+cur.n:""),"Staff only");
  toast(t?t.n+" is now class in-charge of "+cl(c):cl(c)+" has no class in-charge now");save();}
if(OFFICE_ROLES.admin){const g=OFFICE_ROLES.admin.menu[0][1];addAfter(g,g.includes("adallot")?"adallot":"adstaff","adclass");}
short("adclass","Classes");

/* ======================================================================
   4 · Class in-charge: forward circulars, feedback inside the assessment record
   ====================================================================== */
const famCount=c=>new Set(STUDENTS.filter(s=>s.cls===c).map(s=>s.fam)).size;
const received=()=>{const A=typeof FAC_AUD!=="undefined"?FAC_AUD:["All faculty","All staff","Everyone","Faculty and parents"];return NOTICES.filter(n=>n.kind!=="class"&&A.includes(n.aud));};
const sentTo=(n,c)=>NOTICES.some(x=>x.fwd===n.id&&x.aud===cl(c));
if(PAGES.tccirc){const ov=PAGES.tccirc.view;PAGES.tccirc.name="Class circulars";PAGES.tccirc.title="Class circulars";PAGES.tccirc.sub="Write a circular to your own class, or forward one the school sent you. The students and parents of your class receive it.";
  PAGES.tccirc.view=function(){const h=ov.apply(this,arguments);if(!isCT())return h;const c=me().ct,L=received();
    const box=block("Forward a circular to "+cl(c),L.length?`<ul class="ccf-list">${L.map(n=>{const done=sentTo(n,c);return `<li class="ccf-row"><div><span class="tag">${esc(n.tag||"Circular")}</span> <b>${esc(n.title)}</b>
      <p>${esc(String(n.body||"").slice(0,220))}${String(n.body||"").length>220?"…":""}</p><small>${esc(n.date||"")} · ${esc(n.by||"")} · to ${esc(n.aud||"")}</small></div>
      ${done?pill("Sent to your class","ok"):`<button class="btn sm primary" data-act="ccFwd" data-id="${n.id}">Forward to my class</button>`}</li>`;}).join("")}</ul>`:`<p class="sub">Circulars from the principal and the office will appear here.</p>`);
    return h.replace(/(<\/form><\/div>)/,"$1"+box);};}
if(PAGES.tcirc){const ov=PAGES.tcirc.view;PAGES.tcirc.view=function(){const h=ov.apply(this,arguments);if(!isCT())return h;
  return `<div class="ccf-hint"><span>Want your class to see one of these?</span><button class="btn sm" data-go="tccirc">Forward to ${esc(cl(me().ct))}</button></div>`+h;};}
if(typeof ACT!=="undefined"){
  ACT.ccFwd=d=>{if(!isCT())return;const n=NOTICES.find(x=>x.id===d.id);if(!n)return;const c=me().ct;
    openModal(()=>modalFrame("Forward to "+esc(cl(c)),`<form data-form="ccFwdSave" class="formgrid"><input type="hidden" name="id" value="${esc(n.id)}">
      <div class="field full"><span class="flabel">Circular</span><b>${esc(n.title)}</b><p class="sub">${esc(n.body||"")}</p></div>
      <div class="field full"><label for="ccf-n">Your note to the class (optional)</label><textarea id="ccf-n" name="note" rows="2" maxlength="400" placeholder="e.g. Please bring the signed slip by Friday."></textarea></div>
      <p class="sub full">The students and parents of ${esc(cl(c))} (${famCount(c)} families) see it in their notices.</p>
      <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Forward</button></div></form>`));};
}
if(typeof FORM!=="undefined")FORM.ccFwdSave=d=>{if(!isCT())return;const n=NOTICES.find(x=>x.id===d.id),c=me().ct;if(!n)return;
  if(sentTo(n,c)){closeModal();toast("Already sent to your class");return;}
  const note=String(d.note||"").trim();
  NOTICES.unshift({id:"N-F"+Date.now().toString(36).toUpperCase(),title:n.title,body:(note?note+"\n\n":"")+n.body,tag:"Class circular",aud:cl(c),kind:"class",ch:["App"],date:"Today, "+now(),by:me().n,read:0,total:famCount(c),fwd:n.id,fwdFrom:n.by||"",attach:n.attach||undefined});
  message("Parents of "+cl(c),n.title,"App","notice");audit("Forwarded circular \""+n.title+"\" to "+c,"Open");closeModal();toast("Forwarded to "+cl(c));save();};

if(PAGES.tassess){const ov=PAGES.tassess.view;PAGES.tassess.view=function(){
  const canFb=(isCT()||S.role==="principal")&&typeof fbTeacherHTML==="function";
  if(!canFb)return ov.apply(this,arguments);
  const v=S.ui.asxV==="fb"?"fb":"rec";
  const seg=`<div class="seg ad-seg asx-v" role="group" aria-label="Show">${[["rec","Assessment record"],["fb","Student feedback"]].map(([k,l])=>`<button class="segbtn${v===k?" on":""}" data-ui="asxV:${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
  if(v==="rec")return seg+ov.apply(this,arguments);
  const ownOnly=isCT()&&S.role==="teacher";
  const c=ownOnly?me().ct:(CLASSES.includes(S.ui.asxCls)?S.ui.asxCls:(S.user&&S.user.ct)||CLASSES[0]);
  const studs=STUDENTS.filter(s=>s.cls===c&&!s.inc).sort((a,b)=>a.roll-b.roll);
  const pick=ownOnly?"":`<div class="field" style="max-width:260px"><label for="asx-fc">Class</label><select id="asx-fc" data-set="asxCls">${opts(CLASSES.map(x=>[x,cl(x)]),c)}</select></div>`;
  return seg+pick+(studs.length?fbTeacherHTML(c,studs):note("No students","There are no students in this class yet.","blue"));};}
if(typeof ACT!=="undefined"&&ACT.fbEdit){const of=ACT.fbEdit;ACT.fbEdit=function(d){if(S.page==="tassess"){S.ui.asxV="fb";S.ui.fbEdit=d.id;render(true);const t=document.getElementById("fb-t");if(t)t.focus();return;}return of.apply(this,arguments);};}

/* ======================================================================
   5 · Faculty: exam names for question papers
   ====================================================================== */
const BASE_EX=["Class test","Unit test","Half-yearly exam","Annual exam","Worksheet","Practice paper"];
window.qpExamList=()=>{const out=[],seen=new Set(),add=n=>{const k=nrm(n);if(n&&!seen.has(k)){seen.add(k);out.push(n);}};
  BASE_EX.forEach(add);(EXAMS||[]).forEach(e=>add(e.name));(typeof QEXAMS!=="undefined"?QEXAMS:[]).forEach(x=>add(x.name));
  const cur=S.ui.qpx;if(cur)add(cur);return out;};
if(typeof ACT!=="undefined"){
  ACT.qexNew=()=>{const mine=(typeof QEXAMS!=="undefined"?QEXAMS:[]).filter(x=>x.by===me().id);
    openModal(()=>modalFrame("Add a new exam name",`<form data-form="qexSave" class="formgrid">
      <div class="field full"><label for="qx-n">Exam name</label><input id="qx-n" name="name" required minlength="3" maxlength="60" placeholder="e.g. Second revision test" autocomplete="off"></div>
      <p class="sub full">Every teacher sees it in the list of exams for question papers. Exam work still creates exams that need marks entry.</p>
      ${mine.length?`<div class="field full"><span class="flabel">Names you added</span><ul class="qx-mine">${mine.map(x=>`<li><span>${esc(x.name)}</span><button type="button" class="btn sm" data-act="qexDel" data-id="${x.id}">Remove</button></li>`).join("")}</ul></div>`:""}
      <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Add and use it</button></div></form>`));};
  ACT.qexDel=d=>{const i=QEXAMS.findIndex(x=>x.id===d.id&&x.by===me().id);if(i<0)return;const n=QEXAMS[i].name;QEXAMS.splice(i,1);if(S.ui.qpx===n)S.ui.qpx="Unit test";audit("Removed exam name "+n,"Staff only");toast("Removed");save();};
}
if(typeof FORM!=="undefined")FORM.qexSave=d=>{const n=String(d.name||"").replace(/\s+/g," ").trim();
  if(n.length<3||n.length>60){toast("Write a name of 3 to 60 letters");return;}
  if(window.qpExamList().some(x=>nrm(x)===nrm(n))&&!BASE_EX.concat((EXAMS||[]).map(e=>e.name)).some(x=>nrm(x)===nrm(n))&&QEXAMS.some(x=>nrm(x.name)===nrm(n))){S.ui.qpx=QEXAMS.find(x=>nrm(x.name)===nrm(n)).name;closeModal();toast("That name is already there. It is chosen for your paper.");render(true);return;}
  if(BASE_EX.concat((EXAMS||[]).map(e=>e.name)).some(x=>nrm(x)===nrm(n))){S.ui.qpx=window.qpExamList().find(x=>nrm(x)===nrm(n));closeModal();toast("That exam is already in the list. It is chosen for your paper.");render(true);return;}
  QEXAMS.push({id:"QX"+Date.now().toString(36).toUpperCase(),name:n,by:me().id,at:isoToday()});S.ui.qpx=n;
  audit("Added exam name "+n+" for question papers","Staff only");closeModal();toast("\""+n+"\" added and chosen for your paper");save();};

/* ======================================================================
   6 · HR office: records, data upload, final question papers
   ====================================================================== */
const HRK=()=>RK()==="hr"||S.role==="principal";
if(OFFICE_ROLES.hr){const g=OFFICE_ROLES.hr.menu[0][1];g.unshift("hrec");g.splice(g.indexOf("hrec")+1,0);
  addAfter(g,"adatt","adup");addAfter(g,"adup","hqp");OFFICE_ROLES.hr.t="HR office";OFFICE_ROLES.hr.menu[0][0]="HR office";}
short("hrec","Records");short("hqp","Papers");
const KIND_L={teacher:"Faculty",office:"Office",worker:"Support staff",student:"Student"};
function people(q){
  const Q=nrm(q);if(!Q)return [];const out=[];
  STUDENTS.forEach(s=>{if(nrm(s.name+" "+s.id+" "+(s.emis||"")+" "+(s.father||"")+" "+(s.mother||"")+" "+(s.phone||"")+" "+s.cls).includes(Q))out.push({k:"S",id:s.id,n:s.name,d:cl(s.cls)+" · roll "+s.roll,t:"student"});});
  TEACHERS.forEach(t=>{if(nrm(t.n+" "+t.id+" "+(t.subs||[]).join(" ")+" "+(t.phone||"")).includes(Q))out.push({k:"T",id:t.id,n:t.n,d:(t.subs||[]).join(", ")||"Faculty",t:"teacher"});});
  OFFICE.filter(o=>o.okey!=="admin").forEach(o=>{if(nrm(o.n+" "+o.id+" "+(o.phone||"")).includes(Q))out.push({k:"O",id:o.id,n:o.n,d:o.okey==="principal"?"Principal":((OFFICE_ROLES[o.okey]||{}).t||o.okey),t:"office"});});
  WK().forEach(w=>{if(nrm(w.n+" "+w.id+" "+(w.desig||w.kind||"")+" "+(w.phone||"")).includes(Q))out.push({k:"W",id:w.id,n:w.n,d:w.desig||w.kind||"Support staff",t:"worker"});});
  return out;}
const kv=rows=>`<dl class="hx-dl">${rows.filter(r=>r[1]!=null&&r[1]!=="").map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
function stuRecord(s){
  const A=(typeof ASSESS!=="undefined"&&ASSESS[s.id])||{};
  const ex=(EXAMS||[]).filter(e=>((MARKS[s.id]||{})[e.id])&&Object.values(MARKS[s.id][e.id]).some(v=>v!=null&&v!==""));
  const subs=[...new Set(ex.flatMap(e=>Object.keys(MARKS[s.id][e.id])))];
  const fb=(typeof FEEDBACK!=="undefined"?FEEDBACK:[]).filter(f=>f.sid===s.id);
  const sum=yearSummary(s);
  const info=[["Admission no.",s.id],["Class",cl(s.cls)+" · roll "+s.roll],["Board",bName(s.cls)],["Group",typeof groupOf==="function"?groupOf(s):""],["Gender",s.gender==="F"?"Girl":"Boy"],["Date of birth",s.dob],["Blood group",s.blood],
    ["Father",s.father],["Mother",s.mother],["Phone",s.phone],["Other phone",s.phone2],["Email",s.email],["Address",s.addr],["EMIS no.",s.emis],["Community",s.community],["Religion",s.religion],["Mother tongue",s.lang],
    ["Aadhaar",s.aadhaar?String(s.aadhaar).replace(/\d(?=\d{4})/g,"X"):""],["House",s.house],["School bus",s.route||"Own transport"],["Hostel",s.hostel?"Yes":""],["Joined",s.joined],["Old admission no.",s.oldAdm]];
  return {title:s.name,sub:s.id+" · "+cl(s.cls),
    html:`${block("Student details",kv(info))}
      ${block("Marks",ex.length?table(["Exam",...subs],ex.map(e=>`<tr><td><b>${esc(e.name||e.id)}</b><div class="sub">out of ${e.max||100}</div></td>${subs.map(sb=>{const v=MARKS[s.id][e.id][sb];return `<td class="num">${v==null||v===""?"—":esc(v)}</td>`;}).join("")}</tr>`),Math.max(480,subs.length*90+160)):`<p class="sub">No marks yet this year.</p>`)}
      ${block("Attendance and assessment",kv([["Attendance this term",s.att!=null?s.att+"%":""],["Year average",sum.pct!=null?sum.pct+"%":""],["Height",A.height?A.height+" cm":""],["Weight",A.weight?A.weight+" kg":""],["Health",sum.health],["Talents",A.talents],["Sports",A.sports],["Clubs",A.clubs],["Class teacher's remark",A.remark],["Sports wins",sum.ach||""]]))}
      ${block("Teacher feedback · "+fb.length,fb.length?table(["Date","Rating","Note","By"],fb.slice(0,20).map(f=>`<tr><td class="nowrap">${esc(nice(f.date))}</td><td>${esc(RLAB[f.rating]||f.rating||"")}</td><td class="wrap">${esc([(f.tags||[]).join(", "),f.text].filter(Boolean).join(" · "))}</td><td>${esc(f.byName||staffName(f.by))}</td></tr>`),620):`<p class="sub">No feedback written.</p>`)}
      ${(s.hist||[]).length?block("Earlier years",table(["Year","Class","#Result"],s.hist.map(h=>`<tr><td>${esc(h.y)}</td><td>${esc(cl(h.cls))}</td><td class="num">${h.pct!=null?h.pct+"%":""} ${esc(h.res||"")}</td></tr>`),420)):""}`,
    csv:[["Field","Value"],...info.filter(r=>r[1]),...ex.flatMap(e=>subs.map(sb=>[e.name+" · "+sb,MARKS[s.id][e.id][sb]==null?"":MARKS[s.id][e.id][sb]])),["Attendance",s.att!=null?s.att+"%":""],["Remark",A.remark||""]]};
}
function staffRecord(x,kind){
  const ym=isoToday().slice(0,7),days=Object.keys(typeof SATT!=="undefined"?SATT:{}).filter(d=>d.slice(0,7)===ym);
  const c=k=>days.filter(d=>(SATT[d]||{})[x.id]===k).length,lb=(typeof LEAVE_BAL!=="undefined"&&LEAVE_BAL[x.id])||null;
  const info=[["Staff ID",x.id],["Name",x.n],["Type",KIND_L[kind]],["Role",kind==="office"?(x.okey==="principal"?"Principal":(OFFICE_ROLES[x.okey]||{}).t||x.okey):kind==="worker"?(x.desig||x.kind):""],
    ["Subjects",(x.subs||[]).join(", ")],["Class in-charge",x.ct?cl(x.ct):""],["Duties",dutyList(x).filter(d=>!/^Class in-charge/.test(d)).join(", ")],["Board",x.board&&x.board!=="both"?(x.board==="CBSE"?"CBSE":"State Board"):kind==="teacher"?"Both":""],
    ["Phone",x.phone],["Email",x.email],["Address",x.addr],["Qualification",x.qual&&x.qual!=="—"?x.qual:""],["Experience",x.exp?x.exp+" years":""],["Joined",x.joined&&x.joined!=="—"?x.joined:""]];
  return {title:x.n,sub:x.id+" · "+KIND_L[kind],
    html:`${block("Staff details",kv(info))}
      ${block("Attendance this month",kv([["Absent",String(c("A"))],["Half days",String(c("H"))],["Leave",String(c("L"))],["Days marked",String(days.length)],["Leave balance",lb?Object.entries(lb).map(([k,v])=>k+" "+v).join(" · "):""]]))}`,
    csv:[["Field","Value"],...info.filter(r=>r[1]),["Absent this month",c("A")],["Half days this month",c("H")],["Leave this month",c("L")]]};
}
function recOf(sel){if(!sel)return null;const [k,id]=sel.split(":");
  if(k==="S"){const s=sById(id);return s?stuRecord(s):null;}
  if(k==="T"){const t=TEACHERS.find(x=>x.id===id);return t?staffRecord(t,"teacher"):null;}
  if(k==="O"){const o=OFFICE.find(x=>x.id===id);return o?staffRecord(o,"office"):null;}
  if(k==="W"){const w=WK().find(x=>x.id===id);return w?staffRecord(w,"worker"):null;}
  return null;}
const SETS=()=>window.vvHrSet||[];
PAGES.hrec={name:"Records",icon:"clip",mod:"core",title:"School records",sub:"Find any student or staff member and print or download their record, or browse every table of the school's data.",
  view(){
    if(!HRK())return note("HR only","This page is for the HR office and the principal.","red");
    const v=S.ui.hxV==="table"?"table":"find";
    const tabs=`<div class="seg ad-seg" role="group" aria-label="Show">${[["find","Find a person"],["table","Browse a table"]].map(([k,l])=>`<button class="segbtn${v===k?" on":""}" data-ui="hxV:${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
    if(v==="table")return `<div class="hx">${tabs}${tableView()}</div>`;
    const L=people(S.ui.hxQ),R=recOf(S.ui.hxSel);
    const counts=`<div class="hx-counts">${[["Students",STUDENTS.length],["Faculty",TEACHERS.length],["Office",OFFICE.filter(o=>o.okey!=="admin").length],["Support staff",WK().length]].map(([l,n])=>`<div><b>${n}</b><span>${l}</span></div>`).join("")}</div>`;
    return `<div class="hx">${tabs}${counts}
      <div class="field hx-q"><label for="hx-q">Search</label><input id="hx-q" type="search" placeholder="Name, admission no., staff ID, EMIS, parent or phone" value="${esc(S.ui.hxQ||"")}" data-set="hxQ" autocomplete="off"></div>
      <div class="hx-grid"><div class="hx-res">${S.ui.hxQ?(L.length?`<p class="sub">${L.length>40?"First 40 of "+L.length:L.length} found</p><ul>${L.slice(0,40).map(p=>`<li><button type="button" data-ui="hxSel:${p.k}:${p.id}" aria-current="${S.ui.hxSel===p.k+":"+p.id}"><span class="av">${ini(p.n)}</span><span><b>${esc(p.n)}</b><small>${esc(p.id)} · ${esc(p.d)}</small></span><span class="pill mute">${KIND_L[p.t]}</span></button></li>`).join("")}</ul>`:`<p class="sub">Nobody matches “${esc(S.ui.hxQ)}”.</p>`):`<p class="sub">Type a name, an admission number, a staff ID, a parent's name or a phone number.</p>`}</div>
      <div class="hx-rec">${R?`<div class="hx-rh"><div><h3>${esc(R.title)}</h3><span class="sub">${esc(R.sub)}</span></div><div class="row"><button class="btn" data-act="hxPrint">Print</button><button class="btn" data-act="hxCsv">Download</button>${S.ui.hxSel.startsWith("S:")&&PAGES.acstu?`<button class="btn primary" data-act="acOpen" data-id="${esc(S.ui.hxSel.slice(2))}">Edit details</button>`:""}</div></div><div id="hx-print">${R.html}</div>`:`<div class="hx-none">Choose someone from the results to see their full record.</div>`}</div></div></div>`;
  }};
function tableView(){
  const S2=SETS(),k=S2.some(x=>x[0]===S.ui.hxT)?S.ui.hxT:(S2[0]||[])[0];
  if(!S2.length)return note("Not available","The data tables are missing.","red");
  const it=S2.find(x=>x[0]===k),D=S.ui.hxD;
  let tbl=`<p class="sub">Press Load to see the rows.</p>`;
  if(D&&D.k===k){const q=nrm(S.ui.hxTq),rows=D.rows.filter(r=>!q||nrm(r.join(" ")).includes(q));
    tbl=`<div class="hx-tb"><div class="field"><label for="hx-tq">Filter rows</label><input id="hx-tq" type="search" value="${esc(S.ui.hxTq||"")}" data-set="hxTq" placeholder="Type to filter" autocomplete="off"></div>
      <span class="sub">${rows.length} of ${D.rows.length} rows${rows.length>300?" · first 300 shown":""}</span>
      <div class="row"><button class="btn" data-act="hxTPrint">Print</button><button class="btn" data-act="hxTCsv">Download CSV</button><button class="btn primary" data-act="hxTXls">Download Excel</button></div></div>
      ${table(D.cols,rows.slice(0,300).map(r=>`<tr>${r.map(c=>`<td>${esc(c==null?"":c)}</td>`).join("")}</tr>`),Math.max(620,D.cols.length*110))}`;}
  return `<div class="hx-pick"><div class="field"><label for="hx-t">Table</label><select id="hx-t" data-set="hxT">${opts(S2.map(x=>[x[0],x[1]]),k)}</select></div><span class="sub">${esc(it[2])}</span>
    <button class="btn primary" data-act="hxLoad"${S.ui.hxBusy?" disabled":""}>${S.ui.hxBusy?"Loading…":D&&D.k===k?"Reload":"Load"}</button></div>${tbl}`;
}
const filtRows=()=>{const D=S.ui.hxD,q=nrm(S.ui.hxTq);return D?D.rows.filter(r=>!q||nrm(r.join(" ")).includes(q)):[];};
const stamp=()=>isoToday();
if(typeof ACT!=="undefined"){
  ACT.hxPrint=()=>{const R=recOf(S.ui.hxSel);if(!R)return;audit("Printed the record of "+R.title,"Staff only");
    window.vvPrintHTML(`<div class="hx-print"><h2>${esc(SCHOOL.name)}</h2><h3>${esc(R.title)} <small>${esc(R.sub)}</small></h3>${R.html}<p class="sub">Printed ${esc(nice(isoToday()))} by ${esc(S.user.n)}</p></div>`);};
  ACT.hxCsv=()=>{const R=recOf(S.ui.hxSel);if(!R)return;csvDownload(nrm(R.title).replace(/\W+/g,"-")+"-record-"+stamp()+".csv",R.csv[0],R.csv.slice(1));audit("Downloaded the record of "+R.title,"Staff only");};
  ACT.hxLoad=async()=>{const S2=SETS(),k=S2.some(x=>x[0]===S.ui.hxT)?S.ui.hxT:S2[0][0],it=S2.find(x=>x[0]===k);S.ui.hxBusy=true;render(true);
    try{const D=await window.vvHrGet(it[1]);const r=it[3](D);S.ui.hxD={k,cols:r.cols,rows:r.rows};S.ui.hxTq="";}catch(e){toast(e.message||"Could not load");}
    S.ui.hxBusy=false;render(true);};
  ACT.hxTCsv=()=>{const D=S.ui.hxD;if(!D)return;csvDownload(D.k+"-"+stamp()+".csv",D.cols,filtRows());audit("Downloaded "+D.k+" ("+filtRows().length+" rows)","Staff only");};
  ACT.hxTXls=async()=>{const D=S.ui.hxD;if(!D)return;try{if(!window.XLSX)await loadScript("vendor/xlsx.full.min.js");const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([D.cols,...filtRows()]),String(D.k).slice(0,31));XLSX.writeFile(wb,D.k+"-"+stamp()+".xlsx");audit("Downloaded "+D.k+" as Excel","Staff only");}catch(e){toast(e.message||"Could not make the file");}};
  ACT.hxTPrint=()=>{const D=S.ui.hxD;if(!D)return;const rows=filtRows().slice(0,2000),it=SETS().find(x=>x[0]===D.k)||[];
    window.vvPrintHTML(`<div class="hx-print"><h2>${esc(SCHOOL.name)}</h2><h3>${esc(it[1]||D.k)} <small>${rows.length} rows · ${esc(nice(isoToday()))}</small></h3><table class="hx-pt"><thead><tr>${D.cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c==null?"":c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,D.cols.length>6?"landscape":"portrait");
    audit("Printed "+(it[1]||D.k),"Staff only");};
}

/* final question papers, forwarded by the faculty */
/* v59b · copies to print, worked out by itself: students present + exactly 1 extra copy.
   Exam date: the exam timetable row for that class and subject (same exam name first).
   Students: only those who take the subject (11/12 groups). On the exam day, once the class register is marked,
   the absent students are left out; before that the whole class is counted, and the number updates when the register is marked. */
const ISO=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||""));
function examDateOf(q){
  const [c,s]=String(q.key).split("|"),nx=nrm(q.exam);
  const rows=[];(typeof EXAM_TT!=="undefined"?EXAM_TT:[]).filter(t=>t.status!=="draft").forEach(t=>{const R=(t.pub&&t.status==="published"?t.pub.rows:t.rows)||[];
    R.forEach(r=>{if(r.cls===c&&r.sub===s&&ISO(r.date))rows.push({date:r.date,session:r.session||"",same:nrm(t.exam)===nx||nrm(t.exam).includes(nx)||nx.includes(nrm(t.exam)),pub:t.status==="published",exam:t.exam});});});
  if(!rows.length)return null;
  const today=isoToday(),up=rows.filter(r=>r.date>=today);
  rows.sort((a,b)=>(b.same-a.same)||(b.pub-a.pub)||a.date.localeCompare(b.date));
  const same=rows.filter(r=>r.same);if(same.length)return (same.find(r=>r.date>=today)||same[same.length-1]);
  return up.sort((a,b)=>a.date.localeCompare(b.date))[0]||rows[0];
}
function copyInfo(q,live){
  const [c,s]=String(q.key).split("|");
  /* a printed paper keeps the numbers it was printed with */
  if(!live&&q.hr&&q.hr.printed&&q.hr.copies)return {cls:c,sub:s,date:q.hr.date||"",session:"",present:q.hr.present,strength:q.hr.present,absent:0,extra:1,copies:q.hr.copies,how:"printed "+q.hr.printed,onDay:false};
  const studs=STUDENTS.filter(x=>x.cls===c&&(typeof takes!=="function"||!SENIOR(c)||takes(x,s)));
  const ed=examDateOf(q),reg=(typeof TODAY_REG!=="undefined"&&TODAY_REG[c])||null;
  const onDay=ed&&(ed.date===isoToday()||(typeof todayISO==="string"&&ed.date===todayISO));
  let present=studs.length,how="class strength";
  if(onDay&&reg&&reg.marked){present=studs.filter(x=>(reg.marks||{})[x.id]!=="A").length;how="present today (register)";}
  else if(onDay)how="class strength · register not marked yet";
  else if(ed&&ed.date<isoToday())how="class strength · exam date passed";
  else how=ed?"class strength · updates on the exam day":"class strength · no exam date yet";
  return {cls:c,sub:s,date:ed&&ed.date,session:ed&&ed.session,present,strength:studs.length,absent:studs.length-present,extra:1,copies:present+1,how,onDay:!!onDay};
}
window.vvQpCopies=copyInfo;
const copyLine=ci=>`<div class="hq-copy" role="group" aria-label="Copies to print">
  <div><span>Class</span><b>${esc(cl(ci.cls))}</b></div>
  <div><span>Exam date</span><b>${ci.date?esc(nice(ci.date))+(ci.session?" · "+esc(ci.session):""):"Not in the timetable"}</b></div>
  <div><span>Students present</span><b>${ci.present}</b><small>${esc(ci.how)}${ci.absent?" · "+ci.absent+" absent":""}</small></div>
  <div><span>Extra copy</span><b>1</b></div>
  <div class="hq-tot"><span>Copies to print</span><b>${ci.copies}</b></div></div>`;
const qpList=()=>Object.values(QPAPERS||{}).filter(q=>q.status==="forwarded");
const qpSt=q=>q.hr&&q.hr.printed?"printed":q.hr&&q.hr.recv?"recv":"new";
const QST={new:["New","warn"],recv:["Received","info"],printed:["Printed","ok"]};
PAGES.hqp={name:"Question papers",icon:"doc",mod:"exams",title:"Final question papers",sub:"Papers the faculty have forwarded. Open one to read it, download it, or print it for the exam.",
  view(){
    if(!HRK())return note("HR only","This page is for the HR office and the principal.","red");
    const all=qpList(),f=["all","new","recv","printed"].includes(S.ui.hqF)?S.ui.hqF:"all",q=nrm(S.ui.hqQ);
    const L=all.filter(x=>(f==="all"||qpSt(x)===f)&&(!q||nrm(x.key+" "+x.exam+" "+staffName(x.by)).includes(q))).sort((a,b)=>byNum(a.key,b.key));
    const n=k=>all.filter(x=>qpSt(x)===k).length,tot=L.filter(x=>qpSt(x)!=="printed").reduce((a,x)=>a+copyInfo(x).copies,0);
    return `<div class="sa-stats hq-stats">${[["all","All papers",all.length],["new","New",n("new")],["recv","Received",n("recv")],["printed","Printed",n("printed")]].map(([k,l,c])=>`<button type="button" class="sa-st" data-ui="hqF:${k}" aria-pressed="${f===k}"><b>${c}</b><span>${l}</span></button>`).join("")}</div>
      <p class="sub hq-rule">Copies to print = students present + 1 extra copy. Worked out from the exam timetable and the class register; nothing to type.${tot?" <b>"+tot+" copies</b> still to print in this list.":""}</p>
      <div class="field hx-q"><label for="hq-q">Search</label><input id="hq-q" type="search" placeholder="Class, subject, exam or teacher" value="${esc(S.ui.hqQ||"")}" data-set="hqQ" autocomplete="off"></div>
      ${L.length?table(["Class · subject","Exam","Exam date","#Present","#Extra","#Copies to print","Teacher","Status",""],L.map(x=>{const [c,s]=x.key.split("|"),st=qpSt(x),ci=copyInfo(x);return `<tr><td><b>${esc(cl(c))} · ${esc(s)}</b><div class="sub">${bName(c)}</div></td><td>${esc(x.exam||"")}</td>
        <td class="nowrap">${ci.date?esc(nice(ci.date)):'<span class="sub">Not set</span>'}</td><td class="num" title="${esc(ci.how)}">${ci.present}</td><td class="num">1</td><td class="num"><b class="hq-n">${ci.copies}</b></td>
        <td>${esc(staffName(x.by))}<div class="sub">${esc(x.at||"")}</div></td>
        <td>${pill(...QST[st])}${x.hr&&x.hr.printed?`<div class="sub">${esc(x.hr.printed)}${x.hr.copies?" · "+x.hr.copies+" copies":""}</div>`:""}</td><td><button class="btn sm${st==="new"?" primary":""}" data-act="hqOpen" data-k="${esc(x.key)}">Open</button></td></tr>`;}),1080)
        :note(all.length?"No paper matches":"No papers yet",all.length?"Clear the search or the filter.":"When a teacher forwards a final question paper, it appears here and you are emailed.","blue")}`;
  }};
function hqModal(k){const q=QPAPERS[k],P=QP[k];if(!q)return modalFrame("Question paper",note("Not found","This paper was taken back by the teacher.","amber"));
  const [c,s]=k.split("|");
  return modalFrame(esc(cl(c))+" · "+esc(s)+" · "+esc(q.exam||""),
    copyLine(copyInfo(q))+`<div class="row hq-acts noprint"><button class="btn primary" data-act="hqPrint" data-k="${esc(k)}">Print</button><button class="btn" data-act="hqDoc" data-k="${esc(k)}">Download Word</button><button class="btn" data-act="hqDoc" data-k="${esc(k)}" data-key="1">Answer key (Word)</button>
      ${q.hr&&q.hr.printed?pill("Printed "+q.hr.printed,"ok"):`<button class="btn" data-act="hqDone" data-k="${esc(k)}">Mark as printed</button>`}</div>
     ${P?qpPaperHTML(P,{key:false}):note("Paper not found","Reload the page, or ask the teacher to forward it again.","amber")}
     ${block("History",table(["When","Who","What"],(q.history||[]).map(h=>`<tr><td>${esc(h[0])}</td><td>${esc(h[1])}</td><td>${esc(h[2])}</td></tr>`),480))}`,
    {sub:"By "+esc(staffName(q.by))+" · forwarded "+esc(q.at||"")});}
if(typeof ACT!=="undefined"){
  ACT.hqOpen=d=>{const q=QPAPERS[d.k];if(!q)return;
    if(RK()==="hr"&&!(q.hr&&q.hr.recv)){q.hr=Object.assign({},q.hr,{recv:nice(isoToday()),by:S.user.id,byN:S.user.n});q.history=(q.history||[]).concat([["Today "+now(),S.user.n,"Received by the HR office"]]);save();}
    openModal(()=>hqModal(d.k),{wide:true});};
  ACT.hqDoc=d=>{const P=QP[d.k];if(!P){toast("Paper not found");return;}const key=!!d.key;saveFile(qpFile(P,key)+".docx",makeDocx(qpDocParas(P,key)));audit("HR downloaded the "+(key?"answer key":"question paper")+" "+d.k,"Staff only");};
  ACT.hqPrint=d=>{const P=QP[d.k];if(!P){toast("Paper not found");return;}const ci=copyInfo(QPAPERS[d.k],true);
    window.vvPrintHTML(qpPaperHTML(P,{key:false}));toast("Print "+ci.copies+" copies ("+ci.present+" students + 1 extra). Set copies to "+ci.copies+" in the print window.");audit("HR printed question paper "+d.k+" · "+ci.copies+" copies","Staff only");};
  ACT.hqDone=d=>{if(RK()!=="hr"){toast("The HR office marks papers as printed");return;}const q=QPAPERS[d.k];if(!q)return;
    const ci=copyInfo(q,true);q.hr=Object.assign({},q.hr,{recv:(q.hr&&q.hr.recv)||nice(isoToday()),printed:nice(isoToday()),by:S.user.id,byN:S.user.n,copies:ci.copies,present:ci.present,date:ci.date||""});q.history=(q.history||[]).concat([["Today "+now(),S.user.n,"Printed by the HR office · "+ci.copies+" copies ("+ci.present+" students + 1 extra)"]]);
    audit("Marked question paper "+d.k+" as printed","Staff only");toast("Marked as printed. The teacher can't take it back now.");save();};
}

/* ======================================================================
   7 · Security: only School bus entry
   ====================================================================== */
PAGES.gbus={name:"School bus entry",icon:"bus",mod:"core",title:"School bus entry",sub:"Write down each school bus as it comes in and goes out.",
  view(){S.ui.geK="bus";const h=PAGES.gentry?PAGES.gentry.view():"";return h.replace(/<div class="seg ad-seg">[\s\S]*?<\/div>/,"");}};
if(OFFICE_ROLES.gate){OFFICE_ROLES.gate.menu=[["Security",["gbus"]]];OFFICE_ROLES.gate.t="Security";}
short("gbus","Buses");
})();
