"use strict";
/* =====================================================================
   Timetable editor (principal and vice-principal).
   Click a period to change it, drag one period onto another to swap,
   live clash and workload checks, undo/redo, auto-fill, auto-fix,
   draft → publish, bell timings and weekly subject targets.
   ===================================================================== */
const TT_MAX={week:32,day:6,run:3};
const SUB_TONE={English:"purple",Hindi:"orange",Mathematics:"blue",Numbers:"blue",Science:"green",EVS:"green","Social Science":"pink","Art & Craft":"pink",Physics:"teal",Chemistry:"amber","Computer Sc.":"teal",Games:"mute",Library:"mute",Music:"mute",Free:"mute"};
let TT_DRAFT=null;const TT_UNDO=[],TT_REDO=[];

const ttG=()=>TT_DRAFT||GRID;
const ttMob=()=>window.matchMedia&&window.matchMedia("(max-width:760px)").matches;
let ttWasMob=null;window.addEventListener("resize",()=>{const m=ttMob();if(ttWasMob!==null&&m!==ttWasMob&&S.page==="timetable")render(true);ttWasMob=m;});
const canEditTT=()=>duty("tt");
const ttClone=g=>JSON.parse(JSON.stringify(g));
const ttKey=(c,d,p)=>c+"|"+d+"|"+p;
const ttParse=k=>k.split("|");
const ttShort=id=>{const n=tname(id).split(" ");return n.length>1?n[0][0]+". "+n.slice(-1)[0]:n[0];};
function ttEdit(fn){if(!TT_DRAFT)TT_DRAFT=ttClone(GRID);TT_UNDO.push(JSON.stringify(TT_DRAFT));if(TT_UNDO.length>60)TT_UNDO.shift();TT_REDO.length=0;fn(TT_DRAFT);
  /* a timetable in-charge of one range (UKG–8 or 9–12) changes only those classes */
  if(S.role==="teacher"){let back=0;CLASSES.forEach(c=>{if(!ttOK(S.user,c)&&JSON.stringify(TT_DRAFT[c])!==JSON.stringify(GRID[c])){TT_DRAFT[c]=ttClone(GRID[c]);back++;}});
    if(back)setTimeout(()=>toast("Only "+ttLabel(S.user).replace("Timetable in-charge · ","")+" classes were changed · the other classes are not yours"),50);}}
function ttSet(g,c,d,p,sub,t){g[c][d][p]=sub==="Free"?{sub:"Free",t:null,extra:true}:EXTRA.includes(sub)?{sub,t:null,extra:true}:{sub,t:t||teacherFor(c,sub)};}
function ttBusy(g,t,d,p,except){return CLASSES.find(c=>c!==except&&g[c][d][p].t===t)||null;}
function ttClashes(g){
  const cells=new Set();let n=0;
  DAYS.forEach(d=>PIDS.forEach(p=>{const seen={};CLASSES.forEach(c=>{const t=g[c][d][p].t;if(!t)return;if(seen[t]){n++;cells.add(ttKey(seen[t],d,p));cells.add(ttKey(c,d,p));}else seen[t]=c;});}));
  return{cells,n};
}
function ttChanges(){
  if(!TT_DRAFT)return[];const out=[];
  CLASSES.forEach(c=>DAYS.forEach(d=>PIDS.forEach(p=>{const a=GRID[c][d][p],b=TT_DRAFT[c][d][p];if(a.sub!==b.sub||a.t!==b.t)out.push({c,d,p,a,b});})));
  return out;
}
function ttLoad(g,t){
  let week=0,run=0;const days={};
  DAYS.forEach(d=>{days[d]=0;let r=0;PIDS.forEach(p=>{if(p==="IV")r=0;if(CLASSES.some(c=>g[c][d][p].t===t)){week++;days[d]++;r++;run=Math.max(run,r);}else r=0;});});
  return{week,days,maxDay:Math.max(...Object.values(days)),run};
}
function ttCount(g,c){const n={};DAYS.forEach(d=>PIDS.forEach(p=>{const s=g[c][d][p].sub;n[s]=(n[s]||0)+1;}));return n;}
const ttWho=x=>x.t?tname(x.t):x.sub==="Free"?"free period":"activity";

