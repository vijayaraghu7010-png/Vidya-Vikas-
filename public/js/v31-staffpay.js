/* v31 · Staff data upload, login emails, staff attendance and salary
   Admin   : upload the staff list (Excel / CSV / PDF), email each person their username and password,
             mark staff attendance every day (or upload a month sheet), work out the month's salary and send it to the accountant
   Accounts: check the pay list, add advances and deductions, release the salary slips
   Everyone on the staff: download their own salary slip
   The salary formula is in payroll.js (the same file runs on the server, which works every salary out again). */
(function(){
const ALL=()=>[...TEACHERS,...OFFICE,...WORKERS];
const byId=id=>ALL().find(s=>s.id===id);
const isT=s=>TEACHERS.includes(s),isO=s=>OFFICE.includes(s);
const KIND_T={driver:"Driver",attendant:"Bus attendant",ayah:"Ayah",gardener:"Gardener",cleaner:"Cleaner",watchman:"Watchman",cook:"Cook",helper:"Helper",other:"Support staff"};
const roleOf=s=>isT(s)?"Faculty":isO(s)?(s.okey==="principal"?"Principal":(OFFICE_ROLES[s.okey]||{t:"Office"}).t):(s.desig||KIND_T[s.kind]||"Support staff");
const groupOf=s=>isT(s)?"Faculty":isO(s)?"Office":"Support staff";
const deptOf=s=>payBase(s).dept||(isT(s)?(s.subs||[]).join(", "):roleOf(s));
const MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
const monName=ym=>{const [y,m]=String(ym).split("-").map(Number);return MON[m-1]+" "+y;};
const ymAdd=(ym,n)=>{let [y,m]=ym.split("-").map(Number);m+=n;while(m<1){m+=12;y--;}while(m>12){m-=12;y++;}return y+"-"+String(m).padStart(2,"0");};
const THIS_YM=todayISO.slice(0,7),LAST_YM=ymAdd(THIS_YM,-1);
const months=(n=6)=>Array.from({length:n},(_,i)=>ymAdd(THIS_YM,-i));
const stampNow=()=>{const d=new Date();return d.getDate()+" "+MONTHS[d.getMonth()]+" "+now();};
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const page=h=>`<div class="ec-page ad-page sp-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const rk=()=>roleKey();
const n0=v=>{const x=Math.round(+String(v==null?"":v).replace(/[₹,\s]/g,""));return isFinite(x)&&x>0?x:0;};
const money=v=>v?Number(v).toLocaleString("en-IN"):"—";
/* wait until every change made here is saved on the server */
async function flushNow(){for(let i=0;i<40;i++){await syncFlush();if(!SYNC.busy&&!dirtyNames().length)return true;await new Promise(r=>setTimeout(r,150));}return false;}
window.vvFlushNow=flushNow;

/* ---------- menus ---------- */
OFFICE_ROLES.admin.menu=[["Admin",["addash","adup","adstaff","adallot","adsec","history","adbak","adsys"]]];
OFFICE_ROLES.accounts.menu=[["Accounts",["fees","adpay","accsal","transacc","mess","approvals","reports"]]];
OFFICE_ROLES.hr.menu=[["HR",["staff","adatt"]]];
MENUS.principal.forEach(g=>{if(g[0]==="Accounts"&&!g[1].includes("accsal"))g[1].splice(1,0,"accsal");});
MENUS.director.forEach(g=>{if(g[0]==="Accounts"&&!g[1].includes("accsal"))g[1].splice(1,0,"accsal");});
{const old=menu;menu=function(){const m=old();if(["teacher","office","principal"].includes(S.role)&&PAGES.myslip)m.push(["Me",["myslip"]]);return m;};}
/* the old payroll tab and the teacher's payslip use the school's formula too */
payOf=function(s){const r=payCalc({...payBase(s),lop:0,days:30});return {basic:r.basic,hra:r.hra,da:r.da,gross:r.gross,pf:r.epfAmt,esi:r.esiAmt,pt:0,tds:0,net:r.net};};
{const old=PAGES.staff.view;PAGES.staff.view=function(){return old.call(this).replace(/HRA 20% and DA 12% of basic\.[^<]*/,"Con. pay is split Basic 50%, DA 20%, HRA 30%. EPF 12% of Basic + DA (wage up to ₹25,000). ESI 0.75% of gross for staff on ESI earning ₹21,000 or less. The month's salary, with loss of pay from attendance, is in Salary.");};}

/* =====================================================================
   1 · staff data upload (Excel, CSV or PDF)
   ===================================================================== */
const nrm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const HEAD=[
  ["sno",/^(s ?no|sl ?no|sr ?no|serial( no)?)$/],["eno",/^(e ?no|emp ?no|emp ?id|employee ?(no|id|code|number)|staff ?(id|no|code)|emp ?code|id|code)$/],
  ["name",/name/],["desig",/desig|post|role|position|category|^type$|staff type/],["dept",/dept|department/],["subs",/subject/],
  ["phone",/phone|mobile|contact|cell/],["email",/mail/],["qual",/qualif/],["joined",/join|doj|appoint/],
  ["fixed",/fixed/],["cash",/cash/],["con",/^con( pay)?$|consolidat|monthly pay|^salary|^pay$/],["gross",/^gross/],["basic",/^basic/],["da",/^da$/],["hra",/^hra$/],
  ["pfno",/pf ?no|epf ?no|uan/],["epf",/^e?pf$/],["esi",/^esi( no| number)?$/],["addr",/address/],["aadhaar",/aadh?aa?r/],["board",/board/],["exp",/experience|exp$/]
];
function mapHeader(row){const used=new Set(),map={};row.forEach((c,i)=>{const t=nrm(c);if(!t)return;for(const [k,re] of HEAD){if(used.has(k))continue;if(re.test(t)){map[k]=i;used.add(k);break;}}});return map;}
function findHeader(grid){for(let i=0;i<Math.min(grid.length,20);i++){const m=mapHeader(grid[i]);if("name" in m&&Object.keys(m).length>=2)return i;}return -1;}
const SUBJ_KEYS=[[/tamil/,"Tamil"],[/english/,"English"],[/hindi/,"Hindi"],[/\bmaths?\b|mathematics/,"Mathematics"],[/physics/,"Physics"],[/chem/,"Chemistry"],[/\bbio/,"Biology"],[/social|\bsst\b|history|geography/,"Social Science"],[/computer|\bcs\b/,"Computer Sc."],[/\bevs\b|environment/,"EVS"],[/\bpet\b|p e t|physical|\bpt\b|sports/,"Physical Education"],[/science/,"Science"],[/numbers/,"Numbers"],[/art|craft/,"Art & Craft"]];
const ALL_SUBS=()=>[...new Set([...Object.values(SUBJECTS).flat(),"Physical Education"])];
function guessSubs(text){const t=nrm(text),have=new Set(ALL_SUBS()),out=[];SUBJ_KEYS.forEach(([re,s])=>{if(re.test(t)&&have.has(s)&&!out.includes(s))out.push(s);});if(out.includes("Physics")||out.includes("Chemistry"))return out.filter(x=>x!=="Science");return out;}
/* what kind of staff a row is: "teacher", "office:<role>" or "worker:<kind>" */
/* 9876501601 / 919876501601 → +91 98765 01601 (anything else is kept as written) */
function fmtPhone(v){const raw=String(v==null?"":v).trim(),d=raw.replace(/[^\d]/g,"");if(/^\d{10}$/.test(d))return "+91 "+d.slice(0,5)+" "+d.slice(5);if(/^91\d{10}$/.test(d))return "+91 "+d.slice(2,7)+" "+d.slice(7);return raw;}
function guessType(desig,dept,subs){
  const t=nrm(desig+" "+dept);
  if(/warden|hostel/.test(t))return "office:warden";
  if(/driver/.test(t))return "worker:driver";
  if(/bus attend|conductor|attendant/.test(t))return "worker:attendant";
  if(/\bay?ah\b|aaya|\baya\b/.test(t))return "worker:ayah";
  if(/garden|gardner/.test(t))return "worker:gardener";
  if(/clean|sweep|housekeep|scaveng|sanitar/.test(t))return "worker:cleaner";
  if(/watch ?man|night guard/.test(t))return "worker:watchman";
  if(/cook|kitchen/.test(t))return "worker:cook";
  if(/peon|helper|attender|office assistant/.test(t))return "worker:helper";
  if(/teacher|\btgt\b|\bpgt\b|\bprt\b|faculty|lecturer|head ?(master|mistress)|primary|nursery|\bkg\b|\bpet\b|p e t|physical/.test(t)||guessSubs(t+" "+subs).length)return "teacher";
  if(/account|cashier|bursar/.test(t))return "office:accounts";
  if(/admission|front office|reception|clerk/.test(t))return "office:front";
  if(/librar/.test(t))return "worker:other";
  if(/transport/.test(t))return "office:transport";
  if(/nurse|counsel/.test(t))return "worker:other";
  if(/store/.test(t))return "office:stores";
  if(/exam/.test(t))return "office:exam";
  if(/security|gate/.test(t))return "office:gate";
  if(/\bhr\b|human resource|office admin/.test(t))return "office:hr";
  return "";
}
const TYPE_OPTS=()=>[["","Choose…"],["teacher","Faculty (teacher)"],...Object.entries(OFFICE_ROLES).filter(([k])=>!["admin"].includes(k)).map(([k,v])=>["office:"+k,"Office · "+v.t]),...Object.entries(KIND_T).map(([k,v])=>["worker:"+k,"Support · "+v])];
const typeLabel=t=>(TYPE_OPTS().find(x=>x[0]===t)||["","—"])[1];
const yes=v=>{const t=nrm(v);if(!t)return null;if(/^(no|n|nil|na|0|false)$/.test(t))return false;return true;};
function payFrom(r){
  let con=n0(r.con);
  if(!con&&n0(r.fixed))con=Math.max(0,n0(r.fixed)-n0(r.cash));
  if(!con&&n0(r.gross))con=n0(r.gross);
  if(!con&&n0(r.basic))con=n0(r.da)||n0(r.hra)?n0(r.basic)+n0(r.da)+n0(r.hra):n0(r.basic);
  const esiV=r.esi,epfV=r.epf;
  return {con,cash:n0(r.cash),epf:epfV===undefined||epfV===""?true:(n0(epfV)>0||yes(epfV)===true),esi:esiV===undefined||esiV===""?con<=PAY_RULES.esiLimit:(n0(esiV)>0||yes(esiV)===true||/^[a-z0-9]{6,}$/i.test(String(esiV).trim())),other:PAY_RULES.other,pfNo:String(r.pfno||"").trim(),esiNo:/^\d{6,}$/.test(String(esiV||"").trim())?String(esiV).trim():"",dept:String(r.dept||"").trim().toUpperCase()};
}
const PHONE_RE=/^\+?[\d\s-]{10,15}$/,MAIL_RE=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function parseStaff(grid){
  const hi=findHeader(grid);if(hi<0)return {err:"Couldn't find the heading row. The first row should have column names such as Name, Designation, Phone, Email, Con. Pay."};
  const map=mapHeader(grid[hi]),cell=(row,k)=>k in map?String(row[map[k]]??"").trim():undefined;
  const taken=new Set(ALL().map(s=>s.id)),rows=[];
  grid.slice(hi+1).forEach(row=>{
    const r={};Object.keys(map).forEach(k=>{r[k]=cell(row,k);});
    const name=String(r.name||"").replace(/\s+/g," ").trim();
    if(!name||/^(total|tot|grand total)\b/i.test(name)||!/[a-z]/i.test(name))return;
    const subs=guessSubs([r.subs,r.dept,r.desig].join(" "));
    const type=guessType(r.desig||"",r.dept||"",r.subs||"");
    const eno=String(r.eno||"").trim().replace(/^emp-?/i,"");
    const pay=payFrom(r);
    const ex=ALL().find(s=>(eno&&(s.eno===eno||s.id==="EMP-"+eno.padStart(3,"0")))||nrm(s.n)===nrm(name));
    const o={n:name,eno,type,subs,desig:String(r.desig||"").trim(),phone:fmtPhone(r.phone),email:String(r.email||"").trim().toLowerCase(),qual:String(r.qual||"").trim(),joined:String(r.joined||"").trim(),addr:String(r.addr||"").trim(),aadhaar:String(r.aadhaar||"").trim(),exp:n0(r.exp),board:/cbse/i.test(r.board||"")?"CBSE":/state|matric|samacheer/i.test(r.board||"")?"Matric":"",pay,ex:ex?ex.id:null};
    o.warn=[];o.err=[];
    if(o.email&&!MAIL_RE.test(o.email))o.err.push("email doesn't look right");
    if(o.phone&&!PHONE_RE.test(o.phone))o.warn.push("check phone");
    if(!o.ex&&!o.type)o.err.push("choose the type");
    if(!o.ex&&!pay.con)o.warn.push("no pay");
    if(!o.ex&&o.type==="teacher"&&!subs.length)o.warn.push("subjects to be set");
    if(!o.email&&!o.ex&&!o.type.startsWith("worker"))o.warn.push("no email, login can't be mailed");
    rows.push(o);
  });
  if(!rows.length)return {err:"No staff rows were found under the heading row."};
  return {rows,cols:Object.keys(map)};
}
function freeId(eno,taken){
  if(/^\d{1,5}$/.test(eno)){const id="EMP-"+eno.padStart(3,"0");if(!taken.has(id)){taken.add(id);return id;}}
  const nums=[...taken].map(x=>+String(x).split("-")[1]||0).filter(n=>n<1000);let n=Math.max(300,...nums);let id;do{id="EMP-"+String(++n).padStart(3,"0");}while(taken.has(id));taken.add(id);return id;
}
const SIMP=()=>S.ui.simp||(S.ui.simp={});
ACT.spImport=()=>{S.ui.simp={};if(S.page!=="adstaff"&&roleKey()==="admin")go("adstaff");openModal(importModal,{wide:true});};
function importModal(){
  const P=SIMP();
  if(!P.rows)return modalFrame("Upload staff data",`<p>Choose the staff list as an <b>Excel</b> (.xlsx, .xls), <b>CSV</b> or <b>PDF</b> file. One row per person with column names in the first row.</p>
    <div class="sp-cols"><b>Columns it understands</b><span>Name · Emp No · Designation · Dept · Subjects · Phone · Email · Qualification · Joined · Con. Pay (or Salary) · Cash Pay · PF No · ESI · Address · Aadhaar</span></div>
    <label class="btn primary sp-file">${svg("clip")} Choose file<input type="file" class="vh" accept=".xlsx,.xls,.csv,.ods,.pdf" data-chg="spImpFile"></label>
    ${P.busy?`<p class="sub">Reading ${esc(P.busy)}…</p>`:""}${P.err?note("Couldn't read the file",esc(P.err),"red"):""}
    <p class="sub">Teachers, office staff and support staff (drivers, ayahs, gardeners…) can be in the same sheet; the type is guessed from the designation and you can change it before saving. <a href="#" data-act="spSample">Download a sample sheet</a></p>`,{sub:"Nothing is saved until you check the rows and press Add"});
  const ok=P.rows.filter(r=>!r.err.length&&!r.ex),dup=P.rows.filter(r=>r.ex),bad=P.rows.filter(r=>r.err.length&&!r.ex);
  return modalFrame("Check the staff rows",`<p class="sub">${esc(P.file)} · ${P.rows.length} rows · <b>${ok.length} new</b>${dup.length?" · "+dup.length+" already on the staff list (only missing phone or email is filled in)":""}${bad.length?" · <span style='color:var(--red)'>"+bad.length+" need a fix</span>":""}</p>
    ${table(["Name","Type","ID","Dept / subjects","Phone","Email","#Con. pay","#Cash","Check"],P.rows.map((r,i)=>`<tr><td><b>${esc(r.n)}</b>${r.eno?`<div class="sub">E.No ${esc(r.eno)}</div>`:""}</td>
      <td>${r.ex?`<span class="sub">${esc(roleOf(byId(r.ex)))}</span>`:`<select aria-label="Type for ${esc(r.n)}" data-chg="spImpType" data-i="${i}">${opts(TYPE_OPTS(),r.type)}</select>`}</td>
      <td class="mono">${r.ex?esc(r.ex):r.eno?"EMP-"+esc(r.eno.padStart(3,"0")):"auto"}</td><td class="wrap sub">${esc([r.pay.dept,r.subs.join(", ")].filter(Boolean).join(" · ")||r.desig||"—")}</td>
      <td class="nowrap">${esc(r.phone||"—")}</td><td>${esc(r.email||"—")}</td><td class="num">${money(r.pay.con)}</td><td class="num">${money(r.pay.cash)}</td>
      <td>${r.ex?pill("On the list","mute"):r.err.length?pill(r.err.join(", "),"bad"):r.warn.length?pill(r.warn.join(", "),"warn"):pill("Ready","ok")}</td></tr>`),980)}
    ${note("After saving","Everyone appears at once in staff lists, subject allotment, attendance and salary. Then you can email each new person their username and password.","blue")}`,
    {actions:`<button class="btn" data-act="spImpBack">Choose another file</button><button class="btn primary" data-act="spImpGo"${ok.length?"":" disabled"}>Add ${ok.length} staff</button>`});
}
ACT.spImpFile=async(d,el)=>{const f=el.files&&el.files[0];if(!f)return;const P=SIMP();P.busy=f.name;P.err="";render(true);
  try{const sheets=await window.vvReadSheets(f);let best=null;for(const sh of sheets){const r=parseStaff(sh.grid);if(r.rows&&(!best||r.rows.length>best.rows.length))best=r;else if(!best&&r.err)P.err=r.err;}
    if(best){P.rows=best.rows;P.file=f.name;P.err="";}}
  catch(e){P.err=e.message||"The file couldn't be read.";}
  P.busy="";render(true);};
ACT.spImpType=(d,el)=>{const r=SIMP().rows[+d.i];r.type=el.value;r.err=r.err.filter(x=>x!=="choose the type");if(!r.type)r.err.push("choose the type");render(true);};
ACT.spImpBack=()=>{S.ui.simp={};render(true);};
ACT.spSample=()=>csvDownload("staff-upload-sample.csv",["Emp No","Name","Designation","Dept","Subjects","Phone","Email","Qualification","Joined","Con. Pay","Cash Pay","PF No","ESI","Address"],
  [["1507","Thulasi K","Teacher","MATHS","Mathematics","+91 98450 11507","thulasi@example.com","M.Sc, B.Ed","Jun 2015","32000","3000","10395","No","Main Road"],
   ["1833","Anbumani S","Ayah","CLEANING","","+91 98450 11833","","","Jun 2020","9000","0","","Yes",""],
   ["2301","Kumar R","Driver","TRANSPORT","","+91 98450 12301","","","Jan 2024","16000","0","","Yes",""],
   ["2302","Meena P","Accountant","OFFICE","","+91 98450 12302","meena@example.com","M.Com","Feb 2024","24000","0","","No",""]]);
ACT.spImpGo=async()=>{
  const P=SIMP(),taken=new Set(ALL().map(s=>s.id)),added=[];let filled=0;
  P.rows.forEach(r=>{
    if(r.ex){const s=byId(r.ex);if(!s)return;["phone","email","qual","addr"].forEach(k=>{if(r[k]&&!String(s[k]||"").trim()){s[k]=r[k];filled++;}});return;}
    if(r.err.length||!r.type)return;
    const id=freeId(r.eno,taken),pay=r.pay;
    const base={id,eno:r.eno||"",n:r.n,phone:r.phone,email:r.email,joined:r.joined||"—",addr:r.addr,pay};
    if(r.type==="teacher"){const t={...base,subs:r.subs,ct:null,exp:r.exp||0,qual:r.qual||"—",tet:"—",tetTill:"—",basic:pay.con,police:"Pending",train:0,kind:"teacher",sec:[],duties:{tt:false,et:false,obs:false},emName:"",emPhone:"",board:r.board||"both"};TEACHERS.push(t);added.push(t);}
    else if(r.type.startsWith("office:")){const o={...base,okey:r.type.split(":")[1],qual:r.qual||"—",basic:pay.con,police:"Pending",kind:"office"};OFFICE.push(o);added.push(o);}
    else{const k=r.type.split(":")[1];const w={...base,kind:k,desig:r.desig||KIND_T[k]};WORKERS.push(w);added.push(w);}
    LEAVE_BAL[id]={CL:12,SL:12,EL:0};
  });
  if(!added.length&&!filled){toast("Nothing to add");return;}
  audit(`Uploaded staff data from ${P.file}: ${added.length} added${filled?", "+filled+" details filled in":""}`,"Staff only");
  deriveAll();render(true);
  const okSave=await flushNow();
  const rej=!okSave||added.some(a=>!byId(a.id));
  const logins=added.filter(a=>!WORKERS.includes(a));
  S.ui.simp={done:added.map(a=>a.id),file:P.file};
  openModal(()=>modalFrame(rej?"Some rows were not saved":"Staff added",`<p><b>${added.length}</b> staff added from ${esc(P.file)}${filled?` · ${filled} missing details filled in for staff already on the list`:""}.</p>
    ${table(["ID","Name","Type","Login"],added.map(a=>`<tr><td class="mono">${a.id}</td><td><b>${esc(a.n)}</b></td><td>${esc(roleOf(a))}</td><td class="sub">${WORKERS.includes(a)?"no login (support staff)":esc(a.email||"no email")}</td></tr>`),520)}
    ${rej?note("Check the list","The server didn't accept every row. Open Staff and roles to see who was added.","red"):""}`,
    {actions:`<button class="btn" data-act="closeModal">Done</button>${logins.length?`<button class="btn primary" data-act="spWelcome" data-ids="${esc(logins.map(a=>a.id).join(","))}">Email logins to ${logins.length} staff</button>`:""}`}));
};

/* ---------- send each staff member their username and password ---------- */
ACT.spWelcome=async d=>{
  const ids=String(d.ids||"").split(",").filter(Boolean);if(!ids.length)return;
  await flushNow();
  toast("Making logins…");
  try{const r=await apiCall("POST","/api/admin/welcome",{ids});if(r.data)applyRemote(r.data);
    const sent=r.rows.filter(x=>x.sent),not=r.rows.filter(x=>x.ok&&!x.sent);
    openModal(()=>modalFrame("Login details",`<p><b>${sent.length}</b> emailed${not.length?` · <b>${not.length}</b> not emailed`:""}.</p>
      ${!r.ready?note("The school's mail account is not set up","So no email could go out. Give each person the password below by hand, or set up the mail account in Email and send again.","amber"):""}
      ${table(["Staff","Login","Email","Result","Password"],r.rows.map(x=>`<tr><td><b>${esc(x.n||x.id)}</b><div class="sub mono">${esc(x.id)}</div></td><td class="sub wrap">${esc(x.login||"")}</td><td>${esc(x.email||"—")}</td><td>${x.sent?pill("Emailed","ok"):pill(x.why||"Not sent","warn")}</td><td class="mono"><b>${x.password?esc(x.password):""}</b></td></tr>`),760)}
      <p class="sub">Passwords are shown once and are not kept. Each person should change it after logging in.</p>`,{actions:`<button class="btn" data-act="print">Print</button><button class="btn primary" data-act="closeModal">Done</button>`}),{wide:true});
    accLoadQuiet();
  }catch(e){toast(e.message);}
};
function accLoadQuiet(){try{if(typeof window.vvAccReload==="function")window.vvAccReload();}catch(e){}}
ACT.spWelcomePick=()=>{
  const list=[...TEACHERS,...OFFICE].filter(s=>!["admin"].includes(s.okey)).sort((a,b)=>a.n.localeCompare(b.n));
  S.ui.spw=S.ui.spw||{};
  openModal(()=>{const sel=S.ui.spw,n=Object.values(sel).filter(Boolean).length;
    return modalFrame("Email login details",`<p class="sub">Choose who gets a new password by email. Their old password stops working.</p>
      <div class="row"><button class="btn sm" data-act="spwAll">Everyone with an email</button><button class="btn sm" data-act="spwNone">Clear</button></div>
      <div class="sp-pick">${list.map(s=>`<label class="ec-opt"><input type="checkbox" data-chg="spwT" data-id="${s.id}"${sel[s.id]?" checked":""}${s.email?"":" disabled"}><span><b>${esc(s.n)}</b><small>${s.id} · ${esc(roleOf(s))} · ${esc(s.email||"no email")}</small></span></label>`).join("")}</div>`,
      {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="spWelcome" data-ids="${esc(Object.keys(sel).filter(k=>sel[k]).join(","))}"${n?"":" disabled"}>Send to ${n}</button>`});},{wide:true});};
