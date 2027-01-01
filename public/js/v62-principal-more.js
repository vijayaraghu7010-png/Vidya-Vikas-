/* v62 · Principal portal, round 3 (17 Dec 2026, user's list)
   - Admissions: only the new students who joined this school year.
   - Students: toppers, lowest marks and discipline watch shown on the page.
   - Certificates: off the principal menu.
   - Parent meetings: off the menu, now a tab inside Meetings.
   - Hostel: one clear screen (status, roll call, rooms, find a student, outpasses).
   - Activity monitor + every page: laptop, tablet and phone layouts (CSS in app.css, "v62").
   Only the principal's screens change; other logins keep theirs. */
(function(){
const isP=()=>S.role==="principal";
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const forP=(id,fn,meta)=>{const P=PAGES[id];if(!P)return;const v=P.view;P.view=function(){return isP()?fn.apply(this,arguments):v.apply(this,arguments);};
  if(meta)Object.entries(meta).forEach(([k,val])=>{const b=P[k];Object.defineProperty(P,k,{configurable:true,get(){return isP()?val:typeof b==="function"?b():b;}});});};
const bName=c=>(typeof boardOf==="function"&&boardOf(c)==="CBSE")?"CBSE":"State board";
const av=s=>`<span class="v62-av" aria-hidden="true">${esc(ini(s.name||"?"))}</span>`;

/* ---------- menu: no Certificates, no Parent meetings (inside Meetings now) ---------- */
const OFF=["certificates","tptm"];
if(MENUS.principal)MENUS.principal=MENUS.principal.map(([g,ids])=>[g,ids.filter(id=>!OFF.includes(id))]).filter(([,ids])=>ids.length);
if(PAGES.certificates){const v=PAGES.certificates.view;PAGES.certificates.view=function(){if(isP()&&S.page==="certificates"){S.page="students";return PAGES.students.view.apply(PAGES.students,arguments);}return v.apply(this,arguments);};}
if(PAGES.tptm){const v=PAGES.tptm.view;PAGES.tptm.view=function(){if(isP()&&S.page==="tptm"&&!(S.user&&S.user.ct)){S.page="pmeet";S.ui.pmT="up";return PAGES.pmeet.view.apply(PAGES.pmeet,arguments);}return v.apply(this,arguments);};}

/* ---------- Meetings: parent-meeting attendance removed from the principal portal (17 Dec 2026) ---------- */
if(PAGES.pmeet){const v=PAGES.pmeet.view;PAGES.pmeet.view=function(){if(isP()&&S.ui.pmT==="ptm")S.ui.pmT="up";return v.apply(this,arguments);};}

/* ---------- Admissions: only new students ---------- */
const MON=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
const yrStart=()=>{const d=typeof DEMO_NOW!=="undefined"?DEMO_NOW:new Date();const y=d.getMonth()>=3?d.getFullYear():d.getFullYear()-1;return new Date(y,3,1);};
const joinedAt=s=>{const m=/([a-z]{3})[a-z]*\s+(\d{4})/i.exec(String(s.joined||""));if(!m)return null;const i=MON.indexOf(m[1].toLowerCase());return i<0?null:new Date(+m[2],i,1);};
const freshList=()=>{const y0=yrStart();return STUDENTS.filter(s=>{const d=joinedAt(s);return s.admBy||(d&&d>=y0);});};
window.vvNewStudents=freshList;
forP("admissions",function(){
  const all=freshList().sort((a,b)=>(joinedAt(b)||0)-(joinedAt(a)||0)||byNum(a.cls,b.cls)||a.name.localeCompare(b.name));
  const q=nrm(S.ui.naQ),c=S.ui.naC||"all",bd=S.ui.naB||"all",now=typeof DEMO_NOW!=="undefined"?DEMO_NOW:new Date();
  const L=all.filter(s=>(c==="all"||s.cls===c)&&(bd==="all"||bName(s.cls)===bd)&&(!q||nrm(s.name+" "+s.id+" "+s.father+" "+s.mother+" "+s.phone).includes(q)));
  const thisMon=all.filter(s=>{const d=joinedAt(s);return d&&d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();}).length;
  const cbse=all.filter(s=>bName(s.cls)==="CBSE").length;
  const need=s=>(SENIOR&&SENIOR(s.cls)?["aadhaar","birth","mark10"]:["aadhaar","birth"]).filter(k=>!(s.docs||{})[k]).length;
  const y0=yrStart(),yr=y0.getFullYear()+"-"+String(y0.getFullYear()+1).slice(2);
  const byCls={};all.forEach(s=>{byCls[s.cls]=(byCls[s.cls]||0)+1;});
  const kp=`<div class="v62-kpis">
    <div class="hi"><b>${all.length}</b><span>New students · ${yr}</span></div>
    <div><b>${thisMon}</b><span>Joined this month</span></div>
    <div><b>${cbse}</b><span>CBSE</span></div><div><b>${all.length-cbse}</b><span>State board</span></div>
    <div><b>${all.filter(s=>s.rte).length}</b><span>RTE seats</span></div>
    <div><b>${all.filter(s=>s.hostel).length}</b><span>Hostel</span></div></div>`;
  const filt=`<div class="v62-filt"><div class="field v62-grow"><label for="na-q">Find</label><input id="na-q" type="search" data-set="naQ" value="${esc(S.ui.naQ||"")}" placeholder="Name, admission no., parent or phone" autocomplete="off"></div>
    <div class="field"><label for="na-c">Class</label><select id="na-c" data-set="naC">${opts([["all","All classes"],...Object.keys(byCls).sort(byNum).map(x=>[x,cl(x)+" · "+byCls[x]])],c)}</select></div>
    <div class="field"><label for="na-b">Board</label><select id="na-b" data-set="naB">${opts([["all","Both boards"],["CBSE","CBSE"],["State board","State board"]],bd)}</select></div></div>`;
  const cardOf=s=>{const n=need(s);return `<article class="v62-stu" data-student="${s.id}" tabindex="0" role="button" aria-label="Open ${esc(s.name)}">
    ${av(s)}<div class="v62-stu-b"><b>${esc(s.name)}</b><span class="sub mono">${esc(s.id)}</span>
      <div class="v62-tags"><span class="v62-tag">${esc(cl(s.cls))} · roll ${esc(s.roll)}</span><span class="v62-tag">${bName(s.cls)}</span>${s.rte?`<span class="v62-tag info">RTE</span>`:""}${s.hostel?`<span class="v62-tag info">Hostel</span>`:""}${s.route?`<span class="v62-tag">Bus ${esc(s.route)}</span>`:""}</div>
      <span class="sub">Joined ${esc(s.joined||"—")} · ${esc(s.father||s.mother||"")}${s.phone?" · "+esc(s.phone):""}</span>
      ${s.admBy||s.docs?(n?`<span class="v62-warn">${n} document${n>1?"s":""} missing</span>`:`<span class="v62-ok">Documents complete</span>`):""}</div></article>`;};
  return `${kp}${filt}<p class="sub">${L.length} of ${all.length} new students · the admission cell adds them; open a card for the full record.</p>
    ${L.length?`<div class="v62-stus">${L.map(cardOf).join("")}</div>`:note(all.length?"No new student matches":"No new students yet",all.length?"Change the search or the class.":"Students admitted this school year appear here.","blue")}`;
},{title:"New admissions",sub:"Students who joined the school this year. Tap Details for the full record."});

/* ---------- Students: toppers, lowest and discipline ---------- */
const avgMap=()=>{const m=new Map(),EX=new Map((EXAMS||[]).map(e=>[e.id,e]));
  STUDENTS.forEach(s=>{let t=0,n=0;Object.entries(MARKS[s.id]||{}).forEach(([ex,subs])=>{const E=EX.get(ex);if(!E)return;Object.values(subs||{}).forEach(v=>{if(v==null||v===""||isNaN(+v))return;t+=Math.min(100,+v*100/(E.max||100));n++;});});if(n)m.set(s.id,Math.round(t/n*10)/10);});return m;};
const RW={concern:3,improve:1};
const discOf=sid=>{const L=(typeof FEEDBACK!=="undefined"?FEEDBACK:[]).filter(f=>f.sid===sid&&RW[f.rating]);
  return {score:L.reduce((a,f)=>a+RW[f.rating],0),n:L.length,concern:L.filter(f=>f.rating==="concern").length,last:L.sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0]};};
window.vvStudentRanks=function(cls,bd){bd=bd||"all";
  const pool=STUDENTS.filter(s=>(cls==="all"||s.cls===cls)&&(bd==="all"||bName(s.cls)===bd));
  const AV=avgMap(),withM=pool.map(s=>({s,a:AV.get(s.id)})).filter(x=>x.a!=null);
  const top=withM.slice().sort((a,b)=>b.a-a.a).slice(0,5),low=withM.slice().sort((a,b)=>a.a-b.a).slice(0,5);
  const disc=pool.map(s=>({s,d:discOf(s.id)})).filter(x=>x.d.score>0).sort((a,b)=>b.d.score-a.d.score||b.d.concern-a.d.concern).slice(0,5);
  const row=(x,i,right,tone)=>`<li data-student="${x.s.id}" tabindex="0" role="button"><span class="v62-rk ${tone}">${i+1}</span>${av(x.s)}<span class="v62-rn"><b>${esc(x.s.name)}</b><small>${esc(cl(x.s.cls))} · ${esc(x.s.id)}</small></span>${right}</li>`;
  const scope=cls!=="all"?cl(cls):bd!=="all"?bd:"whole school";
  const col=(cls2,h,sub,items,empty)=>`<section class="v62-rank ${cls2}"><header><h3>${h}</h3><span class="sub">${sub}</span></header>${items.length?`<ol>${items}</ol>`:`<p class="sub">${empty}</p>`}</section>`;
  return `<div class="v62-ranks">
    ${col("top","🏆 Toppers","Highest average marks · "+scope,top.map((x,i)=>row(x,i,`<b class="v62-pc ok">${x.a}%</b>`,"ok")).join(""),"No marks entered yet.")}
    ${col("low","📉 Lowest marks","Need extra help · "+scope,low.map((x,i)=>row(x,i,`<b class="v62-pc ${x.a<35?"bad":"warn"}">${x.a}%</b>`,x.a<35?"bad":"warn")).join(""),"No marks entered yet.")}
    ${col("disc","⚠️ Discipline watch","Most behaviour complaints from teachers · "+scope,disc.map((x,i)=>row(x,i,`<span class="v62-dc"><b>${x.d.n} note${x.d.n>1?"s":""}</b><small>${x.d.concern?x.d.concern+" serious":"needs to improve"}</small></span>`,"bad")).join(""),"No behaviour complaints. 👍")}
  </div>`;};
/* principal's directory: board switch (CBSE / State board), class list follows the board (17 Dec 2026) */
{const P=PAGES.students;if(P){const v=P.view;P.view=function(){if(!isP())return v.apply(this,arguments);
  const bd=["CBSE","State board"].includes(S.ui.sbd)?S.ui.sbd:"all";
  const CL=CLASSES.filter(c=>bd==="all"||bName(c)===bd).slice().sort(byNum);
  if(S.ui.scls&&S.ui.scls!=="all"&&!CL.includes(S.ui.scls))S.ui.scls="all";
  const c=S.ui.scls||"all",q=nrm(S.ui.sq);
  const pool=STUDENTS.filter(s=>bd==="all"||bName(s.cls)===bd);
  const list=pool.filter(s=>(c==="all"||s.cls===c)&&(!q||nrm(s.name+" "+s.id+" "+s.father).includes(q)));
  const cnt=k=>STUDENTS.filter(s=>k==="all"||bName(s.cls)===k).length;
  const seg=`<div class="field"><span class="flabel">Board</span><div class="seg ad-seg v62-bseg" role="group" aria-label="Board">${[["all","Both"],["CBSE","CBSE"],["State board","State board"]].map(([k,l])=>`<button type="button" class="segbtn${bd===k?" on":""}" data-ui="sbd:${k}" aria-pressed="${bd===k}">${l} <small>${cnt(k)}</small></button>`).join("")}</div></div>`;
  return `${window.vvStudentRanks(c,bd)}
    <div class="v62-filt">${seg}<div class="field v62-grow"><label for="sq">Search by name, admission number or parent</label><input id="sq" type="search" data-set="sq" value="${esc(S.ui.sq||"")}" placeholder="e.g. Meera or ST24015" autocomplete="off"></div>
      ${selectUI("scls","Class",[["all",bd==="all"?"All classes":"All "+bd+" classes"],...CL.map(x=>[x,cl(x)])],"all")}</div>
    <p class="sub">${list.length} of ${pool.length} students${bd==="all"?"":" in "+bd}${c==="all"?"":" · "+cl(c)} · ${list.filter(s=>s.rte).length} on RTE seats</p>
    ${studentTable(list,true)}`;};}}

/* ---------- Hostel: one clear screen ---------- */
forP("hsum",function(){
  const H=HSTL,d=todayISO,B=STUDENTS.filter(s=>s.hostel),stay=H.stay||{};
  const beds=H.rooms.reduce((a,r)=>a+(+r.beds||0),0),used=B.filter(s=>stay[s.id]).length,noRoom=B.filter(s=>!stay[s.id]);
  const out=H.outpass.filter(o=>o.status==="out"),pend=H.outpass.filter(o=>o.status==="pending"),late=out.filter(o=>String(o.back)<d);
  const isOut=sid=>out.some(o=>o.sid===sid);
  const roll=k=>((H.roll||{})[d]||{})[k];
  const absent=[];["morning","night"].forEach(k=>{const r=roll(k);if(r)Object.entries(r.marks||{}).forEach(([id,v])=>{if(v==="A"&&!absent.includes(id))absent.push(id);});});
  const w=OFFICE.find(o=>o.okey==="warden");
  const nice=iso=>{const x=new Date(String(iso).slice(0,10)+"T00:00:00");return isNaN(x)?String(iso||""):x.toLocaleDateString("en-IN",{day:"numeric",month:"short"});};
  /* one-line status */
  const tone=late.length||absent.length?"bad":out.length||pend.length||noRoom.length?"warn":"ok";
  const msg=late.length?`${late.length} student${late.length>1?"s are":" is"} late coming back from outpass`
    :absent.length?`${absent.length} student${absent.length>1?"s were":" was"} absent at roll call today`
    :out.length?`${B.length-out.length} of ${B.length} students are in the hostel · ${out.length} out on outpass`
    :`All ${B.length} hostel students are in the hostel`;
  const subMsg=[pend.length?pend.length+" outpass"+(pend.length>1?"es":"")+" waiting for you":"",noRoom.length?noRoom.length+" waiting for a room":"",w?"Warden: "+w.n+(w.phone?" · "+w.phone:""):""].filter(Boolean).join(" · ");
  const hero=`<div class="v62-hhero ${tone}"><span class="v62-hic" aria-hidden="true">${tone==="ok"?"✓":"!"}</span><div><b>${esc(msg)}</b><span>${esc(subMsg)}</span></div>${w&&w.phone?`<a class="btn sm" href="tel:${esc(String(w.phone).replace(/\s/g,""))}">Call warden</a>`:""}</div>`;
  const kp=`<div class="v62-kpis">
    <div class="hi"><b>${B.length}</b><span>Hostel students</span></div><div><b>${used}/${beds}</b><span>Beds used</span></div>
    <div class="${out.length?"warn":""}"><b>${out.length}</b><span>Out now</span></div><div class="${pend.length?"warn":""}"><b>${pend.length}</b><span>Outpasses waiting for you</span></div></div>`;
  /* roll call */
  const rc=[["morning","Morning","🌅"],["night","Night","🌙"]].map(([k,l,ic])=>{const r=roll(k),m=r?Object.values(r.marks||{}):[];const p=m.filter(v=>v==="P").length,a=m.filter(v=>v==="A").length,tot=used||1,pc=Math.round(p*100/tot);
    const ab=r?Object.entries(r.marks||{}).filter(([,v])=>v==="A").map(([id])=>sById(id)).filter(Boolean):[];
    return `<div class="v62-roll${r?"":" none"}"><div class="v62-roll-h"><span>${ic} ${l} roll call</span>${r?`<small>at ${esc(r.at||"")}</small>`:`<small>Not taken yet</small>`}</div>
      ${r?`<div class="v62-bar" role="img" aria-label="${p} present of ${used}"><i style="width:${pc}%"></i></div><div class="v62-roll-n"><span><b>${p}</b> present</span><span class="${a?"bad":""}"><b>${a}</b> absent</span><span><b>${Math.max(0,used-p-a)}</b> not marked</span></div>
        ${ab.length?`<p class="v62-abs">Absent: ${ab.map(s=>`<button type="button" class="linkish" data-student="${s.id}">${esc(s.name)} (${esc(s.cls)})</button>`).join(", ")}</p>`:""}`:`<p class="sub">The warden marks it on the Roll call page.</p>`}</div>`;}).join("");
  /* rooms by block */
  const rooms=H.blocks.map(bk=>{const R=H.rooms.filter(r=>r.block===bk.id).sort((a,b)=>byNum(a.id,b.id));if(!R.length)return "";
    const bb=R.reduce((a,r)=>a+(+r.beds||0),0),bu=R.reduce((a,r)=>a+Object.values(stay).filter(v=>v.room===r.id).length,0);
    return `<details class="v62-blk"${S.ui.hsB===bk.id?" open":""}><summary><b>${esc(bk.name)}</b><span class="v62-bar sm"><i style="width:${bb?Math.round(bu*100/bb):0}%"></i></span><span class="sub">${bu}/${bb} beds · ${R.length} rooms</span></summary>
      <div class="v62-rooms">${R.map(r=>{const occ=Object.entries(stay).filter(([,v])=>v.room===r.id).map(([sid])=>sById(sid)).filter(Boolean),n=+r.beds||0;
        return `<div class="v62-room ${occ.length>=n?"full":occ.length?"part":"empty"}"><b>${esc(r.name||r.id)}</b><small>${occ.length}/${n} beds</small>${occ.length?`<ul>${occ.map(s=>`<li data-student="${s.id}" tabindex="0" role="button">${esc(s.name)} <span class="sub">${esc(s.cls)}</span>${isOut(s.id)?' <em class="v62-out">out</em>':""}</li>`).join("")}</ul>`:`<span class="sub">Empty</span>`}</div>`;}).join("")}</div></details>`;}).join("");
  /* find a student */
  const q=nrm(S.ui.hsQ),fc=S.ui.hsC||"all";const byCls={};B.forEach(s=>{byCls[s.cls]=(byCls[s.cls]||0)+1;});
  const FL=B.filter(s=>(fc==="all"||s.cls===fc)&&(!q||nrm(s.name+" "+s.id+" "+s.cls).includes(q))).sort((a,b)=>byNum(a.cls,b.cls)||a.name.localeCompare(b.name));
  const roomName=sid=>{const st=stay[sid];if(!st)return "";const r=H.rooms.find(x=>x.id===st.room);return (r&&(r.name||r.id))||st.room;};
  const find=`<div class="v62-filt"><div class="field v62-grow"><label for="hs-q">Find a hostel student</label><input id="hs-q" type="search" data-set="hsQ" value="${esc(S.ui.hsQ||"")}" placeholder="Name, admission no. or class" autocomplete="off"></div></div>
    <div class="v62-chips" role="group" aria-label="Class"><button type="button" class="pv-chip${fc==="all"?" on":""}" data-ui="hsC:all" aria-pressed="${fc==="all"}">All · ${B.length}</button>${Object.keys(byCls).sort(byNum).map(c=>`<button type="button" class="pv-chip${fc===c?" on":""}" data-ui="hsC:${esc(c)}" aria-pressed="${fc===c}">${esc(c)} · ${byCls[c]}</button>`).join("")}</div>
    ${FL.length?`<ul class="v62-hlist">${(q||fc!=="all"||S.ui.hsAll?FL:FL.slice(0,8)).map(s=>{const st=isOut(s.id)?["Out on outpass","warn"]:absent.includes(s.id)?["Absent at roll call","bad"]:stay[s.id]?["In the hostel","ok"]:["No room yet","mute"];
      return `<li data-student="${s.id}" tabindex="0" role="button">${av(s)}<span class="v62-rn"><b>${esc(s.name)}</b><small>${esc(cl(s.cls))}${stay[s.id]?" · room "+esc(roomName(s.id))+(stay[s.id].bed?" bed "+esc(stay[s.id].bed):""):""}</small></span>${pill(st[0],st[1])}</li>`;}).join("")}</ul>${!q&&fc==="all"&&FL.length>8?`<button type="button" class="btn sm v62-all" data-ui="hsAll:${S.ui.hsAll?"":"1"}">${S.ui.hsAll?"Show fewer":"Show all "+FL.length+" students"}</button>`:""}`:`<p class="sub">No hostel student matches.</p>`}`;
  /* outpasses */
  const opRow=o=>{const s=sById(o.sid);return `<li${s?` data-student="${s.id}" tabindex="0" role="button"`:""}><span class="v62-rn"><b>${s?esc(s.name):esc(o.sid)}</b><small>${s?esc(s.cls)+" · ":""}to ${esc(o.to)}${o.with?" with "+esc(o.with):""} · ${nice(o.from)} → ${nice(o.back)}</small></span>${o.status==="out"&&String(o.back)<d?pill("Late","bad"):o.status==="out"?pill("Out now","warn"):o.status==="pending"?pill("Waiting","info"):pill(o.status==="back"?"Back":o.status,o.status==="back"?"ok":"mute")}</li>`;};
  const recent=H.outpass.filter(o=>!["out","pending"].includes(o.status)).slice(-6).reverse();
  const ops=`${out.length?`<h4 class="v62-h4">Out now</h4><ul class="v62-hlist">${out.map(opRow).join("")}</ul>`:`<p class="v62-allin">✓ Everyone is in the hostel.</p>`}
    ${pend.length?`<h4 class="v62-h4">Waiting for your decision</h4><ul class="v62-hlist">${pend.map(opRow).join("")}</ul>`:""}
    ${recent.length?`<details class="v62-more"><summary>Recent outpasses (${recent.length})</summary><ul class="v62-hlist">${recent.map(opRow).join("")}</ul></details>`:""}`;
  return `<div class="v62-hostel">${hero}${kp}
    <div class="v62-hgrid"><section class="card v62-sec"><h3>Roll call today</h3><div class="v62-rolls">${rc}</div></section>
      <section class="card v62-sec"><h3>Outpasses</h3>${ops}</section></div>
    ${noRoom.length?`<section class="card v62-sec v62-wait"><h3>Waiting for a room · ${noRoom.length}</h3><p class="sub">The warden gives beds. ${noRoom.map(s=>esc(s.name)+" ("+esc(s.cls)+")").join(", ")}</p></section>`:""}
    <div class="v62-hgrid"><section class="card v62-sec"><h3>Students</h3>${find}</section>
      <section class="card v62-sec"><h3>Rooms</h3><p class="sub">Open a hostel to see who sleeps in each room.</p>${rooms||`<p class="sub">No rooms set up yet.</p>`}</section></div></div>`;
},{title:"Hostel",sub:"Who is in, tonight's roll call, outpasses and rooms. The warden runs the hostel; you see everything here."});

/* Enter opens a student card/list row too (core handles only table rows) */
document.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const t=e.target;if(t&&t.matches&&t.matches("li[data-student],article[data-student]")){e.preventDefault();openStudent(t.dataset.student);}});

/* ---------- Phones: simple tables become cards (principal only) ----------
   Each cell gets its column name, so a row reads as a small card under 640 px. */
const labelTables=()=>{const root=document.getElementById("root");if(!root)return;document.body.classList.toggle("v62p",isP());if(!isP())return;
  root.querySelectorAll("#work table:not([data-v62])").forEach(t=>{t.setAttribute("data-v62","1");const H=[...t.querySelectorAll("thead th")].map(th=>th.textContent.trim());
    if(H.length<2||H.length>8||t.closest(".tt,.ttgrid,.heat,.pc-heat"))return;t.classList.add("v62-ct");
    t.querySelectorAll("tbody tr").forEach(tr=>[...tr.children].forEach((td,i)=>{if(H[i]&&!td.hasAttribute("colspan"))td.setAttribute("data-l",H[i]);}));});};
new MutationObserver(()=>labelTables()).observe(document.getElementById("root")||document.body,{childList:true,subtree:true});

/* ---------- Activity monitor: phone friendly teacher list ---------- */
if(PAGES.pmon){const v=PAGES.pmon.view;PAGES.pmon.view=function(){const h=v.apply(this,arguments);return isP()||S.role==="director"?`<div class="v62-mon">${h}</div>`:h;};}
})();
