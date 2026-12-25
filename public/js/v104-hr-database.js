/* v104 · HR office · Database (25 Dec 2026, user's request; rebuilt the same day: "make this list perfect, the print clean and clear, the UI high level")
   - "Data upload" is off the HR office menu (the admin keeps it).
   - "Database": every list the ERP keeps, read straight from the database, for the institute's hard copies.
       · a search across the whole database, then pick a list
       · per list: a summary, class / exam filters, search, sortable columns, hide or show columns
       · Print opens a preview first: A4, school header, what is shown, a summary, class-by-class sections
         (each class on a new page if wanted), numbered rows, page numbers, signature lines
       · Excel / CSV of what is shown; "Download everything" gives one Excel file with a sheet per list
   Read only: nothing here changes a record. Every print and download is written to History. */
(function(){
if(!OFFICE_ROLES.hr)return;
const HRK=()=>S.role==="office"&&S.okey==="hr";
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true,sensitivity:"base"});
const A=x=>Array.isArray(x)?x:[];
const O=x=>x&&typeof x==="object"&&!Array.isArray(x)?x:{};
const G=n=>{try{return eval(n);}catch(e){return undefined;}};
const txt=v=>v==null||v===""?"":Array.isArray(v)?v.filter(x=>x!=null&&typeof x!=="object").join(", "):typeof v==="object"?"":typeof v==="boolean"?(v?"Yes":"No"):String(v).trim();
const staffAll=()=>[...A(G("TEACHERS")),...A(G("OFFICE")),...A(G("WORKERS"))];
const who=id=>{if(!id)return "";if(id==="director")return "Director";const s=staffAll().find(x=>x.id===id);if(s)return s.n;const st=A(G("STUDENTS")).find(x=>x.id===id);return st?st.name:String(id);};
const stu=id=>A(G("STUDENTS")).find(x=>x.id===id);
const roleT=k=>k==="principal"?"Principal":(OFFICE_ROLES[k]&&OFFICE_ROLES[k].t)||k||"";
const roleOf=s=>s.okey?roleT(s.okey):s.desig||(s.kind==="driver"?"Driver":s.subs?"Faculty":"Staff");
const board=c=>typeof boardOf==="function"?(boardOf(c)==="CBSE"?"CBSE":"State board"):txt(O(G("BOARDS"))[c]);
const stamp=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const nowText=()=>new Date().toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
const sortStu=(a,b)=>byNum(a.cls,b.cls)||(+a.roll||0)-(+b.roll||0)||String(a.name).localeCompare(String(b.name));
const sex=g=>g==="M"?"Boy":g==="F"?"Girl":txt(g);
const route=id=>{const r=A(G("ROUTES")).find(x=>x.id===id);return r?r.id+" · "+String(r.bus||"").replace(/^Bus \d+ · /,""):txt(id);};
const pctOf=v=>v==null||v===""||isNaN(+v)?"":Math.round(+v*10)/10;
const attState=v=>v===""?"":v>=90?"Good":v>=75?"Watch":"Low";
const me=()=>{const u=staffAll().find(x=>x.id===S.uid||x.id===(S.user&&S.user.id));return u?u.n:(S.user&&(S.user.n||S.user.name))||"HR office";};
const KIND={leave:"Leave",expense:"Expense",hire:"New staff",concession:"Fee concession",marks:"Marks change",purchase:"Purchase",early:"Early pickup"};
const OPS={pending:"Waiting for the principal",meet:"Principal wants to meet",approved:"Approved",rejected:"Not approved",out:"Out now",back:"Back"};
const examsWithMarks=()=>{const M=O(G("MARKS"));return A(G("EXAMS")).filter(e=>Object.values(M).some(m=>Object.values(O(O(m)[e.id])).some(v=>v!=null&&v!==""&&!isNaN(+v))));};
const curExam=()=>{const E=examsWithMarks();return E.find(e=>e.id===S.ui.hdbExam)||E[E.length-1]||null;};

/* a column: h = heading, t = kind (id | name | num | pct | status | phone | date | long | text), hide = hidden until shown */
const C=(h,t="text",hide=false)=>({h,t,hide});
const count=(rows,i,f)=>i<0?0:rows.filter(r=>f(r[i])).length;
const avg=(rows,i)=>{const v=rows.map(r=>r[i]).filter(x=>x!==""&&!isNaN(+x));return v.length?Math.round(v.reduce((a,b)=>a+(+b),0)/v.length*10)/10+"%":"—";};

