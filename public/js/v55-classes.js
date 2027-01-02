/* v55 · Classes and sections (Reception) and Exams (exam work)
   - Reception adds sections (11-C …), places students in sections by hand or by a rule
     (marks in the previous class or an exam, group, equal split) and keeps roll numbers A–Z.
   - Exam work creates exams and sets the maximum and pass marks.
   Sections live in SECTIONS {added:[{id,board,by,at}], rules:{"11|Matric":{type,basis,cuts,groups,alpha,auto}}}.
   The server makes the new section's empty timetable and registers, and each new exam's empty mark sheets. */
(function(){
const BASE=[...CLASSES];
const ADM=()=>S.role==="principal"||(S.role==="office"&&["front","hr","admin"].includes(roleKey()))||(S.role==="teacher"&&!!((S.user||{}).duties||{}).adm);
const EXC=()=>S.role==="principal"||roleKey()==="exam";
const gradeOfC=c=>String(c).split("-")[0];
/* 2 Jan 2027 (user's request): a section letter can be used once per board. State Board classes are "1-A"; a new
   CBSE class is "1-A CBSE". (If an old CBSE class already holds the plain "1-A", a State Board 1-A is "1-A State".) */
const secLetter=c=>((/^[^-]+-([A-H])/.exec(String(c))||[])[1]||"");
const bdOf=c=>(BOARDS[c]||"Matric")==="CBSE"?"CBSE":"Matric";
window.vvSecFree=(g,b)=>{const bd=b==="CBSE"?"CBSE":"Matric",used=new Set(CLASSES.filter(c=>gradeOfC(c)===g&&bdOf(c)===bd).map(secLetter));return "ABCDEFGH".split("").filter(x=>!used.has(x));};
window.vvClassId=(g,L,b)=>{const plain=g+"-"+L;if(b==="CBSE")return plain+" CBSE";return CLASSES.includes(plain)&&bdOf(plain)==="CBSE"?plain+" State":plain;};
const nrm=v=>String(v||"").toLowerCase().replace(/\s+/g," ").trim();
const bName=b=>b==="CBSE"?"CBSE":"State Board";
const byName=(a,b)=>String(a.name).localeCompare(String(b.name),"en",{sensitivity:"base"});
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};

/* change records the server also builds (board, timetable, registers, empty mark sheets) without sending them */
function quiet(names,fn){
  const clean=names.filter(n=>typeof SYNC!=="undefined"&&SYNC.snap&&SYNC.snap[n]!==undefined&&JSON.stringify(storeGet(n))===SYNC.snap[n]);
  fn();if(typeof snapAll==="function")snapAll(clean);
}

/* ---------- sections that were added: put them in every class list ---------- */
/* the built-in A and B sections the admin removed (SECTIONS.off): hidden everywhere, their records are kept. One that has students is always shown. */
const isOff=c=>(SECTIONS.off||[]).includes(c)&&!STUDENTS.some(s=>s.cls===c);
function ensureClasses(){
  const added=(SECTIONS.added||[]);
  BASE.forEach(c=>{if(!CLASSES.includes(c))CLASSES.push(c);});
  added.forEach(x=>{const c=x.id;if(CLASSES.includes(c))return;CLASSES.push(c);
    const sis=CLASSES.find(k=>k!==c&&gradeOfC(k)===gradeOfC(c)&&(BOARDS[k]||"Matric")===x.board)||CLASSES.find(k=>k!==c&&gradeOfC(k)===gradeOfC(c))||CLASSES[0];
    SUBJECTS[c]=[...(SUBJECTS[sis]||[])];if(typeof TTQ!=="undefined")TTQ[c]={...(TTQ[sis]||{})};
    if(typeof ROOM!=="undefined"&&!ROOM[c])ROOM[c]="—";
    quiet(["BOARDS","GRID","TODAY_REG","TODAY_REG_AN"],()=>{
      if(!BOARDS[c])BOARDS[c]=x.board;
      if(typeof GRID!=="undefined"&&!GRID[c]&&GRID[sis]){const o={};Object.entries(GRID[sis]).forEach(([d,ps])=>{o[d]={};Object.keys(ps||{}).forEach(p=>{o[d][p]={sub:"Free",t:null};});});GRID[c]=o;}
      if(!TODAY_REG[c])TODAY_REG[c]={marked:false,marks:{}};
      if(typeof TODAY_REG_AN!=="undefined"&&!TODAY_REG_AN[c])TODAY_REG_AN[c]={marked:false,marks:{}};});
  });
  /* a section that was removed */
  for(let i=CLASSES.length-1;i>=0;i--){const c=CLASSES[i];if(BASE.includes(c)?isOff(c):!added.some(x=>x.id===c))CLASSES.splice(i,1);}
  const gi=c=>GRADES.indexOf(gradeOfC(c));CLASSES.sort((a,b)=>gi(a)-gi(b)||a.localeCompare(b));
}
/* every new exam has an empty sheet for every student (the server makes the same) */
function ensureExams(){
  const need=EXAMS.some(E=>!LOCK[E.id]||STUDENTS.some(s=>MARKS[s.id]&&!MARKS[s.id][E.id]));if(!need)return;
  quiet(["LOCK","MARKS"],()=>{EXAMS.forEach(E=>{if(!LOCK[E.id])LOCK[E.id]={};STUDENTS.forEach(s=>{if(MARKS[s.id]&&!MARKS[s.id][E.id])MARKS[s.id][E.id]={};});});});
}
/* teachers' class lists (t.sec) are worked out again when sections or subjects change; that is not a change to send */
{const od=deriveAll;deriveAll=function(){try{ensureClasses();refreshSeniorSubjects();ensureExams();}catch(e){console.error(e);}let r;quiet(["TEACHERS","OFFICE"],()=>{r=od.apply(this,arguments);});return r;};}
try{ensureClasses();refreshSeniorSubjects();}catch(e){}

/* ---------- helpers for placing students ---------- */
const secsOf=(g,b)=>CLASSES.filter(c=>gradeOfC(c)===g&&(BOARDS[c]||"Matric")===b);
const studsOf=(g,b)=>STUDENTS.filter(s=>secsOf(g,b).includes(s.cls));
const keyOf=(g,b)=>g+"|"+b;
/* each section's own settings: SECTIONS.set[c]={group,min}. When a class has them, placement is automatic. */
const SETS=()=>SECTIONS.set||(SECTIONS.set={});
const hasSet=(g,b)=>secsOf(g,b).some(c=>(SECTIONS.set||{})[c]);
const ruleOf=(g,b)=>hasSet(g,b)?{type:"auto",basis:"prev",alpha:true,auto:true}:((SECTIONS.rules||{})[keyOf(g,b)]||null);
const setText=c=>{const x=(SECTIONS.set||{})[c];if(!x)return "";return (x.group?gName(x.group):"Any group")+" · "+(+x.min?"marks "+x.min+" and above":"any marks");};
function score(s,basis){
  if(!basis||basis==="prev")return s.prevMarks==null||s.prevMarks===""?null:+s.prevMarks;
  const m=(MARKS[s.id]||{})[basis]||{},v=subsOf(s).map(x=>m[x]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0):null;
}
const basisName=b=>!b||b==="prev"?"marks in the previous class":((EXAMS.find(e=>e.id===b)||{}).name||b)+" total";
/* where the rule puts one student (st may be a new student not yet saved) */
function placeOne(st,rule,secs,list){
  if(!secs.length)return null;if(secs.length===1||!rule)return secs[0];
  if(rule.type==="marks"){const v=score(st,rule.basis);const cuts=(rule.cuts||[]).filter(c=>secs.includes(c.sec)).sort((a,b)=>b.min-a.min);
    if(v==null)return (cuts[cuts.length-1]||{}).sec||secs[secs.length-1];
    return (cuts.find(c=>v>=c.min)||cuts[cuts.length-1]||{sec:secs[secs.length-1]}).sec;}
  if(rule.type==="group"){const g=(rule.groups||{})[st.group];return secs.includes(g)?g:secs[0];}
  /* automatic: sections of the student's group (or open to any group), then the highest "marks from" they reach; ties go to the smaller section */
  if(rule.type==="auto"){const SET=SECTIONS.set||{};
    let cand=secs.filter(c=>{const x=SET[c];return !x||!x.group||x.group===st.group;});
    const own=cand.filter(c=>st.group&&(SET[c]||{}).group===st.group);if(own.length)cand=own;
    if(!cand.length)return null;
    const L=cand.map(c=>({c,min:+((SET[c]||{}).min)||0})).sort((a,b)=>b.min-a.min),v=score(st,"prev");
    const ok=v==null?[L[L.length-1]]:L.filter(x=>v>=x.min);const top=(ok[0]||L[L.length-1]).min;
    const ties=(ok.length?ok:[L[L.length-1]]).filter(x=>x.min===top).map(x=>x.c);
    if(ties.includes(st.cls))return st.cls;
    if(ties.length>1){const n=c=>(list||STUDENTS).filter(x=>x.cls===c&&x.id!==st.id).length;ties.sort((a,b)=>n(a)-n(b)||a.localeCompare(b));}
    return ties[0];}
  /* group and marks: each section takes one group; inside a group, the highest cut-off the student reaches */
  if(rule.type==="groupmarks"){const L=((rule.gm||{})[st.group]||[]).filter(x=>secs.includes(x.sec)).sort((a,b)=>b.min-a.min);
    if(!L.length)return null;const v=score(st,rule.basis);if(v==null)return L[L.length-1].sec;return (L.find(x=>v>=x.min)||L[L.length-1]).sec;}
  /* equal split: the smallest section first */
  const n=c=>(list||STUDENTS).filter(x=>x.cls===c&&x.id!==st.id).length;return [...secs].sort((a,b)=>n(a)-n(b))[0];
}
/* the whole grade at once */
function planAll(g,b,rule){
  const secs=secsOf(g,b),list=studsOf(g,b),out=new Map();if(!secs.length)return out;
  if(rule.type==="even"||rule.type==="alpha"){
    const order=rule.type==="alpha"?[...list].sort(byName):[...list].sort((x,y)=>(score(y,rule.basis)??-1)-(score(x,rule.basis)??-1)||byName(x,y));
    if(rule.type==="alpha"){const per=Math.ceil(order.length/secs.length);order.forEach((s,i)=>out.set(s.id,secs[Math.min(secs.length-1,Math.floor(i/per))]));}
    else order.forEach((s,i)=>{const r=Math.floor(i/secs.length),k=i%secs.length;out.set(s.id,secs[r%2?secs.length-1-k:k]);});
  }else list.forEach(s=>out.set(s.id,placeOne(s,rule,secs,list)));
  return out;
}
function renumber(c,alpha){const l=STUDENTS.filter(x=>x.cls===c).sort(alpha?byName:(a,b)=>(a.roll||999)-(b.roll||999)||byName(a,b));l.forEach((x,i)=>{if(x.roll!==i+1)x.roll=i+1;});}
function moveTo(s,c){if(s.cls===c)return false;
  [TODAY_REG,typeof TODAY_REG_AN!=="undefined"?TODAY_REG_AN:null].forEach(R=>{if(R&&R[s.cls]&&R[s.cls].marks)delete R[s.cls].marks[s.id];});
  s.cls=c;s.roll=Math.max(0,...STUDENTS.filter(x=>x.cls===c&&x.id!==s.id).map(x=>+x.roll||0))+1;return true;}
window.vvPlace={secsOf,ruleOf,placeOne,renumber,byName};

/* ---------- page: Classes and sections ---------- */
PAGES.acsec={name:"Classes and sections",icon:"grid",mod:"core",title:"Classes and sections",
  sub:"Add a section, choose its group and marks, and save. Students are placed automatically, with rolls in A–Z order.",
  view(){
    const g=GRADES.includes(S.ui.asGr)?S.ui.asGr:"11",boards=["Matric","CBSE"].filter(b=>secsOf(g,b).length||b==="Matric");
    const b=boards.includes(S.ui.asBd)?S.ui.asBd:boards[0],secs=secsOf(g,b),list=studsOf(g,b),rule=ruleOf(g,b),ed=ADM();
    const gl=g==="UKG"?"UKG":"Class "+g;
    const chips=`<div class="asc-chips" role="tablist" aria-label="Class">${GRADES.map(x=>`<button type="button" role="tab" aria-selected="${x===g}" data-ui="asGr:${x}">${x==="UKG"?"UKG":x}</button>`).join("")}</div>
      <div class="asc-chips sm" role="tablist" aria-label="Board">${["Matric","CBSE"].map(x=>`<button type="button" role="tab" aria-selected="${x===b}" data-ui="asBd:${x}">${bName(x)} <small>${secsOf(g,x).length} section${secsOf(g,x).length===1?"":"s"}</small></button>`).join("")}</div>`;
    const ct=c=>(TEACHERS.find(t=>t.ct===c)||{}).n;
    const cards=`<div class="asc-secs">${secs.map(c=>{const st=STUDENTS.filter(x=>x.cls===c),added=(SECTIONS.added||[]).some(x=>x.id===c),az=st.length&&[...st].sort((a,b)=>a.roll-b.roll).every((x,i,arr)=>!i||byName(arr[i-1],x)<=0);
      const grp=SENIOR(c)?groupsFor(c).map(([k,n])=>[n,st.filter(x=>x.group===k).length]).filter(x=>x[1]):[];
      return `<article class="asc-sec"><header><b>${c}</b>${added?`<span class="pill">new</span>`:""}</header>
        <div class="asc-n"><span>${st.length}</span> student${st.length===1?"":"s"}</div>
        <div class="asc-meta">${ct(c)?"Class teacher · "+esc(ct(c)):`<span class="asc-warn">No class teacher yet</span>`}</div>
        ${grp.length?`<div class="asc-grp">${grp.map(([n,k])=>`<span>${esc(n)} <b>${k}</b></span>`).join("")}</div>`:""}
        <div class="asc-set${setText(c)?"":" none"}">${setText(c)?esc(setText(c)):"No settings · takes anyone"}</div>
        <div class="asc-meta">${st.length?(az?"Rolls in A–Z order":"Rolls not in A–Z order"):"No students yet"}</div>
        ${ed?`<div class="asc-acts"><button type="button" class="btn sm primary" data-act="ascSet" data-c="${c}">${setText(c)?"Settings":"Set group and marks"}</button>${setText(c)?`<button type="button" class="btn sm" data-act="ascClr" data-c="${c}" aria-label="Clear the settings of ${c}">Clear</button>`:""}${st.length?`<button type="button" class="btn sm" data-act="ascAZ" data-c="${c}">Number rolls A–Z</button>`:""}${added&&!st.length?`<button type="button" class="btn sm" data-act="ascDel" data-c="${c}">Remove</button>`:""}</div>`:""}</article>`;}).join("")}
      ${ed?`<button type="button" class="asc-add" data-act="ascAdd" data-g="${g}" data-b="${b}"><span aria-hidden="true">+</span>Add a section<small>${gl} · ${bName(b)}</small></button>`:""}</div>`;
    /* the rule */
    const R=rule||{type:"marks",basis:"prev",cuts:secs.map((c,i)=>({sec:c,min:i===secs.length-1?0:400-i*50})),alpha:true,auto:true};
    const T=S.ui.ascType||R.type,exams=EXAMS.filter(e=>STUDENTS.some(s=>Object.values((MARKS[s.id]||{})[e.id]||{}).some(v=>v!=null)));
    const cuts=secs.map((c,i)=>{const cur=(R.cuts||[]).find(x=>x.sec===c);return {sec:c,min:cur?cur.min:i===secs.length-1?0:400-i*50};});
    const auto=hasSet(g,b),stuck=auto?list.filter(s=>!placeOne(s,ruleOf(g,b),secs,list)):[];
    const autoBox=auto?`<div class="asc-auto"><b>Automatic placement is on</b><p>Students go to the section whose group matches theirs, and to the highest "marks from" they reach. Rolls are kept A–Z. New admissions are placed the same way.</p>
      <ul>${secs.map(c=>`<li><b>${c}</b> ${esc(setText(c)||"any group · any marks")} · ${(n=>n+" student"+(n===1?"":"s"))(STUDENTS.filter(x=>x.cls===c).length)}</li>`).join("")}</ul>
      ${stuck.length?`<p class="asc-warn-box">${[...new Set(stuck.map(s=>(groupOf(s)||{}).name||"No group"))].join(", ")} has no section in the settings, so ${stuck.length} student${stuck.length===1?"":"s"} stay where they are. Add a section for it or change a section's settings.</p>`:""}
      ${ed?`<div class="asc-btns"><button type="button" class="btn primary" data-act="ascAuto" data-g="${g}" data-b="${b}">Place everyone again now</button><button type="button" class="btn danger-soft" data-act="ascClrAll" data-g="${g}" data-b="${b}">Clear all</button></div>`:""}</div>`:"";
    const ruleForm0=secs.length<2?note("One section only",`${gl} (${bName(b)}) has one section, so every student goes to ${secs[0]||"it"}. Add a section to place students by a rule.`,"blue"):`
      <form data-form="ascRule" class="asc-rule"><input type="hidden" name="g" value="${g}"><input type="hidden" name="b" value="${b}">
        <fieldset class="asc-types"><legend>Place students by</legend>
          ${[["marks","Marks","A cut-off for each section"],...(SENIOR(secs[0])?[["group","Group","Each group to a section"],["groupmarks","Group and marks","One group per section, by marks inside it"]]:[]),["even","Equal, mixed marks","Same size, toppers spread out"],["alpha","Equal, by name","A–Z, split into equal parts"]].map(([k,l,h])=>`<label class="asc-type"><input type="radio" name="type" value="${k}"${k===T?" checked":""} data-chg="ascType"><span><b>${l}</b><small>${h}</small></span></label>`).join("")}
        </fieldset>
        ${T==="marks"||T==="even"||T==="groupmarks"?`<div class="field"><label for="asc-basis">Marks to use</label><select id="asc-basis" name="basis">${opts([["prev","Marks in the previous class (from admission)"],...exams.map(e=>[e.id,e.name+" · total marks"])],R.basis||"prev")}</select></div>`:""}
        ${T==="marks"?`<div class="asc-cuts">${cuts.map((x,i)=>`<div class="asc-cut"><b>${x.sec}</b>${i===cuts.length-1?`<span>everyone else${secs.length>1?" (below "+(cuts[i-1]?cuts[i-1].min:"")+")":""}</span><input type="hidden" name="min_${x.sec}" value="0">`:`<span>marks of</span><input type="number" name="min_${x.sec}" value="${x.min}" min="0" max="2000" inputmode="numeric" aria-label="Lowest marks for ${x.sec}"><span>or more</span>`}</div>`).join("")}</div>`:""}
        ${T==="groupmarks"?gmForm(secs,R,list):""}
        ${T==="group"?`<div class="asc-cuts">${groupsFor(secs[0]).map(([k,n])=>`<div class="asc-cut"><b>${esc(n)}</b><span>goes to</span><select name="grp_${k}" aria-label="Section for ${esc(n)}">${opts(secs.map(c=>[c,c]),(R.groups||{})[k]||secs[0])}</select></div>`).join("")}</div>`:""}
        <label class="asc-check"><input type="checkbox" name="alpha"${R.alpha!==false?" checked":""}><span>Keep roll numbers in alphabetical order (A–Z) in every section</span></label>
        <label class="asc-check"><input type="checkbox" name="auto"${R.auto!==false?" checked":""}><span>Use this rule for new admissions to ${gl} · ${bName(b)}</span></label>
        ${ed?`<input type="hidden" name="go" value="save"><div class="asc-btns"><button class="btn" onclick="this.form.elements.go.value='save'">Save the rule</button><button class="btn primary" onclick="this.form.elements.go.value='preview'">Preview the placement</button></div>`:""}
      </form>`;
    const ruleForm=auto?autoBox:(ed&&secs.length?`<div class="asc-auto off"><b>Set each section's group and marks</b><p>Press <b>Settings</b> on a section card, choose its group${SENIOR(secs[0])?"":" (Class 11 and 12 only)"} and its "marks from", and save. Students are then placed automatically.</p></div>`:"")+`<details class="asc-more"${S.ui.ascMore?" open":""}><summary>Other ways to place students</summary>${ruleForm0}</details>`;
    /* preview */
    let prev="";const P=S.ui.ascPrev&&S.ui.ascPrev===keyOf(g,b)&&rule;
    if(P){const plan=planAll(g,b,rule),moves=list.filter(s=>plan.get(s.id)&&plan.get(s.id)!==s.cls);
      const counts=secs.map(c=>[c,list.filter(s=>plan.get(s.id)===c).length]);
      prev=`<section class="asc-prev" aria-label="Preview"><header><div><b>Preview · ${moves.length} student${moves.length===1?"":"s"} will move</b><span>${counts.map(([c,n])=>c+": "+n).join(" · ")}${rule.alpha!==false?" · rolls renumbered A–Z":""}</span></div>
        <div class="asc-btns">${ed?`<button type="button" class="btn" data-ui="ascPrev:">Close</button><button type="button" class="btn primary" data-act="ascApply" data-g="${g}" data-b="${b}"${moves.length||rule.alpha!==false?"":" disabled"}>Move ${moves.length} and save</button>`:""}</div></header>
        ${moves.length?table(["Student","Marks used","Now","Goes to"],moves.slice(0,80).map(s=>`<tr><td><b>${esc(s.name)}</b>${groupOf(s)?`<div class="sub">${esc(groupOf(s).name)}</div>`:""}</td><td>${score(s,rule.basis)??"—"}</td><td>${s.cls}</td><td><b>${plan.get(s.id)}</b></td></tr>`)):`<p class="sub">Everyone is already in the right section.</p>`}</section>`;}
    /* by hand */
    const q=nrm(S.ui.ascQ||""),rows=list.filter(s=>!q||nrm(s.name+" "+s.id).includes(q)).sort((x,y)=>x.cls.localeCompare(y.cls)||x.roll-y.roll);
    const manual=`<div class="asc-man-h"><h3>Each student's section</h3><div class="field asc-q"><label class="vh" for="asc-q">Search</label><input id="asc-q" type="search" placeholder="Search a name" value="${esc(S.ui.ascQ||"")}" data-set="ascQ"></div></div>
      ${rows.length?`<div class="asc-tw">${table(["Roll","Student",SENIOR(secs[0]||"")?"Group":"","Previous marks","Section"].filter(Boolean),rows.map(s=>`<tr><td class="mono">${s.roll}</td><td><b>${esc(s.name)}</b><div class="sub mono">${s.id}</div></td>${SENIOR(s.cls)?`<td>${esc((groupOf(s)||{}).name||"—")}</td>`:""}<td>${s.prevMarks!=null?s.prevMarks+(s.prevMax?" / "+s.prevMax:""):"—"}</td>
        <td>${ed&&secs.length>1?`<select data-chg="ascMove" data-id="${s.id}" aria-label="Section for ${esc(s.name)}">${opts(secs.map(c=>[c,c]),s.cls)}</select>`:s.cls}</td></tr>`))}</div>`:`<p class="sub">No students${q?" match":" yet"}.</p>`}`;
    const nSet=secs.filter(c=>(SECTIONS.set||{})[c]).length;
    const steps=ed?`<ol class="asc-steps" aria-label="How it works">
      <li class="${secs.length>1?"done":""}"><b>1</b><span><strong>Add the sections</strong><small>${secs.length} section${secs.length===1?"":"s"} in ${gl} · ${bName(b)}</small></span></li>
      <li class="${nSet?"done":""}"><b>2</b><span><strong>Set each section's ${SENIOR(secs[0]||"")?"group and ":""}marks</strong><small>${nSet?nSet+" of "+secs.length+" set":"Press “Set group and marks” on a section"}</small></span></li>
      <li class="${nSet?"done":""}"><b>3</b><span><strong>Save · students are placed</strong><small>Automatic, with rolls A–Z. New admissions too.</small></span></li>
      ${nSet?`<li class="asc-steps-x"><button type="button" class="btn sm danger-soft" data-act="ascClrAll" data-g="${g}" data-b="${b}">Clear all settings</button></li>`:""}</ol>`:"";
    return `<div class="asc">${chips}${steps}
      ${block(gl+" · "+bName(b)+" · sections",cards)}
      <div class="asc-two"><div>${block("Placement rule",card(ruleForm+(rule?`<p class="asc-saved">Saved rule: ${ruleText(rule)}</p>`:"")))}${prev}</div>
      <div>${block("By hand",card(manual))}</div></div></div>`;
  }};
const gName=k=>((Object.values(GROUPS).flat().find(x=>x[0]===k))||[k,k])[1];
/* one row per group: tick the sections it uses and the lowest marks for each; the lowest section of a group takes the rest */
function gmForm(secs,R,list){
  const G=groupsFor(secs[0]),cnt=k=>list.filter(s=>s.group===k).length,used=G.filter(([k])=>cnt(k)).length;
  const cur=(R.type==="groupmarks"&&R.gm)||{};
  const short=used>secs.length?`<p class="asc-warn-box">${used} groups have students but there are only ${secs.length} sections. Each section takes one group, so add ${used-secs.length} more section${used-secs.length===1?"":"s"} first.</p>`:"";
  return `${short}<div class="asc-gm" style="--n:${secs.length}"><div class="asc-gm-h"><span>Group</span>${secs.map(c=>`<span>${c}</span>`).join("")}</div>
    ${G.map(([k,n])=>`<div class="asc-gm-r"><b>${esc(n)}<small>${cnt(k)} student${cnt(k)===1?"":"s"}</small></b>${secs.map(c=>{const x=(cur[k]||[]).find(y=>y.sec===c);
      return `<label><span class="vh">${esc(n)} in ${c}, lowest marks</span><input type="number" name="gm_${k}_${c}" value="${x?x.min:""}" min="0" max="2000" inputmode="numeric" placeholder="—"></label>`;}).join("")}</div>`).join("")}</div>
    <p class="asc-help">Type the lowest marks for each section a group uses, or 0 for "the rest". Leave a box empty if that section isn't for the group. A section can hold only one group.</p>`;
}
function ruleText(r){
  if(r.type==="marks")return "by "+basisName(r.basis)+": "+(r.cuts||[]).slice().sort((a,b)=>b.min-a.min).map(c=>c.min?c.sec+" from "+c.min:c.sec+" the rest").join(", ")+(r.alpha!==false?" · rolls A–Z":"");
  if(r.type==="group")return "by group"+(r.alpha!==false?" · rolls A–Z":"");
  if(r.type==="groupmarks")return "one group per section, by "+basisName(r.basis)+": "+Object.entries(r.gm||{}).map(([g,L])=>gName(g)+" → "+L.slice().sort((a,b)=>b.min-a.min).map(x=>x.sec+(x.min?" ("+x.min+"+)":"")).join(", ")).join("; ")+(r.alpha!==false?" · rolls A–Z":"");
  return (r.type==="alpha"?"equal sections by name":"equal sections, mixed marks")+(r.alpha!==false?" · rolls A–Z":"");
}
ACT.ascType=(d,el)=>{S.ui.ascType=el.value;render(true);};
FORM.ascRule=d=>{
  if(!ADM())return;const g=d.g,b=d.b,secs=secsOf(g,b);if(secs.length<2)return;
  const type=["marks","group","groupmarks","even","alpha"].includes(d.type)?d.type:"marks";
  const r={type,basis:d.basis||"prev",alpha:!!d.alpha,auto:!!d.auto,by:S.user.id,at:new Date().toISOString()};
  if(type==="marks"){r.cuts=secs.map(c=>({sec:c,min:Math.max(0,parseInt(d["min_"+c],10)||0)}));
    const ms=r.cuts.slice(0,-1).map(c=>c.min);if(ms.some((m,i)=>i&&m>=ms[i-1])){toast("Each section's cut-off must be lower than the one before it");return;}}
  if(type==="groupmarks"){r.gm={};const owner={};let bad="";
    groupsFor(secs[0]).forEach(([k,n])=>{const L=[];secs.forEach(c=>{const v=d["gm_"+k+"_"+c];if(v===""||v==null)return;L.push({sec:c,min:Math.max(0,parseInt(v,10)||0)});
      if(owner[c]&&owner[c]!==n)bad=bad||c+" is chosen for both "+owner[c]+" and "+n+". Each section takes one group only.";owner[c]=n;});
      if(L.length){if(!L.some(x=>x.min===0))L.sort((a,b)=>a.min-b.min)[0].min=0;r.gm[k]=L;}});
    if(bad){toast(bad);return;}
    const need=[...new Set(studsOf(g,b).map(s=>s.group).filter(Boolean))].filter(k=>!r.gm[k]);
    if(need.length){toast("Choose a section for "+need.map(gName).join(", ")+". Add sections if there are not enough.");return;}}
  if(type==="group"){r.groups={};groupsFor(secs[0]).forEach(([k])=>{if(secs.includes(d["grp_"+k]))r.groups[k]=d["grp_"+k];});}
  SECTIONS.rules=SECTIONS.rules||{};SECTIONS.rules[keyOf(g,b)]=r;S.ui.ascType="";
  const go=d.go;
  audit("Placement rule for Class "+g+" ("+bName(b)+"): "+ruleText(r),"Staff only");
  if(go==="preview")S.ui.ascPrev=keyOf(g,b);
  toast(go==="preview"?"Rule saved. Check the preview, then move the students.":"Rule saved");save();
};
ACT.ascApply=d=>{if(!ADM())return;const r=ruleOf(d.g,d.b);if(!r)return;
  const plan=planAll(d.g,d.b,r);let n=0;studsOf(d.g,d.b).forEach(s=>{const c=plan.get(s.id);if(c&&moveTo(s,c))n++;});
  secsOf(d.g,d.b).forEach(c=>renumber(c,r.alpha!==false));S.ui.ascPrev="";
  audit(`Placed Class ${d.g} (${bName(d.b)}) students by the rule: ${n} moved`,"Staff only");toast(n?n+" student"+(n===1?"":"s")+" moved":"Rolls renumbered");deriveAll();save();};
ACT.ascMove=(d,el)=>{if(!ADM())return;const s=sById(d.id);if(!s||!CLASSES.includes(el.value))return;const old=s.cls,r=ruleOf(gradeOfC(old),BOARDS[old]||"Matric");
  if(!moveTo(s,el.value))return;const az=!r||r.alpha!==false;renumber(old,az);renumber(s.cls,az);
  audit(`Moved ${s.name} (${s.id}) from ${old} to ${s.cls}`,"Staff only");toast(s.name+" is now in "+s.cls+" · roll "+s.roll);deriveAll();save();};
ACT.ascAZ=d=>{if(!ADM())return;renumber(d.c,true);audit("Numbered the rolls of "+d.c+" in A–Z order","Staff only");toast("Rolls of "+d.c+" are now in A–Z order");save();};
function setFields(c,b,cur){cur=cur||{};const sen=SENIOR(c);const G=GROUPS[b==="CBSE"?"CBSE":"Matric"];
  return `${sen?`<div class="field"><label for="ass-g">Group</label><select id="ass-g" name="group" required><option value="">Choose the group</option>${G.map(([k,n])=>`<option value="${k}"${k===cur.group?" selected":""}>${esc(n)}</option>`).join("")}</select></div>`:""}
    <div class="field"><label for="ass-m">Marks from</label><input id="ass-m" name="min" type="number" min="0" max="2000" step="1" inputmode="numeric" required value="${cur.min!=null?cur.min:0}"><small class="sub">Marks in the previous class (out of 500). 0 takes everyone.</small></div>`;}
ACT.ascSet=d=>{if(!ADM())return;const c=d.c,b=BOARDS[c]||"Matric";
  openModal(()=>modalFrame("Settings for "+c,`<form data-form="ascSetSave" class="formgrid"><input type="hidden" name="c" value="${c}">${setFields(c,b,(SECTIONS.set||{})[c])}
    <p class="sub full">When you save, every ${gradeOfC(c)==="UKG"?"UKG":"Class "+gradeOfC(c)} ${bName(b)} student is placed again automatically and the rolls are numbered A–Z.</p>
    <div class="field full asc-btns">${(SECTIONS.set||{})[c]?`<button type="button" class="btn" data-act="ascClrM" data-c="${c}">Clear settings</button>`:""}<button class="btn primary">Save and place students</button></div></form>`));};
ACT.ascClrM=d=>{closeModal();ACT.ascClr(d);};
function readSet(c,d){const sen=SENIOR(c),b=BOARDS[c]||"Matric";
  if(sen&&!GROUPS[b==="CBSE"?"CBSE":"Matric"].some(x=>x[0]===d.group))return "Choose the group for "+c;
  const min=d.min===""||d.min==null?0:parseInt(d.min,10);if(!(min>=0&&min<=2000))return "Marks from must be 0 or more";
  return {group:sen?d.group:undefined,min};}
function placeAuto(g,b){const r=ruleOf(g,b);if(!r)return 0;const plan=planAll(g,b,r);let n=0;
  studsOf(g,b).forEach(s=>{const c=plan.get(s.id);if(c&&moveTo(s,c))n++;});secsOf(g,b).forEach(c=>renumber(c,true));return n;}
FORM.ascSetSave=d=>{if(!ADM())return;const c=d.c;if(!CLASSES.includes(c))return;const x=readSet(c,d);if(typeof x==="string"){toast(x);return;}
  SETS()[c]=x.group?{group:x.group,min:x.min}:{min:x.min};
  const g=gradeOfC(c),b=BOARDS[c]||"Matric",n=placeAuto(g,b);closeModal();
  audit("Settings for "+c+": "+setText(c)+" · "+n+" placed","Staff only");toast("Saved · "+(n?n+" student"+(n===1?"":"s")+" placed automatically":"everyone is already in the right section")+" · rolls A–Z");deriveAll();save();};
ACT.ascAuto=d=>{if(!ADM())return;const n=placeAuto(d.g,d.b);audit("Placed Class "+d.g+" ("+bName(d.b)+") students again: "+n+" moved","Staff only");toast(n?n+" moved · rolls A–Z":"Everyone is in the right section");deriveAll();save();};
ACT.ascClr=d=>{if(!ADM())return;const c=d.c;if(!(SECTIONS.set||{})[c])return;delete SETS()[c];
  audit("Cleared the settings of "+c,"Staff only");toast(c+": settings cleared. Its students stay; it now takes any student.");save();};
ACT.ascClrAll=d=>{if(!ADM())return;const L=secsOf(d.g,d.b).filter(c=>(SECTIONS.set||{})[c]);if(!L.length){toast("There are no settings to clear");return;}
  openModal(()=>modalFrame("Clear all settings?",`<p>This clears the group and marks of <b>${L.join(", ")}</b>.</p>
    <p class="sub">No student is moved and no section is removed. Automatic placement stops until you set the sections again.</p>
    <div class="asc-btns"><button type="button" class="btn" data-act="closeModal">Keep them</button><button type="button" class="btn danger" data-act="ascClrAllYes" data-g="${d.g}" data-b="${d.b}">Clear all</button></div>`));};
ACT.ascClrAllYes=d=>{if(!ADM())return;const L=secsOf(d.g,d.b).filter(c=>(SECTIONS.set||{})[c]);L.forEach(c=>{delete SETS()[c];});closeModal();
  audit("Cleared the settings of "+L.join(", "),"Staff only");toast("All settings cleared ("+L.length+" section"+(L.length===1?"":"s")+"). Students stay where they are.");save();};
ACT.ascAdd=d=>{if(!ADM())return;const g=d.g;
  const free=vvSecFree(g,d.b);if(!free.length){toast("Class "+g+" already has 8 "+bName(d.b)+" sections");return;}
  openModal(()=>modalFrame("Add a section",`<form data-form="ascAddSave" class="formgrid"><input type="hidden" name="g" value="${g}">
    <div class="field"><label for="asn-l">Section</label><select id="asn-l" name="l">${opts(free.map(x=>[x,vvClassId(g,x,d.b)]),free[0])}</select></div>
    <div class="field"><label>Board</label><input type="hidden" name="b" value="${d.b}"><div class="asc-ro">${bName(d.b)}</div></div>
    ${setFields(g+"-A",d.b,{min:0})}
    <p class="sub full">When you save, the section is made and every ${g==="UKG"?"UKG":"Class "+g} ${bName(d.b)} student is placed automatically by group and marks, with rolls A–Z. The principal then gives the section a class teacher, and the timetable in-charge fills its timetable.</p>
    <div class="field full"><button class="btn primary">Add the section and place students</button></div></form>`));};
FORM.ascAddSave=d=>{if(!ADM())return;const c=d.id||vvClassId(d.g,d.l,d.b);
  if(CLASSES.includes(c)||!vvSecFree(d.g,d.b).includes(d.l)){toast(c+" is already there");return;}
  if(SENIOR(c)&&!GROUPS[d.b==="CBSE"?"CBSE":"Matric"].some(x=>x[0]===d.group)){toast("Choose the group for "+c);return;}
  /* a built-in section that was removed comes back with its records */
  if(BOARDS[c]&&BOARDS[c]!==(d.b==="CBSE"?"CBSE":"Matric"))BOARDS[c]=d.b==="CBSE"?"CBSE":"Matric";
  if(BASE.includes(c))SECTIONS.off=(SECTIONS.off||[]).filter(x=>x!==c);
  else{SECTIONS.added=SECTIONS.added||[];SECTIONS.added.push({id:c,board:d.b==="CBSE"?"CBSE":"Matric",by:S.user.id,at:new Date().toISOString()});}
  ensureClasses();const x=readSet(c,d);if(typeof x!=="string")SETS()[c]=x.group?{group:x.group,min:x.min}:{min:x.min};
  const n=typeof x==="string"?0:placeAuto(d.g,d.b==="CBSE"?"CBSE":"Matric");
  S.ui.asBd=d.b==="CBSE"?"CBSE":"Matric";closeModal();audit("Added section "+c+" ("+bName(d.b)+")"+(setText(c)?" · "+setText(c):"")+(n?" · "+n+" placed":""),"Staff only");
  toast("Section "+c+" added"+(n?" · "+n+" student"+(n===1?"":"s")+" placed automatically":""));deriveAll();save();};
ACT.ascDel=d=>{if(!ADM())return;if(STUDENTS.some(s=>s.cls===d.c)){toast("Move the students out of "+d.c+" first");return;}
  if(CLASSES.length<2){toast("Keep at least one class");return;}
  if(BASE.includes(d.c))SECTIONS.off=[...new Set([...(SECTIONS.off||[]),d.c])];
  SECTIONS.added=(SECTIONS.added||[]).filter(x=>x.id!==d.c);delete SETS()[d.c];Object.keys(SECTIONS.rules||{}).forEach(k=>{const r=SECTIONS.rules[k];if(r.cuts)r.cuts=r.cuts.filter(x=>x.sec!==d.c);});
  ensureClasses();audit("Removed the empty section "+d.c,"Staff only");toast("Section "+d.c+" removed");deriveAll();save();};

/* ---------- admission: place a new student by the rule, keep rolls A–Z ---------- */
window.effCls=v=>{const m=/^rule:([^|]+)\|(\w+)$/.exec(v||"");return m?(secsOf(m[1],m[2])[0]||v):v;};
window.ruleOptions=()=>{const o=[];GRADES.forEach(g=>["Matric","CBSE"].forEach(b=>{const r=ruleOf(g,b);if(r&&r.auto!==false&&secsOf(g,b).length>1)o.push(["rule:"+g+"|"+b,(g==="UKG"?"UKG":"Class "+g)+" · "+bName(b)+(hasSet(g,b)?" · automatic section (group and marks)":" · section by the rule")]);}));return o;};
{const oa=FORM.acAdmit;if(oa)FORM.acAdmit=async(d,f,e)=>{
  const m=/^rule:([^|]+)\|(\w+)$/.exec(d.cls||"");let az=null;
  if(m){const secs=secsOf(m[1],m[2]),r=ruleOf(m[1],m[2]);const tmp={id:"new",name:d.name,group:d.group,cls:secs[0],prevMarks:d.prevMarks===""?null:+d.prevMarks};
    const pc=placeOne(tmp,r,secs);if(!pc){toast("No section takes "+(gName(d.group)||"this group")+" yet.");return;}
    d.cls=pc;az=r&&r.alpha!==false;toast("Section chosen automatically: "+d.cls);}
  else if(d.cls){const r=ruleOf(gradeOfC(d.cls),BOARDS[d.cls]||"Matric");az=r?r.alpha!==false:null;}
  const before=new Set(STUDENTS.map(s=>s.id));await oa(d,f,e);
  const added=STUDENTS.find(s=>!before.has(s.id));if(added&&az){renumber(added.cls,true);save();}};}

/* ---------- page: Exams (exam work) ---------- */
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const toTxt=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||"");return m?(+m[3])+" "+MON[+m[2]-1]:"";};
const toIso=t=>{const m=/^(\d{1,2}) (\w{3})$/.exec(t||"");if(!m)return "";const mi=MON.indexOf(m[2]);if(mi<0)return "";const y=mi>=5?2026:2027;return y+"-"+String(mi+1).padStart(2,"0")+"-"+String(m[1]).padStart(2,"0");};
/* v78: an exam can be for some classes only (e.grades: ["6","7"]; none = every class) */
const EXG=()=>GRADES.filter(g=>g!=="UKG"&&g!=="LKG"&&CLASSES.some(c=>c.split("-")[0]===g));
const gLab=g=>g==="UKG"?"UKG":"Class "+g;
/* an exam is for some classes (grades) and for one board or both (e.board: "CBSE", "Matric" or none) */
window.examForCls=(e,c)=>!e||((!(e.grades&&e.grades.length)||e.grades.includes(String(c).split("-")[0]))&&(!e.board||(BOARDS[c]||"Matric")===e.board));
const BD_L={"":"All boards",CBSE:"CBSE",Matric:"State Board"};
const bdPick=e=>`<fieldset class="field full ex-board"><legend>Board</legend><div class="seg">${Object.entries(BD_L).map(([v,l])=>`<label class="segbtn${((e&&e.board)||"")===v?" on":""}"><input type="radio" name="board" value="${v}"${((e&&e.board)||"")===v?" checked":""} class="vh"> ${l}</label>`).join("")}</div>
  <small class="sub">Choose a board if only CBSE or only State Board classes write this exam.</small></fieldset>`;