ACT.spwT=(d,el)=>{S.ui.spw[d.id]=el.checked;render(true);};
ACT.spwAll=()=>{[...TEACHERS,...OFFICE].forEach(s=>{if(s.email&&s.okey!=="admin")S.ui.spw[s.id]=true;});render(true);};
ACT.spwNone=()=>{S.ui.spw={};render(true);};
/* buttons on the admin's staff page */
{const old=PAGES.adstaff.view;PAGES.adstaff.view=function(){
  let h=old.call(this);
  h=h.replace(`<button class="btn primary" data-act="adsNew">Add staff</button>`,`<button class="btn primary" data-act="adsNew">Add staff</button><button class="btn" data-act="spImport">${svg("clip")} Upload staff data</button><button class="btn" data-act="spWelcomePick">Email logins</button>`);
  const sup=WORKERS.slice().sort((a,b)=>a.n.localeCompare(b.n));
  return h+`<section class="block"><h2>Support staff <small>${sup.length} · drivers, attendants, ayahs, gardeners · no login, paid through Salary</small></h2>
    ${desk(table(["ID","Name","Work","Phone","#Con. pay",""],sup.map(w=>`<tr><td class="mono">${w.id}</td><td><b>${esc(w.n)}</b>${w.left?" "+pill("Left","mute"):""}</td><td>${esc(roleOf(w))}${w.route?` <span class="sub">· ${w.route}</span>`:""}</td><td class="nowrap">${esc(w.phone||"—")}</td><td class="num">${money(payBase(w).con)}</td><td><button class="btn sm" data-act="spWEdit" data-id="${w.id}">Edit</button></td></tr>`),700))}
    ${mob(`<div class="ec-mlist">${sup.map(w=>`<div class="ec-mrow"><div><b>${esc(w.n)}</b><span>${w.id} · ${esc(roleOf(w))}</span><span>${esc(w.phone||"—")} · ₹${money(payBase(w).con)}</span></div><button class="btn sm" data-act="spWEdit" data-id="${w.id}">Edit</button></div>`).join("")}</div>`)}
    <div class="row" style="margin-top:10px"><button class="btn" data-act="spWEdit" data-id="">Add support staff</button></div></section>`;
};}
/* add or edit one support staff member (admin, HR, principal; the transport head uses the Drivers page) */
function workerForm(w,kinds){
  const p=payBase(w||{});
  return `<form data-form="spWSave" class="formgrid"><input type="hidden" name="id" value="${esc(w?w.id:"")}">
    <div class="field"><label for="w-n">Full name</label><input id="w-n" name="n" required value="${esc(w?w.n:"")}"></div>
    <div class="field"><label for="w-k">Work</label><select id="w-k" name="kind">${opts(kinds.map(k=>[k,KIND_T[k]]),w?w.kind:kinds[0])}</select></div>
    <div class="field"><label for="w-ph">Phone</label><input id="w-ph" name="phone" inputmode="tel" value="${esc(w?w.phone:"")}"></div>
    <div class="field"><label for="w-e">E.No (school number)</label><input id="w-e" name="eno" value="${esc(w?w.eno||"":"")}"></div>
    <div class="field"><label for="w-j">Joined</label><input id="w-j" name="joined" value="${esc(w?w.joined:"")}" placeholder="e.g. Jun 2024"></div>
    ${kinds.includes("driver")?`<div class="field"><label for="w-l">Driving licence no.</label><input id="w-l" name="licence" value="${esc(w?w.licence||"":"")}"></div><div class="field"><label for="w-lt">Licence valid till</label><input id="w-lt" name="licTill" value="${esc(w?w.licTill||"":"")}" placeholder="e.g. 11 Sep 2028"></div>
      <div class="field"><label for="w-r">Vehicle</label><select id="w-r" name="route">${opts([["","Not given yet"],...ROUTES.map(r=>[r.id,r.id+" · "+r.bus])],w?w.route||"":"")}</select></div>`:""}
    <div class="field"${window.MONEY_OFF?" hidden":""}><label for="w-c">Con. pay a month (₹)</label><input id="w-c" name="con" type="number" min="0" step="50" value="${p.con||(window.MONEY_OFF?0:"")}"${window.MONEY_OFF?"":" required"}></div>
    <div class="field"${window.MONEY_OFF?" hidden":""}><label for="w-cs">Cash pay a month (₹)</label><input id="w-cs" name="cash" type="number" min="0" step="50" value="${p.cash||""}"></div>
    <div class="field"${window.MONEY_OFF?" hidden":""}><label for="w-pf">PF number</label><input id="w-pf" name="pfNo" value="${esc(p.pfNo)}"></div>
    <div class="field full"><span class="flabel">${window.MONEY_OFF?"Status":"Deductions"}</span><div class="checks"><label${window.MONEY_OFF?" hidden":""}><input type="checkbox" name="epf"${p.epf?" checked":""}> EPF 12%</label><label${window.MONEY_OFF?" hidden":""}><input type="checkbox" name="esi"${p.esi?" checked":""}> ESI 0.75%</label>${w?`<label><input type="checkbox" name="left"${w.left?" checked":""}> Has left (no more salary)</label>`:""}</div></div>
    <div class="field full"><button class="btn primary">${w?"Save":"Add"}</button></div></form>`;
}
window.vvWorkerForm=workerForm;
ACT.spWEdit=d=>{const w=d.id?WORKERS.find(x=>x.id===d.id):null;openModal(()=>modalFrame(w?"Edit "+esc(w.n):"Add support staff",workerForm(w,Object.keys(KIND_T)),{sub:w?w.id+" · pay changes need the director once a salary has been released":"A staff ID is given automatically · support staff don't log in"}));};
FORM.spWSave=d=>{
  const name=String(d.n||"").trim();if(!name){toast("Enter the name");return;}
  const con=n0(d.con);if(!con){toast("Enter the monthly pay");return;}
  let w=d.id?WORKERS.find(x=>x.id===d.id):null;const isNew=!w;
  if(isNew){const taken=new Set(ALL().map(s=>s.id));w={id:freeId(String(d.eno||"").trim(),taken)};WORKERS.push(w);LEAVE_BAL[w.id]={CL:12,SL:12,EL:0};}
  const pay={...(w.pay||{}),con,cash:n0(d.cash),epf:!!d.epf,esi:!!d.esi,pfNo:String(d.pfNo||"").trim(),other:(w.pay&&w.pay.other!=null)?w.pay.other:PAY_RULES.other,dept:(w.pay&&w.pay.dept)||(["driver","attendant"].includes(d.kind)?"TRANSPORT":"SUPPORT")};
  Object.assign(w,{n:name,kind:d.kind,desig:KIND_T[d.kind],phone:String(d.phone||"").trim(),eno:String(d.eno||"").trim(),joined:String(d.joined||"").trim()||w.joined||"—",pay});
  if("licence" in d){w.licence=String(d.licence||"").trim();w.licTill=String(d.licTill||"").trim();const rt=d.route||null;if(rt!==(w.route||null)){w.route=rt;if(rt&&d.kind==="driver"){const r=ROUTES.find(x=>x.id===rt);if(r){r.driverId=w.id;r.driver=w.n;if(w.phone)r.phone=w.phone;}}}}
  if(!isNew)w.left=!!d.left;
  closeModal();audit((isNew?"Added ":"Updated ")+KIND_T[d.kind].toLowerCase()+" "+w.id+" "+w.n,"Staff only");toast(isNew?w.n+" added · "+w.id:"Saved");save();
};

