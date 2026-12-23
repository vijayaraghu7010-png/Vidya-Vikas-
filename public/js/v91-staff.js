"use strict";
/* v91 · staff requests, papers from the taught syllabus, easier result publishing, class tests (23 Dec 2026, user's request)
   1. Leave → "Permission request": casual, sick or a half-day permission (no earned leave here),
      a request tracker that shows where each request is, and a history of this month that clears itself when the month ends
      (the office's leave register keeps every decision for pay and records).
   2. Question papers use only the chapters the teacher has finished in Syllabus (and the ticked parts of the chapter in progress).
   3. Result publish: a step guide with the one next thing to do, "remind everyone", and a check before publishing.
   4. Class tests: a teacher names a test, enters the marks and publishes them to the class's students and parents. */
(function(){
const ymOf=d=>{const x=d instanceof Date?d:new Date(d);return isNaN(x)?"":x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0");};
const realToday=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const thisYm=()=>ymOf(new Date());
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const short=iso=>{const d=new Date(iso);return isNaN(d)?String(iso||""):d.getDate()+" "+MON[d.getMonth()];};
const monthName=ym=>{const [y,m]=String(ym).split("-").map(Number);return ["January","February","March","April","May","June","July","August","September","October","November","December"][m-1]+" "+y;};

/* ===================================================== 1 · permission request ===================================================== */
if(PAGES.tleave){
const T=PAGES.tleave;
T.name="Permission request";T.title="Permission request";T.icon=T.icon||"leave";
T.sub="Ask for leave or a half-day permission, and follow each request until it is decided.";
/* the month a request belongs to: the day it was asked (older requests: their leave date) */
const reqYm=a=>{const d=a.data||{};if(d.on)return ymOf(d.on);
  const m=/(\d{1,2})\s+([A-Za-z]{3})/.exec(String(d.from||""));if(!m)return "";const mi=MON.indexOf(m[2][0].toUpperCase()+m[2].slice(1,3).toLowerCase());if(mi<0)return "";
  const now=new Date();const y=mi>now.getMonth()?now.getFullYear()-1:now.getFullYear();return y+"-"+String(mi+1).padStart(2,"0");};
const mine=()=>APPROVALS.filter(a=>a.type==="leave"&&(a.data||{}).staff===me().id);
const kindOf=d=>d.half?`Half-day permission · ${d.half==="FN"?"forenoon":"afternoon"}`:({CL:"Casual leave",SL:"Sick leave",EL:"Earned leave"}[d.type]||"Leave");
const WHO={principal:"Principal",director:"Director",hr:"HR office"};
function steps(a){
  const chain=a.chain||["principal"],done=a.status==="done",ok=done&&a.result==="Approved";
  const st=[{l:"Applied",s:"done",d:a.raised||""}];
  chain.forEach((r,i)=>{let s="todo";
    if(i<(a.step||0))s="done";
    else if(i===(a.step||0)){s=done?(ok?"done":"bad"):"now";}
    if(done&&ok)s="done";
    st.push({l:WHO[r]||r,s,d:s==="now"?"checking it":s==="bad"?"not approved":s==="done"?"approved":"next"});});
  st.push({l:done?(ok?"Approved":"Not approved"):"Decision",s:done?(ok?"done":"bad"):"todo",d:done?("by "+(a.doneBy||"—")):"waiting"});
  return `<ol class="lv-steps">${st.map(x=>`<li class="${x.s}"><i aria-hidden="true">${x.s==="done"?"✓":x.s==="bad"?"✕":x.s==="now"?"…":""}</i><b>${esc(x.l)}</b><small>${esc(x.d)}</small></li>`).join("")}</ol>`;}
const reqCard=a=>{const d=a.data||{};const back=a.back&&a.back.note?`<p class="sub" style="margin:6px 0 0">Note: ${esc(a.back.note)}</p>`:"";
  return `<div class="lv-req"><div class="row c" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(kindOf(d))}</b><div class="sub">${esc(d.from||"")}${d.to&&d.to!==d.from?" to "+esc(d.to):""} · ${d.days===0.5?"half a day":d.days+" day"+(d.days>1?"s":"")} · ${esc(d.reason||"")}</div></div>
    ${a.status==="done"?pill(a.result,a.result==="Approved"?"ok":"bad"):pill("Waiting · "+(WHO[(a.chain||[])[a.step||0]]||"principal"),"warn")}</div>${steps(a)}${back}<div class="sub" style="margin-top:4px">${esc(a.id)}</div></div>`;};
T.view=function(){
  const u=me(),b=LEAVE_BAL[u.id]||{CL:0,SL:0},list=mine(),ym=thisYm();
  const open=list.filter(a=>a.status!=="done");
  const month=list.filter(a=>a.status==="done"&&reqYm(a)===ym);
  const halfs=list.filter(a=>(a.data||{}).half&&reqYm(a)===ym&&a.result!=="Rejected").length;
  const v=["apply","track","hist"].includes(S.ui.lvt)?S.ui.lvt:"apply";
  const tabs=`<div class="seg lv-tabs" role="group" aria-label="Permission request">${[["apply","Apply"],["track","Request tracker"+(open.length?" ("+open.length+")":"")],["hist","History"]].map(([k,l])=>`<button type="button" data-ui="lvt:${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
  const ty=["CL","SL","HD"].includes(S.ui.lvty)?S.ui.lvty:"CL";
  const form=card(`<form data-form="leave" class="formgrid lv-form">
      <div class="field"><label for="lv1">Type</label><select id="lv1" name="type" data-chg="lvType">${opts([["CL","Casual leave"],["SL","Sick leave"],["HD","Half-day permission"]],ty)}</select></div>
      <div class="field"><label for="lv2">${ty==="HD"?"Date":"From"}</label><input id="lv2" name="from" type="date" value="${esc(S.ui.lvfrom||realToday())}" min="${realToday()}"></div>
      ${ty==="HD"?`<div class="field"><label for="lv5">Which half</label><select id="lv5" name="half">${opts([["FN","Forenoon (morning)"],["AN","Afternoon"]])}</select></div>`
        :`<div class="field"><label for="lv3">Days</label><input id="lv3" name="days" type="number" min="1" max="30" value="1" inputmode="numeric" style="width:100%"></div>`}
      <div class="field full"><label for="lv4">Reason</label><input id="lv4" name="reason" required maxlength="200" value="${esc(S.ui.lvreason||"")}" placeholder="${ty==="HD"?"e.g. Bank work in the afternoon":"e.g. Family function"}"></div>
      <div class="field"><button class="btn primary">Send request</button></div></form>
    <p class="sub" style="margin:8px 0 0">${ty==="HD"?"A half-day permission uses half a day of casual leave.":"Leave over "+(typeof DIR_LIMITS!=="undefined"?DIR_LIMITS.leaveDays:5)+" days also goes to the director."} The principal decides; you are told in the app.</p>`,"sheet");
  const body=v==="apply"?form
    :v==="track"?(open.length?`<div class="lv-list">${open.map(reqCard).join("")}</div>`:card(`<p class="sub" style="margin:0">No request is waiting. Requests you send show here with each step until they are decided.</p>`))
    :`${month.length?`<div class="lv-list">${month.map(reqCard).join("")}</div>`:card(`<p class="sub" style="margin:0">No request was decided in ${monthName(ym)} yet.</p>`)}
      <p class="sub" style="margin-top:8px">History shows ${monthName(ym)} only and clears itself when the month ends. The office keeps the leave register.</p>`;
  return `<div class="grid g4">${stat("Casual leave left",b.CL??0)}${stat("Sick leave left",b.SL??0)}${stat("Half-day permissions",halfs,"this month")}${stat("Training hours",(u.train||0)+" / "+TRAINING_TARGET,"this year",{bar:pct(u.train||0,TRAINING_TARGET)})}</div>
    ${tabs}${block(v==="apply"?"New request":v==="track"?"Request tracker":"History · "+monthName(ym),body)}`;
};
ACT.lvType=(d,el)=>{const f=el.form;if(f){S.ui.lvfrom=f.from.value;S.ui.lvreason=f.reason.value;}S.ui.lvty=el.value;render(true);};
READ_ACTS.add("lvType");
FORM.leave=d=>{
  const u=me(),b=LEAVE_BAL[u.id]||{CL:0,SL:0},half=d.type==="HD";
  const iso=String(d.from||"");const dt=new Date(iso);if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||isNaN(dt)){toast("Choose the date");return;}
  if(iso<realToday()){toast("Choose today or a later date");return;}
  const reason=String(d.reason||"").trim();if(reason.length<3){toast("Write the reason");return;}
  const type=half?"CL":d.type==="SL"?"SL":"CL";
  const days=half?0.5:parseInt(d.days,10);if(!(days>0&&days<=30)){toast("Enter 1 to 30 days");return;}
  const left=+(b[type]||0);if(days>left){toast(half?"No casual leave is left for a half-day permission":`Only ${left} ${type==="CL"?"casual":"sick"} leave day${left===1?"":"s"} left`);return;}
  const f=dt.getDate()+" "+MON[dt.getMonth()],end=new Date(dt.getTime()+(Math.ceil(days)-1)*864e5),t=end.getDate()+" "+MON[end.getMonth()];
  if(mine().some(a=>a.status!=="done"&&(a.data||{}).from===f)){toast("You already have a request for "+f+". See Request tracker");return;}
  const hl=d.half==="AN"?"AN":"FN";
  const title=half?`Half-day permission (${hl==="FN"?"forenoon":"afternoon"}), ${f}`:`${type==="CL"?"Casual":"Sick"} leave, ${f}${days>1?" to "+t:""} (${days} day${days>1?"s":""})`;
  newApproval("leave",title,["principal"],"1 working day",{staff:u.id,type,from:f,to:half?f:t,days,reason,...(half?{half:hl}:{}),on:realToday()});
  S.ui.lvt="track";S.ui.lvfrom="";S.ui.lvreason="";S.ui.lvty="CL";toast("Sent to the principal · follow it in Request tracker");render(true);};
}
/* the request in the principal's and HR's lists says what kind it is */
if(typeof apDetail==="function"){const o=apDetail;apDetail=function(a){if(a&&a.type==="leave"&&a.data&&a.data.half)return `${tname(a.data.staff)} · Half day (${a.data.half==="FN"?"forenoon":"afternoon"}) from casual leave · ${esc(a.data.reason||"")}`;return o.apply(this,arguments);};}

/* ===================================================== 2 · papers from the taught syllabus ===================================================== */
const V=window.vvQP;
function taught(k){
  if(!k||typeof sylInfo!=="function")return null;const [c,s]=k.split("|"),i=sylInfo(c,s);
  const full=[...Array(i.done).keys()],part=i.done<i.total&&((i.subDone||{})[i.done]||[]).length?i.done:-1;
  return {i,full,part,allow:part>=0?[...full,part]:full};}
function fixChoice(k){const t=taught(k);if(!t)return t;S.ui.qbch=S.ui.qbch||{};
  const cur=(S.ui.qbch[k]||[]).filter(n=>t.allow.includes(n));
  t.termEmpty=!!(S.ui.qbch[k]&&S.ui.qbch[k].length&&!cur.length);
  S.ui.qbch[k]=cur.length?cur:[...t.allow];return t;}
if(PAGES.tqpaper&&V){
  const base=PAGES.tqpaper.view;
  PAGES.tqpaper.view=function(){
    if(S.role!=="teacher"||(S.ui.qbt&&S.ui.qbt!=="make"))return base.apply(this,arguments);
    const k=V.curKey();if(!k)return base.apply(this,arguments);
    const t=fixChoice(k);let h=base.apply(this,arguments);if(!t)return h;
    const {i,allow,part}=t,chs=S.ui.qbch[k];
    const chips=allow.length?`<div class="qp-chips">${i.chapters.map((n,ix)=>allow.includes(ix)
        ?`<button class="qpchip" data-act="qbCh" data-i="${ix}" aria-pressed="${chs.includes(ix)}">${ix+1}. ${esc(n)}${ix===part?" <small>· part taught</small>":""}</button>`
        :`<button class="qpchip qp-off" disabled title="Not taught yet">${ix+1}. ${esc(n)} <small>· not taught yet</small></button>`).join("")}</div>
      <p class="sub qp-taught">Questions come only from what you have finished in Syllabus: <b>${i.done} of ${i.total} chapters</b>${part>=0?` and the parts you ticked in chapter ${part+1}`:""}.${t.termEmpty?" None of this term's chapters is finished yet, so all finished chapters are chosen.":""}
        <button type="button" class="btn sm" data-act="qtAll">All taught chapters</button> <button type="button" class="btn sm" data-act="qtSyl">Update syllabus</button></p>`
      :`<div class="qp-none"><b>No chapter is finished yet.</b><span>Mark the chapters you have taught in Syllabus. The paper is made only from them.</span><button type="button" class="btn primary sm" data-act="qtSyl">Open Syllabus</button></div>`;
    h=h.replace(/<div class="qp-chips">[\s\S]*?<\/div>(\s*<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-act="qbChAll">[\s\S]*?<\/div>)?/,chips);
    /* the sample bank is not written from the school's syllabus */
    h=h.replace(/<button class="btn" data-act="qpGen"[^>]*>From the sample bank<\/button>/,"");
    if(!allow.length)h=h.replace(/(<button class="btn(?: primary)?(?: qg-go)?" data-act="(?:qgGen|qbGen|qpGen)")/g,"$1 disabled");
    return h;};
  ACT.qtAll=()=>{const k=V.curKey(),t=taught(k);if(!t)return;S.ui.qbch[k]=[...t.allow];render(true);};
  ACT.qtSyl=()=>{S.page="tsyllabus";render();};
  ["qtAll","qtSyl"].forEach(a=>READ_ACTS.add(a));
  /* every way of making a paper checks the taught chapters first */
  ["qgGen","qbGen","qpGen"].forEach(n=>{const f=ACT[n];if(!f)return;ACT[n]=function(){const k=V.curKey(),t=fixChoice(k);
    if(t&&!t.allow.length){toast("Mark the chapters you have taught in Syllabus first");return;}
    if(n==="qpGen"&&ACT.qgGen&&S.role==="teacher")return ACT.qgGen.apply(this,arguments);
    return f.apply(this,arguments);};});
  /* the chapter in progress goes to the writer with only its ticked parts */
  const api=apiCall;
  apiCall=function(method,url,body){
    if(method==="POST"&&url==="/api/ai/qpaper"&&body&&Array.isArray(body.chapters)&&S.role==="teacher"){
      const t=taught(body.cls+"|"+body.sub);
      if(t&&t.part>=0){const name=t.i.chapters[t.part],subs=(t.i.subs||[])[t.part]||[],tick=((t.i.subDone||{})[t.part]||[]).map(j=>subs[j]).filter(Boolean);
        if(tick.length)body={...body,chapters:body.chapters.map(c=>c===name?(name+" (only: "+tick.join(", ")+")").slice(0,118):c)};}}
    return api.apply(this,[method,url,body,...[].slice.call(arguments,3)]);};
}

/* ===================================================== 3 · result publish, step by step ===================================================== */
if(PAGES.ecresults){
  const stu=c=>STUDENTS.filter(s=>s.cls===c);
  const EXF=(e,c)=>typeof examForCls!=="function"||examForCls(e,c);
  const examNow=()=>{const id=tab("ecrx",(EXAMS.find(e=>e.state==="Marks entry")||EXAMS[0]).id);return EXAMS.find(e=>e.id===id)||EXAMS[0];};
  function state(E){const L=LOCK[E.id]||{},pend=[],unl=[];let tot=0,done=0,lk=0;
    CLASSES.filter(c=>!c.startsWith("UKG")&&EXF(E,c)).forEach(c=>{const list=stu(c);(SUBJECTS[c]||[]).forEach(s=>{tot++;
      const ok=list.every(x=>!takes(x,s)||((MARKS[x.id]||{})[E.id]||{})[s]!=null);if(ok)done++;else pend.push([c,s]);
      if(L[c+"|"+s])lk++;else if(ok)unl.push([c,s]);});});
    return {tot,done,lk,pend,unl,pub:!!PUBLISHED[E.id]};}
  const waitReq=E=>APPROVALS.some(a=>a.status!=="done"&&a.data&&String(a.data.key||"").startsWith("res:")&&String(a.data.key).includes(E.id));
  const base=PAGES.ecresults.view;
  PAGES.ecresults.view=function(){
    let h=base.apply(this,arguments);const E=examNow();if(!E)return h;const st=state(E),asks=S.role!=="principal";
    const w=waitReq(E);
    const step=st.pub?4:st.lk<st.tot?(st.done<st.tot?1:2):3;
    const S4=[["Marks entered",st.done+" of "+st.tot],["Marks locked",st.lk+" of "+st.tot],[asks?"Principal approves":"Publish",w?"waiting":st.pub?"done":"next"],["Parents see it",st.pub?"published":"not yet"]];
    const guide=`<ol class="rp-steps">${S4.map(([l,d],i)=>`<li class="${i+1<step||st.pub?"done":i+1===step?"now":""}"><i>${i+1<step||st.pub?"✓":i+1}</i><b>${l}</b><small>${d}</small></li>`).join("")}</ol>`;
    const who=new Map();st.pend.forEach(([c,s])=>{const t=teacherFor(c,s);if(t){if(!who.has(t))who.set(t,[]);who.get(t).push(c+" "+s);}});
    const next=st.pub?`<b>${esc(E.name)} results are published.</b><span>Parents and students can see them now.</span>`
      :step===1?`<b>Next: ${st.pend.length} class-subject${st.pend.length>1?"s":""} still need marks.</b><span>${[...who.entries()].slice(0,4).map(([t,l])=>esc(tname(t))+" ("+l.length+")").join(", ")}${who.size>4?" and "+(who.size-4)+" more":""}</span>
          <button type="button" class="btn primary sm" data-act="rpRemind" data-ex="${E.id}">Remind all ${who.size} teacher${who.size===1?"":"s"}</button>`
      :step===2?`<b>Next: lock the finished marks.</b><span>${st.tot-st.lk} class-subject${st.tot-st.lk>1?"s are":" is"} not locked. Locked marks can't change without approval.</span>`+(st.unl.length?`<button type="button" class="btn primary sm" data-act="lockAll" data-ex="${E.id}">Lock all ${st.unl.length} finished</button>`:"")
      :w?`<b>Sent to the principal.</b><span>The results go out as soon as the principal approves.</span>`
      :`<b>Next: publish the results.</b><span>Every mark is entered and locked.</span><button type="button" class="btn primary sm" data-act="ecPublish" data-ex="${E.id}">Publish results</button>`;
    const top=`<div class="rp-guide">${guide}<div class="rp-next${st.pub?" ok":""}">${next}</div></div>`;
    return h.replace(/(<div class="grid g4">)/,top+"$1");};
  ACT.rpRemind=d=>{const E=EXAMS.find(e=>e.id===d.ex);if(!E)return;const st=state(E),who=new Map();
    st.pend.forEach(([c,s])=>{const t=teacherFor(c,s);if(t){if(!who.has(t))who.set(t,[]);who.get(t).push(c+" "+s);}});
    who.forEach((l,t)=>message(tname(t),`${E.name} marks are pending for ${l.join(", ")}. Please enter them.`,"App","marks"));
    audit(`Reminded ${who.size} teachers about ${E.name} marks`,"Staff only");toast(`Reminder sent to ${who.size} teacher${who.size===1?"":"s"}`);};
  /* one look before the results go out */
  const pub=ACT.ecPublish;
  ACT.ecPublish=function(d){
    if(d&&d.sure==="1")return pub.apply(this,arguments);
    const E=EXAMS.find(e=>e.id===d.ex);if(!E)return;const st=state(E);if(st.lk<st.tot){toast("Lock every class-subject first");return;}
    const tell=document.getElementById("ecTell");S.ui.rpTell=!tell||tell.checked;
    const cls=CLASSES.filter(c=>!c.startsWith("UKG")&&EXF(E,c)),n=cls.reduce((a,c)=>a+stu(c).length,0);
    openModal(()=>modalFrame("Publish "+esc(E.name)+" results?",`<ul class="rp-check"><li><b>${cls.length}</b> classes · <b>${n}</b> students</li><li>Every mark is entered and locked</li>
      <li>${S.ui.rpTell?"A circular goes to all parents":"No circular is sent"}</li><li>${S.role==="principal"?"Parents and students see the marks at once":"It goes to the principal first, then to parents"}</li></ul>`,
      {actions:`<button class="btn" data-act="closeModal">Not now</button><button class="btn primary" data-act="rpPubYes" data-ex="${E.id}">Publish</button>`}));};
  ACT.rpPubYes=d=>{closeModal();const el=document.getElementById("ecTell");if(el)el.checked=S.ui.rpTell!==false;ACT.ecPublish({ex:d.ex,sure:"1"});};
}

/* ===================================================== 4 · class tests ===================================================== */
const mineT=()=>CTESTS.filter(t=>t.by===me().id);
const pairsT=()=>typeof myPairs==="function"?myPairs():[];
const roster=t=>STUDENTS.filter(s=>s.cls===t.cls&&(typeof takes!=="function"||takes(s,t.sub))).sort((a,b)=>(a.roll||0)-(b.roll||0));
const statsOf=t=>{const v=Object.values(t.marks||{}).filter(x=>typeof x==="number");return {n:v.length,avg:v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null,high:v.length?Math.max(...v):null};};
PAGES.tctest={name:"Class tests",icon:"doc",mod:"exams",title:"Class tests",
  sub:"Hold your own test: give it a name, enter the marks and publish them to the class's students and parents.",
  view(){
    const open=CTESTS.find(t=>t.id===S.ui.ctOpen&&t.by===me().id);
    if(open)return editor(open);
    const prs=pairsT(),list=mineT().slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const form=prs.length?card(`<form data-form="ctNew" class="formgrid">
        <div class="field"><label for="ct1">Class and subject</label><select id="ct1" name="k">${opts(prs.map(([c,s])=>[c+"|"+s,cl(c)+" · "+s]),S.ui.ctK||"")}</select></div>
        <div class="field"><label for="ct2">Test name</label><input id="ct2" name="title" required maxlength="80" placeholder="e.g. Chapter 3 slip test"></div>
        <div class="field"><label for="ct3">Date</label><input id="ct3" name="date" type="date" value="${realToday()}"></div>
        <div class="field"><label for="ct4">Maximum marks</label><input id="ct4" name="max" type="number" min="1" max="500" value="25" inputmode="numeric"></div>
        <div class="field"><button class="btn primary">Create and enter marks</button></div></form>`,"sheet")
      :card(`<p class="sub" style="margin:0">You have no class and subject yet. The admin gives classes in Staff or Subject allotment.</p>`);
    const rows=list.map(t=>{const s=statsOf(t),n=roster(t).length;return `<div class="ct-row"><div><b>${esc(t.title)}</b><div class="sub">${cl(t.cls)} · ${esc(t.sub)} · ${short(t.date)} · out of ${t.max}</div>
        <div class="sub">${Object.keys(t.marks||{}).length} of ${n} marks entered${s.avg!=null?" · average "+s.avg+" · highest "+s.high:""}</div></div>
      <div class="ct-act">${t.status==="published"?pill("Published","ok"):pill("Draft · only you see it","mute")}<button type="button" class="btn sm" data-act="ctOpen" data-id="${t.id}">${t.status==="published"?"View or correct":"Enter marks"}</button></div></div>`;}).join("");
    return `${block("New class test",form)}${block("My class tests",list.length?card(`<div class="ct-list">${rows}</div>`):card(`<p class="sub" style="margin:0">No class test yet.</p>`))}`;
  }};
function editor(t){
  const L=roster(t),M=t.marks||{},s=statsOf(t);
  const rows=L.map(x=>{const v=M[x.id];return `<tr><td class="num">${x.roll||""}</td><td>${esc(x.name)}<div class="sub">${x.id}</div></td>
    <td><input class="ct-in" type="text" inputmode="decimal" data-sid="${x.id}" value="${v==null?"":v}" placeholder="—" aria-label="Mark for ${esc(x.name)}" maxlength="5"></td></tr>`;});
  return `<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><button type="button" class="btn sm" data-act="ctBack">← All tests</button></div>
    ${card(`<div class="row c" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b style="font-size:16px">${esc(t.title)}</b><div class="sub">${cl(t.cls)} · ${esc(t.sub)} · ${short(t.date)} · out of <b>${t.max}</b></div></div>
      ${t.status==="published"?pill("Published to students and parents","ok"):pill("Draft · only you see it","mute")}</div>
      <p class="sub" style="margin:8px 0 0">Type each mark (halves like 12.5 are fine). Type <b>AB</b> for absent. Leave it empty if not written yet.${s.avg!=null?` · Average ${s.avg} · highest ${s.high}`:""}</p>`)}
    ${L.length?table(["#Roll","Student","Mark / "+t.max],rows,420):`<p class="sub">No student in ${cl(t.cls)} takes ${esc(t.sub)}.</p>`}
    <div class="row ct-bar" style="gap:8px;flex-wrap:wrap;margin-top:12px">
      <button type="button" class="btn" data-act="ctSave" data-id="${t.id}">Save${t.status==="published"?" changes":" draft"}</button>
      ${t.status==="published"?`<button type="button" class="btn" data-act="ctUnpub" data-id="${t.id}">Withdraw from parents</button>`
        :`<button type="button" class="btn primary" data-act="ctPub" data-id="${t.id}">Publish to students and parents</button>`}
      <button type="button" class="btn danger" data-act="ctDel" data-id="${t.id}">Delete test</button></div>`;}
FORM.ctNew=d=>{const [c,s]=String(d.k||"").split("|");if(!pairsT().some(([a,b])=>a===c&&b===s)){toast("Choose the class and subject");return;}
  const title=String(d.title||"").trim().replace(/\s+/g," ");if(title.length<2){toast("Give the test a name");return;}
  const max=+d.max;if(!(max>0&&max<=500)){toast("Maximum marks are 1 to 500");return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date||""))){toast("Choose the date");return;}
  if(mineT().some(t=>t.cls===c&&t.sub===s&&t.title.toLowerCase()===title.toLowerCase()&&t.date===d.date)){toast("This test is already there");return;}
  const t={id:"CT"+Date.now().toString(36).toUpperCase()+Math.floor(Math.random()*90+10),by:me().id,cls:c,sub:s,title,date:d.date,max,marks:{},status:"draft",at:new Date().toISOString()};
  CTESTS.unshift(t);S.ui.ctK=c+"|"+s;S.ui.ctOpen=t.id;audit(`Class test ${c} ${s}: ${title}`,"Staff only");render();};
