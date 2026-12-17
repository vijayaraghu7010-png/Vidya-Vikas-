"use strict";
/* =====================================================================
   Principal and office pages, part 2:
   exams and report cards (ch.08), fees and accounts (ch.09),
   parents and messages (ch.10)
   ===================================================================== */

/* ---------------- exams ---------------- */
PAGES.exams={name:"Exams",icon:"doc",mod:"exams",title:"Exams and report cards",sub:"Set up exams, enter marks once, and let the system make totals, grades and report cards.",
  view(){
    const t=tab("extab","setup");
    let body="";
    if(t==="setup"){
      const dates=["24 Nov","25 Nov","26 Nov","27 Nov","28 Nov"],ann=["2 Mar","5 Mar","9 Mar","12 Mar","16 Mar"];
      body=`${table(["Exam","Maximum marks","Dates","Status",""],EXAMS.map(e=>`<tr><td><b>${e.name}</b></td><td class="num">${e.max}</td><td>${e.from} – ${e.to}</td>
          <td>${pill(e.state+(e.deadline?" · closes "+e.deadline:""),e.state==="Locked"?"lock":e.state==="Marks entry"?"warn":"info")}</td>
          <td>${e.id==="ANN"?`<button class="btn sm" data-act="seating">Seating plan</button> <button class="btn sm" data-act="hallTickets">Hall tickets</button>`:""}</td></tr>`),720)}
        ${block("Date sheet · Annual exam",table(["Class",...range(5).map(i=>"Paper "+(i+1))],CLASSES.filter(c=>!c.startsWith("UKG")).map(c=>`<tr><td><b>${cl(c)}</b></td>${SUBJECTS[c].map((s,i)=>`<td>${s}<div class="sub">${ann[i]} · 09:00</div></td>`).join("")}</tr>`),900),"no class sits two papers on one day")}
        ${block("How it works",flow([["Exam set","dates, marks"],["Exam held","seating"],["Marks entered","by teachers"],["Marks locked","after deadline"],["Report card","printed or shared"]],2,"purple"),"Unit Test 2 is at step 3")}`;
      void dates;
    }
    if(t==="marks"){
      const ex=tab("exm","UT2"),E=EXAMS.find(e=>e.id===ex);
      const rows=[];
      CLASSES.forEach(c=>SUBJECTS[c].forEach(s=>{const list=STUDENTS.filter(x=>x.cls===c&&takes(x,s)),n=list.filter(x=>MARKS[x.id][ex][s]!=null).length,locked=!!LOCK[ex][c+"|"+s];
        rows.push(`<tr><td>${cl(c)}</td><td><b>${s}</b></td><td>${tname(teacherFor(c,s))}</td><td class="num">${n} / ${list.length}</td>
          <td>${locked?pill("Locked","lock"):n===list.length?pill("Complete","ok"):pill("Pending","warn")}</td>
          <td>${!locked&&n===list.length&&(roleKey()==="exam"||S.role==="principal")?`<button class="btn sm" data-act="lockMarks" data-k="${c}|${s}" data-ex="${ex}">Lock</button>`:!locked&&n<list.length?`<button class="btn sm" data-act="chaseMarks" data-t="${teacherFor(c,s)}" data-k="${cl(c)} ${s}">Remind teacher</button>`:""}</td></tr>`);}));
      const all=CLASSES.flatMap(c=>SUBJECTS[c].map(s=>c+"|"+s)),lockedN=all.filter(k=>LOCK[ex][k]).length;
      body=`<div class="row">${selectUI("exm","Exam",EXAMS.filter(e=>e.id!=="ANN").map(e=>[e.id,e.name]),"UT2")}
        ${(roleKey()==="exam"||S.role==="principal")&&E.state!=="Locked"?`<button class="btn primary" data-act="lockAll" data-ex="${ex}">Lock all complete</button>`:""}
        ${ex==="UT2"?`<button class="btn" data-act="publishUT2">${PUBLISHED.UT2?"Published to parents":"Publish UT-2 to parents"}</button>`:""}</div>
        <div class="grid g3">${stat("Class-subjects",all.length)}${stat("Locked",lockedN,"marks change after lock needs approval",{bar:pct(lockedN,all.length)})}${stat("Entry deadline",E.deadline||"Closed")}</div>
        ${table(["Class","Subject","Teacher","#Entered","Status",""],rows,820)}`;
    }
    if(t==="analysis"){
      const ex=tab("exa","HY"),E=EXAMS.find(e=>e.id===ex);
      const pass=c=>{const l=STUDENTS.filter(x=>x.cls===c);return pct(l.filter(x=>{const p=examPct(x,ex);return p!=null&&p>=33;}).length,l.length);};
      const subAvg={};CLASSES.forEach(c=>SUBJECTS[c].forEach(s=>{const v=STUDENTS.filter(x=>x.cls===c&&takes(x,s)).map(x=>MARKS[x.id][ex][s]).filter(v=>v!=null);if(!v.length)return;(subAvg[s]=subAvg[s]||[]).push(...v.map(m=>m/E.max*100));}));
      const sa=Object.entries(subAvg).map(([s,v])=>[s,avgOf(v)]).sort((a,b)=>a[1]-b[1]);
      const help=STUDENTS.filter(x=>{const p=examPct(x,ex);return p!=null&&p<45;}).sort((a,b)=>examPct(a,ex)-examPct(b,ex));
      body=`<div class="row">${selectUI("exa","Exam",EXAMS.filter(e=>e.id!=="ANN").map(e=>[e.id,e.name]),"HY")}</div>
        <div class="grid g2">
          ${block("Pass percentage by class",card(bars(CLASSES.map(c=>[c,pass(c)]),{min:0,max:100,tone:"purple",fmt:v=>Math.round(v),hi:-1})))}
          ${block("Subject averages",card(hbars(sa.map(([s,v])=>({label:s,value:v,show:v+"%",tone:v<55?"red":v<65?"orange":"purple"})),true)),"weakest first")}
        </div>
        ${block("Students who need extra help",table(["Student","Class","#Score","Weakest subject",""],help.slice(0,10).sort(alpha).map(x=>{const w=subsOf(x).map(s=>[s,MARKS[x.id][ex][s]]).filter(v=>v[1]!=null).sort((a,b)=>a[1]-b[1])[0];
          return `<tr data-student="${x.id}" tabindex="0"><td><b>${esc(x.name)}</b></td><td>${x.cls}</td><td class="num" style="color:var(--red);font-weight:600">${examPct(x,ex)}%</td><td>${w?w[0]+" · "+w[1]+"/"+E.max:"—"}</td><td><button class="btn sm" data-act="remedial" data-sid="${x.id}">Add to remedial</button></td></tr>`;}),640),"below 45%")}`;
    }
    if(t==="cards"){
      const c=tab("rcc","5-B"),list=STUDENTS.filter(x=>x.cls===c);
      const sid=list.some(x=>x.id===S.ui.rcs)?S.ui.rcs:list[0].id;
      body=`<div class="row">${classPicker("rcc","5-B")}<div class="field"><label for="ui-rcs">Student</label><select id="ui-rcs" data-set="rcs">${opts(list.map(x=>[x.id,x.roll+". "+x.name]),sid)}</select></div>
        <button class="btn primary" data-act="openReport" data-sid="${sid}">Print view</button><button class="btn" data-act="shareClass" data-cls="${c}">Share all of ${cl(c)} to parents</button></div>
        ${reportCard(sById(sid))}`;
    }
    return `${subtabs("extab",[["setup","Exams and date sheet"],["marks","Marks entry and lock"],["analysis","Result analysis"],["cards","Report cards"]])}${body}
      ${t==="setup"?note("CBSE and State Board notes","<ul><li>CBSE: the marks or grade pattern your board directs. For Classes 10 and 12, the candidate list and internal marks are prepared for the board from the same records.</li><li>State board: marks-based unit tests and term exams. Formats differ by state; the report card template is set once.</li></ul>","purple"):""}`;
  }};