/* =====================================================================
   2 · staff attendance (daily register, or a month sheet)
   ===================================================================== */
const CODES=[["P","Present"],["A","Absent"],["H","Half day"],["L","Leave with pay"]];
/* HR marks on screen first and presses Save; others save at once */
const DRAFT_ON=()=>roleKey()==="hr";
const draftOf=date=>{const D=S.ui.saDraft;return DRAFT_ON()&&D&&D.date===date?D:null;};
const codeOf=(date,id)=>{const D=draftOf(date);if(D&&D.m[id])return D.m[id];return (SATT[date]||{})[id]||"P";};
const CODE_TONE={P:"ok",A:"bad",H:"warn",L:"info"};
function setCode(date,id,c){
  if(c==="P"){if(SATT[date]){delete SATT[date][id];if(!Object.keys(SATT[date]).length)delete SATT[date];}}
  else (SATT[date]=SATT[date]||{})[id]=c;
}
function attRow(s,date,ro){
  const c=codeOf(date,s.id),D=draftOf(date),chg=D&&D.m[s.id]&&D.m[s.id]!==((SATT[date]||{})[s.id]||"P");
  return `<div class="sp-att${chg?" chg":""}"><div class="sp-who"><b>${esc(s.n)}</b><span>${s.id} · ${esc(roleOf(s))}</span></div>
    <div class="seg sp-seg" role="group" aria-label="Attendance of ${esc(s.n)}">${CODES.map(([k,l])=>`<button type="button" class="segbtn sp-${k}${c===k?" on":""}" data-act="spMark" data-id="${s.id}" data-c="${k}" aria-pressed="${c===k}" title="${l}"${ro?" disabled":""}>${k==="H"?"½":k}</button>`).join("")}</div></div>`;
}
window.vvAttRow=attRow;window.vvAttSet=setCode;
ACT.spMark=d=>{
  if(DRAFT_ON()){const D=S.ui.saDraft&&S.ui.saDraft.date===todayISO?S.ui.saDraft:(S.ui.saDraft={date:todayISO,m:{}});
    if(((SATT[todayISO]||{})[d.id]||"P")===d.c)delete D.m[d.id];else D.m[d.id]=d.c;render(true);return;}
  const date=tab("saD",todayISO);setCode(date,d.id,d.c);save();};
