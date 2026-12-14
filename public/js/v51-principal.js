/* =====================================================================
   v51 · the principal's command centre.
   The principal runs the school and makes the decisions, so the portal opens on:
     1. what needs a decision now (every kind of request, from every portal, in one place),
     2. what is going wrong anywhere in the school (a watchlist built from every department),
     3. how each department is doing (one tile each, tap to open),
     4. the school day (attendance, staff away, what is coming up).
   The Approvals page becomes the Decisions desk for the principal; the old table stays as "Log".
   Layout and reading only: every button calls the same actions the other pages already use.
   ===================================================================== */
(()=>{
if(typeof PAGES==="undefined"||!PAGES.dash||!PAGES.approvals)return;
const isP=()=>S.role==="principal";
const safe=(f,d)=>{try{const v=f();return v==null?d:v;}catch(e){return d;}};
const L=(n,one,many)=>n+" "+(n===1?one:(many||one+"s"));
const who=id=>!id?"":id==="parent"?"A parent":safe(()=>nameOf(id),"")||safe(()=>tname(id),"")||String(id);
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const dShort=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||""))?(+d.slice(8))+" "+MON[+d.slice(5,7)-1]:String(d||"");
const arr=x=>Array.isArray(x)?x:[];
/* read a collection that may not exist in every build (no eval: the page's security policy forbids it) */
const C={OD_FORMS:()=>OD_FORMS,WORK_HANDOVERS:()=>WORK_HANDOVERS,QPAPERS:()=>QPAPERS,EXAM_TT:()=>EXAM_TT,OTHER_WORKS:()=>OTHER_WORKS,DIR_TASKS:()=>DIR_TASKS,
  OFFICE:()=>OFFICE,BUS_PAPERS:()=>BUS_PAPERS,ROUTES:()=>ROUTES,WORKERS:()=>WORKERS,TBILLS:()=>TBILLS,HSTL:()=>HSTL,VISITORS:()=>VISITORS,GATELOG:()=>GATELOG,
  HEALTH:()=>HEALTH,INCIDENTS:()=>INCIDENTS,ENQUIRIES:()=>ENQUIRIES,APPLICATIONS:()=>APPLICATIONS,TC_REQ:()=>TC_REQ,STOCK:()=>STOCK,TICKETS:()=>TICKETS,ISSUES:()=>ISSUES,ATT_HISTORY:()=>ATT_HISTORY};
const G=n=>safe(C[n],undefined);

/* ============================ the menu ============================ */
/* grouped by what the principal is doing, not by which office owns the screen */
(function(){
  const before=MENUS.principal.flatMap(([,ids])=>ids);
  const want=[
    ["Command",["dash","approvals","dtasks","reports"]],
    ["Students",["admissions","students","attendance","certificates","podapp"]],
    ["Teaching",["timetable","syllabus","exams","qpapers","obsall"]],
    ["Staff",["staff","otherworks","accsal"]],
    ["Money",["fees","transacc","mess"]],
    ["Campus",["transport","hsum","gate","glog","health","library","services"]],
    ["Communicate",["circulars","messages"]],
    ["Settings",["settings","psign"]]];
  const placed=new Set(want.flatMap(([,ids])=>ids));
  const left=before.filter(id=>!placed.has(id));          /* screens other modules added: never lose one */
  if(left.length)want[want.length-1][1].unshift(...left);
  MENUS.principal=want.map(([g,ids])=>[g,ids.filter(id=>before.includes(id))]).filter(([,ids])=>ids.length);
})();

/* ============================ decisions ============================ */
const GRP={leave:"staff",hire:"staff",early:"students",tc:"students",concession:"money",feeplan:"money",purchase:"money",expense:"money",bill:"money",payroll:"money",marks:"teaching",ecact:"teaching"};
const GN={all:"All",staff:"Staff",students:"Students",teaching:"Teaching",money:"Money",director:"Director"};
const slaRank=s=>{s=String(s||"");const n=parseInt(s)||1;return /minute/.test(s)?0:/hour/.test(s)?1:1+n;};
const typeName=t=>(typeof APPROVAL_TYPES!=="undefined"&&APPROVAL_TYPES[t])||t;