ACT.lockMarks=d=>{LOCK[d.ex][d.k]=true;audit(`Locked ${d.ex} marks for ${d.k}`);toast("Locked. Any change now needs the exam coordinator's approval");render(true);};
ACT.lockAll=d=>{let n=0;CLASSES.forEach(c=>SUBJECTS[c].forEach(s=>{const k=c+"|"+s;if(LOCK[d.ex][k])return;if(STUDENTS.filter(x=>x.cls===c).every(x=>!takes(x,s)||MARKS[x.id][d.ex][s]!=null)){LOCK[d.ex][k]=true;n++;}}));audit(`Locked ${n} complete class-subjects for ${d.ex}`);toast(n+" complete class-subjects locked");render(true);};
ACT.chaseMarks=d=>{message(tname(d.t),`${d.k}: unit test 2 marks are pending (closes 5 Dec)`,"App","marks");toast("Reminder sent to "+tname(d.t));};
ACT.publishUT2=()=>{PUBLISHED.UT2=!PUBLISHED.UT2;audit((PUBLISHED.UT2?"Published":"Unpublished")+" UT-2 results");toast(PUBLISHED.UT2?"UT-2 marks visible in the parent and student app":"UT-2 marks hidden from parents");render(true);};
ACT.remedial=d=>{audit("Added "+d.sid+" to remedial group");toast(sname(d.sid)+" added to the remedial group · parent told");};
ACT.shareClass=d=>{const n=STUDENTS.filter(x=>x.cls===d.cls).length;if(rule("report"))STUDENTS.filter(x=>x.cls===d.cls).forEach(x=>message(x.father,"Term 1 report card is ready","App + e-mail","report"));audit("Shared report cards of "+d.cls);toast(n+" report cards shared to the parent app");};
ACT.seating=()=>openModal(()=>{const rooms=["Hall A","Hall B","Rm 17","Rm 18","Rm 19","Rm 21"];let i=0;
  return modalFrame("Seating plan · Annual exam",table(["Room","Class","Roll numbers","Invigilator"],CLASSES.filter(c=>!c.startsWith("UKG")).map(c=>{const n=STUDENTS.filter(x=>x.cls===c).length;return `<tr><td><b>${rooms[i%rooms.length]}</b></td><td>${cl(c)}</td><td>1 – ${n}</td><td>${tname(TEACHERS[(i++*5)%TEACHERS.length].id)}</td></tr>`;}),480)+`<p class="sub">Classes are mixed across rooms so neighbours sit different papers.</p>`,{actions:`<button class="btn primary" data-act="print">Print</button>`});});
