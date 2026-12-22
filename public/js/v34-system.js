/* v34 · Admin portal, part 3
   Data upload     : any Excel / CSV / PDF from the old software. The ERP works out what is in it (students, staff,
                     staff attendance, fee receipts, library books) and puts it in the right place. Anything else is kept
                     as "old records" that can be searched and downloaded.
   Deleted items   : everything removed anywhere in the ERP waits in the bin for 30 days (set in System settings) and can be put back.
   System settings : switch features on or off for everyone, the session timer, family logins, maintenance, clean-up days. */
(function(){
const ADM=()=>S.role==="office"&&S.okey==="admin";
/* v59: HR uses the same data upload (students, staff, attendance); the admin keeps the system settings */
const UPL=()=>S.role==="office"&&(S.okey==="admin"||S.okey==="hr");
const page=h=>`<div class="ec-page ad-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const nrm=x=>String(x==null?"":x).toLowerCase().replace(/[._:#()\/]+/g," ").replace(/\s+/g," ").trim();
const clsSort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const when=t=>t?new Date(t).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
const sysv=()=>typeof SYS!=="undefined"?SYS:{off:{}};

/* ================= features that can be switched off ================= */
const FEATURES=[
  ["Teaching",[
    ["hw","Homework and diary","Teachers set homework; parents and students see it",["thomework","phw","shw"]],
    ["syl","Syllabus tracker","Chapters finished in each class",["syllabus","tsyllabus"]],
    ["qp","Question papers","Teachers prepare papers; the principal checks them",["tqpaper","qpapers"]],
    ["obs","Classroom observation","Observers visit classes and give feedback",["obsall","tobs","tobserve"]],
    ["subst","Substitution","Cover for absent teachers",["substitution"]],
    ["works","Other works","Extra duties given to teachers",["otherworks","tworks"]]]],
  ["Parents and students",[
    ["res","Results","Parents and students see published marks",["presult","sresult"]],
    ["ett","Exam timetable","Parents and students see the exam dates",["pexamtt","sexamtt"]],
    ["pfees","Fees in the parent app","Dues, receipts and online payment",["pfees"]],
    ["pbus","School bus in the parent app","Bus route, stop and where the bus is",["pbus"]],
    ["pptm","Parent meetings","Parent meeting attendance for class teachers",["tptm"]],
    ["pchat","Chat with teacher","Messages between parents and teachers",["pchat"]],
    ["pick","Pickup and gate","Who may collect a child; the gate check",["ppickup","gate"]],
    ["notices","Notices and circulars","School notices and class circulars",["pnotices","snotices","circulars","tcirc","tccirc"]],
    ["tfees","Fee reminders by teachers","Class teachers remind families about dues",["tfees"]]]],
  ["Office and services",[
    ["lib","Library","Books, issue and return",["library","slib"]],
    ["svc","Stores, helpdesk and rooms","Stock, purchases, complaints, room booking",["services","thelp"]],
    ["mess","Mess accounts","Mess money and daily count",["mess"]],
    ["health","Health room","Visits to the school nurse",["health"]],
    ["cert","Certificates","TC and bonafide certificates",["certificates"]]]],
  ["Staff and sports",[
    ["slips","Salary slips for staff","Every staff login can download its slip",["myslip"]],
    ["wins","Proud moments","Victory posts on every home screen",["petwin"]],
    ["pet","P.E.T achievements and OD forms","Sports records and on-duty letters",["petach","petod"]]]]
];
const FMAP={};FEATURES.forEach(([,l])=>l.forEach(f=>{FMAP[f[0]]=f;}));
const isOff=k=>!!(sysv().off||{})[k];
const offPages=()=>{const o=new Set();Object.keys(sysv().off||{}).forEach(k=>{if(sysv().off[k]&&FMAP[k])FMAP[k][3].forEach(p=>o.add(p));});return o;};
window.vvFeatureOn=k=>!isOff(k);

/* menus: switched-off features disappear for every role */
{const old=menu;menu=function(){const off=offPages();if(ADM())["adatt","adpay","admail","myslip","accsal"].forEach(x=>off.add(x));return old().map(([g,ids])=>[g,ids.filter(i=>!off.has(i))]).filter(([,ids])=>ids.length);};}
{const old=render;render=function(...a){
  if(S.role&&(offPages().has(S.page)||(ADM()&&["adatt","adpay","admail","myslip","accsal"].includes(S.page)))){const m=menu();if(m[0]&&m[0][1][0])S.page=m[0][1][0];}
  return old.apply(this,a);};}
if(typeof window.winsBanner==="function"){const wb=window.winsBanner;window.winsBanner=function(){return isOff("wins")?"":wb.apply(this,arguments);};}

OFFICE_ROLES.admin.menu=[["Admin",["addash","adup","adstaff","adallot","adsec","history","adbak","adsys"]]];

/* ================= session timer: sign out after no use ================= */
let lastUse=Date.now();
["pointerdown","keydown","wheel","touchstart","scroll"].forEach(ev=>document.addEventListener(ev,()=>{lastUse=Date.now();const w=document.getElementById("vv-idle");if(w)w.remove();},{passive:true,capture:true}));
function idleMins(){const v=sysv();return Math.max(5,+(S.role==="student"?v.famMins:v.staffMins)||60);}
setInterval(()=>{
  if(!S.role)return;
  const left=idleMins()*60e3-(Date.now()-lastUse),warn=(+sysv().warnMins||0)*60e3;
  if(left<=0){lastUse=Date.now();if(typeof ACT.logout==="function")ACT.logout();return;}
  if(warn&&left<=warn){let w=document.getElementById("vv-idle");
    if(!w){w=document.createElement("div");w.id="vv-idle";w.className="sys-idle";w.setAttribute("role","alertdialog");document.body.appendChild(w);}
    w.innerHTML=`<b>Still there?</b><span>For safety you will be signed out in ${Math.ceil(left/1000)} seconds.</span><button class="btn primary" type="button" onclick="this.parentNode.remove()">Stay signed in</button>`;}
},1000);
window.vvIdleTouch=()=>{lastUse=Date.now();};

/* ================= data upload ================= */
const DUP=()=>S.ui.dup||(S.ui.dup={});
const KINDS={
  students:{t:"Students",d:"Student list from the old software: name, class, parents, phone, date of birth…",
    f:[["name","Student name",/^(student ?|pupil ?)?name$|name of (the )?(student|pupil)|^student$/,1],["cls","Class",/^(class|std|standard|grade|class ?(and|&)? ?sec(tion)?|class ?section)$/,1],["sec","Section",/^(sec|section|div|division)$/],
       ["adm","Old admission no.",/adm|admission|enrol|sr ?no|register|roll ?no/],["gender","Gender",/gender|sex|boy ?girl/],["dob","Date of birth",/dob|birth/],["father","Father",/father|guardian|parent/],["mother","Mother",/mother/],
       ["phone","Phone",/phone|mobile|contact|cell|whatsapp/],["aadhaar","Aadhaar",/aadha?a?r|uid/],["blood","Blood group",/blood/],["addr","Address",/address|addr|place|village/],["hostel","Hostel / day scholar",/hostel|boarder|hosteller|day ?scholar|residen/]]},
  payments:{t:"Fee receipts",d:"Fees already paid this year in the old software, so the dues come out right",
    f:[["adm","Admission no.",/adm|admission|enrol|sr ?no|student ?id/],["name","Student name",/^(student ?)?name$|student/],["cls","Class",/^(class|std|standard)/],["amount","Amount paid",/amount|paid|fee ?paid|total|rs|rupees/,1],
       ["rc","Receipt no.",/receipt|rcpt|bill ?no|voucher|challan/],["date","Date",/date|paid on/],["term","Term",/term|install?ment|quarter/],["mode","Paid by",/mode|method|cash|cheque|upi|bank/]]},
  books:{t:"Library books",d:"Book list: accession number, title, author",
    f:[["acc","Accession no.",/acc(ession)?|book ?(no|id|code)|^no$/],["title","Title",/title|book ?name|name of (the )?book|^book$/,1],["author","Author",/author|writer/],["cat","Category",/categ|subject|type|section|genre/],["copies","Copies",/cop(y|ies)|qty|quantity|count|nos/]]},
  syllabus:{t:"Syllabus",d:"Chapter lists by class and subject. Opens the syllabus upload",f:[]},
  staff:{t:"Staff (with pay)",d:"Staff list or pay list: E.No, name, designation, pay. Opens the staff upload",f:[]},
  satt:{t:"Staff attendance for a month",d:"Working days and loss-of-pay days. Opens the staff attendance upload",f:[]},
  other:{t:"Something else (keep as old records)",d:"Kept safe as it is, to search and download later",f:[]}
};
const HINT={staff:/designation|desig|con ?pay|basic|salary|gross|e ?no|emp ?no|emp ?code|employee|staff ?(name|id|no|code)|teacher ?name|faculty|pf ?no|esi|epf|qualif|date of joining|doj|joining|department|dept|post|subject handl/,satt:/lop|loss of pay|working ?day|no of working|present ?days/};
function headerRow(g){
  let best=0,bi=0;
  for(let i=0;i<Math.min(g.length,25);i++){const r=g[i]||[];const txt=r.filter(c=>/[a-z]/i.test(String(c||""))&&String(c).length<40).length;
    let hit=0;r.forEach(c=>{const t=nrm(c);if(!t)return;Object.values(KINDS).forEach(k=>k.f.forEach(f=>{if(hm(f[2],c))hit++;}));if(HINT.staff.test(t)||HINT.satt.test(t))hit++;});
    const sc=hit*3+txt;if(sc>best){best=sc;bi=i;}}
  return bi;
}
const hm=(re,h)=>re.test(nrm(h))||re.test(nrm(h).replace(/ /g,""));
function mapFor(kind,head){const m={},used=new Set();(KINDS[kind].f||[]).forEach(([k,,re])=>{const j=head.findIndex((h,i)=>!used.has(i)&&hm(re,h));if(j>=0){m[k]=j;used.add(j);}});return m;}
function guessKind(head){
  const H=head.map(nrm),has=re=>H.some(h=>re.test(h));
  if(has(HINT.satt))return "satt";
  if(has(/chapter|lesson|^unit|topic|syllabus/)&&!has(/father|mother|admission|adm no|dob|birth|amount|receipt|author|accession|designation/))return "syllabus";
  if(has(HINT.staff)&&!has(/father|mother|^class$|^std|standard|admission|adm no|dob|birth/))return "staff";
  const sc={};["students","payments","books"].forEach(k=>{const m=mapFor(k,head);const need=KINDS[k].f.filter(f=>f[3]).every(f=>m[f[0]]!=null);sc[k]=need?Object.keys(m).length:0;});
  if(sc.payments&&(mapFor("payments",head).rc!=null||mapFor("payments",head).date!=null)&&!has(/father|mother|dob|birth/))sc.payments+=3;
  const best=Object.entries(sc).sort((a,b)=>b[1]-a[1])[0];
  return best&&best[1]>=2?best[0]:"other";
}
const ROMAN={i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10,xi:11,xii:12};
function clsOf(v,sec){
  let t=String(v||"").toUpperCase().replace(/CLASS|STD\.?|STANDARD|GRADE/g," ").replace(/[^A-Z0-9]+/g," ").trim();
  let m=/^(LKG|UKG|PRE ?KG|[0-9]{1,2}|[IVX]{1,4})\s*([A-Z])?$/.exec(t);if(!m){m=/^(LKG|UKG|[0-9]{1,2}|[IVX]{1,4})\s*([A-Z])\b/.exec(t);}
  if(!m)return "";let g=m[1];if(/^[IVX]+$/.test(g)&&ROMAN[g.toLowerCase()])g=String(ROMAN[g.toLowerCase()]);
  const s=(m[2]||String(sec||"").toUpperCase().replace(/[^A-Z]/g,"")||"A").slice(0,1);
  return g+"-"+s;
}
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function dateParts(v){
  if(v==null||v==="")return null;let s=String(v).trim();
  if(/^\d{5}(\.\d+)?$/.test(s)){const d=new Date(Date.UTC(1899,11,30)+(+s)*864e5);return [d.getUTCDate(),d.getUTCMonth()+1,d.getUTCFullYear()];}
  let m=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s);if(m)return [+m[3],+m[2],+m[1]];
  m=/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2,4})$/.exec(s);if(m){let y=+m[3];if(y<100)y+=y>40?1900:2000;return [+m[1],+m[2],y];}
  m=/^(\d{1,2})[-\/ ]([a-z]{3})[a-z]*[-\/ ,]+(\d{2,4})$/i.exec(s);if(m){const mo=MON.findIndex(x=>x.toLowerCase()===m[2].toLowerCase());let y=+m[3];if(y<100)y+=2000;if(mo>=0)return [+m[1],mo+1,y];}
  return null;
}
const pad=n=>String(n).padStart(2,"0");
const dobText=v=>{const p=dateParts(v);return p&&p[0]>=1&&p[0]<=31&&p[1]>=1&&p[1]<=12?pad(p[0])+"-"+pad(p[1])+"-"+p[2]:null;};
const dayText=v=>{const p=dateParts(v);return p?p[0]+" "+MON[p[1]-1]+" "+p[2]:String(v||"").trim();};
const termOf=v=>{const t=nrm(v);const m=/(\d)/.exec(t);if(/^t ?[123]$|term ?[123]|install?ment ?[123]|^[123]$/.test(t)&&m)return "T"+m[1];if(/first|1st/.test(t))return "T1";if(/second|2nd/.test(t))return "T2";if(/third|3rd/.test(t))return "T3";return "";};
const PHONE=/^\+?[\d\s-]{10,15}$/;
const phoneOf=v=>{let d=String(v||"").replace(/[^\d+]/g,"");if(!d)return "";if(/^\d{10}$/.test(d))return "+91 "+d.slice(0,5)+" "+d.slice(5);if(/^91\d{10}$/.test(d))return "+91 "+d.slice(2,7)+" "+d.slice(7);return String(v).trim();};
const findStu=(adm,name,cls)=>{const a=String(adm||"").trim();
  return (a&&STUDENTS.find(s=>s.id===a.toUpperCase()||s.id==="ST"+a||String(s.oldAdm||"")===a))||(name&&STUDENTS.find(s=>s.name.toLowerCase()===String(name).trim().toLowerCase()&&(!cls||s.cls===cls)))||null;};

/* build the rows to bring in, with what is wrong in each */
function build(){
  const U=DUP();const sh=U.sheets[U.si],g=sh.grid,hi=U.hi,head=(g[hi]||[]).map(x=>String(x==null?"":x).trim()),m=U.map,body=g.slice(hi+1).filter(r=>r.some(c=>String(c==null?"":c).trim()));
  const get=(r,k)=>m[k]!=null&&m[k]>=0?String(r[m[k]]==null?"":r[m[k]]).trim():"";
  const total=r=>r.some(c=>/^(total|tot|grand total)$/i.test(String(c||"").trim()));
  if(U.kind==="students"){const seen=new Set();
    return body.filter(r=>!total(r)).map((r,i)=>{const v={name:get(r,"name").replace(/\s+/g," "),cls:clsOf(get(r,"cls"),get(r,"sec")),adm:get(r,"adm"),gender:/^(f|g|girl|female)/i.test(get(r,"gender"))?"F":"M",
      dobRaw:get(r,"dob"),dob:dobText(get(r,"dob"))||"",father:get(r,"father"),mother:get(r,"mother"),phone:phoneOf(get(r,"phone")),aadhaar:get(r,"aadhaar").replace(/\s+/g,""),blood:get(r,"blood")||"—",addr:get(r,"addr"),hostel:/^(y|yes|hostel|hosteller|boarder|h|1|true|resident)/i.test(get(r,"hostel"))};
      const err=[],warn=[];
      if(!v.name||!/[a-z]/i.test(v.name))err.push("no name");
      else if(!CLASSES.includes(v.cls))err.push(get(r,"cls")?`class "${get(r,"cls")}${get(r,"sec")?" "+get(r,"sec"):""}" is not a class of the school`:"no class");
      const k=v.name.toLowerCase()+"|"+v.cls;
      if(!err.length&&(seen.has(k)||STUDENTS.some(s=>(s.cls===v.cls&&s.name.toLowerCase()===v.name.toLowerCase())||(v.adm&&String(s.oldAdm||"")===v.adm))))err.push("already in the ERP");
      seen.add(k);
      if(v.dobRaw&&!v.dob)warn.push("date of birth not read");if(v.phone&&!PHONE.test(v.phone))warn.push("phone looks wrong");
      return {line:hi+i+2,v,err,warn};});}
  if(U.kind==="payments"){const seen=new Set(PAYMENTS.map(p=>p.rc));let n=0;
    return body.filter(r=>!total(r)).map((r,i)=>{const cls=clsOf(get(r,"cls"));const st=findStu(get(r,"adm"),get(r,"name"),CLASSES.includes(cls)?cls:"");
      const amount=Math.round(+get(r,"amount").replace(/[^\d.]/g,"")||0),rcNo=get(r,"rc").replace(/[^\w\/-]/g,"");
      const rc="OLD-"+(rcNo||(U.file||"x").replace(/\W/g,"").slice(0,6)+"-"+(++n));
      const term=termOf(get(r,"term"))||U.term||"";
      const v={sid:st&&st.id,sname:st?st.name+" · "+st.cls:get(r,"name")||get(r,"adm"),amount,rc,date:dayText(get(r,"date"))||"Before the ERP",term,mode:get(r,"mode")||"Cash"};
      const err=[];if(!st)err.push("student not found");if(!(amount>0))err.push("no amount");if(!term)err.push("choose the term");if(seen.has(rc))err.push("receipt already in the ERP");seen.add(rc);
      return {line:hi+i+2,v,err,warn:[]};});}
  if(U.kind==="books"){const seen=new Set(BOOKS.map(b=>b.acc));let next=BOOKS.length+1;
    return body.filter(r=>!total(r)).map((r,i)=>{let acc=get(r,"acc").toUpperCase().replace(/\s+/g,"");if(!acc){while(seen.has("B"+String(next).padStart(4,"0")))next++;acc="B"+String(next++).padStart(4,"0");}
      const v={acc,title:get(r,"title"),author:get(r,"author")||"—",cat:get(r,"cat")||"General",copies:Math.max(1,parseInt(get(r,"copies"),10)||1)};
      const err=[];if(!v.title)err.push("no title");if(seen.has(acc))err.push("accession no. already used");seen.add(acc);
      return {line:hi+i+2,v,err,warn:[]};});}
  return [];
}
PAGES.adup={name:"Data upload",icon:"clip",mod:"core",title:"Data upload",sub:"Bring in data from the old software or from Excel. The ERP finds out what is in the file and puts it in the right place.",
  view(){
    if(!UPL())return page(note("Admin and HR only","This page is for the admin and HR logins.","red"));
    const U=DUP(),v=tab("dupv","new");
    const tabs=`<div class="seg ad-seg">${[["new","Upload a file"],["old","Old records"]].map(([k,l])=>`<button class="segbtn${v===k?" on":""}" data-ui="dupv:${k}" aria-pressed="${v===k}">${l}${k==="old"&&OLDDATA.length?` <small>${OLDDATA.length}</small>`:""}</button>`).join("")}</div>`;
    if(v==="old")return page(tabs+oldView());
    if(U.busy)return page(tabs+card(`<div class="empty">Reading ${esc(U.busy)}…</div>`));
    if(U.done)return page(tabs+card(`<h3 style="margin-top:0">✓ ${esc(U.done.t)}</h3><p>${esc(U.done.d)}</p><div class="row"><button class="btn primary" data-act="dupReset">Upload another file</button>${U.done.go?`<button class="btn" data-act="dupGoTo" data-p="${U.done.go}">${esc(U.done.gl)}</button>`:""}</div>`,"sheet"));
    if(!U.sheets)return page(tabs+`<div class="card dup-drop"><div class="dup-ic">${svg("clip")}</div><h3>Choose a file</h3>
        <p class="sub">Excel (.xlsx, .xls), CSV or PDF, up to 5 MB. The first rows should have the column names, as in any register.</p>
        <label class="btn primary ad-file">Choose file<input type="file" accept=".xlsx,.xls,.csv,.pdf,text/csv,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-chg="dupFile" hidden></label>
        ${U.err?`<p style="color:var(--red)">${esc(U.err)}</p>`:""}</div>
      ${block("What the ERP understands",`<div class="grid g3">${Object.entries(KINDS).map(([k,x])=>card(`<b>${esc(x.t)}</b><p class="sub" style="margin:4px 0 0">${esc(x.d)}</p>`)).join("")}</div>`)}
      ${note("Nothing is saved until you check it","After you choose a file you see what the ERP found, row by row, and you can correct the columns. Only then press Bring in. Everything you bring in is written in History.","blue")}`);
    const sh=U.sheets[U.si],head=(sh.grid[U.hi]||[]).map(x=>String(x==null?"":x).trim());
    const colOpts=sel=>`<option value="-1">— not in the file —</option>`+head.map((h,j)=>`<option value="${j}"${sel===j?" selected":""}>${esc(h||"Column "+(j+1))}</option>`).join("");
    const top=`${card(`<div class="dup-top"><div><b>${esc(U.file)}</b><div class="sub">${U.sheets.length>1?U.sheets.length+" sheets · ":""}${sh.grid.length-U.hi-1} rows under the column names</div></div>
      <div class="dup-fields">${U.sheets.length>1?`<div class="field"><label for="dup-si">Sheet</label><select id="dup-si" data-chg="dupSheet">${U.sheets.map((s,i)=>`<option value="${i}"${i===U.si?" selected":""}>${esc(s.name||"Sheet "+(i+1))}</option>`).join("")}</select></div>`:""}
      <div class="field"><label for="dup-hi">Column names are in row</label><select id="dup-hi" data-chg="dupHead">${sh.grid.slice(0,25).map((r,i)=>`<option value="${i}"${i===U.hi?" selected":""}>${i+1}: ${esc(r.filter(c=>String(c==null?"":c).trim()).slice(0,4).join(", ").slice(0,50))}</option>`).join("")}</select></div>
      <div class="field"><label for="dup-k">This file has</label><select id="dup-k" data-chg="dupKind">${Object.entries(KINDS).map(([k,x])=>`<option value="${k}"${k===U.kind?" selected":""}>${esc(x.t)}</option>`).join("")}</select></div></div>
      <button class="btn" data-act="dupReset">Choose another file</button></div>`,"sheet")}
      <p class="dup-found">${U.guess===U.kind?"The ERP thinks this file has":"You chose"} <b>${esc(KINDS[U.kind].t.toLowerCase())}</b>.${U.guess!==U.kind?` (It guessed ${esc(KINDS[U.guess].t.toLowerCase())}.)`:""}</p>`;
    if(U.kind==="satt")return page(tabs+top+note("Staff attendance is kept by HR","Staff attendance and salary are not part of the admin panel. Give this sheet to HR, who upload it in Staff attendance. Or choose \"Something else\" above to keep it as old records.","amber"));
    if(U.kind==="syllabus")return page(tabs+top+card(`<p style="margin-top:0">The syllabus screen sorts the chapters by class, board and subject and puts them in the syllabus tracker.</p><button class="btn primary" data-act="dupHand">Open the syllabus upload with this file</button>`));
    if(U.kind==="staff")return page(tabs+top+card(`<p style="margin-top:0">Staff are brought in on the staff upload screen, which also sets their role and subjects, and can email them their login.</p>
      <button class="btn primary" data-act="dupHand">Open the staff upload with this file</button>`));
    if(U.kind==="other")return page(tabs+top+card(`<div class="field"><label for="dup-ot">Name for these records</label><input id="dup-ot" data-set="dupTitle" value="${esc(tab("dupTitle",(U.file||"").replace(/\.\w+$/,"")))}"></div>
      <p class="sub">${sh.grid.length-U.hi-1} rows and ${head.length} columns are kept as they are. Admin and principal can search and download them in Old records.</p>
      ${previewTable(head,sh.grid.slice(U.hi+1,U.hi+9))}
      <div class="row" style="margin-top:10px"><button class="btn primary" data-act="dupKeep">Keep as old records</button></div>`));
    const rows=build(),ok=rows.filter(r=>!r.err.length),bad=rows.length-ok.length;
    const F=KINDS[U.kind].f;
    const mapUI=`<div class="dup-map">${F.map(([k,l,,need])=>`<div class="field"><label for="dup-m-${k}">${esc(l)}${need?" *":""}</label><select id="dup-m-${k}" data-chg="dupMap" data-k="${k}">${colOpts(U.map[k]!=null?U.map[k]:-1)}</select></div>`).join("")}
      ${U.kind==="payments"?`<div class="field"><label for="dup-term">Term, if not in the file</label><select id="dup-term" data-chg="dupTerm">${opts([["","Choose"],["T1","Term 1"],["T2","Term 2"],["T3","Term 3"]],U.term||"")}</select></div>`:""}</div>`;
    const cols={students:["Row","Name","Class","Parent","Phone","Date of birth","Old adm. no."],payments:["Row","Student","Receipt","Term","Date","Amount"],books:["Row","Accession","Title","Author","Copies"]}[U.kind];
    const cells=r=>({students:[r.v.name,r.v.cls,r.v.father||r.v.mother,r.v.phone,r.v.dob||r.v.dobRaw,r.v.adm],payments:[r.v.sname,r.v.rc,r.v.term,r.v.date,inr(r.v.amount)],books:[r.v.acc,r.v.title,r.v.author,r.v.copies]}[U.kind]);
    const st=r=>r.err.length?pill(r.err.join(", "),"bad"):r.warn.length?pill(r.warn.join(", "),"warn"):pill("Ready","ok");
    return page(tabs+top+block("Match the columns",card(mapUI+`<p class="sub" style="margin-bottom:0">The ERP matched these by the column names. Change any that are wrong; * is needed.</p>`))+
      block(`${ok.length} ready${bad?" · "+bad+" will be skipped":""}`,
        mob(`<div class="ec-mlist">${rows.slice(0,150).map(r=>`<div class="ec-mrow"><div><b>${esc(String(cells(r)[0]||"—"))}</b><span>${cells(r).slice(1).filter(x=>x!=null&&x!=="").map(x=>esc(String(x))).join(" · ")}</span></div>${st(r)}</div>`).join("")}</div>`)+
        desk(table([...cols,""],rows.slice(0,300).map(r=>`<tr${r.err.length?' style="opacity:.6"':""}><td class="num">${r.line}</td>${cells(r).map((x,i)=>`<td${i===0?"":' class="wrap"'}>${i===0?"<b>":""}${esc(String(x==null?"":x))}${i===0?"</b>":""}</td>`).join("")}<td>${st(r)}</td></tr>`),760))+
        (rows.length>300?`<p class="sub">Showing the first 300 of ${rows.length} rows; all ${ok.length} ready rows are brought in.</p>`:""))+
      `<div class="row dup-go"><button class="btn primary" data-act="dupGo"${ok.length?"":" disabled"}>Bring in ${ok.length} ${U.kind==="students"?"student"+(ok.length===1?"":"s"):U.kind==="payments"?"receipt"+(ok.length===1?"":"s"):"book"+(ok.length===1?"":"s")}</button>${bad?`<button class="btn" data-act="dupBadCsv">Download the ${bad} skipped rows</button>`:""}</div>`+
      (U.kind==="students"?note("New students","Each gets a new admission number and parent and student logins (demo password parent123 / student123), an empty marks sheet and this year's fee bills. The old admission number is kept with the student. Photos and documents are added later in Reception.","blue"):
       U.kind==="payments"?note("Fee receipts","Only this year's payments (Term 1 to 3). They are marked as brought in from the old software and count towards each student's dues. The accountant sees them like any other receipt. Older years can be kept as old records.","amber"):""));
  }};
function previewTable(head,rows){return `<div class="tablewrap"><table class="tbl"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${head.map((h,j)=>`<td>${esc(String(r[j]==null?"":r[j]))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;}
let FILE=null;
ACT.dupFile=async(d,el)=>{const f=el.files&&el.files[0];if(!f)return;if(f.size>5e6){toast("The file is too big (over 5 MB)");return;}
  FILE=f;const U=S.ui.dup={busy:f.name};render(true);
  try{const sheets=(await window.vvReadSheets(f)).filter(s=>s.grid&&s.grid.length);
    if(!sheets.length)throw new Error("No rows were found in the file.");
    sheets.sort((a,b)=>b.grid.length-a.grid.length);
    U.sheets=sheets;U.si=0;U.file=f.name;setHead(headerRow(sheets[0].grid));}
  catch(e){U.err=e.message||"The file couldn't be read.";U.sheets=null;}
  U.busy="";render(true);};
function setHead(hi){const U=DUP();U.hi=hi;const head=(U.sheets[U.si].grid[hi]||[]).map(x=>String(x==null?"":x));U.guess=guessKind(head);U.kind=U.guess;U.map=mapFor(U.kind,head);S.ui.dupTitle=(U.file||"").replace(/\.\w+$/,"");}
ACT.dupSheet=(d,el)=>{const U=DUP();U.si=+el.value;setHead(headerRow(U.sheets[U.si].grid));render(true);};
ACT.dupHead=(d,el)=>{setHead(+el.value);render(true);};
ACT.dupKind=(d,el)=>{const U=DUP();U.kind=el.value;U.map=mapFor(U.kind,(U.sheets[U.si].grid[U.hi]||[]).map(x=>String(x==null?"":x)));render(true);};
ACT.dupMap=(d,el)=>{const U=DUP(),j=+el.value;Object.keys(U.map).forEach(k=>{if(U.map[k]===j&&j>=0)delete U.map[k];});if(j>=0)U.map[d.k]=j;else delete U.map[d.k];render(true);};
ACT.dupTerm=(d,el)=>{DUP().term=el.value;render(true);};
ACT.dupReset=()=>{S.ui.dup={};FILE=null;render(true);};
ACT.dupGoTo=d=>{S.ui.dup={};go(d.p);};
ACT.dupHand=()=>{const U=DUP();if(!FILE)return;const f=FILE;
  if(U.kind==="syllabus"){if(!ADM()){toast("Syllabus files are brought in by the admin.");return;}window.vvSylFile(f);}
  else if(U.kind==="staff"){ACT.spImport();setTimeout(()=>ACT.spImpFile({},{files:[f]}),50);}
  else{S.ui.satab="upload";go("adatt");setTimeout(()=>ACT.spAttFile({},{files:[f]}),50);}
  S.ui.dup={};FILE=null;};
ACT.dupBadCsv=()=>{const rows=build().filter(r=>r.err.length),U=DUP(),g=U.sheets[U.si].grid;
  csvDownload("skipped-rows.csv",["Row","Problem",...(g[U.hi]||[]).map(String)],rows.map(r=>[r.line,r.err.join("; "),...(g[r.line-1]||[])]));};
ACT.dupGo=()=>{if(!UPL())return;if(roleKey()==="hr"&&!["students"].includes(DUP().kind)){toast("HR brings in students, staff and attendance. The admin brings in this kind of file.");return;}const U=DUP(),rows=build().filter(r=>!r.err.length);if(!rows.length)return;
  if(U.kind==="students"){
    const made=rows.map(r=>{const st=window.vvNewStudent(r.v);if(r.v.hostel)st.hostel=true;if(r.v.adm)st.oldAdm=r.v.adm;if(r.v.addr)st.addr=r.v.addr;st.src="old data";return st;});
    audit(`Data upload: brought in ${made.length} students from ${U.file} (${made[0].id} to ${made[made.length-1].id})`,"Staff only");
    U.done={t:`${made.length} students brought in`,d:`New admission numbers ${made[0].id} to ${made[made.length-1].id}. They are now in every class list, attendance register, marks sheet and fee list.`,go:null};
  }
  if(U.kind==="payments"){
    rows.forEach(r=>{const st=sById(r.v.sid);PAYMENTS.push({rc:r.v.rc,sid:st.id,fam:st.fam,term:r.v.term,amount:r.v.amount,date:r.v.date,mode:r.v.mode,src:"old data"});});
    const sumA=rows.reduce((a,r)=>a+r.v.amount,0);
    audit(`Data upload: brought in ${rows.length} old fee receipts from ${U.file} (${inr(sumA)})`,"Staff only");
    U.done={t:`${rows.length} fee receipts brought in`,d:`${inr(sumA)} in all. Each student's dues now count these payments.`,go:null};
  }
  if(U.kind==="books"){
    rows.forEach(r=>BOOKS.push({...r.v,src:"old data"}));
    audit(`Data upload: brought in ${rows.length} library books from ${U.file}`,"Staff only");
    U.done={t:`${rows.length} books brought in`,d:"They are in the library catalogue now.",go:null};
  }
  FILE=null;save();};
ACT.dupKeep=()=>{if(!ADM()){toast("Old records of other kinds are kept by the admin.");return;}const U=DUP(),g=U.sheets[U.si].grid,head=(g[U.hi]||[]).map(x=>String(x==null?"":x).trim()||"Column");
  const rows=g.slice(U.hi+1).filter(r=>r.some(c=>String(c==null?"":c).trim())).map(r=>head.map((h,j)=>String(r[j]==null?"":r[j]).slice(0,300)));
  if(rows.length>20000){toast("Too many rows to keep (over 20,000). Split the file.");return;}
  if(JSON.stringify(rows).length>2.5e6){toast("The file is too big to keep. Split it into smaller files.");return;}
  const n=OLDDATA.reduce((a,x)=>Math.max(a,+String(x.id).split("-")[1]||0),0)+1;
  const title=String(tab("dupTitle",U.file)||U.file).trim().slice(0,80)||U.file;
  OLDDATA.push({id:"OLD-"+n,title,file:U.file,cols:head,rows,at:new Date().toISOString(),by:S.user.n||"Admin"});
  audit(`Data upload: kept ${rows.length} rows from ${U.file} as old records "${title}"`,"Staff only");
  U.done={t:`Kept as old records: ${title}`,d:`${rows.length} rows. Find them under Old records.`,go:"adup",gl:"See old records"};S.ui.dupv="old";FILE=null;save();S.ui.dupv="new";};

/* old records: search and download */
function oldView(){
  if(!OLDDATA.length)return card(`<div class="empty">No old records yet. Upload a file and choose "Something else" to keep it here.</div>`);
  const id=OLDDATA.some(x=>x.id===S.ui.oldId)?S.ui.oldId:null;
  if(!id)return `<div class="ec-mlist old-list">${OLDDATA.slice().reverse().map(x=>`<button type="button" class="card old-item" data-act="oldOpen" data-id="${x.id}"><b>${esc(x.title)}</b><span class="sub">${x.rows.length} rows · ${x.cols.length} columns · ${esc(x.file)} · ${when(Date.parse(x.at))} by ${esc(x.by)}</span></button>`).join("")}</div>`;
  const x=OLDDATA.find(o=>o.id===id),qq=String(tab("oldQ","")).toLowerCase().trim();
  const hits=qq?x.rows.filter(r=>r.join(" ").toLowerCase().includes(qq)):x.rows;
  return `<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px"><button class="btn" data-act="oldBack">‹ All old records</button><div class="row"><button class="btn" data-act="oldCsv" data-id="${x.id}">Download (CSV)</button><button class="btn" data-act="oldDel" data-id="${x.id}">Delete</button></div></div>
    ${card(`<b style="font-size:16px">${esc(x.title)}</b><div class="sub">${x.rows.length} rows · from ${esc(x.file)} · ${when(Date.parse(x.at))}</div>
      <div class="field" style="margin-top:10px"><label for="ui-oldQ">Search</label><input id="ui-oldQ" type="search" data-set="oldQ" value="${esc(tab("oldQ",""))}" placeholder="Any name, number or word"></div>`)}
    <p class="sub">${qq?hits.length+" rows match":"First "+Math.min(200,hits.length)+" rows"}</p>${previewTable(x.cols,hits.slice(0,200))}`;
}
ACT.oldOpen=d=>{S.ui.oldId=d.id;S.ui.oldQ="";render(true);};
ACT.oldBack=()=>{S.ui.oldId=null;render(true);};
ACT.oldCsv=d=>{const x=OLDDATA.find(o=>o.id===d.id);if(x)csvDownload((x.title||"old-records").replace(/[^\w-]+/g,"-")+".csv",x.cols,x.rows);};
ACT.oldDel=d=>{const x=OLDDATA.find(o=>o.id===d.id);if(!x)return;openModal(()=>modalFrame("Delete these old records?",`<p><b>${esc(x.title)}</b> (${x.rows.length} rows) goes to Deleted items. You can put it back from there for ${+sysv().binDays||30} days.</p>`,
  {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="oldDelYes" data-id="${x.id}">Delete</button>`}));};
ACT.oldDelYes=d=>{const i=OLDDATA.findIndex(o=>o.id===d.id);if(i<0)return;const x=OLDDATA.splice(i,1)[0];closeModal();S.ui.oldId=null;audit(`Deleted old records "${x.title}"`,"Staff only");toast("Moved to Deleted items");save();};

/* ================= deleted items: a tab in Backups ================= */
const BIN={rows:[],loaded:false,loading:false,days:30,at:0};
async function binLoad(force){if(BIN.loading||(!force&&BIN.loaded&&Date.now()-BIN.at<8000))return;BIN.at=Date.now();BIN.loading=true;try{const r=await apiCall("GET","/api/admin/bin");BIN.rows=r.rows||[];BIN.days=r.days||30;BIN.loaded=true;BIN.err="";}catch(e){BIN.err=e.message;}BIN.loading=false;render(true);}
if(PAGES.adbak){const old=PAGES.adbak.view;PAGES.adbak.name="Backups and deleted items";
  PAGES.adbak.sub="Copies of all the data, and everything that was deleted in the last days, ready to put back.";
  PAGES.adbak.view=function(){
    const v=tab("bkv","bak");
    const tabs=`<div class="seg ad-seg">${[["bak","Backups"],["bin","Deleted items"]].map(([k,l])=>`<button class="segbtn${v===k?" on":""}" data-ui="bkv:${k}" aria-pressed="${v===k}">${l}${k==="bin"&&BIN.loaded&&BIN.rows.length?` <small>${BIN.rows.length}</small>`:""}</button>`).join("")}</div>`;
    const sv=sysv(),auto=note("Kept automatically",`${sv.autoBak!==false?"A backup is made every day by itself. ":""}Backups older than ${+sv.bakDays||30} days are deleted (the newest 3 always stay). Deleted items stay ${+sv.binDays||30} days. Change these in System settings.`,"blue");
    if(v!=="bin"){binLoad();return tabs+old.call(this)+auto;}
    binLoad();
    if(!BIN.loaded)return page(tabs+(BIN.err?note("Couldn't load deleted items",esc(BIN.err),"red"):card(`<div class="empty">Loading…</div>`)));
    const qq=String(tab("binQ","")).toLowerCase().trim(),area=tab("binA","all");
    const areas=[...new Set(BIN.rows.map(r=>r.area))].sort();
    const list=BIN.rows.filter(r=>(area==="all"||r.area===area)&&(!qq||(r.label+" "+r.name+" "+r.area).toLowerCase().includes(qq)));
    const left=r=>Math.max(0,Math.ceil((r.at+BIN.days*864e5-Date.now())/864e5));
    const acts=r=>`<div class="acts"><button class="btn sm primary" data-act="binBack" data-id="${r.id}">Put back</button><button class="btn sm" data-act="binForget" data-id="${r.id}">Delete now</button></div>`;
    return page(tabs+`<div class="ad-bar"><div class="field"><label for="ui-binQ">Search</label><input id="ui-binQ" type="search" data-set="binQ" value="${esc(tab("binQ",""))}" placeholder="Name, number or who deleted it"></div>
        <div class="field"><label for="ui-binA">Where</label><select id="ui-binA" data-set="binA">${opts([["all","Everywhere"],...areas.map(a=>[a,a])],area)}</select></div><div class="row ad-btns"><button class="btn" data-act="binRefresh">Refresh</button></div></div>
      ${list.length?mob(`<div class="ec-mlist">${list.slice(0,200).map(r=>`<div class="ec-mrow"><div><b>${esc(r.label)}</b><span>${esc(r.area)} · deleted ${when(r.at)} by ${esc(r.name||"—")}</span><span>${left(r)} day${left(r)===1?"":"s"} left</span></div>${acts(r)}</div>`).join("")}</div>`)+
        desk(table(["What","Where","Deleted","By","Kept for",""],list.slice(0,300).map(r=>`<tr><td class="wrap"><b>${esc(r.label)}</b></td><td>${esc(r.area)}</td><td class="nowrap">${when(r.at)}</td><td>${esc(r.name||"—")}</td><td>${pill(left(r)+" day"+(left(r)===1?"":"s"),left(r)<=3?"warn":"mute")}</td><td>${acts(r)}</td></tr>`),860))
        :card(`<div class="empty">${BIN.rows.length?"Nothing matches.":"Nothing has been deleted."}</div>`)}
      ${note("How it works",`Whatever anyone deletes in the ERP (a student, a receipt, a notice, a homework, a staff record, old records…) waits here for ${BIN.days} days. Put back returns it to where it was. After ${BIN.days} days it is removed for good.`,"blue")}`);
  };}
ACT.binRefresh=()=>binLoad(true);
ACT.binBack=async d=>{try{const r=await apiCall("POST","/api/admin/bin/restore",{id:+d.id});if(r.data)applyRemote(r.data);toast("Put back");BIN.loaded=false;binLoad(true);render(true);}catch(e){toast(e.message);}};
ACT.binForget=d=>{const r=BIN.rows.find(x=>x.id===+d.id);if(!r)return;openModal(()=>modalFrame("Delete for good?",`<p><b>${esc(r.label)}</b> can't be put back after this.</p>`,{actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="binForgetYes" data-id="${r.id}">Delete for good</button>`}));};
ACT.binForgetYes=async d=>{closeModal();try{await apiCall("POST","/api/admin/bin/forget",{id:+d.id});toast("Deleted for good");BIN.loaded=false;binLoad(true);}catch(e){toast(e.message);}};

/* ================= system settings ================= */
const MINS=[[5,"5 minutes"],[10,"10 minutes"],[15,"15 minutes"],[30,"30 minutes"],[60,"1 hour"],[120,"2 hours"],[240,"4 hours"],[480,"8 hours"],[720,"12 hours"],[1440,"24 hours"]];
const DAYS=[[7,"7 days"],[15,"15 days"],[30,"30 days"],[60,"60 days"],[90,"90 days"],[180,"180 days"]];
const sw=(act,k,on,label)=>`<label class="sys-sw"><input type="checkbox" role="switch" data-chg="${act}" data-k="${k}"${on?" checked":""} aria-label="${esc(label)}"><span aria-hidden="true"></span></label>`;
const selN=(k,list,v,label)=>`<select data-chg="sysNum" data-k="${k}" aria-label="${esc(label)}">${list.map(([n,l])=>`<option value="${n}"${+v===n?" selected":""}>${l}</option>`).join("")}${list.some(x=>x[0]===+v)?"":`<option value="${v}" selected>${v}</option>`}</select>`;
PAGES.adsys={name:"System settings",icon:"grid",mod:"core",title:"System settings",sub:"Switch parts of the ERP on or off for everyone, and set how logins and data are kept.",
  view(){
    if(!ADM())return page(note("Admin only","These settings are changed from the admin login.","red"));
    const v=sysv(),t=tab("syst","feat");
    const tabs=`<div class="seg ad-seg">${[["feat","Features"],["day","School day"],["login","Logins and sessions"],["data","Data and backups"]].map(([k,l])=>`<button class="segbtn${t===k?" on":""}" data-ui="syst:${k}" aria-pressed="${t===k}">${l}</button>`).join("")}</div>`;
    const offN=Object.keys(v.off||{}).filter(k=>v.off[k]&&FMAP[k]).length;
    const stamp=v.at?`<p class="sub">Last changed ${esc(v.at)} by ${esc(v.by)}.</p>`:"";
    if(t==="feat")return page(tabs+`<p class="sys-sum">${offN?`<b>${offN}</b> feature${offN>1?"s are":" is"} switched off.`:"Every feature is on."} A switched-off feature disappears from the menus of every login at once. Nothing is deleted; switch it on again to bring it back.</p>`+
      FEATURES.map(([g,list])=>block(g,`<div class="card sys-list">${list.map(([k,n,d,p])=>`<div class="sys-row${isOff(k)?" off":""}"><div class="grow"><b>${esc(n)}</b><small>${esc(d)}</small></div>${sw("sysFeat",k,!isOff(k),n)}</div>`).join("")}</div>`)).join("")+stamp);
    if(t==="day"){const cur=v.anFrom==null?"13:00":v.anFrom;const times=[["","Any time"],...["11:00","11:30","12:00","12:30","13:00","13:30","14:00","14:30","15:00"].map(x=>{const [h,m]=x.split(":").map(Number);return [x,(h%12||12)+":"+String(m).padStart(2,"0")+(h<12?" am":" pm")];})];
      return page(tabs+block("Attendance",`<div class="card sys-list">
        <div class="sys-row"><div class="grow"><b>Afternoon (AN) attendance opens at</b><small>Staff can't mark or change the AN register before this time. The automatic copy from the forenoon register still happens</small></div><select data-chg="sysTime" data-k="anFrom" aria-label="AN opens at">${times.map(([k,l])=>`<option value="${k}"${k===cur?" selected":""}>${l}</option>`).join("")}</select></div></div>`)+
      note("Who this applies to","Class teachers and teachers covering a class. The principal can always correct a register.","blue")+stamp);}
    if(t==="login")return page(tabs+block("Session timer",`<div class="card sys-list">
        <div class="sys-row"><div class="grow"><b>Staff are signed out after</b><small>of not using the ERP. Teachers, office, principal and admin</small></div>${selN("staffMins",MINS,v.staffMins||60,"Staff session")}</div>
        <div class="sys-row"><div class="grow"><b>Parents and students are signed out after</b><small>of not using the app</small></div>${selN("famMins",MINS,v.famMins||60,"Family session")}</div>
        <div class="sys-row"><div class="grow"><b>Warn before signing out</b><small>A message with a Stay signed in button</small></div>${selN("warnMins",[[0,"No warning"],[1,"1 minute before"],[2,"2 minutes before"],[5,"5 minutes before"]],v.warnMins==null?1:v.warnMins,"Warning")}</div></div>`)+
      block("Who can log in",`<div class="card sys-list">
        <div class="sys-row"><div class="grow"><b>Parent logins</b><small>Parents use the app with the admission number</small></div>${sw("sysFlag","parentLogin",v.parentLogin!==false,"Parent logins")}</div>
        <div class="sys-row"><div class="grow"><b>Student logins</b><small>Students of higher classes</small></div>${sw("sysFlag","studentLogin",v.studentLogin!==false,"Student logins")}</div>
        <div class="sys-row${v.maint?" warn":""}"><div class="grow"><b>Maintenance mode</b><small>Only the admin, principal and director can use the ERP. Everyone else is signed out, the login page shows only your message, and every phone with the app gets a notification</small></div>${sw("sysFlag","maint",!!v.maint,"Maintenance mode")}</div>
        ${`<div class="sys-row"><div class="field grow"><label for="sys-mm">Maintenance message${v.maint?"":" (write it before you switch on)"}</label><input id="sys-mm" data-chg="sysText" data-k="maintMsg" value="${esc(v.maintMsg||"")}" placeholder="The ERP is closed for maintenance for a short while. Please try again later." maxlength="200"></div></div>`}</div>`)+
      note("Safe by default","A locked login, a reset password and Sign out everywhere are in Logins and security.","blue")+stamp);
    return page(tabs+block("Kept for you",`<div class="card sys-list">
        <div class="sys-row"><div class="grow"><b>Deleted items are kept for</b><small>Then removed for good. See Backups → Deleted items</small></div>${selN("binDays",DAYS,v.binDays||30,"Deleted items")}</div>
        <div class="sys-row"><div class="grow"><b>Make a backup every day by itself</b><small>A full copy of the data in the backups folder</small></div>${sw("sysFlag","autoBak",v.autoBak!==false,"Daily backup")}</div>
        <div class="sys-row"><div class="grow"><b>Delete backups older than</b><small>The newest 3 backups are always kept</small></div>${selN("bakDays",DAYS,v.bakDays||30,"Backup days")}</div></div>`)+
      `<div class="row"><button class="btn" data-act="sysGo" data-p="adbak">Open Backups and deleted items</button><button class="btn" data-act="sysGo" data-p="adup">Open Data upload</button></div>`+stamp);
  }};
function changed(what){SYS.by=S.user.n||"Admin";SYS.at=new Date().toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});audit("System settings: "+what,"Staff only");toast(what);save();}
ACT.sysFeat=(d,el)=>{if(!ADM())return;SYS.off=SYS.off||{};if(el.checked)delete SYS.off[d.k];else SYS.off[d.k]=true;changed(FMAP[d.k][1]+(el.checked?" switched on":" switched off for everyone"));};
ACT.sysFlag=(d,el)=>{if(!ADM())return;SYS[d.k]=el.checked;const n={parentLogin:"Parent logins",studentLogin:"Student logins",maint:"Maintenance mode",autoBak:"Daily backup"}[d.k]||d.k;changed(n+(el.checked?" on":" off"));};
ACT.sysNum=(d,el)=>{if(!ADM())return;SYS[d.k]=+el.value;const n={staffMins:"Staff session timer",famMins:"Parent and student session timer",warnMins:"Sign-out warning",binDays:"Deleted items kept",bakDays:"Backups kept"}[d.k]||d.k;changed(n+": "+el.selectedOptions[0].text);};
ACT.sysTime=(d,el)=>{if(!ADM())return;SYS[d.k]=el.value;changed("AN attendance opens at: "+el.selectedOptions[0].text);};
ACT.sysText=(d,el)=>{if(!ADM())return;SYS[d.k]=String(el.value||"").slice(0,200);changed("Maintenance message saved");};
ACT.sysGo=d=>go(d.p);
})();