const grTxt0=e=>!(e.grades&&e.grades.length)?"All classes":e.grades.map(gLab).join(", ").replace(/Class (\d+), (?=Class)/g,"Class $1, ");
const grTxt=e=>(e.board?BD_L[e.board]+" · ":"")+grTxt0(e);
const grPick=(e,pfx)=>`<fieldset class="field full ex-grades"><legend>For classes</legend>
  <label class="ex-g all"><input type="checkbox" name="g_all" value="1" data-exall${!(e&&e.grades&&e.grades.length)?" checked":""}> <b>All classes</b></label>
  ${EXG().map(g=>`<label class="ex-g"><input type="checkbox" name="g_${g}" value="1"${e&&e.grades&&e.grades.includes(g)?" checked":""}> ${gLab(g)}</label>`).join("")}
  <small class="sub">Tick "All classes", or only the classes that write this exam.</small></fieldset>`;
const grRead=d=>{if(d.g_all)return null;const l=EXG().filter(g=>d["g_"+g]);return l.length?l:null;};
/* dates: only this academic year, so a year can't get 5 or 6 digits */
const DMIN="2026-06-01",DMAX="2027-05-31";
const okDate=v=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>=DMIN&&v<=DMAX);
const markedN=id=>STUDENTS.filter(s=>Object.values(((MARKS[s.id]||{})[id])||{}).some(v=>v!=null)).length;
PAGES.ecexams={name:"Exams",icon:"cap",mod:"exams",title:"Exams",sub:"Create exams and set their maximum and pass marks. Teachers enter marks out of the maximum set here.",
  view(){const ed=EXC(),E=EXAMS;
    const rows=E.map(e=>{const n=markedN(e.id),pub=(typeof PUBLISHED!=="undefined"&&PUBLISHED[e.id]);
      const acts=ed?`<div class="ex-acts"><button type="button" class="linkbtn" data-act="exEdit" data-id="${e.id}">Edit</button>${!n&&!pub?`<button type="button" class="linkbtn" data-act="exDel" data-id="${e.id}">Delete</button>`:""}</div>`:"";
      return `<tr><td><b>${esc(e.name)}</b><div class="sub mono">${e.id}</div>${acts}</td><td class="num"><b>${e.max}</b></td><td class="num">${e.pass!=null?e.pass:Math.ceil(e.max*.35)}${e.pass==null?` <span class="sub">(35%)</span>`:""}</td>
        <td>${esc(grTxt(e))}</td><td>${esc(e.from||"—")}${e.to?" – "+esc(e.to):""}</td><td>${pill(e.state||"Scheduled",e.state==="Locked"?"green":e.state==="Marks entry"?"amber":"blue")}${pub?" "+pill("Published","green"):""}</td>
        <td class="num">${n?n:"—"}</td></tr>`;});
    const form=ed?card(`<form data-form="exSave" class="formgrid ex-form"><input type="hidden" name="id" value="">
      <div class="field full"><label for="ex-n">Exam name</label><input id="ex-n" name="name" required maxlength="60" placeholder="e.g. Quarterly exam, Model exam 1"></div>
      <div class="field"><label for="ex-m">Maximum marks</label><input id="ex-m" name="max" type="number" min="5" max="200" step="1" required inputmode="numeric" placeholder="e.g. 100"></div>
      <div class="field"><label for="ex-p">Pass marks</label><input id="ex-p" name="pass" type="number" min="0" max="200" step="1" inputmode="numeric" placeholder="35% if empty"></div>
      ${bdPick(null)}${grPick(null)}
      <div class="field"><label for="ex-f">From</label><input id="ex-f" name="from" type="date" min="${DMIN}" max="${DMAX}"></div>
      <div class="field"><label for="ex-t">To</label><input id="ex-t" name="to" type="date" min="${DMIN}" max="${DMAX}"></div>
      <p class="sub full">The exam starts as Scheduled. Every student gets an empty mark sheet for it. Open marks entry from Exam settings, as for the other exams.</p>
      <div class="field full"><button class="btn primary">Create the exam</button></div></form>`):"";
    return `<div class="ex-page"><div>${block("Exams this year",card(`<div class="ex-tw">${table(["Exam","Max","Pass","Classes","Dates","State","Marks in"],rows)}</div>`))}</div>
      <div>${ed?block("Create an exam",form):""}${note("Maximum marks","The maximum can be changed until the first mark is entered. The pass mark can change any time.","blue")}</div></div>`;}};