/* ---------- the lists ---------- */
const L=[
 {k:"students",g:"Students",n:"Students",d:"Every student with class, roll, parents and contact.",group:"Class",
  cols:()=>[C("Admission no.","id"),C("Name","name"),C("Class"),C("Roll","num"),C("Gender"),C("Date of birth","date"),C("Father"),C("Mother"),C("Phone","phone"),C("Address","long",true),C("Blood group"),C("Hostel"),C("Bus route")],
  rows:()=>A(G("STUDENTS")).slice().sort(sortStu).map(s=>[s.id,s.name,s.cls,s.roll,sex(s.gender),s.dob,s.father,s.mother,s.phone,s.addr,s.blood,s.hostel?"Yes":"",s.route?route(s.route):""]),
  sum:(r,i)=>[["Students",r.length],["Boys",count(r,i("Gender"),v=>v==="Boy")],["Girls",count(r,i("Gender"),v=>v==="Girl")],["In the hostel",count(r,i("Hostel"),v=>v==="Yes")],["On the bus",count(r,i("Bus route"),v=>!!v)]]},
 {k:"register",g:"Students",n:"Admission register",d:"The details from each admission form, for the school's register.",group:"Class",
  cols:()=>[C("Admission no.","id"),C("Name","name"),C("Class"),C("Date of birth","date"),C("Aadhaar","id"),C("EMIS no.","id"),C("Community"),C("Caste",undefined,true),C("Religion"),C("Mother tongue"),C("Identification marks","long",true),C("Father's job",undefined,true),C("Mother's job",undefined,true),C("Previous school","long"),C("Joined","date")],
  rows:()=>A(G("STUDENTS")).slice().sort(sortStu).map(s=>[s.id,s.name,s.cls,s.dob,s.aadhaar,s.emis,s.community,s.caste,s.religion,s.lang,[s.idm1,s.idm2].filter(Boolean).join("; "),[s.fJob,s.fQual].filter(Boolean).join(", "),[s.mJob,s.mQual].filter(Boolean).join(", "),s.prevSchool,s.joined]),
  sum:(r,i)=>[["Students",r.length],["Aadhaar given",count(r,i("Aadhaar"),v=>!!v)],["EMIS no. given",count(r,i("EMIS no."),v=>!!v)]]},
 {k:"parents",g:"Students",n:"Parent contacts",d:"Phone numbers and address of every family, class by class.",group:"Class",
  cols:()=>[C("Class"),C("Roll","num"),C("Student","name"),C("Father"),C("Mother"),C("Phone","phone"),C("Second phone","phone"),C("Address","long")],
  rows:()=>A(G("STUDENTS")).slice().sort(sortStu).map(s=>[s.cls,s.roll,s.name,s.father,s.mother,s.phone,s.phone2,s.addr]),
  sum:(r,i)=>[["Students",r.length],["Families",new Set(r.map(x=>x[i("Phone")]).filter(Boolean)).size],["With a second phone",count(r,i("Second phone"),v=>!!v)]]},
 {k:"classes",g:"Students",n:"Classes",d:"Each class with its board, class in-charge and strength.",
  cols:()=>[C("Class","name"),C("Board"),C("Class in-charge"),C("Students","num"),C("Boys","num"),C("Girls","num"),C("In the hostel","num")],
  rows:()=>A(G("CLASSES")).slice().sort(byNum).map(c=>{const k=A(G("STUDENTS")).filter(s=>s.cls===c),t=A(G("TEACHERS")).find(x=>x.ct===c);
    return [c,board(c),t?t.n:"Not given",k.length,k.filter(s=>s.gender==="M").length,k.filter(s=>s.gender==="F").length,k.filter(s=>s.hostel).length];}),
  sum:(r,i)=>[["Classes",r.length],["Students",r.reduce((a,x)=>a+(+x[i("Students")]||0),0)],["CBSE classes",count(r,i("Board"),v=>v==="CBSE")],["No class in-charge",count(r,i("Class in-charge"),v=>v==="Not given")]]},
 {k:"satt",g:"Students",n:"Student attendance",d:"Each student's attendance for the year so far. Below 75% needs attention.",group:"Class",
  cols:()=>[C("Admission no.","id"),C("Name","name"),C("Class"),C("Roll","num"),C("Attendance","pct"),C("Status","status")],
  rows:()=>A(G("STUDENTS")).slice().sort(sortStu).map(s=>{const p=pctOf(s.att);return [s.id,s.name,s.cls,s.roll,p,attState(p)];}),
  sum:(r,i)=>[["Students",r.length],["Average",avg(r,i("Attendance"))],["Good (90% and above)",count(r,i("Status"),v=>v==="Good")],["Watch (75–89%)",count(r,i("Status"),v=>v==="Watch")],["Low (below 75%)",count(r,i("Status"),v=>v==="Low")]]},
 {k:"marks",g:"Students",n:"Exam marks",d:"One exam at a time. Choose a section to see every subject.",group:"Class",exam:true,
  cols:()=>{const one=String(S.ui.hdbCls||"").includes("-");const subs=one?subjectsOf(S.ui.hdbCls):[];
    return [C("Admission no.","id"),C("Name","name"),C("Class"),C("Roll","num"),...(one?subs.map(s=>C(s,"num")):[C("Marks by subject","long",true)]),C("Total","num"),C("Out of","num"),C("Score","pct"),C("Grade"),C("Result","status")];},
  rows:()=>{const e=curExam();if(!e)return [];const M=O(G("MARKS")),one=String(S.ui.hdbCls||"").includes("-"),subs=one?subjectsOf(S.ui.hdbCls):[],out=[];
    A(G("STUDENTS")).slice().sort(sortStu).forEach(s=>{if(one&&s.cls!==S.ui.hdbCls)return;const m=O(O(M[s.id])[e.id]),ent=Object.entries(m).filter(([,v])=>v!=null&&v!==""&&!isNaN(+v));if(!ent.length)return;
      const tot=ent.reduce((a,[,v])=>a+(+v),0),max=(+e.max||100)*ent.length,p=Math.round(tot*1000/max)/10;
      out.push([s.id,s.name,s.cls,s.roll,...(one?subs.map(k=>m[k]!=null&&m[k]!==""?m[k]:"—"):[ent.map(([k,v])=>k+" "+v).join(", ")]),tot,max,p,typeof grade==="function"?grade(p):"",p>=35?"Pass":"Needs support"]);});return out;},
  sum:(r,i)=>{const e=curExam(),p=i("Score");const best=r.slice().sort((a,b)=>b[p]-a[p])[0];
    return [["Exam",e?e.name:"—"],["Students",r.length],["Average",avg(r,p)],["Passed (35% and above)",count(r,i("Result"),v=>v==="Pass")],["Need support",count(r,i("Result"),v=>v!=="Pass")],["Top score",best?best[p]+"% · "+best[i("Name")]:"—"]];}},
 {k:"achieve",g:"Students",n:"Achievements",d:"Prizes and places students won.",
  cols:()=>[C("Student","name"),C("Class"),C("Event"),C("Level"),C("Place"),C("Date","date"),C("Venue","long")],
  rows:()=>A(G("ACHIEVE")).map(a=>{const s=stu(a.sid);return [s?s.name:a.sid,s?s.cls:"",a.event,a.level,a.pos,a.date,a.venue];}),
  sum:(r,i)=>[["Achievements",r.length],["Winners",count(r,i("Place"),v=>/winner|first|gold/i.test(v))],["Students",new Set(r.map(x=>x[0])).size]]},
 {k:"faculty",g:"Staff",n:"Faculty",d:"Every teacher with subjects, class and contact.",
  cols:()=>[C("Staff ID","id"),C("Name","name"),C("Subjects"),C("Class in-charge"),C("Qualification"),C("TET"),C("Experience (years)","num"),C("Joined","date"),C("Phone","phone"),C("Email",undefined,true),C("Address","long",true),C("Emergency contact",undefined,true)],
  rows:()=>A(G("TEACHERS")).filter(t=>!t.left).slice().sort((a,b)=>String(a.n).localeCompare(String(b.n))).map(t=>[t.id,t.n,txt(t.subs),t.ct||"",t.qual,[t.tet,t.tetTill?"till "+t.tetTill:""].filter(Boolean).join(" "),t.exp,t.joined,t.phone,t.email,t.addr,[t.emName,t.emPhone].filter(Boolean).join(" · ")]),
  sum:(r,i)=>[["Faculty",r.length],["Class in-charges",count(r,i("Class in-charge"),v=>!!v)],["TET qualified",count(r,i("TET"),v=>!!v)]]},
 {k:"office",g:"Staff",n:"Office staff",d:"The principal and every office role.",
  cols:()=>[C("Staff ID","id"),C("Name","name"),C("Role"),C("Qualification"),C("Joined","date"),C("Phone","phone"),C("Email"),C("Address","long",true),C("Emergency contact",undefined,true)],
  rows:()=>A(G("OFFICE")).filter(o=>!o.left).map(o=>[o.id,o.n,roleT(o.okey),o.qual,o.joined,o.phone,o.email,o.addr,[o.emName,o.emPhone].filter(Boolean).join(" · ")]),
  sum:r=>[["Office staff",r.length]]},
 {k:"workers",g:"Staff",n:"Support staff",d:"Drivers, bus attendants and other support staff.",
  cols:()=>[C("Staff ID","id"),C("Name","name"),C("Job"),C("Bus route"),C("Licence","id"),C("Licence valid till","date"),C("Phone","phone"),C("Joined","date")],
  rows:()=>A(G("WORKERS")).filter(w=>!w.left).map(w=>[w.id,w.n,w.desig||w.kind,w.route?route(w.route):"",w.licence,w.licTill,w.phone,w.joined]),
  sum:(r,i)=>[["Support staff",r.length],["Drivers",count(r,i("Job"),v=>/driver/i.test(v))],["Attendants",count(r,i("Job"),v=>/attendant/i.test(v))]]},
 {k:"statt",g:"Staff",n:"Staff attendance",d:"Each staff member's attendance for the year so far.",
  cols:()=>[C("Staff ID","id"),C("Name","name"),C("Role"),C("Attendance","pct"),C("Status","status")],
  rows:()=>{const SA=O(G("STAFF_ATT"));return staffAll().filter(s=>SA[s.id]!=null).sort((a,b)=>String(a.n).localeCompare(String(b.n))).map(s=>{const p=pctOf(SA[s.id]);return [s.id,s.n,roleOf(s),p,attState(p)];});},
  sum:(r,i)=>[["Staff",r.length],["Average",avg(r,i("Attendance"))],["Below 75%",count(r,i("Status"),v=>v==="Low")]]},
 {k:"leavebal",g:"Staff",n:"Leave balance",d:"Casual, sick and earned leave days left for each staff member.",
  cols:()=>[C("Staff ID","id"),C("Name","name"),C("Role"),C("Casual leave left","num"),C("Sick leave left","num"),C("Earned leave left","num")],
  rows:()=>{const B=O(G("LEAVE_BAL"));return Object.keys(B).map(id=>{const s=staffAll().find(x=>x.id===id);return [id,who(id),s?roleOf(s):"",txt(O(B[id]).CL),txt(O(B[id]).SL),txt(O(B[id]).EL)];}).sort((a,b)=>String(a[1]).localeCompare(String(b[1])));},
  sum:(r,i)=>[["Staff",r.length],["No casual leave left",count(r,i("Casual leave left"),v=>v!==""&&+v<=0)]]},
 {k:"requests",g:"Staff",n:"Requests and approvals",d:"Leave, purchase and other requests, with the decision.",
  cols:()=>[C("Request","id"),C("Kind"),C("What","long"),C("From","name"),C("Raised","date"),C("Status","status"),C("Decided by")],
  rows:()=>A(G("APPROVALS")).map(a=>[a.id,KIND[a.type]||txt(a.type),a.title,who(a.by),a.raised,a.status==="done"?(a.result==="Approved"?"Approved":a.result==="Rejected"?"Rejected":txt(a.result)||"Decided"):"Waiting · "+(roleT(A(a.chain)[a.step])||"in progress"),who(a.doneBy)]),
  sum:(r,i)=>[["Requests",r.length],["Waiting",count(r,i("Status"),v=>/^Waiting/.test(v))],["Approved",count(r,i("Status"),v=>v==="Approved")],["Rejected",count(r,i("Status"),v=>v==="Rejected")]]},
 {k:"hostel",g:"School",n:"Hostel boarders",d:"Who stays where in the hostel.",group:"Hostel",
  cols:()=>[C("Hostel"),C("Room","id"),C("Bed","num"),C("Student","name"),C("Admission no.","id"),C("Class"),C("Staying since","date")],
  rows:()=>{const H=O(G("HSTL"));return Object.entries(O(H.stay)).map(([id,st])=>{const s=stu(id);if(!s||!st)return null;const r=A(H.rooms).find(x=>x.id===st.room),b=r&&A(H.blocks).find(x=>x.id===r.block);
    return [b?b.name:"Hostel",st.room,(+st.bed||0)+1,s.name,s.id,s.cls,txt(st.since)];}).filter(Boolean).sort((a,b)=>byNum(a[0],b[0])||byNum(a[1],b[1])||a[2]-b[2]);},
  sum:(r,i)=>[["Boarders",r.length],["Rooms used",new Set(r.map(x=>x[1])).size],...[...new Set(r.map(x=>x[0]))].map(h=>[h,r.filter(x=>x[0]===h).length])]},
 {k:"outpass",g:"School",n:"Hostel outpasses",d:"Every outpass asked for, with the principal's decision.",
  cols:()=>[C("Student","name"),C("Class"),C("Going to"),C("With"),C("From","date"),C("Back by","date"),C("Reason","long"),C("Status","status")],
  rows:()=>A(O(G("HSTL")).outpass).map(o=>{const s=stu(o.sid);return [s?s.name:o.sid,s?s.cls:"",o.to,o.with,o.from,o.back,o.reason,OPS[o.status]||txt(o.status)];}),
  sum:(r,i)=>[["Outpasses",r.length],["Waiting",count(r,i("Status"),v=>/^Waiting|meet/.test(v))],["Out now",count(r,i("Status"),v=>v==="Out now")]]},
 {k:"routes",g:"School",n:"Bus routes",d:"Each bus with its driver, attendant and stops.",
  cols:()=>[C("Route","id"),C("Bus"),C("Driver","name"),C("Attendant"),C("Phone","phone"),C("Stops","long"),C("Students","num")],
  rows:()=>A(G("ROUTES")).map(r=>[r.id,r.bus,r.driver,r.attendant,r.phone,txt(r.stops),A(G("STUDENTS")).filter(s=>s.route===r.id).length]),
  sum:(r,i)=>[["Buses",r.length],["Students on the bus",r.reduce((a,x)=>a+(+x[i("Students")]||0),0)]]},
 {k:"busstu",g:"School",n:"Students by bus",d:"Which students go on which bus, and where they get on.",group:"Route",
  cols:()=>[C("Route"),C("Stop"),C("Student","name"),C("Class"),C("Phone","phone")],
  rows:()=>A(G("STUDENTS")).filter(s=>s.route).sort((a,b)=>byNum(a.route,b.route)||String(a.stop||"").localeCompare(String(b.stop||""))||sortStu(a,b)).map(s=>[route(s.route),s.stop,s.name,s.cls,s.phone]),
  sum:(r,i)=>[["Students",r.length],["Routes",new Set(r.map(x=>x[0])).size],["Stops",new Set(r.map(x=>x[0]+x[1])).size]]},
 {k:"tbills",g:"School",n:"Vehicle expenses",d:"Every bill written for the school's vehicles.",
  cols:()=>[C("Bill","id"),C("Date","date"),C("Vehicle"),C("For"),C("Shop or garage"),C("Amount (₹)","num"),C("Written by")],
  rows:()=>A(G("TBILLS")).map(b=>[b.id,b.date||b.at,b.bus,b.type,b.vendor,b.amount,who(b.by)]),
  sum:(r,i)=>[["Bills",r.length],["Total (₹)",r.reduce((a,x)=>a+(+x[i("Amount (₹)")]||0),0).toLocaleString("en-IN")]]},
 {k:"visitors",g:"School",n:"Visitors",d:"People who came to the school, with the time in and out.",
  cols:()=>[C("Badge","id"),C("Name","name"),C("Phone","phone"),C("ID shown"),C("Purpose"),C("To meet"),C("In","date"),C("Out","date")],
  rows:()=>A(G("VISITORS")).map(v=>[v.badge,v.name,v.phone,v.idType,v.purpose,who(v.meet),v.in,v.out||"Still inside"]),
  sum:(r,i)=>[["Visitors",r.length],["Still inside",count(r,i("Out"),v=>v==="Still inside")]]},
 {k:"incidents",g:"School",n:"Incidents",d:"Injuries and other incidents, with what was done.",
  cols:()=>[C("Incident","id"),C("Date","date"),C("Kind"),C("Place"),C("What happened","long"),C("Severity","status"),C("Status","status")],
  rows:()=>A(G("INCIDENTS")).map(i=>[i.id,i.date,i.type,i.place,i.summary,i.sev,i.status]),
  sum:(r,i)=>[["Incidents",r.length],["Still open",count(r,i("Status"),v=>/open|progress/i.test(v))]]},
 {k:"circulars",g:"School",n:"Circulars",d:"Every circular sent by the director, principal, office and class teachers.",
  cols:()=>[C("Date","date"),C("Title","name"),C("From"),C("To"),C("Message","long",true)],
  rows:()=>A(G("NOTICES")).map(n=>[n.date||n.at||"",n.title,n.byRole||who(n.by)||txt(n.from),txt(n.aud||n.to),String(n.body||"").replace(/\s+/g," ").slice(0,500)]),
  sum:r=>[["Circulars",r.length]]},
 {k:"events",g:"School",n:"Events",d:"School events, and whether parents' consent is needed.",
  cols:()=>[C("Event","name"),C("Date","date"),C("For"),C("Consent needed","status")],
  rows:()=>A(G("EVENTS")).map(e=>[e.title,e.date,e.cls==="all"?"Whole school":txt(e.cls),e.consent?"Yes":"No"]),
  sum:r=>[["Events",r.length]]},
 {k:"books",g:"School",n:"Library books",d:"Every book in the library.",
  cols:()=>[C("Accession no.","id"),C("Title","name"),C("Author"),C("Kind"),C("Copies","num")],
  rows:()=>A(G("BOOKS")).map(b=>[b.acc,b.title,b.author,b.cat,b.copies]),
  sum:(r,i)=>[["Titles",r.length],["Copies",r.reduce((a,x)=>a+(+x[i("Copies")]||0),0)]]},
 {k:"issues",g:"School",n:"Library issues",d:"Books given to students, and whether they came back.",
  cols:()=>[C("Accession no.","id"),C("Book","name"),C("Student"),C("Class"),C("Status","status")],
  rows:()=>A(G("ISSUES")).map(i=>{const b=A(G("BOOKS")).find(x=>x.acc===i.acc),s=stu(i.sid);return [i.acc,b?b.title:"",s?s.name:i.sid,s?s.cls:"",i.ret!=null?"Returned":"With the student"];}),
  sum:(r,i)=>[["Issues",r.length],["With students",count(r,i("Status"),v=>v!=="Returned")],["Returned",count(r,i("Status"),v=>v==="Returned")]]},
 {k:"stock",g:"School",n:"Stock",d:"Stationery and supplies in the store. Low means order more.",
  cols:()=>[C("Item","name"),C("Kind"),C("In stock","num"),C("Unit"),C("Order below","num"),C("Status","status")],
  rows:()=>A(G("STOCK")).map(s=>[s.item,s.cat,s.qty,s.unit,s.min,+s.qty<+s.min?"Low":"In stock"]),
  sum:(r,i)=>[["Items",r.length],["Low",count(r,i("Status"),v=>v==="Low")]]},
];
const GROUPS=[["Students","students","Students and families"],["Staff","staff","Everyone who works here"],["School","home","Hostel, buses, visitors and more"]];
function subjectsOf(c){const S2=O(G("SUBJECTS"));if(A(S2[c]).length)return A(S2[c]);
  const M=O(G("MARKS")),set=new Set();A(G("STUDENTS")).filter(s=>s.cls===c).forEach(s=>Object.values(O(M[s.id])).forEach(e=>Object.keys(O(e)).forEach(k=>set.add(k))));return [...set];}