ACT.spSaveAtt=()=>{const D=S.ui.saDraft;if(!D||!Object.keys(D.m).length)return;
  Object.entries(D.m).forEach(([id,c])=>setCode(D.date,id,c));
  const day=SATT[D.date]||{},n=k=>Object.values(day).filter(x=>x===k).length;
  audit(`Saved staff attendance for ${isoShort(D.date)}: ${n("A")} absent, ${n("H")} half day, ${n("L")} on leave`,"Staff only");
  S.ui.saSaved=new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});S.ui.saDraft=null;toast("Staff attendance saved");save();};
ACT.spUndoAtt=()=>{S.ui.saDraft=null;render(true);};
function attPeople(){return ALL().filter(s=>!s.left&&s.okey!=="director");}
PAGES.adatt={name:"Staff attendance",icon:"check",mod:"core",title:"Staff attendance",sub:"Mark who is absent, on half day or on leave. Everyone else is present. Loss of pay goes straight into the salary.",
  view(){
    const t=tab("satab","day");
    const tabs=subtabs("satab",[["day","Daily register"],["month","Month summary"],["upload","Upload month sheet"]]);
    if(t==="day"){
      const lockD=roleKey()==="hr",date=lockD?todayISO:tab("saD",todayISO),q=nrm(tab("saQ","")),g=tab("saG","all");
      const all=attPeople().filter(s=>(g==="all"||groupOf(s)===g)&&(!q||nrm(s.n+" "+s.id+" "+roleOf(s)).includes(q))).sort((a,b)=>groupOf(a).localeCompare(groupOf(b))||a.n.localeCompare(b.n));
      const day=Object.fromEntries(attPeople().map(s=>[s.id,codeOf(date,s.id)]).filter(([,c])=>c!=="P")),cnt=k=>Object.values(day).filter(x=>x===k).length,tot=attPeople().length;
      const D=draftOf(date),nChg=D?Object.keys(D.m).length:0;
      const groups=["Faculty","Office","Support staff"].filter(x=>all.some(s=>groupOf(s)===x));
      return page(tabs+`<div class="grid g4">${stat("Present",tot-cnt("A")-cnt("H")-cnt("L"),"of "+tot)}${stat("Absent",cnt("A"),"loss of pay",{tone:cnt("A")?"red":""})}${stat("Half day",cnt("H"),"½ day loss of pay")}${stat("Leave with pay",cnt("L"),"no loss of pay")}</div>
        <div class="ad-bar"><div class="field"><label for="sa-d">Date</label>${lockD?`<div id="sa-d" class="sp-today">Today · ${esc(isoShort(todayISO))}</div>`:`<input id="sa-d" type="date" data-set="saD" value="${esc(date)}" max="${todayISO}">`}</div>
        <div class="field"><label for="ui-saQ">Search</label><input id="ui-saQ" type="search" data-set="saQ" value="${esc(tab("saQ",""))}" placeholder="Name or ID"></div>
        ${selectUI("saG","Staff",[["all","All staff"],["Faculty","Faculty"],["Office","Office"],["Support staff","Support staff"]],"all")}</div>
        <p class="sub">P present · A absent · ½ half day · L leave with pay. ${DRAFT_ON()?"Tap to mark, then press <b>Save attendance</b>.":"Tap to change; it is saved at once."}</p>
        ${groups.map(gr=>block(gr,`<div class="sp-attlist">${all.filter(s=>groupOf(s)===gr).map(s=>attRow(s,date,false)).join("")}</div>`,all.filter(s=>groupOf(s)===gr).length+"")).join("")||`<p class="sub">No staff match.</p>`}
        ${DRAFT_ON()?`<div class="sp-savebar${nChg?" on":""}" role="region" aria-label="Save attendance"><span>${nChg?`<b>${nChg} change${nChg>1?"s":""} not saved yet</b>`:S.ui.saSaved?`✓ Saved at ${esc(S.ui.saSaved)}`:"No changes"}</span><div class="acts">${nChg?`<button class="btn" data-act="spUndoAtt">Undo</button>`:""}<button class="btn primary" data-act="spSaveAtt"${nChg?"":" disabled"}>Save attendance</button></div></div>`:""}`);
    }
    if(t==="month"){
      const ym=tab("saM",LAST_YM),dim=daysIn(ym);
      const rows=attPeople().sort((a,b)=>groupOf(a).localeCompare(groupOf(b))||a.n.localeCompare(b.n)).map(s=>{
        const ds=Object.keys(SATT).filter(d=>d.slice(0,7)===ym),c=k=>ds.filter(d=>SATT[d][s.id]===k).length,up=(SATT_MONTH[ym]||{})[s.id];
        return {s,a:c("A"),h:c("H"),l:c("L"),up,lop:lopFor(s.id,ym,SATT,SATT_MONTH)};});
      return page(tabs+`<div class="ad-bar">${selectUI("saM","Month",months(12).map(m=>[m,monName(m)]),LAST_YM)}<div class="row ad-btns"><button class="btn" data-act="spAttCsv">Download (Excel CSV)</button></div></div>
        <p class="sub">${monName(ym)} has ${dim} days. Working days = ${dim} − loss of pay days, as on the school's pay sheet.</p>
        ${table(["Staff","Type","#Absent","#Half days","#Leave","#Loss of pay days","#Working days","From"],rows.map(r=>`<tr><td><b>${esc(r.s.n)}</b><div class="sub mono">${r.s.id}</div></td><td>${esc(roleOf(r.s))}</td><td class="num">${r.a||""}</td><td class="num">${r.h||""}</td><td class="num">${r.l||""}</td><td class="num"><b>${r.lop||"—"}</b></td><td class="num">${dim-r.lop}</td><td class="sub">${r.up?"month sheet "+esc(r.up.file||""):"daily register"}</td></tr>`),900)}`);
    }
    /* upload a month sheet like "Cleaning workers (Nov-26): Emp No, Name, Designation, No. of working day, No. of LOP" */
    const U=S.ui.sau||{},ym=tab("sauM",LAST_YM);
    return page(tabs+`<div class="ad-bar">${selectUI("sauM","Month",months(12).map(m=>[m,monName(m)]),LAST_YM)}
      <div class="field"><span class="flabel">Sheet</span><label class="btn primary">${svg("clip")} Choose Excel, CSV or PDF<input type="file" class="vh" accept=".xlsx,.xls,.csv,.ods,.pdf" data-chg="spAttFile"></label></div></div>
      ${U.err?note("Couldn't read the sheet",esc(U.err),"red"):""}${U.busy?`<p class="sub">Reading…</p>`:""}
      ${U.rows?`<p class="sub">${esc(U.file)} · ${U.rows.length} rows · ${U.rows.filter(r=>r.s).length} matched to staff</p>
        ${table(["Emp no.","Name in sheet","Matched staff","#Working days","#Loss of pay days"],U.rows.map(r=>`<tr><td class="mono">${esc(r.eno||"")}</td><td>${esc(r.n)}</td><td>${r.s?`<b>${esc(r.s.n)}</b> <span class="sub">${r.s.id}</span>`:pill("No match","bad")}</td><td class="num">${r.work!=null?r.work:"—"}</td><td class="num"><b>${r.lop}</b></td></tr>`),720)}
        <div class="row"><button class="btn primary" data-act="spAttSave"${U.rows.some(r=>r.s)?"":" disabled"}>Save for ${monName(ym)}</button><button class="btn" data-act="spAttClear">Clear</button></div>`
      :note("How it works","Upload the month's attendance sheet (columns like Emp No, Name, No. of working day, No. of LOP). For the people in it, these numbers replace the daily register for that month. Rows are matched by Emp No, then by name.","blue")}
      ${Object.keys(SATT_MONTH[ym]||{}).length?block("Already uploaded for "+monName(ym),`<p class="sub">${Object.keys(SATT_MONTH[ym]).length} staff use a month sheet. <button class="btn sm" data-act="spAttDrop" data-ym="${ym}">Remove and use the daily register</button></p>`):""}`);
  }};