ACT.hallTickets=()=>openModal(()=>modalFrame("Hall tickets · Class 10-A",`<div class="grid g2">${STUDENTS.filter(x=>x.cls==="10-A").slice(0,4).map(x=>card(`<div class="row c" style="justify-content:space-between"><div><b>${esc(x.name)}</b><div class="sub">${x.id} · ${cl(x.cls)} · roll ${x.roll}</div><div class="sub">Annual exam · 2–16 Mar 2027 · Hall A</div></div>${qr(x.id+"ht",64)}</div>`)).join("")}</div><p class="sub">Showing 4 of ${STUDENTS.filter(x=>x.cls==="10-A").length}.</p>`,{actions:`<button class="btn primary" data-act="print">Print all</button>`}),{wide:true});

/* ---------------- fees and accounts ---------------- */
PAGES.fees={name:"Fees",icon:"money",mod:"fees",title:"Fees and accounts",sub:"Know where every rupee stands, today.",
  view(){
    const t=tab("ftab","overview");
    const term=TERMS[2];
    const billedT3=sum(STUDENTS.map(s=>termBill(s,"T3"))),paidT3=sum(STUDENTS.map(s=>termPaid(s,"T3")));
    const billedAll=sum(STUDENTS.map(s=>feeOf(s).total)),paidAll=sum(PAYMENTS.map(p=>p.amount));
    const overdueFams=[...new Set(STUDENTS.filter(s=>feeOf(s).overdue>0).map(s=>s.fam))];
    let body="";
    if(t==="overview"){
      const byMode=MODES.map(m=>[m,sum(PAYMENTS.filter(p=>p.mode===m).map(p=>p.amount))]),tot=sum(byMode.map(x=>x[1]));
      const coll=pct(paidAll,billedAll);
      body=`<div class="grid split">
        ${block("Collection this year",card(`<div class="donut">${donut([{v:coll,c:"green"}],coll+"%","collected","",false)}<div style="flex:1;min-width:220px">${hbars(byMode.map(([m,v],i)=>({label:m,value:pct(v,tot),show:Math.round(pct(v,tot))+"%",tone:["green","blue","purple","orange"][i]})),true)}</div></div>`))}
        <div class="grid" style="align-content:start">
          ${stat("Outstanding",lakh(billedAll-paidAll),"including Term 3 due "+term.due.replace(" 2026",""),{tone:"red"})}
          ${stat("Overdue more than 30 days",overdueFams.length+" families","Term 2 dues since 10 Aug",{tone:"amber"})}
          ${stat("Reminders sent",REMINDERS.sent,"this term",{tone:"teal"})}
        </div></div>
      ${block("Term-wise",table(["Term","Window","Due date","#Billed","#Received","Collected"],TERMS.map(x=>{const b=sum(STUDENTS.map(s=>termBill(s,x.id))),r=sum(STUDENTS.map(s=>termPaid(s,x.id))),p=pct(r,b);
        return `<tr><td><b>${x.name}</b></td><td class="sub">${x.window}</td><td>${x.due}</td><td class="num">${inr(b)}</td><td class="num">${inr(r)}</td><td style="min-width:150px"><div class="meter t-${p>95?"green":p>50?"amber":"red"}"><i style="width:${p}%"></i></div><span class="sub">${p}%</span></td></tr>`;}),720))}
      ${block("How it works",flow([["Fee set","for each class"],["Bill created","per family"],["Parent told","by message"],["Payment made","online or counter"],["Receipt issued","automatically"]],5,"green"))}`;
      void billedT3;void paidT3;
    }
    if(t==="structure"){
      body=`${table(["Level","Classes","#Tuition / term","#Transport / term","#Books (Term 1)","#Activity (Term 1)","#Year, without bus"],Object.entries(FEE_STRUCT).map(([lv,f])=>`<tr><td><b>${lv[0].toUpperCase()+lv.slice(1)}</b></td><td class="sub">${CLASSES.filter(c=>LEVEL(c)===lv).join(", ")}</td><td class="num">${inr(f.tuition)}</td><td class="num">${inr(TRANSPORT_TERM)}</td><td class="num">${inr(f.books)}</td><td class="num">${inr(f.activity)}</td><td class="num"><b>${inr(f.tuition*3+f.books+f.activity)}</b></td></tr>`),900)}
        ${block("Instalments and due dates",table(["Instalment","Covers","Due date","Late fee"],TERMS.map(x=>`<tr><td><b>${x.name}</b></td><td>${x.window}</td><td>${x.due}</td><td>₹250 after the due date</td></tr>`),560))}
        <div class="grid g3">${note("Family billing",`Brothers and sisters are billed together. The second child gets ${SIBLING_DISCOUNT*100}% off tuition.`,"green")}${note("RTE seats","Students admitted under RTE are marked fee-exempt.","blue")}${note("Concessions","Need the principal's approval, and every approval is recorded.","purple")}</div>
        ${note("CBSE and State Board notes","Some states regulate school fees. The structure is set within the approved limits.","green")}`;
    }
    if(t==="collect"){
      const sid=S.ui.fsid||"ST24037",st=sById(sid),f=feeOf(st),due=f.overdue||f.upcoming;
      body=`<div class="grid split">${block("Collect at the counter",card(`<form data-form="collect" class="formgrid">
          <div class="field full"><label for="f1">Student</label><select id="f1" name="sid" data-set="fsid">${studentOptions(STUDENTS,sid)}</select></div>
          <div class="field"><label for="f2">Term</label><select id="f2" name="term">${opts(TERMS.map(x=>[x.id,x.name]),f.overdue?"T2":"T3")}</select></div>
          <div class="field"><label for="f3">Amount (₹)</label><input id="f3" name="amount" type="number" min="1" style="width:100%" value="${due}"></div>
          <div class="field"><label for="f4">Mode</label><select id="f4" name="mode">${opts(MODES,MODES[3])}</select></div>
          <div class="field"><button class="btn primary">Take payment and print receipt</button></div></form>`,"sheet"))}
        ${block("This family",card(`<div class="rows">${famOf(st.fam).map(c=>{const g=feeOf(c);return `<div><span>${esc(c.name)} · ${c.cls}</span><b>${g.bal?inr(g.bal)+" due":"Paid up"}</b></div>`;}).join("")}<div><span>Status</span><b>${pill(f.status,f.overdue?"bad":f.upcoming?"warn":"ok")}</b></div></div>`))}</div>
        ${block("Latest receipts",table(["Receipt","Date","Student","Term","Mode","#Amount"],PAYMENTS.slice().reverse().slice(0,12).map(p=>`<tr><td class="mono"><a href="#" data-act="receipt" data-rc="${p.rc}">${p.rc}</a></td><td>${p.date}</td><td>${esc(sname(p.sid))} <span class="sub">${p.sid}</span></td><td>${p.term}</td><td class="sub">${p.mode}</td><td class="num">${inr(p.amount)}</td></tr>`),760))}`;
    }
    if(t==="dues"){
      const fams=[...new Set(STUDENTS.map(s=>s.fam))].map(fid=>{const kids=famOf(fid);return{fid,kids,over:sum(kids.map(k=>feeOf(k).overdue)),up:sum(kids.map(k=>feeOf(k).upcoming))};}).filter(x=>x.over||x.up).sort((a,b)=>b.over-a.over||b.up-a.up);
      const show=tab("fdue","over")==="over"?fams.filter(x=>x.over):fams;
      body=`<div class="row">${selectUI("fdue","Show",[["over","Overdue (Term 2)"],["all","Overdue and Term 3 due"]],"over")}<button class="btn primary" data-act="remindAll" data-n="${show.length}">Send reminder to ${show.length} families</button></div>
        ${table(["Family","Children","#Overdue","Days overdue","#Term 3 due",""],show.map(x=>`<tr><td><b>${esc(x.kids[0].father)}</b><div class="sub mono">${x.kids[0].phone}</div></td><td>${x.kids.map(k=>esc(k.first)+" ("+k.cls+")").join(", ")}</td>
          <td class="num"${x.over?' style="color:var(--red);font-weight:600"':""}>${x.over?inr(x.over):"—"}</td><td class="num">${x.over?"115":"—"}</td><td class="num">${x.up?inr(x.up):"—"}</td><td><button class="btn sm" data-act="remindFam" data-fid="${x.fid}">Remind</button></td></tr>`),820)}
        <p class="sub">Reminders go by WhatsApp, SMS and app before and after the due date, within quiet hours.</p>`;
    }
    if(t==="conc"){
      body=`${card(`<form data-form="concession" class="formgrid"><div class="field full"><label for="k1">Student</label><select id="k1" name="sid">${studentOptions()}</select></div>
          <div class="field"><label for="k2">Amount off Term 3 (₹)</label><input id="k2" name="amount" type="number" min="100" style="width:100%" value="2000"></div>
          <div class="field full"><label for="k3">Reason</label><input id="k3" name="reason" placeholder="e.g. ward of staff, financial hardship"></div>
          <div class="field"><button class="btn primary">Request concession</button></div></form>`,"sheet")}
        ${table(["Request","Details","Status","Time limit","Action"],approvalRows(APPROVALS.filter(a=>a.type==="concession")),980)}
        ${block("Concessions given",table(["Student","Reason","#Amount"],Object.entries(CONCESSIONS).map(([id,c])=>`<tr><td>${esc(sname(id))} · ${id}</td><td>${esc(c.reason)}</td><td class="num">${inr(c.amount)}</td></tr>`),480))}`;
    }
    if(t==="accounts"){
      const today=PAYMENTS.filter(p=>p.date==="Today"),exp=EXPENSES.filter(e=>e.date==="Today");
      body=`<div class="grid g3">${stat("Collected today",inr(sum(today.map(p=>p.amount))),today.length+" receipts")}${stat("Spent today",inr(sum(exp.map(e=>e.amount))),exp.length+" bills")}${stat("Net today",inr(sum(today.map(p=>p.amount))-sum(exp.map(e=>e.amount))))}</div>
        <div class="grid g2">${block("Daily collection by mode",table(["Mode","#Receipts","#Amount"],MODES.map(m=>{const l=today.filter(p=>p.mode===m);return `<tr><td>${m}</td><td class="num">${l.length}</td><td class="num">${inr(sum(l.map(p=>p.amount)))}</td></tr>`;}),360))}
        ${block("Add an expense",card(`<form data-form="expense" class="formgrid"><div class="field"><label for="x1">Head</label><input id="x1" name="head" required></div><div class="field"><label for="x2">Vendor</label><input id="x2" name="vendor"></div><div class="field"><label for="x3">Amount (₹)</label><input id="x3" name="amount" type="number" min="1" style="width:100%"></div><div class="field"><button class="btn primary">Add</button></div></form>`,"sheet"))}</div>
        ${block("Expenses and vendor bills",table(["Date","Head","Vendor","Mode","#Amount"],EXPENSES.map(e=>`<tr><td>${e.date}</td><td><b>${esc(e.head)}</b></td><td>${esc(e.vendor)}</td><td class="sub">${e.mode}</td><td class="num">${inr(e.amount)}</td></tr>`),640))}
        <div class="row"><button class="btn" data-act="exportAccounts">Export to accounting software (CSV)</button></div>`;
    }
    return `${subtabs("ftab",[["overview","Overview"],["structure","Fee structure"],["collect","Collect and receipts"],["dues","Dues and reminders"],["conc","Concessions"],["accounts","Daily accounts"]])}${body}`;
  }};