const rawRows=d=>{try{return d.rows();}catch(e){return [];}};
const live=()=>L.filter(d=>d.k==="marks"?examsWithMarks().length>0:rawRows(d).length>0);
const byKey=k=>L.find(d=>d.k===k);

/* ---------- what is shown: filter, search, sort, columns ---------- */
const hidden=d=>{const H=O(S.ui.hdbHide);if(!H[d.k])H[d.k]=d.cols().filter(c=>c.hide).map(c=>c.h);S.ui.hdbHide=H;return new Set(H[d.k]);};
function view(d){
  const cols=d.cols(),idx=h=>cols.findIndex(c=>c.h===h);
  let r=rawRows(d).map(x=>x.map(v=>typeof v==="number"?v:txt(v)));
  const ci=idx("Class"),cls=S.ui.hdbCls||"";
  if(cls&&ci>=0&&d.k!=="marks")r=r.filter(x=>String(x[ci])===cls||String(x[ci]).split("-")[0]===cls);
  if(cls&&d.k==="marks"&&!cls.includes("-"))r=r.filter(x=>String(x[ci]).split("-")[0]===cls);
  const q=String(S.ui.hdbQ||"").trim().toLowerCase();
  if(q)r=r.filter(x=>x.some(v=>String(v).toLowerCase().includes(q)));
  const so=S.ui.hdbSort&&S.ui.hdbSort.k===d.k?S.ui.hdbSort:null;
  if(so&&cols[so.i]){const t=cols[so.i].t,i=so.i;r=r.slice().sort((a,b)=>{const x=a[i],y=b[i];
    const c=(t==="num"||t==="pct")?((x===""||x==="—"?-1e9:+x)-(y===""||y==="—"?-1e9:+y)):byNum(x,y);return so.dir*c;});}
  const hide=hidden(d),vis=cols.map((c,i)=>i).filter(i=>!hide.has(cols[i].h));
  return {cols,idx,rows:r,vis,so,sum:d.sum?d.sum(r,idx):[]};
}
const scope=d=>{const c=S.ui.hdbCls,q=String(S.ui.hdbQ||"").trim(),e=d.exam&&curExam();
  return [e?e.name:"",c&&d.cols().some(x=>x.h==="Class")?(c.includes("-")?"Class "+c:"Class "+c+", all sections"):"",q?"matching “"+q+"”":""].filter(Boolean).join(" · ")||"All records";};