function examForm(e){return `<form data-form="exSave" class="formgrid"><input type="hidden" name="id" value="${e.id}">
  <div class="field full"><label for="exe-n">Exam name</label><input id="exe-n" name="name" required maxlength="60" value="${esc(e.name)}"></div>
  <div class="field"><label for="exe-m">Maximum marks</label><input id="exe-m" name="max" type="number" min="5" max="200" step="1" required value="${e.max}"${markedN(e.id)?" readonly":""}>${markedN(e.id)?`<small class="sub">Marks are entered, so this stays.</small>`:""}</div>
  <div class="field"><label for="exe-p">Pass marks</label><input id="exe-p" name="pass" type="number" min="0" max="200" step="1" value="${e.pass!=null?e.pass:""}" placeholder="35% if empty"></div>
  ${bdPick(e)}${grPick(e)}
  <div class="field"><label for="exe-f">From</label><input id="exe-f" name="from" type="date" min="${DMIN}" max="${DMAX}" value="${toIso(e.from)}"></div>
  <div class="field"><label for="exe-t">To</label><input id="exe-t" name="to" type="date" min="${DMIN}" max="${DMAX}" value="${toIso(e.to)}"></div>
  <div class="field full"><button class="btn primary">Save</button></div></form>`;}
ACT.exEdit=d=>{const e=EXAMS.find(x=>x.id===d.id);if(e)openModal(()=>modalFrame("Edit "+esc(e.name),examForm(e)));};
FORM.exSave=d=>{if(!EXC())return;
  const name=String(d.name||"").trim().replace(/\s+/g," "),max=parseInt(d.max,10),pass=d.pass===""||d.pass==null?null:parseInt(d.pass,10);
  if(name.length<2){toast("Give the exam a name");return;}
  if(!(max>=5&&max<=200)){toast("Maximum marks must be from 5 to 200");return;}
  if(pass!=null&&!(pass>=0&&pass<=max)){toast("Pass marks must be between 0 and "+max);return;}
  if(!okDate(d.from)||!okDate(d.to)){toast("Choose dates between 1 Jun 2026 and 31 May 2027");return;}
  if(d.from&&d.to&&d.to<d.from){toast("The exam ends before it starts");return;}
  const grades=grRead(d),board=["CBSE","Matric"].includes(d.board)?d.board:null;
  if(EXAMS.some(e=>e.id!==d.id&&e.name.toLowerCase()===name.toLowerCase())){toast("There is already an exam called "+name);return;}
  if(d.id){const e=EXAMS.find(x=>x.id===d.id);if(!e)return;if(max!==e.max&&markedN(e.id)){toast("Marks are entered, so the maximum can't change");return;}
    if((e.board||null)!==board&&markedN(e.id)){toast("Marks are entered, so the board can't change");return;}
    Object.assign(e,{name,max,from:toTxt(d.from)||e.from,to:toTxt(d.to)||e.to});if(grades)e.grades=grades;else delete e.grades;if(board)e.board=board;else delete e.board;if(pass==null)delete e.pass;else e.pass=pass;closeModal();
    audit("Changed the exam "+name+" (max "+max+(pass!=null?", pass "+pass:"")+")","Staff only");toast("Saved");save();return;}
  const id="EX"+Date.now().toString(36).toUpperCase().slice(-6);
  const e={id,name,max,from:toTxt(d.from),to:toTxt(d.to),state:"Scheduled",by:S.user.id,at:new Date().toISOString()};if(pass!=null)e.pass=pass;if(grades)e.grades=grades;if(board)e.board=board;
  EXAMS.push(e);ensureExams();
  audit("Created the exam "+name+" · out of "+max+" · "+grTxt(e),"Staff only");toast(name+" created · "+grTxt(e)+" · out of "+max);save();};
