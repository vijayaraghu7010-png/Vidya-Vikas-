"use strict";
/* =====================================================================
   v50 · Director portal, rebuilt around charts
   Home · Decisions · Tasks · Results · Attendance · Spending · Admissions · Events · History
   ===================================================================== */
(function(){
const V=window.VZ;if(!V)return;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const ME=()=>S.role==="director"||(typeof isDirector==="function"&&isDirector());
const PR=()=>S.role==="principal";
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const TODAY=()=>typeof todayISO!=="undefined"?todayISO:new Date().toISOString().slice(0,10);
const YM=iso=>String(iso).slice(0,7);
const short=n=>{n=+n||0;const a=Math.abs(n);return (n<0?"-":"")+(a>=1e7?"₹"+(a/1e7).toFixed(1)+" Cr":a>=1e5?"₹"+(a/1e5).toFixed(1)+" L":a>=1e3?"₹"+(a/1e3).toFixed(a>=1e4?0:1)+"k":"₹"+Math.round(a));};
const P1=v=>(Math.round(v*10)/10)+"%";
/* "Today", "2 Dec", "2026-12-02", "2 Dec 16:10" → ISO date */
function iso(d){d=String(d||"").trim();if(/^\d{4}-\d{2}-\d{2}/.test(d))return d.slice(0,10);
  if(/^Today/i.test(d))return TODAY();
  if(/^Yesterday/i.test(d)){const t=new Date(TODAY()+"T12:00:00");t.setDate(t.getDate()-1);return t.toISOString().slice(0,10);}
  const m=d.match(/^(\d{1,2})\s+([A-Za-z]{3})/);if(!m)return "";const mi=MON.findIndex(x=>x.toLowerCase()===m[2].toLowerCase());if(mi<0)return "";
  const ty=+TODAY().slice(0,4),tm=+TODAY().slice(5,7);const y=mi+1>tm?ty-1:ty;return y+"-"+String(mi+1).padStart(2,"0")+"-"+String(m[1]).padStart(2,"0");}
const monLabel=ym=>MON[+ym.slice(5,7)-1]+(ym.slice(5,7)==="01"?" "+ym.slice(2,4):"");
const lastMonths=n=>{const out=[];const d=new Date(TODAY().slice(0,7)+"-15T12:00:00");for(let i=n-1;i>=0;i--){const x=new Date(d);x.setMonth(d.getMonth()-i);out.push(x.toISOString().slice(0,7));}return out;};
const allStaff=()=>[...(typeof TEACHERS!=="undefined"?TEACHERS:[]),...(typeof OFFICE!=="undefined"?OFFICE:[])];
const card=(title,body,o={})=>`<section class="dv-card${o.cls?" "+o.cls:""}">${title?`<header><h3>${title}</h3>${o.right||""}</header>`:""}${body}</section>`;
const kpi=(label,val,sub,tone)=>`<div class="dv-k${tone?" "+tone:""}"><span>${label}</span><b>${val}</b>${sub?`<small>${sub}</small>`:""}</div>`;
const kpis=list=>`<div class="dv-ks">${list.join("")}</div>`;
const chips=(key,opts,def)=>{const t=tab(key,def);return `<div class="dv-chips" role="tablist">${opts.map(([v,l])=>`<button type="button" role="tab" class="dv-chip${t===v?" on":""}" data-ui="${key}:${v}" aria-selected="${t===v}">${l}</button>`).join("")}</div>`;};
const empty=t=>`<div class="dv-empty">${t}</div>`;
const studs=()=>(typeof bStudents==="function"?bStudents():STUDENTS);
const clsList=()=>CLASSES.filter(c=>typeof inB!=="function"||inB(c));
const BAD="var(--vz-bad)",MUTE="var(--vz-mute)";

/* ============================ data ============================ */
/* results for one exam */
function results(ex){
  const E=EXAMS.find(e=>e.id===ex)||EXAMS[0],max=E.max;
  const rows=studs().map(s=>{const m=((MARKS[s.id]||{})[ex])||{},subs=subsOf(s).filter(x=>m[x]!=null);
    if(!subs.length)return null;const tot=sum(subs.map(x=>+m[x]||0)),p=tot/(subs.length*max)*100;
    const fails=subs.filter(x=>(+m[x]||0)/max*100<33);
    return {s,p:Math.round(p*10)/10,g:grade(p),fails,subs,m};}).filter(Boolean);
  return {E,rows};
}
const hasMarks=ex=>STUDENTS.some(s=>MARKS[s.id]&&MARKS[s.id][ex]&&Object.keys(MARKS[s.id][ex]).length);
const examsWithMarks=()=>EXAMS.filter(e=>hasMarks(e.id));

/* today's attendance */
function attToday(){
  let P=0,A=0,L=0,un=0;const byCls=[];
  clsList().forEach(c=>{const r=TODAY_REG[c],n=STUDENTS.filter(s=>s.cls===c).length;/* class size: class is already in the chosen board */
    if(!r||!r.marked){un+=n;byCls.push({c,p:null,n});return;}
    const v=Object.values(r.marks||{});const p=v.filter(x=>x==="P").length,a=v.filter(x=>x==="A").length,l=v.filter(x=>x==="L").length;
    P+=p;A+=a;L+=l;byCls.push({c,p:v.length?(p+l)/v.length*100:0,n,a});});
  return {P,A,L,un,byCls,rate:P+A+L?(P+L)/(P+A+L)*100:0};
}

/* every rupee that went out, with a date and a kind */
const KIND=["Salary","Transport","Running","Learning"];
function kindOf(head){const h=String(head||"").toLowerCase();
  if(/salary|payroll|wage/.test(h))return "Salary";
  if(/diesel|fuel|bus|vehicle|transport|tyre|driver/.test(h))return "Transport";
  if(/lab|book|sport|library|science|computer|smart|class|exam|stationery|uniform/.test(h))return "Learning";
  return "Running";}
function spends(){
  const out=[];
  (typeof EXPENSES!=="undefined"?EXPENSES:[]).forEach(e=>{const d=iso(e.date);if(d)out.push({d,amt:+e.amount||0,k:kindOf(e.head),what:e.head,who:e.vendor||""});});
  (typeof VOUCHERS!=="undefined"?VOUCHERS:[]).forEach(v=>{const d=iso(v.date);if(d)out.push({d,amt:+v.amount||0,k:"Transport",what:`${v.type} · ${v.bus}`,who:v.note||""});});
  Object.entries(typeof PAYRUNS!=="undefined"?PAYRUNS:{}).forEach(([ym,r])=>{if(!r||r.status!=="released")return;
    const net=sum((r.rows||[]).map(x=>+x.net||0));const d=r.paid&&r.paid.on?iso(r.paid.on):(()=>{const t=new Date(ym+"-15T12:00:00");t.setMonth(t.getMonth()+1);return t.toISOString().slice(0,8)+"01";})();
    if(net)out.push({d,amt:net,k:"Salary",what:"Salary · "+monLabel(ym),who:(r.rows||[]).length+" staff"});});
  return out.sort((a,b)=>b.d.localeCompare(a.d));
}

/* decisions */
const GROUP={hire:"people",leave:"people",feeplan:"fees",concession:"fees",payroll:"money",expense:"money",purchase:"money",bill:"money"};
const GROUP_NAME={people:"People",fees:"Fees",money:"Money",other:"Other"};
const GCOL={people:"var(--vz3)",fees:"var(--vz2)",money:"var(--vz1)",other:"var(--vz-mute)"};
const groupOf=a=>GROUP[a.type]||"other";
const waiting=()=>APPROVALS.filter(a=>a.status!=="done"&&a.chain[a.step]==="director"&&!(window.isMoneyAp&&isMoneyAp(a)));
function amountOf(a){const d=a.data||{};if(a.type==="payroll")return +d.net||0;if(a.type==="hire")return +d.basic||0;
  if(a.type==="purchase"){const p=PURCHASES.find(x=>x.id===d.pr);return p?+p.amount||0:0;}if(a.type==="feeplan")return (+d.after||0)-(+d.before||0);return +d.amount||0;}

/* tasks */
const tasks=()=>typeof DIR_TASKS!=="undefined"?DIR_TASKS:[];
const overdue=t=>t.status!=="done"&&t.due&&t.due<TODAY();

const attMin=a=>Math.max(0,Math.min(85,Math.floor(Math.min(...ATT_HISTORY.map(x=>x[1]),a.P+a.A+a.L?a.rate:100))-3));
/* ============================ Home ============================ */
const dash={name:"Home",icon:"home",mod:"core",title:"Home",sub:"",
  view(){
    const at=attToday(),dec=waiting(),T=tasks(),ex=examsWithMarks().filter(e=>!PUBLISHED||PUBLISHED[e.id]!==false).pop()||examsWithMarks().pop();
    const R=ex?results(ex.id):{rows:[]},avg=R.rows.length?sum(R.rows.map(r=>r.p))/R.rows.length:0,pass=R.rows.length?R.rows.filter(r=>!r.fails.length).length/R.rows.length*100:0;
    const terms=TERMS.map(t=>t.id),billed=sum(studs().map(s=>sum(terms.map(t=>termBill(s,t))))),paid=sum(studs().map(s=>sum(terms.map(t=>termPaid(s,t)))));
    const SP=spends(),mo=lastMonths(6),thisM=sum(SP.filter(x=>YM(x.d)===mo[5]).map(x=>x.amt));
    const decMoney=sum(dec.filter(a=>GROUP[a.type]==="money").map(amountOf));
    const openT=T.filter(t=>t.status!=="done");
    return `<div class="dv">
      ${kpis([kpi("Students",studs().length.toLocaleString("en-IN"),clsList().length+" classes"),
        kpi("Present today",at.P+at.A+at.L?P1(at.rate):"—",at.un?at.un+" not marked":"all classes marked",at.rate&&at.rate<90?"bad":""),
        (()=>{const all=TEACHERS.length+(typeof OFFICE!=="undefined"?OFFICE.length:0),away=Object.values(STAFF_TODAY||{}).filter(x=>x.state!=="Late").length;return kpi("Staff in today",(all-away)+" of "+all,away?away+" away":"everyone in");})(),
        kpi("Waiting for you",dec.length,dec.length?"decisions to make":"all clear",dec.length?"hi":"")])}
      <div class="dv-g2">
        ${card("Decisions",dec.length?`<div class="dv-list">${dec.slice(0,4).map(a=>`<button type="button" class="dv-li" data-act="apView" data-id="${a.id}"><span class="dv-tag t-${groupOf(a)}">${esc(GROUP_NAME[groupOf(a)])}</span><span class="grow">${esc(a.title)}</span>${amountOf(a)?`<b>${short(amountOf(a))}</b>`:""}</button>`).join("")}</div>
          <button class="dv-more" data-act="goPage" data-go2="dirapprovals">Open all ${dec.length} →</button>`:empty("✓ All clear"),{right:dec.length?`<span class="dv-n">${dec.length}</span>`:""})}
        ${card("Attendance · last school days",V.line(ATT_HISTORY.map(([k,v])=>({k,v})).concat(at.P+at.A+at.L?[{k:"Today",v:Math.round(at.rate*10)/10}]:[]),{fmt:P1,min:attMin(at),max:100,label:"Attendance",vLabel:"Present",kLabel:"Day"}))}
      </div>
      <div class="dv-g2">
        ${card(ex?"Results · "+esc(ex.name):"Results",ex?`<div class="dv-mini">${kpi("Average",P1(avg))}${kpi("Passed",P1(pass))}${kpi("Failed",R.rows.filter(r=>r.fails.length).length,"",R.rows.some(r=>r.fails.length)?"bad":"")}</div>
          ${V.donut(gradeParts(R.rows),{label:"Grades",center:R.rows.length,sub:"students",table:false})}`:empty("No marks yet"),{right:`<button class="dv-link" data-act="goPage" data-go2="dresults">Open →</button>`})}
        ${card("Admissions",V.hbars(FUNNEL.map(([k,v])=>({k,v})),{fmt:x=>x.toLocaleString("en-IN"),label:"Admissions funnel",vLabel:"Families"}),{right:`<button class="dv-link" data-act="goPage" data-go2="dadmit">Open →</button>`})}
      </div>
      <div class="dv-g2">
        ${card("Tasks for the principal",T.length?`<div class="dv-list">${openT.slice(0,4).map(taskLine).join("")||empty("✓ All done")}</div>`:empty("No tasks given"),{right:`<button class="dv-link" data-act="goPage" data-go2="dtasks">${openT.length} open →</button>`})}
      </div></div>`;}};
/* a student who fails any subject counts as failed; the rest by overall grade */
function gradeParts(rows){const okR=rows.filter(r=>!r.fails.length),g=x=>okR.filter(r=>x.includes(r.g)).length;
  return [{k:"A1–A2",v:g(["A1","A2"])},{k:"B1–B2",v:g(["B1","B2"])},{k:"C1–D",v:g(["C1","C2","D","E"])},{k:"Failed",v:rows.length-okR.length,c:BAD}];}

/* ============================ Results ============================ */
const res={name:"Results",icon:"cap",mod:"core",title:"Results",sub:"",
  view(){
    const list=examsWithMarks();if(!list.length)return empty("No marks yet");
    const ex=tab("dvEx",list[list.length-1].id),{E,rows}=results(list.some(e=>e.id===ex)?ex:list[list.length-1].id);
    if(!rows.length)return chips("dvEx",list.map(e=>[e.id,esc(e.name)]),ex)+empty("No marks for this exam yet");
    const avg=sum(rows.map(r=>r.p))/rows.length,fails=rows.filter(r=>r.fails.length),top=rows.slice().sort((a,b)=>b.p-a.p),ok=rows.length-fails.length;
    const byCls=clsList().map(c=>{const r=rows.filter(x=>x.s.cls===c);return r.length?{k:c,v:Math.round(sum(r.map(x=>x.p))/r.length*10)/10,bad:r.some(x=>x.fails.length)&&sum(r.map(x=>x.p))/r.length<50}:null;}).filter(Boolean);
    const subs=[...new Set(rows.flatMap(r=>r.subs))].map(su=>{const v=rows.filter(r=>r.m[su]!=null).map(r=>(+r.m[su]||0)/E.max*100);return {k:su,v:Math.round(sum(v)/v.length*10)/10,n:v.filter(x=>x<33).length};}).sort((a,b)=>b.v-a.v);
    const low=rows.filter(r=>!r.fails.length&&r.p<50).sort((a,b)=>a.p-b.p);
    const t=tab("dvRl","top"),ld=t==="top"?top.slice(0,15):t==="low"?low.slice(0,40):fails.sort((a,b)=>b.fails.length-a.fails.length||a.p-b.p).slice(0,60);
    return `<div class="dv">
      ${chips("dvEx",list.map(e=>[e.id,esc(e.name)+(PUBLISHED&&PUBLISHED[e.id]===false?" · draft":"")]),E.id)}
      ${kpis([kpi("Average",P1(avg),rows.length+" students"),kpi("Passed",P1(ok/rows.length*100),ok+" students"),kpi("Top score",P1(top[0].p),esc(top[0].s.name),"hi"),kpi("Failed",fails.length,fails.length?"in one or more subjects":"none",fails.length?"bad":"")])}
      <div class="dv-g2 wide-l">
        ${card("Class averages",V.bars(byCls,{fmt:P1,short:v=>Math.round(v),label:"Class average",kLabel:"Class",vLabel:"Average",labels:"max"}))}
        ${card("Grades",V.donut(gradeParts(rows),{label:"Grades",center:rows.length,sub:"students"}))}
      </div>
      <div class="dv-g2">
        ${card("Subjects",V.hbars(subs.map(s=>({k:s.k,v:s.v,max:100,txt:P1(s.v),sub:s.n?s.n+" failed":"",bad:s.v<50})),{label:"Subject average",vLabel:"Average"}))}
        ${card("Pass and fail",V.split([{k:"Passed",v:ok},{k:"Failed",v:fails.length,c:BAD}],{label:"Pass and fail",fmt:x=>x})+`
          <div class="dv-mini">${kpi("Distinction (75%+)",rows.filter(r=>r.p>=75).length)}${kpi("Below 50%",low.length)}${kpi("Failed",fails.length,"",fails.length?"bad":"")}</div>`)}
      </div>
      ${card("Students",`${chips("dvRl",[["top","Toppers"],["low",`Low (${low.length})`],["fail",`Failed (${fails.length})`]],"top")}
        ${ld.length?`<div class="dv-rank">${ld.map((r,i)=>`<div class="dv-st${t==="fail"?" bad":""}${t==="top"&&i<3?" medal m"+(i+1):""}">
          <span class="dv-no">${t==="top"?i+1:""}</span><span class="grow"><b>${esc(r.s.name)}</b><small>${esc(r.s.cls)}${t==="fail"?" · "+r.fails.map(esc).join(", "):""}</small></span>
          <span class="dv-gr g-${r.g[0]}">${r.g}</span><b class="dv-pc">${P1(r.p)}</b></div>`).join("")}</div>`:empty(t==="fail"?"✓ Nobody failed":"Nobody here")}`)}
    </div>`;}};

/* ============================ Attendance ============================ */
const att={name:"Attendance",icon:"check",mod:"core",title:"Attendance",sub:"",
  view(){
    const a=attToday(),st=allStaff(),away=Object.entries(typeof STAFF_TODAY!=="undefined"?STAFF_TODAY:{});
    const sAbs=away.filter(([,v])=>v.state!=="Late").length,sLate=away.filter(([,v])=>v.state==="Late").length;
    const low=studs().filter(s=>s.att<75).sort((x,y)=>x.att-y.att);
    const cls=a.byCls.filter(x=>x.p!=null);
    return `<div class="dv">
      ${kpis([kpi("Students present",a.P+a.A+a.L?P1(a.rate):"—",(a.P+a.L)+" of "+(a.P+a.A+a.L),a.rate&&a.rate<90?"bad":""),kpi("Absent",a.A,"students"),kpi("Staff present",st.length?P1((st.length-sAbs)/st.length*100):"—",(st.length-sAbs)+" of "+st.length),kpi("Below 75%",low.length,"students this year",low.length?"bad":"")])}
      <div class="dv-g2">
        ${card("Today",V.donut([{k:"Present",v:a.P},{k:"Late",v:a.L},{k:"Absent",v:a.A,c:BAD},...(a.un?[{k:"Not marked",v:a.un,c:MUTE}]:[])],{label:"Today",center:a.P+a.A+a.L?P1(a.rate):"—",sub:"present"}))}
        ${card("Last school days",V.line(ATT_HISTORY.map(([k,v])=>({k,v})).concat(a.P+a.A+a.L?[{k:"Today",v:Math.round(a.rate*10)/10}]:[]),{fmt:P1,min:attMin(a),max:100,label:"Attendance",kLabel:"Day",vLabel:"Present"}))}
      </div>
      ${card("Classes today",cls.length?V.bars(cls.map(x=>({k:x.c,v:Math.round(x.p*10)/10,bad:x.p<80})),{fmt:P1,short:v=>Math.round(v),label:"Class attendance today",kLabel:"Class",vLabel:"Present",labels:"none"})+
        (a.byCls.some(x=>x.p==null)?`<div class="dv-foot">Not marked: ${a.byCls.filter(x=>x.p==null).map(x=>esc(x.c)).join(", ")}</div>`:""):empty("No class marked yet"))}
      <div class="dv-g2">
        ${card("Staff today",V.split([{k:"Present",v:st.length-sAbs-sLate},{k:"Late",v:sLate},{k:"Away",v:sAbs,c:BAD}],{label:"Staff today"})+
          (away.length?`<div class="dv-list">${away.map(([id,v])=>`<div class="dv-li"><span class="dv-tag t-${v.state==="Late"?"fees":"bad"}">${esc(v.state)}</span><span class="grow">${esc(typeof tname==="function"?tname(id):id)}</span><small>${esc(v.why||"")}</small></div>`).join("")}</div>`:""))}
        ${card("Below 75% this year",low.length?`<div class="dv-rank">${low.slice(0,8).map(s=>`<div class="dv-st bad"><span class="grow"><b>${esc(s.name)}</b><small>${esc(s.cls)}</small></span><b class="dv-pc">${P1(s.att)}</b></div>`).join("")}</div>${low.length>8?`<div class="dv-foot">+${low.length-8} more</div>`:""}`:empty("✓ None"))}
      </div></div>`;}};

/* ============================ Spending ============================ */
const spend={name:"Spending",icon:"money",mod:"core",title:"Spending",sub:"",
  view(){
    const SP=spends(),mo=lastMonths(6),cur=tab("dvMo",mo[5]),M=SP.filter(x=>YM(x.d)===cur);
    const tot=sum(M.map(x=>x.amt)),prevM=mo[mo.indexOf(cur)-1],prev=prevM?sum(SP.filter(x=>YM(x.d)===prevM).map(x=>x.amt)):0;
    const days=new Date(+cur.slice(0,4),+cur.slice(5,7),0).getDate(),lastDay=cur===YM(TODAY())?+TODAY().slice(8,10):days;
    const daily=Array.from({length:lastDay},(_,i)=>{const d=cur+"-"+String(i+1).padStart(2,"0");return {k:String(i+1),v:sum(M.filter(x=>x.d===d).map(x=>x.amt)),tip:(i+1)+" "+MON[+cur.slice(5,7)-1]};});
    const today=sum(SP.filter(x=>x.d===TODAY()).map(x=>x.amt)),big=M.slice().sort((a,b)=>b.amt-a.amt).slice(0,8);
    const kinds=KIND.map(k=>({k,v:sum(M.filter(x=>x.k===k).map(x=>x.amt))}));
    return `<div class="dv">
      ${chips("dvMo",mo.map(m=>[m,monLabel(m)]),mo[5])}
      ${kpis([kpi("This month",short(tot),inr(tot)),kpi("Today",short(today)),kpi("Last month",prevM?short(prev):"—",prev&&tot?(tot>=prev?"▲ ":"▼ ")+Math.abs(Math.round((tot-prev)/prev*100))+"%":"",""),kpi("Daily average",short(lastDay?tot/lastDay:0))])}
      ${card("6 months",V.bars(mo.map(m=>({k:monLabel(m),v:sum(SP.filter(x=>YM(x.d)===m).map(x=>x.amt)),hi:m===cur})),{fmt:inr,short,label:"Spending by month",kLabel:"Month",vLabel:"Spent",labels:"all"}))}
      <div class="dv-g2 wide-l">
        ${card("Day by day · "+monLabel(cur),V.bars(daily.map(d=>({...d,tip:d.tip+" · "+inr(d.v)})),{fmt:inr,short,label:"Spending by day",kLabel:"Day",vLabel:"Spent",labels:"max",h:150}))}
        ${card("Where it went",tot?V.donut(kinds,{fmt:short,label:"Spending by kind",center:short(tot),sub:monLabel(cur)}):empty("Nothing spent"))}
      </div>
      ${card("Biggest payments",big.length?`<div class="dv-list">${big.map(x=>`<div class="dv-li"><span class="dv-tag t-k${KIND.indexOf(x.k)}">${x.k}</span><span class="grow">${esc(x.what)}<small>${esc(x.d.slice(8))} ${MON[+x.d.slice(5,7)-1]}${x.who?" · "+esc(String(x.who).slice(0,60)):""}</small></span><b>${inr(x.amt)}</b></div>`).join("")}</div>`:empty("Nothing spent"))}
    </div>`;}};

/* ============================ Admissions ============================ */
const LV=[["pre","Pre-primary"],["primary","Primary"],["middle","Middle"],["secondary","Secondary"]];
const adm={name:"Admissions",icon:"students",mod:"core",title:"Admissions",sub:"",
  view(){
    const all=studs(),yr=String(TODAY().slice(0,4)),fresh=all.filter(s=>String(s.joined||"").endsWith(yr));
    const v=tab("dvAd","all"),L=v==="new"?fresh:all,cnt=f=>L.filter(f).length;
    const bd=c=>(typeof BOARDS!=="undefined"&&BOARDS[c])||"Matric";
    const enq=typeof ENQUIRIES!=="undefined"?ENQUIRIES:[],apps=typeof APPLICATIONS!=="undefined"?APPLICATIONS:[];
    const seats=SEATS.map(s=>({k:s.grade,v:s.filled,max:s.cap,txt:s.filled+" / "+s.cap,sub:s.filled>=s.cap?"full"+(s.wait?" · "+s.wait+" waiting":""):s.wait?s.wait+" waiting":""}));
    const src={};enq.forEach(e=>{src[e.source||"Other"]=(src[e.source||"Other"]||0)+1;});
    return `<div class="dv">
      ${chips("dvAd",[["all",`All students (${all.length})`],["new",`Joined ${yr} (${fresh.length})`]],"all")}
      ${kpis([kpi("Students",L.length),kpi("Seats filled",P1(sum(SEATS.map(s=>s.filled))/Math.max(1,sum(SEATS.map(s=>s.cap)))*100),sum(SEATS.map(s=>s.filled))+" of "+sum(SEATS.map(s=>s.cap))),kpi("Open enquiries",enq.filter(e=>!/closed|applied/i.test(e.status||"")).length),kpi("Applications",apps.length,"in progress")])}
      <div class="dv-g3">
        ${card("Board",V.donut([{k:"State Board",v:cnt(s=>bd(s.cls)!=="CBSE")},{k:"CBSE",v:cnt(s=>bd(s.cls)==="CBSE")}],{label:"Board",fmt:x=>x}))}
        ${card("Boys and girls",V.donut([{k:"Boys",v:cnt(s=>s.gender==="M")},{k:"Girls",v:cnt(s=>s.gender==="F")}],{label:"Gender",fmt:x=>x}))}
        ${card("How they come",V.donut([{k:"School bus",v:cnt(s=>s.route&&!s.hostel)},{k:"Hostel",v:cnt(s=>s.hostel)},{k:"Own way",v:cnt(s=>!s.route&&!s.hostel)}],{label:"Travel",fmt:x=>x}))}
      </div>
      <div class="dv-g2">
        ${card("By level",V.bars(LV.map(([k,l])=>({k:l,v:cnt(s=>LEVEL(s.cls)===k)})),{label:"Students by level",kLabel:"Level",vLabel:"Students",labels:"all"}))}
        ${card("Quota",V.split([{k:"General",v:cnt(s=>!s.rte)},{k:"RTE",v:cnt(s=>s.rte)}],{label:"Quota"})+`<div class="dv-mini">${kpi("RTE seats",sum(SEATS.map(s=>s.rteFilled))+" / "+sum(SEATS.map(s=>s.rte)))}${kpi("Waiting list",sum(SEATS.map(s=>s.wait)))}</div>`)}
      </div>
      <div class="dv-g2">
        ${card("Seats this year",V.hbars(seats,{label:"Seats",vLabel:"Filled"}))}
        ${card("Enquiry to admission",V.hbars(FUNNEL.map(([k,n])=>({k,v:n})),{fmt:x=>x.toLocaleString("en-IN"),label:"Funnel",vLabel:"Families"})+(Object.keys(src).length?`<div class="dv-foot">Enquiries from: ${Object.entries(src).sort((a,b)=>b[1]-a[1]).map(([k,n])=>esc(k)+" "+n).join(" · ")}</div>`:""))}
      </div>
      ${card("Classes",V.bars(clsList().map(c=>({k:c,v:cnt(s=>s.cls===c)})),{label:"Students by class",kLabel:"Class",vLabel:"Students",labels:"none",h:130}))}
    </div>`;}};

/* ============================ Events ============================ */
/* prize levels in a fixed order, never by count; anything else folds into "Other" */
function lvParts(lv){const ORD=["International","National","State","District","Zone"],have=ORD.filter(k=>lv[k]);
  const top=have.slice(0,have.length>4?3:4),rest=sum(Object.entries(lv).filter(([k])=>!top.includes(k)).map(([,v])=>v));
  return [...top.map(k=>({k,v:lv[k]})),...(rest?[{k:"Other",v:rest,c:MUTE}]:[])];}
function evClasses(e){return e.cls==="all"?CLASSES:Array.isArray(e.cls)?e.cls:[e.cls];}
const evt={name:"Events",icon:"bell",mod:"core",title:"Events",sub:"",
  view(){
    const E=(typeof EVENTS!=="undefined"?EVENTS:[]).map(e=>{const cs=evClasses(e),kids=STUDENTS.filter(s=>cs.includes(s.cls)),c=(typeof CONSENT!=="undefined"&&CONSENT[e.id])||{};
      const yes=kids.filter(s=>c[s.id]===true).length,no=kids.filter(s=>c[s.id]===false).length;return {...e,d:iso(e.date),n:kids.length,yes,no,wait:kids.length-yes-no};}).sort((a,b)=>b.d.localeCompare(a.d));
    const up=E.filter(e=>e.d>=TODAY()),past=E.filter(e=>e.d<TODAY());
    const wins=typeof ACHIEVE!=="undefined"?ACHIEVE:[];
    const lv={};wins.forEach(w=>{lv[w.level||"Other"]=(lv[w.level||"Other"]||0)+1;});
    const mo=lastMonths(6);
    return `<div class="dv">
      ${kpis([kpi("Coming up",up.length),kpi("Held",past.length),kpi("Students taking part",sum(E.map(e=>e.n)).toLocaleString("en-IN")),kpi("Prizes won",wins.length,"","hi")])}
      <div class="dv-g2">
        ${card("Events by month",V.bars(mo.map(m=>({k:monLabel(m),v:E.filter(e=>YM(e.d)===m).length})),{label:"Events by month",kLabel:"Month",vLabel:"Events",labels:"all"}))}
        ${card("Prizes by level",Object.keys(lv).length?V.donut(lvParts(lv),{label:"Prizes",fmt:x=>x}):empty("No prizes yet"))}
      </div>
      ${card("All events",E.length?`<div class="dv-ev">${E.map(e=>`<div class="dv-evr${e.d>=TODAY()?" up":""}"><div class="dv-date"><b>${esc(String(e.date).split(" ")[0])}</b><small>${esc(String(e.date).split(" ")[1]||"")}</small></div>
          <div class="grow"><b>${esc(e.title)}</b><small>${e.cls==="all"?"Whole school":evClasses(e).map(esc).join(", ")} · ${e.n} students</small>
          ${e.consent?V.split([{k:"Yes",v:e.yes},{k:"No",v:e.no,c:BAD},{k:"No reply",v:e.wait,c:MUTE}],{label:"Parent consent"}):""}</div>
          ${e.d>=TODAY()?`<span class="dv-tag t-money">Coming</span>`:""}</div>`).join("")}</div>`:empty("No events"))}
    </div>`;}};

/* ============================ Decisions ============================ */
const decCard=a=>{const mine=typeof canAct==="function"&&canAct(a),v=amountOf(a),g=groupOf(a);
  return `<article class="dv-dc ${g}">
    <div class="dv-dc-h"><span class="dv-tag t-${g}">${esc(APPROVAL_TYPES[a.type]||a.type)}</span><small>${esc(a.raised||"")}</small></div>
    <h4>${esc(a.title)}</h4><p>${typeof apDetail==="function"?apDetail(a)||"":""}</p>
    ${a.back&&a.status!=="done"?`<div class="dv-dc-n">You asked: ${esc(a.back.note)}</div>`:""}
    <div class="dv-dc-f"><span class="dv-by">${esc(typeof nameOf==="function"?nameOf(a.by):a.by)}</span>${v?`<b>${a.type==="feeplan"?(v>=0?"+":"")+inr(v)+"<small>/yr</small>":a.type==="hire"?inr(v)+"<small>/mo</small>":inr(v)}</b>`:""}</div>
    <div class="dv-dc-a">${mine?`<button class="btn primary" data-act="approve" data-id="${a.id}">Approve</button>`:""}<button class="btn" data-act="apView" data-id="${a.id}">${mine?"Details":"View"}</button></div></article>`;};
const decView=function(){
  const W=waiting(),grp=tab("dvDg","all"),list=grp==="all"?W:W.filter(a=>groupOf(a)===grp);
  const done=APPROVALS.filter(a=>a.status==="done"&&a.chain.includes("director")),next=APPROVALS.filter(a=>a.status!=="done"&&a.chain.includes("director")&&a.chain[a.step]!=="director");
  const t=tab("dvDt","wait"),cnt=g=>W.filter(a=>groupOf(a)===g).length;
  const money=sum(W.filter(a=>GROUP[a.type]==="money").map(amountOf));
  const appr=done.filter(a=>a.result==="Approved").length;
  return `<div class="dv">
    ${kpis([kpi("Waiting",W.length,"",W.length?"hi":""),kpi("On the way",next.length),kpi("Decided",done.length,done.length?Math.round(appr/done.length*100)+"% approved":"")])}
    ${W.length?card("",V.split(["people","fees","money","other"].map(g=>({k:GROUP_NAME[g],v:cnt(g),c:GCOL[g]})).filter(x=>x.v),{label:"Waiting by kind"})):""}
    ${chips("dvDt",[["wait",`Waiting (${W.length})`],["next",`On the way (${next.length})`],["done","Decided"]],"wait")}
    ${t==="wait"?`${W.length?chips("dvDg",[["all","All"],...["people","fees","money","other"].filter(cnt).map(g=>[g,GROUP_NAME[g]+" "+cnt(g)])],"all"):""}
      ${list.length?`<div class="dv-dcs">${list.map(decCard).join("")}</div>`:empty("✓ All clear")}`
    :t==="next"?(next.length?`<div class="dv-dcs">${next.map(decCard).join("")}</div>`:empty("Nothing on the way"))
    :(done.length?card("",`<div class="dv-list">${done.slice(0,30).map(a=>`<button type="button" class="dv-li" data-act="apView" data-id="${a.id}"><span class="pill ${a.result==="Approved"?"ok":"bad"}">${esc(a.result)}</span><span class="grow">${esc(a.title)}</span><small>${esc(APPROVAL_TYPES[a.type]||a.type)}</small></button>`).join("")}</div>`):empty("Nothing decided yet"))}
  </div>`;};

/* ============================ Tasks ============================ */
const PRIO={high:"High",normal:"Normal",low:"Low"},STATE={open:"To do",doing:"Doing",done:"Done"};
const fmtDue=d=>d?(+d.slice(8))+" "+MON[+d.slice(5,7)-1]:"";
function taskLine(t){return `<button type="button" class="dv-li" data-act="dtOpen" data-id="${t.id}"><span class="dv-tag t-${t.status==="done"?"money":overdue(t)?"bad":t.prio==="high"?"fees":"people"}">${t.status==="done"?"Done":overdue(t)?"Late":STATE[t.status]}</span><span class="grow">${esc(t.title)}</span>${t.due?`<small>${fmtDue(t.due)}</small>`:""}</button>`;}
const task={name:"Tasks",icon:"tick",mod:"core",title:"Tasks",sub:"",
  view(){
    const T=tasks().slice().sort((a,b)=>(a.status==="done")-(b.status==="done")||(a.due||"9").localeCompare(b.due||"9")),f=tab("dvTk","open");
    const L=f==="all"?T:f==="done"?T.filter(t=>t.status==="done"):T.filter(t=>t.status!=="done");
    const c=k=>T.filter(t=>t.status===k).length,late=T.filter(overdue).length;
    return `<div class="dv">
      ${kpis([kpi("To do",c("open")),kpi("Doing",c("doing")),kpi("Done",c("done")),kpi("Late",late,"",late?"bad":"")])}
      ${ME()?card("New task for the principal",`<form data-form="dtAdd" class="dv-form">
        <div class="field full"><label for="dt-t">Task</label><input id="dt-t" name="title" maxlength="120" required placeholder="What should be done"></div>
        <div class="field full"><label for="dt-d">Details</label><textarea id="dt-d" name="detail" rows="2" maxlength="1500"></textarea></div>
        <div class="field"><label for="dt-due">Due</label><input id="dt-due" type="date" name="due" min="${TODAY()}"></div>
        <div class="field"><label for="dt-p">Priority</label><select id="dt-p" name="prio"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div>
        <div class="field full"><button class="btn primary">Give to principal</button></div></form>`):""}
      ${T.length?V.split([{k:"To do",v:c("open"),c:MUTE},{k:"Doing",v:c("doing"),c:"var(--vz2)"},{k:"Done",v:c("done")}],{label:"Tasks"}):""}
      ${chips("dvTk",[["open","Open"],["done","Done"],["all","All"]],"open")}
      ${L.length?`<div class="dv-tks">${L.map(taskCard).join("")}</div>`:empty(f==="open"?"✓ Nothing open":"Nothing here")}
    </div>`;}};
function taskCard(t){
  const notes=t.notes||[];
  return `<article class="dv-tk${t.status==="done"?" done":""}${overdue(t)?" late":""}" id="tk-${t.id}">
    <div class="dv-tk-h"><span class="dv-tag t-${t.prio==="high"?"fees":t.prio==="low"?"other":"people"}">${PRIO[t.prio]}</span>${t.due?`<small class="${overdue(t)?"bad":""}">Due ${fmtDue(t.due)}</small>`:""}<span class="grow"></span><span class="dv-state s-${t.status}">${STATE[t.status]}</span></div>
    <h4>${esc(t.title)}</h4>${t.detail?`<p>${esc(t.detail)}</p>`:""}
    ${notes.length?`<ul class="dv-notes">${notes.map(n=>`<li><b>${n.by==="director"?"Director":"Principal"}</b> ${esc(n.text)}<small>${esc(n.at||"")}</small></li>`).join("")}</ul>`:""}
    <div class="dv-tk-a">
      ${PR()&&t.status!=="done"?`${t.status==="open"?`<button class="btn" data-act="dtState" data-id="${t.id}" data-s="doing">Start</button>`:""}<button class="btn primary" data-act="dtState" data-id="${t.id}" data-s="done">Mark done</button>`:""}
      ${PR()&&t.status==="done"?`<button class="btn" data-act="dtState" data-id="${t.id}" data-s="doing">Reopen</button>`:""}
      ${ME()&&t.status==="done"?`<button class="btn" data-act="dtReopen" data-id="${t.id}">Reopen</button>`:""}
      ${ME()&&t.status!=="done"?`<button class="btn" data-act="dtClose" data-id="${t.id}">Close</button>`:""}
      ${ME()||PR()?`<button class="btn" data-act="dtNote" data-id="${t.id}">Note</button>`:""}
      ${ME()?`<button class="btn ghost" data-act="dtDel" data-id="${t.id}" aria-label="Remove task">Remove</button>`:""}
    </div></article>`;}
const tFind=id=>tasks().find(t=>t.id===id);
const stamp2=()=>{const d=new Date();return d.getDate()+" "+MON[d.getMonth()]+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};
FORM.dtAdd=d=>{if(!ME())return;const title=String(d.title||"").trim();if(!title){toast("Write the task");return;}
  const n=Math.max(0,...tasks().map(t=>+String(t.id).split("-")[1]||0))+1;
  DIR_TASKS.unshift({id:"DT-"+n,title:title.slice(0,120),detail:String(d.detail||"").trim().slice(0,1500),due:/^\d{4}-\d{2}-\d{2}$/.test(d.due||"")?d.due:"",prio:PRIO[d.prio]?d.prio:"normal",status:"open",by:"director",at:stamp2(),notes:[]});
  audit("Director gave the principal a task: "+title,"Staff only");toast("Given to the principal");save();};
ACT.dtState=d=>{const t=tFind(d.id);if(!t||!PR()||!STATE[d.s])return;t.status=d.s;audit(`Principal set task ${t.id} to ${STATE[d.s]}`,"Staff only");toast(STATE[d.s]);save();};
ACT.dtClose=d=>{const t=tFind(d.id);if(!t||!ME())return;t.status="done";toast("Closed");save();};
ACT.dtReopen=d=>{const t=tFind(d.id);if(!t||!ME())return;t.status="open";toast("Reopened");save();};
ACT.dtDel=d=>{const i=tasks().findIndex(t=>t.id===d.id);if(i<0||!ME())return;
  openModal(()=>modalFrame("Remove this task?",`<p>${esc(DIR_TASKS[i].title)}</p><div class="row"><button class="btn danger" data-act="dtDelYes" data-id="${d.id}">Remove</button><button class="btn" data-act="closeModal">Keep</button></div>`));};
ACT.dtDelYes=d=>{const i=tasks().findIndex(t=>t.id===d.id);if(i<0||!ME())return;DIR_TASKS.splice(i,1);closeModal();toast("Removed");save();};
ACT.dtNote=d=>{const t=tFind(d.id);if(!t||!(ME()||PR()))return;
  openModal(()=>modalFrame("Note",`<p class="sub">${esc(t.title)}</p><form data-form="dtNoteGo" class="formgrid"><input type="hidden" name="id" value="${t.id}"><div class="field full"><label for="dt-n">Note</label><textarea id="dt-n" name="text" rows="3" maxlength="500" required></textarea></div><div class="field full"><button class="btn primary">Add note</button></div></form>`));};
FORM.dtNoteGo=d=>{const t=tFind(d.id),x=String(d.text||"").trim();if(!t||!x||!(ME()||PR()))return;
  (t.notes=t.notes||[]).push({by:ME()?"director":"principal",text:x.slice(0,500),at:stamp2()});closeModal();toast("Note added");save();};
ACT.dtOpen=d=>{S.page="dtasks";S.ui.dvTk="all";render();setTimeout(()=>{const el=document.getElementById("tk-"+d.id);if(el){el.scrollIntoView({block:"center"});el.classList.add("flash");}},60);};
["dtAdd","dtNoteGo"].forEach(f=>DIR_FORMS.add(f));
["dtClose","dtReopen","dtDel","dtDelYes","dtNote","dtOpen"].forEach(a=>READ_ACTS.add(a));

/* ============================ History: activity chart on top ============================ */
if(PAGES.history){const oldH=PAGES.history.view;PAGES.history.view=function(){const h=oldH.apply(this,arguments);
  if(typeof HIST==="undefined"||!HIST.loaded||!HIST.rows.length)return h;
  const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-i);days.push(d);}
  const key=ms=>{const d=new Date(ms);return d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();};
  const by={};HIST.rows.forEach(r=>{const k=key(r.at);by[k]=(by[k]||0)+1;});
  const roles={};HIST.rows.filter(r=>r.kind==="change").forEach(r=>{const k=r.role||"Other";roles[k]=(roles[k]||0)+1;});
  const top=Object.entries(roles).sort((a,b)=>b[1]-a[1]);
  const chart=`<div class="dv-g2 wide-l dv-hist">${card("Activity · 14 days",V.bars(days.map(d=>({k:String(d.getDate()),v:by[key(d.getTime())]||0,tip:d.getDate()+" "+MON[d.getMonth()]+" · "+(by[key(d.getTime())]||0)+" actions"})),{label:"Actions by day",kLabel:"Day",vLabel:"Actions",labels:"max",h:130,table:false}))}
    ${card("Changes by role",top.length?V.hbars(top.slice(0,6).map(([k,v])=>({k,v})),{label:"Changes by role",vLabel:"Changes",table:false}):empty("No changes"))}</div>`;
  return h.replace('<div class="dirm">','<div class="dirm">'+chart);};}