const isLand=(d,v)=>{const o=O(S.ui.hdbPv).or||"auto";return o==="auto"?v.vis.length>6||v.vis.some(i=>v.cols[i].t==="long"):o==="land";};

/* ---------- a cell ---------- */
const tone=v=>/^(approved|returned|good|in stock|pass|yes|back|winner|first|closed|resolved)/i.test(v)?"ok":/^(waiting|watch|with the student|out now|principal wants|pending|in progress|open|minor|second|third|runner)/i.test(v)?"warn":/^(rejected|low|not approved|needs support|serious|major|still inside)/i.test(v)?"bad":"mute";
const mark=(s,q)=>{if(!q)return esc(s);const i=s.toLowerCase().indexOf(q);return i<0?esc(s):esc(s.slice(0,i))+"<mark>"+esc(s.slice(i,i+q.length))+"</mark>"+esc(s.slice(i+q.length));};
function cell(v,t,q){
  const s=v===""||v==null?"":String(v);if(!s)return `<td class="e">—</td>`;
  if(t==="pct")return `<td class="n"><span class="hdb-pct t-${tone(attState(+v))}"><i style="--w:${Math.max(0,Math.min(100,+v))}%"></i>${esc(s)}%</span></td>`;
  if(t==="status")return `<td><span class="hdb-st t-${tone(s)}">${mark(s,q)}</span></td>`;
  if(t==="num")return `<td class="n">${mark(s,q)}</td>`;
  return `<td class="${t==="id"||t==="phone"?"m":t==="name"?"b":t==="long"?"l":t==="date"?"d":""}">${mark(s,q)}</td>`;
}

/* ---------- phones: each record is a card (the wide table scrolls sideways on a laptop only) ---------- */
const val=(v,t,q)=>cell(v,t,q).replace(/^<td/,"<span").replace(/<\/td>$/,"</span>");
function cardsOf(v,show,q){
  const vis=v.vis,cols=v.cols;if(!vis.length)return "";
  const ti=vis.find(i=>cols[i].t==="name")??vis[0],ii=vis.find(i=>i!==ti&&cols[i].t==="id");
  const rest=vis.filter(i=>i!==ti&&i!==ii);
  const sortOpts=[["","Not sorted"],...vis.flatMap(i=>{const n=cols[i].t==="num"||cols[i].t==="pct";return [[i+"|1",cols[i].h+(n?" · low to high":" · A to Z")],[i+"|-1",cols[i].h+(n?" · high to low":" · Z to A")]];})];
  const cur=v.so?v.so.i+"|"+v.so.dir:"";
  return `<div class="hdb-cards"><div class="hdb-csort"><label for="hdb-cs">Sort by</label><select id="hdb-cs" data-chg="hdbSortSel">${opts(sortOpts,cur)}</select></div>
    ${v.rows.slice(0,show).map((r,n)=>`<article class="hdb-card"><div class="hdb-ct"><span class="hdb-cn">${n+1}</span><div><b>${r[ti]===""||r[ti]==null?"—":mark(String(r[ti]),q)}</b>${ii!=null&&r[ii]!==""?`<small>${mark(String(r[ii]),q)}</small>`:""}</div></div>
      ${rest.length?`<dl>${rest.map(i=>`<div><dt>${esc(cols[i].h)}</dt><dd>${val(r[i],cols[i].t,q)}</dd></div>`).join("")}</dl>`:""}</article>`).join("")}</div>`;
}
ACT.hdbSortSel=(x,el)=>{const d=cur(),[i,dir]=String(el.value||"").split("|");S.ui.hdbSort=el.value?{k:d.k,i:+i,dir:+dir}:null;render(true);};

