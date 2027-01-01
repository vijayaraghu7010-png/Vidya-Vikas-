/* v56 · Student search and year-end promotion
   - Search: a class in-charge finds a student by name, EMIS number, roll or admission number and filters by group
     and by marks. Every detail comes from the admission form; a row opens the full record.
   - Year-end promotion: after the annual exam (and the board exams for Classes 10 and 12) the principal moves every
     student up. Class 10 → 11 asks for the group and uses the board marks for automatic section placement.
     Class 12 students who pass complete school and are kept in the alumni list. The year's marks go into each
     student's history and the mark sheets start fresh. */
(function(){
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const P=()=>roleKey()==="principal"||roleKey()==="admin",EXC=()=>roleKey()==="exam",FR=()=>["front","hr"].includes(roleKey());
const VP=()=>window.vvPlace||{};
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const gName=k=>((Object.values(GROUPS).flat().find(x=>x[0]===k))||[k,k])[1];
const gradeOf=c=>String(c).split("-")[0],boardOfC=c=>BOARDS[c]==="CBSE"?"CBSE":"Matric",bNm=b=>b==="CBSE"?"CBSE":"State Board";
const glabel=g=>g==="UKG"?"UKG":"Class "+g;
const prev500=s=>s.prevMarks==null?null:Math.round(s.prevMarks*500/(s.prevMax||500));
/* this year's result: the average of every exam that has marks */
function yearPct(s){const v=EXAMS.map(e=>{try{return MARKS[s.id]&&MARKS[s.id][e.id]?examPct(s,e.id):null;}catch(_){return null;}}).filter(x=>x!=null);
  return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null;}

/* ---------- search ---------- */
const BANDS=[["","All marks"],["450","450 and above"],["400","400 – 449"],["350","350 – 399"],["300","300 – 349"],["0","Below 300"],["none","Not entered"]];
function inBand(s,b){if(!b)return true;const v=prev500(s);if(b==="none")return v==null;if(v==null)return false;
  const lo=+b,hi={450:9999,400:449,350:399,300:349,0:299}[b];return v>=lo&&v<=hi;}
function finder(list,key){
  const q=nrm(S.ui[key+"Q"]),g=S.ui[key+"G"]||"",b=S.ui[key+"M"]||"",sen=list.some(s=>SENIOR(s.cls));
  const hit=s=>{if(!q)return true;if(/^\d{1,3}$/.test(q)&&+q===+s.roll)return true;return nrm(s.name+" "+s.id+" "+(s.emis||"")+" "+(s.father||"")+" "+(s.mother||"")).includes(q);};
  const rows=list.filter(s=>hit(s)&&(!g||s.group===g)&&inBand(s,b)).sort((x,y)=>x.cls.localeCompare(y.cls)||x.roll-y.roll);
  const groups=[...new Set(list.map(s=>s.group).filter(Boolean))];
  const any=q||g||b;
  return `<div class="fd" role="search">
    <div class="field fd-q"><label for="${key}-q">Search</label><input id="${key}-q" type="search" placeholder="Name, EMIS number, roll or admission no." value="${esc(S.ui[key+"Q"]||"")}" data-set="${key}Q" autocomplete="off"></div>
    ${sen&&groups.length?`<div class="field"><label for="${key}-g">Group</label><select id="${key}-g" data-set="${key}G">${opts([["","All groups"],...groups.map(k=>[k,gName(k)])],g)}</select></div>`:""}
    <div class="field"><label for="${key}-m">Previous class marks (out of 500)</label><select id="${key}-m" data-set="${key}M">${opts(BANDS,b)}</select></div>
    <div class="fd-n"><b>${rows.length}</b> of ${list.length} student${list.length===1?"":"s"}${any?` <button type="button" class="btn sm" data-act="fdClear" data-k="${key}">Clear</button>`:""}</div></div>
    ${rows.length?table(["#Roll","Student",...(sen?["Group"]:[]),"#Previous marks","#This year","Parent","Phone"],rows.map(s=>{const y=yearPct(s),p=prev500(s);
      return `<tr data-student="${s.id}" tabindex="0" title="Open the full record"><td class="num">${s.roll}</td>
      <td><div class="cell"><span class="av">${ini(s.name)}</span><div><b>${esc(s.name)}</b>${(s.admno||s.emis)?`<div class="sub mono">${esc(s.admno||"")}${s.emis?((s.admno?" · ":"")+"EMIS "+esc(s.emis)):""}</div>`:""}</div></div></td>
      ${sen?`<td>${esc(s.group?gName(s.group):"—")}</td>`:""}<td class="num">${p==null?"—":p}</td><td class="num">${y==null?"—":y+"%"}</td>
      <td>${esc(s.father&&s.father!=="—"?s.father:s.mother||"—")}</td><td class="mono">${esc(s.phone||"—")}</td></tr>`;}),760)
      :`<p class="sub fd-none">No student matches. <button type="button" class="btn sm" data-act="fdClear" data-k="${key}">Clear the search</button></p>`}
    <p class="sub fd-tip">Press a student to see every detail from the admission form.</p>`;
}
ACT.fdClear=d=>{const k=d.k;S.ui[k+"Q"]="";S.ui[k+"G"]="";S.ui[k+"M"]="";render(true);};
window.vvFinder=finder;
/* My class: the search replaces the plain list */
{const ov=PAGES.tclass&&PAGES.tclass.view;
  if(ov)PAGES.tclass.view=function(){const h=ov.apply(this,arguments);
    if(!["teacher","principal"].includes(roleKey())||!me()||!me().ct||(S.ui.tctab&&S.ui.tctab!=="list"))return h;
    const list=STUDENTS.filter(s=>s.cls===me().ct&&!s.inc),plain=studentTable(STUDENTS.filter(s=>s.cls===me().ct),false);
    return h.includes(plain)?h.replace(plain,finder(list,"ctf")):h+finder(list,"ctf");};}

/* ---------- year-end promotion ---------- */
const yearNow=()=>{const d=DEMO_NOW,y=d.getMonth()>=5?d.getFullYear():d.getFullYear()-1;return y+"-"+String(y+1).slice(2);};
const nextYear=y=>{const a=parseInt(y,10)+1;return a+"-"+String(a+1).slice(2);};
/* reading never writes: the year is shown from the date until the first promotion stores it */
const PR=()=>({get year(){return PROMO.year||yearNow();},dec:PROMO.dec||(PROMO.dec={}),board:PROMO.board||(PROMO.board={}),done:PROMO.done||(PROMO.done=[])});
const nextG=g=>GRADES[GRADES.indexOf(g)+1]||null;
const BMAX={"10":500,"12":600};
function result(s){const g=gradeOf(s.cls);
  if(g==="10"||g==="12"){const r=(PROMO.board||{})[s.id];if(!r||!r.res)return {k:"wait",t:"Board result not entered"};
    return r.res==="Pass"?{k:"pass",t:"Passed the board exam"+(r.total!=null?" · "+r.total+"/"+(r.max||BMAX[g]):"")}:{k:"fail",t:"Did not pass the board exam"};}
  if(GRADES.indexOf(g)<=GRADES.indexOf("8"))return {k:"pass",t:"Promoted (no detention up to Class 8)"};
  const y=yearPct(s);if(y==null)return {k:"pass",t:"No marks yet"};
  return y>=35?{k:"pass",t:"Passed · "+y+"%"}:{k:"fail",t:"Below 35% · "+y+"%"};}
function defDec(s){const r=result(s),g=gradeOf(s.cls);
  if(r.k==="wait")return "wait";if(r.k==="fail")return "repeat";return g==="12"?"out":"promote";}
const decOf=s=>(PR().dec[s.id]||{}).d||defDec(s);
const grpOf=s=>(PR().dec[s.id]||{}).grp||s.group||(gradeOf(s.cls)==="10"&&result(s).k==="pass"&&GROUPS[boardOfC(s.cls)]?GROUPS[boardOfC(s.cls)][0][0]:"");
/* where a promoted student goes */
function target(s){const g=gradeOf(s.cls),n=nextG(g);if(!n)return null;const b=boardOfC(s.cls),V=VP();
  let secs=V.secsOf(n,b);if(!secs.length)secs=V.secsOf(n,b==="CBSE"?"Matric":"CBSE");if(!secs.length)return null;
  if(n==="11"){const r=(PROMO.board||{})[s.id]||{},rule=V.ruleOf(n,boardOfC(secs[0]));
    const tmp={id:s.id,cls:"",group:grpOf(s),prevMarks:r.total!=null?r.total:null,prevMax:r.max||500};
    if(rule){const c=V.placeOne(tmp,rule,secs);if(c)return c;}}
  const same=n+"-"+String(s.cls).split("-")[1];return secs.includes(same)?same:secs[0];}
function goesTo(s){const d=decOf(s);
  if(d==="promote"){const t=target(s);if(!t)return {t:"No class to go to",bad:true};
    if(gradeOf(s.cls)==="10"&&!grpOf(s))return {t:t+" · choose the group",bad:true,cls:t};return {t,cls:t};}
  if(d==="repeat")return {t:"Stays in "+s.cls,cls:s.cls};
  if(d==="wait")return {t:"Waits · stays in "+s.cls,cls:s.cls};
  if(d==="out")return {t:"Completes school"};
  return {t:"Leaves the school (TC)"};}

PAGES.promo={name:"Student promotion",icon:"cap",mod:"core",title:"Student promotion",
  sub:"Move every student to the next class after the annual and board exams.",
  view(){
    const R=PR(),ed=P(),bed=P()||EXC();
    /* v83: search by name or admission number; opens the class of the first match */
    const q=String(S.ui.prQ||"").toLowerCase().trim(),hit=s=>(s.name+" "+s.id+" "+s.cls).toLowerCase().includes(q);
    let g=S.ui.prG||"10";if(q){const m=STUDENTS.filter(hit);if(m.length&&!m.some(s=>gradeOf(s.cls)===g))g=gradeOf(m[0].cls);}
    const all=STUDENTS;
    const cnt=k=>all.filter(s=>decOf(s)===k).length;
    const waiting10=all.filter(s=>["10","12"].includes(gradeOf(s.cls))&&result(s).k==="wait").length;
    const need=all.filter(s=>goesTo(s).bad).length;
    const chips=`<div class="asc-chips" role="tablist" aria-label="Class">${GRADES.map(x=>{const n=all.filter(s=>gradeOf(s.cls)===x).length,qh=q&&all.some(s=>gradeOf(s.cls)===x&&hit(s)),w=all.filter(s=>gradeOf(s.cls)===x&&(goesTo(s).bad||decOf(s)==="wait")).length;
      return `<button type="button" role="tab" aria-selected="${x===g}" data-ui="prG:${x}"${q&&!qh?' class="pr-dim"':""}>${x}${w?`<i class="pr-dot" aria-label="${w} to check"></i>`:""}<small class="vh"> ${n} students</small></button>`;}).join("")}</div>`;
    const steps=`<ol class="asc-steps" aria-label="How it works">
      <li class="${waiting10?"":"done"}"><b>1</b><span><strong>Board results · Classes 10 and 12</strong><small>${waiting10?waiting10+" still to enter (exam work, principal or admin)":"All entered"}</small></span></li>
      <li class="${need?"":"done"}"><b>2</b><span><strong>Check each class</strong><small>${need?need+" need a choice (group or class)":"Pass → next class · Below 35% → stays · Class 12 pass → completes school"}</small></span></li>
      <li><b>3</b><span><strong>Promote everyone</strong><small>Principal or admin · ${R.year} → ${nextYear(R.year)}</small></span></li></ol>`;
    const sum=`<div class="pr-sum">${[["promote","Move up"],["repeat","Stay in class"],["wait","Waiting"],["out","Complete school"],["leave","Leave (TC)"]].map(([k,l])=>`<div class="pr-s pr-${k}"><b>${cnt(k)}</b><span>${l}</span></div>`).join("")}</div>`;
    const list=all.filter(s=>gradeOf(s.cls)===g&&(!q||hit(s))).sort((a,b)=>a.cls.localeCompare(b.cls)||a.roll-b.roll);
    const isB=g==="10"||g==="12",n=nextG(g);
    const decOpts=s=>{const o=[["promote",n?"Move up to "+glabel(n):"—"],["repeat","Stay in "+glabel(g)]];if(g==="12")o.splice(0,1,["out","Completes school"]);
      if(isB)o.push(["wait","Wait for the board result"]);o.push(["leave","Leaves the school (TC)"]);return o;};
    const rows=list.map(s=>{const r=result(s),go=goesTo(s),br=(R.board||{})[s.id]||{};
      return `<tr><td class="num">${s.roll}</td><td><b>${esc(s.name)}</b><div class="sub mono">${s.id} · ${s.cls}${s.group?" · "+esc(gName(s.group)):""}</div></td>
        ${isB?`<td>${bed?`<div class="pr-board"><input type="number" min="0" max="${br.max||BMAX[g]}" step="1" inputmode="numeric" value="${br.total!=null?br.total:""}" placeholder="Total" aria-label="Board total for ${esc(s.name)}" data-chg="prBoard" data-id="${s.id}" data-f="total">
          <span>/ ${br.max||BMAX[g]}</span><select aria-label="Board result for ${esc(s.name)}" data-chg="prBoard" data-id="${s.id}" data-f="res">${opts([["","Result"],["Pass","Pass"],["Fail","Not passed"]],br.res||"")}</select></div>`:esc(br.res?br.res+(br.total!=null?" · "+br.total:""):"Not entered")}</td>`:`<td class="num">${yearPct(s)==null?"—":yearPct(s)+"%"}</td>`}
        ${isB?"":`<td>${pill(r.k==="pass"?"Pass":r.k==="fail"?"Not passed":"Waiting",r.k==="pass"?"ok":r.k==="fail"?"bad":"warn")}<div class="sub">${esc(r.t)}</div></td>`}
        <td>${ed?`<select aria-label="Decision for ${esc(s.name)}" data-chg="prDec" data-id="${s.id}">${opts(decOpts(s),decOf(s))}</select>`:esc((decOpts(s).find(x=>x[0]===decOf(s))||["",""])[1])}
          ${g==="10"&&decOf(s)==="promote"?(ed?`<select class="pr-grp" aria-label="Group in Class 11 for ${esc(s.name)}" data-chg="prGrp" data-id="${s.id}">${opts([["","Choose the group"],...GROUPS[boardOfC(s.cls)].map(x=>[x[0],x[1]])],grpOf(s))}</select>`:`<div class="sub">${esc(grpOf(s)?gName(grpOf(s)):"No group yet")}</div>`):""}</td>
        <td class="${go.bad?"pr-bad":""}"><b>${esc(go.t)}</b></td></tr>`;});
    const tbl=list.length?table(["#Roll","Student",...(isB?["Board exam"]:["#This year","Result"]),"Decision","Goes to"],rows,860):`<p class="sub">No students in ${glabel(g)}.</p>`;
    const last=R.done.length?R.done[R.done.length-1]:null;
    const search=`<div class="pr-search"><input type="search" id="pr-q" data-set="prQ" value="${esc(S.ui.prQ||"")}" placeholder="Search a student by name or admission no." aria-label="Search students">${q?`<button type="button" class="btn sm" data-ui="prQ:">Clear</button>`:""}</div>`;
    return `<div class="asc pr">${steps}${sum}${search}${chips}
      ${block((q?glabel(g)+" · search":glabel(g))+" · "+list.length+" student"+(list.length===1?"":"s"),card(`${isB?note(g==="10"?"Class 10 board exam":"Class 12 board exam",g==="10"?"Upload the result sheet in Board exam results, or enter each student's board total (out of 500) and result here. Pass moves up to Class 11 by itself. The total is used as the previous-class marks for the Class 11 section. Choose the group each student takes in Class 11.":"Enter each student's board total and result. Students who pass complete school and move to the alumni list.","blue"):""}<div class="pr-tw">${tbl}</div>`))}
      ${ed?`<div class="pr-go"><div><b>Ready to promote?</b><span>${need?`<span class="pr-bad">${need} student${need===1?"":"s"} still need a choice. They will stay in their class.</span>`:"Every student has a decision."} Nothing changes until you confirm.</span></div>
        <button type="button" class="btn primary" data-act="prAsk">Promote everyone…</button></div>`:note("Only the principal or admin promotes",bed?"You can enter the board results here, or upload the result sheet in Board exam results. The principal or admin checks the list and promotes.":"The principal or admin checks the list and promotes the students.","blue")}
      ${last?`<p class="sub">Last promotion: ${esc(last.y)} on ${esc(last.at)} · ${last.up} moved up, ${last.stay} stayed, ${last.out} completed school, ${last.left} left.</p>`:""}
      ${ALUMNI.length?block("Alumni · "+ALUMNI.length,card(table(["Student","Last class","Year","Reason"],ALUMNI.slice(-30).reverse().map(a=>`<tr><td><b>${esc(a.name)}</b><div class="sub mono">${a.id}</div></td><td>${esc(a.cls)}</td><td>${esc((a.left||{}).y||"")}</td><td>${esc((a.left||{}).why||"")}</td></tr>`)))):""}</div>`;
  }};
ACT.prDec=(d,el)=>{if(!P())return;const R=PR();R.dec[d.id]=Object.assign({},R.dec[d.id],{d:el.value});save();};
ACT.prGrp=(d,el)=>{if(!P())return;const R=PR();R.dec[d.id]=Object.assign({},R.dec[d.id],{grp:el.value});save();};
ACT.prBoard=(d,el)=>{if(!(P()||EXC()))return;const R=PR(),s=STUDENTS.find(x=>x.id===d.id);if(!s)return;const g=gradeOf(s.cls);
  const b=Object.assign({max:BMAX[g]},R.board[d.id]);
  if(d.f==="total"){const v=el.value===""?null:parseInt(el.value,10);if(v!=null&&!(v>=0&&v<=b.max)){el.value=b.total!=null?b.total:"";toast("The total must be between 0 and "+b.max);return;}b.total=v;}
  else b.res=el.value||undefined;
  R.board[d.id]=b;save();};
/* the total box never holds more than the maximum: a digit that would go over it is taken back at once */
document.addEventListener("input",e=>{const el=e.target;if(!el.matches||!el.matches(".pr-board input"))return;
  const v=el.value.replace(/^0+(?=\d)/,"");
  if(+v>+el.max||+v<0){el.value=el.dataset.ok!=null?el.dataset.ok:el.defaultValue;toast("The total can't be more than "+el.max);return;}
  if(v!==el.value)el.value=v;el.dataset.ok=v;});
ACT.prAsk=()=>{if(!P())return;const R=PR(),L=STUDENTS.map(s=>[s,decOf(s),goesTo(s)]);
  const up=L.filter(x=>x[1]==="promote"&&!x[2].bad).length,stay=L.filter(x=>x[1]==="repeat"||x[1]==="wait"||(x[1]==="promote"&&x[2].bad)).length,out=L.filter(x=>x[1]==="out").length,left=L.filter(x=>x[1]==="leave").length;
  openModal(()=>modalFrame("Promote everyone to "+nextYear(R.year)+"?",`<div class="pr-sum">${[[up,"move up"],[stay,"stay in their class"],[out,"complete school"],[left,"leave (TC)"]].map(([n,l])=>`<div class="pr-s"><b>${n}</b><span>${l}</span></div>`).join("")}</div>
    <form data-form="prDo" class="formgrid">
      <label class="asc-check full"><input type="checkbox" name="az" checked><span>Number the rolls in A–Z order in every class</span></label>
      <label class="asc-check full"><input type="checkbox" name="fresh" checked><span>Start the new year: keep this year's marks in each student's history, then give everyone empty mark sheets and set every exam back to Scheduled</span></label>
      <p class="sub full">Students who complete school or leave are moved to the alumni list with their records. This can't be undone from this page, so check the classes first.</p>
      <div class="field full asc-btns"><button type="button" class="btn" data-act="closeModal">Not yet</button><button class="btn primary">Promote now</button></div></form>`));};
FORM.prDo=d=>{if(!P())return;const R=PR(),yr=R.year,at=typeof isoShort==="function"?isoShort(todayISO):String(todayISO);
  const plan=STUDENTS.map(s=>({s,d:decOf(s),go:goesTo(s),r:result(s),y:yearPct(s),grp:grpOf(s)}));
  let up=0,stay=0,out=0,left=0;const gone=[];
  const fresh=!!d.fresh,az=!!d.az;
  plan.forEach(({s,d:dec,go,r,y,grp})=>{
    const h={y:yr,cls:s.cls,roll:s.roll,pct:y,res:r.t};const br=R.board[s.id];if(br&&br.res)h.board=br;
    if(fresh)h.marks=JSON.parse(JSON.stringify(MARKS[s.id]||{}));
    s.hist=(s.hist||[]).concat([h]);
    if(dec==="promote"&&!go.bad){if(gradeOf(s.cls)==="10"){s.group=grp;if(br&&br.total!=null){s.prevMarks=br.total;s.prevMax=br.max||500;}}
      s.cls=go.cls;if(!SENIOR(s.cls))delete s.group;up++;}
    else if(dec==="out"||dec==="leave"){gone.push([s,dec]);if(dec==="out")out++;else left++;}
    else stay++;});
  gone.forEach(([s,dec])=>{ALUMNI.push(Object.assign(JSON.parse(JSON.stringify(s)),{left:{y:yr,at,why:dec==="out"?"Completed Class 12":"Left after "+s.cls}}));
    const i=STUDENTS.indexOf(s);if(i>=0)STUDENTS.splice(i,1);delete MARKS[s.id];});
  if(fresh){STUDENTS.forEach(s=>{MARKS[s.id]={};EXAMS.forEach(e=>{MARKS[s.id][e.id]={};});});
    EXAMS.forEach(e=>{e.state="Scheduled";delete e.deadline;LOCK[e.id]={};});Object.keys(PUBLISHED).forEach(k=>{PUBLISHED[k]=false;});
    Object.keys(REMARKS).forEach(k=>{delete REMARKS[k];});}
  /* today's registers start empty after the move */
  [TODAY_REG,TODAY_REG_AN].forEach(T=>Object.values(T).forEach(r=>{if(r&&r.marks)r.marks={};}));
  if(az)CLASSES.forEach(c=>VP().renumber(c,true));
  PROMO.done=(PROMO.done||[]).concat([{y:yr,at,by:S.user.id,up,stay,out,left}]);PROMO.year=nextYear(yr);PROMO.dec={};PROMO.board={};
  closeModal();audit(`Year-end promotion ${yr}: ${up} moved up, ${stay} stayed, ${out} completed school, ${left} left`,"Staff only");
  toast("Promotion done · "+up+" moved up · "+(out+left)+" to alumni · new year "+R.year);deriveAll();save();};

/* menus */
const addMenu=(okey,after,id)=>{const R=OFFICE_ROLES[okey];if(!R)return;const g=R.menu.find(([,i])=>i.includes(after))||R.menu[0];if(!g[1].includes(id))g[1].splice(g[1].indexOf(after)+1,0,id);};
/* v84: Student promotion is not in Exam work (user's request); board results come from Exam work → Board exam results */
/* v82: the admin panel has Add students and Student promotion (user's request) */
if(OFFICE_ROLES.admin){const g=OFFICE_ROLES.admin.menu[0][1];["adstu","promo"].forEach((id,i)=>{if(!g.includes(id)){const at=g.indexOf("adup");g.splice(at<0?1:at+1+i,0,id);}});}
if(PAGES.adstu){PAGES.adstu.name="Add students";PAGES.adstu.title="Add students";PAGES.adstu.sub="Add a new student, or import many at once from a file. The admission number and logins are made automatically.";}addMenu("front","acsec","promo");
if(typeof MENUS==="object"&&MENUS.principal){const g=MENUS.principal.find(([,i])=>i.includes("acsec"));if(g&&!g[1].includes("promo"))g[1].splice(g[1].indexOf("acsec")+1,0,"promo");}
if(typeof SHORT_NAMES==="object")SHORT_NAMES.promo="Promote";
})();
