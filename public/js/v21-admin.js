"use strict";
/* =====================================================================
   Version 2.1 screens for the director, principal and office:
   board switch, director dashboard, fees (terms and arrears), transport
   accounts, mess, transport, exam results, observation, other works,
   question papers inbox, circulars, duties, boards and email settings.
   ===================================================================== */

/* ---------- Matric / CBSE switch ---------- */
const inB=c=>S.board==="both"||boardOf(c)===S.board;
const bClasses=()=>CLASSES.filter(inB);
const bStudents=()=>STUDENTS.filter(s=>inB(s.cls));
const boardLabel=()=>S.board==="both"?"State board and CBSE":S.board==="Matric"?"State board":S.board;
function boardSwitch(){
  const n=b=>STUDENTS.filter(s=>b==="both"||boardOf(s.cls)===b).length;
  return `<div class="row c board-sw"><span class="flabel">Board</span><div class="seg" role="group" aria-label="Board">${[["both","Both"],["Matric","Matric"],["CBSE","CBSE"]].map(([k,t])=>`<button data-act="boardSet" data-b="${k}" aria-pressed="${S.board===k}">${t} <small>${n(k)}</small></button>`).join("")}</div></div>`;
}
ACT.boardSet=d=>{S.board=d.b;render(true);};
const fnAn=list=>{
  const one=ses=>{let p=0,t=0;list.forEach(s=>{const r=regOf(ses)[s.cls];if(!r||!r.marked)return;t++;if(r.marks[s.id]!=="A")p++;});return{p,t,pc:pct(p,t)};};
  return{FN:one("FN"),AN:one("AN")};
};
const obsAvg=o=>o.scores?avgOf(Object.values(o.scores)):0;
const nameOf=id=>id==="director"?"Director":(stf(id)||{}).n||id;

/* ---------- director dashboard ---------- */
PAGES.dirdash={name:"Dashboard",icon:"home",mod:"core",title:"Good morning, Director",sub:()=>`${TODAY.long} · ${TODAY.term} · view only`,
  view(){
    const st=bStudents(),a=fnAn(st);
    const term=id=>{const b=sum(st.map(s=>termBill(s,id))),c=sum(st.map(s=>termPaid(s,id)));return{b,c,p:pct(c,b)};};
    const t1=term("T1"),t2=term("T2"),t3=term("T3"),arr=sum(st.map(arrearsTotal));
    const obs=OBSERVATIONS.filter(o=>o.status==="submitted"),oa=avgOf(obs.map(obsAvg));
    const papersDue=BUS_PAPERS.filter(p=>["fc","ins","tax"].some(k=>daysFrom(p[k])<=45)).length;
    const mt=messToday(),monthV=sum(VOUCHERS.filter(v=>v.date.startsWith("2026-11")).map(v=>v.amount));
    const away=Object.keys(STAFF_TODAY).length;
    return `${boardSwitch()}
      <div class="grid g4">
        ${stat("Students",st.length,boardLabel()+" · "+bClasses().length+" classes")}
        ${stat("Present FN",a.FN.pc+"%",a.FN.p+" of "+a.FN.t+" in marked classes",{bar:a.FN.pc})}
        ${stat("Present AN",a.AN.t?a.AN.pc+"%":"—",a.AN.t?a.AN.p+" of "+a.AN.t:"AN registers not marked yet",{bar:a.AN.t?a.AN.pc:null})}
        ${stat("Observation average",oa?oa+" / 5":"—",obs.length+" observations this year",{tone:"teal"})}
        ${stat("Term 1 fees",t1.p+"%",inr(t1.c)+" of "+inr(t1.b),{bar:t1.p})}
        ${stat("Term 2 fees",t2.p+"%",inr(t2.c)+" of "+inr(t2.b),{bar:t2.p})}
        ${stat("Term 3 fees",t3.p+"%",inr(t3.c)+" of "+inr(t3.b)+" · due 10 Dec",{bar:t3.p})}
        ${stat("Arrears",lakh(arr),st.filter(s=>arrearsTotal(s)).length+" students, earlier terms and last year",{tone:"red"})}
      </div>
      <div class="grid g3">
        ${block("Accounts summary",card(`<div class="rows">
          <div><span>Fees collected this year</span><b>${lakh(t1.c+t2.c+t3.c)}</b></div>
          <div><span>Transport vouchers, November</span><b>${inr(monthV)}</b></div>
          <div><span>Mess today: allotted / spent</span><b>${inr(mt.allotted)} / ${inr(mt.spent)}</b></div>
          <div><span>Mess balance carried forward</span><b>${inr(mt.balance)}</b></div></div>`))}
        ${block("Transport snapshot",card(`<div class="rows">
          <div><span>Buses</span><b>${ROUTES.length}</b></div>
          <div><span>On route or delayed</span><b>${ROUTES.filter(r=>r.eta).length}</b></div>
          <div><span>Papers due in 45 days or expired</span><b style="color:${papersDue?"var(--red)":"inherit"}">${papersDue}</b></div>
          <div><span>Students using buses</span><b>${st.filter(s=>s.route).length}</b></div></div>`))}
        ${block("Faculty summary",card(`<div class="rows">
          <div><span>Faculty</span><b>${TEACHERS.length}</b></div>
          <div><span>Away or late today</span><b>${away}</b></div>
          <div><span>Class in-charges</span><b>${TEACHERS.filter(t=>t.ct).length}</b></div>
          <div><span>Other works open</span><b>${OTHER_WORKS.filter(w=>w.status!=="closed").length}</b></div></div>`))}
      </div>
      ${block("Pass percentage by class · half-yearly",hbars(bClasses().filter(c=>!c.startsWith("UKG")).map(c=>{const l=STUDENTS.filter(s=>s.cls===c),p=pct(l.filter(s=>examPct(s,"HY")>=33).length,l.length);return{label:cl(c)+" · "+boardOf(c),value:p,show:p+"%",tone:p>=95?"green":p>=85?"amber":"red"};})),boardLabel())}
      ${note("Highest authority","You see every screen of the school. Records are changed by the school's own staff; big decisions come to you in Approvals, and everything done is in History.","blue")}`;
  }};

/* ---------- principal dashboard: board switch and version 2.1 inbox ---------- */
{
  const old=PAGES.dash.view;
  PAGES.dash.view=function(){
    if(S.role!=="principal")return old.call(this);
    const st=bStudents(),a=fnAn(st);
    const qp=0/* v59: papers go to HR, nothing to approve */,ett=EXAM_TT.filter(t=>t.status==="sent").length,
      wh=WORK_HANDOVERS.filter(w=>w.status==="pending").length,ow=OTHER_WORKS.filter(w=>w.status==="submitted").length;
    const items=[[qp,"Question papers to review","qpapers"],[ett,"Exam timetable to approve","exams","extab:ett"],[wh,"Work handover to approve","approvals"],[ow,"Other-work reports to check","otherworks"]].filter(x=>x[0]);
    return `${boardSwitch()}
      <div class="grid g4">${stat("Students",st.length,boardLabel())}${stat("Present FN",a.FN.pc+"%",a.FN.p+" of "+a.FN.t,{bar:a.FN.pc})}${stat("Present AN",a.AN.t?a.AN.pc+"%":"—",a.AN.t?a.AN.p+" of "+a.AN.t:"not marked yet",{bar:a.AN.t?a.AN.pc:null})}${stat("Arrears",lakh(sum(st.map(arrearsTotal))),"earlier terms and last year",{tone:"red"})}</div>
      ${items.length?block("Waiting for you",card(`<div class="list">${items.map(([n,t,go,ui])=>`<div><span class="dot"></span><div class="grow"><b>${n}</b> · ${t}</div><button class="btn sm" data-act="goPage" data-go2="${go}"${ui?` data-ui2="${ui}"`:""}>Open</button></div>`).join("")}</div>`)):""}
      ${old.call(this)}`;
  };
}
ACT.goPage=d=>{if(d.ui2){const i=d.ui2.indexOf(":");S.ui[d.ui2.slice(0,i)]=d.ui2.slice(i+1);}S.page=d.go2;render();};