ACT.exDel=d=>{if(!EXC())return;const e=EXAMS.find(x=>x.id===d.id);if(!e)return;if(markedN(e.id)){toast("Marks are entered, so it can't be deleted");return;}
  openModal(()=>modalFrame("Delete "+esc(e.name)+"?",`<p>The exam and its empty mark sheets go away. This can't be undone.</p><div class="row"><button type="button" class="btn" data-act="closeModal">Keep it</button><button type="button" class="btn danger" data-act="exDelYes" data-id="${e.id}">Delete</button></div>`));};
ACT.exDelYes=d=>{if(!EXC())return;const i=EXAMS.findIndex(x=>x.id===d.id);if(i<0)return;const e=EXAMS[i];EXAMS.splice(i,1);closeModal();audit("Deleted the exam "+e.name,"Staff only");toast(e.name+" deleted");save();};

/* the board buttons light up when chosen */
document.addEventListener("change",ev=>{const el=ev.target;if(!(el instanceof HTMLInputElement)||el.name!=="board"||!el.closest(".ex-board,.ec-board"))return;
  el.closest(".seg").querySelectorAll(".segbtn").forEach(l=>l.classList.toggle("on",!!l.querySelector("input:checked")));});
/* ---------- menus ---------- */
const addAfter=(arr,after,id)=>{if(arr.includes(id))return;const i=arr.indexOf(after);arr.splice(i<0?arr.length:i+1,0,id);};
if(OFFICE_ROLES.front)addAfter(OFFICE_ROLES.front.menu[0][1],"acnew","acsec");
if(OFFICE_ROLES.hr)addAfter(OFFICE_ROLES.hr.menu[0][1],"acstu","acsec");
if(OFFICE_ROLES.exam)addAfter(OFFICE_ROLES.exam.menu[0][1],"ecdash","ecexams");
if(MENUS.principal){const g=MENUS.principal.find(([,ids])=>ids.includes("students"));if(g)addAfter(g[1],"students","acsec");}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{acsec:"Sections",ecexams:"Exams"});