/* ---------- the printed sheet ---------- */
function groupsOf(d,v,on){
  const gi=d.group?v.idx(d.group):-1;
  if(!on||gi<0)return [{label:"",rows:v.rows}];
  const m=new Map();v.rows.forEach(r=>{const k=String(r[gi]||"Not given");if(!m.has(k))m.set(k,[]);m.get(k).push(r);});
  return [...m.keys()].sort(byNum).map(k=>({label:(d.group==="Class"?"Class ":d.group==="Route"?"Route ":"")+k,rows:m.get(k)}));
}
function sheet(d,v){
  const P=O(S.ui.hdbPv),grp=d.group&&P.group!==false,brk=!!P.brk;
  const groups=groupsOf(d,v,grp);
  const gi=grp&&groups.length>1?v.idx(d.group):-1,vis=v.vis.filter(i=>i!==gi);
  const land=isLand(d,v);
  const th=`<thead><tr><th class="no">#</th>${vis.map(i=>`<th class="${v.cols[i].t==="num"||v.cols[i].t==="pct"?"n":""}">${esc(v.cols[i].h)}</th>`).join("")}</tr></thead>`;
  const td=(val,t)=>{const s=val===""||val==null?"":String(val);if(!s)return `<td class="e">–</td>`;
    if(t==="pct")return `<td class="n">${esc(s)}%</td>`;if(t==="num")return `<td class="n">${esc(s)}</td>`;
    if(t==="status")return `<td><span class="dbp-st s-${tone(s)}">${esc(s)}</span></td>`;
    return `<td class="${t==="id"||t==="phone"?"m":t==="name"?"b":t==="long"?"l":""}">${esc(s)}</td>`;};
  let n=0;
  const body=groups.map((g,gx)=>`<section class="dbp-g${brk&&gx>0?" brk":""}">${g.label?`<h3><span>${esc(g.label)}</span><em>${g.rows.length} record${g.rows.length===1?"":"s"}</em></h3>`:""}
    <table class="dbp-tb nostack">${th}<tbody>${g.rows.map((r,ri)=>`<tr><td class="no">${groups.length>1?ri+1:++n}</td>${vis.map(i=>td(r[i],v.cols[i].t)).join("")}</tr>`).join("")}</tbody></table></section>`).join("");
  return `<article class="dbp${land?" land":""}">
    <header class="dbp-hd"><img src="${SCHOOL.logo}" alt=""><div class="dbp-sch"><b>${esc(SCHOOL.name)}</b><span>Gandarvakottai · ${esc(SCHOOL.phone||"")}${SCHOOL.web?" · "+esc(SCHOOL.web):""}</span></div>
      <div class="dbp-tt"><small>${esc(d.g)} · ${esc(SCHOOL.year||"")}</small><h1>${esc(d.n)}</h1></div></header>
    <div class="dbp-meta"><div><i>Showing</i><b>${esc(scope(d))}</b></div><div><i>Records</i><b>${v.rows.length}</b></div><div><i>Printed on</i><b>${esc(nowText())}</b></div><div><i>Printed by</i><b>${esc(me())} · HR office</b></div></div>
    ${v.sum.length>1?`<div class="dbp-sum">${v.sum.map(([l,x])=>`<div><b>${esc(String(x))}</b><span>${esc(l)}</span></div>`).join("")}</div>`:""}
    ${body}
    <footer class="dbp-ft"><div class="dbp-sign">${SIGL.map(([k,l])=>{const x=O(sigs()[k]),img=O(S.ui.hdbPv).sig!==false&&x.img;
      return `<div class="dbp-sg"><div class="dbp-sgi">${img?`<img src="${x.img}" alt="">`:""}</div><i></i><b>${l}</b><small>${esc(x.name||"")}</small></div>`;}).join("")}</div>
      <p>Made from the Vidyaa Vikas ERP database. This copy has personal details: keep it in the office file.</p></footer>
  </article>`;
}
function printSheets(html,land){
  let el=document.getElementById("ecPrint");if(!el){el=document.createElement("div");el.id="ecPrint";document.body.appendChild(el);}
  el.innerHTML=`<style>@page{size:A4 ${land?"landscape":"portrait"};margin:11mm 10mm 13mm;@bottom-center{content:"Page " counter(page) " of " counter(pages);font:9px Arial,sans-serif;color:#666}@bottom-left{content:"${esc(SCHOOL.short||"")} · Database";font:9px Arial,sans-serif;color:#666}}</style>`+html;
  document.body.classList.add("ec-printing");
  const done=()=>{document.body.classList.remove("ec-printing");el.innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);setTimeout(()=>{try{window.print();}catch(e){done();}},80);
}
async function xlsx(file,sheets){
  if(!window.XLSX)await loadScript("vendor/xlsx.full.min.js");
  const wb=XLSX.utils.book_new(),used=new Set();
  sheets.forEach(([name,rows])=>{let n=String(name).replace(/[\\\/\?\*\[\]:]/g," ").slice(0,31),i=2;while(used.has(n))n=String(name).slice(0,28)+" "+(i++);used.add(n);
    const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=(rows[0]||[]).map((_,j)=>({wch:Math.min(42,Math.max(6,...rows.slice(0,80).map(r=>String(r[j]==null?"":r[j]).length+2)))}));
    if(rows.length>1)ws["!autofilter"]={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:rows.length-1,c:Math.max(0,(rows[0]||[]).length-1)}})};
    XLSX.utils.book_append_sheet(wb,ws,n);});
  XLSX.writeFile(wb,file);
}
const table=(d,v)=>[v.vis.map(i=>v.cols[i].h+(v.cols[i].t==="pct"?" (%)":"")),...v.rows.map(r=>v.vis.map(i=>r[i]===""?"":r[i]))];
const fileName=(d,ext)=>("vidyaa-vikas-"+d.n+(d.exam&&curExam()?"-"+curExam().name:"")+(S.ui.hdbCls&&d.cols().some(x=>x.h==="Class")?"-"+S.ui.hdbCls:"")+"-"+stamp()).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-+$/,"")+"."+ext;
const log=t=>{try{audit(t,"Staff only");if(typeof queueFlush==="function")queueFlush();}catch(e){}};
const cur=()=>{const D=live();let d=byKey(S.ui.hdbSet);if(!d||!D.includes(d)){d=D[0];if(d)S.ui.hdbSet=d.k;}return d;};

/* ---------- signatures printed on the sheets (SIGNS.hdb, kept by the HR office) ---------- */
const SIGL=[["prep","Prepared by"],["chk","Checked by"],["prin","Principal"]];
/* the Principal line uses the principal's own saved signature (Principal → My signature); HR uploads only the other two */
const OWN=k=>k==="prin";
const sigs=()=>{const X=G("SIGNS");const h=X&&typeof X==="object"?{...O(X.hdb)}:{};const p=X&&typeof X.principal==="string"?X.principal:"";
  h.prin={img:p,name:principalName()};return h;};