/* ---------- fees: overview, Term 1/2/3, arrears, structure ---------- */
{
  const old=PAGES.fees.view;
  const stripTabs=h=>h.replace(/^<div class="subtabs"[\s\S]*?<\/div>/,"");
  PAGES.fees.sub="Terms, arrears, receipts and concessions. Switch between Matric and CBSE.";
  PAGES.fees.view=function(){
    const t=tab("ftab","overview"),st=bStudents();
    const tabs=subtabs("ftab",[["overview","Overview"],["T1","Term 1"],["T2","Term 2"],["T3","Term 3"],["arrears","Arrears"],["structure","Fee structure"],["conc","Concessions"],["accounts","Daily accounts"]]);
    let body="";
    if(t==="overview"){
      const pay=PAYMENTS.filter(p=>{const s=sById(p.sid);return s&&inB(s.cls);});
      const byMode=MODES.map(m=>[m,sum(pay.filter(p=>p.mode===m).map(p=>p.amount))]),tot=sum(byMode.map(x=>x[1]));
      const brd=["Matric","CBSE"].map(b=>{const l=STUDENTS.filter(s=>boardOf(s.cls)===b),bl=sum(l.map(s=>feeOf(s).total)),pd=sum(l.map(s=>feeOf(s).paid));return{b,n:l.length,bl,pd,arr:sum(l.map(arrearsTotal))};});
      body=`<div class="grid split">
        ${block("By term · "+boardLabel(),table(["Term","Due date","#Billed","#Collected","#Balance",""],TERMS.map(x=>{const b=sum(st.map(s=>termBill(s,x.id))),r=sum(st.map(s=>termPaid(s,x.id))),p=pct(r,b);
          return `<tr><td><b>${x.name}</b></td><td>${x.due}</td><td class="num">${inr(b)}</td><td class="num">${inr(r)}</td><td class="num">${inr(b-r)}</td><td style="min-width:120px"><div class="meter t-${p>95?"green":p>50?"amber":"red"}"><i style="width:${p}%"></i></div><span class="sub">${p}%</span></td></tr>`;}),620))}
        ${block("By mode",card(hbars(byMode.map(([m,v],i)=>({label:m,value:pct(v,tot),show:inr(v),tone:["green","blue","purple","amber"][i]})))))}</div>
        ${block("By board",table(["Board","#Students","#Billed this year","#Collected","#Arrears"],brd.map(x=>`<tr><td><b>${x.b}</b></td><td class="num">${x.n}</td><td class="num">${inr(x.bl)}</td><td class="num">${inr(x.pd)}</td><td class="num" style="color:var(--red)">${inr(x.arr)}</td></tr>`),620))}`;
    }
    if(/^T[123]$/.test(t)){
      const T=TERMS.find(x=>x.id===t);
      const rows=bClasses().map(c=>{const l=STUDENTS.filter(s=>s.cls===c),b=sum(l.map(s=>termBill(s,t))),r=sum(l.map(s=>termPaid(s,t)));return{c,b,r,n:l.filter(s=>termBill(s,t)>termPaid(s,t)).length};});
      const pays=PAYMENTS.filter(p=>p.term===t&&inB((sById(p.sid)||{}).cls||"")).slice().reverse();
      body=`<div class="grid g3">${stat("Billed",inr(sum(rows.map(x=>x.b))),T.window+" · due "+T.due)}${stat("Collected",inr(sum(rows.map(x=>x.r))),pays.length+" receipts",{bar:pct(sum(rows.map(x=>x.r)),sum(rows.map(x=>x.b)))})}${stat("Balance",inr(sum(rows.map(x=>x.b-x.r))),sum(rows.map(x=>x.n))+" students",{tone:T.past?"red":"amber"})}</div>
        ${block(T.name+" by class",table(["Class","Board","#Billed","#Collected","#Balance","#Students with balance"],rows.map(x=>`<tr><td><b>${cl(x.c)}</b></td><td>${boardOf(x.c)}</td><td class="num">${inr(x.b)}</td><td class="num">${inr(x.r)}</td><td class="num"${x.b-x.r?' style="color:var(--red)"':""}>${inr(x.b-x.r)}</td><td class="num">${x.n}</td></tr>`),720))}
        ${S.role!=="director"?block("Counter collection",collectForm(t)):""}
        ${block("Receipts · "+T.name,table(["Receipt","Date","Student","Class","Mode","#Amount"],pays.slice(0,30).map(p=>{const s=sById(p.sid)||{};return `<tr><td class="mono"><a href="#" data-act="receipt" data-rc="${p.rc}">${p.rc}</a></td><td>${p.date}</td><td>${esc(s.name)}</td><td>${s.cls}</td><td class="sub">${p.mode}</td><td class="num">${inr(p.amount)}</td></tr>`;}),720),pays.length>30?"latest 30 of "+pays.length:"")}`;
    }
    if(t==="arrears"){
      const view=tab("arv","student");
      const list=st.map(s=>({s,a:arrearsOf(s)})).filter(x=>x.a.length);
      const rowsS=list.flatMap(({s,a})=>a.map(x=>({s,x}))).sort((p,q)=>q.x.days-p.x.days);
      const fams=[...new Set(list.map(x=>x.s.fam))].map(f=>{const k=famOf(f);return{f,k,amt:sum(k.map(arrearsTotal)),days:Math.max(...k.flatMap(c=>arrearsOf(c).map(x=>x.days)),0)};}).filter(x=>x.amt).sort((a,b)=>b.amt-a.amt);
      const ro=S.role==="director";
      body=`<div class="grid g3">${stat("Arrears",inr(sum(list.map(x=>arrearsTotal(x.s)))),boardLabel(),{tone:"red"})}${stat("Students",list.length,fams.length+" families")}${stat("From last year",inr(sum(st.map(prevDue))),"2025-26 balances")}</div>
        <div class="row">${selectUI("arv","Show",[["student","Per student"],["family","Per family"]],"student")}</div>
        ${view==="student"?table(["Student","Class","For","Due date","#Days overdue","#Amount","Last reminder",""],rowsS.map(({s,x})=>{const lr=FEE_REMIND_LOG.find(r=>r.sid===s.id);return `<tr><td><b>${esc(s.name)}</b><div class="sub mono">${s.id}</div></td><td>${s.cls}</td><td>${x.name}</td><td>${x.due}</td><td class="num" style="color:${x.days>90?"var(--red)":"inherit"}">${x.days}</td><td class="num">${inr(x.amount)}</td><td class="sub">${lr?esc(lr.at):"—"}</td>
            <td>${ro?"":`<button class="btn sm primary" data-act="arrCollect" data-sid="${s.id}" data-term="${x.term}" data-amt="${x.amount}">Collect</button> <button class="btn sm" data-act="arrRemind" data-sid="${s.id}">Remind</button>`}</td></tr>`;}),980)
          :table(["Family","Children","#Arrears","#Oldest, days",""],fams.map(x=>`<tr><td><b>${esc(x.k[0].father)}</b><div class="sub mono">${x.k[0].phone}</div></td><td>${x.k.map(c=>esc(c.first)+" ("+c.cls+")").join(", ")}</td><td class="num" style="color:var(--red)">${inr(x.amt)}</td><td class="num">${x.days}</td><td>${ro?"":`<button class="btn sm" data-act="arrRemind" data-fam="${x.f}">Remind</button>`}</td></tr>`),720)}
        <p class="sub">Arrears are Term 1 and Term 2 balances of this year and unpaid balances from 2025-26. Class in-charges can also remind their own class.</p>`;
    }
    if(t==="structure"){
      body=`${table(["Level","Classes","Board","#Tuition / term","#Transport / term","#Books (Term 1)","#Activity (Term 1)","#Year, without bus"],Object.entries(FEE_STRUCT).flatMap(([lv,f])=>["Matric","CBSE"].map(b=>{const cs=CLASSES.filter(c=>LEVEL(c)===lv&&boardOf(c)===b);if(!cs.length)return "";const tu=f.tuition+BOARD_FEE[b];
          return `<tr><td><b>${lv[0].toUpperCase()+lv.slice(1)}</b></td><td class="sub">${cs.join(", ")}</td><td>${b}</td><td class="num">${inr(tu)}</td><td class="num">${inr(TRANSPORT_TERM)}</td><td class="num">${inr(f.books)}</td><td class="num">${inr(f.activity)}</td><td class="num">${inr(tu*3+f.books+f.activity)}</td></tr>`;})).filter(Boolean),900)}
        ${block("Instalments and due dates",table(["Instalment","Covers","Due date","Late fee"],TERMS.map(x=>`<tr><td><b>${x.name}</b></td><td>${x.window}</td><td>${x.due}</td><td>₹250 after the due date</td></tr>`),560))}
        <div class="grid g3">${note("Boards",`CBSE classes pay ${inr(BOARD_FEE.CBSE)} more tuition each term. Each class's board is set in Settings → Boards.`,"blue")}${note("Family billing",`The second child gets ${SIBLING_DISCOUNT*100}% off tuition.`,"green")}${note("RTE seats","Students admitted under RTE are fee-exempt.","blue")}</div>`;
    }
    if(t==="conc"||t==="accounts")body=stripTabs(old.call(this));
    return tabs+body;
  };
}
function collectForm(term){
  const sid=S.ui.fsid||bStudents()[0].id,st=sById(sid);
  const due=term==="PREV"?prevDue(st):Math.max(0,termBill(st,term)-termPaid(st,term));
  return card(`<form data-form="collect" class="formgrid">
    <div class="field full"><label for="f1">Student</label><select id="f1" name="sid" data-set="fsid">${studentOptions(bStudents(),sid)}</select></div>
    <div class="field"><label for="f2">For</label><select id="f2" name="term">${opts([...TERMS.map(x=>[x.id,x.name]),...(prevDue(st)?[["PREV","Previous year (2025-26)"]]:[])],term)}</select></div>
    <div class="field"><label for="f3">Amount (₹)</label><input id="f3" name="amount" type="number" min="1" style="width:100%" value="${S.ui.famt||due||""}"></div>
    <div class="field"><label for="f4">Mode</label><select id="f4" name="mode">${opts(MODES,MODES[3])}</select></div>
    <div class="field"><button class="btn primary">Take payment and print receipt</button></div></form>`,"sheet");
}
FORM.collect=d=>{
  const amt=parseInt(d.amount,10);if(!amt||amt<1){toast("Enter an amount");return;}
  const s=sById(d.sid);if(!s){toast("Choose a student");return;}
  const p={rc:"R-"+(RECEIPT_SEQ++),sid:s.id,fam:s.fam,term:d.term,amount:amt,date:"Today",mode:d.mode};
  PAYMENTS.push(p);if(rule("paid"))message(s.father,`Received ${inr(amt)} for ${s.first} (${termName(d.term)}). Receipt ${p.rc}`,"App + SMS","paid");
  audit(`Collected ${inr(amt)} from ${s.id} for ${termName(d.term)}`,"Staff only");S.ui.famt=null;
  ACT.receipt({rc:p.rc});
};
ACT.arrCollect=d=>{S.ui.fsid=d.sid;S.ui.famt=d.amt;S.ui.ftab=d.term==="PREV"?"T3":d.term;openModal(()=>modalFrame("Collect arrears",collectForm(d.term),{sub:esc(sname(d.sid))+" · "+termName(d.term)}));};
ACT.arrRemind=d=>{
  const list=d.fam?famOf(d.fam):[sById(d.sid)];
  list.forEach(s=>{const amt=arrearsTotal(s);if(!amt)return;FEE_REMIND_LOG.unshift({id:nid("FR"),sid:s.id,by:S.user.id,at:"Today "+now(),ch:"WhatsApp + SMS + app",amount:amt});});
  REMINDERS.sent+=list.length;message(list[0].father,`Fee reminder: arrears of ${inr(sum(list.map(arrearsTotal)))} are pending`,"WhatsApp + SMS + app","feedue");
  audit("Sent arrears reminder to "+(d.fam||d.sid),"Staff only");toast("Reminder sent");render(true);
};