/* everything that waits on the principal, from every portal */
function decisions(){
  const out=[];
  APPROVALS.filter(a=>a.status!=="done"&&safe(()=>canAct(a),false)).forEach(a=>{
    const own=a.chain[a.step]==="principal";
    out.push({k:"ap",id:a.id,g:GRP[a.type]||"staff",type:typeName(a.type),title:a.title,detail:safe(()=>apDetail(a),""),
      by:who(a.by),when:a.raised||"",limit:a.sla||"",late:!!a.late,own,back:a.back&&a.back.note,
      next:own&&a.step<a.chain.length-1?a.chain[a.step+1]:"",rank:slaRank(a.sla),
      acts:`<button class="btn sm primary" data-act="pcYes" data-id="${a.id}">Approve</button><button class="btn sm" data-act="pcNo" data-id="${a.id}">Reject</button><button class="btn sm ghost" data-act="pcView" data-id="${a.id}">Details</button>`});});
  arr(G("OD_FORMS")).filter(f=>f.status==="pending").forEach(f=>out.push({k:"od",id:f.id,g:"students",type:"On-duty form",own:true,
    title:`${f.team||f.event||"Event"} · ${L(arr(f.sids).length,"student")}`,detail:`${f.event||""}${f.venue?" at "+f.venue:""} · ${dShort(f.from)}${f.to&&f.to!==f.from?" to "+dShort(f.to):""}`,
    by:who(f.by),when:f.at?"Today "+f.at:"",limit:"Before the event",rank:2,
    acts:`<button class="btn sm primary" data-act="podYes" data-id="${f.id}">Approve</button><button class="btn sm" data-act="podNo" data-id="${f.id}">Reject</button>`}));
  arr(G("WORK_HANDOVERS")).filter(w=>w.status==="pending").forEach(w=>out.push({k:"wh",id:w.id,g:"staff",type:"Work handover",own:true,
    title:`Class ${w.cls} · ${w.sub}`,detail:`${who(w.from)} → ${who(w.to)} · ${w.reason||""}`,by:who(w.by),when:w.raised||"",limit:"1 working day",rank:2,
    acts:`<button class="btn sm primary" data-act="whDecide" data-id="${w.id}" data-v="approved">Approve</button><button class="btn sm" data-act="whDecide" data-id="${w.id}" data-v="rejected">Reject</button>`}));
  Object.values(G("QPAPERS")||{}).filter(q=>q.status==="forwarded").forEach(q=>out.push({k:"qp",id:q.key,g:"teaching",type:"Question paper",own:true,
    title:String(q.key||"").replace("|"," · "),detail:q.exam||"",by:who(q.by),when:q.at||"",limit:"Before the exam",rank:3,
    acts:`<button class="btn sm primary" data-act="qpView" data-k="${esc(q.key)}">Check the paper</button><button class="btn sm ghost" data-go="qpapers">All papers</button>`}));
  arr(G("EXAM_TT")).filter(x=>x.status==="sent").forEach(x=>out.push({k:"ett",id:x.id,g:"teaching",type:"Exam timetable",own:true,
    title:x.exam||"Exam timetable",detail:L(arr(x.rows).length,"paper"),by:"Exam cell",when:x.at||"",limit:"1 working day",rank:2,
    acts:`<button class="btn sm primary" data-act="ettDecide" data-id="${x.id}" data-v="approved">Approve</button><button class="btn sm ghost" data-act="pcGo" data-pg="exams" data-uk="extab" data-uv="ett">Open</button>`}));
  arr(G("OTHER_WORKS")).filter(w=>w.status==="submitted").forEach(w=>out.push({k:"ow",id:w.id,g:"staff",type:"Work report",own:true,
    title:w.title,detail:"Report sent by "+who(w.to),by:who(w.to),when:w.due?"Due "+w.due:"",limit:"Check and accept",rank:4,
    acts:`<button class="btn sm primary" data-go="otherworks">Check the report</button>`}));
  arr(G("DIR_TASKS")).filter(t=>t.status!=="done").forEach(t=>{const late=t.due&&typeof todayISO!=="undefined"&&t.due<todayISO;
    out.push({k:"task",id:t.id,g:"director",type:t.prio==="high"?"Director · high priority":"Director's task",own:true,
    title:t.title,detail:t.detail||"",by:"Director",when:t.at||"",limit:t.due?"Due "+dShort(t.due):"No due date",late,rank:t.prio==="high"?1:3,
    acts:`<button class="btn sm primary" data-act="dtOpen" data-id="${t.id}">Open the task</button>`});});
  return out.sort((a,b)=>(b.late-a.late)||(b.own-a.own)||(a.rank-b.rank));
}
const mine=()=>decisions().filter(d=>d.own);
const withDirector=()=>APPROVALS.filter(a=>a.status!=="done"&&a.chain[a.step]==="director");