/* ---------- class in-charge: add a student to their own class ---------- */
{const A=()=>window.vvAdm||{};const CT=()=>["teacher","principal"].includes(roleKey())&&typeof me==="function"&&me()&&me().ct;
  const ov=PAGES.tclass&&PAGES.tclass.view;
  if(ov)PAGES.tclass.view=function(){const h=ov.apply(this,arguments);if(!CT()||(S.ui.tctab&&S.ui.tctab!=="list"))return h;
    const c=me().ct;
    return `<div class="ct-addbar"><div><b>${(n=>n+" student"+(n===1?"":"s"))(STUDENTS.filter(s=>s.cls===c).length)} in ${c}</b><span>Search a student's name to add them. Every detail comes from the admission form.</span></div>
      <button type="button" class="btn primary" data-act="ctAdd">+ Add a student</button></div>`+h;};
  ACT.ctAdd=()=>{if(!CT())return;const c=me().ct;
    const fixCls=h=>h.replace(/<div class="field full ad-sec-h"><b>Hostel<\/b><\/div>[\s\S]*?<input type="hidden" name="stop"[^>]*>/,"").replace(/<select id="ac-cls" name="cls"[^>]*>[\s\S]*?<\/select>/,`<input type="hidden" name="cls" value="${c}"><div class="asc-ro">${cl(c)} · ${bName(BOARDS[c]||"Matric")}</div>`);
    S.ui.ctPickQ="";S.ui.ctForm=false;
    /* first: search a student Reception already admitted; the full form is only for a child not admitted yet */
    const picker=()=>{const q=nrm(S.ui.ctPickQ||""),g=gradeOfC(c);
      const L=q.length<2?[]:STUDENTS.filter(s=>s.cls!==c&&nrm(s.name+" "+s.id+" "+(s.emis||"")).includes(q)).sort((x,y)=>(gradeOfC(x.cls)===g?0:1)-(gradeOfC(y.cls)===g?0:1)||x.name.localeCompare(y.name)).slice(0,12);
      const here=q.length>=2?STUDENTS.filter(s=>s.cls===c&&nrm(s.name).includes(q)):[];
      return `<div class="ct-pick"><div class="field"><label for="ct-pq">Student's name</label><input id="ct-pq" type="search" data-set="ctPickQ" value="${esc(S.ui.ctPickQ||"")}" placeholder="Type at least 2 letters · or EMIS / admission no." autocomplete="off" autofocus></div>
        ${q.length<2?`<p class="sub">Type the name. The student's details come from the admission form, so there is nothing else to fill.</p>`:
          (L.length||here.length?`<ul class="ct-res">${here.map(s=>`<li><div><b>${esc(s.name)}</b><span>${s.id} · already in ${c}</span></div><span class="pill ok">In your class</span></li>`).join("")}
          ${L.map(s=>{const ok=gradeOfC(s.cls)===g&&(BOARDS[s.cls]||"Matric")===(BOARDS[c]||"Matric");return `<li><div><b>${esc(s.name)}</b><span>${s.id} · now in ${s.cls}${s.group?" · "+esc(gName(s.group)):""}${s.father&&s.father!=="—"?" · father "+esc(s.father):""}</span></div>
            ${ok?`<button type="button" class="btn sm primary" data-act="ctPick" data-id="${s.id}">Add to ${c}</button>`:`<span class="sub">${gradeOfC(s.cls)===g?"Other board":"Another class"} · ask Reception</span>`}</li>`;}).join("")}</ul>`
          :`<p class="sub">No student named “${esc(S.ui.ctPickQ)}”. If the child is not admitted yet, fill the form below.</p>`)}
        <button type="button" class="linkbtn ct-new" data-ui="ctForm:${S.ui.ctForm?"":"1"}">${S.ui.ctForm?"Hide the form":"Not admitted yet? Fill the admission form"}</button></div>`;};
    openModal(()=>modalFrame("Add a student to "+c,picker()+(!S.ui.ctForm?"":`<form data-form="ctAdmit" class="formgrid ct-form">${fixCls(A().stuFields({cls:c},{isNew:true}))}
      <p class="sub full">Bus, hostel and documents are added by Reception. The student gets the next admission number and roll number${(()=>{const r=ruleOf(gradeOfC(c),BOARDS[c]||"Matric");return r&&r.alpha!==false?" (rolls are kept in A–Z order)":"";})()}. A parent login is made at once.</p>
      <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Add the student</button></div></form>`)),{wide:true});
  };
  ACT.ctPick=d=>{if(!CT())return;const c=me().ct,s=STUDENTS.find(x=>x.id===d.id);if(!s)return;
    if(gradeOfC(s.cls)!==gradeOfC(c)||(BOARDS[s.cls]||"Matric")!==(BOARDS[c]||"Matric")){toast(s.name+" is in "+s.cls+". Reception moves students between classes.");return;}
    const old=s.cls;s.cls=c;s.roll=Math.max(0,...STUDENTS.filter(x=>x.cls===c&&x.id!==s.id).map(x=>+x.roll||0))+1;
    const r=ruleOf(gradeOfC(c),BOARDS[c]||"Matric");if(r&&r.alpha!==false)renumber(c,true);
    S.ui.ctPickQ="";closeModal();audit(`Class in-charge moved ${s.name} (${s.id}) from ${old} to ${c}`,"Staff only");
    toast(s.name+" added to "+c+" · roll "+s.roll+" · details from admission");deriveAll();save();};
  FORM.ctAdmit=d=>{if(!CT())return;const c=me().ct;d.cls=c;const bad=A().checkStu(d);if(bad){toast(bad);return;}
    const dup=STUDENTS.find(s=>nrm(s.name)===nrm(d.name)&&s.dob===A().isoToDob(d.dob));
    if(dup&&S.ui.ctDupOk!==dup.id){S.ui.ctDupOk=dup.id;toast(dup.name+" with the same date of birth is already "+dup.id+" in "+dup.cls+". Press Add again if this is a different child");return;}
    const dg=A().digits,sib=STUDENTS.find(s=>dg(s.phone)&&dg(s.phone)===dg(d.phone));
    const st={id:"ST"+(ADM_SEQ++),cls:c,roll:Math.max(0,...STUDENTS.filter(s=>s.cls===c).map(s=>+s.roll||0))+1,house:HOUSES[STUDENTS.length%HOUSES.length],att:100,ability:.6,
      joined:MONTHS[DEMO_NOW.getMonth()]+" "+DEMO_NOW.getFullYear(),photoConsent:true,fromTerm:A().curTerm(),admBy:S.user.id,docs:{}};
    A().applyStu(st,d);delete st.route;delete st.stop;st.hostel=false;
    st.fam=sib?sib.fam:"FAM-"+st.id.slice(2);
    st.pickup=sib?JSON.parse(JSON.stringify(sib.pickup||[])):[{name:st.father!=="—"?st.father:st.mother,rel:"Parent",phone:st.phone,code:String(1000+Math.floor(Math.random()*9000)),ok:true}];
    STUDENTS.push(st);
    const r=ruleOf(gradeOfC(c),BOARDS[c]||"Matric");if(r&&r.alpha!==false)renumber(c,true);
    /* the server makes the empty mark sheets; the class in-charge marks the register */
    quiet(["MARKS"],()=>{MARKS[st.id]={};EXAMS.forEach(e=>{MARKS[st.id][e.id]={};});});
    if(TODAY_REG[c]&&TODAY_REG[c].marks)TODAY_REG[c].marks[st.id]="P";
    S.ui.ctDupOk=null;closeModal();
    audit(`Class in-charge added ${st.name} as ${st.id} in ${c}${sib?" (sibling of "+sib.id+")":""}`,"Staff only");
    toast(st.name+" added · "+st.id+" · roll "+st.roll);deriveAll();save();};
}
})();

/* v78: "All classes" and single classes untick each other */
document.addEventListener("change",ev=>{const t=ev.target;if(!t||!t.closest||!t.closest(".ex-grades"))return;const fs=t.closest(".ex-grades");
  if(t.hasAttribute("data-exall")){if(t.checked)fs.querySelectorAll('input:not([data-exall])').forEach(x=>{x.checked=false;});}
  else{const any=[...fs.querySelectorAll('input:not([data-exall])')].some(x=>x.checked);fs.querySelector("[data-exall]").checked=!any;}});
