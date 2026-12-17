/* v38 · HR: all the school's data, ready to download
   Each area downloads as its own Excel-ready file (CSV), or everything at once as one Excel workbook with a sheet per area.
   The rows come from the server (/api/hr/data), complete, for HR and the principal only. Every download is written in History.
   Not included: passwords, logins, and confidential health and counselling notes. */
(function(){
const page=h=>`<div class="ec-page hd-page">${h}</div>`;
const HR=()=>roleKey()==="hr"||S.role==="principal";
const yes=v=>v?"Yes":"";
const join=v=>Array.isArray(v)?v.join(", "):v==null?"":v;
let CACHE=null;
async function getData(what){
  if(CACHE&&Date.now()-CACHE.t<60e3)return CACHE.d;
  const r=await apiCall("GET","/api/hr/data?what="+encodeURIComponent(what||"everything"));CACHE={t:Date.now(),d:r.data};return r.data;
}
const KIND={visitor:"Visitor",vehicle:"Vehicle",bus:"School bus"};
const SET=[
 ["students","Students","Every student with parents, contact, class, hostel and bus",D=>({cols:["Adm. no.","Name","Class","Roll","Gender","Date of birth","Father","Mother","Phone","Other phone","Email","Address","Aadhaar","Blood group","House","Bus route","Hostel","RTE","Joined","Old adm. no."],
   rows:D.STUDENTS.map(s=>[s.id,s.name,s.cls,s.roll,s.gender==="F"?"Girl":"Boy",s.dob,s.father,s.mother,s.phone,s.phone2,s.email,s.addr,s.aadhaar,s.blood,s.house,s.route||"",yes(s.hostel),yes(s.rte),s.joined,s.oldAdm||""])})],
 ["faculty","Faculty","Teachers, subjects, class teacher, contact",D=>({cols:["Staff ID","Name","Subjects","Class teacher of","Board","Qualification","Experience (years)","Joined","Phone","Email"],
   rows:D.TEACHERS.map(t=>[t.id,t.n,join(t.subs),t.ct||"",t.board||"",t.qual,t.exp,t.joined,t.phone,t.email])})],
 ["office","Office staff","Office roles and contact",D=>({cols:["Staff ID","Name","Role","Qualification","Joined","Phone","Email"],
   rows:D.OFFICE.filter(o=>o.okey!=="admin").map(o=>[o.id,o.n,o.okey==="principal"?"Principal":((OFFICE_ROLES[o.okey]||{}).t||o.okey),o.qual,o.joined,o.phone||"",o.email||""])})],
 ["support","Support staff","Drivers, attendants, ayahs and others",D=>({cols:["Staff ID","Name","Work","Phone","Joined"],
   rows:(D.WORKERS||[]).map(x=>[x.id,x.n,x.desig||x.kind,x.phone||"",x.joined||""])})],
 ["staffatt","Staff attendance","Every day marked: absent, half day, leave (everyone else present)",D=>{const nm=names(D);const rows=[];
   Object.keys(D.SATT||{}).sort().forEach(d=>Object.entries(D.SATT[d]||{}).forEach(([id,c])=>rows.push([d,id,nm[id]||id,{A:"Absent",H:"Half day",L:"Leave with pay"}[c]||c])));
   return {cols:["Date","Staff ID","Name","Marked"],rows};}],
 ["studatt","Student attendance (today)","Today's forenoon and afternoon registers",D=>{const rows=[];
   D.STUDENTS.forEach(s=>{const f=(D.TODAY_REG||{})[s.cls]||{},a=(D.TODAY_REG_AN||{})[s.cls]||{};const t=m=>({P:"Present",A:"Absent",L:"Late"})[m]||"";
     rows.push([s.cls,s.roll,s.id,s.name,f.marked?t((f.marks||{})[s.id]):"Not marked",a.marked?t((a.marks||{})[s.id]):"Not marked",s.att!=null?s.att+"%":""]);});
   return {cols:["Class","Roll","Adm. no.","Name","Forenoon","Afternoon","Attendance this term"],rows};}],
 ["marks","Marks","Every student's marks in every exam and subject",D=>{const sn=sNames(D),rows=[],ex=Object.fromEntries((D.EXAMS||[]).map(e=>[e.id,e.name||e.id]));
   Object.entries(D.MARKS||{}).forEach(([sid,es])=>Object.entries(es||{}).forEach(([e,subs])=>Object.entries(subs||{}).forEach(([sub,m])=>{if(m!=null&&m!=="")rows.push([sid,(sn[sid]||{}).name||"",(sn[sid]||{}).cls||"",ex[e]||e,sub,m]);})));
   return {cols:["Adm. no.","Name","Class","Exam","Subject","Marks"],rows};}],
 ["hostel","Hostel students","Who stays in the hostel, room and bed",D=>{const H=D.HSTL||{stay:{}};return {cols:["Adm. no.","Name","Class","Room","Bed","Since"],
   rows:D.STUDENTS.filter(s=>s.hostel).map(s=>{const r=(H.stay||{})[s.id];return [s.id,s.name,s.cls,r?r.room:"Waiting",r?r.bed+1:"",r?r.since:""];})};}],
 ["outpass","Hostel outpasses","Every outpass: approved, out, back",D=>{const sn=sNames(D);return {cols:["Outpass","Adm. no.","Name","Going to","With","Leaves","Back by","Status","Left at","Back at","Asked by"],
   rows:((D.HSTL||{}).outpass||[]).map(o=>[o.id,o.sid,(sn[o.sid]||{}).name||"",o.to,o.with||"",o.from,o.back,o.status,o.outAt||"",o.inAt||"",o.by])};}],
 ["gate","Gate log","Visitors, vehicles and school buses (last 30 days)",D=>({cols:["Date","Type","Visitor","People","To meet","Vehicle no.","Vehicle type","Driver","Phone","Purpose","Students on bus","In","Out","Entered by"],
   rows:(D.GATELOG||[]).map(x=>[x.date,KIND[x.kind]||x.kind,x.name||"",x.count||"",x.meet||"",x.vno||"",x.vtype||"",x.driver||"",x.phone||"",x.purpose||"",x.kids==null?"":x.kids,x.in,x.out||"",x.by||""])})],
 ["timetable","Timetable","Every class, day and period",D=>{const nm=names(D),rows=[];
   Object.keys(D.GRID||{}).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).forEach(c=>Object.entries(D.GRID[c]||{}).forEach(([d,ps])=>Object.entries(ps||{}).forEach(([p,x])=>{if(x)rows.push([c,d,p,x.sub||"",x.t?nm[x.t]||x.t:""]);})));
   return {cols:["Class","Day","Period","Subject","Teacher"],rows};}],
 ["allot","Subject allotment","Who teaches which subject in each class",D=>{const nm=names(D);return {cols:["Class","Subject","Teacher"],
   rows:Object.entries(D.ASSIGN||{}).map(([k,t])=>[k.split("|")[0],k.split("|")[1],nm[t]||t]).sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true}))};}],
 ["syllabus","Syllabus progress","Chapters finished in each class and subject",D=>({cols:["Class","Subject","Chapters finished","Total chapters"],
   rows:Object.entries(D.SYLLABUS||{}).map(([k,y])=>[k.split("|")[0],k.split("|")[1],y.done||0,y.total||(y.chapters||[]).length||""]).sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true}))})],
 ["lessons","Lessons taken","Teachers' day updates",D=>{const nm=names(D);return {cols:["Date","Period","Class","Subject","Teacher","Chapter","Topic","Status"],
   rows:Object.values(D.LESSON_PLANS||{}).filter(x=>x&&x.upd).map(x=>[x.date,x.p,x.cls,x.sub,nm[x.by]||x.by,x.chName||"",x.topic||"",x.status||""])};}],
 ["buses","School buses","Routes, vehicles, drivers and stops",D=>({cols:["Route","Bus","Driver","Attendant","Phone","Stops"],
   rows:(D.ROUTES||[]).map(r=>[r.id,r.bus,r.driver||"",r.attendant||"",r.phone||"",join(r.stops)])})],
 ["books","Library books","Book list",D=>({cols:["Accession","Title","Author","Category","Copies"],rows:(D.BOOKS||[]).map(b=>[b.acc,b.title,b.author,b.cat,b.copies])})],
 ["assess","Assessment records","Each student's record sheet: health, activities, talents and the class teacher's remark",D=>{const sn=sNames(D);return {cols:["Adm. no.","Name","Class","Height (cm)","Weight (kg)","Vision","Hearing","Dental","Health note","Sports","Clubs","Talents","Remark"],
   rows:Object.entries(D.ASSESS||{}).map(([sid,a])=>[sid,(sn[sid]||{}).name||"",(sn[sid]||{}).cls||"",a.height||"",a.weight||"",a.vision||"",a.hearing||"",a.dental||"",a.healthNote||"",a.sports||"",a.clubs||"",a.talents||"",a.remark||""]).filter(r=>r.slice(3).some(Boolean))};}],
 ["feedback","Student feedback","Teachers' feedback on each student",D=>{const sn=sNames(D),nm=names(D);return {cols:["Date","Adm. no.","Name","Class","Rating","Points","Note","By"],
   rows:(D.FEEDBACK||[]).map(f=>[f.date||"",f.sid,(sn[f.sid]||{}).name||"",f.cls||(sn[f.sid]||{}).cls||"",f.rating||"",(f.tags||[]).join(", "),f.text||"",f.byName||nm[f.by]||f.by||""])};}],
 ["monthatt","Staff month attendance (uploaded)","Month sheets uploaded for staff and support staff",D=>{const nm=names(D),rows=[];
   Object.keys(D.SATT_MONTH||{}).sort().forEach(ym=>Object.entries(D.SATT_MONTH[ym]||{}).forEach(([id,x])=>rows.push([ym,id,nm[id]||id,x&&x.work!=null?x.work:"",x&&x.lop!=null?x.lop:"",x&&x.file||""])));
   return {cols:["Month","Staff ID","Name","Days worked","Loss of pay days","From file"],rows};}],
 ["leave","Leave requests","Staff leave applied and decided",D=>{const nm=names(D);return {cols:["Request","Staff","Type","From","To","Days","Reason","Status"],
   rows:(D.APPROVALS||[]).filter(a=>a.type==="leave").map(a=>{const x=a.data||{};return [a.id,nm[x.staff]||x.staff||"",x.type||"",x.from||"",x.to||"",x.days||"",x.reason||"",a.status||a.state||""];})};}]
];
const names=D=>Object.fromEntries([...D.TEACHERS,...D.OFFICE,...(D.WORKERS||[])].map(s=>[s.id,s.n]));
const sNames=D=>Object.fromEntries(D.STUDENTS.map(s=>[s.id,s]));
const stamp=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};