/* one decision as a row */
function decRow(d,o={}){
  return `<article class="pc-dec${d.late?" late":""}" data-g="${d.g}">
    <span class="pc-gbar" aria-hidden="true"></span>
    <div class="pc-dec-m">
      <div class="pc-dec-t"><span class="pc-type">${esc(d.type)}</span>${d.late?`<span class="pc-late">Past time limit</span>`:""}${d.back?`<span class="pc-late">Sent back by the director</span>`:""}</div>
      <b class="pc-dec-h">${esc(d.title)}</b>
      ${d.detail&&!o.compact?`<span class="pc-dec-d">${d.detail}</span>`:""}
      ${d.back?`<span class="pc-dec-d"><b>Director's note:</b> ${esc(d.back)}</span>`:""}
      <small class="pc-dec-s">${[d.by?"From "+esc(d.by):"",d.when?esc(d.when):"",d.limit?esc(d.limit):"",d.next==="director"?"Goes to the director after you":""].filter(Boolean).join(" · ")}</small>
    </div>
    <div class="pc-dec-a">${d.acts}</div></article>`;
}

/* principal decides a request; the modal (if open) closes */
ACT.pcYes=d=>{if(!isP())return;const open=!!document.querySelector(".modal");decide(d.id,true);if(open&&typeof closeModal==="function")closeModal();};
ACT.pcNo=d=>{if(!isP())return;const a=APPROVALS.find(x=>x.id===d.id);if(!a)return;
  openModal(()=>modalFrame("Reject this request?",`<p><b>${esc(a.title)}</b></p><p class="sub" style="margin-top:6px">${safe(()=>apDetail(a),"")}</p><p style="margin-top:10px">The person who asked is told it was rejected.</p>`,
    {actions:`<button class="btn danger" data-act="pcNoYes" data-id="${a.id}">Reject</button><button class="btn" data-act="closeModal">Keep it</button>`}));};
ACT.pcNoYes=d=>{if(!isP())return;decide(d.id,false);if(typeof closeModal==="function")closeModal();};
ACT.pcView=d=>{const a=APPROVALS.find(x=>x.id===d.id);if(!a)return;const can=safe(()=>canAct(a),false);
  openModal(()=>modalFrame(esc(a.title),`${safe(()=>apFacts(a),`<p>${safe(()=>apDetail(a),"")}</p>`)}
    <div class="pc-route" aria-label="Who decides, in order">${a.chain.map((c,i)=>`<span class="${i<a.step?"done":i===a.step?"now":""}">${esc((typeof ROLE_NAME!=="undefined"&&ROLE_NAME[c])||c)}</span>`).join("<i>›</i>")}</div>
    ${a.back?note("Sent back by the director",esc(a.back.note),"red"):""}`,
    {sub:`${esc(a.id)} · ${esc(typeName(a.type))} · raised ${esc(a.raised||"")}`,
     actions:can&&a.status!=="done"?`<button class="btn primary" data-act="pcYes" data-id="${a.id}">Approve</button><button class="btn danger" data-act="pcNo" data-id="${a.id}">Reject</button>`:""}));};
ACT.pcGo=d=>{if(d.uk)S.ui[d.uk]=d.uv;go(d.pg);};

/* ============================ the departments ============================ */
/* each returns {pg, name, lvl:"ok"|"warn"|"bad", head, sub, issues:[{lvl,t,s}]} */
function depts(){
  const D=[];const add=(pg,name,fn)=>{if(!PAGES[pg])return;const r=safe(fn,null);if(r&&r.issues){const R={bad:0,warn:1,info:2};r.issues.sort((x,y)=>R[x.lvl]-R[y.lvl]);}if(r)D.push({pg,name,issues:[],...r,lvl:r.issues&&r.issues.some(i=>i.lvl==="bad")?"bad":r.issues&&r.issues.some(i=>i.lvl==="warn")?"warn":"ok"});};
  const st=safe(()=>bStudents(),STUDENTS);
  add("attendance","Attendance",()=>{const t=bStats(),I=[];
    if(t.unmarked.length)I.push({lvl:"warn",t:`${L(t.unmarked.length,"register")} not marked`,s:t.unmarked.join(", ")});
    const low=CLASSES.filter(inB).map(c=>({c,...classAtt(c)})).filter(r=>r.marked&&r.p<75);
    if(low.length)I.push({lvl:"bad",t:`Low attendance in ${low.map(r=>r.c).join(", ")}`,s:low.map(r=>r.c+" "+Math.round(r.p)+"%").join(" · ")});
    return {head:t.p+"%",sub:`${t.pres} of ${t.tot} students in`,issues:I};});
  add("syllabus","Syllabus",()=>{const S2=Object.entries(SYLLABUS||{}).filter(([k])=>inB(k.split("|")[0])&&+(SYLLABUS[k].total));
    const T=sum(S2.map(([,v])=>+v.total)),Dn=sum(S2.map(([,v])=>+v.done)),avg=pct(Dn,T);
    const behind=S2.map(([k,v])=>({k,p:pct(+v.done,+v.total)})).filter(x=>x.p<avg-25).sort((a,b)=>a.p-b.p);
    const I=behind.length?[{lvl:"warn",t:`${L(behind.length,"subject")} well behind the school average`,s:behind.slice(0,4).map(x=>{const t=(typeof ASSIGN!=="undefined"&&ASSIGN[x.k]);return x.k.replace("|"," ")+" "+x.p+"%"+(t?" ("+who(t)+")":"");}).join(" · ")}]:[];
    return {head:avg+"%",sub:"of the year's chapters taught",issues:I};});
  add("exams","Exams",()=>{const pub=arr(EXAMS).filter(e=>PUBLISHED&&PUBLISHED[e.id]),last=pub[pub.length-1],I=[];
    let pass=null;if(last){let n=0,ok=0;st.forEach(s=>{const m=((MARKS||{})[s.id]||{})[last.id];if(!m)return;const v=Object.values(m).filter(x=>x!==""&&x!=null).map(Number);if(!v.length)return;n++;if(v.every(x=>x/last.max>=.33))ok++;});pass=n?pct(ok,n):null;}
    const qp=Object.values(G("QPAPERS")||{}).filter(q=>q.status==="forwarded").length;
    if(qp)I.push({lvl:"warn",t:`${L(qp,"question paper")} to check`,s:"Sent by the exam cell"});
    if(pass!=null&&pass<85)I.push({lvl:"warn",t:`${last.name}: ${100-pass}% of students failed a subject`,s:"See Exams for the list"});
    return {head:pass!=null?pass+"%":"—",sub:last?"passed "+last.name:"no results yet",issues:I};});
  add("staff","Staff",()=>{const today=Object.values(STAFF_TODAY||{}),away=today.filter(x=>x.state!=="Late").length,late=today.length-away,I=[];
    const all=TEACHERS.length+arr(G("OFFICE")).length;
    const tet=TEACHERS.filter(x=>{const n=safe(()=>daysFrom(x.tetTill),null);return n!=null&&n<=120;});
    if(tet.length)I.push({lvl:tet.some(x=>daysFrom(x.tetTill)<0)?"bad":"warn",t:`${L(tet.length,"teaching certificate")} (TET/CTET) ending soon`,s:tet.slice(0,3).map(x=>x.n).join(", ")});
    if(away>3)I.push({lvl:"warn",t:`${away} staff away today`,s:"Check class cover"});
    return {head:(all-away)+" of "+all,sub:`in today${late?" · "+late+" late":""}`,issues:I};});
  add("fees","Fees",()=>{const T=(TERMS||[]).find(t=>!t.past)||TERMS[TERMS.length-1];
    const b=sum(st.map(s=>safe(()=>termBill(s,T.id),0))),c=sum(st.map(s=>safe(()=>termPaid(s,T.id),0))),p=pct(c,b);
    const owing=st.filter(s=>safe(()=>arrearsTotal(s),0)>0),arrears=sum(owing.map(s=>arrearsTotal(s))),I=[];
    if(owing.length)I.push({lvl:owing.length>st.length*.1?"bad":"warn",t:`${L(owing.length,"student")} owe past-term fees`,s:inr(arrears)+" outstanding"});
    return {head:p+"%",sub:`${T.name} collected · due ${String(T.due||"").replace(/ \d{4}$/,"")}`,issues:I};});
  add("accsal","Salary",()=>{const runs=Object.values(PAYRUNS||{}).sort((a,b)=>a.ym<b.ym?1:-1),r=runs[0],I=[];
    if(!r)return {head:"—",sub:"no pay run yet",issues:[]};
    const nm=MON[+r.ym.slice(5,7)-1]+" "+r.ym.slice(0,4),st2={approval:"With the director",released:"Paid",draft:"Being prepared",held:"On hold"}[r.status]||r.status;
    if(r.status==="held")I.push({lvl:"warn",t:`${nm} salary is on hold`,s:"Open Salary to see why"});
    return {head:st2,sub:nm+" salary",issues:I};});
  add("transport","Transport",()=>{const I=[];let bad=0,soon=0;
    arr(G("BUS_PAPERS")).forEach(p=>{const r=arr(G("ROUTES")).find(x=>x.id===p.id),bus=r?r.bus:p.id,gone=[],near=[];
      [["fc","fitness"],["ins","insurance"],["tax","road tax"],["permit","permit"]].forEach(([k,l])=>{const n=safe(()=>daysFrom(p[k]),null);if(n==null)return;if(n<0)gone.push(l);else if(n<=30)near.push(l+" in "+n+" days");});
      if(gone.length){bad++;I.push({lvl:"bad",t:`${bus}: ${gone.join(", ")} expired`,s:"Must not run until renewed"});}
      else if(near.length){soon++;I.push({lvl:"warn",t:`${bus}: papers ending`,s:near.join(", ")});}});
    arr(G("WORKERS")).filter(w=>w.kind==="driver"&&!w.left).forEach(w=>{const n=safe(()=>daysFrom(w.licTill),null);if(n!=null&&n<=30)I.push({lvl:n<0?"bad":"warn",t:`Driver ${w.n}: licence ${n<0?"expired":"ends in "+n+" days"}`,s:""});});
    const bills=arr(G("TBILLS")).filter(b=>b.status==="pending");
    if(bills.length)I.push({lvl:"info",t:`${L(bills.length,"bus bill")} waiting to be paid`,s:inr(sum(bills.map(b=>+b.amount||0)))});
    const n=arr(G("ROUTES")).length;
    return {head:bad?bad+" expired":soon?soon+" due soon":"Papers valid",sub:`bus papers · ${L(n,"route")}`,issues:I};});
  add("hsum","Hostel",()=>{const H=G("HSTL")||{},out=arr(H.outpass),now=out.filter(o=>o.status==="out"),wait=out.filter(o=>o.status==="pending"),I=[];
    const late=now.filter(o=>o.back&&typeof todayISO!=="undefined"&&o.back<todayISO);
    if(late.length)I.push({lvl:"bad",t:`${L(late.length,"hostel student")} not back on time`,s:late.map(o=>sname(o.sid)).join(", ")});
    if(wait.length)I.push({lvl:"info",t:`${L(wait.length,"outpass","outpasses")} waiting for the warden`,s:""});
    const n=Object.keys(H.stay||{}).length;
    return {head:String(n),sub:`in the hostel${now.length?" · "+now.length+" out":""}`,issues:I};});
  add("gate","Gate",()=>{const v=arr(G("VISITORS")).filter(x=>!x.out),I=[];
    if(v.length>5)I.push({lvl:"warn",t:`${v.length} visitors still inside`,s:"Check they have signed out"});
    const today=typeof todayISO!=="undefined"?arr(G("GATELOG")).filter(g=>g.date===todayISO).length:0;
    return {head:String(v.length),sub:`${v.length===1?"visitor":"visitors"} inside · ${L(today,"gate entry","gate entries")} today`,issues:I};});
  add("health","Health",()=>{const h=arr(G("HEALTH")),inc=arr(G("INCIDENTS")).filter(i=>i.status!=="Closed"),I=[];
    inc.forEach(i=>I.push({lvl:i.sev==="Major"?"bad":"warn",t:`Incident open: ${i.type}`,s:i.summary||""}));
    return {head:String(h.length),sub:`sick-room ${h.length===1?"visit":"visits"} today${inc.length?" · "+inc.length+" open incident"+(inc.length>1?"s":""):""}`,issues:I};});
  add("admissions","Admissions",()=>{const enq=arr(G("ENQUIRIES")).filter(e=>!/joined|closed|lost/i.test(e.status||"")),apps=arr(G("APPLICATIONS")),tc=arr(G("TC_REQ")),I=[];
    if(tc.length)I.push({lvl:"warn",t:`${L(tc.length,"family","families")} asked for a transfer certificate`,s:tc.map(r=>r.reason).slice(0,2).join(" · ")});
    return {head:String(apps.length),sub:`applications · ${L(enq.length,"open enquiry","open enquiries")}`,issues:I};});
  add("services","Stores and repairs",()=>{const low=arr(G("STOCK")).filter(s=>s.qty<s.min),tk=arr(G("TICKETS")).filter(t=>!/closed|resolved/i.test(t.status||"")),I=[];
    if(low.length)I.push({lvl:"warn",t:`${L(low.length,"store item")} below the minimum`,s:low.slice(0,3).map(s=>s.item).join(", ")});
    if(tk.length)I.push({lvl:"info",t:`${L(tk.length,"repair request")} open`,s:tk.slice(0,2).map(t=>t.title).join(" · ")});
    return {head:low.length?L(low.length,"item")+" low":"Stocked",sub:`${tk.length} repairs open`,issues:I};});
  add("library","Library",()=>{const out=arr(G("ISSUES")).filter(i=>!i.ret);return {head:String(out.length),sub:"books out with students",issues:[]};});
  return D;
}
function watchlist(D){const R={bad:0,warn:1,info:2};return D.flatMap(d=>d.issues.map(i=>({...i,pg:d.pg,dept:d.name}))).sort((a,b)=>R[a.lvl]-R[b.lvl]);}

/* ============================ pieces ============================ */
const ring=(p,size=112)=>{const R=44,C=2*Math.PI*R,v=Math.max(0,Math.min(100,+p||0));
  return `<svg class="pc-ring" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><circle cx="50" cy="50" r="${R}" class="bg"/><circle cx="50" cy="50" r="${R}" class="fg" stroke-dasharray="${(v/100*C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>`;};
const LV={bad:"Needs action",warn:"Needs a look",ok:"All clear",info:"For your information"};
function dayNow(){const d=new Date(),m=d.getHours()*60+d.getMinutes(),mm=x=>{const [h,n]=x.split(":").map(Number);return h*60+n;};
  const P=PERIODS.map(([n,t],i)=>({n,s:mm(t),e:i+1<PERIODS.length?mm(PERIODS[i+1][1]):mm(t)+45}));
  const st=P[0].s,en=P[P.length-1].e,pc=Math.max(0,Math.min(100,(m-st)/(en-st)*100));
  const fmt=x=>String(Math.floor(x/60)).padStart(2,"0")+":"+String(x%60).padStart(2,"0");
  if(m<st)return {pc:0,now:"School starts at "+fmt(st),next:"Period I first",P};
  if(m>=en)return {pc:100,now:"School day is over",next:"Classes ended at "+fmt(en),P};
  const c=P.find(x=>m>=x.s&&m<x.e)||P[0],i=P.indexOf(c),nx=P[i+1];
  return {pc,now:(c.n==="Break"?"Break":"Period "+c.n)+" · "+fmt(c.s)+"–"+fmt(c.e),next:nx?(nx.n==="Break"?"Break":"Period "+nx.n)+" in "+(c.e-m)+" min":"Last period · ends in "+(c.e-m)+" min",P,cur:c.n};}
const tone=p=>p>=90?"ok":p>=75?"warn":"bad";
/* today's attendance for the chosen board (todayStats() counts the whole school) */
function bStats(){let tot=0,pres=0,abs=0,late=0;const cls=CLASSES.filter(inB);
  cls.forEach(c=>{const r=TODAY_REG[c];if(!r||!r.marked)return;Object.values(r.marks||{}).forEach(v=>{tot++;if(v==="A")abs++;else{pres++;if(v==="L")late++;}});});
  return {tot,pres,abs,late,p:pct(pres,tot),unmarked:cls.filter(c=>!TODAY_REG[c]||!TODAY_REG[c].marked)};}

/* ============================ Home ============================ */
const baseDash=PAGES.dash.view;
PAGES.dash.view=function(){
  if(!isP())return baseDash.apply(this,arguments);
  const t=bStats(),fa=safe(()=>fnAn(bStudents()),null);
  const all=decisions(),own=all.filter(d=>d.own),late=own.filter(d=>d.late).length,dirN=withDirector().length;
  const D=depts(),W=watchlist(D),red=W.filter(w=>w.lvl==="bad").length;
  const staffAll=TEACHERS.length+arr(G("OFFICE")).length,away=Object.entries(STAFF_TODAY||{}).map(([id,x])=>[stf(id),x]).filter(([s])=>s),off=away.filter(([,x])=>x.state!=="Late").length;
  const rows=CLASSES.filter(inB).map(c=>({c,...classAtt(c)}));
  const N=dayNow();
  clearInterval(window.__pcTick);window.__pcTick=setInterval(()=>{const el=document.querySelector(".pc-now");if(!el||S.page!=="dash"){clearInterval(window.__pcTick);return;}
    const x=dayNow();el.querySelector(".pc-now-a").textContent=x.now;el.querySelector(".pc-now-b").textContent=x.next;el.querySelector(".pc-day i").style.width=x.pc+"%";},30000);
  const today=+TODAY.short.split(" ")[0],events=arr(CAL).filter(e=>e.d>=today).sort((x,y)=>x.d-y.d).slice(0,4);
  const tasks=arr(G("DIR_TASKS")).filter(x=>x.status!=="done");
  const more=tab("pcx","");
  const showW=tab("pcw","")==="all"?W:W.slice(0,6);
  const sentence=[own.length?`${L(own.length,"decision")} waiting for you`:"no decisions waiting",red?`${L(red,"problem")} to act on`:"",t.unmarked.length?`${L(t.unmarked.length,"register")} not marked`:""].filter(Boolean).join(" · ");
  const trend=arr(G("ATT_HISTORY")).map(([k,v])=>({k,v}));if(trend.length&&!trend.some(p=>p.k===TODAY.short)&&S.board==="both")trend.push({k:TODAY.short,v:t.p});
  return `<div class="pc">
  <div class="pc-bsw">${boardSwitch()}${S.board!=="both"?`<span class="pc-bnote">Showing ${esc(BNAME[S.board])} only</span>`:""}</div>
  <section class="pc-hero" aria-label="The school today">
    <div class="pc-hero-l">
      <div class="pc-ringw">${ring(t.p)}<div class="pc-ringv"><b>${t.p}%</b><small>students in</small></div></div>
      <div class="pc-hero-txt">
        <span class="pc-eyebrow">The school today</span>
        <h2>${esc(sentence.charAt(0).toUpperCase()+sentence.slice(1))}</h2>
        <div class="pc-hstats">
          <button type="button" data-go="approvals"><b>${own.length}</b><span>Decisions${late?` · <em>${late} late</em>`:""}</span></button>
          <button type="button" data-ui="pcw:all" data-jump="pc-watch"><b>${red}</b><span>Problems</span></button>
          <button type="button" data-go="staff"><b>${staffAll-off}<small>/${staffAll}</small></b><span>Staff in</span></button>
          <button type="button" data-go="attendance"><b>${t.abs}</b><span>Students absent</span></button>
        </div>
      </div>
    </div>
    <div class="pc-now" aria-live="off">
      <span class="pc-eyebrow">Right now</span>
      <b class="pc-now-a">${esc(N.now)}</b><span class="pc-now-b">${esc(N.next)}</span>
      <div class="pc-day" aria-hidden="true"><i style="width:${N.pc}%"></i></div>
      <div class="pc-pers" aria-hidden="true">${N.P.filter(p=>p.n!=="Break").map(p=>`<span${p.n===N.cur?' class="on"':""}>${p.n}</span>`).join("")}</div>
    </div>
  </section>

  <nav class="pc-quick" aria-label="Do something">
    ${[["approvals","Decide","tick"],["circulars","New circular","bell"],["otherworks","Assign work","clip"],[PAGES.substitution?"substitution":"timetable","Arrange cover","swap"],["messages","Parents","chat"],["reports","Reports","chart"]].filter(([p])=>PAGES[p]).map(([p,l,i])=>`<button type="button" data-go="${p}">${svg(i)}<span>${l}</span></button>`).join("")}
  </nav>

  <div class="pc-cols">
    <section class="pc-card pc-decide" aria-labelledby="pc-dh">
      <header><h3 id="pc-dh">Decide now</h3><span class="pc-count">${own.length}</span><button class="btn sm" data-go="approvals">Decisions desk${dirN?` · ${dirN} with the director`:""}</button></header>
      ${own.length?own.slice(0,5).map(d=>decRow(d,{compact:true})).join(""):`<div class="pc-clear"><b>Nothing is waiting for you.</b><span>New requests from every office will appear here.</span></div>`}
      ${own.length>5?`<button type="button" class="pc-more" data-go="approvals">See all ${own.length} decisions ›</button>`:""}
    </section>
    <section class="pc-card pc-watch" id="pc-watch" aria-labelledby="pc-wh">
      <header><h3 id="pc-wh">Watchlist</h3><span class="pc-count${red?" bad":""}">${W.length}</span></header>
      ${W.length?`<ul class="pc-wl">${showW.map(w=>`<li class="${w.lvl}"><button type="button" data-go="${w.pg}"><span class="pc-sev" aria-label="${LV[w.lvl]}">${w.lvl==="bad"?"!":w.lvl==="warn"?"•":"i"}</span><span class="pc-wl-m"><b>${esc(w.t)}</b>${w.s?`<small>${esc(w.s)}</small>`:""}</span><span class="pc-wl-d">${esc(w.dept)} ›</span></button></li>`).join("")}</ul>
        ${W.length>6?`<button type="button" class="pc-more" data-ui="pcw:${tab("pcw","")==="all"?"":"all"}">${tab("pcw","")==="all"?"Show fewer":"Show all "+W.length}</button>`:""}`
      :`<div class="pc-clear"><b>All clear across the school.</b><span>Problems from any department show up here.</span></div>`}
    </section>
  </div>

  ${tasks.length?`<section class="pc-card pc-dir"><header><h3>From the director</h3><span class="pc-count">${tasks.length}</span><button class="btn sm" data-go="dtasks">All tasks</button></header>
    <div class="pc-dir-l">${tasks.slice(0,4).map(x=>`<button type="button" class="pc-dir-i" data-act="dtOpen" data-id="${x.id}"><span class="pc-type">${x.prio==="high"?"High priority":x.status==="doing"?"Doing":"To do"}</span><b>${esc(x.title)}</b><small>${x.due?"Due "+dShort(x.due):"No due date"}</small></button>`).join("")}</div></section>`:""}

  ${S.board==="both"?boardCompare():""}
  <section class="pc-card" aria-labelledby="pc-dp">
    <header><h3 id="pc-dp">Departments</h3><span class="sub">tap one to open it</span></header>
    <div class="pc-depts">${D.map(d=>`<button type="button" class="pc-dept ${d.lvl}" data-go="${d.pg}" aria-label="${esc(d.name)}: ${esc(d.head)} ${esc(d.sub)}. ${LV[d.lvl]}">
      <span class="pc-dept-n">${esc(d.name)}<i class="pc-dot" aria-hidden="true"></i></span><b>${esc(d.head)}</b><small>${esc(d.sub)}</small><em>${d.issues.length?esc(d.issues[0].t):LV.ok}</em></button>`).join("")}</div>
  </section>

  <div class="pc-cols">
    <section class="pc-card" aria-labelledby="pc-ch">
      <header><h3 id="pc-ch">Classes today</h3><button class="btn sm" data-ui="pcx:${more==="att"?"":"att"}">${more==="att"?"Hide table":"Full table"}</button></header>
      <div class="pc-key"><span class="ok"><i></i>90%+</span><span class="warn"><i></i>75–89%</span><span class="bad"><i></i>below 75%</span><span class="none"><i></i>not marked</span></div>
      <div class="pc-heat">${rows.map(r=>r.marked
        ?`<button type="button" class="pc-cell ${tone(r.p)}${S.ui.datc===r.c?" on":""}" data-ui="datc:${S.ui.datc===r.c?"":r.c}" aria-label="${cl(r.c)}: ${r.p}% present, ${r.abs.length} absent"><b>${esc(r.c)}</b><span>${Math.round(r.p)}%</span></button>`
        :`<button type="button" class="pc-cell none" data-act="remind" data-cls="${r.c}" aria-label="${cl(r.c)}: not marked. Remind the class teacher"><b>${esc(r.c)}</b><span>Remind</span></button>`).join("")}</div>
      ${S.ui.datc&&TODAY_REG[S.ui.datc]?(()=>{const a=classAtt(S.ui.datc);return `<div class="pc-abs"><div class="pc-abs-h"><b>Absent today · ${cl(S.ui.datc)}</b><button class="btn sm" data-ui="datc:">Close</button></div>${a.abs.length?a.abs.map(id=>{const s=sById(id);return s?`<div class="pc-line"><span><b>${esc(s.name)}</b><small>Roll ${s.roll} · ${esc(s.father||"")}</small></span>${s.phone?`<a class="btn sm" href="tel:${esc(String(s.phone).replace(/\s/g,""))}">Call</a>`:""}</div>`:"";}).join(""):`<div class="sub">Everyone is in.</div>`}</div>`;})():""}
    </section>
    <section class="pc-card" aria-labelledby="pc-th">
      <header><h3 id="pc-th">Attendance, last ${trend.length} school days${S.board!=="both"?" · whole school":""}</h3></header>
      ${trend.length>1&&window.VZ?VZ.line(trend,{min:Math.max(0,Math.floor(Math.min(...trend.map(p=>p.v))/10)*10-10),max:100,label:"Students present each day",fmt:v=>(Math.round(v*10)/10)+"%",kLabel:"Day",vLabel:"Present",h:150}):`<div class="sub">Not enough days yet.</div>`}
    </section>
  </div>

  <div class="pc-cols">
    <section class="pc-card" aria-labelledby="pc-sh">
      <header><h3 id="pc-sh">Staff away today</h3><span class="pc-count">${away.length}</span></header>
      ${away.length?away.map(([s,x])=>`<div class="pc-line"><span class="pc-av">${esc(ini(s.n))}</span><span class="grow"><b>${esc(s.n)}</b><small>${esc(x.state)} · ${esc(x.why||"")}</small></span>${x.state!=="Late"&&PAGES.substitution?`<button class="btn sm" data-go="substitution">Cover</button>`:`<span class="pc-tag">${esc(x.state)}</span>`}</div>`).join(""):`<div class="pc-clear"><b>Everyone is in.</b></div>`}
    </section>
    <section class="pc-card" aria-labelledby="pc-uh">
      <header><h3 id="pc-uh">Coming up</h3><button class="btn sm" data-ui="pcx:${more==="cal"?"":"cal"}">${more==="cal"?"Hide calendar":"Calendar"}</button></header>
      ${events.map(e=>`<div class="pc-line"><span class="pc-date"><b>${e.d}</b>${esc(TODAY.month.slice(0,3))}</span><span class="grow"><b>${esc(e.title)}</b><small>${e.d===today?"Today":esc(e.type||"")}${e.time?" · "+esc(e.time):""}</small></span></div>`).join("")||`<div class="sub">Nothing scheduled.</div>`}
      ${typeof ASSEMBLY!=="undefined"?`<div class="pc-line pc-asm"><span class="grow">Assembly: <b>${cl(ASSEMBLY.cls)}</b> · ${esc(ASSEMBLY.time)}</span><button class="btn sm" data-ui="pcx:${more==="asm"?"":"asm"}">${more==="asm"?"Hide":"Details"}</button></div>`:""}
    </section>
  </div>
  ${more==="att"&&typeof dashAttendance==="function"?dashAttendance():more==="cal"&&typeof dashCalendar==="function"?dashCalendar():more==="asm"&&typeof dashAssembly==="function"?dashAssembly():""}
  ${typeof winsBanner==="function"?winsBanner():""}
  </div>`;
};
/* "Problems" in the hero scrolls to the watchlist */
document.addEventListener("click",e=>{const j=e.target.closest&&e.target.closest("[data-jump]");if(!j)return;setTimeout(()=>{const el=document.getElementById(j.dataset.jump);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});},60);});


