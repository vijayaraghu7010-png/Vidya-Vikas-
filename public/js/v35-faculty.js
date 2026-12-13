/* v35 · Faculty portal rework
   - Day schedule, homework and class diary, and the payslip block are gone from the faculty menu.
   - Day update: after each period the teacher records the lesson taken (chapter, topic, taught or not).
     The principal (and director) see it in "Lessons taken". Finishing a chapter moves the syllabus tracker on.
   - Syllabus: the admin uploads the syllabus (Excel, CSV or PDF) and it is arranged by class, board and subject.
     Teachers tick chapters in a simple checklist.
   - Attendance: when the forenoon (FN) register is submitted, the afternoon (AN) register is filled with the
     same marks at once; the teacher changes only the children who leave or come late.
   - Salary slips appear in the menu only after the accountant has released a salary. */
(function(){
const page=h=>`<div class="ec-page">${h}</div>`;
const desk=h=>`<div class="ec-desk">${h}</div>`,mob=h=>`<div class="ec-mob">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const nrm=x=>String(x==null?"":x).toLowerCase().replace(/[._:#()\/]+/g," ").replace(/\s+/g," ").trim();
const STATE="Matric",boardName=b=>b==="CBSE"?"CBSE":"State Board";
const gradeOf=c=>String(c).split("-")[0];
const isoNice=iso=>{const d=new Date(iso+"T00:00:00");return isNaN(d)?iso:d.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"});};
const SUBN=s=>s==="Games"?"Games (P.E.)":s;

/* ================= librarian and nurse/counsellor portals removed =================
   The roles stay readable (old records still show their title) but are hidden from every role list and the login page. */
["librarian","nurse"].forEach(k=>{const r=OFFICE_ROLES[k];if(!r)return;delete OFFICE_ROLES[k];
  Object.defineProperty(OFFICE_ROLES,k,{value:{...r,t:r.t+" (no login)",menu:[]},enumerable:false,configurable:true});});

/* ================= HR: staff records and leave only (no payroll, duty roster or training hours) ================= */
if(PAGES.staff){const v=PAGES.staff.view,t0=PAGES.staff.title;
  Object.defineProperty(PAGES.staff,"title",{get:()=>roleKey()==="hr"?"Staff and leave":t0,configurable:true});
  PAGES.staff.view=function(){
    if(roleKey()!=="hr")return v.call(this);
    if(!["records","leave"].includes(S.ui.sftab))S.ui.sftab="records";
    return v.call(this).replace(/<button[^>]*data-ui="sftab:(payroll|duty|training)"[^>]*>[^<]*<\/button>/g,"");};}
if(PAGES.adpay){PAGES.adpay.name="Prepare salary";}

/* ================= menus ================= */
{const old=teacherMenu;teacherMenu=function(u){
  const m=old(u).map(([g,ids])=>[g,ids.filter(i=>!["tsched","thomework"].includes(i))]);
  /* Day update was removed at the school's request (13 Dec 2026) */
  return m;};}
MENUS.parent=MENUS.parent.map(([g,ids])=>[g,ids.filter(i=>i!=="phw")]);
MENUS.student=MENUS.student.map(([g,ids])=>[g,ids.filter(i=>i!=="shw")]);
/* "Lessons taken" (principal, director) showed the day updates, so it is removed with them */
/* the fee structure is edited by the accountant; the Admission cell keeps a read-only sheet of it */
if(OFFICE_ROLES.accounts){const g=OFFICE_ROLES.accounts.menu[0][1];if(!g.includes("acfees"))g.splice(g.indexOf("fees")+1,0,"acfees");}
if(OFFICE_ROLES.admin){const g=OFFICE_ROLES.admin.menu[0][1];if(!g.includes("adsyl"))g.splice(g.indexOf("adallot")+1,0,"adsyl");}
/* salary slips: only once the accountant has released a salary for this person */
const hasSlip=()=>S.user&&typeof PAYRUNS!=="undefined"&&Object.values(PAYRUNS).some(r=>r&&r.status==="released"&&(r.rows||[]).some(x=>x.id===S.user.id));
{const old=menu;menu=function(){return old().map(([g,ids])=>[g,ids.filter(i=>i!=="myslip"||hasSlip())]).filter(([,ids])=>ids.length);};}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{tdayupd:"Day update",plessons:"Lessons",tleave:"Leave"});

/* leave page without the payslip */
if(PAGES.tleave){const v=PAGES.tleave.view;PAGES.tleave.name="Leave";PAGES.tleave.title="Leave and training";
  PAGES.tleave.view=function(){return v.call(this).replace(/<section class="block"><h2>Payslip<\/h2>[\s\S]*?<\/section>/,"").replace(/<section class="block"><h2>How it works<\/h2>[\s\S]*?<\/section>/,"");};}

/* ================= today's periods of a teacher ================= */
function periodsOf(tid,day){
  const own=teacherSlots(tid)[day]||{},out=[];
  const today=day===TODAY.day;
  PIDS.forEach(p=>{
    const x=own[p];
    if(x){const sub=today&&typeof SUBS!=="undefined"&&SUBS[x.cls+"|"+p];if(!sub||sub===tid)out.push({p,cls:x.cls,sub:x.sub});}
    if(today&&typeof SUBS!=="undefined")CLASSES.forEach(c=>{if(SUBS[c+"|"+p]===tid&&!(x&&x.cls===c)){const g=GRID[c][day][p];if(g)out.push({p,cls:c,sub:g.sub,cover:true});}});
  });
  return out;
}
const keyOf=(tid,day,p)=>tid+"|"+DAY_DATE[day]+"|"+p;
const DONE={taught:["Taught","ok"],partly:["Partly taught","warn"],not:["Not taught","bad"]};
const updated=r=>r&&DONE[r.status];
const sylOf=(c,s)=>{try{return SUBJECTS[c].includes(s)?sylInfo(c,s):null;}catch(e){return null;}};

/* ================= teacher: day update ================= */
PAGES.tdayupd={name:"Day update",icon:"check",mod:"teaching",title:"Day update",sub:"After each period, say which lesson you took. The principal sees it the same day.",
  view(){
    const id=me().id,days=DAYS.slice(0,DAYS.indexOf(TODAY.day)+1),day=days.includes(S.ui.duD)?S.ui.duD:TODAY.day;
    const list=periodsOf(id,day),done=list.filter(x=>updated(LESSON_PLANS[keyOf(id,day,x.p)])).length;
    const daySel=`<div class="seg ad-seg du-days">${days.slice(-6).map(d=>`<button class="segbtn${d===day?" on":""}" data-ui="duD:${d}" aria-pressed="${d===day}">${d===TODAY.day?"Today":d} <small>${isoNice(DAY_DATE[d]).replace(/^\w+,?\s*/,"")}</small></button>`).join("")}</div>`;
    if(!list.length)return page(daySel+card(`<div class="empty">No class periods on ${day===TODAY.day?"today":isoNice(DAY_DATE[day])}.</div>`));
    const rows=list.map(x=>{const r=LESSON_PLANS[keyOf(id,day,x.p)]||{},i=sylOf(x.cls,x.sub),k=keyOf(id,day,x.p);
      const ch=r.ch!=null?r.ch:(i?Math.min(i.done,i.total-1):0);
      const chSel=i?`<select data-chg="duCh" data-k="${k}" aria-label="Chapter">${i.chapters.map((t,n)=>`<option value="${n}"${n===ch?" selected":""}>${n+1}. ${esc(t)}${n<i.done?" ✓":""}</option>`).join("")}</select>`:"";
      const st=r.status;
      return `<div class="card du-row${updated(r)?" ok":""}" id="du-${x.p}">
        <div class="du-head"><span class="du-p">${x.p}</span><div class="grow"><b>${esc(SUBN(x.sub))} · ${cl(x.cls)}</b><small>${esc(PTIME[x.p]||"")}${x.cover?" · covering":""}</small></div>${updated(r)?pill(DONE[st][0],DONE[st][1]):pill("Not updated","mute")}</div>
        ${i?`<div class="field"><label>Chapter</label>${chSel}</div>`:""}
        <div class="field"><label for="du-t-${x.p}">${i?"Topic taken today":"What was done"}</label><input id="du-t-${x.p}" data-chg="duTopic" data-k="${k}" value="${esc(r.topic||"")}" placeholder="${i?"e.g. Exercise 3.2, sums 1 to 6":"e.g. Football practice"}" maxlength="160"></div>
        <div class="du-st">${Object.entries(DONE).map(([v,[l]])=>`<button type="button" class="segbtn${st===v?" on":""}" data-act="duSet" data-k="${k}" data-v="${v}" aria-pressed="${st===v}">${l}</button>`).join("")}
          ${i?`<label class="du-fin"><input type="checkbox" data-chg="duFin" data-k="${k}"${r.finish?" checked":""}> Chapter finished</label>`:""}</div>
      </div>`;});
    S.ui.duCtx={id,day,list};
    return page(daySel+`<p class="du-sum"><b>${done} of ${list.length}</b> periods updated${day===TODAY.day?" today":" on "+isoNice(DAY_DATE[day])}. Choose the chapter, write the topic, and tap how it went. It is saved at once.</p>
      <div class="du-list">${rows.join("")}</div>`);
  }};
function rec(k){const {id,day,list}=S.ui.duCtx||{};const p=k.split("|")[2],x=(list||[]).find(y=>y.p===p);if(!x)return null;
  let r=LESSON_PLANS[k];if(!r){const i=sylOf(x.cls,x.sub);r=LESSON_PLANS[k]={by:id,date:DAY_DATE[day],day,p,cls:x.cls,sub:x.sub,ch:i?Math.min(i.done,i.total-1):0,chName:i?i.chapters[Math.min(i.done,i.total-1)]||"":"",topic:"",status:"",finish:false,note:""};}
  r.cls=x.cls;r.sub=x.sub;r.at=TODAY.short+" "+now();r.upd=true;return r;}
function moveSyllabus(r){const i=sylOf(r.cls,r.sub);if(!i)return;const k=r.cls+"|"+r.sub,y=SYLLABUS[k]||(SYLLABUS[k]={done:0,total:i.total});
  if(r.finish&&r.status!=="not"&&r.ch+1>i.done){y.dates=(y.dates||[]).slice(0,i.total);for(let n=i.done;n<=r.ch;n++)y.dates[n]=y.dates[n]||isoNice(r.date).replace(/^\w+,?\s*/,"");y.done=r.ch+1;y.total=i.total;}}
ACT.duCh=(d,el)=>{const r=rec(d.k);if(!r)return;const i=sylOf(r.cls,r.sub);r.ch=+el.value;r.chName=i?i.chapters[r.ch]||"":"";moveSyllabus(r);save();};
ACT.duTopic=(d,el)=>{const r=rec(d.k);if(!r)return;r.topic=String(el.value||"").trim().slice(0,160);if(!r.status)r.status="taught";save();};
ACT.duSet=d=>{const r=rec(d.k);if(!r)return;r.status=d.v;if(d.v==="not")r.finish=false;moveSyllabus(r);
  audit(`Day update: ${r.cls} ${r.sub} period ${r.p} · ${DONE[d.v][0]}${r.chName?" · "+r.chName:""}`,"Staff only");save();};
ACT.duFin=(d,el)=>{const r=rec(d.k);if(!r)return;r.finish=el.checked;if(!r.status)r.status="taught";moveSyllabus(r);if(el.checked)toast("Syllabus moved on: "+(r.chName||"chapter")+" finished");save();};

/* ================= principal and director: lessons taken ================= */
PAGES.plessons={name:"Lessons taken",icon:"book",mod:"teaching",title:"Lessons taken",sub:"What each teacher taught in every period, from their day update.",
  view(){
    const days=DAYS.slice(0,DAYS.indexOf(TODAY.day)+1),day=days.includes(S.ui.plD)?S.ui.plD:TODAY.day,iso=DAY_DATE[day];
    const by=tab("plBy","class"),cf=tab("plC","all");
    const all=[];CLASSES.forEach(c=>PIDS.forEach(p=>{const g=GRID[c][day]&&GRID[c][day][p];if(!g||!g.sub||g.sub==="Break")return;
      const t=(day===TODAY.day&&typeof SUBS!=="undefined"&&SUBS[c+"|"+p])||g.t;if(!t)return;
      const r=LESSON_PLANS[t+"|"+iso+"|"+p];all.push({c,p,sub:g.sub,t,r:updated(r)?r:null});}));
    const rows=all.filter(x=>cf==="all"||x.c===cf);
    const upd=rows.filter(x=>x.r),miss=rows.filter(x=>!x.r);
    const teachersMiss=[...new Set(miss.map(x=>x.t))];
    const daySel=`<div class="seg ad-seg du-days">${days.slice(-6).map(d=>`<button class="segbtn${d===day?" on":""}" data-ui="plD:${d}" aria-pressed="${d===day}">${d===TODAY.day?"Today":d} <small>${isoNice(DAY_DATE[d]).replace(/^\w+,?\s*/,"")}</small></button>`).join("")}</div>`;
    const filt=`<div class="row">${selectUI("plC","Class",[["all","All classes"],...CLASSES.map(x=>[x,cl(x)])],"all")}${selectUI("plBy","Show by",[["class","Class"],["teacher","Teacher"]],"class")}</div>`;
    const line=x=>x.r?`<b>${esc(x.r.chName?(x.r.ch+1)+". "+x.r.chName:"")}</b>${x.r.topic?`<div class="sub">${esc(x.r.topic)}</div>`:""}`:`<span class="sub">No update yet</span>`;
    const st=x=>x.r?pill(DONE[x.r.status][0],DONE[x.r.status][1])+(x.r.finish?" "+pill("Chapter finished","info"):""):pill("Not updated","mute");
    const groups=by==="teacher"?[...new Set(rows.map(x=>x.t))].sort((a,b)=>tname(a).localeCompare(tname(b))).map(t=>[tname(t),rows.filter(x=>x.t===t)]):[...new Set(rows.map(x=>x.c))].map(c=>[cl(c),rows.filter(x=>x.c===c)]);
    const shown=groups.slice(0,+(S.ui.plLim||12));
    return page(daySel+filt+`<div class="grid g3">${stat("Periods",rows.length,isoNice(iso))}${stat("Updated",upd.length,rows.length?Math.round(upd.length/rows.length*100)+"% of periods":"",{tone:upd.length===rows.length?"green":""})}${stat("Not updated",miss.length,teachersMiss.length+" teacher"+(teachersMiss.length===1?"":"s"),{tone:miss.length?"amber":"green"})}</div>
      ${shown.map(([h,l])=>block(esc(h),mob(`<div class="ec-mlist">${l.map(x=>`<div class="ec-mrow"><div><b>${x.p} · ${esc(SUBN(x.sub))}${by==="teacher"?" · "+cl(x.c):" · "+esc(tname(x.t))}</b><span>${x.r?esc((x.r.chName?(x.r.ch+1)+". "+x.r.chName:"")+(x.r.topic?" — "+x.r.topic:"")):"No update yet"}</span></div>${st(x)}</div>`).join("")}</div>`)+
        desk(table(["Period",by==="teacher"?"Class":"Teacher","Subject","Lesson taken","Status"],l.map(x=>`<tr><td class="num">${x.p}</td><td>${by==="teacher"?cl(x.c):esc(tname(x.t))}</td><td>${esc(SUBN(x.sub))}</td><td class="wrap">${line(x)}</td><td>${st(x)}</td></tr>`),760)))).join("")}
      ${groups.length>shown.length?`<button class="btn" data-act="plMore">Show more</button>`:""}
      ${note("Where this comes from","Each teacher fills Day update after their periods: the chapter, the topic, and whether it was taught. A finished chapter also moves the Syllabus tracker on.","blue")}`);
  }};
ACT.plMore=()=>{S.ui.plLim=(+(S.ui.plLim||12))+12;render(true);};

/* ================= attendance: FN register fills the AN register ================= */
{const sub=ACT.submitReg;ACT.submitReg=function(d){
  /* a hand-marked AN register is kept; before the afternoon opens, staff can't have marked it, so it is always refreshed */
  const before=TODAY_REG_AN[d.cls]&&TODAY_REG_AN[d.cls].marked&&!TODAY_REG_AN[d.cls].auto&&!(S.role==="teacher"&&anClosed());
  sub.apply(this,arguments);
  if((d.ses||"FN")!=="FN"||before)return;
  const fn=TODAY_REG[d.cls];if(!fn||!fn.marked)return;
  TODAY_REG_AN[d.cls]={marked:true,auto:true,at:fn.at,by:fn.by,marks:{...fn.marks},...(fn.cover?{cover:fn.cover}:{})};
  if(typeof DRAFT!=="undefined")delete DRAFT[d.cls+"|AN"];
  S.ui.tas="AN";toast("FN saved. The AN register is filled the same way; change only children who leave or arrive late");save();};}
/* AN register: closed for staff until the time set by the admin (1 pm by default) */
const anFromM=()=>{const v=(typeof SYS!=="undefined"&&SYS.anFrom!=null)?String(SYS.anFrom):"13:00";const m=/^(\d{1,2}):(\d{2})$/.exec(v);return m?(+m[1])*60+(+m[2]):0;};
const anText=()=>{const m=anFromM(),h=Math.floor(m/60);return (h%12||12)+":"+String(m%60).padStart(2,"0")+(h<12?" am":" pm");};
const anClosed=()=>S.role==="teacher"&&anFromM()>0&&(new Date().getHours()*60+new Date().getMinutes())<anFromM();
window.vvAnClosed=anClosed;
["mark","allP","submitReg"].forEach(n=>{const f=ACT[n];ACT[n]=function(d){if((d.ses||"FN")==="AN"&&anClosed()){toast("The AN register opens at "+anText()+".");return;}return f.apply(this,arguments);};});
if(PAGES.tattend){const v=PAGES.tattend.view;PAGES.tattend.name="Take attendance";
  PAGES.tattend.sub="Mark the forenoon register once; the afternoon register follows it. Parents of absent children are told at once.";
  /* one tidy toolbar: class, the two sessions with their status, and the actions */
  function toolbar(mine,c,ses){
    const st=k=>{const r=regOf(k)[c]||{};
      if(k==="AN"&&anClosed())return ["lock","Opens at "+anText()];
      if(r.marked&&r.auto)return ["ok","Copied from FN"];
      if(r.marked)return ["ok","Submitted "+(r.at||"")];
      return ["todo","Not marked yet"];};
    const sesBtn=(k,t)=>{const [tone,txt]=st(k);return `<button type="button" class="att-s${ses===k?" on":""}" data-ui="tas:${k}" aria-pressed="${ses===k}"><span class="att-s-t">${t} <small>${k}</small></span><span class="att-s-st ${tone}">${tone==="ok"?"✓ ":tone==="lock"?"🔒 ":""}${esc(txt)}</span></button>`;};
    const R=regOf(ses)[c]||{},closed=ses==="AN"&&anClosed(),dis=closed?" disabled":"";
    const clsSel=mine.length>1?`<select id="ui-tac" data-set="tac">${opts(mine.map(x=>[x,cl(x)+(x===me().ct?" · my class":"")]),c)}</select>`:`<div class="att-one">${cl(c)}${c===me().ct?" <small>my class</small>":""}</div>`;
    return `<div class="card att-bar">
      <div class="att-cls"><label for="ui-tac" class="flabel">Class</label>${clsSel}</div>
      <div class="att-sesw"><span class="flabel">Session</span><div class="att-ses" role="group" aria-label="Session">${sesBtn("FN","Forenoon")}${sesBtn("AN","Afternoon")}</div></div>
      <div class="att-acts"><button class="btn" data-act="allP" data-cls="${c}" data-ses="${ses}"${dis}>Mark all present</button><button class="btn primary" data-act="submitReg" data-cls="${c}" data-ses="${ses}"${dis}>${R.marked&&!R.auto?"Update "+ses:"Submit "+ses} register</button></div>
    </div><!--att-end-->`;
  }
  /* before the afternoon opens, an afternoon register can only be the copy of the forenoon:
     show it that way, so no half-days or "AN: absent" appear that nobody can open yet */
  PAGES.tattend.view=function(){
    const mine=attClasses();if(!mine.length||!anClosed())return draw.call(this);
    const c=mine.includes(S.ui.tac)?S.ui.tac:mine[0],real=TODAY_REG_AN[c];
    if(!real||!real.marked||real.auto)return draw.call(this);
    const fn=TODAY_REG[c]||{};
    TODAY_REG_AN[c]=fn.marked?{marked:true,auto:true,at:fn.at,by:fn.by,marks:{...fn.marks}}:{marked:false,marks:{}};
    const dk=c+"|AN",dr=typeof DRAFT!=="undefined"?DRAFT[dk]:undefined;if(typeof DRAFT!=="undefined")delete DRAFT[dk];
    try{return draw.call(this);}finally{TODAY_REG_AN[c]=real;if(typeof DRAFT!=="undefined"){if(dr)DRAFT[dk]=dr;else delete DRAFT[dk];}}
  };
  function draw(){
    const mine=attClasses();let h=v.call(this);if(!mine.length)return h;
    const c=mine.includes(S.ui.tac)?S.ui.tac:mine[0],ses=tab("tas","FN"),a=TODAY_REG_AN[c];
    /* the old controls and status lines are replaced by the toolbar */
    h=h.replace(/^<div class="row">[\s\S]*?data-act="submitReg"[^>]*>[^<]*<\/button><\/div>/,toolbar(mine,c,ses))
       .replace(/<div class="note t-green"><b>(FN|AN) register submitted<\/b>[\s\S]*?<\/div>/,"")
       .replace(/<p class="sub">(FN|AN) register: marked at[\s\S]*?<\/p>/,"");
    if(anClosed())h=h.replace(/ · AN: (present|absent|late)/g,"");
    if(ses==="AN"&&anClosed()){h=h.replace(/(<button[^>]*data-act="mark"[^>]*data-ses="AN")/g,"$1 disabled");
      return h.replace('<div class="card att-bar">',`<div class="att-msg amber"><b>The afternoon register opens at ${anText()}.</b> ${a&&a.auto?"It already has the forenoon marks; you can change them then.":"You can mark it from then."}</div><div class="card att-bar">`);}
    let msg="";
    if(ses==="AN"&&a&&a.auto)msg=`<div class="att-msg green"><b>Filled from the forenoon register.</b> Change only the children who went home or came late, then press Update AN register.</div>`;
    else if(ses==="FN"&&!(TODAY_REG[c]||{}).marked)msg=`<div class="att-msg blue"><b>Mark once in the morning.</b> The afternoon register is filled with the same marks when you submit.</div>`;
    return h.replace("<!--att-end-->",msg);}}

/* ================= syllabus tracker: a simple checklist for teachers ================= */
PAGES.tsyllabus.sub="Tap the last chapter you finished. The principal sees each class's progress.";
const baseT=PAGES.tsyllabus.view;
PAGES.tsyllabus.view=function(){
  const html=baseT.call(this);                 /* keeps the board note and filtering from v24 */
  const pairs=window.sylPairs?sylPairs():myPairs();
  const head=(html.match(/^<div class="sylboard">[\s\S]*?<\/div>/)||[""])[0];
  if(!pairs.length)return html;
  const k0=pairs.map(([c,s])=>c+"|"+s),open=k0.includes(S.ui.syK)?S.ui.syK:k0[0];
  const chips=`<div class="sy-chips">${pairs.map(([c,s])=>{const i=sylInfo(c,s),k=c+"|"+s;return `<button type="button" class="sy-chip${k===open?" on":""}" data-act="syOpen" data-k="${esc(k)}" aria-pressed="${k===open}"><b>${esc(s)}</b><small>${cl(c)} · ${i.done}/${i.total}</small><i style="width:${i.p}%" class="${i.behind?"bad":""}"></i></button>`;}).join("")}</div>`;
  const [c,s]=open.split("|"),i=sylInfo(c,s),plan=Math.round(SYL_EXPECTED*i.total);
  const when=(SYLLABUS[open]||{}).when||[];
  return page(head+chips+card(`<div class="sy-top"><div><b style="font-size:17px">${esc(s)} · ${cl(c)}</b><div class="sub">${boardName(i.board)}${i.book?" · "+esc(i.book):""}</div></div>${i.behind?pill("Behind plan","bad"):pill("On track","ok")}</div>
      <div class="meter t-${i.behind?"red":"green"}" style="margin:12px 0 6px"><i style="width:${i.p}%"></i></div>
      <div class="sub">${i.done} of ${i.total} chapters finished · the plan is ${plan} by today${i.src!=="school"?" · "+(i.src==="starter"?"starter list from the textbook":"chapter names not added yet"):""}</div>
      <ol class="sy-list">${i.chapters.map((t,n)=>`<li><button type="button" class="sy-ch${n<i.done?" done":n===i.done?" now":""}" data-act="syTo" data-k="${esc(open)}" data-n="${n}" aria-pressed="${n<i.done}"><span class="sy-n">${n<i.done?"✓":n+1}</span><span class="grow"><b>${esc(t)}</b>${n<i.done&&i.dates[n]?`<small>Finished ${esc(i.dates[n])}</small>`:n===i.done?"<small>Teaching now</small>":when[n]?`<small>${esc(when[n])}</small>`:""}</span></button></li>`).join("")}</ol>
      <p class="sub" style="margin-bottom:0">Tap a chapter to mark it and every chapter before it finished. Tap the last finished one again to undo it.${i.src==="school"?"":" The chapter list is uploaded by the admin."}</p>`));
};
ACT.syOpen=d=>{S.ui.syK=d.k;render(true);};
ACT.syTo=d=>{const [c,s]=d.k.split("|"),i=sylInfo(c,s),n=+d.n;
  if(S.role==="teacher"&&typeof staffBoard==="function"){const b=staffBoard(me());if(b!=="both"&&boardOf(c)!==b){toast("That class is on the other board");return;}}
  const nd=n<i.done&&n===i.done-1?n:n+1;if(nd===i.done)return;
  const y=SYLLABUS[d.k]||(SYLLABUS[d.k]={done:0,total:i.total});
  y.dates=(y.dates||[]).slice(0,i.total);for(let x=i.done;x<nd;x++)y.dates[x]=y.dates[x]||TODAY.short;if(nd<i.done)y.dates.length=nd;
  y.done=nd;y.total=i.total;
  audit(`Syllabus ${cl(c)} ${s}: ${nd} of ${i.total} chapters finished`,"Staff only");save();};

/* ================= admin: upload the syllabus ================= */
const ADM=()=>S.role==="office"&&S.okey==="admin";
const SUBJ_ALIAS=[[/^(maths?|mathematics)$/,"Mathematics"],[/^(sci|science|general science)$/,"Science"],[/^(social|social science|social studies|sst|s s)$/,"Social Science"],[/^(eng|english)$/,"English"],[/^(hin|hindi)$/,"Hindi"],
  [/^(tamil|tam)$/,"Tamil"],[/^(evs|environmental studies|environmental science)$/,"EVS"],[/^(cs|computer|computers|computer science|computer sc)$/,"Computer Sc."],[/^(phy|physics)$/,"Physics"],[/^(chem|chemistry)$/,"Chemistry"],
  [/^(bio|biology)$/,"Biology"],[/^(numbers|number work)$/,"Numbers"],[/^(art|art and craft|art & craft|drawing)$/,"Art & Craft"]];
const allSubs=()=>[...new Set(Object.values(SUBJECTS).flat())];
function subOf(v){const t=nrm(v).replace(/&/g,"and");if(!t)return "";for(const [re,s] of SUBJ_ALIAS)if(re.test(t))return s;return allSubs().find(s=>nrm(s).replace(/&/g,"and")===t)||"";}
const ROMAN={i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10,xi:11,xii:12};
function gradeFrom(v){const t=nrm(v).replace(/class|std|standard|grade/g," ").trim();if(/^ukg\b/.test(t))return "UKG";const m=/^(\d{1,2}|[ivx]{1,4})\b/.exec(t);if(!m)return "";const g=/^\d/.test(m[1])?String(+m[1]):String(ROMAN[m[1]]||"");return GRADES.includes(g)?g:"";}
function boardFrom(v){const t=nrm(v);if(/cbse|ncert|central/.test(t))return "CBSE";if(/state|matric|samacheer|tn|tamil ?nadu/.test(t))return STATE;return "";}
const cleanCh=t=>String(t||"").replace(/\s+/g," ").replace(/^(chapter|unit|lesson|ch|prose|poem|poetry|supplementary)\s*[-.:]?\s*\d+\s*[:.\-–)]?\s*/i,"").replace(/^\d+(\.\d+)?\s*[.)\-–:]\s*/,"").trim();
const NOT_CH=/^(s\.?\s*no|sl\.?\s*no|chapter|chapters|unit|units|lesson|lessons|topic|topics|name of the (chapter|lesson|unit|topic)|title|syllabus|contents|marks|periods|month|term|subject|class|total)$/i;
function parseSyl(sheets){
  const groups=new Map(),single=[];
  for(const sh of sheets){
    const g=sh.grid.map(r=>(r||[]).map(x=>String(x==null?"":x).trim()));
    let hi=-1,map={};
    for(let i=0;i<Math.min(g.length,25);i++){const m={};g[i].forEach((c,j)=>{const t=nrm(c);if(!t)return;
        if(m.cls==null&&/^(class|std|standard|grade|class name)$/.test(t))m.cls=j;else if(m.board==null&&/^(board|syllabus|stream|medium)$/.test(t))m.board=j;else if(m.sub==null&&/^subject( name)?$/.test(t))m.sub=j;
        else if(m.no==null&&/^(s ?no|sl ?no|no|unit ?no|chapter ?no|lesson ?no|ch ?no|unit|chapter|lesson)$/.test(t)&&!/name/.test(t))m.no=j;
        else if(m.name==null&&(/^(chapter|lesson|unit|topic|title|content)s?( ?(name|title|names|titles))?$/.test(t)||/^name of the (chapter|lesson|unit|topic)/.test(t)))m.name=j;else if(m.when==null&&/^(month|term|period|months|schedule|week)/.test(t))m.when=j;});
      if(m.name!=null||(m.no!=null&&(m.sub!=null||m.cls!=null))){hi=i;map=m;if(map.name==null&&map.no!=null){map.name=map.no;delete map.no;}break;}}
    const body=hi>=0?g.slice(hi+1):g;
    let curCls="",curSub="",curBoard="";
    for(const r of body){
      if(hi>=0){
        if(map.cls!=null&&r[map.cls])curCls=gradeFrom(r[map.cls])||curCls;
        if(map.sub!=null&&r[map.sub])curSub=subOf(r[map.sub])||r[map.sub];
        if(map.board!=null&&r[map.board])curBoard=boardFrom(r[map.board])||curBoard;
        const t=cleanCh(r[map.name]);if(!t||NOT_CH.test(t)||!/[a-z஀-௿ऀ-ॿ]{3}/i.test(t))continue;
        const when=map.when!=null?r[map.when]:"";
        if(map.cls!=null||map.sub!=null){const k=[curCls,curBoard,curSub].join("|");if(!groups.has(k))groups.set(k,{grade:curCls,board:curBoard,sub:curSub,ch:[],when:[]});const G=groups.get(k);if(!G.ch.includes(t)){G.ch.push(t);G.when.push(when);}}
        else if(!single.some(x=>x.t===t))single.push({t,when});
      }else{
        const cells=r.filter(x=>/[a-z஀-௿ऀ-ॿ]{3}/i.test(x));if(!cells.length)continue;
        const line=cells.join(" ");if(/syllabus|curriculum|academic year|^class\s|standard\s*\d|^subject\b/i.test(line)&&!/^(chapter|unit|lesson)\s*\d/i.test(line))continue;
        const t=cleanCh(cells.sort((a,b)=>b.length-a.length)[0]);if(!t||NOT_CH.test(t)||t.length>120)continue;
        if(!single.some(x=>x.t===t))single.push({t,when:""});
      }
    }
  }
  return {groups:[...groups.values()].filter(x=>x.ch.length),single};
}
const targetsOf=(grade,board,sub)=>CLASSES.filter(c=>gradeOf(c)===grade&&(!board||board==="both"||boardOf(c)===board)&&SUBJECTS[c].includes(sub));
const SU=()=>S.ui.syup||(S.ui.syup={});
PAGES.adsyl={name:"Syllabus",icon:"book",mod:"core",title:"Syllabus",sub:"Upload the syllabus. The ERP puts every chapter in the right class and subject in the syllabus tracker.",
  view(){
    if(!ADM())return page(note("Admin only","The syllabus is uploaded from the admin login.","red"));
    const U=SU();
    let top;
    if(U.busy)top=card(`<div class="empty">Reading ${esc(U.busy)}…</div>`);
    else if(U.done)top=card(`<h3 style="margin-top:0">✓ Syllabus saved</h3><p>${esc(U.done)}</p><button class="btn primary" data-act="syReset">Upload another file</button>`,"sheet");
    else if(!U.res)top=`<div class="card dup-drop"><h3>Upload the syllabus</h3><p class="sub">Excel, CSV or PDF. One file can hold the whole school (columns Class, Subject, Chapter), or one subject's chapter list.</p>
        <label class="btn primary ad-file">Choose file<input type="file" accept=".xlsx,.xls,.csv,.pdf,text/csv,application/pdf" data-chg="syFile" hidden></label><button class="btn" data-act="sySample">Download a sample sheet</button>${U.err?`<p style="color:var(--red)">${esc(U.err)}</p>`:""}</div>`;
    else top=reviewView(U);
    /* what is in the tracker now */
    const b=tab("sylB","all");
    const rows=GRADES.flatMap(g=>[STATE,"CBSE"].flatMap(bd=>{const cs=CLASSES.filter(c=>gradeOf(c)===g&&boardOf(c)===bd);if(!cs.length||(b!=="all"&&b!==bd))return [];
      return [...new Set(cs.flatMap(c=>SUBJECTS[c]))].map(s=>{const c=cs.find(x=>SUBJECTS[x].includes(s));const i=sylInfo(c,s);return {g,bd,s,c,i,n:cs.filter(x=>SUBJECTS[x].includes(s)).length};});}));
    const okN=rows.filter(r=>r.i.src==="school").length;
    return page(top+block(`In the syllabus tracker · ${okN} of ${rows.length} subjects uploaded`,`<div class="row">${selectUI("sylB","Board",[["all","Both boards"],[STATE,"State Board"],["CBSE","CBSE"]],"all")}</div>`+
      mob(`<div class="ec-mlist">${rows.map(r=>`<div class="ec-mrow"><div><b>${r.g==="UKG"?"UKG":"Class "+r.g} · ${esc(r.s)}</b><span>${boardName(r.bd)} · ${r.i.total} chapters</span></div>${r.i.src==="school"?pill("Uploaded","ok"):r.i.src==="starter"?pill("Starter list","info"):pill("Not uploaded","warn")}</div>`).join("")}</div>`)+
      desk(table(["Class","Board","Subject","Chapters","Sections","List",""],rows.map(r=>`<tr><td><b>${r.g==="UKG"?"UKG":"Class "+r.g}</b></td><td>${boardName(r.bd)}</td><td>${esc(r.s)}</td><td class="num">${r.i.total}</td><td class="num">${r.n}</td><td>${r.i.src==="school"?pill("Uploaded","ok"):r.i.src==="starter"?pill("Starter list","info"):pill("Not uploaded","warn")}</td><td><button class="btn sm" data-act="sylEdit" data-k="${esc(r.c+"|"+r.s)}">Edit</button></td></tr>`),780))));
  }};
function reviewView(U){
  const R=U.res,groups=R.groups;
  const head=`<div class="dup-top"><div><b>${esc(U.file)}</b><div class="sub">${groups.length?groups.length+" class-subject lists found":R.single.length+" chapters found"}</div></div><button class="btn" data-act="syReset">Choose another file</button></div>`;
  if(groups.length){
    const bd=U.board||"both";
    const list=groups.map((G,ix)=>{const board=G.board||bd,cs=G.grade&&G.sub?targetsOf(G.grade,board,G.sub):[];const prob=!G.grade?"class not read":!subOf(G.sub)&&!allSubs().includes(G.sub)?`subject "${G.sub}" is not a subject of the school`:!cs.length?"no class of the school has this":"";
      return {G,ix,board,cs,prob};});
    U.plan=list;
    const ok=list.filter(x=>!x.prob);
    return card(head+`${groups.some(G=>!G.board)?`<div class="field" style="max-width:280px;margin-top:10px"><label for="sy-b">Board, where the file doesn't say</label><select id="sy-b" data-chg="syBoard">${opts([["both","Both boards"],[STATE,"State Board"],["CBSE","CBSE"]],bd)}</select></div>`:""}`,"sheet")+
      `<div class="sy-groups">${list.map(x=>`<details class="card sy-g${x.prob?" bad":""}"><summary><b>${x.G.grade?(x.G.grade==="UKG"?"UKG":"Class "+x.G.grade):"?"} · ${esc(x.G.sub||"?")}</b> <span class="sub">${x.board==="both"?"both boards":boardName(x.board)} · ${x.G.ch.length} chapters</span> ${x.prob?pill(x.prob,"bad"):pill("→ "+x.cs.join(", "),"ok")}</summary>
        <ol class="sylol">${x.G.ch.map((t,n)=>`<li>${esc(t)}${x.G.when[n]?` <small class="sub">· ${esc(x.G.when[n])}</small>`:""}</li>`).join("")}</ol></details>`).join("")}</div>
      <div class="row dup-go"><button class="btn primary" data-act="sySave"${ok.length?"":" disabled"}>Put ${ok.length} list${ok.length===1?"":"s"} in the syllabus tracker</button></div>
      ${note("Chapters already finished","Teachers' ticks stay. If a list gets shorter, the count is cut to fit.","blue")}`;
  }
  const grades=GRADES,bd=U.board||STATE,gr=U.grade||"",sub=U.sub||"";
  const subs=gr?[...new Set(CLASSES.filter(c=>gradeOf(c)===gr&&(bd==="both"||boardOf(c)===bd)).flatMap(c=>SUBJECTS[c]))]:[];
  const cs=gr&&sub?targetsOf(gr,bd,sub):[];
  return card(head+`<p class="sub" style="margin-bottom:6px">The file has one chapter list. Say which class and subject it is for.</p>
    <div class="dup-map"><div class="field"><label for="sy-b">Board</label><select id="sy-b" data-chg="syBoard">${opts([[STATE,"State Board"],["CBSE","CBSE"],["both","Both boards"]],bd)}</select></div>
    <div class="field"><label for="sy-g">Class</label><select id="sy-g" data-chg="syGrade">${opts([["","Choose"],...grades.map(g=>[g,g==="UKG"?"UKG":"Class "+g])],gr)}</select></div>
    <div class="field"><label for="sy-s">Subject</label><select id="sy-s" data-chg="sySub">${opts([["","Choose"],...subs.map(s=>[s,s])],sub)}</select></div>
    <div class="field"><label for="sy-bk">Textbook (optional)</label><input id="sy-bk" data-set="syBook" value="${esc(tab("syBook",""))}"></div></div>`,"sheet")+
    card(`<b>${R.single.length} chapters, in this order</b>${cs.length?` <span class="sub">→ ${cs.map(cl).join(", ")}</span>`:""}<ol class="sylol">${R.single.map(x=>`<li>${esc(x.t)}</li>`).join("")}</ol>`)+
    `<div class="row dup-go"><button class="btn primary" data-act="sySave"${cs.length&&R.single.length?"":" disabled"}>Put in the syllabus tracker</button></div>`;
}
ACT.syFile=async(d,el)=>{const f=el.files&&el.files[0];if(!f)return;window.vvSylFile(f);};
window.vvSylFile=async f=>{const U=S.ui.syup={busy:f.name};if(S.page!=="adsyl")go("adsyl");render(true);
  try{const sheets=await window.vvReadSheets(f);const res=parseSyl(sheets);if(!res.groups.length&&!res.single.length)throw new Error("No chapter names were found in the file.");U.res=res;U.file=f.name;
    const g1=gradeFrom(f.name);if(g1)U.grade=g1;const s1=f.name.replace(/\.\w+$/,"").split(/[^a-z&]+/i).map(subOf).find(Boolean);if(s1)U.sub=s1;const b1=boardFrom(f.name);if(b1)U.board=b1;}
  catch(e){U.err=e.message||"The file couldn't be read.";}
  U.busy="";render(true);};
ACT.syReset=()=>{S.ui.syup={};render(true);};
ACT.syBoard=(d,el)=>{SU().board=el.value;render(true);};
ACT.syGrade=(d,el)=>{SU().grade=el.value;SU().sub="";render(true);};
ACT.sySub=(d,el)=>{SU().sub=el.value;render(true);};
function putList(classes,sub,chapters,when,book){
  classes.forEach(c=>{const k=c+"|"+sub,prev=sylInfo(c,sub),y=SYLLABUS[k]||(SYLLABUS[k]={done:0,total:0});
    y.done=Math.min(prev.done,chapters.length);y.chapters=chapters.slice();y.total=chapters.length;y.when=(when||[]).slice(0,chapters.length);if(book!=null)y.book=book;else if(!y.book)y.book="";if(y.dates)y.dates=y.dates.slice(0,y.done);});}
ACT.sySave=()=>{if(!ADM())return;const U=SU();let n=0,cls=0;
  if(U.res.groups.length){(U.plan||[]).filter(x=>!x.prob).forEach(x=>{putList(x.cs,x.G.sub,x.G.ch,x.G.when,null);n++;cls+=x.cs.length;});}
  else{const cs=targetsOf(U.grade,U.board||STATE,U.sub);putList(cs,U.sub,U.res.single.map(x=>x.t),U.res.single.map(x=>x.when),String(tab("syBook","")||"").trim()||null);n=1;cls=cs.length;}
  audit(`Uploaded the syllabus from ${U.file}: ${n} chapter list${n===1?"":"s"} for ${cls} class section${cls===1?"":"s"}`,"Staff only");
  S.ui.syup={done:`${n} chapter list${n===1?"":"s"} put in the syllabus tracker for ${cls} class section${cls===1?"":"s"}. Teachers see them in Syllabus now.`};save();};
ACT.sySample=()=>csvDownload("syllabus-sample.csv",["Class","Board","Subject","Unit No","Chapter Name","Month"],[["10","CBSE","Mathematics","1","Real Numbers","June"],["10","CBSE","Mathematics","2","Polynomials","July"],["10","State Board","Science","1","Laws of Motion","June"]]);
})();