const principalName=()=>{const p=A(G("OFFICE")).find(o=>o.okey==="principal");return p?p.n:"";};
/* a photo or scan of a signature → ink only on a clear background, trimmed, at most 600 × 200 */
function cleanSig(file){return new Promise((ok,no)=>{
  if(!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type||""))return no(new Error("Choose a PNG or JPEG picture of the signature."));
  if(file.size>8e6)return no(new Error("That picture is too big. Use one under 8 MB."));
  const fr=new FileReader();fr.onerror=()=>no(new Error("The picture could not be read."));
  fr.onload=()=>{const im=new Image();im.onerror=()=>no(new Error("The picture could not be opened."));im.onload=()=>{
    const k=Math.min(1,1400/im.width,700/im.height),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k));
    const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.drawImage(im,0,0,w,h);
    const d=x.getImageData(0,0,w,h),p=d.data;let x0=w,y0=h,x1=-1,y1=-1;
    for(let i=0;i<p.length;i+=4){const l=0.299*p[i]+0.587*p[i+1]+0.114*p[i+2],a=p[i+3];
      if(a<20||l>185){p[i+3]=0;continue;}const t=Math.min(1,(185-l)/120);p[i]=p[i]*.35;p[i+1]=p[i+1]*.35;p[i+2]=p[i+2]*.45+30;p[i+3]=Math.round(255*Math.max(.35,t));
      const q=i/4,px=q%w,py=(q/w)|0;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;}
    if(x1<0)return no(new Error("No signature found in the picture. Sign in dark ink on white paper."));
    x.putImageData(d,0,0);const pad=6;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(w-1,x1+pad);y1=Math.min(h-1,y1+pad);
    const cw=x1-x0+1,ch=y1-y0+1,s2=Math.min(1,600/cw,200/ch),o=document.createElement("canvas");o.width=Math.round(cw*s2);o.height=Math.round(ch*s2);
    o.getContext("2d").drawImage(c,x0,y0,cw,ch,0,0,o.width,o.height);const url=o.toDataURL("image/png");
    if(url.length>400000)return no(new Error("The signature picture is too detailed. Crop it closer and try again."));ok(url);};im.src=fr.result;};fr.readAsDataURL(file);});}
function sigSave(k,patch){const X=G("SIGNS");if(!X||typeof X!=="object")return;X.hdb=O(X.hdb);X.hdb[k]={...O(X.hdb[k]),...patch,at:new Date().toISOString(),by:me()};
  if(!X.hdb[k].img&&!X.hdb[k].name)delete X.hdb[k];if(typeof queueFlush==="function")queueFlush();}
function sigBox(){
  const H=sigs();
  return modalFrame("Signatures on printed lists",`<p class="sub">Add a picture of the Prepared by and Checked by signatures (sign in dark ink on white paper, then take a photo or scan). The white background is removed. The Principal line uses the principal's own saved signature. All of them print above the signature lines on every Database sheet.</p>
    <div class="hdb-sigs">${SIGL.map(([k,l])=>{const x=O(H[k]),ph=k==="prep"?me():"Name";
      if(OWN(k))return `<div class="hdb-sgc"><div class="hdb-sgh"><b>${l}</b><small>From the principal</small></div>
        <div class="hdb-sgp">${x.img?`<img src="${x.img}" alt="Principal's signature">`:`<span>No signature yet</span>`}</div>
        <p class="sub hdb-sgn">${x.img?"This is the principal's own saved signature. The principal changes it in their portal (My profile → My signature).":"The principal has not saved a signature yet. They add it in their portal (My profile → My signature); it then prints here by itself."}</p>
        ${x.name?`<div class="hdb-sgnm"><small>Name printed under it</small><b>${esc(x.name)}</b></div>`:""}</div>`;
      return `<div class="hdb-sgc"><div class="hdb-sgh"><b>${l}</b>${x.at?`<small>Added by ${esc(x.by||"")}</small>`:""}</div>
        <div class="hdb-sgp">${x.img?`<img src="${x.img}" alt="${esc(l)} signature">`:`<span>No signature yet</span>`}</div>
        <label class="hdb-sgf"><input type="file" accept="image/png,image/jpeg" data-chg="hdbSigFile" data-k="${k}"><span class="btn sm">${x.img?"Change picture":"Upload signature"}</span></label>
        <div class="field"><label for="hdb-sn-${k}">Name printed under it</label><input id="hdb-sn-${k}" type="text" maxlength="60" value="${esc(x.name||"")}" placeholder="${esc(ph)}" data-chg="hdbSigName" data-k="${k}"></div>
        ${x.img||x.name?`<button type="button" class="linkish danger" data-act="hdbSigDel" data-k="${k}">Remove</button>`:""}</div>`;}).join("")}</div>`,
    {actions:`<button type="button" class="btn primary" data-act="hdbSigDone">Done</button>`});
}
ACT.hdbSigs=x=>{if(!HRK())return;S.ui.hdbSigFrom=x&&x.from||"";openModal(sigBox,{wide:true});};
ACT.hdbSigDone=()=>{if(S.ui.hdbSigFrom==="pv")openModal(preview,{wide:true});else closeModal();};
ACT.hdbSigFile=async(x,el)=>{if(!HRK()||OWN(x.k))return;const f=el.files&&el.files[0];if(!f)return;toast("Cleaning the signature…");
  try{const url=await cleanSig(f);sigSave(x.k,{img:url});audit("Database: added the signature for "+(SIGL.find(s=>s[0]===x.k)||[,""])[1],"Staff only");toast("Signature saved");render(true);}
  catch(e){toast(e.message||"The picture could not be used");}};
ACT.hdbSigName=(x,el)=>{if(!HRK()||OWN(x.k))return;sigSave(x.k,{name:String(el.value||"").trim().slice(0,60)});render(true);};
ACT.hdbSigDel=x=>{if(!HRK()||OWN(x.k))return;const X=G("SIGNS");if(X&&X.hdb){delete X.hdb[x.k];if(typeof queueFlush==="function")queueFlush();}audit("Database: removed the signature for "+(SIGL.find(s=>s[0]===x.k)||[,""])[1],"Staff only");toast("Removed");render(true);};

/* ---------- actions ---------- */
ACT.hdbOpen=x=>{if(!byKey(x.k))return;S.ui.hdbSet=x.k;S.ui.hdbQ=x.q||"";S.ui.hdbFind="";S.ui.hdbShow=100;S.ui.hdbColsOpen=false;render(true);};
ACT.hdbPick=(x,el)=>ACT.hdbOpen({k:el.value});
ACT.hdbSort=x=>{const d=cur(),i=+x.i,s=S.ui.hdbSort;S.ui.hdbSort=s&&s.k===d.k&&s.i===i?(s.dir===1?{k:d.k,i,dir:-1}:null):{k:d.k,i,dir:1};S.ui.hdbColsOpen=false;render(true);};
ACT.hdbCol=x=>{const d=cur();hidden(d);const H=S.ui.hdbHide[d.k],i=H.indexOf(x.h);if(i<0){if(d.cols().length-H.length<=1){toast("Keep at least one column");return;}H.push(x.h);}else H.splice(i,1);S.ui.hdbColsOpen=true;render(true);};
ACT.hdbColsAll=()=>{const d=cur();S.ui.hdbHide[d.k]=[];S.ui.hdbColsOpen=true;render(true);};
ACT.hdbColsDef=()=>{const d=cur();S.ui.hdbHide[d.k]=d.cols().filter(c=>c.hide).map(c=>c.h);S.ui.hdbColsOpen=true;render(true);};
ACT.hdbColsDone=()=>{S.ui.hdbColsOpen=false;render(true);};
ACT.hdbMore=()=>{S.ui.hdbShow=(+S.ui.hdbShow||100)+200;render(true);};
ACT.hdbClear=()=>{S.ui.hdbCls="";S.ui.hdbQ="";S.ui.hdbSort=null;render(true);};
ACT.hdbPreview=()=>{if(!HRK())return;const d=cur();if(!d)return;const v=view(d);if(!v.rows.length){toast("Nothing to print in this list");return;}S.ui.hdbPv=O(S.ui.hdbPv);openModal(preview,{wide:true});};
ACT.hdbPv=x=>{const P=O(S.ui.hdbPv);if(x.o)P.or=x.o;if(x.g)P.group=x.g==="on";if(x.b)P.brk=x.b==="on";if(x.s)P.sig=x.s==="on";S.ui.hdbPv=P;render(true);};
ACT.hdbPrintGo=()=>{if(!HRK())return;const d=cur(),v=view(d);const html=sheet(d,v),land=isLand(d,v);closeModal();printSheets(html,land);log(`Database: printed ${d.n} · ${scope(d)} (${v.rows.length} records)`);};
ACT.hdbXlsx=async()=>{if(!HRK())return;const d=cur(),v=view(d);if(!v.rows.length){toast("Nothing to download in this list");return;}
  try{await xlsx(fileName(d,"xlsx"),[[d.n,table(d,v)]]);toast(`${d.n} downloaded · ${v.rows.length} records`);log(`Database: downloaded ${d.n} as Excel · ${scope(d)} (${v.rows.length} records)`);}catch(e){toast("Excel could not be made · try CSV");}};
