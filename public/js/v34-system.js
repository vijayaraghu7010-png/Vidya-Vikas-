/* v34 · Admin portal, part 3
   Data upload     : any Excel / CSV / PDF from the old software. The ERP works out what is in it (students, staff,
                     staff attendance, fee receipts, library books) and puts it in the right place. Anything else is kept
                     as "old records" that can be searched and downloaded.
   Deleted items   : everything removed anywhere in the ERP waits in the bin for 30 days (set in System settings) and can be put back.
   System settings : switch features on or off for everyone, the session timer, family logins, maintenance, clean-up days. */
(function(){
const ADM=()=>S.role==="office"&&S.okey==="admin";
/* v59: HR uses the same data upload (students, staff, attendance); the admin keeps the system settings */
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
["pointerdown","keydown","wheel","touchstart","scroll"].forEach(ev=>document.addEventListener(ev,e=>{lastUse=Date.now();const w=document.getElementById("vv-idle");if(w&&!(e.target&&e.target.closest&&e.target.closest("#vv-idle")))w.remove();},{passive:true,capture:true}));
function idleMins(){const v=sysv(),m=S.role==="student"?v.famMins:v.staffMins;if(m===0||m==="0")return Infinity;/* Never (stay signed in) */return Math.max(5,+m||60);}
setInterval(()=>{
  if(!S.role)return;
  const left=idleMins()*60e3-(Date.now()-lastUse),warn=(+sysv().warnMins||0)*60e3;
  if(left<=0){lastUse=Date.now();try{sessionStorage.setItem("vv-why","idle");}catch(e){}if(typeof ACT.logout==="function")ACT.logout();return;}
  if(warn&&left<=warn&&typeof window.vvIdleScreen==="function"){window.vvIdleScreen(left,warn);return;}/* v121 full-page screen */
  if(warn&&left<=warn){let w=document.getElementById("vv-idle");
    if(!w){w=document.createElement("div");w.id="vv-idle";w.className="sys-idle";w.setAttribute("role","alertdialog");document.body.appendChild(w);}
    w.innerHTML=`<b>Still there?</b><span>For safety you will be signed out in ${Math.ceil(left/1000)} seconds.</span><button class="btn primary" type="button" onclick="this.parentNode.remove()">Stay signed in</button>`;}
},1000);
window.vvIdleTouch=()=>{lastUse=Date.now();};

/* ================= data upload ================= */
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
const hm=(re,h)=>re.test(nrm(h))||re.test(nrm(h).replace(/ /g,""));
const ROMAN={i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10,xi:11,xii:12};
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const pad=n=>String(n).padStart(2,"0");
const termOf=v=>{const t=nrm(v);const m=/(\d)/.exec(t);if(/^t ?[123]$|term ?[123]|install?ment ?[123]|^[123]$/.test(t)&&m)return "T"+m[1];if(/first|1st/.test(t))return "T1";if(/second|2nd/.test(t))return "T2";if(/third|3rd/.test(t))return "T3";return "";};
const PHONE=/^\+?[\d\s-]{10,15}$/;

/* build the rows to bring in, with what is wrong in each */
function previewTable(head,rows){return `<div class="tablewrap"><table class="tbl"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${head.map((h,j)=>`<td>${esc(String(r[j]==null?"":r[j]))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;}
let FILE=null;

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
const MINS=[[0,"Never (stay signed in)"],[5,"5 minutes"],[10,"10 minutes"],[15,"15 minutes"],[30,"30 minutes"],[60,"1 hour"],[120,"2 hours"],[240,"4 hours"],[480,"8 hours"],[720,"12 hours"],[1440,"24 hours"]];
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
        <div class="sys-row"><div class="grow"><b>Staff are signed out after</b><small>of not using the ERP. Teachers, office, principal and admin</small></div>${selN("staffMins",MINS,v.staffMins==null?60:v.staffMins,"Staff session")}</div>
        <div class="sys-row"><div class="grow"><b>Parents and students are signed out after</b><small>of not using the app</small></div>${selN("famMins",MINS,v.famMins==null?60:v.famMins,"Family session")}</div>
        <div class="sys-row"><div class="grow"><b>Warn before signing out</b><small>A message with a Stay signed in button</small></div>${selN("warnMins",[[0,"No warning"],[1,"1 minute before"],[2,"2 minutes before"],[5,"5 minutes before"]],v.warnMins==null?1:v.warnMins,"Warning")}</div></div>`)+
      block("Who can log in",`<div class="card sys-list">
        <div class="sys-row"><div class="grow"><b>Parent logins</b><small>Parents use the app with the admission number</small></div>${sw("sysFlag","parentLogin",v.parentLogin!==false,"Parent logins")}</div>
        <div class="sys-row"><div class="grow"><b>Student logins</b><small>Students of higher classes</small></div>${sw("sysFlag","studentLogin",v.studentLogin!==false,"Student logins")}</div>
        <div class="sys-row${v.maint?" warn":""}"><div class="grow"><b>Maintenance mode</b><small>Only the admin can use the ERP. Everyone else, the principal and director too, is signed out, the login page shows only your message, and every phone with the app gets a notification</small></div>${sw("sysFlag","maint",!!v.maint,"Maintenance mode")}</div>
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
