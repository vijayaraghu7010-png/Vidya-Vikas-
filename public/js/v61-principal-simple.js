/* v61 · Simpler principal portal (17 Dec 2026, user's list)
   - Students: no Promotion tab.        - My signature: moved into My profile.
   - Health: only the students treated.  - Stores: only the stock.
   - Timetable: view only, simple.       - Exams, On-duty forms (now inside Decisions) and Data requests: removed from the menu.
   - Transport: only the tracking screen. - Other works: a simple board to give and follow up work.
   - Performance: plain-language summary first.  - Decisions: two tabs, one clear list.
   Only the principal's screens change; other logins keep theirs. */
(function(){
const isP=()=>S.role==="principal";
const SUBTABS_RE=/<div class="subtabs" role="tablist">[\s\S]*?<\/div>/;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const nm=id=>{const x=[...TEACHERS,...OFFICE].find(s=>s.id===id);return x?x.n:id||"";};
const forP=(id,fn,meta)=>{const P=PAGES[id];if(!P)return;const v=P.view;P.view=function(){return isP()?fn.apply(this,arguments):v.apply(this,arguments);};
  if(meta)Object.entries(meta).forEach(([k,val])=>{const b=P[k];Object.defineProperty(P,k,{configurable:true,get(){return isP()?val:typeof b==="function"?b():b;}});});};

/* ---------- menu ---------- */
const OFF=["exams","podapp","preq","psign"];
if(MENUS.principal)MENUS.principal=MENUS.principal.map(([g,ids])=>[g,ids.filter(id=>!OFF.includes(id))]).filter(([,ids])=>ids.length);
if(OFFICE_ROLES.hr)OFFICE_ROLES.hr.menu=OFFICE_ROLES.hr.menu.map(([g,ids])=>[g,ids.filter(id=>id!=="hreq")]);
["exams","podapp","preq"].forEach(id=>{const P=PAGES[id];if(!P)return;const v=P.view;P.view=function(){if(isP()){S.page=id==="podapp"?"approvals":"dash";return PAGES[S.page].view.apply(PAGES[S.page],arguments);}return v.apply(this,arguments);};});
if(PAGES.psign){const v=PAGES.psign.view;PAGES.psign.view=function(){if(isP()&&S.page==="psign"){S.page="profile";return PAGES.profile.view.apply(PAGES.profile,arguments);}return v.apply(this,arguments);};}

/* ---------- Students: no promotion ---------- */
{const P=PAGES.students;if(P){const orig=P.view;P.view=function(){if(!isP())return orig.apply(this,arguments);S.ui.sttab="dir";return orig.apply(this,arguments).replace(SUBTABS_RE,"");};}}

/* ---------- My profile: signature ---------- */
if(PAGES.profile){const v=PAGES.profile.view;PAGES.profile.view=function(){const h=v.apply(this,arguments);if(!isP()||!PAGES.psign)return h;
  return h+`<section class="sp-sig"><h3>My signature</h3><p class="sub">It is printed on the circulars and letters you sign.</p>${PAGES.psign.view.call(PAGES.psign)}</section>`;};}

/* ---------- Health: students treated ---------- */
forP("health",function(){
  const q=nrm(S.ui.hq),L=HEALTH.filter(h=>{const s=sById(h.sid)||{};return !q||nrm((s.name||"")+" "+(s.cls||"")+" "+h.what+" "+h.action).includes(q);});
  return `<div class="sp-stats"><div><b>${HEALTH.length}</b><span>Students treated</span></div><div class="${HEALTH.some(h=>h.home)?"bad":""}"><b>${HEALTH.filter(h=>h.home).length}</b><span>Sent home</span></div></div>
    <div class="field sp-q"><label for="sp-hq">Find</label><input id="sp-hq" type="search" value="${esc(S.ui.hq||"")}" data-set="hq" placeholder="Student, class or complaint" autocomplete="off"></div>
    ${L.length?table(["Time","Student","Class","Complaint","Treatment","Sent home"],L.map(h=>{const s=sById(h.sid)||{};return `<tr><td class="mono">${esc(h.time)}</td><td><b>${esc(s.name||h.sid)}</b></td><td>${esc(s.cls||"")}</td><td>${esc(h.what)}</td><td class="wrap">${esc(h.action)}</td><td>${h.home?pill("Yes · parent called","warn"):"No"}</td></tr>`;}),760)
      :note(HEALTH.length?"No record matches":"No student treated","Students treated in the health room appear here.","blue")}`;
},{name:"Students treated",title:"Students treated",sub:"Every student seen in the health room: the complaint, the treatment, and whether they were sent home."});

/* ---------- Stores: stock only ---------- */
forP("services",function(){
  const cats=[...new Set(STOCK.map(x=>x.cat))],f=S.ui.stF||"all";
  const L=STOCK.filter(x=>f==="all"||(f==="low"?x.qty<x.min:x.cat===f));
  const sp=typeof SPORT_ITEMS!=="undefined"?SPORT_ITEMS:[],spRow=x=>Array.isArray(x)?{n:x[0],s:x[1],q:x[2],w:x[3]}:{n:x.name||x.n,s:x.sport||x.s,q:x.qty!=null?x.qty:x.q,w:x.place||x.w};
  const low=STOCK.filter(x=>x.qty<x.min).length;
  return `<div class="sp-stats"><div><b>${STOCK.length}</b><span>Store items</span></div><div class="${low?"bad":""}"><b>${low}</b><span>Running low</span></div>${sp.length?`<div><b>${sp.length}</b><span>Sports items</span></div>`:""}</div>
    <div class="sp-chips">${[["all","All"],["low","Running low"],...cats.map(c=>[c,c])].map(([k,l])=>`<button type="button" class="pv-chip${f===k?" on":""}" data-ui="stF:${esc(k)}" aria-pressed="${f===k}">${esc(l)}</button>`).join("")}</div>
    ${table(["Item","Category","#In stock","#Minimum","Status"],L.map(x=>`<tr><td><b>${esc(x.item)}</b></td><td>${esc(x.cat)}</td><td class="num">${x.qty} ${esc(x.unit||"")}</td><td class="num">${x.min}</td><td>${x.qty<x.min?pill("Running low","bad"):pill("Enough","ok")}</td></tr>`),620)}
    ${sp.length?block("Sports items (kept by the P.E.T)",table(["Item","Sport","#Quantity","Kept in"],sp.map(spRow).map(x=>`<tr><td><b>${esc(x.n)}</b></td><td>${esc(x.s||"")}</td><td class="num">${esc(x.q)}</td><td>${esc(x.w||"")}</td></tr>`),560)):""}`;
},{name:"Stock",title:"Stock",sub:"What is in the store and what is running low."});

/* ---------- Timetable: view only, simple ---------- */
const PER=PERIODS.filter(p=>p[0]!=="Break");
const tm=t=>{const [h,m]=t.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0");};
const nowP=()=>{const d=new Date(),m=d.getHours()*60+d.getMinutes();for(let i=0;i<PERIODS.length;i++){const s=PERIODS[i][1].split(":").map(Number),st=s[0]*60+s[1],nx=PERIODS[i+1]?PERIODS[i+1][1].split(":").map(Number):[s[0],s[1]+45],en=nx[0]*60+nx[1];if(m>=st&&m<en)return PERIODS[i][0];}return "";};
forP("timetable",function(){
  const mode=S.ui.ttM==="t"?"t":"c",day=DAYS.includes(S.ui.ttD)?S.ui.ttD:TODAY.day,live=day===TODAY.day?nowP():"";
  const bdOf=x=>(typeof boardOf==="function"&&boardOf(x)==="CBSE")?"CBSE":"State board",bd=["CBSE","State board"].includes(S.ui.ttB)?S.ui.ttB:"";
  const cls=CLASSES.filter(x=>!bd||bdOf(x)===bd).sort(byNum),c=cls.includes(S.ui.ttC)?S.ui.ttC:cls[0];
  const tBd=id=>CLASSES.some(k=>bdOf(k)===bd&&DAYS.some(d=>Object.values((GRID[k]||{})[d]||{}).some(x=>x&&x.t===id)));
  const T=TEACHERS.filter(t=>!t.left&&(!bd||tBd(t.id))).sort((a,b)=>a.n.localeCompare(b.n)),tid=T.some(t=>t.id===S.ui.ttT)?S.ui.ttT:(T[0]||{}).id;
  const bSel=`<div class="field sp-tt-b"><label for="sp-tb">Board</label><select id="sp-tb" data-set="ttB">${opts([["","Both boards"],["CBSE","CBSE"],["State board","State board"]],bd)}</select></div>`;
  const cellC=p=>{const x=((GRID[c]||{})[day]||{})[p];return x?{a:x.sub,b:x.t?nm(x.t):"",free:false}:{a:"Free",b:"",free:true};};
  const cellT=p=>{for(const k of CLASSES){const x=((GRID[k]||{})[day]||{})[p];if(x&&x.t===tid)return {a:x.sub,b:cl(k),free:false};}return {a:"Free period",b:"",free:true};};
  const cell=mode==="c"?cellC:cellT;
  const rows=PERIODS.map(([p,t])=>{if(p==="Break")return `<li class="sp-tt-brk"><span>${tm(t)}</span><b>Break</b></li>`;const x=cell(p);
    return `<li class="${x.free?"free":""}${live===p?" now":""}"><span class="sp-tt-p"><b>${p}</b><small>${tm(t)}</small></span><span class="sp-tt-s"><b>${esc(x.a)}</b>${x.b?`<small>${esc(x.b)}</small>`:""}</span>${live===p?'<em>Now</em>':""}</li>`;}).join("");
  const busy=mode==="t"?PER.filter(([p])=>!cellT(p).free).length:0;
  return `<div class="sp-tt">
    <div class="seg ad-seg" role="group" aria-label="Show">${[["c","A class"],["t","A teacher"]].map(([k,l])=>`<button class="segbtn${mode===k?" on":""}" data-ui="ttM:${k}" aria-pressed="${mode===k}">${l}</button>`).join("")}</div>
    <div class="sp-tt-pick">${bSel}${mode==="c"?`<div class="field"><label for="sp-tc">Class</label><select id="sp-tc" data-set="ttC">${opts(cls.map(x=>[x,cl(x)]),c)}</select></div>`
      :`<div class="field"><label for="sp-tt">Teacher</label><select id="sp-tt" data-set="ttT">${opts(T.map(t=>[t.id,t.n+" · "+(t.subs||[]).join(", ")]),tid)}</select></div>`}</div>
    <div class="sp-days" role="group" aria-label="Day">${DAYS.map(d=>`<button type="button" class="pv-chip${d===day?" on":""}" data-ui="ttD:${d}" aria-pressed="${d===day}">${d}${d===TODAY.day?" · today":""}</button>`).join("")}</div>
    ${!cls.length&&mode==="c"||!T.length&&mode==="t"?note("Nothing on this board","No "+(mode==="c"?"class":"teacher")+" on "+bd+". Choose another board.","blue"):`<h3 class="sp-tt-h">${esc(mode==="c"?cl(c):nm(tid))} · ${esc(day)}${mode==="t"?` <small>${busy} of ${PER.length} periods teaching</small>`:""}</h3>
    <ol class="sp-tt-list">${rows}</ol>`}
    <p class="sub">The timetable in-charge makes changes. This is the same timetable the teachers and students see.</p></div>`;
},{title:"Timetable",sub:"Pick a board, a class or a teacher, then a day."});

/* ---------- Transport: tracking only ---------- */
forP("transport",function(){return PAGES.trtrack?PAGES.trtrack.view.call(PAGES.trtrack):note("Bus tracking","Bus tracking is not available.","blue");},
  {name:"Bus tracking",title:"Bus tracking",sub:"Where the school buses are. Live tracking switches on when GPS devices are fitted."});

/* ---------- Other works: a simple board ---------- */
const OWS=w=>w.status==="submitted"?"check":["closed","approved","done"].includes(w.status)?"done":"doing";
const dueTxt=w=>typeof isoShort==="function"&&/^\d{4}-/.test(String(w.due))?isoShort(w.due):String(w.due||"");
const late=w=>typeof owOverdue==="function"&&owOverdue(w);
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);};
const IDEAS=["Event duty","Prepare a report","Exam invigilation","Club or activity","Competition training","Records check"];
forP("otherworks",function(){
  const col=k=>OTHER_WORKS.filter(w=>OWS(w)===k);const open=S.ui.owNew;
  const load=id=>OTHER_WORKS.filter(w=>w.to===id&&OWS(w)!=="done").length;
  const card=w=>`<article class="sp-ow${late(w)&&OWS(w)!=="done"?" late":""}"><b>${esc(w.title)}</b><span class="sub">${esc(nm(w.to))} · due ${esc(dueTxt(w))}${late(w)&&OWS(w)!=="done"?" · <span class=\"pv-bad\">late</span>":""}</span>
    ${w.details?`<p>${esc(w.details)}</p>`:""}${w.report?`<p class="sp-ow-r">📎 ${fileLink(w.report.file?{id:w.report.file,name:w.report.name}:null,w.report.name)}${w.report.notes?" · "+esc(w.report.notes):""}</p>`:""}
    ${w.comments&&OWS(w)!=="check"?`<p class="sub">${esc(w.comments)}</p>`:""}
    ${OWS(w)==="check"?`<div class="sp-ow-a"><button class="btn sm primary" data-act="spOwOk" data-id="${w.id}">Accept</button><button class="btn sm" data-act="spOwBack" data-id="${w.id}">Send back</button></div>`:""}</article>`;
  const form=`<form data-form="spOwSave" class="sp-owf">
    <div class="field"><label for="ow-t">Work</label><input id="ow-t" name="title" required maxlength="120" value="${esc(S.ui.owIdea||"")}" placeholder="What should be done?"></div>
    <div class="sp-ideas">${IDEAS.map(x=>`<button type="button" class="pv-chip" data-ui="owIdea:${esc(x)}">${esc(x)}</button>`).join("")}</div>
    <div class="field"><label for="ow-to">Give to</label><select id="ow-to" name="to" required><option value="">Choose a teacher</option>${opts(TEACHERS.filter(t=>!t.left).sort((a,b)=>load(a.id)-load(b.id)||a.n.localeCompare(b.n)).map(t=>[t.id,t.n+" · "+(load(t.id)?load(t.id)+" open work"+(load(t.id)>1?"s":""):"free")]))}</select></div>
    <div class="field"><span class="flabel">Due</span><div class="sp-due">${[["1","Tomorrow"],["3","In 3 days"],["7","In a week"]].map(([n,l])=>`<label><input type="radio" name="dueIn" value="${n}"${n==="3"?" checked":""}> ${l}</label>`).join("")}<label><input type="radio" name="dueIn" value="pick"> Date: <input type="date" name="due" min="${addDays(0)}"></label></div></div>
    <div class="field"><label for="ow-d">Details (optional)</label><textarea id="ow-d" name="details" rows="2" maxlength="600"></textarea></div>
    <div class="field"><label for="ow-f">File (optional)</label><input id="ow-f" type="file" name="file"></div>
    <div class="row"><button type="button" class="btn" data-ui="owNew:">Cancel</button><button class="btn primary">Give the work</button></div></form>`;
  return `<div class="sp-owtop">${open?"":`<button class="btn primary" data-ui="owNew:1">＋ Give a work</button>`}<span class="sub">The teacher sees it on their Other works page and sends a report when done.</span></div>
    ${open?`<section class="card sp-owform"><h3>Give a work</h3>${form}</section>`:""}
    <div class="sp-board">${[["check","Report sent · check it"],["doing","Being done"],["done","Done"]].map(([k,l])=>{const L=col(k);return `<section class="sp-col sp-${k}"><header><b>${l}</b><span>${L.length}</span></header>${L.length?L.map(card).join(""):`<p class="sub">Nothing here.</p>`}</section>`;}).join("")}</div>`;
},{title:"Other works",sub:"Give extra work to a teacher and follow it to the end."});
FORM.spOwSave=async(d,f)=>{if(!isP())return;if(!d.to){toast("Choose a teacher");return;}if(!String(d.title||"").trim()){toast("Write the work");return;}
  const due=d.dueIn==="pick"?d.due:addDays(+d.dueIn||3);if(!due){toast("Choose the due date");return;}
  await FORM.owAllot({to:d.to,title:String(d.title).trim(),details:d.details||"",due,file:d.file},f);S.ui.owNew="";S.ui.owIdea="";save();};
ACT.spOwOk=d=>{const w=OTHER_WORKS.find(x=>x.id===d.id);if(!w||!isP())return;w.status="closed";w.comments="Accepted.";message(nm(w.to),`Your report "${w.title}" was accepted`,"App","work");audit("Accepted the report for "+w.title,"Staff only");toast("Accepted · "+nm(w.to)+" is told");save();};
ACT.spOwBack=d=>{const w=OTHER_WORKS.find(x=>x.id===d.id);if(!w)return;openModal(()=>modalFrame("Send back: "+esc(w.title),`<form data-form="spOwBackSave" class="formgrid"><input type="hidden" name="id" value="${w.id}">
  <div class="field full"><label for="ob-c">What needs changing?</label><textarea id="ob-c" name="c" rows="3" required maxlength="500"></textarea></div>
  <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Send back</button></div></form>`));};
FORM.spOwBackSave=d=>{const w=OTHER_WORKS.find(x=>x.id===d.id);if(!w||!isP())return;const c=String(d.c||"").trim();if(!c){toast("Write what needs changing");return;}
  w.status="returned";w.comments=c;message(nm(w.to),`Your report "${w.title}" needs changes: ${c}`,"App","work");audit("Sent back the report for "+w.title,"Staff only");closeModal();toast("Sent back · "+nm(w.to)+" is told");save();};

/* ---------- Decisions: two tabs, one list ---------- */
if(PAGES.approvals){const v=PAGES.approvals.view;PAGES.approvals.view=function(){if(!isP())return v.apply(this,arguments);
  if(!["desk","done"].includes(S.ui.pcv))S.ui.pcv="desk";
  const n=(()=>{try{return typeof badge==="function"?(String(badge("approvals")).match(/\d+/)||[0])[0]:0;}catch(e){return 0;}})();
  const tabs=`<div class="pc-tabs" role="tablist">${[["desk","Waiting for you"+(+n?" · "+n:"")],["done","Decided"]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${S.ui.pcv===k}" class="${S.ui.pcv===k?"on":""}" data-ui="pcv:${k}">${l}</button>`).join("")}</div>`;
  return `<div class="sp-dec">`+v.apply(this,arguments).replace(/<div class="pc-tabs" role="tablist">[\s\S]*?<\/div>/,tabs)+`</div>`;};}

/* ---------- Performance: the summary in plain words first ---------- */
if(PAGES.pana){const v=PAGES.pana.view;PAGES.pana.view=function(){let h=v.apply(this,arguments);if(S.role!=="principal"&&S.role!=="director")return h;
  /* the rarely used filters fold away */
  h=h.replace(/(<div class="pv-filt pv-af">)([\s\S]*?)(<div class="field"><label for="pa-b">[\s\S]*?<\/div>)([\s\S]*?)(<div class="field"><label for="pa-g">|<\/div>(?=\s*<div class="pv-filt">)|<\/div>$)/,(m,a,b,c,d,e)=>`${a}<details class="sp-more"><summary>Year and exam</summary><div class="sp-more-in">${b}${d}</div></details>${c}${e}`);
  if((S.ui.paV||"all")!=="all")return h;
  const sum=window.vvPerfSummary?window.vvPerfSummary():null;if(!sum)return h;
  return h.replace(/<div class="pv-kpis">/,`<div class="sp-says">${sum}</div><div class="pv-kpis">`);};}
window.vvPerfSummary=function(){
  const EX=new Map((EXAMS||[]).map(e=>[e.id,e])),R=[];
  STUDENTS.forEach(s=>Object.entries(MARKS[s.id]||{}).forEach(([ex,subs])=>{const E=EX.get(ex);if(!E)return;Object.entries(subs||{}).forEach(([sub,v])=>{if(v==null||v===""||isNaN(+v))return;R.push({s,cls:s.cls,sub,p:+v*100/(E.max||100)});});}));
  if(!R.length)return "";
  const av=l=>Math.round(l.reduce((a,b)=>a+b,0)/l.length);
  const by=(f)=>{const m=new Map();R.forEach(r=>{const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r.p);});return [...m.entries()].map(([k,l])=>[k,av(l)]).sort((a,b)=>b[1]-a[1]);};
  const cls=by(r=>r.cls),sub=by(r=>r.sub);
  const weak=[...new Set(R.filter(r=>r.p<35).map(r=>r.s.id))].length;
  const items=[["good","Best class",`${cls[0][0]} · ${cls[0][1]}%`],["bad","Class that needs help",`${cls[cls.length-1][0]} · ${cls[cls.length-1][1]}%`],
    ["good","Strongest subject",`${sub[0][0]} · ${sub[0][1]}%`],["bad","Weakest subject",`${sub[sub.length-1][0]} · ${sub[sub.length-1][1]}%`],
    [weak?"bad":"good","Students below 35% in a subject",weak?weak+" students · see the list below":"None"]];
  return `<h3>In short</h3><ul>${items.map(([t,k,v])=>`<li class="${t}"><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul>`;};
})();