ACT.spAttCsv=()=>{const ym=tab("saM",LAST_YM),dim=daysIn(ym);csvDownload("staff-attendance-"+ym+".csv",["Emp ID","E.No","Name","Type","Loss of pay days","Working days"],attPeople().map(s=>{const l=lopFor(s.id,ym,SATT,SATT_MONTH);return [s.id,s.eno||"",s.n,roleOf(s),l,dim-l];}));};
ACT.spAttFile=async(d,el)=>{const f=el.files&&el.files[0];if(!f)return;const U=S.ui.sau={busy:true};render(true);
  try{const sheets=await window.vvReadSheets(f),ym=tab("sauM",LAST_YM),dim=daysIn(ym);let rows=null;
    for(const sh of sheets){const g=sh.grid;let hi=-1,map={};
      for(let i=0;i<Math.min(g.length,25);i++){const m={};g[i].forEach((c,j)=>{const t=nrm(c);if(/^(e ?no|emp ?no|emp ?id|employee ?(no|id)|staff ?id|id)$/.test(t))m.eno=j;else if(/name/.test(t)&&m.n==null)m.n=j;else if(/lop|loss of pay|absent/.test(t))m.lop=j;else if(/work|present|days/.test(t)&&m.work==null)m.work=j;});
        if(m.n!=null&&(m.lop!=null||m.work!=null)){hi=i;map=m;break;}}
      if(hi<0)continue;
      const out=[];g.slice(hi+1).forEach(r=>{const n=String(r[map.n]||"").trim();if(!n||!/[a-z]/i.test(n))return;
        const eno=map.eno!=null?String(r[map.eno]||"").trim():"",work=map.work!=null&&String(r[map.work]).trim()!==""?Math.min(dim,+String(r[map.work]).replace(/[^\d.]/g,"")||0):null;
        let lop=map.lop!=null?+String(r[map.lop]||"").replace(/[^\d.]/g,""):NaN;if(!isFinite(lop)||String(r[map.lop]||"").trim()===""||/^[-–—]$/.test(String(r[map.lop]).trim()))lop=work!=null?Math.max(0,dim-work):0;
        const s=ALL().find(x=>eno&&(x.eno===eno||x.id==="EMP-"+eno.padStart(3,"0")||x.id===eno))||ALL().find(x=>nrm(x.n)===nrm(n.replace(/\d+$/,"")));
        out.push({eno,n,work,lop:Math.max(0,Math.min(dim,lop)),s});});
      if(!rows||out.length>rows.length)rows=out;}
    if(!rows||!rows.length)S.ui.sau={err:"Couldn't find columns for the name and the working days or loss of pay days."};else S.ui.sau={rows,file:f.name};
  }catch(e){S.ui.sau={err:e.message};}
  render(true);};