/* ---------- page ---------- */
PAGES.timetable={name:"Timetable",icon:"grid",mod:"teaching",title:"Timetable",
  sub:()=>canEditTT()?(ttMob()?"Tap a period to change it. Changes stay in draft until you publish.":"Click a period to change it, or drag one period onto another to swap. Changes stay in draft until you publish."):"Class and teacher timetables.",
  view(){
    const v=tab("tv","class"),g=ttG(),clash=ttClashes(g),ch=ttChanges(),edit=canEditTT();
    const tabs=[["class",edit?"Edit by class":"By class"],["teacher","By teacher"],["school","Whole school"]];if(edit)tabs.push(["bells","Bell timings and targets"]);
    const tools=edit?`<div class="row c tttools">
        <button class="btn sm" data-act="ttUndo"${TT_UNDO.length?"":" disabled"} title="Undo">↶ Undo${TT_UNDO.length?" ("+TT_UNDO.length+")":""}</button>
        <button class="btn sm" data-act="ttRedo"${TT_REDO.length?"":" disabled"} title="Redo">↷ Redo</button>
        ${clash.n?`<button class="btn sm danger" data-act="ttFix">⚠ ${clash.n} clash${clash.n>1?"es":""} · Fix automatically</button>`:pill("No clashes","ok")}
      </div>`:(clash.n?pill(clash.n+" clashes","bad"):pill("No clashes","ok"));
    const draft=edit&&ch.length?`<div class="note t-amber ttdraft"><div class="row c" style="justify-content:space-between;gap:10px">
        <div><b>Draft · ${ch.length} period${ch.length>1?"s":""} changed, not published yet</b><span class="sub">Teachers, students and parents still see the old timetable.${clash.n?" Fix the clashes before publishing.":""}</span></div>
        <div class="row c"><button class="btn sm" data-act="ttDiscard">Discard draft</button><button class="btn sm primary" data-act="ttPublish"${clash.n?" disabled":""}>Publish and notify</button></div></div>
        <details style="margin-top:8px"><summary class="sub" style="cursor:pointer">See what changed</summary><div class="list" style="margin-top:6px">${ch.slice(0,40).map(x=>`<div><span class="dot"></span><div class="grow">${cl(x.c)} · ${x.d} period ${x.p}: <s class="sub">${esc(x.a.sub)} (${esc(ttWho(x.a))})</s> → <b>${esc(x.b.sub)}</b> (${esc(ttWho(x.b))})</div><button class="btn sm" data-act="ttGoto" data-k="${ttKey(x.c,x.d,x.p)}">Show</button></div>`).join("")}</div></details></div>`:"";
    let body="";
    if(v==="class")body=ttClassView(g,clash,ch,edit);
    if(v==="teacher")body=ttTeacherView(g,clash);
    if(v==="school")body=ttSchoolView(g,clash);
    if(v==="bells"&&edit)body=ttBellsView();
    ttWasMob=ttMob();
    const mbar=edit&&ttMob()&&ch.length?`<div class="ttmbar"><button class="btn" data-act="ttUndo" aria-label="Undo">↶</button><div class="grow"><b>${ch.length} change${ch.length>1?"s":""}</b><small>${clash.n?`<span style="color:var(--red)">⚠ ${clash.n} clash${clash.n>1?"es":""}</span>`:"not published yet"}</small></div>${clash.n?`<button class="btn danger" data-act="ttFix">Fix</button>`:`<button class="btn primary" data-act="ttPublish">Publish</button>`}</div>`:"";
    return `<div class="row c" style="justify-content:space-between">${subtabs("tv",tabs)}${tools}</div>${draft}${body}${mbar}`;
  }};