/* ---------- transport accounts ---------- */
const PAPER_KEYS=[["fc","FC (fitness)"],["ins","Insurance"],["tax","Road tax paid till"]];
function paperPill(date){const n=daysFrom(date);if(n==null)return pill("—");return n<0?pill("Expired "+date,"bad"):n<=45?pill(date+" · "+n+" days","warn"):pill(date,"ok");}
const papersSoon=()=>BUS_PAPERS.flatMap(p=>PAPER_KEYS.filter(([k])=>daysFrom(p[k])<=45).map(([k,l])=>({p,k,l,n:daysFrom(p[k])}))).sort((a,b)=>a.n-b.n);
const busName=id=>{const r=ROUTES.find(x=>x.id===id);return r?r.bus.split("·")[0].trim()+" ("+id+")":id;};
PAGES.transacc={name:"Transport accounts",icon:"bus",mod:"fees",title:"Transport accounts",sub:"Bus papers, vouchers and monthly expense for each bus.",
  view(){
    const t=tab("tatab","papers"),ro=!["accounts","principal"].includes(roleKey());
    const tabs=subtabs("tatab",[["papers","Bus papers"],["vouchers","Vouchers"],["summary","Summary"]]);
    let body="";
    if(t==="papers"){
      const soon=papersSoon();
      body=`${soon.length?note(soon.length+" papers due soon or expired",soon.map(x=>`${busName(x.p.id)}: ${x.l} ${x.n<0?"expired "+(-x.n)+" days ago":"in "+x.n+" days"}`).join(" · "),"red"):note("All papers valid","Nothing expires in the next 45 days.","green")}
        ${table(["Bus","FC date","Insurance expiry","Road tax paid till",""],BUS_PAPERS.map(p=>`<tr><td><b>${busName(p.id)}</b><div class="sub">${esc((ROUTES.find(r=>r.id===p.id)||{}).bus||"")}</div></td>${PAPER_KEYS.map(([k])=>`<td>${paperPill(p[k])}</td>`).join("")}<td>${ro?"":`<button class="btn sm" data-act="paperEdit" data-id="${p.id}">Update</button>`}</td></tr>`),760)}
        <p class="sub">A reminder goes to the accountant and the transport head 45 days before any paper expires.</p>
        ${ro?"":`<div class="row"><button class="btn" data-act="paperRemind">Send reminders now (${soon.length})</button></div>`}`;
    }
    if(t==="vouchers"){
      const bus=tab("tvb","all"),mon=tab("tvm","2026-12");
      const list=VOUCHERS.filter(v=>(bus==="all"||v.bus===bus)&&v.date.startsWith(mon));
      const months=[...new Set(VOUCHERS.map(v=>v.date.slice(0,7)))].sort().reverse();
      body=`${ro?"":block("Add voucher",card(`<form data-form="voucher" class="formgrid">
          <div class="field"><label for="v1">Date</label><input id="v1" name="date" type="date" value="${todayISO}" required></div>
          <div class="field"><label for="v2">Bus</label><select id="v2" name="bus">${opts(ROUTES.map(r=>[r.id,busName(r.id)]))}</select></div>
          <div class="field"><label for="v3">Type</label><select id="v3" name="type">${opts(VOUCHER_TYPES)}</select></div>
          <div class="field"><label for="v4">Amount (₹)</label><input id="v4" name="amount" type="number" min="1" required></div>
          <div class="field"><label for="v5">Approved by</label><select id="v5" name="approvedBy">${opts(["Principal","Accountant","Transport head"])}</select></div>
          <div class="field"><label for="v6">Note</label><input id="v6" name="note" placeholder="e.g. Diesel 45 litres"></div>
          <div class="field"><button class="btn primary">Add voucher</button></div></form>`,"sheet"))}
        <div class="row">${selectUI("tvb","Bus",[["all","All buses"],...ROUTES.map(r=>[r.id,busName(r.id)])],"all")}${selectUI("tvm","Month",months.map(m=>[m,monthOf(m+"-01")]),"2026-12")}<button class="btn" data-act="csvVouchers">Excel (CSV)</button></div>
        ${table(["Voucher no.","Date","Bus","Type","Note","Approved by","#Amount"],list.map(v=>`<tr><td class="mono">${v.id}</td><td>${isoShort(v.date)}</td><td>${busName(v.bus)}</td><td>${v.type}</td><td class="sub">${esc(v.note||"")}</td><td>${esc(v.approvedBy)}</td><td class="num">${inr(v.amount)}</td></tr>`),820)}
        ${block("Month total per bus · "+monthOf(mon+"-01"),table(["Bus","#Vouchers","#Fuel","#Repair and tyre","#Total"],ROUTES.map(r=>{const l=VOUCHERS.filter(v=>v.bus===r.id&&v.date.startsWith(mon));return `<tr><td><b>${busName(r.id)}</b></td><td class="num">${l.length}</td><td class="num">${inr(sum(l.filter(v=>v.type==="Fuel").map(v=>v.amount)))}</td><td class="num">${inr(sum(l.filter(v=>v.type!=="Fuel").map(v=>v.amount)))}</td><td class="num"><b>${inr(sum(l.map(v=>v.amount)))}</b></td></tr>`;}),620))}`;
    }
    if(t==="summary"){
      const months=[...new Set(VOUCHERS.map(v=>v.date.slice(0,7)))].sort();
      const due=BUS_PAPERS.flatMap(p=>PAPER_KEYS.filter(([k])=>{const d=toDate(p[k]);return d&&d.getMonth()===11&&d.getFullYear()===2026;}).map(([k,l])=>`<tr><td>${busName(p.id)}</td><td>${l}</td><td>${paperPill(p[k])}</td></tr>`));
      body=`${block("Expense per bus per month",table(["Bus",...months.map(m=>"#"+monthOf(m+"-01")),"#Total"],ROUTES.map(r=>{const v=months.map(m=>sum(VOUCHERS.filter(x=>x.bus===r.id&&x.date.startsWith(m)).map(x=>x.amount)));return `<tr><td><b>${busName(r.id)}</b></td>${v.map(x=>`<td class="num">${inr(x)}</td>`).join("")}<td class="num"><b>${inr(sum(v))}</b></td></tr>`;}),620))}
        ${block("Papers due this month",table(["Bus","Paper","Date"],due,480))}`;
    }
    return tabs+body;
  }};