/* ============================ bills over ₹10,000 ============================ */
Object.assign(APPROVAL_TYPES,{bill:"Bill"});
GROUP.bill="money";
{const oldD=apDetail;apDetail=function(a){if(a.type==="bill"){const d=a.data||{};return esc(d.what||"")+(d.note?" · "+esc(d.note):"");}return oldD(a);};}
{const oldF=apFacts;apFacts=function(a){if(a.type!=="bill")return oldF(a);const d=a.data||{},L=(d.kind==="TBILLS"?TBILLS:SBILLS)||[],b=L.find(x=>x.id===d.id)||{};
  const rows=[["Bill",esc(d.id)],["For",esc(d.what||"")],["Amount",inr(+d.amount||0)],["Raised by",esc(typeof nameOf==="function"?nameOf(a.by):a.by)],...(b.date?[["Bill date",esc(b.date)]]:[]),...(d.note?[["Note",esc(d.note)]]:[])];
  return `<div class="rows">${rows.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join("")}</div>`;};}
const LIMIT=10000;
const billWait=id=>APPROVALS.find(x=>x.type==="bill"&&x.status!=="done"&&(x.data||{}).id===id);
[["trBillPay","TBILLS"],["sbPay","SBILLS"]].forEach(([act,kind])=>{const old=ACT[act];if(!old)return;ACT[act]=function(d){
  const L=kind==="TBILLS"?TBILLS:SBILLS,b=L.find(x=>x.id===d.id);
  if(b&&b.status==="pending"&&+b.amount>LIMIT&&!b.dirOk){
    if(billWait(b.id)){toast("With the director. Pay after approval.");return;}
    const what=kind==="TBILLS"?`${b.type||"Transport"} · ${b.bus}`:`Sports items · ${b.vendor||""}`;
    newApproval("bill",`Bill ${b.id} · ${what} · ${inr(+b.amount)}`,["director"],"2 working days",{kind,id:b.id,amount:+b.amount,what,note:String(b.note||"").slice(0,300)});
    toast("Over "+inr(LIMIT)+" · sent to the director");save();return;}
  return old.apply(this,arguments);};});