/* ---------- edit by class ---------- */
function ttClassView(g,clash,ch,edit){
  let mine="";
  if(edit&&S.role==="teacher"){if(!S.ui.tcl||!CLASSES.includes(S.ui.tcl)){const f=CLASSES.find(x=>ttOK(S.user,x));if(f)S.ui.tcl=f;}
    if(!ttOK(S.user,S.ui.tcl)){edit=false;mine=note("View only","You are "+ttLabel(S.user)+". Choose one of those classes to change it.","blue");}}
  return mine+ttClassView0(g,clash,ch,edit);
}
function ttClassView0(g,clash,ch,edit){
  const c=tab("tcl","10-A"),sel=(S.ui.tsel||"").startsWith(c+"|")?S.ui.tsel:null,swap=S.ui.tswap;
  const chSet=new Set(ch.map(x=>ttKey(x.c,x.d,x.p)));
  if(ttMob())return ttMobileClass(g,clash,chSet,edit,c,sel);
  let h=`<div class="ttwrap"><div class="ttg"><span></span>${DAYS.map(d=>`<span class="hd${d===TODAY.day?" today":""}">${d}${d===TODAY.day?" · today":""}</span>`).join("")}`;
  PERIODS.forEach(([p,time])=>{
    if(p==="Break"){h+=`<span class="brk">Break · ${time} · 20 minutes</span>`;return;}
    h+=`<span class="pl"><b>${p}</b><span class="sub">${time}</span></span>`;
    DAYS.forEach(d=>{const k=ttKey(c,d,p),x=g[c][d][p],free=x.sub==="Free";
      const cls=["ttc","t-"+(SUB_TONE[x.sub]||"mute"),free?"free":"",x.extra&&!free?"act":"",clash.cells.has(k)?"clash":"",sel===k?"sel":"",swap===k?"swapsrc":"",chSet.has(k)?"changed":""].filter(Boolean).join(" ");
      h+=`<button class="${cls}" data-act="ttCell" data-k="${k}"${edit?' draggable="true"':""} aria-label="${d} period ${p}: ${esc(x.sub)}${x.t?" with "+esc(tname(x.t)):""}">${clash.cells.has(k)?'<span class="warn" title="Teacher double-booked">⚠</span>':""}<b>${esc(x.sub)}</b><small>${x.t?esc(ttShort(x.t)):free?"—":"activity"}</small></button>`;});
  });
  h+=`</div></div>`;
  const cnt=ttCount(g,c),Q=TTQ[c];
  const quota=hbars(SUBJECTS[c].map(s=>{const n=cnt[s]||0,q=Q[s]||0;return{label:s,value:n,max:Math.max(q,n,1),show:n+" / "+q+(n<q?" · "+(q-n)+" short":n>q?" · "+(n-q)+" extra":" ✓"),tone:n<q?"amber":n>q?"blue":"green"};}),true);
  const acts=EXTRA.concat("Free").map(s=>`${s} ${cnt[s]||0}`).join(" · ");
  const ct=STAFF.find(x=>x.ct===c);
  return `<div class="row c">${classPicker("tcl","10-A")}<span class="sub" style="align-self:end;padding-bottom:10px">${ROOM[c]} · class teacher ${ct?esc(ct.n):"—"}</span>
      <div class="grow"></div>
      ${edit?`<button class="btn sm" data-act="ttAutoFill" data-c="${c}">✦ Auto-fill free periods</button>`:""}
      <button class="btn sm" data-act="ttPrint" data-c="${c}">Print</button><button class="btn sm" data-act="ttCsv" data-c="${c}">Download (CSV)</button></div>
    ${swap?note("Swap mode","Now click the period to swap with "+esc(ttParse(swap)[1])+" period "+ttParse(swap)[2]+". <button class=\"btn sm\" data-act=\"ttSwapCancel\">Cancel</button>","blue"):""}
    <div class="tte">${card(h)}<div class="ttpanel">${ttPanel(g,c,sel,edit)}</div></div>
    <div class="grid g2">${block("Periods per week","<div class=\"card\">"+quota+`<div class="foot"><span>Activities and free: ${acts}</span></div></div>`,"placed / target")}
      ${block("Teachers of "+cl(c),table(["Teacher","Periods here","Week load","Most in a day","Longest run"],[...new Set(DAYS.flatMap(d=>PIDS.map(p=>g[c][d][p].t)).filter(Boolean))].map(t=>{const L=ttLoad(g,t),here=DAYS.reduce((a,d)=>a+PIDS.filter(p=>g[c][d][p].t===t).length,0);
        return `<tr><td><b>${esc(tname(t))}</b></td><td class="num">${here}</td><td>${pill(L.week+" / "+TT_MAX.week,L.week>TT_MAX.week?"bad":L.week>TT_MAX.week-3?"warn":"ok")}</td><td class="num">${L.maxDay>TT_MAX.day?`<b style="color:var(--red)">${L.maxDay}</b>`:L.maxDay}</td><td class="num">${L.run>TT_MAX.run?`<b style="color:var(--amber)">${L.run} in a row</b>`:L.run}</td></tr>`;}),480))}</div>`;
}
function ttPanel(g,c,sel,edit){
  if(!sel)return card(`<b>How to edit</b><div class="list" style="margin-top:8px">
      <div><span class="dot"></span><div class="grow"><b>Click</b> a period to change the subject or teacher</div></div>
      <div><span class="dot"></span><div class="grow"><b>Drag</b> one period onto another to swap them</div></div>
      <div><span class="dot"></span><div class="grow">A <b>⚠</b> means a teacher is in two classes at once</div></div>
      <div><span class="dot"></span><div class="grow">A dot in the corner marks a period changed in this draft</div></div>
      <div><span class="dot"></span><div class="grow">Nothing reaches teachers or parents until you <b>publish</b></div></div></div>
      <div class="key" style="margin-top:12px">${SUBJECTS[c].map(s=>`<span class="t-${SUB_TONE[s]}"><i style="background:var(--c)"></i>${s}</span>`).join("")}</div>`,"sheet");
  const [,d,p]=ttParse(sel),x=g[c][d][p];
  const head=`<div class="row c" style="justify-content:space-between"><div><span class="sub">${cl(c)} · ${d}</span><div style="font-family:var(--display);font-size:20px;font-weight:600">Period ${p} · ${PTIME[p]}</div></div><button class="btn sm" data-act="ttDeselect" aria-label="Close">✕</button></div>`;
  if(!edit)return card(head+`<div class="rows" style="margin-top:8px"><div><span>Subject</span><b>${esc(x.sub)}</b></div><div><span>Teacher</span><b>${esc(ttWho(x))}</b></div></div>`,"sheet");
  const subOpts=[...SUBJECTS[c],...EXTRA,"Free"];
  const quals=x.extra?[]:TEACHERS.filter(t=>t.subs.includes(x.sub)).sort((a,b)=>(b.id===teacherFor(c,x.sub))-(a.id===teacherFor(c,x.sub)));
  const freeNow=TEACHERS.filter(t=>!ttBusy(g,t.id,d,p,c)&&x.t!==t.id);
  return card(`${head}
    <div class="field" style="margin-top:10px"><label for="tts">Subject</label><select id="tts" data-chg="ttSub" data-k="${sel}">${opts(subOpts,x.sub)}</select></div>
    ${x.extra?`<p class="sub" style="margin-top:8px">${x.sub==="Free"?"Free period: no teacher needed.":"Activity period: supervised by the class teacher."}</p>`:`
    <span class="flabel" style="margin-top:12px;display:block">Teacher</span>
    <div class="ttpick">${quals.map(t=>{const b=ttBusy(g,t.id,d,p,c),L=ttLoad(g,t.id),on=x.t===t.id;
      return `<button class="${on?"on":""}" data-act="ttTeacher" data-k="${sel}" data-id="${t.id}" aria-pressed="${on}"><span class="av">${ini(t.n)}</span><span class="grow"><b>${esc(t.n)}</b><small>${L.days[d]} periods on ${d} · ${L.week}/week</small></span>${b?pill("Busy · "+b,"bad"):pill("Free","ok")}</button>`;}).join("")||`<p class="sub">No teacher is set up for ${esc(x.sub)}.</p>`}</div>`}
    <div class="row" style="margin-top:12px"><button class="btn sm" data-act="ttSwapStart" data-k="${sel}">⇄ Swap with another period</button>${x.sub!=="Free"?`<button class="btn sm" data-act="ttClear" data-k="${sel}">Make free period</button>`:""}</div>
    <details style="margin-top:12px"><summary class="sub" style="cursor:pointer">Teachers free in this period (${freeNow.length})</summary><p class="sub" style="margin-top:6px">${freeNow.map(t=>esc(t.n)+" ("+t.subs.join(", ")+")").join(" · ")||"None"}</p></details>`,"sheet");
}