/* ============================ CBSE and State board, side by side ============================ */
/* the board is stored as "Matric" (Tamil Nadu State board); on screen it reads "State board" */
const BNAME={both:"Both boards",Matric:"State board",CBSE:"CBSE"};
if(typeof boardSwitch==="function"){
  boardSwitch=function(){
    const n=b=>STUDENTS.filter(s=>b==="both"||boardOf(s.cls)===b).length;
    return `<div class="row c board-sw"><span class="flabel">Board</span><div class="seg" role="group" aria-label="Board">${[["both","Both"],["Matric","State board"],["CBSE","CBSE"]].map(([k,t])=>`<button data-act="boardSet" data-b="${k}" aria-pressed="${S.board===k}">${t} <small>${n(k)}</small></button>`).join("")}</div></div>`;};
}
function boardFigures(b){
  const st=STUDENTS.filter(s=>boardOf(s.cls)===b),cls=CLASSES.filter(c=>boardOf(c)===b);
  let P=0,T=0,un=0;cls.forEach(c=>{const r=TODAY_REG[c];if(!r||!r.marked){un++;return;}const v=Object.values(r.marks||{});T+=v.length;P+=v.filter(x=>x!=="A").length;});
  const terms=(TERMS||[]).map(t=>t.id),billed=sum(st.map(s=>sum(terms.map(t=>safe(()=>termBill(s,t),0))))),paid=sum(st.map(s=>sum(terms.map(t=>safe(()=>termPaid(s,t),0)))));
  const owing=st.filter(s=>safe(()=>arrearsTotal(s),0)>0).length;
  const pub=arr(EXAMS).filter(e=>PUBLISHED&&PUBLISHED[e.id]),ex=pub[pub.length-1];
  let n=0,ok=0,tot=0;if(ex)st.forEach(s=>{const m=((MARKS||{})[s.id]||{})[ex.id];if(!m)return;const v=Object.values(m).filter(x=>x!==""&&x!=null).map(Number);if(!v.length)return;n++;tot+=sum(v)/(v.length*ex.max)*100;if(v.every(x=>x/ex.max>=.33))ok++;});
  const syl=Object.entries(SYLLABUS||{}).filter(([k])=>boardOf(k.split("|")[0])===b),sT=sum(syl.map(([,v])=>+v.total||0)),sD=sum(syl.map(([,v])=>+v.done||0));
  return {b,students:st.length,classes:cls.length,att:T?Math.round(P/T*1000)/10:null,un,fees:billed?Math.round(paid/billed*1000)/10:null,paid,billed,owing,
    ex,pass:n?Math.round(ok/n*1000)/10:null,avg:n?Math.round(tot/n*10)/10:null,syl:sT?Math.round(sD/sT*1000)/10:null};
}
window.boardCompare=function(){
  const A=boardFigures("Matric"),B=boardFigures("CBSE");
  const pc=v=>v==null?"—":v+"%";
  const rows=[
    ["Students",A.students,B.students,null,x=>x.toLocaleString("en-IN"),(x,o)=>`${o.classes} classes`],
    ["Present today",A.att,B.att,100,pc,(x,o)=>o.un?o.un+" not marked":"all marked"],
    ["Fees collected (year)",A.fees,B.fees,100,pc,(x,o)=>(typeof lakh==="function"?lakh(o.paid):inr(o.paid))+" in"],
    ["Owe past-term fees",A.owing,B.owing,null,x=>String(x),()=>"students"],
    [A.ex?"Passed "+A.ex.name:"Passed last exam",A.pass,B.pass,100,pc,(x,o)=>o.avg!=null?"average "+o.avg+"%":""],
    ["Syllabus taught",A.syl,B.syl,100,pc,()=>"of the year"]];
  const bar=(v,max,o)=>max&&v!=null?`<span class="pc-bb"><i style="width:${Math.max(2,Math.min(100,v))}%"></i></span>`:"";
  const lowAtt=(v)=>v!=null&&v<85;
  return `<section class="pc-card pc-boards" aria-labelledby="pc-bh">
    <header><h3 id="pc-bh">State board and CBSE</h3><span class="sub">tap a board to see only its students</span></header>
    <div class="pc-bt" role="table" aria-label="State board and CBSE compared">
      <div class="pc-br pc-bhd" role="row"><span role="columnheader"></span>
        <button type="button" role="columnheader" class="pc-bn s" data-act="boardSet" data-b="Matric">State board ›</button>
        <button type="button" role="columnheader" class="pc-bn c" data-act="boardSet" data-b="CBSE">CBSE ›</button></div>
      ${rows.map(([k,a,b,max,f,sub],i)=>`<div class="pc-br" role="row"><span class="pc-bk" role="rowheader">${esc(k)}</span>
        ${[[a,A],[b,B]].map(([v,o])=>`<span class="pc-bv${i===1&&lowAtt(v)?" bad":""}" role="cell"><b>${esc(f(v==null?null:v))}</b>${bar(v,max,o)}<small>${esc(sub(v,o))}</small></span>`).join("")}</div>`).join("")}
    </div></section>`;
};
/* the director's pages: the board switch on top of every page that counts students */
["dirdash","dresults","dattend","dadmit","devents"].forEach(id=>{const pg=PAGES[id];if(!pg||pg.__b)return;const v=pg.view;pg.__b=1;
  pg.view=function(){const body=v.apply(this,arguments);
    return `<div class="pc-bsw">${boardSwitch()}${S.board!=="both"?`<span class="pc-bnote">Showing ${esc(BNAME[S.board])} students only</span>`:""}</div>`+(id==="dirdash"&&S.board==="both"?body.replace('<div class="dv-g2">',`<div class="pc">${boardCompare()}</div><div class="dv-g2">`):body);};});

