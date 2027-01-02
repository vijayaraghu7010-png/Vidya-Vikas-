/* v109 · Admin → Classes: ONE page for everything about classes (2 Jan 2027: replaces "Class management" and the old
   Classes page). Tab Classes: add a class (class, section, board, group and marks for 11–12, class in-charge, room), then
   every class in one table where the class in-charge, room, name, group and marks are changed in place; empty classes can be
   removed. Tab Staff duties: faculty duties (admission desk, exam work, timetables, observer); roles are given from Staff and
   roles → Change role. Saving uses the section tool (v55 FORM.ascAddSave / ACT.ascSet / ACT.ascDel) and v59 ACT.cmCt / cmAuto / cmDuty. */
(function(){
if(typeof PAGES==="undefined"||typeof OFFICE_ROLES==="undefined"||!OFFICE_ROLES.admin)return;
const ADM=()=>S.role==="office"&&typeof roleKey==="function"&&roleKey()==="admin";
const G=()=>typeof GRADES!=="undefined"?GRADES:["UKG","1","2","3","4","5","6","7","8","9","10","11","12"];
const gOf=c=>String(c).split("-")[0];
const gl=g=>g==="UKG"?"UKG":"Class "+g;
const bName=b=>b==="CBSE"?"CBSE":"State Board";
const SEN=g=>g==="11"||g==="12";
const added=()=>(typeof SECTIONS!=="undefined"&&SECTIONS.added)||[];
const free=g=>{const used=new Set(CLASSES.filter(c=>gOf(c)===g).map(c=>c.split("-")[1]));return "ABCDEFGH".split("").filter(x=>!used.has(x));};
const ctOf=c=>TEACHERS.find(t=>t.ct===c);
const applyRooms=()=>{if(typeof ROOM==="undefined")return;added().forEach(x=>{if(x.room)ROOM[x.id]=x.room;});
  Object.entries((typeof SECTIONS!=="undefined"&&SECTIONS.rooms)||{}).forEach(([c,r])=>{ROOM[c]=r||"—";});};
const nameOf=c=>((typeof SECTIONS!=="undefined"&&SECTIONS.names)||{})[c]||c;
const roomOf=c=>{const r=typeof ROOM!=="undefined"&&ROOM[c];return !r||r==="—"?"":r;};
const grpName=k=>((Object.values(typeof GROUPS!=="undefined"?GROUPS:{}).flat().find(y=>y[0]===k))||[k,k])[1];
const DUTY=[["adm","Admission desk"],["ew","Exam work"],["ttj","Timetable UKG–8"],["tts","Timetable 9–12"],["obs","Observer"]];
const dutyOn=(t,k)=>{const d=t.duties||{};return !!(d[k]||(d.tt&&(k==="ttj"||k==="tts")));};
const nrm=v=>String(v||"").toLowerCase().replace(/\s+/g," ").trim();

/* menu: one "Classes" item; the old Class management page is gone from the admin menu */
{const g=OFFICE_ROLES.admin.menu[0][1];const at=g.indexOf("adclass");
  if(!g.includes("adcls"))g.splice(at<0?g.length:at,0,"adcls");
  OFFICE_ROLES.admin.menu.forEach(m=>{m[1]=m[1].filter(i=>i!=="adclass");});}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.adcls="Classes";
{const r0=render;render=function(){if(S.page==="adclass"&&ADM())S.page="adcls";return r0.apply(this,arguments);};}

/* what was typed as the section: a letter A-H (or 2-C) is that section; anything else is a name, kept on the next free section */
function readSec(g,typed){const t=String(typed||"").replace(/\s+/g," ").trim(),fl=free(g);
  if(!fl.length)return {err:"All 8 sections of "+gl(g)+" are taken"};if(!t)return {err:"Type the section"};
  const m=/^(?:(UKG|\d{1,2})\s*-\s*)?([A-Z])$/i.exec(t),pre=m&&m[1]?m[1].toUpperCase():g,L=m?m[2].toUpperCase():"";
  if(m&&pre!==g)return {err:t.toUpperCase()+" is not a section of "+gl(g)+". Change the class first."};
  const name=m?g+"-"+L:t;
  if(name.length>24)return {err:"Use at most 24 letters for the section"};if(/[<>|"]/.test(name))return {err:"The section can't have < > | or \""};
  const low=name.toLowerCase();if(CLASSES.some(c=>c.toLowerCase()===low||nameOf(c).toLowerCase()===low))return {err:name+" is already there"};
  if(m&&fl.includes(L))return {l:L,name:null,show:name};
  return {l:fl[0],name,show:name};}

function addForm(){
  const F=S.ui.acF||{};const g=G().includes(F.g)?F.g:"1",fl=free(g),l=F.l!=null?F.l:fl.length?g+"-"+fl[0]:"",R=readSec(g,l),b=F.b==="CBSE"?"CBSE":"Matric";
  const T=TEACHERS.filter(t=>!t.left).sort((a,b)=>a.n.localeCompare(b.n));
  const groups=(typeof GROUPS!=="undefined"&&GROUPS[b])||[];
  return `<form data-form="acCreate" class="card acx-form" autocomplete="off">
    <div class="acx-fh"><h2>Add a class</h2><p class="sub">It gets its timetable and attendance registers at once. Students of that class and board are placed into it automatically, with rolls in A–Z order.</p></div>
    <div class="formgrid">
      <div class="field"><label for="acx-g">Class</label><select id="acx-g" name="g" data-chg="acPick" data-k="g">${G().map(x=>`<option value="${x}"${x===g?" selected":""}>${gl(x)}</option>`).join("")}</select></div>
      <div class="field"><label for="acx-l">Section</label>${fl.length?`<input id="acx-l" name="l" list="acx-ls" maxlength="24" autocomplete="off" required value="${esc(l)}" placeholder="For example: ${g}-${fl[0]}"><datalist id="acx-ls">${fl.map(x=>`<option value="${g}-${x}"></option>`).join("")}</datalist>`:`<div class="asc-ro">All 8 sections are taken</div>`}
        <small class="sub">${gl(g)} now: ${CLASSES.filter(c=>gOf(c)===g).map(nameOf).join(", ")||"none"}</small></div>
      <div class="field"><label for="acx-b">Board</label><select id="acx-b" name="b" data-chg="acPick" data-k="b"><option value="Matric"${b==="Matric"?" selected":""}>State Board</option><option value="CBSE"${b==="CBSE"?" selected":""}>CBSE</option></select></div>
      ${SEN(g)?`<div class="field"><label for="acx-gr">Group</label><select id="acx-gr" name="group" required><option value="">Choose the group</option>${groups.map(([k,n])=>`<option value="${k}"${F.group===k?" selected":""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="field"><label for="acx-m">Marks from <span class="sub">(optional)</span></label><input id="acx-m" name="min" type="number" min="0" max="2000" inputmode="numeric" placeholder="0 takes everyone" value="${esc(F.min||"")}"><small class="sub">Marks in Class 10, out of 500</small></div>`:""}
      <div class="field"><label for="acx-ct">Class in-charge <span class="sub">(optional)</span></label><select id="acx-ct" name="ct"><option value="">Choose later</option>${T.map(t=>`<option value="${t.id}"${F.ct===t.id?" selected":""}>${esc(t.n)}${t.ct?" (now "+esc(nameOf(t.ct))+")":""}</option>`).join("")}</select></div>
      <div class="field"><label for="acx-r">Room <span class="sub">(optional)</span></label><input id="acx-r" name="room" maxlength="20" placeholder="For example: Rm 30" value="${esc(F.room||"")}"></div>
    </div>
    <div class="acx-go"><span class="acx-new" data-raw>${fl.length?(R.err?esc(R.err):`New class: <b>${esc(R.show)}</b> · ${bName(b)}`):""}</span><button class="btn primary"${fl.length?"":" disabled"}>Add the class</button></div>
  </form>`;}

function classList(){
  const E=S.ui.acE,fg=S.ui.acG&&CLASSES.some(c=>gOf(c)===S.ui.acG)?S.ui.acG:"all";
  const grades=G().filter(x=>CLASSES.some(c=>gOf(c)===x));
  const T=TEACHERS.filter(t=>!t.left).sort((a,b)=>a.n.localeCompare(b.n));
  const list=CLASSES.filter(c=>fg==="all"||gOf(c)===fg).sort((a,b)=>G().indexOf(gOf(a))-G().indexOf(gOf(b))||a.localeCompare(b));
  const rows=list.map(c=>{const st=STUDENTS.filter(s=>s.cls===c).length,ct=ctOf(c),set=(SECTIONS.set||{})[c]||null;
    const gm=[set&&set.group?grpName(set.group):"",set&&set.min?"from "+set.min+" marks":""].filter(Boolean).join(" · ");
    return `<tr${ct?"":' class="cm-empty"'}>
      <td>${E?`<input class="acx-in" data-acn="n" data-c="${c}" maxlength="24" value="${esc(E.n[c]!=null?E.n[c]:nameOf(c))}" aria-label="Name of ${c}"><small class="sub" data-raw>Code ${c}</small>`:`<b>${esc(c)}</b>`}<div class="sub">${bName(BOARDS[c]||"Matric")}</div></td>
      <td class="num">${st}</td>
      <td><select class="acx-ct" aria-label="Class in-charge of ${esc(c)}" data-chg="cmCt" data-c="${c}"><option value="">— None —</option>${T.map(t=>`<option value="${t.id}"${ct&&ct.id===t.id?" selected":""}>${esc(t.n)}${t.ct&&t.ct!==c?" (now "+esc(t.ct)+")":""}</option>`).join("")}</select></td>
      <td>${E?`<input class="acx-in" data-acn="r" data-c="${c}" maxlength="20" value="${esc(E.r[c]!=null?E.r[c]:roomOf(c))}" aria-label="Room of ${c}">`:esc(roomOf(c)||"—")}</td>
      <td><button type="button" class="linkish acx-gm" data-act="ascSet" data-c="${c}" aria-label="Group and marks of ${esc(c)}">${esc(gm||(SEN(gOf(c))?"Set group":"Any student"))}</button></td>
      <td>${E?"":st?`<span class="sub">Has students</span>`:`<button type="button" class="btn sm" data-act="acDel" data-c="${c}">Remove</button>`}</td></tr>`;});
  const none=CLASSES.filter(c=>!ctOf(c)).length;
  const bar=E?`<button type="button" class="btn" data-act="acEditOff">Cancel</button><button type="button" class="btn primary" data-act="acEditSave">Save all</button>`
    :`${none?`<button type="button" class="btn" data-act="cmAuto">Fill empty class in-charges</button>`:""}<button type="button" class="btn" data-act="acEditOn">✎ Edit names and rooms</button>`;
  if(!CLASSES.length)return `<section class="block acx-list"><div class="acx-empty"><b>No classes yet</b><span class="sub">Add the first class above. Each one appears here, ready for its class in-charge, room, group and marks.</span></div></section>`;
  return `<section class="block acx-list"><div class="acx-eh"><h2>All classes <small>${CLASSES.length} class${CLASSES.length===1?"":"es"}${none?" · "+none+" without a class in-charge":""}</small></h2><div class="row acx-bar">${bar}</div></div>
    ${grades.length>1?`<div class="acx-chips" role="group" aria-label="Show classes">${[["all","All"],...grades.map(x=>[x,x])].map(([v,l])=>`<button type="button" class="acx-chip${fg===v?" on":""}" data-ui="acG:${v}" aria-pressed="${fg===v}">${l}</button>`).join("")}</div>`:""}
    ${E?`<p class="sub">Type the new names and rooms, then press Save all. A name shows on every screen; the code stays in the records. Empty a name to go back to the code.</p>`:`<p class="sub">Change a class in-charge from the list; press the group and marks to change them. Saving group and marks places the students again.</p>`}
    ${table(["Class","Students","Class in-charge","Room","Group and marks",""],rows,760)}</section>`;}

function dutyView(){
  const q=nrm(S.ui.acQ);
  const T0=TEACHERS.filter(t=>!t.left&&(!q||nrm(t.n+" "+t.id+" "+(t.subs||[]).join(" ")).includes(q))).sort((a,b)=>a.n.localeCompare(b.n));
  return `<div class="acx-dh"><div class="field cm-q"><label for="acx-q">Find staff</label><input id="acx-q" type="search" placeholder="Name, code or subject" value="${esc(S.ui.acQ||"")}" data-set="acQ" autocomplete="off"></div>
    <p class="sub">Tick a duty to give it. Roles such as principal, director, admin or an office role are given in <button type="button" class="linkish" data-go="adstaff">Staff and roles</button> → open the person → Change role.</p></div>
    ${T0.length?table(["Teacher","Class in-charge",...DUTY.map(d=>d[1])],T0.map(t=>`<tr><td><b>${esc(t.n)}</b><div class="sub mono">${t.id}${(t.subs||[]).length?" · "+esc(t.subs.join(", ")):""}</div></td><td>${t.ct?esc(t.ct):'<span class="sub">—</span>'}</td>
      ${DUTY.map(([k,l])=>`<td><label class="cm-tog"><input type="checkbox" data-chg="cmDuty" data-id="${t.id}" data-k="${k}"${dutyOn(t,k)?" checked":""}><span class="vh">${l} for ${esc(t.n)}</span></label></td>`).join("")}</tr>`),860)
      :`<p class="sub">No staff match.</p>`}`;}

PAGES.adcls={name:"Classes",icon:"grid",mod:"core",title:"Classes",sub:"Add classes and sections, and give each a class in-charge, room, group and marks. Staff duties are on the second tab.",
  view(){
    if(!ADM())return note("Admin only","This page is for the admin login.","red");
    applyRooms();
    const tab=S.ui.acT==="duty"?"duty":"cls";
    const tabs=subtabs("acT",[["cls","Classes"],["duty","Staff duties"]]);
    return `<div class="acx">${tabs}${tab==="duty"?dutyView():addForm()+classList()}</div>`;
  }};
/* keep the choices while the form redraws */
ACT.acPick=(d,el)=>{const f=el.closest("form"),F=S.ui.acF=S.ui.acF||{};if(f)[...f.elements].forEach(x=>{if(x.name)F[x.name]=x.value;});F[d.k]=el.value;if(d.k==="g")delete F.l;render(true);};
document.addEventListener("input",e=>{if(e.target.id!=="acx-l")return;const f=e.target.form,F=S.ui.acF=S.ui.acF||{};F.l=e.target.value;
  const n=f.querySelector(".acx-new"),R=readSec(f.elements.g.value,F.l);if(n)n.innerHTML=R.err?esc(R.err):`New class: <b>${esc(R.show)}</b> · ${bName(f.elements.b.value)}`;});
FORM.acCreate=d=>{if(!ADM())return;const g=String(d.g||"");if(!G().includes(g)){toast("Choose the class");return;}
  const R=readSec(g,d.l);if(R.err){toast(R.err);return;}const l=R.l,c=g+"-"+l;
  if(SEN(g)&&!d.group){toast("Choose the group for "+c);return;}
  const room=String(d.room||"").trim().slice(0,20),ct=String(d.ct||"");
  if(typeof FORM.ascAddSave!=="function"){toast("The classes tool did not load. Refresh the page.");return;}
  FORM.ascAddSave({g,l,b:d.b==="CBSE"?"CBSE":"Matric",group:d.group,min:d.min});
  if(!CLASSES.includes(c))return;/* the section tool said why */
  if(R.name)SECTIONS.names={...(SECTIONS.names||{}),[c]:R.name};
  if(room){const x=added().find(a=>a.id===c);if(x)x.room=room;else SECTIONS.rooms={...(SECTIONS.rooms||{}),[c]:room};applyRooms();}
  S.ui.acF={g};
  if(ct&&typeof ACT.cmCt==="function")ACT.cmCt({c},{value:ct});
  render(true);if(typeof queueFlush==="function")queueFlush();};
ACT.acDel=d=>{if(!ADM())return;if(STUDENTS.some(s=>s.cls===d.c)){toast("Move the students out of "+d.c+" first");return;}
  openModal(()=>modalFrame("Remove "+esc(d.c)+"?",`<p>${esc(d.c)} has no students. It goes off every class list. You can create it again later.</p>
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="acDelYes" data-c="${esc(d.c)}">Remove ${esc(d.c)}</button></div>`));};
ACT.acDelYes=d=>{if(!ADM())return;closeModal();const ct=ctOf(d.c);if(ct)ct.ct="";if(typeof ACT.ascDel==="function")ACT.ascDel(d);render(true);};
/* ---------- one Edit button: rename every class and room together ---------- */
ACT.acEditOn=()=>{if(!ADM())return;S.ui.acE={n:{},r:{}};render(true);};
ACT.acEditOff=()=>{S.ui.acE=null;render(true);};
document.addEventListener("input",e=>{const d=e.target.dataset,E=S.ui&&S.ui.acE;if(d&&d.acn&&E)E[d.acn][d.c]=e.target.value;});
ACT.acEditSave=()=>{if(!ADM()||!S.ui.acE)return;const E=S.ui.acE,names={...(SECTIONS.names||{})},rooms={...(SECTIONS.rooms||{})},log=[];
  const nb=c=>c.replace("-","\u2011");/* the code itself, in the history: not shown as the name */
  for(const [c,v] of Object.entries(E.n)){if(!CLASSES.includes(c))continue;const t=v.replace(/\s+/g," ").trim();
    if(/[<>|"]/.test(t)){toast("A class name can't have < > | or \"");return;}
    if(t===nameOf(c))continue;if(!t||t===c)delete names[c];else names[c]=t;log.push(nb(c)+" → "+(names[c]?nb(t):nb(c)));}
  const seen=new Map();
  for(const c of CLASSES){const k=(names[c]||c).toLowerCase();if(seen.has(k)){toast("Two classes can't have the same name: "+(names[c]||c));return;}seen.set(k,c);}
  for(const c in names){if(CLASSES.some(x=>x!==c&&x.toLowerCase()===names[c].toLowerCase())){toast(names[c]+" is the code of another class. Choose another name.");return;}}
  for(const [c,v] of Object.entries(E.r)){if(!CLASSES.includes(c))continue;const t=v.replace(/\s+/g," ").trim();if(t===roomOf(c))continue;rooms[c]=t;log.push(nb(c)+" room "+(t||"none"));}
  S.ui.acE=null;if(!log.length){toast("Nothing changed");render(true);return;}
  SECTIONS.names=names;SECTIONS.rooms=rooms;applyRooms();
  audit("Class names and rooms: "+log.join(", "),"Staff only");toast("Saved · "+log.length+" change"+(log.length===1?"":"s"));render(true);if(typeof queueFlush==="function")queueFlush();};
/* a class that is added must not have the name of another; one that is removed takes its name and room along */
{const oa=FORM.ascAddSave;if(oa)FORM.ascAddSave=function(d){const c=d.g+"-"+d.l,x=Object.entries(SECTIONS.names||{}).find(([k,v])=>k!==c&&v.toLowerCase()===c.toLowerCase());
  if(x){toast(c+" is already the name of another class");return;}return oa.apply(this,arguments);};
 const od=ACT.ascDel;if(od)ACT.ascDel=function(d){const r=od.apply(this,arguments);if(!added().some(x=>x.id===d.c)&&!CLASSES.includes(d.c)){let hit=false;["names","rooms"].forEach(k=>{if(SECTIONS[k]&&d.c in SECTIONS[k]){delete SECTIONS[k][d.c];hit=true;}});if(hit&&typeof queueFlush==="function")queueFlush();}return r;};}

/* ---------- show the names: the class code is swapped for its name in what is drawn (every login) ---------- */
{let src=null,re=null,map={};const ATTR=["title","aria-label","placeholder","data-label"],SKIP="script,style,textarea,[data-raw],[contenteditable]";
 const q=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const load=()=>{const N=(typeof SECTIONS!=="undefined"&&SECTIONS.names)||{},k=JSON.stringify(N);if(k===src)return re;src=k;map={...N};const all=Object.keys(N);
   /* names come first, so a name that holds a code ("10-A Ruby") is never changed twice */
   re=all.length?new RegExp("(?<![\\w-])(Class )?("+[...new Set([...Object.values(N),...all])].sort((a,b)=>b.length-a.length).map(q).join("|")+")(?![\\w-])","g"):null;return re;};
 const own=t=>Object.values(map).includes(t);
 const swap=s=>s.replace(re,(m,p,x)=>own(x)||!map[x]?m:(p&&!/^class\b/i.test(map[x])?p:"")+map[x]);
 const text=n=>{const v=n.nodeValue;if(!v||!v.trim()||!n.parentElement||n.parentElement.closest(SKIP))return;const w=swap(v);if(w!==v)n.nodeValue=w;};
 const el=e=>ATTR.forEach(a=>{const v=e.getAttribute(a);if(v){const w=swap(v);if(w!==v)e.setAttribute(a,w);}});
 const walk=r=>{if(r.nodeType===3){text(r);return;}if(r.nodeType!==1)return;el(r);r.querySelectorAll(ATTR.map(a=>"["+a+"]").join(",")).forEach(el);
   const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))text(n);};
 new MutationObserver(l=>{if(!load())return;for(const m of l){if(m.type==="characterData")text(m.target);else m.addedNodes.forEach(walk);}}).observe(document.body,{childList:true,subtree:true,characterData:true});}

/* rooms of added sections, also for everyone else's screens */
{const r0=render;render=function(){applyRooms();return r0.apply(this,arguments);};}
})();