/* ---------- by teacher ---------- */
function ttTeacherView(g,clash){
  const t=tab("tch","EMP-104"),L=ttLoad(g,t),me=stf(t);
  let h=`<div class="ttwrap"><div class="ttg"><span></span>${DAYS.map(d=>`<span class="hd${d===TODAY.day?" today":""}">${d} <span class="sub">${L.days[d]}</span></span>`).join("")}`;
  PERIODS.forEach(([p,time])=>{
    if(p==="Break"){h+=`<span class="brk">Break · ${time}</span>`;return;}
    h+=`<span class="pl"><b>${p}</b><span class="sub">${time}</span></span>`;
    DAYS.forEach(d=>{const cs=CLASSES.filter(c=>g[c][d][p].t===t);
      if(!cs.length){h+=`<span class="ttc free"><b>Free</b><small>—</small></span>`;return;}
      const c=cs[0],x=g[c][d][p],bad=cs.length>1;
      h+=`<button class="ttc t-${SUB_TONE[x.sub]||"mute"}${bad?" clash":""}" data-act="ttGoto" data-k="${ttKey(c,d,p)}">${bad?'<span class="warn">⚠</span>':""}<b>${cs.map(cl).join(" + ")}</b><small>${esc(x.sub)}</small></button>`;});
  });
  h+=`</div></div>`;
  const all=TEACHERS.map(x=>[x,ttLoad(g,x.id)]);
  return `<div class="row c">${selectUI("tch","Teacher",TEACHERS.map(x=>[x.id,x.n+" · "+x.subs.join(", ")]),"EMP-104")}</div>
    <div class="grid g4">${stat("Periods this week",L.week+" / "+TT_MAX.week,"",{bar:pct(L.week,TT_MAX.week)})}${stat("Most in one day",L.maxDay,"limit "+TT_MAX.day,{tone:L.maxDay>TT_MAX.day?"red":undefined})}${stat("Longest run",L.run+" in a row","best ≤ "+TT_MAX.run,{tone:L.run>TT_MAX.run?"amber":undefined})}${stat("Free periods",DAYS.length*PIDS.length-L.week,"for planning and covers")}</div>
    ${card(h)}<p class="sub">${esc(me?me.n:"")}: click a period to open that class and edit it.</p>
    ${block("Workload of all teachers",table(["Teacher","Subjects","Week load","Mon","Tue","Wed","Thu","Fri","Sat","Longest run"],all.map(([x,l])=>`<tr><td><a href="#" data-ui="tch:${x.id}"><b>${esc(x.n)}</b></a></td><td class="sub">${x.subs.join(", ")}</td><td style="min-width:150px"><div class="meter t-${l.week>TT_MAX.week?"red":l.week>TT_MAX.week-3?"amber":"green"}"><i style="width:${Math.min(100,pct(l.week,TT_MAX.week))}%"></i></div><span class="sub">${l.week} / ${TT_MAX.week}</span></td>${DAYS.map(d=>`<td class="num"${l.days[d]>TT_MAX.day?' style="color:var(--red);font-weight:700"':""}>${l.days[d]}</td>`).join("")}<td class="num">${l.run}</td></tr>`),900),"limits: "+TT_MAX.week+" a week, "+TT_MAX.day+" a day")}`;
}

/* ---------- whole school, one day ---------- */
function ttSchoolView(g,clash){
  const d=tab("tsd",pickDay());
  const freeCount=p=>TEACHERS.filter(t=>!CLASSES.some(c=>g[c][d][p].t===t.id)).length;
  return `<div class="row c"><div class="subtabs" role="tablist">${DAYS.map(x=>`<button role="tab" data-ui="tsd:${x}" aria-selected="${x===d}">${x}${x===TODAY.day?" · today":""}</button>`).join("")}</div></div>
    <div class="tablewrap"><table class="ttm"><thead><tr><th>Class</th>${PIDS.map(p=>`<th>${p}<div class="sub">${PTIME[p]}</div></th>`).join("")}</tr></thead><tbody>
    ${CLASSES.map(c=>`<tr><td><b>${cl(c)}</b></td>${PIDS.map(p=>{const x=g[c][d][p],k=ttKey(c,d,p),bad=clash.cells.has(k);
      return `<td><button class="chipc t-${SUB_TONE[x.sub]||"mute"}${bad?" clash":""}${x.sub==="Free"?" free":""}" data-act="ttGoto" data-k="${k}" title="${esc(x.sub)} · ${esc(ttWho(x))}">${bad?"⚠ ":""}<b>${esc(x.sub)}</b><small>${x.t?esc(ttShort(x.t)):"—"}</small></button></td>`;}).join("")}</tr>`).join("")}
    <tr><td class="sub">Teachers free</td>${PIDS.map(p=>`<td class="num sub">${freeCount(p)}</td>`).join("")}</tr></tbody></table></div>
    <p class="sub">Click any period to open that class in the editor. ${clash.n?`<b style="color:var(--red)">${clash.n} clashes this week.</b>`:"No teacher is double-booked."}</p>`;
}