PAGES.hdata={name:"All data",icon:"clip",mod:"core",title:"All data",sub:"Download any part of the school's records, or everything at once as one Excel file.",
  view(){
    if(!HR())return page(note("HR only","This page is for HR and the principal.","red"));
    const n=S.ui.hdN||{};
    return page(`<div class="card hd-all"><div><b>Everything in one Excel file</b><div class="sub">${SET.length} sheets: students, staff, attendance, marks, hostel, gate, timetable and more</div></div>
        <button class="btn primary" data-act="hdAll"${S.ui.hdBusy?" disabled":""}>${S.ui.hdBusy?"Preparing…":"Download everything"}</button></div>
      <div class="hd-grid">${SET.map(([k,t,d])=>`<div class="card hd-item"><div class="grow"><b>${esc(t)}</b><small>${esc(d)}</small>${n[k]!=null?`<small class="hd-n">${n[k]} rows</small>`:""}</div><button class="btn sm" data-act="hdOne" data-k="${k}">Download</button></div>`).join("")}</div>
      ${note("What is in the files","The files open in Excel or Google Sheets. They hold the full records of the school, so keep them safe and don't share them outside the office. Salary data (pay lists and staff pay), passwords, logins, and confidential health and counselling notes are never included. Every download is written in History.","amber")}`);
  }};