/* ============================ Transport (director and principal): papers first ============================ */
const PAPERS=[["fc","Fitness (FC)"],["ins","Insurance"],["tax","Road tax"],["permit","Permit"],["lic","Driver licence"]];
const dLeft=d=>{if(!d)return null;const n=typeof daysFrom==="function"?daysFrom(d):null;return n==null||isNaN(n)?null:n;};
const bucket=n=>n==null?"none":n<0?"exp":n<=30?"soon":n<=90?"next":"ok";
const regOf=r=>String(r.bus||"").split("·")[1]?String(r.bus).split("·")[1].trim():String(r.bus||r.id);
const busNo=r=>String(r.bus||r.id).split("·")[0].trim();
function busPapers(){
  return ROUTES.map(r=>{const bp=(typeof BUS_PAPERS!=="undefined"&&BUS_PAPERS.find(x=>x.id===r.id))||{},rp=r.papers||{};
    const drv=(typeof WORKERS!=="undefined"?WORKERS:[]).find(w=>w.id===r.driverId);
    const dates={fc:bp.fc||rp.fitness,ins:bp.ins||rp.insurance,tax:bp.tax,permit:rp.permit||bp.permit,lic:(drv&&drv.licTill)||rp.licence||bp.licence};
    return {r,items:PAPERS.map(([k,l])=>{const n=dLeft(dates[k]);return {k,l,date:dates[k]||"",n,b:bucket(n),who:k==="lic"?r.driver:""};})};});
}
const leftTxt=n=>n<0?[-n,-n===1?"day overdue":"days overdue"]:n===0?["0","due today"]:[n,n===1?"day left":"days left"];
const trView=function(){
  const t=tab("trtab","papers");
  const all=busPapers(),flat=all.flatMap(x=>x.items.map(i=>({...i,r:x.r}))).filter(i=>i.n!=null);
  const exp=flat.filter(i=>i.b==="exp"),soon=flat.filter(i=>i.b==="soon"),next=flat.filter(i=>i.b==="next");
  const now=[...exp,...soon].sort((a,b)=>a.n-b.n),clear=all.filter(x=>x.items.every(i=>i.b==="ok"||i.b==="none")).length;
  const kids=r=>STUDENTS.filter(s=>s.route===r.id).length;
  const tabsH=chips("trtab",[["papers",`Papers due${now.length?" · "+now.length:""}`],["list",`Buses · ${ROUTES.length}`],["live","Tracking 🔒"]],"papers");
  if(t==="live"){S.ui.trtab="live";const h=trOld.call(this);return tabsH+h.replace(/<div class="subtabs"[\s\S]*?<\/div>/,"");}
  if(t==="list"){
    return `<div class="dv">${tabsH}
      ${kpis([kpi("Buses",ROUTES.length),kpi("Students on buses",STUDENTS.filter(s=>s.route).length.toLocaleString("en-IN")),kpi("Stops",sum(ROUTES.map(r=>(r.stops||[]).length))),kpi("Papers to renew",now.length,"",now.length?"bad":"")])}
      <div class="tp-buses">${all.map(({r,items})=>{const due=items.filter(i=>i.b==="exp"||i.b==="soon");return `<article class="tp-bus">
        <header><div><b>${esc(regOf(r))}</b><small>${esc(busNo(r))}</small></div><span class="tp-route">${esc(r.id)}</span></header>
        <div class="tp-crew"><div><small>Driver</small><b>${esc(r.driver||"—")}</b></div><div><small>Attendant</small><b>${esc(r.attendant||"—")}</b></div><div><small>Students</small><b>${kids(r)}</b></div></div>
        <ol class="tp-stops">${(r.stops||[]).map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
        <footer>${r.phone?`<a class="tp-call" href="tel:${esc(String(r.phone).replace(/\s/g,""))}">📞 ${esc(r.phone)}</a>`:"<span></span>"}
          ${due.length?`<button type="button" class="tp-due bad" data-ui="trtab:papers">${due.length} paper${due.length>1?"s":""} due</button>`:`<span class="tp-due ok">Papers OK</span>`}</footer></article>`;}).join("")}</div></div>`;}
  return `<div class="dv">${tabsH}
    ${kpis([kpi("Expired",exp.length,exp.length?"renew today":"none",exp.length?"bad":""),kpi("Due in 30 days",soon.length,"",soon.length?"hi":""),kpi("Due in 31–90 days",next.length),kpi("Buses all clear",clear+" / "+ROUTES.length)])}
    ${now.length?`<section class="tp-now"><h3>Renew now</h3><div class="tp-cards">${now.map(i=>{const [big,lab]=leftTxt(i.n);return `<article class="tp-card ${i.b}">
        <div class="tp-big"><b>${big}</b><small>${lab}</small></div>
        <div class="tp-what"><span class="tp-paper">${esc(i.l)}</span><b>${esc(regOf(i.r))}</b><small>${esc(busNo(i.r))} · ${esc(i.r.id)}${i.who?" · "+esc(i.who):""}</small><small class="tp-date">${i.n<0?"Expired":"Expires"} ${esc(i.date)}</small></div></article>`;}).join("")}</div></section>`
      :`<div class="tp-clear">✓ Every paper is valid for the next 30 days</div>`}
    ${next.length?card("Coming up · 31–90 days",V.hbars(next.sort((a,b)=>a.n-b.n).map(i=>({k:i.l,sub:busNo(i.r)+" · "+i.date,v:i.n,max:90,txt:i.n+" days"})),{label:"Days left",vLabel:"Days left",kLabel:"Paper"})):""}
    ${card("Every bus",`<div class="tp-grid"><div class="tp-row tp-head"><span>Bus</span>${PAPERS.map(([,l])=>`<span>${l}</span>`).join("")}</div>
      ${all.map(({r,items})=>`<div class="tp-row"><span class="tp-b"><b>${esc(busNo(r))}</b><small>${esc(regOf(r))}</small></span>${items.map(i=>`<span class="tp-cell ${i.b}" data-l="${esc(i.l)}"><i></i>${i.date?esc(i.date):"—"}${i.n!=null&&i.b!=="ok"?`<small>${i.n<0?-i.n+" days over":i.n+" days"}</small>`:""}</span>`).join("")}</div>`).join("")}</div>
      <div class="tp-key"><span class="exp"><i></i>Expired</span><span class="soon"><i></i>30 days</span><span class="next"><i></i>90 days</span><span class="ok"><i></i>Valid</span></div>`)}
  </div>`;};
const trOld=PAGES.transport&&PAGES.transport.view;
if(PAGES.transport){PAGES.transport.view=function(){return (ME()||PR())?trView.call(this):trOld.call(this);};PAGES.transport.sub="";}
/* ============================ pages and menus ============================ */
const dashOld=PAGES.dirdash;
PAGES.dirdash=Object.assign({},dashOld||{},dash);
PAGES.dresults=res;PAGES.dattend=att;PAGES.dspend=spend;PAGES.dadmit=adm;PAGES.devents=evt;PAGES.dtasks=task;
if(PAGES.dirapprovals){PAGES.dirapprovals.title="Decisions";PAGES.dirapprovals.sub="";PAGES.dirapprovals.view=decView;}
if(PAGES.history){PAGES.history.sub="";}
const has=id=>!!PAGES[id];
MENUS.director=[
  ["Home",["dirdash","dirapprovals","dtasks"]],
  ["Insights",["dresults","dattend","dspend","dadmit","devents"]],
  ["School",["fees","accsal","staff"].filter(has)],
  ["Safety",["transport","hsum","glog","health"].filter(has)],
  ["Records",["history","reports","circulars"].filter(has)]];
if(MENUS.principal&&!MENUS.principal.some(([,ids])=>ids.includes("dtasks")))MENUS.principal[0][1].splice(1,0,"dtasks");
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{dirdash:"Home",dirapprovals:"Decisions",dtasks:"Tasks",dresults:"Results",dattend:"Attendance",dspend:"Spending",dadmit:"Admissions",devents:"Events"});
})();