/* ---------- bell timings and targets ---------- */
function ttBellsView(){
  const c=tab("tcl","10-A");
  return `<div class="grid g2">${block("Bell timings",card(table(["Period","Starts at",""],PERIODS.map(([p,t],i)=>`<tr><td><b>${p}</b></td><td><input type="time" value="${t}" aria-label="Start of ${p}" data-chg="ttBell" data-i="${i}"></td><td class="sub">${p==="Break"?"20 minutes":"45 minutes"}</td></tr>`),300)+`<p class="sub" style="margin-top:8px">New times show everywhere at once: timetables, attendance and the parent app.</p>`,"sheet"))}
    ${block("Periods per week · "+cl(c),card(`<div class="row">${classPicker("tcl","10-A")}</div>`+table(["Subject","Target a week","Placed now"],SUBJECTS[c].map(s=>`<tr><td><b>${s}</b></td><td><input type="number" min="0" max="12" value="${TTQ[c][s]||0}" aria-label="Target for ${s}" data-chg="ttQuota" data-c="${c}" data-s="${esc(s)}" style="width:80px"></td><td class="num">${ttCount(ttG(),c)[s]||0}</td></tr>`),300)+`<p class="sub" style="margin-top:8px">Total ${sum(Object.values(TTQ[c]))} of ${DAYS.length*PIDS.length} periods. The rest are games, library, music or free.</p>`,"sheet"))}</div>
    ${block("Workload limits",card(`<div class="formgrid">
      <div class="field"><label for="tm1">Most periods a week</label><input id="tm1" type="number" min="10" max="42" value="${TT_MAX.week}" data-chg="ttMax" data-k="week"></div>
      <div class="field"><label for="tm2">Most periods a day</label><input id="tm2" type="number" min="2" max="7" value="${TT_MAX.day}" data-chg="ttMax" data-k="day"></div>
      <div class="field"><label for="tm3">Most in a row</label><input id="tm3" type="number" min="1" max="7" value="${TT_MAX.run}" data-chg="ttMax" data-k="run"></div></div>`,"sheet"))}`;
}