FORM.collect=d=>{const amt=parseInt(d.amount,10);if(!amt||amt<1){toast("Enter an amount");return;}const s=sById(d.sid);const p={rc:"R-"+(RECEIPT_SEQ++),sid:s.id,fam:s.fam,term:d.term,amount:amt,date:"Today",mode:d.mode};PAYMENTS.push(p);if(rule("paid"))message(s.father,`Received ${inr(amt)} for ${s.first}. Receipt ${p.rc}`,"App + e-mail","paid");audit(`Collected ${inr(amt)} from ${s.id} (${p.rc})`);ACT.receipt({rc:p.rc});};
ACT.remindFam=d=>{const k=famOf(d.fid)[0];REMINDERS.sent++;message(k.father,"Fee reminder: please pay the balance","WhatsApp + SMS + app","feedue");audit("Sent fee reminder to "+d.fid);toast("Reminder sent by WhatsApp, SMS and app");render(true);};
ACT.remindAll=d=>{const n=parseInt(d.n,10);REMINDERS.sent+=n;message(n+" families","Fee reminder: please pay the balance","WhatsApp + SMS + app","feedue");audit("Sent "+n+" fee reminders");toast(n+" reminders sent");render(true);};
FORM.concession=d=>{const amt=parseInt(d.amount,10);if(!amt||!d.reason){toast("Enter an amount and a reason");return;}newApproval("concession",`Fee concession ${inr(amt)} on Term 3 tuition`,["accounts","principal"],"2 working days",{sid:d.sid,amount:amt,reason:d.reason});toast("Sent for approval");render(true);};
FORM.expense=d=>{const a=parseInt(d.amount,10);if(!d.head||!a){toast("Enter a head and an amount");return;}EXPENSES.unshift({date:"Today",head:d.head,vendor:d.vendor||"—",amount:a,mode:"Bank transfer"});audit("Added expense "+d.head);toast("Expense added");render(true);};
ACT.exportAccounts=()=>csvDownload("school-accounts-today.csv",["Type","Date","Reference","Party","Mode","Amount"],[...PAYMENTS.filter(p=>p.date==="Today").map(p=>["Receipt","3 Dec 2026",p.rc,sname(p.sid),p.mode,p.amount]),...EXPENSES.filter(e=>e.date==="Today").map(e=>["Expense","3 Dec 2026",e.head,e.vendor,e.mode,-e.amount])]);