/* ============================ Decisions desk (the principal's Approvals) ============================ */
const baseAp=PAGES.approvals.view,baseTitle=PAGES.approvals.title,baseSub=PAGES.approvals.sub;
const nm=(pg,label)=>{const b=PAGES[pg].name;Object.defineProperty(PAGES[pg],"name",{configurable:true,get(){return isP()?label:b;}});};
nm("approvals","Decisions");
Object.defineProperty(PAGES.approvals,"title",{configurable:true,get(){return isP()?"Decisions":typeof baseTitle==="function"?baseTitle():baseTitle;}});
Object.defineProperty(PAGES.approvals,"sub",{configurable:true,get(){return isP()?"Everything in the school that waits for your yes or no, most urgent first.":typeof baseSub==="function"?baseSub():baseSub;}});
PAGES.approvals.view=function(){
  if(!isP())return baseAp.apply(this,arguments);
  const v=tab("pcv","desk");
  const head=`<div class="pc-tabs" role="tablist">${[["desk","Waiting"],["dir","With the director"],["done","Decided"],["log","Full log"]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${v===k}" class="${v===k?"on":""}" data-ui="pcv:${k}">${l}</button>`).join("")}</div>`;
  if(v==="log")return `<div class="pc">${head}</div>`+baseAp.apply(this,arguments);
  const all=decisions(),own=all.filter(d=>d.own),others=all.filter(d=>!d.own),dir=withDirector();
  if(v==="dir")return `<div class="pc">${head}
    <section class="pc-card"><header><h3>With the director</h3><span class="pc-count">${dir.length}</span></header>
    <p class="sub">You accepted these. The director gives the final answer; you see the result here.</p>
    ${dir.length?dir.map(a=>`<article class="pc-dec" data-g="${GRP[a.type]||"staff"}"><span class="pc-gbar"></span><div class="pc-dec-m"><div class="pc-dec-t"><span class="pc-type">${esc(typeName(a.type))}</span>${a.late?`<span class="pc-late">Past time limit</span>`:""}</div><b class="pc-dec-h">${esc(a.title)}</b><span class="pc-dec-d">${safe(()=>apDetail(a),"")}</span><small class="pc-dec-s">Raised ${esc(a.raised||"")} · ${esc(a.sla||"")}</small></div><div class="pc-dec-a"><button class="btn sm ghost" data-act="pcView" data-id="${a.id}">Details</button></div></article>`).join(""):`<div class="pc-clear"><b>Nothing is with the director.</b></div>`}
    </section></div>`;
  if(v==="done"){const done=APPROVALS.filter(a=>a.status==="done").slice(0,30);
    return `<div class="pc">${head}<section class="pc-card"><header><h3>Decided</h3><span class="pc-count">${done.length}</span></header>
    ${done.length?done.map(a=>`<div class="pc-line"><span class="grow"><b>${esc(a.title)}</b><small>${esc(a.id)} · ${esc(typeName(a.type))} · by ${esc(a.doneBy||"—")}</small></span>${pill(a.result,a.result==="Approved"?"ok":"bad")}</div>`).join(""):`<div class="sub">Nothing decided yet.</div>`}</section></div>`;}
  const f=tab("pcf","all");
  const counts={all:own.length};own.forEach(d=>counts[d.g]=(counts[d.g]||0)+1);
  const list=own.filter(d=>f==="all"||d.g===f);
  return `<div class="pc">${head}
    <div class="pc-ks">
      <div class="pc-k"><span>Waiting for you</span><b>${own.length}</b></div>
      <div class="pc-k${own.some(d=>d.late)?" bad":""}"><span>Past time limit</span><b>${own.filter(d=>d.late).length}</b></div>
      <div class="pc-k"><span>With the director</span><b>${dir.length}</b></div>
      <div class="pc-k"><span>With other offices</span><b>${others.length}</b></div>
    </div>
    <div class="pc-chips" role="tablist" aria-label="Show">${Object.keys(GN).filter(k=>k==="all"||counts[k]).map(k=>`<button type="button" role="tab" aria-selected="${f===k}" class="pc-chip${f===k?" on":""}" data-g="${k}" data-ui="pcf:${k}">${GN[k]}<b>${counts[k]||0}</b></button>`).join("")}</div>
    <section class="pc-card pc-decide">
      ${list.length?list.map(d=>decRow(d)).join(""):`<div class="pc-clear"><b>${own.length?"Nothing in this group.":"Nothing is waiting for you."}</b><span>Requests from every office (leave, money, exams, admissions, the director's tasks) land here.</span></div>`}
    </section>
    ${others.length?`<details class="pc-card pc-others"><summary><h3>With other offices <span class="pc-count">${others.length}</span></h3><span class="sub">Not your turn yet. You can still decide if it can't wait.</span></summary>
      ${others.map(d=>decRow(d)).join("")}</details>`:""}
  </div>`;
};
/* the menu badge counts every decision that is the principal's turn, not only approvals */
if(typeof badge==="function"){const oldBadge=badge;badge=function(id){if(id==="approvals"&&isP()){const n=safe(()=>mine().length,0);return n?`<span class="cnt">${n}</span>`:"";}return oldBadge(id);};}
})();