/* ---------- actions ---------- */
function ttAfter(keys,msg){const cl2=ttClashes(ttG()).cells;const bad=keys.some(k=>cl2.has(k));toast(msg+(bad?" · ⚠ this creates a clash":""));render(true);}
function ttSwap(a,b){
  const [c1,d1,p1]=ttParse(a),[c2,d2,p2]=ttParse(b);
  ttEdit(g=>{const x=g[c1][d1][p1];g[c1][d1][p1]=g[c2][d2][p2];g[c2][d2][p2]=x;});
  S.ui.tswap=null;S.ui.tsel=ttMob()?null:b;
  ttAfter([a,b],`Swapped ${d1} ${p1} with ${d2} ${p2}`);
}
ACT.ttCell=d=>{
  if(S.ui.tswap&&S.ui.tswap!==d.k){ttSwap(S.ui.tswap,d.k);return;}
  if(S.ui.tswap===d.k){S.ui.tswap=null;render(true);return;}
  S.ui.tsel=S.ui.tsel===d.k?null:d.k;render(true);
};
ACT.ttDeselect=()=>{S.ui.tsel=null;render(true);};
ACT.ttGoto=d=>{const [c]=ttParse(d.k);S.ui.tv="class";S.ui.tcl=c;S.ui.tsel=d.k;S.ui.tswap=null;render(true);};
ACT.ttSub=(d,el)=>{const [c,dd,p]=ttParse(d.k);ttEdit(g=>ttSet(g,c,dd,p,el.value));ttAfter([d.k],`${dd} ${p}: ${el.value}`);};
ACT.ttTeacher=d=>{const [c,dd,p]=ttParse(d.k);ttEdit(g=>{g[c][dd][p].t=d.id;});ttAfter([d.k],`${dd} ${p}: ${tname(d.id)}`);};
ACT.ttClear=d=>{const [c,dd,p]=ttParse(d.k);ttEdit(g=>ttSet(g,c,dd,p,"Free"));toast(`${dd} ${p} is now a free period`);render(true);};
ACT.ttSwapStart=d=>{S.ui.tswap=d.k;if(!ttMob())S.ui.tsel=null;else S.ui.tswd=ttParse(d.k)[1];render(true);};
ACT.ttSwapCancel=()=>{S.ui.tswap=null;render(true);};
ACT.ttUndo=()=>{if(!TT_UNDO.length)return;TT_REDO.push(JSON.stringify(TT_DRAFT));TT_DRAFT=JSON.parse(TT_UNDO.pop());if(!ttChanges().length&&!TT_UNDO.length)TT_DRAFT=null;toast("Undone");render(true);};
ACT.ttRedo=()=>{if(!TT_REDO.length)return;TT_UNDO.push(JSON.stringify(TT_DRAFT||GRID));TT_DRAFT=JSON.parse(TT_REDO.pop());toast("Redone");render(true);};
ACT.ttDiscard=()=>{TT_DRAFT=null;TT_UNDO.length=0;TT_REDO.length=0;S.ui.tsel=null;toast("Draft discarded · the published timetable is unchanged");render(true);};
ACT.ttPublish=()=>{
  const ch=ttChanges();if(!ch.length)return;
  if(ttClashes(TT_DRAFT).n){toast("Fix the clashes before publishing");return;}
  ch.forEach(({c,d,p})=>{GRID[c][d][p]=TT_DRAFT[c][d][p];});
  const classes=[...new Set(ch.map(x=>x.c))],teachers=[...new Set(ch.flatMap(x=>[x.a.t,x.b.t]).filter(Boolean))];
  teachers.forEach(t=>message(tname(t),"Your timetable has changed. Open My timetable to see it.","App","timetable"));
  message("Parents and students of "+classes.map(cl).join(", "),"The class timetable has been updated","App","timetable");
  NOTICES.unshift({id:"N-"+(90+NOTICES.length),title:"Timetable updated for "+classes.map(cl).join(", "),body:ch.length+" periods changed. The new timetable is in the app.",tag:"Timetable",aud:classes.length===1?cl(classes[0]):"Everyone",ch:["App"],date:"Today",by:S.user.n,read:0,total:330});
  audit(`Published timetable: ${ch.length} periods in ${classes.join(", ")}`,"Staff only");
  TT_DRAFT=null;TT_UNDO.length=0;TT_REDO.length=0;
  toast(`Published · ${teachers.length} teachers and ${classes.length} class${classes.length>1?"es":""} told`);render(true);
};
ACT.ttAutoFill=d=>{
  const c=d.c;let filled=0;
  ttEdit(g=>{DAYS.forEach(dd=>PIDS.forEach(p=>{
    if(g[c][dd][p].sub!=="Free")return;
    const cnt=ttCount(g,c),need=SUBJECTS[c].map(s=>[s,(TTQ[c][s]||0)-(cnt[s]||0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    for(const [s] of need){
      if(PIDS.filter(q=>g[c][dd][q].sub===s).length>=2)continue;
      const t=TEACHERS.filter(x=>x.subs.includes(s)).sort((a,b)=>(b.id===teacherFor(c,s))-(a.id===teacherFor(c,s))).find(x=>!ttBusy(g,x.id,dd,p,c)&&ttLoad(g,x.id).days[dd]<TT_MAX.day);
      if(t){g[c][dd][p]={sub:s,t:t.id};filled++;break;}
    }
  }));});
  if(!filled){TT_UNDO.pop();if(!ttChanges().length)TT_DRAFT=null;}
  toast(filled?`Filled ${filled} free period${filled>1?"s":""} with the subjects most short of their target`:"Nothing to fill: no free periods, or every subject has met its target");render(true);
};
ACT.ttFix=()=>{
  let fixed=0;
  ttEdit(g=>{
    for(let round=0;round<4;round++){
      const cells=[...ttClashes(g).cells];if(!cells.length)break;
      for(const k of cells){
        const [c,d,p]=ttParse(k),x=g[c][d][p];if(!x.t||!ttBusy(g,x.t,d,p,c))continue;
        const alt=TEACHERS.find(t=>t.subs.includes(x.sub)&&t.id!==x.t&&!ttBusy(g,t.id,d,p,c));
        if(alt){x.t=alt.id;fixed++;continue;}
        let done=false;
        for(const d2 of DAYS){for(const p2 of PIDS){if(d2===d&&p2===p)continue;const y=g[c][d2][p2];
          if(!ttBusy(g,x.t,d2,p2,c)&&(!y.t||!ttBusy(g,y.t,d,p,c))){g[c][d][p]=y;g[c][d2][p2]=x;fixed++;done=true;break;}}if(done)break;}
        if(done)continue;
        const cnt=ttCount(g,c);
        const repl=SUBJECTS[c].filter(s=>s!==x.sub).sort((a,b)=>((TTQ[c][b]||0)-(cnt[b]||0))-((TTQ[c][a]||0)-(cnt[a]||0)))
          .map(s=>[s,TEACHERS.find(t=>t.subs.includes(s)&&!ttBusy(g,t.id,d,p,c))]).find(([,t])=>t);
        if(repl){g[c][d][p]={sub:repl[0],t:repl[1].id};fixed++;}
      }
    }
  });
  const left=ttClashes(ttG()).n;
  toast(left?`Fixed ${fixed}; ${left} need a manual change`:`All clashes fixed (${fixed} change${fixed>1?"s":""})`);render(true);
};
ACT.ttBell=(d,el)=>{const i=+d.i,v=el.value;if(!v)return;PERIODS[i][1]=v;PTIME[PERIODS[i][0]]=v;audit("Changed bell time for "+PERIODS[i][0]+" to "+v,"Staff only");toast(PERIODS[i][0]+" now starts at "+v);render(true);};
ACT.ttQuota=(d,el)=>{TTQ[d.c][d.s]=Math.max(0,Math.min(12,parseInt(el.value,10)||0));toast(d.s+": "+TTQ[d.c][d.s]+" periods a week");render(true);};
ACT.ttMax=(d,el)=>{TT_MAX[d.k]=Math.max(1,parseInt(el.value,10)||1);render(true);};
ACT.ttPrint=d=>openModal(()=>modalFrame("Timetable · "+cl(d.c),`<p class="sub">${TODAY.term} · ${ROOM[d.c]}${TT_DRAFT?" · draft, not yet published":""}</p>`+timetableTable(ttG()[d.c],"class",d.c),{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}),{wide:true});
ACT.ttCsv=d=>{const g=ttG();csvDownload("timetable-"+d.c+".csv",["Period","Starts",...DAYS],PIDS.map(p=>[p,PTIME[p],...DAYS.map(dd=>{const x=g[d.c][dd][p];return x.sub+(x.t?" ("+tname(x.t)+")":"");})]));};

/* ---------- drag and drop ---------- */
document.addEventListener("dragstart",e=>{const b=e.target.closest&&e.target.closest(".ttc[data-k][draggable]");if(!b)return;e.dataTransfer.setData("text/plain",b.dataset.k);e.dataTransfer.effectAllowed="move";b.classList.add("dragging");});
document.addEventListener("dragover",e=>{const b=e.target.closest&&e.target.closest(".ttc[data-k][draggable]");if(!b)return;e.preventDefault();e.dataTransfer.dropEffect="move";document.querySelectorAll(".ttc.dragover").forEach(x=>x!==b&&x.classList.remove("dragover"));b.classList.add("dragover");});
document.addEventListener("dragleave",e=>{const b=e.target.closest&&e.target.closest(".ttc");if(b)b.classList.remove("dragover");});
document.addEventListener("drop",e=>{const b=e.target.closest&&e.target.closest(".ttc[data-k][draggable]");if(!b)return;e.preventDefault();const from=e.dataTransfer.getData("text/plain");if(from&&from!==b.dataset.k)ttSwap(from,b.dataset.k);});
document.addEventListener("dragend",()=>document.querySelectorAll(".ttc.dragging,.ttc.dragover").forEach(x=>x.classList.remove("dragging","dragover")));

/* ---------- phone layout: one day at a time + bottom sheet ---------- */
function ttDayChips(key,cur,dot){
  return `<div class="daychips" role="group" aria-label="Day">${DAYS.map(d=>`<button data-ui="${key}:${d}" aria-pressed="${d===cur}">${d}${d===TODAY.day?"<small>today</small>":""}${dot&&dot(d)?'<span class="dot" aria-label="has clash"></span>':""}</button>`).join("")}</div>`;
}
function ttRow(g,c,d,p,clash,chSet,extraCls=""){
  const k=ttKey(c,d,p),x=g[c][d][p],free=x.sub==="Free",bad=clash.cells.has(k);
  return `<button class="ttrow t-${SUB_TONE[x.sub]||"mute"}${free?" free":""}${x.extra&&!free?" act":""}${bad?" clash":""}${chSet.has(k)?" changed":""} ${extraCls}" data-act="ttCell" data-k="${k}">
    <span class="pt"><b>${p}</b><small>${PTIME[p]}</small></span>
    <span class="grow"><b>${esc(x.sub)}</b><small>${x.t?esc(tname(x.t)):free?"No teacher":"Activity"}</small></span>
    ${bad?'<span class="warn">⚠</span>':""}<span class="chev" aria-hidden="true">›</span></button>`;
}
function ttMobileClass(g,clash,chSet,edit,c,sel){
  const day=tab("tmd",pickDay());
  const list=PERIODS.map(([p,t])=>p==="Break"?`<div class="ttbrk">Break · ${t} · 20 min</div>`:ttRow(g,c,day,p,clash,chSet)).join("");
  const cnt=ttCount(g,c),Q=TTQ[c],short=SUBJECTS[c].filter(s=>(cnt[s]||0)!==(Q[s]||0));
  return `<div class="row c">${classPicker("tcl","10-A")}</div>
    ${ttDayChips("tmd",day,d=>PIDS.some(p=>clash.cells.has(ttKey(c,d,p))))}
    <div class="ttlist">${list}</div>
    ${edit?`<div class="row" style="margin-top:12px"><button class="btn" data-act="ttAutoFill" data-c="${c}">✦ Auto-fill free periods</button><button class="btn" data-act="ttPrint" data-c="${c}">Print</button></div>`:""}
    ${block("Periods per week",card(hbars(SUBJECTS[c].map(s=>{const n=cnt[s]||0,q=Q[s]||0;return{label:s,value:n,max:Math.max(q,n,1),show:n+" / "+q+(n<q?" short":n>q?" extra":" ✓"),tone:n<q?"amber":n>q?"blue":"green"};}),true)),short.length?short.length+" off target":"all on target")}
    ${sel?ttSheet(g,c,sel,edit,clash,chSet):(ttSheet.last=null,"")}`;
}
function ttSheet(g,c,sel,edit,clash,chSet){
  const [,d,p]=ttParse(sel),x=g[c][d][p];
  /* 2 Jan 2027: a sheet that is already open is drawn again without its slide-in, so picking a subject or teacher
     does not look like the page refreshing */
  const still=ttSheet.last===sel?" bs-still":"";ttSheet.last=sel;
  const wrap=(title,html)=>`<div class="bscrim${still}" data-act="ttSheetClose"></div><div class="bsheet${still}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div>
    <div class="row c" style="justify-content:space-between;flex-wrap:nowrap"><div style="min-width:0"><span class="sub">${cl(c)} · ${d}</span><div style="font-family:var(--display);font-size:20px;font-weight:600">${title}</div></div><button class="btn" data-act="ttSheetClose" aria-label="Close">✕</button></div>${html}</div>`;
  if(!edit)return wrap(`Period ${p} · ${PTIME[p]}`,`<div class="rows" style="margin-top:10px"><div><span>Subject</span><b>${esc(x.sub)}</b></div><div><span>Teacher</span><b>${esc(ttWho(x))}</b></div></div>`);
  if(S.ui.tswap===sel){
    const sd=tab("tswd",d);
    return wrap(`Swap ${d} ${p} · ${esc(x.sub)}`,`<p class="sub" style="margin:6px 0 10px">Pick a day, then tap the period to swap with.</p>${ttDayChips("tswd",sd)}
      <div class="ttlist">${PIDS.filter(q=>!(sd===d&&q===p)).map(q=>{const y=g[c][sd][q],tOk=!x.t||!ttBusy(g,x.t,sd,q,c),yOk=!y.t||!ttBusy(g,y.t,d,p,c);
        return ttRow(g,c,sd,q,clash,chSet,"swaptarget"+(tOk&&yOk?" fits":" nofit")).replace('<span class="chev" aria-hidden="true">›</span>',tOk&&yOk?'<span class="fitok">✓ fits</span>':'<span class="fitno">clash</span>');}).join("")}</div>
      <button class="btn" style="width:100%;margin-top:12px" data-act="ttSwapCancel">Cancel swap</button>`);
  }
  const subs=[...SUBJECTS[c],...EXTRA,"Free"];
  const quals=x.extra?[]:TEACHERS.filter(t=>t.subs.includes(x.sub)).sort((a,b)=>(b.id===teacherFor(c,x.sub))-(a.id===teacherFor(c,x.sub)));
  const bad=clash.cells.has(sel);
  return wrap(`Period ${p} · ${PTIME[p]}`,`
    ${bad?`<div class="note t-red" style="margin-top:10px"><b>⚠ Clash</b>${esc(tname(x.t))} is also in ${cl(ttBusy(g,x.t,d,p,c))} at this time. Pick a free teacher or swap.</div>`:""}
    <span class="flabel" style="display:block;margin-top:12px">Subject</span>
    <div class="subchips">${subs.map(s=>`<button class="t-${SUB_TONE[s]||"mute"}" data-act="ttSubPick" data-k="${sel}" data-s="${esc(s)}" aria-pressed="${s===x.sub}">${esc(s)}</button>`).join("")}</div>
    ${x.extra?"":`<span class="flabel" style="display:block;margin-top:14px">Teacher</span><div class="ttpick">${quals.map(t=>{const b=ttBusy(g,t.id,d,p,c),L=ttLoad(g,t.id),on=x.t===t.id;
      return `<button class="${on?"on":""}" data-act="ttTeacher" data-k="${sel}" data-id="${t.id}" aria-pressed="${on}"><span class="av">${ini(t.n)}</span><span class="grow"><b>${esc(t.n)}</b><small>${L.days[d]} on ${d} · ${L.week}/week</small></span>${b?pill("Busy · "+b,"bad"):pill("Free","ok")}</button>`;}).join("")}</div>`}
    <div class="acts2"><button class="btn" data-act="ttSwapStart" data-k="${sel}">⇄ Swap</button>${x.sub!=="Free"?`<button class="btn" data-act="ttClear" data-k="${sel}">Make free</button>`:`<button class="btn" disabled>Free period</button>`}
      <button class="btn primary" style="grid-column:1/-1" data-act="ttSheetClose">Done</button></div>`);
}
ACT.ttSubPick=d=>{const [c,dd,p]=ttParse(d.k);ttEdit(g=>ttSet(g,c,dd,p,d.s));ttAfter([d.k],`${dd} ${p}: ${d.s}`);};
ACT.ttSheetClose=()=>{S.ui.tsel=null;S.ui.tswap=null;render(true);};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&S.page==="timetable"&&(S.ui.tsel||S.ui.tswap)){S.ui.tsel=null;S.ui.tswap=null;render(true);}});
/* 2 Jan 2027: keep the open period sheet's scroll position when the page is drawn again */
{const r0=render;render=function(){const b=document.querySelector(".bsheet"),st=b?b.scrollTop:0;const r=r0.apply(this,arguments);
  if(st){const n=document.querySelector(".bsheet.bs-still");if(n)n.scrollTop=st;}return r;};}