/* ============================ Profile → Change password (was not connected) ============================ */
(function(){
ACT.pwOpen=()=>openModal(()=>modalFrame("Change password",`<form data-form="pwSave" class="formgrid" autocomplete="off">
  <div class="field full"><label for="pw-c">Current password</label><input id="pw-c" name="current" type="password" autocomplete="current-password" required></div>
  <div class="field full"><label for="pw-n">New password</label><input id="pw-n" name="next" type="password" autocomplete="new-password" minlength="8" required><small class="sub">At least 8 characters</small></div>
  <div class="field full"><label for="pw-r">New password again</label><input id="pw-r" name="again" type="password" autocomplete="new-password" minlength="8" required></div>
  <div class="field full"><button class="btn primary">Change password</button></div></form>`));
FORM.pwSave=async d=>{const n=String(d.next||"");
  if(n.length<8){toast("Use at least 8 characters");return;}
  if(n!==String(d.again||"")){toast("The two new passwords are not the same");return;}
  try{await apiCall("POST","/api/password",{current:String(d.current||""),next:n});closeModal();toast("Password changed");}
  catch(e){toast(e.message||"Couldn't change the password");}};
DIR_FORMS.add("pwSave");

/* Profile → Change username (a chosen login name instead of the ID; once set, only the name works) */
ACT.unameOpen=()=>openModal(()=>modalFrame("Change username",`<form data-form="unameSave" class="formgrid" autocomplete="off">
  <p class="sub full" style="grid-column:1/-1">${S.loginName?`You log in as <b>${esc(S.loginName)}</b>.`:`You log in with your ID <b>${esc((S.user&&(S.user.id))||S.role)}</b>.`} Pick a name to log in with from now on. Your old ID will no longer work, so remember it.</p>
  <div class="field full"><label for="un-n">New username</label><input id="un-n" name="name" type="text" autocomplete="off" minlength="3" maxlength="40" required><small class="sub">3–40 letters, numbers, dot, underscore or hyphen. No spaces.</small></div>
  <div class="field full"><button class="btn primary">Save username</button></div></form>`));
FORM.unameSave=async d=>{const n=String(d.name||"").trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/.test(n)){toast("Use 3–40 letters, numbers, dot, underscore or hyphen");return;}
  try{const r=await apiCall("POST","/api/username",{name:n});S.loginName=r.name;closeModal();render(true);toast("Done · from now on, log in as "+r.name);}
  catch(e){toast(e.message||"Couldn't change the username");}};
DIR_FORMS.add("unameSave");
})();