ACT.paperEdit=d=>{const p=BUS_PAPERS.find(x=>x.id===d.id);const iso=s=>{const x=toDate(s);return x?x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"):"";};
  openModal(()=>modalFrame("Update papers · "+busName(p.id),`<form data-form="paperSave" class="formgrid"><input type="hidden" name="id" value="${p.id}">${PAPER_KEYS.map(([k,l])=>`<div class="field"><label for="pp-${k}">${l}</label><input id="pp-${k}" type="date" name="${k}" value="${iso(p[k])}" required></div>`).join("")}<div class="field full"><button class="btn primary">Save</button></div></form>`));};
FORM.paperSave=d=>{const p=BUS_PAPERS.find(x=>x.id===d.id);PAPER_KEYS.forEach(([k])=>{if(d[k])p[k]=isoLong(d[k]);});audit("Updated bus papers for "+d.id,"Staff only");S.overlay=null;toast("Papers updated");render(true);};
ACT.paperRemind=()=>{const s=papersSoon();s.forEach(x=>message("Accountant and transport head",`${busName(x.p.id)}: ${x.l} ${x.n<0?"has expired":"expires in "+x.n+" days"} (${x.p[x.k]})`,"App + Email","papers"));toast(s.length+" reminders sent");render(true);};
FORM.voucher=d=>{const a=parseInt(d.amount,10);if(!a||!d.date){toast("Enter the date and amount");return;}VOUCHERS.unshift({id:nid("VCH"),date:d.date,bus:d.bus,type:d.type,amount:a,by:S.user.n,approvedBy:d.approvedBy,note:d.note||""});VOUCHERS.sort((x,y)=>y.date.localeCompare(x.date));audit(`Added ${d.type.toLowerCase()} voucher ${inr(a)} for ${d.bus}`,"Staff only");toast("Voucher added");render(true);};
ACT.csvVouchers=()=>csvDownload("transport-vouchers.csv",["Voucher","Date","Bus","Type","Amount","Approved by","Note"],VOUCHERS.map(v=>[v.id,v.date,v.bus,v.type,v.amount,v.approvedBy,v.note]));

/* ---------- mess ---------- */
function messRegister(){
  let bal=MESS.opening;
  return MESS.days.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(d=>{const open=bal,spent=sum(d.items.map(i=>i.amt));bal=open+d.allotted-spent;return{...d,open,spent,close:bal};});
}
function messToday(){
  const r=messRegister(),t=r.find(d=>d.date===todayISO);
  if(t)return{allotted:t.allotted,spent:t.spent,balance:t.close,open:t.open};
  const last=r[r.length-1];return{allotted:MESS.allot,spent:0,balance:(last?last.close:MESS.opening)+MESS.allot,open:last?last.close:MESS.opening};
}
PAGES.mess={name:"Mess accounts",icon:"box",mod:"fees",title:"Mess accounts",sub:"A daily allotted amount, bills against it, and the balance carried forward.",
  view(){
    const ro=!["accounts","principal"].includes(roleKey()),t=messToday(),reg=messRegister();
    const td=MESS.days.find(d=>d.date===todayISO);
    const months=[...new Set(reg.map(d=>d.date.slice(0,7)))];
    return `<div class="grid g4">${stat("Allotted today",inr(t.allotted),"daily amount "+inr(MESS.allot))}${stat("Spent today",inr(t.spent),(td?td.items.length:0)+" bills",{bar:pct(t.spent,t.allotted)})}${stat("Balance",inr(t.balance),"carried forward from "+inr(t.open),{tone:t.balance<0?"red":"green"})}${stat("Opening balance",inr(MESS.opening),"start of this register")}</div>
      ${ro?"":`<div class="grid g2">
        ${block("Add expense with bill",card(`<form data-form="messExp" class="formgrid">
          <div class="field"><label for="m1">Item</label><input id="m1" name="item" required placeholder="e.g. Rice 25 kg"></div>
          <div class="field"><label for="m2">Amount (₹)</label><input id="m2" name="amt" type="number" min="1" required></div>
          <div class="field"><label for="m3">Bill no.</label><input id="m3" name="bill" required></div>
          <div class="field"><label for="m4">Bill photo or PDF (optional)</label><input id="m4" type="file" name="file" accept="image/*,application/pdf"></div>
          <div class="field"><button class="btn primary">Add expense</button></div></form>`,"sheet"))}
        ${block("Daily allotted amount",card(`<form data-form="messAllot" class="formgrid"><div class="field"><label for="m5">Amount per day (₹)</label><input id="m5" name="allot" type="number" min="0" value="${MESS.allot}"></div><div class="field"><button class="btn">Set amount</button></div></form><p class="sub">Set by the principal or the accountant. It applies from today.</p>`,"sheet"))}</div>`}
      ${block("Today's bills",table(["Item","Bill no.","#Amount"],(td?td.items:[]).map(i=>`<tr><td>${esc(i.item)}</td><td class="mono">${esc(i.bill)}${i.file?` <span class="sub">· file attached</span>`:""}</td><td class="num">${inr(i.amt)}</td></tr>`),480))}
      ${block("Daily register",table(["Date","#Opening","#Allotted","#Spent","#Closing","Bills"],reg.slice().reverse().map(d=>`<tr><td><b>${isoShort(d.date)}</b></td><td class="num">${inr(d.open)}</td><td class="num">${inr(d.allotted)}</td><td class="num">${inr(d.spent)}</td><td class="num" style="color:${d.close<0?"var(--red)":"inherit"}"><b>${inr(d.close)}</b></td><td class="sub">${d.items.length}</td></tr>`),620),"balance carried forward each day")}
      ${block("Month summary",table(["Month","#Days","#Allotted","#Spent","#Saved"],months.map(m=>{const l=reg.filter(d=>d.date.startsWith(m)),a=sum(l.map(d=>d.allotted)),s=sum(l.map(d=>d.spent));return `<tr><td><b>${monthOf(m+"-01")}</b></td><td class="num">${l.length}</td><td class="num">${inr(a)}</td><td class="num">${inr(s)}</td><td class="num">${inr(a-s)}</td></tr>`;}),560))}
      <div class="row"><button class="btn" data-act="csvMess">Excel (CSV)</button></div>`;
  }};
function messDay(){let d=MESS.days.find(x=>x.date===todayISO);if(!d){d={date:todayISO,allotted:MESS.allot,items:[]};MESS.days.push(d);}return d;}
FORM.messExp=async(d,f)=>{
  const a=parseInt(d.amt,10);if(!d.item||!a||!d.bill){toast("Enter the item, amount and bill number");return;}
  let file=null;const fe=f.querySelector("input[type=file]");
  if(fe&&fe.files&&fe.files[0]){try{const r=await uploadFile(fe.files[0]);file={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  messDay().items.push({item:d.item,amt:a,bill:d.bill,...(file?{file}:{})});audit(`Mess expense ${d.item} ${inr(a)}`,"Staff only");toast("Expense added");render(true);queueFlush();
};
FORM.messAllot=d=>{const a=parseInt(d.allot,10);if(isNaN(a)||a<0){toast("Enter an amount");return;}MESS.allot=a;messDay().allotted=a;audit("Set mess daily amount to "+inr(a),"Staff only");toast("Daily amount set");render(true);};
ACT.csvMess=()=>csvDownload("mess-register.csv",["Date","Opening","Allotted","Spent","Closing"],messRegister().map(d=>[d.date,d.open,d.allotted,d.spent,d.close]));

/* ---------- transport (transport head, principal, director) ---------- */
PAGES.transport.title="Transport";PAGES.transport.sub="Bus list, tracking and papers. The live position is shown for demonstration; GPS is not connected yet.";
PAGES.transport.view=function(){
  const t=tab("trtab","list");
  const tabs=subtabs("trtab",[["list","Bus list"],["live","Bus tracking"],["papers","Papers due"]]);
  let body="";
  if(t==="list")body=table(["Bus no.","Route","Driver","Attendant","Phone","#Students","Stops"],ROUTES.map(r=>`<tr><td><b>${esc(r.bus.split("·")[1]||r.bus)}</b><div class="sub">${esc(r.bus.split("·")[0])}</div></td><td>${r.id}</td><td>${esc(r.driver)}</td><td>${esc(r.attendant)}</td><td class="mono">${r.phone}</td><td class="num">${STUDENTS.filter(s=>s.route===r.id).length}</td><td class="wrap sub">${r.stops.map(esc).join(" → ")}</td></tr>`),960);
  if(t==="live"){
    const rid=tab("trr",ROUTES[0].id),r=ROUTES.find(x=>x.id===rid)||ROUTES[0];
    const status=x=>x.eta?["Delayed "+x.eta+" min","warn"]:/Reached/.test(x.status)?["Reached school","ok"]:["On route","info"];
    const kids=STUDENTS.filter(s=>s.route===r.id).sort((a,b)=>a.stop-b.stop);
    body=`<div class="tiles">${ROUTES.map(x=>{const [s,tone]=status(x);return `<button class="tile t-${tone==="warn"?"orange":tone==="ok"?"green":"blue"}" data-ui="trr:${x.id}" aria-pressed="${x.id===r.id}"><header>${x.id} · ${s}</header><div><b>${esc(x.driver)}</b><small>${STUDENTS.filter(k=>k.route===x.id).length} students</small></div></button>`;}).join("")}</div>
      <div class="grid split">${block(esc(r.bus),busMap(r),pill(status(r)[0],status(r)[1])+" · demo position")}
      ${block("Boarding list by stop",r.stops.map((stop,i)=>{const l=kids.filter(k=>k.stop===i);return l.length?`<div class="card" style="margin-bottom:8px"><b>${i+1}. ${esc(stop)}</b><div class="sub">${l.map(k=>`${esc(k.name)} (${k.cls}) ${BOARDED[k.id]?"· on board "+BOARDED[k.id]:"· not boarded"}`).join("<br>")}</div></div>`:"";}).join("")||`<p class="sub">No students on this route.</p>`)}</div>`;
  }
  if(t==="papers"){
    const soon=papersSoon();
    body=`${table(["Bus","FC date","Insurance expiry","Road tax paid till"],BUS_PAPERS.map(p=>`<tr><td><b>${busName(p.id)}</b></td>${PAPER_KEYS.map(([k])=>`<td>${paperPill(p[k])}</td>`).join("")}</tr>`),640)}
      ${note(soon.length+" due in 45 days or expired","These dates are kept by the accountant in Transport accounts. This page is view only.","blue")}`;
  }
  return tabs+body;
};

/* ---------- attendance (principal, director): FN and AN ---------- */
PAGES.attendance.sub="Forenoon (FN) and afternoon (AN) registers, half-days and the 75% rule.";
PAGES.attendance.view=function(){
  const st=bStudents(),a=fnAn(st),low=st.filter(s=>s.att<75);
  const half=st.filter(s=>{const f=TODAY_REG[s.cls],n=TODAY_REG_AN[s.cls];return f.marked&&n.marked&&((f.marks[s.id]==="A")!==(n.marks[s.id]==="A"));});
  const reg=(c,ses)=>{const r=regOf(ses)[c];if(!r.marked)return pill("Not marked","bad");const v=Object.values(r.marks);return `${pill(r.at,"ok")} <span class="sub">${v.filter(x=>x==="A").length} absent</span>`;};
  const ro=S.role==="director";
  return `${boardSwitch()}<div class="grid g4">${stat("Present FN",a.FN.pc+"%",a.FN.p+" of "+a.FN.t,{bar:a.FN.pc})}${stat("Present AN",a.AN.t?a.AN.pc+"%":"—",a.AN.t?a.AN.p+" of "+a.AN.t:"not marked",{bar:a.AN.t?a.AN.pc:null})}${stat("Half-days today",half.length,"absent in one session")}${stat("Below 75%",low.length,"needs condonation")}</div>
    ${block("Today's registers",table(["Class","Board","Class in-charge","FN","AN",""],bClasses().map(c=>`<tr><td><b>${cl(c)}</b></td><td>${boardOf(c)}</td><td>${tname((STAFF.find(x=>x.ct===c)||{}).id)}</td><td>${reg(c,"FN")}</td><td>${reg(c,"AN")}</td><td>${ro||(TODAY_REG[c].marked&&TODAY_REG_AN[c].marked)?"":`<button class="btn sm" data-act="remind" data-cls="${c}">Remind</button>`}</td></tr>`),760))}
    ${half.length?block("Half-days today",table(["Student","Class","FN","AN"],half.map(s=>`<tr><td>${esc(s.name)}</td><td>${s.cls}</td><td>${TODAY_REG[s.cls].marks[s.id]==="A"?pill("Absent","bad"):pill("Present","ok")}</td><td>${TODAY_REG_AN[s.cls].marks[s.id]==="A"?pill("Absent","bad"):pill("Present","ok")}</td></tr>`),480)):""}
    ${block("Below 75%",table(["Student","Class","#Attendance",""],low.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td>${s.cls}</td><td class="num" style="color:var(--red);font-weight:600">${s.att}%</td><td>${ro?"":`<button class="btn sm" data-act="warnParent" data-sid="${s.id}">Warn parent</button>`}</td></tr>`),520))}
    ${note("Half-days","A child absent in one session counts as half a day. Both sessions count toward the 75% rule.","green")}`;
};

/* ---------- exam results (director) ---------- */
PAGES.examresults={name:"Exam results",icon:"cap",mod:"exams",title:"Exam results",sub:"Pass percentage by class and board, subject averages and the published exam timetable.",
  view(){
    const ex=tab("erx","HY"),cs=bClasses().filter(c=>!c.startsWith("UKG"));
    const subs=[...new Set(cs.flatMap(c=>SUBJECTS[c]))].sort();
    const pub=EXAM_TT.filter(t=>t.status==="published");
    return `${boardSwitch()}<div class="row">${selectUI("erx","Exam",EXAMS.filter(e=>PUBLISHED[e.id]).map(e=>[e.id,e.name]),"HY")}</div>
      ${block("Pass percentage by class",table(["Class","Board","#Students","#Pass %","#Average %"],cs.map(c=>{const l=STUDENTS.filter(s=>s.cls===c);const pp=pct(l.filter(s=>examPct(s,ex)>=33).length,l.length);return `<tr><td><b>${cl(c)}</b></td><td>${boardOf(c)}</td><td class="num">${l.length}</td><td class="num" style="color:${pp<90?"var(--red)":"inherit"}">${pp}%</td><td class="num">${avgOf(l.map(s=>examPct(s,ex)))}%</td></tr>`;}),620))}
      ${block("Pass percentage by board",table(["Board","#Students","#Pass %"],["Matric","CBSE"].map(b=>{const l=STUDENTS.filter(s=>boardOf(s.cls)===b&&!s.cls.startsWith("UKG"));return `<tr><td><b>${b}</b></td><td class="num">${l.length}</td><td class="num">${pct(l.filter(s=>examPct(s,ex)>=33).length,l.length)}%</td></tr>`;}),420))}
      ${block("Subject averages",hbars(subs.map(sb=>{const mx=(EXAMS.find(e=>e.id===ex)||{max:100}).max;const v=bStudents().filter(s=>MARKS[s.id]&&MARKS[s.id][ex]&&MARKS[s.id][ex][sb]!=null).map(s=>MARKS[s.id][ex][sb]/mx*100);return{label:sb,value:avgOf(v),show:avgOf(v)+"%"};}).filter(x=>x.value)),"average percentage")}
      ${block("Published exam timetable",pub.length?pub.map(t=>card(`<b>${esc(t.exam)}</b> <span class="sub">${t.from} – ${t.to} · published ${t.at}</span>`)).join(""):`<p class="sub">Nothing published yet.</p>`)}`;
  }};

/* ---------- faculty observation: all (principal, director) ---------- */
PAGES.obsall={name:"Faculty observation",icon:"user",mod:"staff",title:"Faculty observation",sub:"Classroom observations by assigned observers, with scores on six areas.",
  view(){
    const t=tab("obtab","summary"),done=OBSERVATIONS.filter(o=>o.status==="submitted"),P=S.role==="principal";
    const tabs=subtabs("obtab",[["summary","Summary"],["faculty","By faculty"],["area","By area"],["trend","Trend by month"],...(P?[["assign","Assign observer"]]:[])]);
    let body="";
    if(t==="summary")body=`<div class="grid g4">${stat("Observations",done.length,"submitted this year")}${stat("Average",avgOf(done.map(obsAvg))+" / 5")}${stat("Assigned, waiting",OBSERVATIONS.filter(o=>o.status==="assigned").length)}${stat("Acknowledged",done.filter(o=>o.ack).length+" / "+done.length)}</div>
      ${table(["Date","Faculty","Observer","Class · period","#Average","Acknowledged",""],OBSERVATIONS.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(o=>`<tr><td>${isoShort(o.date)}</td><td><b>${esc(nameOf(o.faculty))}</b></td><td>${esc(nameOf(o.observer))}</td><td>${o.cls} · ${o.period}</td><td class="num">${o.status==="submitted"?obsAvg(o):"—"}</td><td>${o.status!=="submitted"?pill("Assigned","info"):o.ack?pill("Yes","ok"):pill("Not yet","warn")}</td><td>${o.status==="submitted"?`<button class="btn sm" data-act="obsView" data-id="${o.id}">View</button>`:""}</td></tr>`),860)}`;
    if(t==="faculty"){const by={};done.forEach(o=>{(by[o.faculty]=by[o.faculty]||[]).push(o);});
      body=table(["Faculty","#Observations","#Average",...OBS_AREAS.map(a=>"#"+a[1])],Object.entries(by).sort((a,b)=>nameOf(a[0]).localeCompare(nameOf(b[0]))).map(([f,l])=>`<tr><td><b>${esc(nameOf(f))}</b></td><td class="num">${l.length}</td><td class="num"><b>${avgOf(l.map(obsAvg))}</b></td>${OBS_AREAS.map(([k])=>`<td class="num">${avgOf(l.map(o=>o.scores[k]))}</td>`).join("")}</tr>`),1000);}
    if(t==="area")body=block("Average score by area",hbars(OBS_AREAS.map(([k,l])=>{const v=avgOf(done.map(o=>o.scores[k]));return{label:l,value:v,max:5,show:v+" / 5",tone:v>=4?"green":v>=3?"amber":"red"};})));
    if(t==="trend"){const ms=[...new Set(done.map(o=>o.date.slice(0,7)))].sort();body=block("Average by month",bars(ms.map(m=>[monthOf(m+"-01").split(" ")[0],avgOf(done.filter(o=>o.date.startsWith(m)).map(obsAvg))]),{min:0,max:5,fmt:v=>v}));}
    if(t==="assign"&&P){
      const obs=TEACHERS.filter(x=>(x.duties||{}).obs);
      body=`${obs.length?card(`<form data-form="obsAssign" class="formgrid">
        <div class="field"><label for="o1">Faculty to observe</label><select id="o1" name="faculty">${opts(TEACHERS.map(x=>[x.id,x.n]))}</select></div>
        <div class="field"><label for="o2">Observer</label><select id="o2" name="observer">${opts(obs.map(x=>[x.id,x.n]))}</select></div>
        <div class="field"><label for="o3">Date</label><input id="o3" name="date" type="date" value="2026-12-07" required></div>
        <div class="field"><label for="o4">Class</label><select id="o4" name="cls">${opts(CLASSES)}</select></div>
        <div class="field"><label for="o5">Period</label><select id="o5" name="period">${opts(PIDS)}</select></div>
        <div class="field"><button class="btn primary">Assign</button></div></form>`,"sheet"):note("No observers","Give the Observer duty to a faculty in Faculty and staff → Duties first.","amber")}
        <p class="sub">Observers: ${obs.map(x=>esc(x.n)).join(", ")||"none"}.</p>`;
    }
    return tabs+body;
  }};
FORM.obsAssign=d=>{if(d.faculty===d.observer){toast("The observer can't observe themselves");return;}OBSERVATIONS.push({id:nid("OB"),faculty:d.faculty,observer:d.observer,cls:d.cls,period:d.period,date:d.date,status:"assigned",scores:null,remarks:"",ack:false,assignedBy:S.user.id});
  message(nameOf(d.observer),`Observe ${nameOf(d.faculty)} in ${cl(d.cls)}, period ${d.period}, on ${isoShort(d.date)}`,"App","obs");audit("Assigned observation of "+d.faculty,"Staff only");toast("Observer assigned");render(true);};
function obsCard(o){return `<div class="rows">${OBS_AREAS.map(([k,l])=>`<div><span>${l}</span><b>${o.scores[k]} / 5</b></div>`).join("")}<div><span>Average</span><b>${obsAvg(o)} / 5</b></div></div><p style="margin-top:10px"><b>Remarks.</b> ${esc(o.remarks||"—")}</p>`;}
ACT.obsView=d=>{const o=OBSERVATIONS.find(x=>x.id===d.id);openModal(()=>modalFrame("Observation · "+esc(nameOf(o.faculty)),obsCard(o),{sub:`${cl(o.cls)} · period ${o.period} · ${isoLong(o.date)} · observer ${esc(nameOf(o.observer))}`}));};

/* ---------- faculty and staff, view only (director) ---------- */
const dutyList=t=>[t.ct?"Class in-charge "+t.ct:"",...["tt","et","obs"].filter(k=>(t.duties||{})[k]).map(k=>DUTY_INFO[k][0])].filter(Boolean);
PAGES.staffview={name:"Faculty and staff",icon:"staff",mod:"staff",title:"Faculty and staff",sub:"Who works here, their subjects and duties. View only.",
  view(){
    return `${block("Faculty",table(["Faculty","Subjects","Duties","Experience","Today"],TEACHERS.map(t=>`<tr><td><b>${esc(t.n)}</b><div class="sub mono">${t.id}</div></td><td>${t.subs.join(", ")}</td><td class="sub">${dutyList(t).join(", ")||"—"}</td><td>${t.exp} yrs</td><td>${STAFF_TODAY[t.id]?pill(STAFF_TODAY[t.id].state,"warn"):pill("Present","ok")}</td></tr>`),820))}
      ${block("Office",table(["Staff","Role"],OFFICE.map(o=>`<tr><td><b>${esc(o.n)}</b><div class="sub mono">${o.id}</div></td><td>${o.okey==="principal"?"Principal":(OFFICE_ROLES[o.okey]||{}).t||o.okey}</td></tr>`),480))}`;
  }};

/* ---------- staff (principal): duty assignment ---------- */
{
  const old=PAGES.staff.view;
  PAGES.staff.view=function(){
    const t=tab("sftab","records");
    let h;
    if(t==="v21duty"){S.ui.sftab="records";h=old.call(this);S.ui.sftab="v21duty";}else h=old.call(this);
    if(S.role==="principal")h=h.replace(/(<div class="subtabs"[^>]*>[\s\S]*?)(<\/div>)/,`$1<button type="button" role="tab" data-ui="sftab:v21duty" aria-selected="${t==="v21duty"}">Faculty duties</button>$2`);
    if(t!=="v21duty")return h;
    const tabsOnly=(h.match(/^<div class="subtabs"[\s\S]*?<\/div>/)||[""])[0];
    return tabsOnly+`${note("Duties add screens to a faculty's own login","Class in-charge: attendance, fee reminders, class circular, parent meetings. Timetable in-charge: timetable and substitution. Exam timetable in-charge: exam timetable. Observer: classroom observation.","teal")}
      ${table(["Faculty","Subjects","Class in-charge of","Timetable in-charge","Exam timetable in-charge","Observer"],TEACHERS.map(t=>`<tr><td><b>${esc(t.n)}</b><div class="sub mono">${t.id}</div></td><td class="sub">${t.subs.join(", ")}</td>
        <td><select aria-label="Class in-charge of" data-chg="dutyCt" data-id="${t.id}">${opts([["","—"],...CLASSES.map(c=>[c,c+(STAFF.find(x=>x.ct===c&&x.id!==t.id)?" (taken)":"")])],t.ct||"")}</select></td>
        ${["tt","et","obs"].map(k=>`<td><input type="checkbox" aria-label="${DUTY_INFO[k][0]}" data-chg="dutySet" data-id="${t.id}" data-k="${k}"${(t.duties||{})[k]?" checked":""}></td>`).join("")}</tr>`),980)}`;
  };
}
ACT.dutySet=(d,el)=>{const t=TEACHERS.find(x=>x.id===d.id);t.duties={...(t.duties||{}),[d.k]:el.checked};audit(`${el.checked?"Gave":"Removed"} duty ${DUTY_INFO[d.k][0]} ${el.checked?"to":"from"} ${t.n}`,"Staff only");toast(DUTY_INFO[d.k][0]+(el.checked?" given to ":" removed from ")+t.n);render(true);};
ACT.dutyCt=(d,el)=>{const t=TEACHERS.find(x=>x.id===d.id),c=el.value;if(c&&TEACHERS.some(x=>x.ct===c&&x.id!==t.id)){toast(cl(c)+" already has a class in-charge. Remove it there first.");render(true);return;}if(c)t.ct=c;else delete t.ct;audit(`Class in-charge of ${c||"none"}: ${t.n}`,"Staff only");toast(c?t.n+" is now class in-charge of "+c:"Class in-charge duty removed");render(true);};

/* ---------- question papers inbox (principal) ---------- */
const QP_STATUS={draft:["Draft","mute"],forwarded:["With HR office","info"],approved:["Approved (earlier)","ok"],returned:["Returned (earlier)","warn"]};
PAGES.qpapers={name:"Question papers",icon:"doc",mod:"exams",title:"Question papers",sub:"Final papers the faculty have forwarded to the HR office. The HR office downloads and prints them; no approval is needed.",
  view(){
    const t=["forwarded","all"].includes(tab("qptab","forwarded"))?tab("qptab","forwarded"):"forwarded";
    const list=Object.values(QPAPERS).filter(q=>t==="all"||q.status===t).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
    const n=s=>Object.values(QPAPERS).filter(q=>q.status===s).length;
    return `${subtabs("qptab",[["forwarded",`With HR office (${n("forwarded")})`],["all","All"]])}
      ${table(["Class · subject","Faculty","Exam","Status","Last change",""],list.map(q=>{const [c,s]=q.key.split("|");return `<tr><td><b>${cl(c)} · ${esc(s)}</b><div class="sub">${boardOf(c)}</div></td><td>${esc(nameOf(q.by))}</td><td>${esc(q.exam)}</td><td>${pill(...QP_STATUS[q.status])}</td><td class="sub">${esc(q.at)}</td><td><button class="btn sm" data-act="qpView" data-k="${esc(q.key)}">View</button></td></tr>`;}),820)}
      ${note("How it works now","Teachers forward the final paper straight to the HR office, which is emailed, downloads and prints it. You can open any paper here to read it.","blue")}`;
  }};
ACT.qpView=d=>{
  const q=QPAPERS[d.k],P=QP[d.k];
  openModal(()=>modalFrame("Question paper · "+esc(d.k.replace("|"," · ")),
    `${P?qpPaperHTML(P,{key:true}):note("Paper not found","The faculty may have deleted it.","amber")}
     ${block("History",table(["When","Who","What"],(q.history||[]).map(h=>`<tr><td>${esc(h[0])}</td><td>${esc(h[1])}</td><td>${esc(h[2])}</td></tr>`),480))}
     ${q.comments?note("Comments",esc(q.comments),"amber"):""}
     ${q.hr?note("HR office",(q.hr.printed?"Printed "+esc(q.hr.printed)+" by "+esc(q.hr.byN||""):"Received "+esc(q.hr.recv||"")+" by "+esc(q.hr.byN||"")),"green"):""}
     ${false&&S.role==="principal"&&q.status==="forwarded"?`<form data-form="qpDecide" class="formgrid noprint"><input type="hidden" name="k" value="${esc(d.k)}"><div class="field full"><label for="qd1">Comments (needed to return)</label><textarea id="qd1" name="comments" rows="2"></textarea></div>
       <div class="field full"><div class="row"><button class="btn primary" name="act" value="approved">Approve</button><button class="btn" name="act" value="returned" data-act="qpReturn">Return with comments</button></div></div></form>`:""}`,
    {sub:`${esc(nameOf(q.by))} · ${esc(q.exam)} · ${QP_STATUS[q.status][0]} · answer key shown`}),{wide:true});
};
ACT.qpReturn=(d,el)=>{const f=el.closest("form");f.dataset.decision="returned";f.requestSubmit();};
FORM.qpDecide=(d,f)=>{
  const q=QPAPERS[d.k],dec=f.dataset.decision||"approved";
  if(dec==="returned"&&!d.comments){toast("Write a comment to say what needs changing");delete f.dataset.decision;return;}
  q.status=dec;q.comments=d.comments||"";q.at="Today "+now();q.history.push(["Today "+now(),S.user.n,dec==="approved"?"Approved":"Returned with comments"]);
  audit(`${dec==="approved"?"Approved":"Returned"} question paper ${d.k}`,"Staff only");S.overlay=null;toast(dec==="approved"?"Approved · the faculty is emailed":"Returned · the faculty is emailed");render(true);
};

/* ---------- other works (principal) ---------- */
const OW_STATUS={"in progress":["In progress","info"],submitted:["Report submitted","acc"],closed:["Closed","ok"],returned:["Returned","warn"],allotted:["Allotted","mute"]};
const owOverdue=w=>w.status!=="closed"&&daysFrom(w.due)<0;
PAGES.otherworks={name:"Other works",icon:"clip",mod:"staff",title:"Other works",sub:"Work given to faculty beyond teaching, tracked until the report is accepted.",
  view(){
    const P=S.role==="principal",t=tab("owtab","tracker");
    const tabs=subtabs("owtab",[["tracker","Tracker"],...(P?[["allot","Allot work"]]:[])]);
    if(t==="allot"&&P)return tabs+card(`<form data-form="owAllot" class="formgrid">
      <div class="field"><label for="w1">Faculty</label><select id="w1" name="to">${opts(TEACHERS.map(x=>[x.id,x.n]))}</select></div>
      <div class="field"><label for="w2">Title</label><input id="w2" name="title" required></div>
      <div class="field full"><label for="w3">Details</label><textarea id="w3" name="details" rows="3"></textarea></div>
      <div class="field"><label for="w4">Due date</label><input id="w4" name="due" type="date" required value="2026-12-12"></div>
      <div class="field"><label for="w5">Attachment (optional)</label><input id="w5" type="file" name="file"></div>
      <div class="field"><button class="btn primary">Allot work</button></div></form>`,"sheet");
    const c=s=>OTHER_WORKS.filter(w=>w.status===s).length;
    return tabs+`<div class="grid g4">${stat("In progress",c("in progress")+c("allotted"))}${stat("Report submitted",c("submitted"),"waiting for you",{tone:"purple"})}${stat("Returned",c("returned"))}${stat("Overdue",OTHER_WORKS.filter(owOverdue).length,"",{tone:"red"})}</div>
      ${table(["Work","Faculty","Allotted","Due","Status","Report",""],OTHER_WORKS.map(w=>`<tr><td class="wrap"><b>${esc(w.title)}</b><div class="sub">${esc(w.details)}</div>${w.attach?`<div class="sub">📎 ${fileLink(w.attach)}</div>`:""}</td><td>${esc(nameOf(w.to))}</td><td>${esc(w.allotted)}</td><td>${esc(isoShort(w.due))} ${owOverdue(w)?pill("Overdue","bad"):""}</td><td>${pill(...(OW_STATUS[w.status]||[w.status]))}</td>
        <td class="wrap">${w.report?`${fileLink(w.report.file?{id:w.report.file,name:w.report.name}:null,w.report.name)}<div class="sub">${esc(w.report.notes)} · ${esc(w.report.at)}</div>`:"—"}${w.comments?`<div class="sub"><b>Comments:</b> ${esc(w.comments)}</div>`:""}</td>
        <td>${P&&w.status==="submitted"?`<button class="btn sm primary" data-act="owDecide" data-id="${w.id}" data-v="closed">Accept</button> <button class="btn sm" data-act="owDecide" data-id="${w.id}" data-v="returned">Return</button>`:""}</td></tr>`),1000)}`;
  }};
function fileLink(f,name){if(!f||!f.id)return esc(name||"(file)");return `<a href="/api/file/${f.id}" target="_blank" rel="noopener">${esc(f.name||name)}</a>`;}
FORM.owAllot=async(d,f)=>{
  if(!d.title||!d.due){toast("Enter a title and due date");return;}
  let attach=null;const fe=f.querySelector("input[type=file]");if(fe&&fe.files&&fe.files[0]){try{const r=await uploadFile(fe.files[0]);attach={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  OTHER_WORKS.unshift({id:nid("OW"),to:d.to,title:d.title,details:d.details||"",due:isoLong(d.due),allotted:TODAY.short,status:"in progress",report:null,comments:"",...(attach?{attach}:{})});
  message(nameOf(d.to),"New work from the principal: "+d.title,"App","work");audit("Allotted work "+d.title+" to "+d.to,"Staff only");S.ui.owtab="tracker";toast("Work allotted");render(true);queueFlush();
};
ACT.owDecide=d=>{const w=OTHER_WORKS.find(x=>x.id===d.id);let c="";if(d.v==="returned"){c=prompt("What needs changing?")||"";if(!c){toast("Write a comment to return the report");return;}}w.status=d.v;w.comments=c||"Accepted.";message(nameOf(w.to),`Your report "${w.title}" was ${d.v==="closed"?"accepted":"returned"}`,"App","work");audit(`${d.v==="closed"?"Accepted":"Returned"} report ${w.id}`,"Staff only");toast(d.v==="closed"?"Accepted and closed":"Returned with comments");render(true);};

/* ---------- circulars (principal sends; director views) ---------- */
const CIRC_AUD=()=>["All faculty","All parents","Faculty and parents",...CLASSES.map(cl),"Matric board parents","CBSE board parents"];
function circTotal(aud){
  const fams=l=>new Set(l.map(s=>s.fam)).size;
  if(aud==="All faculty"||aud==="All staff")return STAFF.length;
  if(aud==="All parents")return fams(STUDENTS);
  if(aud==="Faculty and parents"||aud==="Everyone")return fams(STUDENTS)+STAFF.length;
  const b=/^(Matric|CBSE) board parents$/.exec(aud);if(b)return fams(STUDENTS.filter(s=>boardOf(s.cls)===b[1]));
  if(aud.startsWith("Route "))return fams(STUDENTS.filter(s=>"Route "+s.route===aud));
  return fams(STUDENTS.filter(s=>cl(s.cls)===aud));
}
const readCount=n=>Math.max(n.read||0,Object.keys(READ_BY[n.id]||{}).length);
PAGES.circulars={name:"Circulars",icon:"bell",mod:"parents",title:"Circulars",sub:"Send circulars to faculty, parents, a class or a board, and see who has read them.",
  view(){
    const P=S.role==="principal",t=tab("cirtab","sent");
    const tabs=subtabs("cirtab",[["sent","Sent"],["class","Class circulars"],...(P?[["new","New circular"]]:[])]);
    const row=n=>`<tr><td class="wrap"><b>${esc(n.title)}</b><div class="sub">${esc(n.body)}</div>${n.attach?`<div class="sub">📎 ${fileLink(n.attach)}</div>`:""}</td><td>${esc(n.aud)}</td><td class="sub">${(n.ch||[]).join(", ")}</td><td>${esc(n.date)}<div class="sub">${esc(n.by)}</div></td><td style="min-width:140px"><div class="meter"><i style="width:${pct(readCount(n),n.total)}%"></i></div><span class="sub">${readCount(n)} of ${n.total}</span></td></tr>`;
    if(t==="new"&&P)return tabs+`<div class="grid split">${card(`<form data-form="circSend" class="formgrid">
        <div class="field full"><label for="c1">Title</label><input id="c1" name="title" required></div>
        <div class="field full"><label for="c2">Message</label><textarea id="c2" name="body" rows="4" required></textarea></div>
        <div class="field"><label for="c3">Send to</label><select id="c3" name="aud">${opts(CIRC_AUD())}</select></div>
        <div class="field"><label for="c4">Attachment (optional)</label><input id="c4" type="file" name="file"></div>
        <div class="field full"><span class="flabel">Channels</span><div class="checks">${["App","SMS","WhatsApp","Email"].map((c,i)=>`<label><input type="checkbox" name="ch_${c}"${i<1?" checked":""}> ${c}</label>`).join("")}</div></div>
        <div class="field"><button class="btn primary">Send circular</button></div></form>`)}
      <div class="block">${note("Who gets it","Faculty see it on their Circulars page and mark it read. Parents see it under Circulars and consent.","pink")}${note("SMS and WhatsApp","Messages are logged here. Sending by SMS or WhatsApp needs the school's message account, which is not set up in this demo.","amber")}</div></div>`;
    const list=NOTICES.filter(n=>t==="class"?n.kind==="class":n.kind!=="class");
    return tabs+table(["Circular","To","Channels","Sent","Read by"],list.map(row),900);
  }};
FORM.circSend=async(d,f)=>{
  if(!d.title||!d.body){toast("Enter a title and message");return;}
  const ch=["App","SMS","WhatsApp","Email"].filter(c=>d["ch_"+c]);if(!ch.length){toast("Choose at least one channel");return;}
  let attach=null;const fe=f.querySelector("input[type=file]");if(fe&&fe.files&&fe.files[0]){try{const r=await uploadFile(fe.files[0]);attach={id:r.id,name:r.name};}catch(e){toast(e.message);return;}}
  const total=circTotal(d.aud);
  NOTICES.unshift({id:nid("N"),title:d.title,body:d.body,tag:"Circular",aud:d.aud,kind:"principal",ch,date:"Today, "+now(),by:S.user.n,read:0,total,...(attach?{attach}:{})});
  message(d.aud,d.title,ch.join(" + "),"notice");audit("Sent circular to "+d.aud,"Open");S.ui.cirtab="sent";toast(`Sent to ${total} by ${ch.join(", ")}`);render(true);queueFlush();
};

/* ---------- approvals: version 2.1 requests for the principal ---------- */
{
  const old=PAGES.approvals.view;
  PAGES.approvals.view=function(){
    const h=old.call(this);
    if(S.role!=="principal"||tab("aptab","wait")!=="wait")return h;
    const wh=WORK_HANDOVERS.filter(w=>w.status==="pending");
    const qp=0/* v59: papers go to HR, nothing to approve */,ett=EXAM_TT.filter(t=>t.status==="sent").length,ow=OTHER_WORKS.filter(w=>w.status==="submitted").length;
    return `${wh.length?block("Work handover",wh.map(w=>card(`<div class="row c" style="justify-content:space-between"><div><b>${cl(w.cls)} · ${esc(w.sub)}</b> <span class="sub">from ${esc(nameOf(w.from))} to ${esc(nameOf(w.to))} · ${esc(w.reason)} · raised ${esc(w.raised)} by ${esc(nameOf(w.by))}</span></div>
        <div class="row"><button class="btn sm primary" data-act="whDecide" data-id="${w.id}" data-v="approved">Approve</button><button class="btn sm" data-act="whDecide" data-id="${w.id}" data-v="rejected">Reject</button></div></div>${packHTML(w.pack)}`)).join("")):""}
      ${qp||ett||ow?card(`<div class="list">${qp?`<div><span class="dot"></span><div class="grow">${qp} question paper(s) to review</div><button class="btn sm" data-act="goPage" data-go2="qpapers">Open</button></div>`:""}${ett?`<div><span class="dot"></span><div class="grow">${ett} exam timetable(s) to approve</div><button class="btn sm" data-act="goPage" data-go2="exams" data-ui2="extab:ett">Open</button></div>`:""}${ow?`<div><span class="dot"></span><div class="grow">${ow} other-work report(s) to check</div><button class="btn sm" data-act="goPage" data-go2="otherworks">Open</button></div>`:""}</div>`):""}
      ${h}`;
  };
}
function packHTML(p){return `<div class="rows" style="margin-top:8px"><div><span>Syllabus done</span><b>${esc(p.syl)}</b></div><div><span>Last lesson</span><b>${esc(p.last)}</b></div><div><span>Homework</span><b>${esc(p.hw)}</b></div><div><span>Pending marks</span><b>${esc(p.marks)}</b></div><div><span>Notes</span><b>${esc(p.notes)}</b></div></div>`;}
ACT.whDecide=d=>{const w=WORK_HANDOVERS.find(x=>x.id===d.id);w.status=d.v;w.decided=TODAY.short;audit(`${d.v==="approved"?"Approved":"Rejected"} work handover ${w.cls} ${w.sub}`,"Staff only");toast(d.v==="approved"?"Approved · forwarded to "+nameOf(w.to):"Rejected");render(true);};

/* ---------- exams: exam timetable approval (principal) ---------- */
{
  const old=PAGES.exams.view;
  PAGES.exams.view=function(){
    const t=tab("extab","setup"),P=S.role==="principal";
    let h;
    if(t==="ett"){S.ui.extab="setup";h=old.call(this);S.ui.extab="ett";}else h=old.call(this);
    h=h.replace(/(<div class="subtabs"[^>]*>[\s\S]*?)(<\/div>)/,`$1<button type="button" role="tab" data-ui="extab:ett" aria-selected="${t==="ett"}">Exam timetable</button>$2`);
    if(t!=="ett")return h;
    const tabsOnly=(h.match(/^<div class="subtabs"[\s\S]*?<\/div>/)||[""])[0];
    return tabsOnly+EXAM_TT.map(x=>ettCard(x,{principal:P})).join("");
  };
}
const ETT_STATUS={draft:["Draft","mute"],sent:["Sent to principal","info"],approved:["Approved","acc"],returned:["Returned","warn"],published:["Published","ok"]};
function ettTable(x,filter){
  const rows=(x.rows||[]).filter(filter||(()=>true)).slice().sort((a,b)=>(toDate(a.date)-toDate(b.date))||a.cls.localeCompare(b.cls,undefined,{numeric:true}));
  return table(["Date","Session","Class","Paper","Room","Invigilator"],rows.map(r=>`<tr><td><b>${esc(r.date)}</b></td><td>${r.session}</td><td>${r.cls}</td><td>${esc(r.sub)}</td><td>${esc(r.room)}</td><td>${esc(nameOf(r.invig))}</td></tr>`),720);
}
function ettSeen(x){
  const fac=TEACHERS.filter(t=>x.seen[t.id]).length,stu=STUDENTS.filter(s=>x.seen[s.id]).length;
  return `<span class="sub">Seen by ${fac} of ${TEACHERS.length} faculty and ${stu} of ${STUDENTS.length} students</span>`;
}
function ettCard(x,{principal}){
  const open=S.ui.ettOpen===x.id;
  return card(`<div class="row c" style="justify-content:space-between"><div><b>${esc(x.exam)}</b> ${pill(...ETT_STATUS[x.status])} <span class="sub">${x.from} – ${x.to} · ${(x.rows||[]).length} papers · by ${esc(nameOf(x.by))}</span>${x.status==="published"?"<br>"+ettSeen(x):""}</div>
    <div class="row">${principal&&x.status==="sent"?`<button class="btn sm primary" data-act="ettDecide" data-id="${x.id}" data-v="approved">Approve</button><button class="btn sm" data-act="ettDecide" data-id="${x.id}" data-v="returned">Return</button>`:""}${principal&&x.status==="approved"?`<button class="btn sm primary" data-act="ettDecide" data-id="${x.id}" data-v="published">Publish to all</button>`:""}<button class="btn sm" data-act="ettView" data-id="${x.id}">${open?"Hide":"Show"} papers</button></div></div>
    ${x.comments?note("Comments",esc(x.comments),"amber"):""}${open?ettTable(x):""}`);
}
ACT.ettView=d=>{S.ui.ettOpen=S.ui.ettOpen===d.id?null:d.id;render(true);};
ACT.ettDecide=d=>{
  const x=EXAM_TT.find(e=>e.id===d.id);let c="";
  if(d.v==="returned"){c=prompt("What needs changing?")||"";if(!c){toast("Write a comment to return it");return;}}
  x.status=d.v;if(c)x.comments=c;x.at=TODAY.short;x.history.push(["Today "+now(),S.user.n,{approved:"Approved",returned:"Returned with comments",published:"Published to all faculty and students"}[d.v]]);
  if(d.v==="published")message("All faculty, parents and students",x.exam+" timetable is published","App","exam");
  audit(`Exam timetable ${x.exam}: ${d.v}`,"Staff only");toast({approved:"Approved. Publish it when ready.",returned:"Returned to the in-charge",published:"Published to all faculty and students"}[d.v]);render(true);
};

/* ---------- reports: board switch and per-office scope ---------- */
{
  const old=PAGES.reports.view;
  PAGES.reports.view=function(){
    let h=old.call(this);
    const only={accounts:"Fees",exam:"Exams",hr:"Staff"}[roleKey()];
    if(only)h=h.replace(/<section class="block"><h2>(Attendance|Exams|Fees|Staff|Government and board)<\/h2>[\s\S]*?<\/section>/g,(m,g)=>g===only?m:"");
    return boardSwitch()+h;
  };
}

/* ---------- settings: roles, boards, email ---------- */
{
  const old=PAGES.settings.view;
  PAGES.settings.view=function(){
    const t=tab("settab","roles");
    const own=["roles","boards","email"].includes(t);
    let h;
    if(own){S.ui.settab="safety";h=old.call(this);S.ui.settab=t;}else h=old.call(this);
    h=h.replace(/(<div class="subtabs"[^>]*>)([\s\S]*?)(<\/div>)/,(m,a,b,c)=>a+b.replace(/<button[^>]*data-ui="settab:roles"[^>]*>Roles<\/button>/,`<button type="button" role="tab" data-ui="settab:roles" aria-selected="${t==="roles"}">Roles</button><button type="button" role="tab" data-ui="settab:boards" aria-selected="${t==="boards"}">Boards</button><button type="button" role="tab" data-ui="settab:email" aria-selected="${t==="email"}">Email</button>`)+c);
    const tabsOnly=(h.match(/^<div class="subtabs"[\s\S]*?<\/div>/)||[""])[0];
    if(!own)return h;
    if(t==="roles")return tabsOnly+table(["Login","What they see","Log in as"],[
      ["Director","Everything, view only: dashboard, reports, accounts, transport, attendance, timetable, results, observation, staff, circulars","director / director123"],
      ["Principal","Dashboard, approvals, academics, staff and duties, accounts, circulars, safety, settings","principal / principal123"],
      ["Faculty","My day, schedule, homework, marks, question paper, syllabus, timetable, exam timetable, observation, other works, circulars, leave","EMP-xxx / teacher123"],
      ["+ Class in-charge","Attendance (FN/AN), my class, class circular, parent meetings","given by the principal"],
      ["+ Timetable in-charge","Timetable (edit), substitution and work handover","EMP-104"],["+ Exam timetable in-charge","Exam timetable","EMP-109"],["+ Observer","Classroom observation","EMP-181, EMP-118"],
      ["Parent","Home, attendance, homework, results, exam timetable, bus, circulars, meetings, pickup, chat","ST24037 / parent123"],["Student","My day, timetable, exam timetable, homework, results, library, circulars","ST24082 / student123"],
      ["Office","Reception EMP-210, exam coordinator EMP-220, HR EMP-225, transport EMP-235, gate EMP-240, stores EMP-255","office123"]
    ].map(r=>`<tr><td><b>${r[0]}</b></td><td class="wrap">${r[1]}</td><td class="mono">${r[2]}</td></tr>`),900)+note("No vice-principal","Requests and leave go straight to the principal. Duties are added to a faculty's own login, not given as separate logins.","teal");
    if(t==="boards")return tabsOnly+table(["Class","Board","#Students","Class in-charge"],CLASSES.map(c=>`<tr><td><b>${cl(c)}</b></td><td><select aria-label="Board for ${c}" data-chg="boardOfSet" data-c="${c}"${S.role!=="principal"?" disabled":""}>${opts(["Matric","CBSE"],boardOf(c))}</select></td><td class="num">${STUDENTS.filter(s=>s.cls===c).length}</td><td>${tname((STAFF.find(x=>x.ct===c)||{}).id)}</td></tr>`),620)+note("Fees follow the board",`CBSE classes pay ${inr(BOARD_FEE.CBSE)} more tuition each term. Changing a class's board changes its fee bills.`,"amber");
    const M=MAIL_SETUP;
    return tabsOnly+`<div class="grid split">${card(`<form data-form="mailSave" class="formgrid">
        <div class="field full"><label for="e1">School email address</label><input id="e1" name="from" type="email" value="${esc(M.from||"")}" placeholder="principal@yourschool.org"></div>
        <div class="field"><label for="e2">Mail server (SMTP)</label><input id="e2" name="host" value="${esc(M.host||"")}" placeholder="smtp.gmail.com"></div>
        <div class="field"><label for="e3">Port</label><input id="e3" name="port" type="number" value="${M.port||587}"></div>
        <div class="field"><label for="e4">User name</label><input id="e4" name="user" value="${esc(M.user||"")}"></div>
        <div class="field"><button class="btn primary">Save</button></div></form>`,"sheet")}
      ${note("Not sending yet","The mail password is not stored in this version, so no email leaves the school server. Emails the system would send are kept in the outbox below.","amber")}</div>
      ${block("Outbox",table(["When","To","Subject","Status"],EMAILS.map(e=>`<tr><td>${esc(e.at)}</td><td>${esc(e.toName)}<div class="sub">${esc(e.addr)}</div></td><td class="wrap"><a href="#" data-act="mailView" data-id="${e.id}">${esc(e.subject)}</a></td><td class="sub">${esc(e.status)}</td></tr>`),820),EMAILS.length+" emails")}`;
  };
}
ACT.boardOfSet=(d,el)=>{BOARDS[d.c]=el.value;audit(`Set ${d.c} to ${el.value} board`,"Staff only");toast(cl(d.c)+" is now "+el.value);render(true);};
FORM.mailSave=d=>{Object.assign(MAIL_SETUP,{from:d.from,host:d.host,port:parseInt(d.port,10)||587,user:d.user});audit("Updated email settings","Staff only");toast("Saved");render(true);};
ACT.mailView=d=>{const e=EMAILS.find(x=>x.id===d.id);openModal(()=>modalFrame(esc(e.subject),`<div class="rows"><div><span>To</span><b>${esc(e.toName)} &lt;${esc(e.addr)}&gt;</b></div><div><span>From</span><b>${esc(e.from)}</b></div><div><span>When</span><b>${esc(e.at)}</b></div><div><span>Status</span><b>${esc(e.status)}</b></div></div><p style="margin-top:12px;white-space:pre-wrap">${esc(e.body)}</p>`,{sub:"The email the system would send"}));};