ACT.spAttSave=()=>{const U=S.ui.sau,ym=tab("sauM",LAST_YM);if(!U||!U.rows)return;const m=SATT_MONTH[ym]=SATT_MONTH[ym]||{};let n=0;U.rows.forEach(r=>{if(!r.s)return;m[r.s.id]={lop:r.lop,work:r.work!=null?r.work:daysIn(ym)-r.lop,file:U.file};n++;});
  audit(`Uploaded the ${monName(ym)} attendance sheet ${U.file} for ${n} staff`,"Staff only");S.ui.sau=null;toast(n+" staff saved for "+monName(ym));save();};
ACT.spAttClear=()=>{S.ui.sau=null;render(true);};
ACT.spAttDrop=d=>{delete SATT_MONTH[d.ym];audit("Removed the uploaded attendance sheet for "+monName(d.ym),"Staff only");toast("Removed");save();};

/* =====================================================================
   3 · salary: the admin works it out and sends it, the accountant releases it
   ===================================================================== */
const STATUS={none:["Not worked out","mute"],draft:["Being prepared","warn"],sent:["With the accountant","info"],approval:["With the director","info"],released:["Released","ok"]};
const runOf=ym=>PAYRUNS[ym]||null;
function prevRow(ym,id){const ks=Object.keys(PAYRUNS).filter(k=>k<ym&&PAYRUNS[k].status==="released").sort();const r=ks.length?PAYRUNS[ks[ks.length-1]]:null;return r?(r.rows||[]).find(x=>x.id===id):null;}
const KIND_ORDER=s=>isT(s)?0:isO(s)?1:2;
function payPeople(){return ALL().filter(s=>!s.left&&payBase(s).con>0).sort((a,b)=>KIND_ORDER(a)-KIND_ORDER(b)||a.n.localeCompare(b.n));}
function buildRows(ym){
  const R=runOf(ym),old=new Map(((R&&R.rows)||[]).map(r=>[r.id,r]));
  return payPeople().map(s=>{const p=payBase(s),o=old.get(s.id),pr=prevRow(ym,s.id);
    return payRow({id:s.id,n:s.n,eno:s.eno||"",dept:p.dept||deptOf(s),kind:groupOf(s),pfNo:p.pfNo,esiNo:p.esiNo,con:p.con,cash:p.cash,epf:p.epf,esi:p.esi,lop:lopFor(s.id,ym,SATT,SATT_MONTH),days:daysIn(ym),
      oAdv:o?o.oAdv:(pr?pr.balAdv:0),nAdv:o?o.nAdv:0,lessAdv:o?o.lessAdv:0,ded1:o?o.ded1:0,ded2:o?o.ded2:0,other:o?o.other:p.other});});
}
const totals=rows=>{const t={};["fixed","cash","con","basic","da","hra","gross","lopAmt","epfAmt","esiAmt","oAdv","nAdv","lessAdv","ded1","ded2","other","total","balAdv","net"].forEach(k=>{t[k]=sum(rows.map(r=>+r[k]||0));});return t;};
const COLS=[["fixed","Fixed pay"],["cash","Cash pay"],["con","Con. pay"],["basic","Basic"],["da","DA"],["hra","HRA"],["gross","Gross"],["lopAmt","LOP"],["epfAmt","EPF"],["esiAmt","ESI"],["oAdv","O. Adv"],["nAdv","N. Adv"],["lessAdv","Less Adv"],["ded1","Ded 1"],["ded2","Ded 2"],["other","Other"],["total","Total"],["balAdv","Bal Adv"],["net","Net pay"]];
const EDIT=new Set(["oAdv","nAdv","lessAdv","ded1","ded2","other"]);
function payTable(rows,{edit}={}){
  const t=totals(rows);
  const head=["S.No","E.No / ID","Name","Dept.","PF No","#LOP days",...COLS.map(c=>"#"+c[1]),""];
  const body=rows.map((r,i)=>`<tr><td class="num">${i+1}</td><td class="mono">${esc(r.eno||"")}<div class="sub">${r.id}</div></td><td><b>${esc(r.n)}</b></td><td class="sub">${esc(r.dept||"")}</td><td class="mono sub">${esc(r.pfNo||"")}</td><td class="num">${r.lop||""}</td>
    ${COLS.map(([k])=>edit&&EDIT.has(k)?`<td class="num"><input class="sp-num" type="number" min="0" step="1" inputmode="numeric" aria-label="${k} for ${esc(r.n)}" data-chg="spEdit" data-id="${r.id}" data-k="${k}" value="${r[k]||""}"></td>`:`<td class="num">${k==="net"?"<b>"+money(r[k])+"</b>":money(r[k])}</td>`).join("")}
    <td><button class="btn sm" data-act="spSlip" data-ym="${esc(S.ui.payYm||"")}" data-id="${r.id}">Slip</button></td></tr>`);
  body.push(`<tr class="sp-tot"><td></td><td></td><td><b>Total</b></td><td></td><td></td><td class="num">${sum(rows.map(r=>r.lop||0))||""}</td>${COLS.map(([k])=>`<td class="num"><b>${money(t[k])}</b></td>`).join("")}<td></td></tr>`);
  return table(head,body,1900);
}
function runHead(ym,R){
  const rows=R?R.rows:buildRows(ym),t=totals(rows),st=STATUS[R?R.status:"none"];
  return `<div class="grid g4">${stat("Staff",rows.length,monName(ym)+" · "+daysIn(ym)+" days")}${stat("Gross",inr(t.gross),"after loss of pay "+inr(t.lopAmt))}${stat("Deductions",inr(t.total),"EPF "+inr(t.epfAmt)+" · ESI "+inr(t.esiAmt))}${stat("Net pay",inr(t.net),"cash pay "+inr(t.cash)+" paid separately")}</div>
    <p>${pill(st[0],st[1])} ${R&&R.sentAt?`<span class="sub">sent ${esc(R.sentAt)}${R.sentBy?" by "+esc(R.sentBy):""}</span>`:""} ${R&&R.relAt?`<span class="sub">· released ${esc(R.relAt)}${R.relBy?" by "+esc(R.relBy):""}</span>`:""} ${R&&R.note&&R.status==="draft"?`<span class="sub" style="color:var(--red)">· sent back: ${esc(R.note)}</span>`:""}</p>`;
}
PAGES.adpay={name:"Salary",icon:"money",mod:"core",title:"Salary",sub:"Work out the month's salary from the attendance register and the pay of each person, then send it to the accountant.",
  view(){
    const ym=tab("payYm",LAST_YM);S.ui.payYm=ym;const R=runOf(ym);
    const can=!R||R.status==="draft",rows=R&&!can?R.rows:buildRows(ym);
    const changedSince=R&&R.status==="draft"&&JSON.stringify(R.rows.map(r=>[r.id,r.lop,r.con,r.cash]))!==JSON.stringify(rows.map(r=>[r.id,r.lop,r.con,r.cash]));
    return page(`<div class="ad-bar">${selectUI("payYm","Month",months(12).map(m=>[m,monName(m)+(PAYRUNS[m]?" · "+STATUS[PAYRUNS[m].status][0]:"")]),LAST_YM)}
        <div class="row ad-btns">${can?`<button class="btn" data-act="spRun" data-ym="${ym}">${R?"Work it out again":"Work out salary"}</button><button class="btn primary" data-act="spSend" data-ym="${ym}">Send to accountant</button>`:""}<button class="btn" data-act="spCsv" data-ym="${ym}">Excel (CSV)</button><button class="btn" data-act="spPrint" data-ym="${ym}">Print pay list</button></div></div>
      ${runHead(ym,R&&!can?R:R?{...R,rows}:null)}
      ${changedSince?note("Attendance or pay changed","The figures below include the latest attendance. Press Work it out again or Send to save them.","amber"):""}
      ${!R?note("Not saved yet","These figures come from the attendance register and each person's pay. Press Work out salary to save them, or Send to accountant when they are right.","blue"):""}
      ${R&&R.status==="sent"?note("With the accountant","The accountant adds advances and deductions and releases the salary slips. If something is wrong, ask the accountant to send it back.","blue"):""}
      ${payTable(rows)}
      ${note("How the salary is worked out","Fixed pay = Cash pay + Con. pay. Con. pay is split Basic 50%, DA 20%, HRA 30%, each reduced for loss of pay days (absent 1 day, half day ½). EPF 12% of Basic + DA (wage up to ₹25,000). ESI 0.75% of gross for staff on ESI with Con. pay ₹21,000 or less. Net pay = Gross − EPF − ESI − advance recovered − other deductions. Cash pay is paid separately.","teal")}`);
  }};