/* reads the boxes; returns an error or null */
function readMarks(t){const out={};let bad=null;
  document.querySelectorAll(".ct-in").forEach(el=>{const v=el.value.trim().toUpperCase();el.classList.remove("bad");if(!v)return;
    if(v==="AB"||v==="A"){out[el.dataset.sid]="AB";return;}
    const n=Number(v);if(!isFinite(n)||n<0||n>t.max||Math.round(n*2)!==n*2){el.classList.add("bad");bad=bad||`Marks are 0 to ${t.max} (or AB for absent)`;return;}out[el.dataset.sid]=n;});
  if(bad)return {bad};return {marks:out};}
const findT=id=>CTESTS.find(t=>t.id===id&&t.by===me().id);
ACT.ctOpen=d=>{S.ui.ctOpen=d.id;render();};
ACT.ctBack=()=>{S.ui.ctOpen=null;render();};
ACT.ctSave=d=>{const t=findT(d.id);if(!t)return;const r=readMarks(t);if(r.bad){toast(r.bad);return;}t.marks=r.marks;toast(t.status==="published"?"Saved · parents see the new marks":"Draft saved");render(true);};
ACT.ctPub=d=>{const t=findT(d.id);if(!t)return;const r=readMarks(t);if(r.bad){toast(r.bad);return;}t.marks=r.marks;
  const n=roster(t).length,got=Object.keys(t.marks).length;if(!got){toast("Enter at least one mark first");render(true);return;}
  openModal(()=>modalFrame("Publish this test?",`<p><b>${esc(t.title)}</b> · ${cl(t.cls)} ${esc(t.sub)} · out of ${t.max}</p>
    <p>${got} of ${n} marks are entered${got<n?`; the other ${n-got} show as “not entered”`:""}. Each student and parent sees only their own mark, with the class average and the highest mark.</p>`,
    {actions:`<button class="btn" data-act="closeModal">Not now</button><button class="btn primary" data-act="ctPubYes" data-id="${t.id}">Publish</button>`}));};