ACT.hdbCsv=()=>{if(!HRK())return;const d=cur(),v=view(d);if(!v.rows.length){toast("Nothing to download in this list");return;}
  const t=table(d,v);csvDownload(fileName(d,"csv"),t[0],t.slice(1));log(`Database: downloaded ${d.n} as CSV · ${scope(d)} (${v.rows.length} records)`);};
ACT.hdbAll=async()=>{if(!HRK())return;toast("Making the file…");
  const keep={c:S.ui.hdbCls,q:S.ui.hdbQ,s:S.ui.hdbSort};S.ui.hdbCls="";S.ui.hdbQ="";S.ui.hdbSort=null;
  const keepE=S.ui.hdbExam;
  try{const sh=[];live().forEach(d=>{if(d.exam){examsWithMarks().forEach(e=>{S.ui.hdbExam=e.id;sh.push(["Marks · "+e.name,table(d,view(d))]);});S.ui.hdbExam=keepE;}else sh.push([d.n,table(d,view(d))]);});await xlsx("vidyaa-vikas-database-"+stamp()+".xlsx",sh);const n=sh.reduce((a,s)=>a+s[1].length-1,0);
    toast(`Whole database downloaded · ${sh.length} sheets, ${n.toLocaleString("en-IN")} records`);log(`Database: downloaded every list as Excel (${sh.length} lists, ${n} records)`);}
  catch(e){toast("The file could not be made. Try one list at a time.");}
  finally{S.ui.hdbCls=keep.c;S.ui.hdbQ=keep.q;S.ui.hdbSort=keep.s;}};
["hdbSigs","hdbSigDone","hdbSigFile","hdbSigName","hdbSigDel","hdbOpen","hdbPick","hdbSort","hdbCol","hdbColsAll","hdbColsDef","hdbColsDone","hdbMore","hdbClear","hdbPreview","hdbPv","hdbPrintGo","hdbXlsx","hdbCsv","hdbAll"].forEach(a=>READ_ACTS.add(a));

/* ---------- print preview ---------- */
function preview(){
  const d=cur(),v=view(d),P=O(S.ui.hdbPv),land=isLand(d,v),or=P.or||"auto";
  const grpOK=!!d.group&&groupsOf(d,v,true).length>1,grp=grpOK&&P.group!==false;
  const pages=Math.max(1,Math.ceil((v.rows.length+(grp?groupsOf(d,v,true).length*2:0)+8)/(land?22:34)));
  const seg=(key,val,label,on)=>`<button type="button" class="hdb-seg${on?" on":""}" data-act="hdbPv" data-${key}="${val}" aria-pressed="${on}">${label}</button>`;
  return modalFrame("Print preview",`<div class="hdb-pvbar">
      <div class="hdb-pvopt"><span>Paper</span>${seg("o","auto","Best fit",or==="auto")}${seg("o","port","Upright",or==="port")}${seg("o","land","Sideways",or==="land")}</div>
      ${grpOK?`<div class="hdb-pvopt"><span>${d.group==="Class"?"Classes":d.group==="Route"?"Routes":"Hostels"}</span>${seg("g","on","Separate sections",grp)}${seg("g","off","One table",!grp)}</div>`:""}
      <div class="hdb-pvopt"><span>Signatures</span>${Object.values(sigs()).some(x=>x&&x.img)?seg("s","on","Print them",P.sig!==false)+seg("s","off","Leave blank",P.sig===false):""}<button type="button" class="linkish" data-act="hdbSigs" data-from="pv">${Object.values(sigs()).some(x=>x&&x.img)?"Change":"Add signatures"}</button></div>
      ${grp?`<div class="hdb-pvopt"><span>Pages</span>${seg("b","off","Continue",!P.brk)}${seg("b","on","Each on a new page",!!P.brk)}</div>`:""}
    </div>
    <p class="hdb-pvinfo">${v.rows.length} records · A4 ${land?"sideways":"upright"} · about ${pages} page${pages===1?"":"s"}${v.vis.length<v.cols.length?` · ${v.cols.length-v.vis.length} column${v.cols.length-v.vis.length===1?"":"s"} hidden (change in Columns)`:""}</p>
    <div class="hdb-stage"><div class="hdb-paper${land?" land":""}">${sheet(d,v)}</div></div>`,
    {sub:esc(d.n)+" · "+esc(scope(d)),actions:`<button type="button" class="btn" data-act="closeModal">Cancel</button><button type="button" class="btn primary" data-act="hdbPrintGo">${svg("doc")} Print</button>`});
}