ACT.spRun=d=>{const ym=d.ym,R=PAYRUNS[ym];if(R&&R.status!=="draft"){toast("This month is already "+STATUS[R.status][0].toLowerCase());return;}
  PAYRUNS[ym]={ym,days:daysIn(ym),status:"draft",rows:buildRows(ym),by:S.user.id,at:stampNow(),note:R?R.note||"":""};audit("Worked out the salary for "+monName(ym),"Locked");toast("Salary worked out for "+PAYRUNS[ym].rows.length+" staff");save();};
ACT.spSend=d=>{const ym=d.ym,R=PAYRUNS[ym];if(R&&R.status!=="draft"){toast("Already sent");return;}
  const rows=buildRows(ym);if(!rows.length){toast("No staff with pay to send");return;}
  openModal(()=>modalFrame("Send "+monName(ym)+" salary to the accountant?",`<p>${rows.length} staff · net pay <b>${inr(totals(rows).net)}</b>. After sending, the attendance for ${monName(ym)} no longer changes this pay list.</p>`,{actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="spSendYes" data-ym="${ym}">Send</button>`}));};
ACT.spSendYes=d=>{const ym=d.ym;PAYRUNS[ym]={ym,days:daysIn(ym),status:"sent",rows:buildRows(ym),by:S.user.id,at:(PAYRUNS[ym]||{}).at||stampNow(),sentAt:stampNow(),sentBy:S.user.n,note:""};
  closeModal();audit("Sent the "+monName(ym)+" salary to the accountant","Locked");toast("Sent to the accountant");save();};
ACT.spCsv=d=>{const ym=d.ym,R=runOf(ym),rows=R&&R.status!=="draft"?R.rows:buildRows(ym);
  csvDownload("salary-"+ym+".csv",["S.No","E.No","ID","Name","Dept","PF No","LOP days",...COLS.map(c=>c[1])],rows.map((r,i)=>[i+1,r.eno||"",r.id,r.n,r.dept||"",r.pfNo||"",r.lop||0,...COLS.map(([k])=>r[k]||0)]));audit("Downloaded the "+monName(ym)+" pay list","Locked");};
ACT.spPrint=d=>{const ym=d.ym,R=runOf(ym),rows=R&&R.status!=="draft"?R.rows:buildRows(ym);
  openModal(()=>modalFrame(esc(SCHOOL.name)+" · staff pay list",`<p class="sub">Salary for the month of ${monName(ym)} · ${daysIn(ym)} days · ${rows.length} staff</p><div class="sp-print">${payTable(rows)}</div>`,{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}),{wide:true});};

/* ---------- accountant ---------- */
PAGES.accsal={name:"Salary",icon:"money",mod:"core",title:"Salary",sub:"Pay lists sent by the admin. Add advances and deductions, then release the salary slips to the staff.",
  view(){
    const list=Object.keys(PAYRUNS).sort().reverse(),wait=list.filter(k=>PAYRUNS[k].status==="sent");
    const ym=tab("payYm",wait[0]||list[0]||LAST_YM);S.ui.payYm=ym;const R=runOf(ym);
    const acc=["accounts","principal"].includes(rk()),edit=acc&&R&&R.status==="sent";
    const pick=`<div class="ad-bar">${selectUI("payYm","Month",(list.length?list:[ym]).map(m=>[m,monName(m)+(PAYRUNS[m]?" · "+STATUS[PAYRUNS[m].status][0]:"")]),ym)}
      <div class="row ad-btns">${R?`<button class="btn" data-act="spCsv" data-ym="${ym}">Excel (CSV)</button><button class="btn" data-act="spPrint" data-ym="${ym}">Print pay list</button>`:""}${R&&R.status==="released"?`<button class="btn" data-act="spSlipsAll" data-ym="${ym}">Print all slips</button>`:""}</div></div>`;
    if(!R||R.status==="draft")return page(pick+note(R?"Being prepared":"Nothing here yet",R?"The admin is still preparing "+monName(ym)+". It appears here when it is sent.":"When the admin sends a month's salary, it appears here.","blue"));
    return page(pick+runHead(ym,R)+(edit?`<div class="row"><button class="btn primary" data-act="spRelease" data-ym="${ym}">Release salary slips</button><button class="btn" data-act="spBack" data-ym="${ym}">Send back to the admin</button></div>
      ${note("Advances and deductions","O. Adv is the advance still due from last month (filled in for you). N. Adv is a new advance given this month, Less Adv what is recovered from this salary. Ded 1, Ded 2 and Other are any other deductions. Totals update as you type.","blue")}`:"")
      +payTable(R.rows,{edit}));
  }};
ACT.spEdit=(d,el)=>{const R=runOf(S.ui.payYm);if(!R||R.status!=="sent")return;const r=R.rows.find(x=>x.id===d.id);if(!r)return;
  r[d.k]=n0(el.value);if(d.k==="lessAdv"&&r.lessAdv>(+r.oAdv||0)+(+r.nAdv||0)){r.lessAdv=(+r.oAdv||0)+(+r.nAdv||0);toast("Recovered advance can't be more than the advance due");}
  Object.assign(r,payRow(r));render(true);};
ACT.spRelease=d=>{const R=runOf(d.ym);if(!R)return;const neg=R.rows.filter(r=>r.net<0);
  if(neg.length){toast(neg[0].n+"'s net pay is below zero. Reduce the deductions first");return;}
  openModal(()=>modalFrame("Release the "+monName(d.ym)+" salary?",`<p>${R.rows.length} staff · net pay <b>${inr(totals(R.rows).net)}</b>. Each person can then download their salary slip, and staff with an email are told.</p><p class="sub">After release the pay list can't be changed.</p>`,{actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="spReleaseYes" data-ym="${d.ym}">Release</button>`}));};
ACT.spReleaseYes=d=>{const R=runOf(d.ym);R.status="released";R.relAt=stampNow();R.relBy=S.user.n;closeModal();audit("Released the "+monName(d.ym)+" salary","Locked");toast("Salary released · slips ready");save();};
ACT.spBack=d=>{openModal(()=>modalFrame("Send back to the admin",`<form data-form="spBackGo" class="formgrid"><input type="hidden" name="ym" value="${d.ym}"><div class="field full"><label for="sb-n">What needs fixing</label><textarea id="sb-n" name="note" rows="3" required></textarea></div><div class="field full"><button class="btn primary">Send back</button></div></form>`));};
FORM.spBackGo=d=>{const R=runOf(d.ym);if(!R)return;if(!String(d.note||"").trim()){toast("Say what needs fixing");return;}R.status="draft";R.note=String(d.note).trim();closeModal();audit("Sent the "+monName(d.ym)+" salary back to the admin","Locked");toast("Sent back");save();};

/* ---------- salary slip ---------- */
function words(n){n=Math.round(Math.abs(n));if(!n)return "Zero";
  const a=["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"],b=["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
  const two=x=>x<20?a[x]:b[Math.floor(x/10)]+(x%10?" "+a[x%10]:""),three=x=>(x>=100?a[Math.floor(x/100)]+" Hundred"+(x%100?" ":""):"")+(x%100?two(x%100):"");
  const out=[],cr=Math.floor(n/1e7);n%=1e7;const l=Math.floor(n/1e5);n%=1e5;const th=Math.floor(n/1e3);n%=1e3;
  if(cr)out.push(three(cr)+" Crore");if(l)out.push(two(l)+" Lakh");if(th)out.push(two(th)+" Thousand");if(n)out.push(three(n));return out.join(" ");}
function slipHTML(ym,r){
  const s=byId(r.id)||{n:r.n},row=(k,v)=>`<div><span>${k}</span><b>${v}</b></div>`;
  return `<div class="cert sp-slip"><div class="meta"><span>Salary slip · ${monName(ym)}</span><span>${esc(r.id)}</span></div><div class="doc-hd">${logoImg()}<div><b>${esc(SCHOOL.name)}</b><small>${SCHOOL.web} · ${SCHOOL.phone}</small></div></div>
    <div class="rows">${row("Name",esc(r.n))}${row("Staff ID / E.No",esc(r.id)+(r.eno?" · "+esc(r.eno):""))}${row("Department",esc(r.dept||roleOf(s)))}${r.pfNo?row("PF number",esc(r.pfNo)):""}${row("Days in month",r.days)}${row("Loss of pay days",r.lop||0)}${row("Days paid",r.days-(r.lop||0))}</div>
    <div class="sp-slip2"><div><h3>Earnings</h3><div class="rows">${row("Basic",inr(r.basic))}${row("DA",inr(r.da))}${row("HRA",inr(r.hra))}${row("Gross",inr(r.gross))}${r.lopAmt?row("Loss of pay (from Con. pay "+inr(r.con)+")",inr(-r.lopAmt)):""}</div></div>
      <div><h3>Deductions</h3><div class="rows">${row("EPF",inr(r.epfAmt))}${row("ESI",inr(r.esiAmt))}${r.lessAdv?row("Advance recovered",inr(r.lessAdv)):""}${r.ded1?row("Deduction 1",inr(r.ded1)):""}${r.ded2?row("Deduction 2",inr(r.ded2)):""}${r.other?row("Other",inr(r.other)):""}${row("Total deductions",inr(r.total))}</div></div></div>
    <div class="rows sp-net">${row("Net pay",inr(r.net))}<div><span>In words</span><b>Rupees ${words(r.net)} only</b></div>${r.cash?row("Cash pay (paid separately)",inr(r.cash)):""}${r.balAdv?row("Advance still due",inr(r.balAdv)):""}</div>
    <p class="sub">This slip is made by the school ERP from the released pay list. It does not need a signature.</p></div>`;
}
ACT.spSlip=d=>{const ym=d.ym||S.ui.payYm,R=runOf(ym);let r=R&&(R.rows||[]).find(x=>x.id===d.id);if(!r){const row=buildRows(ym).find(x=>x.id===d.id);r=row;}if(!r)return;
  openModal(()=>modalFrame("Salary slip",slipHTML(ym,r)+(R&&R.status==="released"?"":note("Not released yet","This is a preview. The slip is final after the accountant releases the salary.","amber")),{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}));};
ACT.spSlipsAll=d=>{const R=runOf(d.ym);if(!R)return;openModal(()=>modalFrame("Salary slips · "+monName(d.ym),`<div class="sp-slips">${R.rows.map(r=>slipHTML(d.ym,r)).join("")}</div>`,{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}),{wide:true});};
PAGES.myslip={name:"Salary slips",icon:"money",mod:"core",title:"My salary slips",sub:"Your salary slip for every month the accountant has released.",
  view(){
    const me=S.user&&S.user.id,list=Object.keys(PAYRUNS).filter(k=>PAYRUNS[k].status==="released").sort().reverse().map(k=>({ym:k,r:(PAYRUNS[k].rows||[]).find(x=>x.id===me)})).filter(x=>x.r);
    if(!list.length)return page(note("No salary slips yet","When the accountant releases a month's salary, your slip appears here to download.","blue"));
    return page(`${mob(`<div class="ec-mlist">${list.map(x=>`<div class="ec-mrow"><div><b>${monName(x.ym)}</b><span>Net pay ${inr(x.r.net)}${x.r.lop?" · "+x.r.lop+" days loss of pay":""}</span></div><button class="btn sm primary" data-act="spSlip" data-ym="${x.ym}" data-id="${me}">Slip</button></div>`).join("")}</div>`)}
      ${desk(table(["Month","#Gross","#Deductions","#Net pay","Loss of pay days",""],list.map(x=>`<tr><td><b>${monName(x.ym)}</b></td><td class="num">${inr(x.r.gross)}</td><td class="num">${inr(x.r.total)}</td><td class="num"><b>${inr(x.r.net)}</b></td><td class="num">${x.r.lop||""}</td><td><button class="btn sm primary" data-act="spSlip" data-ym="${x.ym}" data-id="${me}">Download slip</button></td></tr>`),620))}`);
  }};
READ_ACTS.add("spSlip");READ_ACTS.add("spCsv");READ_ACTS.add("spPrint");READ_ACTS.add("spSlipsAll");

/* =====================================================================
   4 · the school's mail account (admin and principal)
   ===================================================================== */
const MS={loaded:false};
async function msLoad(force){if(MS.loading||(MS.loaded&&!force))return;MS.loading=true;try{Object.assign(MS,await apiCall("GET","/api/mail/setup"),{loaded:true,err:""});}catch(e){MS.err=e.message;}MS.loading=false;render(true);}
function mailPage(){
  msLoad();
  if(!MS.loaded)return MS.err?note("Couldn't load",esc(MS.err),"red"):card(`<div class="empty">Loading…</div>`);
  return `<div class="grid split">${card(`<form data-form="spMailSave" class="formgrid">
      <div class="field full"><label for="ms-f">School email address (sender)</label><input id="ms-f" name="from" type="email" value="${esc(MS.from)}" placeholder="office@yourschool.in" required></div>
      <div class="field"><label for="ms-fn">Sender name</label><input id="ms-fn" name="fromName" value="${esc(MS.fromName||SCHOOL.name)}"></div>
      <div class="field"><label for="ms-h">Mail server (SMTP)</label><input id="ms-h" name="host" value="${esc(MS.host)}" placeholder="smtp.gmail.com" required></div>
      <div class="field"><label for="ms-p">Port</label><input id="ms-p" name="port" type="number" value="${MS.port||465}"></div>
      <div class="field"><label for="ms-u">User name</label><input id="ms-u" name="user" value="${esc(MS.user)}" placeholder="usually the email address" autocomplete="off"></div>
      <div class="field"><label for="ms-pw">Password ${MS.hasPass?"(saved · leave empty to keep)":""}</label><input id="ms-pw" name="pass" type="password" autocomplete="new-password" placeholder="${MS.hasPass?"••••••••":"app password"}"></div>
      <div class="field full"><button class="btn primary">Save mail account</button></div></form>`,"sheet")}
    <div>${MS.ready?note("Sending is on","Emails go out from "+esc(MS.from)+" within a minute. Send yourself a test first.","green"):note("Not sending yet","Until the account is saved with its password, emails wait in the outbox below.","amber")}
      ${card(`<form data-form="spMailTest" class="formgrid"><div class="field full"><label for="ms-t">Send a test email to</label><input id="ms-t" name="to" type="email" required value="${esc(MS.from)}"></div><div class="field full"><button class="btn">Send test</button></div></form>`,"sheet")}
      ${note("Gmail","Turn on 2-step verification for the school's Google account, make an app password (Google account → Security → App passwords) and use it here, with smtp.gmail.com and port 465. The password stays on the school server and is never sent to any browser.","blue")}</div></div>
    ${block("Outbox",table(["When","To","Subject","Status"],EMAILS.slice(0,200).map(e=>`<tr><td class="nowrap">${esc(e.at)}</td><td>${esc(e.toName)}<div class="sub">${esc(e.addr||"no email")}</div></td><td class="wrap"><a href="#" data-act="mailView" data-id="${e.id}">${esc(e.subject)}</a></td><td class="sub">${esc(e.status)}</td></tr>`),820),EMAILS.length+" emails")}`;
}
FORM.spMailSave=async d=>{try{const r=await apiCall("POST","/api/mail/setup",{from:d.from,fromName:d.fromName,host:d.host,port:d.port,user:d.user,pass:d.pass});if(r.data)applyRemote(r.data);toast(r.ready?"Saved · emails will be sent":"Saved · add the password to start sending");msLoad(true);}catch(e){toast(e.message);}};
FORM.spMailTest=async d=>{toast("Sending…");try{await apiCall("POST","/api/mail/test",{to:d.to});toast("Test email sent to "+d.to);}catch(e){toast(e.message);}};
PAGES.admail={name:"Email",icon:"bell",mod:"core",title:"School email",sub:"The mail account used to send login details, salary slip notices and other ERP emails.",view(){return page(mailPage());}};
/* the principal's Settings → Email uses the same screen */
{const old=PAGES.settings.view;PAGES.settings.view=function(){const h=old.call(this);if(tab("settab","roles")!=="email")return h;const tabsOnly=(h.match(/^<div class="subtabs"[\s\S]*?<\/div>/)||[""])[0];return tabsOnly+mailPage();};}
})();
