/* v46 · the principal's home, laid out for a quick morning look.
   Layout only: the same figures and actions as before (remind, absent lists, calendar, assembly). */
(()=>{
const base=PAGES.dash.view;          /* already carries the victory banner (v30) for other roles */
PAGES.dash.title=()=>{const h=new Date().getHours();return S.role==="principal"?(h<12?"Good morning":h<17?"Good afternoon":"Good evening")+", Principal":"Good morning, "+S.user.n.split(" ")[0];};
PAGES.dash.view=function(){
  if(S.role!=="principal")return base.apply(this,arguments);
  const st=bStudents(),a=fnAn(st),t=todayStats();
  const cls=CLASSES.filter(inB),rows=cls.map(c=>({c,...classAtt(c)}));
  const unmarked=rows.filter(r=>!r.marked),low=rows.filter(r=>r.marked).sort((x,y)=>x.p-y.p).slice(0,5);
  const away=Object.keys(STAFF_TODAY).map(id=>[stf(id),STAFF_TODAY[id]]).filter(([s])=>s);
  const off=away.filter(([,x])=>x.state!=="Late");
  /* everything waiting for the principal, with where to open it */
  const W=[
    [APPROVALS.filter(x=>canAct(x)).length,"Approvals","approvals"],
    [(typeof OD_FORMS!=="undefined"?OD_FORMS:[]).filter(o=>o.status==="pending").length,"On-duty forms","podapp"],
    [0/* v59: papers go to HR, nothing to approve */,"Question papers","qpapers"],
    [EXAM_TT.filter(x=>x.status==="sent").length,"Exam timetable","exams","extab:ett"],
    [WORK_HANDOVERS.filter(w=>w.status==="pending").length,"Work handovers","approvals"],
    [OTHER_WORKS.filter(w=>w.status==="submitted").length,"Work reports","otherworks"]].filter(x=>x[0]&&PAGES[x[2]]);
  const total=sum(W.map(x=>x[0]));
  const events=calNext(4);
  /* where the school day is right now (real clock, the bell times from the timetable) */
  const dayNow=()=>{const d=new Date(),m=d.getHours()*60+d.getMinutes(),mm=x=>{const [h,n]=x.split(":").map(Number);return h*60+n;};
    const P=PERIODS.map(([n,t],i)=>({n,s:mm(t),e:i+1<PERIODS.length?mm(PERIODS[i+1][1]):mm(t)+45}));
    const st=P[0].s,en=P[P.length-1].e,pc=Math.max(0,Math.min(100,(m-st)/(en-st)*100));
    const fmt=x=>String(Math.floor(x/60)).padStart(2,"0")+":"+String(x%60).padStart(2,"0");
    if(TODAY.day==="Sun")return {pc:0,now:"No school today",next:"It is Sunday",P,m};
    if(m<st)return {pc:0,now:"School starts at "+fmt(st),next:"Period I first",P,m};
    if(m>=en)return {pc:100,now:"School day is over",next:"Classes ended at "+fmt(en),P,m};
    const c=P.find(x=>m>=x.s&&m<x.e),i=P.indexOf(c),nx=P[i+1];
    return {pc,now:(c.n==="Break"?"Break":"Period "+c.n)+" · "+fmt(c.s)+"–"+fmt(c.e),next:nx?(nx.n==="Break"?"Break":"Period "+nx.n)+" in "+(c.e-m)+" min":"Last period · ends in "+(c.e-m)+" min",P,m,cur:c.n};};
  const more=tab("ppx","");
  const D=dayNow();
  clearInterval(window.__ppTick);window.__ppTick=setInterval(()=>{if(S.page!=="dash"||S.role!=="principal"||document.querySelector(".modal-back,.modal")){return;}
    const x=dayNow(),el=document.querySelector(".pp-now");if(!el){clearInterval(window.__ppTick);return;}
    el.querySelector("b").textContent=x.now;el.querySelector("small").textContent=x.next;const f=document.querySelector(".pp-day i");if(f)f.style.width=x.pc+"%";
    const c=document.querySelector(".pp-clock");if(c)c.textContent=new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});},30000);
  const ring=(v,label)=>{const r=52,C=2*Math.PI*r,f=Math.max(0,Math.min(100,v))/100*C;
    return `<svg class="pp-ring" viewBox="0 0 128 128" role="img" aria-label="${label} ${v}%"><circle cx="64" cy="64" r="${r}" class="bg"/><circle cx="64" cy="64" r="${r}" class="fg" stroke-dasharray="${f} ${C}" transform="rotate(-90 64 64)"/><text x="64" y="62" class="v">${v}%</text><text x="64" y="82" class="l">${label}</text></svg>`;};
  const tone=p=>p>=90?"ok":p>=75?"warn":"bad";
  const sel=S.ui.datc&&rows.find(r=>r.c===S.ui.datc&&r.marked&&r.abs.length);
  const QUICK=[["circulars","Send a circular"],["attendance","Attendance"],["timetable","Timetable"],["staff","Staff"],["fees","Fees"],["reports","Reports"]].filter(([id])=>PAGES[id]);
  return `<div class="pp">
  <div class="pp-top">${boardSwitch()}</div>
  <section class="pp-hero">
    <div class="pp-pulse">${ring(a.FN.pc,"present")}
      <div class="pp-pt"><span class="pp-k">School pulse · ${esc(boardLabel())}</span>
        <b>${a.FN.p} of ${a.FN.t} students in</b>
        <span>${t.abs} absent · parents told · ${t.late} late</span>
        <span>Afternoon: ${a.AN.t?a.AN.pc+"% present":"not marked yet"}</span></div></div>
    <div class="pp-dayb"><div class="pp-row1"><span class="pp-k">Right now</span><span class="pp-clock">${new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</span></div>
      <div class="pp-now"><b>${esc(D.now)}</b><small>${esc(D.next)}</small></div>
      <div class="pp-day" aria-hidden="true"><i style="width:${D.pc}%"></i>${D.P.map(x=>`<span class="${x.n==="Break"?"brk":""}${D.cur===x.n?" on":""}" style="left:${(x.s-D.P[0].s)/(D.P[D.P.length-1].e-D.P[0].s)*100}%">${x.n==="Break"?"☕":x.n}</span>`).join("")}</div>
      <div class="pp-mini"><span><b>${off.length}</b> teachers away</span><span><b>${unmarked.length}</b> registers open</span><span><b>${(HEALTH||[]).length}</b> sick-room visits</span></div></div>
  </section>

  ${total?`<section class="pp-wait" aria-label="Waiting for you"><div class="pp-wh"><span class="om-n">${total}</span><b>${total===1?"1 thing needs":total+" things need"} you</b></div>
    <div class="pp-chips">${W.map(([n,l,go,ui])=>`<button type="button" class="pp-chip" data-act="goPage" data-go2="${go}"${ui?` data-ui2="${ui}"`:""}><b>${n}</b>${esc(l)} ›</button>`).join("")}</div></section>`
   :`<div class="om-clear">✓ Nothing waiting for you</div>`}

  <div class="pp-grid">
    <section class="card pp-card"><h3>Classes today <small>tap a class</small><button class="btn sm" data-ui="ppx:${more==="att"?"":"att"}">${more==="att"?"Hide table":"Full table"}</button></h3>
      <div class="pp-key"><span class="ok"><i></i>90% and above</span><span class="warn"><i></i>75–89%</span><span class="bad"><i></i>below 75%</span><span class="none"><i></i>not marked</span></div>
      <div class="pp-heat">${rows.map(r=>r.marked
        ?`<button type="button" class="pp-cell ${tone(r.p)}${S.ui.datc===r.c?" on":""}" data-ui="datc:${S.ui.datc===r.c?"":r.c}" aria-label="${cl(r.c)}: ${r.p}% present, ${r.abs.length} absent"><b>${esc(r.c)}</b><span>${Math.round(r.p)}%</span><small>${r.abs.length?r.abs.length+" absent":"all in"}</small></button>`
        :`<button type="button" class="pp-cell none" data-act="remind" data-cls="${r.c}" aria-label="${cl(r.c)}: not marked. Remind the class teacher"><b>${esc(r.c)}</b><span>—</span><small>Remind</small></button>`).join("")}</div>
      ${sel?`<div class="pp-abs"><div class="pp-abs-h"><b>Absent today · ${cl(sel.c)}</b><button class="btn sm" data-ui="datc:">Close</button></div>${sel.abs.map(id=>{const s=sById(id);return s?`<div class="pp-line"><span><b>${esc(s.name)}</b><small>Roll ${s.roll} · ${esc(s.father||"")} · ${esc(s.phone||"")}</small></span>${s.phone?`<a class="btn sm" href="tel:${esc(String(s.phone).replace(/\s/g,""))}">Call</a>`:""}</div>`:"";}).join("")}</div>`:""}
    </section>
    <div class="pp-col">
      <section class="card pp-card"><h3>Staff away today</h3>
        ${away.length?away.map(([s,x])=>`<div class="pp-line"><span class="av">${ini(s.n)}</span><span class="grow"><b>${esc(s.n)}</b><small>${esc(x.state)} · ${esc(x.why||"")}</small></span>${x.state!=="Late"&&PAGES.substitution?`<button class="btn sm" data-go="substitution">Cover</button>`:`<span class="pp-tag">${esc(x.state)}</span>`}</div>`).join(""):`<div class="om-ok">✓ Everyone is in</div>`}
      </section>
      <section class="card pp-card"><h3>Coming up <button class="btn sm" data-ui="ppx:${more==="cal"?"":"cal"}">${more==="cal"?"Hide calendar":"Calendar"}</button></h3>
        ${events.map(e=>`<div class="pp-ev"><span class="pp-date"><b>${e.d}</b>${esc(isoShort(calISO(e)).split(" ")[1])}</span><span class="grow"><b>${esc(e.title)}</b><small>${calISO(e)===todayISO?"Today":esc(e.type)}${e.time?" · "+esc(e.time):""}</small></span></div>`).join("")||`<div class="sub">Nothing scheduled.</div>`}
        <div class="pp-asm"><span>Assembly: <b>${cl(ASSEMBLY_ROTA[TODAY.day]||ASSEMBLY.cls)}</b> · ${esc(ASSEMBLY.time)}</span><button class="btn sm" data-ui="ppx:${more==="asm"?"":"asm"}">${more==="asm"?"Hide":"Details"}</button></div>
      </section>
    </div>
  </div>
  ${more==="att"?dashAttendance():more==="cal"?dashCalendar():more==="asm"?dashAssembly():""}
  <nav class="pp-quick" aria-label="Quick links">${QUICK.map(([id,l])=>`<button type="button" data-go="${id}">${esc(l)} ›</button>`).join("")}</nav>
  ${typeof winsBanner==="function"?winsBanner():""}
  </div>`;
};
})();