ACT.hdOne=async d=>{const it=SET.find(x=>x[0]===d.k);if(!it)return;toast("Preparing "+it[1]+"…");
  try{const D=await getData(it[1]);const {cols,rows}=it[3](D);S.ui.hdN=Object.assign({},S.ui.hdN,{[it[0]]:rows.length});
    csvDownload(it[0]+"-"+stamp()+".csv",cols,rows);toast(it[1]+": "+rows.length+" rows downloaded");render(true);}
  catch(e){toast(e.message);}};
ACT.hdAll=async()=>{if(S.ui.hdBusy)return;S.ui.hdBusy=true;render(true);
  try{const D=await getData("everything");if(!window.XLSX)await loadScript("vendor/xlsx.full.min.js");
    const wb=XLSX.utils.book_new(),cnt={};
    SET.forEach(([k,t,,fn])=>{let r;try{r=fn(D);}catch(e){r={cols:["Could not prepare"],rows:[[e.message]]};}cnt[k]=r.rows.length;
      XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([r.cols,...r.rows]),t.slice(0,31));});
    XLSX.writeFile(wb,"vidyaa-vikas-all-data-"+stamp()+".xlsx");S.ui.hdN=cnt;toast("Everything downloaded · "+SET.length+" sheets");}
  catch(e){toast(e.message||"Could not prepare the file");}
  S.ui.hdBusy=false;render(true);};

/* v59: the HR Records page reuses these tables */
window.vvHrSet=SET;window.vvHrGet=getData;
/* HR menu: All data at the end */
if(OFFICE_ROLES.hr){const g=OFFICE_ROLES.hr.menu[0][1];if(!g.includes("hdata"))g.push("hdata");}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.hdata="All data";
})();