/* ---------------- parents and messages ---------------- */
PAGES.messages={name:"Messages",icon:"bell",mod:"parents",title:"Parents and messages",sub:"The right message to the right parents.",
  view(){
    const t=tab("mtab","notices");
    let body="";
    if(t==="notices")body=table(["Notice","Audience","Channels","Sent","Read by"],NOTICES.map(n=>`<tr><td class="wrap"><span class="tag">${esc(n.tag)}</span><br><b>${esc(n.title)}</b><div class="sub">${esc(n.body)}</div></td><td>${esc(n.aud)}</td><td class="sub">${n.ch.join(", ")}</td><td>${n.date}<div class="sub">${esc(n.by)}</div></td>
      <td style="min-width:140px"><div class="meter"><i style="width:${pct(n.read,n.total)}%"></i></div><span class="sub">${n.read} of ${n.total}</span></td></tr>`),900);
    if(t==="compose"){
      const aud=["All parents","All staff","Everyone",...CLASSES.map(cl),...ROUTES.map(r=>"Route "+r.id)];
      body=`<div class="grid split">${card(`<form data-form="notice" class="formgrid">
          <div class="field full"><label for="n1">Title</label><input id="n1" name="title" required></div>
          <div class="field full"><label for="n2">Message</label><textarea id="n2" name="body" required></textarea></div>
          <div class="field"><label for="n3">Send to</label><select id="n3" name="aud">${opts(aud)}</select></div>
          <div class="field"><label for="n4">Language</label><select id="n4" name="lang">${opts(["English","Hindi","Kannada","Tamil","Telugu","Marathi"])}</select></div>
          <div class="field full"><span class="flabel">Channels</span><div class="checks">${["App","SMS","WhatsApp","Email"].map((c,i)=>`<label><input type="checkbox" name="ch_${c}"${i<2?" checked":""}> ${c}</label>`).join("")}</div></div>
          <div class="field full"><label class="checks"><input type="checkbox" name="emergency"> Emergency: send to everyone on all channels, even in quiet hours</label></div>
          <div class="field"><button class="btn primary">Send notice</button></div></form>`)}
        <div class="block">${note("Quiet hours",`Parents are not messaged between ${QUIET.from} and ${QUIET.to}. Messages sent then wait until morning, except emergencies.`,"pink")}
          ${note("SMS rules in India","SMS needs a registered sender and approved message templates (DLT). The school does this once.","pink")}
          ${note("Saved for the record","Every notice is saved with its date and audience, and you can see who has read it.","pink")}</div></div>`;
    }
    if(t==="auto")body=`${table(["When","Who is told","How","On"],AUTO_RULES.map((r,i)=>`<tr><td><b>${r.when}</b></td><td>${r.who}</td><td>${r.how}</td><td><input type="checkbox" aria-label="${esc(r.when)}" data-chg="toggleRule" data-i="${i}"${r.on?" checked":""}${r.k==="emergency"?" disabled":""}></td></tr>`),640)}
      ${block("Sent today",MSG_LOG.length?table(["Time","To","Message","Channel"],MSG_LOG.map(m=>`<tr><td class="mono">${m.at}</td><td>${esc(m.to)}</td><td class="wrap">${esc(m.text)}</td><td class="sub">${m.ch}</td></tr>`),620):`<p class="sub">Nothing sent yet in this session. Mark a child absent in the teacher portal, collect a fee, or post homework to see messages appear.</p>`)}`;
    if(t==="ptm"){
      const rows=TEACHERS.filter(x=>x.ct).map(x=>{const b=PTM.slots.filter(s=>PTM.booked[x.id+"|"+s]).length;return `<tr><td><b>${esc(x.n)}</b></td><td>${cl(x.ct)}</td><td class="num">${b} / ${PTM.slots.length}</td><td style="min-width:140px"><div class="meter"><i style="width:${pct(b,PTM.slots.length)}%"></i></div></td><td class="num">${Object.keys(PTM.notes).filter(k=>k.startsWith(x.id)).length}</td></tr>`;});
      body=`${note("Next parent-teacher meeting",`${PTM.date} · 09:00 to 10:40 · 10-minute slots booked by parents in the app. Teachers keep notes.`,"pink")}${table(["Class teacher","Class","#Slots booked","","#Notes"],rows,620)}`;
    }
    if(t==="events")body=table(["Event","Date","For","#Consent given","#Declined","#Waiting",""],EVENTS.map(e=>{const all=STUDENTS.filter(s=>e.cls==="all"||e.cls.includes(s.cls)),c=CONSENT[e.id];const y=all.filter(s=>c[s.id]===true).length,n=all.filter(s=>c[s.id]===false).length;
      return `<tr><td><b>${esc(e.title)}</b></td><td>${e.date}</td><td class="sub">${e.cls==="all"?"Whole school":e.cls.join(", ")}</td><td class="num">${y}</td><td class="num">${n}</td><td class="num">${all.length-y-n}</td><td><button class="btn sm" data-act="chaseConsent" data-id="${e.id}" data-n="${all.length-y-n}">Remind waiting parents</button></td></tr>`;}),860);
    return `${subtabs("mtab",[["notices","Notices"],["compose","Send a notice"],["auto","Automatic messages"],["ptm","Parent meetings"],["events","Events and consent"]])}${body}`;
  }};