ACT.ctPubYes=d=>{const t=findT(d.id);closeModal();if(!t)return;t.status="published";t.pubAt=new Date().toISOString();
  message("Parents and students of "+t.cls,`Class test result: ${t.sub} · ${t.title} (out of ${t.max}). See it in the app under Results.`,"App","report");
  audit(`Published class test ${t.cls} ${t.sub}: ${t.title}`,"Open");toast("Published · students and parents are told");render(true);};
ACT.ctUnpub=d=>{const t=findT(d.id);if(!t)return;t.status="draft";delete t.pubAt;audit(`Withdrew class test ${t.cls} ${t.sub}: ${t.title}`,"Staff only");toast("Withdrawn · parents no longer see it");render(true);};
ACT.ctDel=d=>{const t=findT(d.id);if(!t)return;openModal(()=>modalFrame("Delete this test?",`<p><b>${esc(t.title)}</b> and its marks are removed${t.status==="published"?", and parents no longer see it":""}.</p>`,
  {actions:`<button class="btn" data-act="closeModal">Keep it</button><button class="btn danger" data-act="ctDelYes" data-id="${t.id}">Delete</button>`}));};
ACT.ctDelYes=d=>{const i=CTESTS.findIndex(t=>t.id===d.id&&t.by===me().id);closeModal();if(i<0)return;const t=CTESTS[i];CTESTS.splice(i,1);S.ui.ctOpen=null;audit(`Deleted class test ${t.cls} ${t.sub}: ${t.title}`,"Staff only");toast("Deleted");render();};
["ctOpen","ctBack"].forEach(a=>READ_ACTS.add(a));
/* in "My work" */
{const o=teacherMenu;teacherMenu=function(u){const m=o.apply(this,arguments);const g=m.find(([n,ids])=>ids.includes("tmarks"));
  /* after Question paper, so the phone's bottom bar keeps My day, Homework, Marks and Papers */
  if(g&&!g[1].includes("tctest")){const q=g[1].indexOf("tqpaper"),i=q>=0?q:g[1].indexOf("tmarks");g[1].splice(i+1,0,"tctest");}return m;};}

/* families: class tests under Results */
function testsFor(st){if(!st)return "";const L=CTESTS.filter(t=>t.status==="published"&&t.cls===st.cls).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  if(!L.length)return block("Class tests",card(`<p class="sub" style="margin:0">Class test marks appear here when a teacher publishes them.</p>`));
  return block("Class tests",table(["Date","Subject","Test","#Mark","#Class average","#Highest"],L.map(t=>{const v=(t.marks||{})[st.id],s=t.avg!==undefined?{avg:t.avg,high:t.high}:statsOf(t);
    return `<tr><td>${short(t.date)}</td><td>${esc(t.sub)}</td><td class="wrap">${esc(t.title)}</td><td class="num"><b>${v==null?"—":v==="AB"?"Absent":v}</b> / ${t.max}</td><td class="num">${s.avg??"—"}</td><td class="num">${s.high??"—"}</td></tr>`;}),560));}
if(PAGES.presult){const o=PAGES.presult.view;PAGES.presult.view=function(){return o.apply(this,arguments)+testsFor(typeof kid==="function"?kid():null);};}
if(PAGES.sresult){const o=PAGES.sresult.view;PAGES.sresult.view=function(){return o.apply(this,arguments)+testsFor(S.user);};}
})();