/* ---------- the page ---------- */
const SEARCH=`<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>`;
PAGES.hdb={name:"Database",icon:"grid",mod:"core",title:"Database",
  sub:"Every list the ERP keeps, read straight from the database. Find a list, narrow it down, then print it for the office file or download it.",
  view(){
    if(!HRK())return note("Database","This page is for the HR office.","blue");
    const D=live();if(!D.length)return note("Nothing yet","The database has no records yet.","blue");
    const d=cur(),v=view(d),q=String(S.ui.hdbQ||"").trim().toLowerCase();
    const cnt=x=>rawRows(x).length;
    const total=D.reduce((a,x)=>a+cnt(x),0);
    const people={Students:A(G("STUDENTS")).length,Staff:staffAll().filter(s=>!s.left).length};
    /* hero */
    const hero=`<section class="hdb-hero">
      <div class="hdb-h1"><small>The school's records</small><b>${total.toLocaleString("en-IN")}</b><span>records in ${D.length} lists · read only</span>
        <div class="hdb-h1b"><button type="button" class="btn" data-act="hdbAll">${svg("doc")} Download everything (Excel)</button><button type="button" class="btn" data-act="hdbSigs">${svg("user")} Signatures${Object.values(sigs()).filter(x=>x&&x.img).length?" · "+Object.values(sigs()).filter(x=>x&&x.img).length:""}</button></div></div>
      ${GROUPS.map(([g,ic,sub])=>{const its=D.filter(x=>x.g===g);if(!its.length)return "";const n=people[g]!=null?people[g]:its.reduce((a,x)=>a+cnt(x),0);
        return `<button type="button" class="hdb-gc${d.g===g?" on":""}" data-act="hdbOpen" data-k="${its[0].k}"><span class="hdb-ic">${svg(ic)}</span><b>${n.toLocaleString("en-IN")}</b><span>${g==="School"?"records":g==="Staff"?"staff":"students"}</span><em>${esc(sub)} · ${its.length} lists</em></button>`;}).join("")}
    </section>`;
    /* search everywhere */
    const F=String(S.ui.hdbFind||"").trim().toLowerCase();
    let found="";
    if(F){const hits=D.map(x=>{const c=x.cols(),r=rawRows(x).filter(row=>row.some(val=>txt(val).toLowerCase().includes(F)));return {x,n:r.length,first:r[0]?txt(r[0][c.findIndex(cc=>cc.t==="name")>=0?c.findIndex(cc=>cc.t==="name"):0]):""};}).filter(h=>h.n);
      found=`<div class="hdb-found">${hits.length?hits.map(h=>`<button type="button" class="hdb-hit" data-act="hdbOpen" data-k="${h.x.k}" data-q="${esc(S.ui.hdbFind)}"><b>${esc(h.x.n)}</b><span>${h.n} match${h.n===1?"":"es"}${h.first?" · "+esc(h.first):""}</span></button>`).join(""):`<p class="sub">Nothing in the database matches “${esc(S.ui.hdbFind)}”.</p>`}</div>`;}
    const find=`<div class="hdb-find"><label for="hdb-f" class="sr-only">Search the whole database</label>${SEARCH}<input id="hdb-f" type="search" data-set="hdbFind" value="${esc(S.ui.hdbFind||"")}" placeholder="Search the whole database · a name, admission no., staff ID or phone" autocomplete="off"></div>${found}`;
    /* list picker */
    const pick=`<nav class="hdb-pick" aria-label="Lists">${GROUPS.map(([g,ic])=>{const its=D.filter(x=>x.g===g);return its.length?`<div class="hdb-grp"><h3>${svg(ic)} ${g}</h3>${its.map(x=>`<button type="button" class="hdb-it" data-act="hdbOpen" data-k="${x.k}"${x===d?' aria-current="true"':""}><span>${esc(x.n)}</span><b>${x.k==="marks"?examsWithMarks().length+" exams":cnt(x)}</b></button>`).join("")}</div>`:"";}).join("")}</nav>
      <div class="hdb-pickm"><label for="hdb-pm">List</label><select id="hdb-pm" data-chg="hdbPick">${GROUPS.map(([g])=>{const its=D.filter(x=>x.g===g);return its.length?`<optgroup label="${g}">${its.map(x=>`<option value="${x.k}"${x===d?" selected":""}>${esc(x.n)}</option>`).join("")}</optgroup>`:"";}).join("")}</select></div>`;
    /* filters */
    const hasCls=d.cols().some(c=>c.h==="Class")||d.k==="marks";
    const grades=[...new Set(A(G("CLASSES")).map(c=>String(c).split("-")[0]))].sort(byNum);
    const clsOpts=[["","All classes"],...grades.flatMap(g=>[[g,"Class "+g+" · all sections"],...A(G("CLASSES")).filter(c=>String(c).split("-")[0]===g).sort(byNum).map(c=>[c,"\u2003"+c])])];
    const E=examsWithMarks(),ce=curExam();
    const hide=hidden(d),cols=v.cols;
    const colsBox=`<details class="hdb-cols"${S.ui.hdbColsOpen?" open":""}><summary>Columns <b>${v.vis.length}/${cols.length}</b></summary><div class="hdb-colp">
        <p>Tap to show or hide. Print and downloads use the columns shown.</p>
        <div class="hdb-chips">${cols.map(c=>`<button type="button" class="hdb-chip${hide.has(c.h)?"":" on"}" data-act="hdbCol" data-h="${esc(c.h)}" aria-pressed="${!hide.has(c.h)}">${esc(c.h)}</button>`).join("")}</div>
        <div class="row"><button type="button" class="linkish" data-act="hdbColsAll">Show all</button><button type="button" class="linkish" data-act="hdbColsDef">Reset</button><button type="button" class="btn sm" data-act="hdbColsDone">Done</button></div></div></details>`;
    const tools=`<div class="hdb-tools">
      ${d.exam&&E.length?`<div class="field"><label for="hdb-e">Exam</label><select id="hdb-e" data-set="hdbExam">${opts(E.map(e=>[e.id,e.name]),ce?ce.id:"")}</select></div>`:""}
      ${hasCls?`<div class="field"><label for="hdb-c">Class</label><select id="hdb-c" data-set="hdbCls">${opts(clsOpts,S.ui.hdbCls||"")}</select></div>`:""}
      <div class="field grow"><label for="hdb-q">Search this list</label><div class="hdb-qw">${SEARCH}<input id="hdb-q" type="search" data-set="hdbQ" value="${esc(S.ui.hdbQ||"")}" placeholder="Name, ID, phone…" autocomplete="off"></div></div>
      ${colsBox}
      ${S.ui.hdbCls||S.ui.hdbQ||v.so?`<button type="button" class="btn sm ghost" data-act="hdbClear">Clear filters</button>`:""}
    </div>`;
    /* table */
    const SHOW=+S.ui.hdbShow||100;
    const head=`<thead><tr><th class="no">#</th>${v.vis.map(i=>{const c=cols[i],on=v.so&&v.so.i===i;
      return `<th class="${c.t==="num"||c.t==="pct"?"n":""}" aria-sort="${on?(v.so.dir===1?"ascending":"descending"):"none"}"><button type="button" data-act="hdbSort" data-i="${i}">${esc(c.h)}<i>${on?(v.so.dir===1?"▲":"▼"):"↕"}</i></button></th>`;}).join("")}</tr></thead>`;
    const body=v.rows.slice(0,SHOW).map((r,n)=>`<tr><td class="no">${n+1}</td>${v.vis.map(i=>cell(r[i],cols[i].t,q)).join("")}</tr>`).join("");
    const tbl=v.rows.length?`<div class="hdb-tw"><table class="hdb-tb nostack">${head}<tbody>${body}</tbody></table></div>${cardsOf(v,SHOW,q)}
      <div class="hdb-foot"><span>Showing ${Math.min(SHOW,v.rows.length)} of ${v.rows.length}</span>${v.rows.length>SHOW?`<button type="button" class="btn sm" data-act="hdbMore">Show ${Math.min(200,v.rows.length-SHOW)} more</button>`:""}<span class="sub">Print and downloads always include all ${v.rows.length}.</span></div>`
      :`<div class="hdb-empty"><b>No records match</b><span>${d.exam&&!ce?"No exam has marks yet.":"Try another class or search."}</span><button type="button" class="btn sm" data-act="hdbClear">Clear filters</button></div>`;
    const sum=v.sum.length?`<div class="hdb-sum">${v.sum.map(([l,x],i)=>`<div${i===0?' class="lead"':""}><b>${esc(String(x))}</b><span>${esc(l)}</span></div>`).join("")}</div>`:"";
    return `${hero}${find}
      <div class="hdb">
        ${pick}
        <section class="hdb-main">
          <div class="hdb-hd"><div><small>${esc(d.g)}</small><h2>${esc(d.n)}</h2><p>${esc(d.d)}</p></div>
            <div class="hdb-acts"><button type="button" class="btn primary" data-act="hdbPreview">${svg("doc")} Print</button><button type="button" class="btn" data-act="hdbXlsx">Excel</button><button type="button" class="btn" data-act="hdbCsv">CSV</button></div></div>
          ${sum}${tools}
          <p class="hdb-scope"><b>${v.rows.length}</b> record${v.rows.length===1?"":"s"} · ${esc(scope(d))}${v.so?" · sorted by "+esc(cols[v.so.i].h)+(v.so.dir===1?" (A→Z)":" (Z→A)"):""}</p>
          ${tbl}
        </section>
      </div>`;
  }};

/* ---------- HR menu: Data upload out, Database in (after Hard copies) ---------- */
OFFICE_ROLES.hr.menu.forEach(g=>{g[1]=g[1].filter(id=>id!=="adup");});
{const g=OFFICE_ROLES.hr.menu[0][1];if(!g.includes("hdb")){const i=g.indexOf("hcopy");g.splice(i<0?g.length:i+1,0,"hdb");}}
if(PAGES.adup){const v0=PAGES.adup.view;PAGES.adup.view=function(){if(HRK()){const h=OFFICE_ROLES.hr.menu[0][1][0];S.page=h;return PAGES[h].view.apply(PAGES[h],arguments);}return v0.apply(this,arguments);};}
})();
