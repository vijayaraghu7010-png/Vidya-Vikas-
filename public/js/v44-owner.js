/* v44 · the director's portal, seen from the owner's side:
   money in and out, growth, quality of teaching, people, risks and the decisions waiting */
(()=>{
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const YEAR=["Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec","Jan","Feb","Mar"];
const NOW_M=(TODAY.short.match(/[A-Za-z]{3}/)||["Dec"])[0];
const monOf=d=>{if(!d)return null;d=String(d);if(/^\d{4}-\d{2}/.test(d))return MON[+d.slice(5,7)-1];if(/today|yesterday/i.test(d))return NOW_M;const m=d.match(/\b([A-Z][a-z]{2})\b/);return m&&MON.includes(m[1])?m[1]:null;};
const yIx=YEAR.indexOf(NOW_M);
const monName=ym=>{const [y,m]=String(ym).split("-").map(Number);return ["January","February","March","April","May","June","July","August","September","October","November","December"][m-1]+" "+y;};
const go=(id,t)=>PAGES[id]?`<button class="btn sm" data-go="${id}">${t}</button>`:"";
const up=(n,good=true)=>`<span class="ow-tag ${good?"ok":"bad"}">${n}</span>`;

/* ---------- the numbers ---------- */
function money(){
  const st=bStudents(),ids=new Set(st.map(s=>s.id));
  const terms=TERMS.map(t=>{const b=sum(st.map(s=>termBill(s,t.id))),c=sum(st.map(s=>termPaid(s,t.id)));return {...t,b,c,p:pct(c,b)};});
  const billed=sum(terms.map(t=>t.b)),got=sum(terms.map(t=>t.c));
  const arrears=sum(st.map(arrearsTotal)),owing=st.filter(s=>arrearsTotal(s)>0).length;
  const t3=terms.find(t=>!t.past)||terms[terms.length-1];
  const pays=PAYMENTS.filter(p=>ids.has(p.sid));
  const byMon=YEAR.slice(0,yIx+1).map(m=>({m,v:sum(pays.filter(p=>monOf(p.date)===m).map(p=>p.amount))}));
  const thisMon=(byMon[byMon.length-1]||{}).v||0;
  const todayIn=sum(pays.filter(p=>/today/i.test(p.date)).map(p=>p.amount));
  const runs=Object.values(PAYRUNS||{}).sort((a,b)=>a.ym<b.ym?1:-1),run=runs[0];
  const salary=run?sum((run.rows||[]).map(r=>+r.net||0)):0;
  const exp=sum((EXPENSES||[]).filter(e=>monOf(e.date)===NOW_M).map(e=>+e.amount||0));
  const vch=sum((VOUCHERS||[]).filter(v=>monOf(v.date)===NOW_M).map(v=>+v.amount||0));
  const pendingBills=sum((TBILLS||[]).filter(b=>b.status==="pending").map(b=>+b.amount||0))+sum((typeof SBILLS!=="undefined"?SBILLS:[]).filter(b=>b.status==="pending").map(b=>+b.total||+b.amount||0));
  const modes={};pays.forEach(p=>{modes[p.mode]=(modes[p.mode]||0)+p.amount;});
  return {st,terms,billed,got,arrears,owing,t3,byMon,thisMon,todayIn,run,salary,exp,vch,out:salary+exp+vch,pendingBills,modes};
}
function growth(){
  const seats=SEATS||[],cap=sum(seats.map(s=>s.cap)),filled=sum(seats.map(s=>s.filled)),wait=sum(seats.map(s=>s.wait));
  const leaving=(TC_REQ||[]).length,apps=(APPLICATIONS||[]).length,enq=(ENQUIRIES||[]).length;
  const boys=STUDENTS.filter(s=>s.gender==="M").length,girls=STUDENTS.filter(s=>s.gender==="F").length;
  const hostel=STUDENTS.filter(s=>s.hostel).length,bus=STUDENTS.filter(s=>s.route).length;
  return {seats,cap,filled,wait,leaving,apps,enq,boys,girls,hostel,bus,funnel:FUNNEL||[]};
}
function quality(){
  const st=bStudents(),pub=(EXAMS||[]).filter(e=>PUBLISHED&&PUBLISHED[e.id]);
  const res=pub.map(e=>{let tot=0,n=0,pass=0,cnt=0;const cls={};
    st.forEach(s=>{const m=((MARKS||{})[s.id]||{})[e.id];if(!m)return;const v=Object.values(m).filter(x=>x!=null&&x!=="");if(!v.length)return;
      const p=sum(v.map(Number))/(v.length*e.max)*100;tot+=p;n++;cnt++;if(v.every(x=>x/e.max>=.35))pass++;(cls[s.cls]=cls[s.cls]||[]).push(p);});
    const rank=Object.entries(cls).map(([c,a])=>({c,avg:Math.round(sum(a)/a.length)})).sort((a,b)=>b.avg-a.avg);
    return {e,avg:n?Math.round(tot/n):0,pass:cnt?Math.round(pass/cnt*100):0,n:cnt,rank};}).filter(r=>r.n);
  const syl=Object.entries(SYLLABUS||{}).filter(([k])=>inB(k.split("|")[0])),sT=sum(syl.map(([,v])=>+v.total||0)),sD=sum(syl.map(([,v])=>+v.done||0));
  const obs=(OBSERVATIONS||[]).filter(o=>o.status==="submitted"),oa=avgOf(obs.map(obsAvg));
  return {att:fnAn(st),res,last:res[res.length-1],prev:res[res.length-2],syl:pct(sD,sT),oa,obsN:obs.length};
}
function people(){
  const t=TEACHERS.length,o=(OFFICE||[]).length,w=(WORKERS||[]).filter(x=>!x.left).length;
  const today=Object.values(STAFF_TODAY||{}),away=today.filter(x=>x.state!=="Late").length,late=today.filter(x=>x.state==="Late").length;
  const hires=APPROVALS.filter(a=>a.type==="hire"&&a.status!=="done").length;
  const tet=TEACHERS.filter(x=>{const n=daysFrom(x.tetTill);return n!=null&&n<=120;}).length;
  return {t,o,w,all:t+o+w,away,late,hires,tet,present:t+o+w-away};
}
function watch(){
  const L=[];const add=(lvl,t,s,pg)=>L.push({lvl,t,s,pg});
  (BUS_PAPERS||[]).forEach(p=>{const r=(ROUTES||[]).find(x=>x.id===p.id),gone=[],soon=[];
    [["fc","fitness certificate"],["ins","insurance"],["tax","road tax"],["permit","permit"]].forEach(([k,l])=>{const n=daysFrom(p[k]);if(n!=null&&n<0)gone.push(l);else if(n!=null&&n<=60)soon.push(`${l} in ${n} days`);});
    const bus=r?r.bus:p.id;
    if(gone.length)add("bad",`${bus}: ${gone.join(" and ")} expired`,soon.length?"Also ending: "+soon.join(", "):"The bus should not run until renewed","transport");
    else if(soon.length)add("warn",`${bus}: papers ending soon`,soon.join(", "),"transport");});
  (WORKERS||[]).filter(w=>w.kind==="driver"&&!w.left).forEach(w=>{const n=daysFrom(w.licTill);if(n!=null&&n<=60)add(n<0?"bad":"warn",`Driver ${w.n}: licence ${n<0?"expired":"ends in "+n+" days"}`,w.licTill,"transport");});
  (INCIDENTS||[]).filter(i=>i.status!=="Closed").forEach(i=>add(i.sev==="Major"?"bad":"warn",`Incident: ${i.type}`,i.summary,"health"));
  const hl=(HEALTH||[]).length;if(hl)add("info",`${hl} student${hl>1?"s":""} at the sick room today`,(HEALTH||[]).filter(h=>h.home).length+" sent home","health");
  const low=(STOCK||[]).filter(s=>s.qty<s.min);if(low.length)add("warn",`${low.length} store item${low.length>1?"s":""} below the minimum`,low.slice(0,3).map(s=>s.item).join(", "),null);
  const tk=(TICKETS||[]).filter(t=>t.status!=="Closed"&&t.status!=="Resolved");if(tk.length)add("info",`${tk.length} repair or IT request${tk.length>1?"s":""} open`,tk.slice(0,2).map(t=>t.title).join(" · "),null);
  const tc=(TC_REQ||[]).length;if(tc)add("warn",`${tc} student${tc>1?"s":""} asked to leave (TC)`,(TC_REQ||[]).map(r=>r.reason).slice(0,2).join(" · "),"certificates");
  const tet=TEACHERS.filter(x=>{const n=daysFrom(x.tetTill);return n!=null&&n<=120;});if(tet.length)add("warn",`${tet.length} teacher eligibility certificate${tet.length>1?"s":""} ending soon`,tet.slice(0,3).map(x=>x.n).join(", "),"staff");
  if(MAIL_SETUP&&MAIL_SETUP.configured===false)add("info","School email is not set up","Login details and pay slips can't be mailed until the admin adds it",null);
  const rank={bad:0,warn:1,info:2};return L.sort((a,b)=>rank[a.lvl]-rank[b.lvl]);
}

/* ---------- pieces ---------- */
const big=(k,v,d,o={})=>`<div class="ow-kpi${o.tone?" t-"+o.tone:""}"><div class="k">${k}</div><div class="v">${v}</div>${o.bar!=null?`<div class="ow-meter"><i style="width:${Math.max(2,Math.min(100,o.bar))}%"></i></div>`:""}<div class="d">${d||""}</div></div>`;
function monthBars(rows){
  const max=Math.max(1,...rows.map(r=>r.v)),last=rows.length-1;
  return `<div class="ow-bars" role="img" aria-label="Fees collected each month: ${rows.map(r=>r.m+" "+inr(r.v)).join(", ")}">
    ${rows.map((r,i)=>`<div class="ow-col${i===last?" now":""}" title="${r.m}: ${inr(r.v)}" tabindex="0"><span class="ow-val">${i===last||r.v===max?lakh(r.v):""}</span><i style="height:${r.v?Math.max(3,r.v/max*100):0}%"></i><b>${r.m}</b></div>`).join("")}</div>
    <details class="ow-tbl"><summary>See as a table</summary>${table(["Month","#Collected"],rows.map(r=>`<tr><td>${r.m}</td><td class="num">${inr(r.v)}</td></tr>`))}</details>`;
}
const row=(k,v,cls="")=>`<div class="${cls}"><span>${k}</span><b>${v}</b></div>`;

PAGES.dirdash.title=()=>{const h=new Date().getHours();return (h<12?"Good morning":h<17?"Good afternoon":"Good evening")+", Director";};
PAGES.dirdash.sub=()=>`${TODAY.long} · ${TODAY.term} · your school at a glance`;
const wins=PAGES.dirdash.__wins?window.winsBanner:null;
PAGES.dirdash.view=function(){
  /* the owner's home always shows the whole school (both boards) */
  const b0=S.board;S.board="both";const M=money(),G=growth(),Q=quality(),P=people(),W=watch(),dec=forDirector();S.board=b0;
  const spent=M.exp+M.vch,net=M.thisMon-spent,collP=pct(M.got,M.billed),urgent=W.filter(x=>x.lvl!=="info");
  const tile=(pg,k,v,d,o={})=>`<button type="button" class="om-tile${o.tone?" "+o.tone:""}" data-go="${pg}"><span class="k">${k}</span><span class="v">${v}</span>${o.bar!=null?`<span class="ow-meter"><i style="width:${Math.max(2,Math.min(100,o.bar))}%"></i></span>`:""}<span class="d">${d}</span><span class="om-go" aria-hidden="true">›</span></button>`;
  const last=Q.last,trend=last&&Q.prev?last.avg-Q.prev.avg:null;
  return `<div class="om">
  ${dec.length?`<button type="button" class="om-dec" data-go="dirapprovals"><span class="om-n">${dec.length}</span><span class="om-dt"><b>${dec.length===1?"1 decision is":dec.length+" decisions are"} waiting for you</b><small>${esc(dec[0].title)}${dec.length>1?" and "+(dec.length-1)+" more":""}</small></span><span class="om-cta">Decide ›</span></button>`
    :`<div class="om-clear">✓ No decisions waiting</div>`}
  <div class="om-tiles">
    ${tile("fees","Fees collected",lakh(M.got),`${collP}% of the year's fees`,{bar:collP})}
    ${tile("fees","Still to collect",lakh(M.billed-M.got),`${M.owing} families have arrears`,{tone:"amber"})}
    ${tile("students","Students",M.st.length,`${G.wait} on the waiting list · ${G.leaving} leaving`)}
    ${tile("attendance","Present today",Q.att.FN.pc+"%",`Staff ${P.present} of ${P.all} at work`,{bar:Q.att.FN.pc})}
  </div>
  <div class="om-row">
    <section class="card om-card"><h3>This month</h3>
      <div class="om-line"><span>Fees in</span><b>${inr(M.thisMon)}</b></div>
      <div class="om-line"><span>Bills paid</span><b>${inr(spent)}</b></div>
      <div class="om-line om-total"><span>Balance</span><b class="${net<0?"neg":"pos"}">${net<0?"":"+"}${inr(net)}</b></div>
      <div class="om-foot">Salary bill ${inr(M.salary)}${M.run&&M.run.status!=="paid"&&M.run.status!=="released"?" · not paid yet":""}</div></section>
    <section class="card om-card"><h3>Results</h3>
      ${last?`<div class="om-big">${last.avg}%<small>${esc(last.e.name)} average</small></div>
        ${trend!=null?`<div class="om-trend ${trend>=0?"up":"down"}">${trend>=0?"▲":"▼"} ${Math.abs(trend)}% from ${esc(Q.prev.e.name)}</div>`:""}
        <div class="om-foot">${last.pass}% passed every subject · syllabus ${Q.syl}% done</div>`:`<div class="empty">No results yet.</div>`}</section>
    <section class="card om-card"><h3>Needs attention ${urgent.length?`<span class="om-badge">${urgent.length}</span>`:""}</h3>
      ${urgent.length?urgent.slice(0,3).map(x=>`<button type="button" class="om-alert ${x.lvl}" ${x.pg&&PAGES[x.pg]?`data-go="${x.pg}"`:"disabled"}><i aria-hidden="true"></i><span>${esc(x.t)}</span></button>`).join("")
        +(urgent.length>3?`<button type="button" class="om-more" data-act="owAll">See all ${urgent.length}</button>`:""):`<div class="om-ok">✓ All clear</div>`}</section>
  </div>
  ${S.ui.owAll?`<section class="card om-card om-all"><h3>Everything to watch <button class="btn sm" data-act="owAll">Close</button></h3>${W.map(x=>`<button type="button" class="om-alert ${x.lvl}" ${x.pg&&PAGES[x.pg]?`data-go="${x.pg}"`:"disabled"}><i aria-hidden="true"></i><span>${esc(x.t)}<small>${esc(x.s||"")}</small></span></button>`).join("")}</section>`:""}
  <div class="om-print"><button class="btn" data-act="owPrint">Print owner's report</button></div>
  ${wins?wins():""}
  </div>`;
};
ACT.owAll=()=>{S.ui.owAll=!S.ui.owAll;render(true);};
READ_ACTS.add("owAll");READ_ACTS.add("owPrint");

/* ---------- one-page report for the owner ---------- */
ACT.owPrint=()=>{
  const M=money(),G=growth(),Q=quality(),P=people(),W=watch();
  const tr=(a,b)=>`<tr><td>${a}</td><td style="text-align:right"><b>${b}</b></td></tr>`;
  const sec=(t,rows)=>`<h3 style="margin:14px 0 4px;font-size:14px;border-bottom:1px solid #999">${t}</h3><table style="width:100%;border-collapse:collapse;font-size:12.5px">${rows}</table>`;
  const html=`<div style="font-family:system-ui,sans-serif;color:#111;padding:8px 4px">
    <div style="display:flex;justify-content:space-between;align-items:end"><div><h2 style="margin:0">${esc(SCHOOL.name)}</h2><div>Owner's report · ${esc(boardLabel())}</div></div><div>${esc(TODAY.long)}</div></div>
    ${sec("Money",tr("Fees billed this year",inr(M.billed))+tr("Fees collected",inr(M.got)+" ("+pct(M.got,M.billed)+"%)")+tr("Still to come in",inr(M.billed-M.got))+tr("Arrears (earlier terms, last year)",inr(M.arrears)+" · "+M.owing+" families")
      +M.terms.map(t=>tr(t.name+" collected",inr(t.c)+" of "+inr(t.b)+" ("+t.p+"%)")).join("")+tr("Came in this month",inr(M.thisMon))+tr("Salary bill",inr(M.salary))+tr("Bills and expenses this month",inr(M.exp))+tr("Bus fuel and repairs this month",inr(M.vch))+tr("This month: fees in minus bills paid",inr(M.thisMon-M.exp-M.vch)))}
    ${sec("Students and admissions",tr("Students",M.st.length)+tr("Admission seats filled",G.filled+" of "+G.cap)+tr("Waiting list",G.wait)+tr("Applications in progress",G.apps)+tr("Leaving (TC asked)",G.leaving)+G.funnel.map(([k,v])=>tr("Funnel · "+k,v)).join(""))}
    ${sec("Teaching quality",(Q.last?tr(Q.last.e.name+" average",Q.last.avg+"%")+tr("Passed every subject",Q.last.pass+"%"):"")+tr("Syllabus covered",Q.syl+"%")+tr("Observation average",Q.oa?Q.oa+" / 5":"—")+tr("Attendance today (FN)",Q.att.FN.pc+"%"))}
    ${sec("People",tr("Staff",P.all+" ("+P.t+" teachers, "+P.o+" office, "+P.w+" drivers and helpers)")+tr("Away today",P.away)+tr("New staff waiting for approval",P.hires))}
    ${sec("Watch list",W.length?W.map(x=>tr(esc(x.t),esc(x.s||""))).join(""):tr("Nothing to watch",""))}
    <p style="margin-top:18px;font-size:11px;color:#555">Printed from the school ERP. Figures are as on the day printed.</p></div>`;
  window.vvPrintHTML(html);
};

/* ---------- the owner's menu ---------- */
const has=id=>!!PAGES[id];
MENUS.director=[
  ["Overview",["dirdash","dirapprovals","reports"]],
  ["Money",["fees","accsal"]],
  ["Students",["admissions","students","examresults","attendance"]],
  ["Staff",["staff"]],
  ["Safety",["transport","health"]],
  ["Records",["circulars","history"]]
].map(([g,ids])=>[g,ids.filter(has)]).filter(([,ids])=>ids.length);
if(PAGES.dirapprovals)PAGES.dirapprovals.name="Decisions";
if(PAGES.dirdash)PAGES.dirdash.name="School at a glance";
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{dirdash:"Home",dirapprovals:"Decisions"});
})();