FORM.notice=d=>{
  if(!d.title||!d.body){toast("Add a title and a message");return;}
  const ch=d.emergency?["App","SMS","WhatsApp","Email"]:["App","SMS","WhatsApp","Email"].filter(c=>d["ch_"+c]);
  if(!ch.length){toast("Choose at least one channel");return;}
  const aud=d.emergency?"Everyone":d.aud;
  const total=aud==="All parents"?new Set(STUDENTS.map(s=>s.fam)).size:aud==="All staff"?STAFF.length:aud==="Everyone"?new Set(STUDENTS.map(s=>s.fam)).size+STAFF.length:aud.startsWith("Route")?STUDENTS.filter(s=>"Route "+s.route===aud).length:STUDENTS.filter(s=>cl(s.cls)===aud).length;
  NOTICES.unshift({id:"N-"+(89+NOTICES.length-6),title:d.title,body:d.body,tag:d.emergency?"Emergency":"Notice",aud,ch,date:"Today, "+now(),by:S.user.n,read:0,total});
  message(aud,d.title,ch.join(" + "),d.emergency?"emergency":"notice");
  audit("Sent notice to "+aud,"Open");S.ui.mtab="notices";toast(`Sent to ${total} ${aud==="All staff"?"staff":"recipients"} by ${ch.join(", ")}${d.lang!=="English"?" in "+d.lang:""}`);render(true);
};
ACT.toggleRule=(d,el)=>{AUTO_RULES[d.i].on=el.checked;audit((el.checked?"Turned on":"Turned off")+" automatic message: "+AUTO_RULES[d.i].when,"Staff only");toast(AUTO_RULES[d.i].when+": "+(el.checked?"on":"off"));};
ACT.chaseConsent=d=>{message(d.n+" parents","Please give consent for "+EVENTS.find(e=>e.id===d.id).title,"App","consent");toast("Reminder sent to "+d.n+" parents");};
