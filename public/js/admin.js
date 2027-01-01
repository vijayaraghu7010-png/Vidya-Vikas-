"use strict";
/* =====================================================================
   Principal and office pages, part 1:
   dashboard (ch.14), approvals (ch.18), admissions (ch.05),
   student records and certificates (ch.06), teaching (ch.07)
   ===================================================================== */

/* ---------------- principal's dashboard ---------------- */
PAGES.dash={name:"Dashboard",icon:"home",mod:"core",
  title:()=>S.role==="principal"?"Good morning, Principal":"Good morning, "+S.user.n.split(" ")[0],
  sub:`${TODAY.long} · ${TODAY.term}`,
  view(){
    if(S.role==="principal")return dashToday();
    const t=todayStats();
    const feesToday=PAYMENTS.filter(p=>p.date==="Today");
    const waiting=APPROVALS.filter(a=>a.status!=="done");
    const openInc=INCIDENTS.filter(i=>i.status!=="Closed");
    const hist=[...ATT_HISTORY.slice(1),["Today",t.p]];
    const needs=[
      ...waiting.slice(0,4).map(a=>({c:a.late?"red":"purple",t:a.title,w:a.late?"past time limit":a.sla,go:"approvals"})),
      ...t.unmarked.map(c=>({c:"orange",t:`Attendance not marked: ${cl(c)}`,w:"reminded 08:40",act:`data-act="remind" data-cls="${c}"`,btn:"Remind"})),
      ...Object.keys(STAFF_TODAY).filter(id=>STAFF_TODAY[id].state!=="Late").map(id=>({c:"blue",t:`Cover for ${tname(id)} (${STAFF_TODAY[id].state.toLowerCase()})`,w:subsFilled(id),go:"substitution"})),
      {c:"mute",t:"Fire-drill checklist due this week",w:"Fri"}
    ];
    const buses=ROUTES.filter(r=>r.status!=="Reached school").length;
    const boarded=Object.keys(BOARDED).length;
    return `
    <div class="grid g5">
      ${stat("Attendance today",t.p+"%",(t.p-95.6>=0?"+":"")+round1(t.p-95.6)+" vs yesterday",{tone:"green"})}
      ${stat("Classes unmarked",t.unmarked.length,t.unmarked.length?"reminded 08:40":"all registers in",{tone:"orange"})}
      ${stat("Fees collected today",lakh(sum(feesToday.map(p=>p.amount))),feesToday.length+" receipts",{tone:"teal"})}
      ${stat("Approvals waiting",waiting.length,waiting.filter(a=>a.late).length+" past time limit",{tone:"purple"})}
      ${stat("Open incidents",openInc.length,openInc.length?openInc[0].sev.toLowerCase()+", "+openInc[0].status.toLowerCase():"none",{tone:"red"})}
    </div>
    <div class="grid split3">
      ${block("Attendance, last 10 school days",card(bars(hist,{target:95,min:88,max:100,tone:"teal",fmt:v=>Math.round(v)})+`<div class="foot"><span>Whole school · present or late</span><span>${t.pres} of ${t.tot} present in marked classes</span></div>`))}
      ${block("Needs you today",card(`<div class="list">${needs.map(n=>`<div class="t-${n.c}"><span class="dot"></span><div class="grow">${esc(n.t)}</div><span class="sub">${esc(n.w)}</span>${n.go?`<button class="btn sm" data-go="${n.go}">Open</button>`:n.act?`<button class="btn sm" ${n.act}>${n.btn}</button>`:""}</div>`).join("")}</div>`))}
      <div class="block"><h2>Transport and health</h2>
        ${card(`<b>Transport</b><div class="rows"><div><span>Buses</span><b>${ROUTES.length-buses} / ${ROUTES.length} reached</b></div><div><span>Delayed</span><b style="color:var(--amber)">${ROUTES.filter(r=>r.eta).map(r=>r.id+" · "+r.eta+" min").join(", ")||"none"}</b></div><div><span>Boarded</span><b>${boarded} students</b></div></div>`,"sheet")}
        ${card(`<b>Health room</b><div class="rows"><div><span>Visits today</span><b>${HEALTH.length}</b></div><div><span>Sent home</span><b>${HEALTH.filter(h=>h.home).length}</b></div><div><span>Cluster alert</span><b style="color:var(--green)">none</b></div></div>`,"sheet")}
      </div>
    </div>
    ${block("The system at a glance",`<div class="tiles">${MODULE_INFO.filter(m=>m[0]!=="hostel").map(([k,name,,tone])=>{const go={admissions:"admissions",teaching:"attendance",exams:"exams",fees:"fees",parents:"messages",safety:"gate",staff:"staff",services:"library"}[k];
      const fig={admissions:[APPLICATIONS.filter(a=>a.stage<4).length,"applications in progress"],teaching:[t.p+"%","present today"],exams:[EXAMS[2].name,"marks entry closes "+EXAMS[2].deadline],fees:[pct(sum(PAYMENTS.map(p=>p.amount)),sum(STUDENTS.map(s=>feeOf(s).total)))+"%","of the year's fees collected"],parents:[NOTICES.length,"notices this term"],safety:[VISITORS.filter(v=>!v.out).length,"visitors on campus"],staff:[Object.keys(STAFF_TODAY).length,"staff away or late"],services:[ISSUES.filter(i=>!i.ret&&i.issued>LIB_DAYS).length,"library books overdue"]}[k];
      return `<button class="tile t-${tone}${MODULES[k]?"":" off"}" ${MODULES[k]?`data-go="${go}"`:""}><header>${name}</header><div><b>${fig[0]}</b>${MODULES[k]?fig[1]:"switched off in settings"}</div></button>`;}).join("")}</div>`,"eight modules on one shared record")}
    ${block("Example: a child is absent from school",flow([["Teacher marks absent","in the app, period 1"],["Record saved","attendance updated"],["Parent told","SMS or app message"],["Bus informed","seat marked empty"],["Report updated","monthly percentage"]],5,"blue"),"what happens automatically, today")}
    ${block("Automatic messages sent today",MSG_LOG.length?table(["Time","To","Message","Channel"],MSG_LOG.slice(0,6).map(m=>`<tr><td class="mono">${m.at}</td><td>${esc(m.to)}</td><td class="wrap">${esc(m.text)}</td><td class="sub">${m.ch}</td></tr>`),600):card(`<p class="sub">Messages appear here as teachers mark attendance, notices go out and fees are paid.</p>`,"sheet"))}`;
  }};
function subsFilled(id){const sl=teacherSlots(id)[TODAY.day];const ps=Object.keys(sl);const done=ps.filter(p=>SUBS[sl[p].cls+"|"+p]).length;return `${done} of ${ps.length} periods covered`;}
ACT.remind=d=>{message("Class teacher, "+cl(d.cls),"Attendance for "+cl(d.cls)+" is not marked yet","App","unmarked");audit("Reminded "+d.cls+" to mark attendance","Staff only");toast("Reminder sent to the class teacher and coordinator");render(true);};

/* ---------------- approvals ---------------- */
PAGES.approvals={name:"Approvals",icon:"tick",mod:"core",title:"Approvals",sub:"Requests that someone senior must accept, with the time limit for each.",
  view(){
    const mine=APPROVALS.filter(a=>S.role==="principal"||a.chain.includes(roleKey()));
    const t=tab("aptab","wait");
    const list=t==="wait"?mine.filter(a=>a.status!=="done"):mine.filter(a=>a.status==="done");
    return `${subtabs("aptab",[["wait",`Waiting (${mine.filter(a=>a.status!=="done").length})`],["done","Decided"],["rules","Time limits"]])}
      ${t==="rules"?table(["Request","Time limit"],APPROVAL_RULES.map(r=>`<tr><td><b>${r[0]}</b></td><td>${r[2]}</td></tr>`),420)
        :table(["Request","Details","Status","Time limit","Action"],approvalRows(list))}
      ${t==="wait"?note("Every approval is recorded","Each decision is saved with the name, role and time, and the requester is told in the app. See Settings → audit log.","purple"):""}`;
  }};

/* ---------------- admissions ---------------- */
PAGES.admissions={name:"Admissions",icon:"cap",mod:"admissions",title:"Admissions",sub:"From the first enquiry to a child on the class list.",
  view(){
    const t=tab("admtab","funnel");
    let body="";
    if(t==="funnel"){
      const max=FUNNEL.length?FUNNEL[0][1]:0,tones=["teal","blue","purple","orange","green"];
      body=`${FUNNEL.length>=5?`<div class="grid split">
        ${block("Admissions funnel",card(hbars(FUNNEL.map(([l,v],i)=>({label:l,value:v,max,tone:tones[i]})))),"Grade 1 intake, seat target 180 · season so far")}
        ${block("Conversion",card(`<div class="rows"><div><span>Enquiry to admit</span><b>${pct(FUNNEL[4][1],FUNNEL[0][1])}%</b></div><div><span>Tour to application</span><b>${pct(FUNNEL[2][1],FUNNEL[1][1])}%</b></div><div><span>Offer to admit</span><b>${pct(FUNNEL[4][1],FUNNEL[3][1])}%</b></div><div><span>Best source</span><b style="color:var(--accent-ink)">Referral</b></div></div>`,"sheet"))}
      </div>`:note("No admissions activity yet","Enquiries, tours and offers appear here once the admissions season begins.","mute")}
      ${block("Seats and waitlist","2027-28"&&table(["Grade","#Seats","#Filled","#Left","#RTE seats","#RTE filled","#Waitlist",""],SEATS.map((s,i)=>`<tr><td><b>${s.grade}</b></td><td class="num">${s.cap}</td><td class="num">${s.filled}</td><td class="num"><b>${s.cap-s.filled}</b></td><td class="num">${s.rte}</td><td class="num">${s.rteFilled}</td><td class="num">${s.wait}</td><td>${s.cap>s.filled&&s.wait?`<button class="btn sm" data-act="offerWait" data-i="${i}">Offer next on waitlist</button>`:pill(s.cap===s.filled?"Full":"No waitlist","mute")}</td></tr>`),720),"session 2027-28 · RTE seats tracked separately")}
      ${block("How it works",flow([["Enquiry","follow-up set"],["Apply online","form and papers"],["Documents checked","by office"],["Offer sent","with last date"],["Seat confirmed","seat confirmed"],["Admitted","record created"]],6,"teal"))}
      ${note("CBSE and State Board notes","<ul><li>Age limits for each class follow your board and state rules. They are set once for each class.</li><li>Seats reserved under RTE are tracked separately from other seats.</li><li>A copy of each document is kept as your education department requires.</li></ul>")}`;
    }
    if(t==="enq"){
      body=`${card(`<form data-form="enquiry" class="formgrid">
          <div class="field"><label for="e1">Child's name</label><input id="e1" name="child" required></div>
          <div class="field"><label for="e2">Parent's name</label><input id="e2" name="parent" required></div>
          <div class="field"><label for="e3">Phone</label><input id="e3" name="phone" placeholder="+91" required></div>
          <div class="field"><label for="e4">Grade</label><select id="e4" name="grade">${opts(SEATS.map(s=>s.grade))}</select></div>
          <div class="field"><label for="e5">Source</label><select id="e5" name="source">${opts(["Walk-in","Phone","Website","Referral"])}</select></div>
          <div class="field"><label for="e6">Follow-up date</label><input id="e6" name="follow" type="date" value="${isoPlus(2)}"></div>
          <div class="field"><button class="btn primary">Add enquiry</button></div></form>`,"sheet")}
        ${table(["Enquiry","Child","Parent","Grade","Source","Received","Follow-up","Status",""],ENQUIRIES.map(e=>`<tr><td class="mono">${e.id}</td><td><b>${esc(e.child)}</b></td><td>${esc(e.parent)}<div class="sub mono">${e.phone}</div></td><td>${e.grade}</td><td>${e.source}</td><td>${e.date}</td><td${e.follow===TODAY.short?' style="color:var(--amber);font-weight:600"':""}>${e.follow}${e.follow===TODAY.short?" · today":""}</td>
          <td>${pill(e.status,e.status==="Applied"?"ok":e.status==="Closed"?"mute":e.status==="New"?"info":"warn")}</td>
          <td>${["New","Follow-up"].includes(e.status)?`<div class="row c"><button class="btn sm" data-act="enqTour" data-id="${e.id}">Book tour</button></div>`:e.status==="Tour booked"?`<button class="btn sm primary" data-act="enqApply" data-id="${e.id}">Start application</button>`:""}</td></tr>`),1000)}
        <p class="sub">Nothing is forgotten: enquiries with a follow-up today are highlighted, and the office gets a reminder.</p>`;
    }
    if(t==="apps"){
      body=`${table(["Application","Child","Grade","Age check","Documents","Stage",""],APPLICATIONS.map(a=>{
          const docsOk=DOCS.every(([k])=>a.docs[k]);
          const next=a.stage===0?(docsOk?`<button class="btn sm primary" data-act="appNext" data-id="${a.id}">Mark documents checked</button>`:pill("Documents missing","bad"))
            :a.stage===1?`<button class="btn sm primary" data-act="appNext" data-id="${a.id}">Send offer</button>`
            :a.stage===2?`<button class="btn sm primary" data-act="appNext" data-id="${a.id}">Record fee paid</button>`
            :a.stage===3?`<button class="btn sm primary" data-act="appNext" data-id="${a.id}">Admit and create record</button>`
            :pill("Admitted · "+a.adm,"ok");
          return `<tr><td class="mono">${a.id}</td><td><b>${esc(a.child)}</b>${a.rte?" "+pill("RTE","info"):""}<div class="sub">${esc(a.parent)}</div></td><td>${a.grade}</td><td>${pill(a.age,"ok")}</td>
            <td><div class="checks">${DOCS.map(([k,l])=>`<label title="${l}"><input type="checkbox" data-chg="toggleDoc" data-id="${a.id}" data-doc="${k}"${a.docs[k]?" checked":""}${a.stage>0?" disabled":""}> ${l.split(" ")[0]}</label>`).join("")}</div></td>
            <td style="min-width:300px">${flow(APP_STAGES.map(s=>[s,""]),a.stage,"teal",true)}</td><td>${next}</td></tr>`;}),1300)}
        ${note("Record created for you","When a child is admitted, the admission number, class, section and parent login are made automatically. No retyping.","teal")}`;
    }
    return `${subtabs("admtab",[["funnel","Funnel and seats"],["enq","Enquiry register"],["apps","Applications"]])}${body}`;
  }};
FORM.enquiry=d=>{if(!d.child||!d.parent||!d.phone){toast("Fill in the child, parent and phone");return;}const n=1319+ENQUIRIES.length-6;const dt=d.follow?new Date(d.follow):null;ENQUIRIES.unshift({id:"ENQ-"+n,child:d.child,parent:d.parent,phone:d.phone,grade:d.grade,source:d.source,date:"Today",follow:dt&&!isNaN(dt)?dt.getDate()+" "+dt.toLocaleString("en",{month:"short"}):"—",status:"New"});FUNNEL[0][1]++;audit("Added enquiry ENQ-"+n);toast("Enquiry added with a follow-up reminder");render(true);};
ACT.enqTour=d=>{ENQUIRIES.find(e=>e.id===d.id).status="Tour booked";FUNNEL[1][1]++;toast("Tour booked · parent told by SMS");render(true);};
ACT.enqApply=d=>{const e=ENQUIRIES.find(x=>x.id===d.id);e.status="Applied";FUNNEL[2][1]++;const seat=SEATS.find(s=>s.grade===e.grade);APPLICATIONS.unshift({id:"APP-0"+(413+APPLICATIONS.length-5),child:e.child,dob:"—",grade:e.grade,cls:e.grade==="LKG"?"UKG-A":e.grade==="Grade 1"?"1-A":e.grade==="Grade 2"?"2-A":e.grade==="Grade 6"?"6-A":"9-A",parent:e.parent,phone:e.phone,stage:0,docs:{birth:false,photo:false,address:false,prev:false},rte:false,age:"Checked against "+(seat?seat.grade:"grade")+" limit"});S.ui.admtab="apps";toast("Online application link sent to the parent");render(true);};
ACT.toggleDoc=(d,el)=>{APPLICATIONS.find(a=>a.id===d.id).docs[d.doc]=el.checked;render(true);};
ACT.appNext=d=>{
  const a=APPLICATIONS.find(x=>x.id===d.id);
  if(a.stage===3){
    const st={id:"ST"+(ADM_SEQ++),cls:a.cls,roll:STUDENTS.filter(s=>s.cls===a.cls).length+1,name:a.child,first:a.child.split(" ")[0],gender:"M",dob:a.dob,father:a.parent,mother:"—",phone:a.phone,phone2:a.phone,house:HOUSES[STUDENTS.length%4],blood:"—",route:null,stop:null,att:100,rte:a.rte,aadhaar:"Not collected",fam:null,ability:.6,joined:"Dec 2026",photoConsent:true,pickup:[{name:a.parent,rel:"Parent",phone:a.phone,code:"0000",ok:true}]};
    st.fam="FAM-"+st.id.slice(2);STUDENTS.push(st);
    MARKS[st.id]={UT1:{},HY:{},UT2:{},ANN:{}};subsOf(st).forEach(s=>{MARKS[st.id].UT1[s]=0;MARKS[st.id].HY[s]=0;MARKS[st.id].UT2[s]=null;});
    TODAY_REG[st.cls].marks[st.id]="P";
    a.adm=st.id;a.stage=4;FUNNEL[4][1]++;
    audit("Admitted "+a.child+" as "+st.id);toast(`Admitted · ${st.id} in ${cl(st.cls)} · parent login ready (${st.id} / parent123)`);
  }else{a.stage++;if(a.stage===2){FUNNEL[3][1]++;a.offerBy=isoShort(isoPlus(7));toast("Offer sent with last date "+a.offerBy);}else toast(APP_STAGES[a.stage]);}
  render(true);
};
ACT.offerWait=d=>{const s=SEATS[d.i];s.wait--;s.filled++;FUNNEL[3][1]++;audit("Offered a "+s.grade+" seat to the next child on the waitlist");toast("Seat offered to the next child on the "+s.grade+" waitlist");render(true);};

/* ---------------- students ---------------- */
PAGES.students={name:"Students",icon:"students",mod:"admissions",title:"Student records",sub:"One profile for every child, used by every office. Open a row for the full record.",
  view(){
    const t=tab("sttab","dir");
    if(t==="promo")return `${subtabs("sttab",[["dir","Directory"],["promo","Promotion"]])}${promotionView()}`;
    const q=(tab("sq","")||"").toLowerCase(),c=tab("scls","all");
    const list=STUDENTS.filter(s=>(c==="all"||s.cls===c)&&(!q||s.name.toLowerCase().includes(q)||s.id.toLowerCase().includes(q)||s.father.toLowerCase().includes(q)));
    return `${subtabs("sttab",[["dir","Directory"],["promo","Promotion"]])}
      <div class="row"><div class="field" style="flex:1 1 260px"><label for="sq">Search by name, admission number or parent</label><input id="sq" type="search" data-set="sq" value="${esc(tab("sq",""))}" placeholder="e.g. Meera or ST24015"></div>
      ${selectUI("scls","Class",[["all","All classes"],...CLASSES.map(x=>[x,cl(x)])],"all")}</div>
      <p class="sub">${list.length} of ${STUDENTS.length} students · ${STUDENTS.filter(s=>s.rte).length} on RTE seats · ${new Set(STUDENTS.map(s=>s.fam)).size} families</p>
      ${studentTable(list,true)}`;
  }};
function promotionView(){
  const c=tab("pcls","5-B"),list=STUDENTS.filter(s=>s.cls===c);
  const held=S.ui.held||(S.ui.held={});
  return `<div class="row">${classPicker("pcls","5-B")}<button class="btn primary" data-act="promote" data-cls="${c}">Promote ${cl(c)}</button></div>
    ${note("Year-end promotion","Move a whole class up in one step at year end. Tick students who are held back; they stay in the same class. In this demo the promotion is shown but not applied, because the year has not ended.","blue")}
    ${table(["Student","#Term 1","Attendance","Result","Held back"],list.map(s=>`<tr><td><b>${esc(s.name)}</b> <span class="sub">${s.id}</span></td><td class="num">${term1Pct(s)}%</td><td>${attPill(s.att)}</td><td>${term1Pct(s)<33||s.att<75?pill("Review","warn"):pill("Promote","ok")}</td>
      <td><input type="checkbox" aria-label="Hold back ${esc(s.name)}" data-chg="hold" data-id="${s.id}"${held[s.id]?" checked":""}></td></tr>`),620)}`;
}
ACT.hold=(d,el)=>{S.ui.held[d.id]=el.checked;};
ACT.promote=d=>{const n=STUDENTS.filter(s=>s.cls===d.cls).length,h=Object.entries(S.ui.held||{}).filter(([id,v])=>v&&sById(id).cls===d.cls).length;audit("Previewed promotion of "+d.cls);toast(`${n-h} students would move up and ${h} held back. Promotion runs at year end.`);};

/* ---------------- certificates ---------------- */
PAGES.certificates={name:"Certificates",icon:"doc",mod:"admissions",title:"Certificates",sub:"Bonafide, conduct and transfer certificates with a running number and QR code.",
  view(){
    const t=tab("certtab","issue");
    let body="";
    if(t==="issue")body=`${card(`<form data-form="cert" class="formgrid">
        <div class="field full"><label for="c1">Student</label><select id="c1" name="sid">${studentOptions()}</select></div>
        <div class="field"><label for="c2">Certificate</label><select id="c2" name="type">${opts(["Bonafide","Conduct"])}</select></div>
        <div class="field"><button class="btn primary">Make certificate</button></div></form>`,"sheet")}
      <p class="sub">The certificate is made from the student profile, so nothing is retyped. For a transfer certificate, use the TC requests tab: dues are checked first.</p>`;
    if(t==="tc")body=`${block("Transfer Certificate (TC) steps",flow(TC_STEPS,-1,"blue"))}
      ${table(["Request","Student","Reason","Asked","Progress",""],TC_REQ.map(r=>{const s=sById(r.sid),f=feeOf(s),lib=ISSUES.filter(i=>i.sid===s.id&&!i.ret).length,bus=s.route&&f.overdue?1:0;
        const dues=[f.bal>0?"fees "+inr(f.bal):"",lib?lib+" library book":"",bus?"bus dues":""].filter(Boolean);
        const act=r.step===1?(dues.length?`<button class="btn sm" data-act="tcClear" data-id="${r.id}">Mark dues cleared</button><div class="sub" style="color:var(--red)">Pending: ${dues.join(", ")}</div>`:`<button class="btn sm primary" data-act="tcNext" data-id="${r.id}">Dues clear · next</button>`)
          :r.step===2?`<button class="btn sm primary" data-act="tcNext" data-id="${r.id}">Class teacher approves</button>`
          :r.step===3?`<button class="btn sm primary" data-act="tcNext" data-id="${r.id}"${S.role==="principal"?"":" disabled title='Only the principal signs'"}>Principal signs</button>`
          :r.step===4?`<button class="btn sm primary" data-act="tcNext" data-id="${r.id}">Print TC</button>`:pill("Issued "+r.no,"ok");
        return `<tr><td class="mono">${r.id}</td><td><b>${esc(s.name)}</b><div class="sub">${s.cls} · ${s.id}</div></td><td class="wrap">${esc(r.reason)}</td><td>${r.asked}</td><td style="min-width:250px">${flow(TC_STEPS.map(x=>[x[0],""]),r.step,"blue",true)}</td><td>${act}</td></tr>`;}),1150)}`;
    if(t==="reg")body=table(["Number","Type","Student","Issued","By",""],CERTS.map(c=>`<tr><td class="mono">${c.no}</td><td>${c.type}</td><td>${c.sid?esc(sname(c.sid))+" · "+c.sid:esc(c.name)}</td><td>${c.date}</td><td>${esc(c.by)}</td><td>${c.sid?`<button class="btn sm" data-act="certShow" data-no="${c.no}">View</button>`:""}</td></tr>`),640);
    return `${subtabs("certtab",[["issue","Issue certificate"],["tc",`TC requests (${TC_REQ.filter(r=>r.step<5).length})`],["reg","Register"]])}${body}
      ${note("CBSE and State Board notes","<ul><li>The TC format follows your board and state. It is set once as a template.</li><li>The same fields are kept for the state portal (EMIS) and UDISE+ so reporting is easy.</li></ul>","blue")}`;
  }};
FORM.cert=d=>ACT.certFor({sid:d.sid,type:d.type});
ACT.certShow=d=>{const c=CERTS.find(x=>x.no===d.no);certModal(c.type,c.sid,c.no);};
ACT.tcClear=d=>{const r=TC_REQ.find(x=>x.id===d.id),s=sById(r.sid),f=feeOf(s);if(f.bal>0){PAYMENTS.push({rc:"R-"+(RECEIPT_SEQ++),sid:s.id,fam:s.fam,term:"T3",amount:f.bal,date:"Today",mode:MODES[3]});}ISSUES.filter(i=>i.sid===s.id&&!i.ret).forEach(i=>{i.ret="Today";});audit("Cleared dues for TC "+r.id);toast("Dues settled at the counter and books returned");render(true);};
ACT.tcNext=d=>{const r=TC_REQ.find(x=>x.id===d.id);r.step++;if(r.step===5){r.no=certNo("TC");CERTS.unshift({no:r.no,type:"TC",sid:r.sid,date:"Today",by:S.user.n});audit("Issued TC "+r.no);certModal("TC",r.sid,r.no);return;}audit("TC "+r.id+" moved to "+TC_STEPS[r.step][0]);toast(TC_STEPS[r.step][0]+" "+TC_STEPS[r.step][1]);render(true);};

/* ---------------- attendance (principal view) ---------------- */
PAGES.attendance={name:"Attendance",icon:"check",mod:"teaching",title:"Attendance",sub:"Today's registers, the board's 75% rule and absent alerts.",
  view(){
    const t=todayStats();
    const low=STUDENTS.filter(s=>s.att<75),watch=STUDENTS.filter(s=>s.att>=75&&s.att<80);
    return `<div class="grid g4">
      ${stat("Present today",t.p+"%",t.pres+" of "+t.tot+" in marked classes",{bar:t.p})}
      ${stat("Absent today",t.abs,"parents told the same morning")}
      ${stat("Registers not marked",t.unmarked.length,t.unmarked.map(c=>c).join(", ")||"all in")}
      ${stat("Below 75%",low.length,"cannot sit board exams without condonation")}
    </div>
    ${block("Today's registers",table(["Class","Class teacher","Marked","#Present","#Absent","#Late",""],CLASSES.map(c=>{const r=TODAY_REG[c],v=Object.values(r.marks);
      return `<tr><td><b>${cl(c)}</b></td><td>${tname((STAFF.find(x=>x.ct===c)||{}).id)}</td><td>${r.marked?pill("at "+r.at,"ok"):pill("Not marked","bad")}</td><td class="num">${v.filter(x=>x!=="A").length||"—"}</td><td class="num">${v.filter(x=>x==="A").length||"—"}</td><td class="num">${v.filter(x=>x==="L").length||"—"}</td>
        <td>${r.marked?"":`<button class="btn sm" data-act="remind" data-cls="${c}">Remind</button>`}</td></tr>`;}),700))}
    <div class="grid g2">
      ${block("Below 75% · the board rule",table(["Student","Class","#Attendance",""],low.map(s=>`<tr data-student="${s.id}" tabindex="0"><td><b>${esc(s.name)}</b></td><td>${s.cls}</td><td class="num" style="color:var(--red);font-weight:600">${s.att}%</td><td><button class="btn sm" data-act="warnParent" data-sid="${s.id}">Warn parent</button></td></tr>`),420),"warned early")}
      ${block("Watch list · 75 to 80%",table(["Student","Class","#Attendance"],watch.map(s=>`<tr data-student="${s.id}" tabindex="0"><td><b>${esc(s.name)}</b></td><td>${s.cls}</td><td class="num">${s.att}%</td></tr>`),360))}
    </div>
    ${note("CBSE and State Board notes","CBSE needs a minimum of 75% attendance to sit board exams, and many state boards have a similar rule. The rule is set once, and the system warns early.","green")}`;
  }};
ACT.warnParent=d=>{const s=sById(d.sid);message(s.father,`${s.first}'s attendance is ${s.att}%, below the 75% needed for exams`,"App + SMS","attendance");audit("Warned parent of "+s.id+" about low attendance");toast("Parent warned by app and SMS");};

/* ---------------- timetable ---------------- */
/* ---------------- substitution ---------------- */
PAGES.substitution={name:"Substitution",icon:"swap",mod:"teaching",title:"Substitution",sub:"When a teacher is away, the system suggests free teachers for each period.",
  view(){
    const away=Object.keys(STAFF_TODAY).filter(id=>STAFF_TODAY[id].state!=="Late");
    const rows=[];
    away.forEach(id=>{const sl=teacherSlots(id)[TODAY.day];Object.keys(sl).forEach(p=>{const {cls,sub}=sl[p];
      if(S.role==="teacher"&&typeof ttOK==="function"&&!ttOK(S.user,cls))return;
      const free=freeTeachers(p);const cur=SUBS[cls+"|"+p];
      rows.push(`<tr><td><b>${p}</b> <span class="sub">${PTIME[p]}</span></td><td>${cl(cls)}</td><td>${sub}</td><td>${tname(id)}<div class="sub">${STAFF_TODAY[id].why}</div></td>
        <td>${cur?`${pill(tname(cur),"ok")}${SUBS_AUTO.has(cls+"|"+p)?` <span class="sub">auto-filled</span>`:""}`:`<select aria-label="Cover teacher" id="cv-${cls}-${p}">${opts(free.map(t=>[t.id,`${t.n} · ${t.load} periods today`]))}</select>`}</td>
        <td>${cur?`<button class="btn sm" data-act="unassign" data-k="${cls}|${p}">Change</button>`:`<button class="btn sm primary" data-act="assign" data-cls="${cls}" data-p="${p}">Assign</button>`}</td></tr>`);});});
    const total=rows.length,done=Object.keys(SUBS).length;
    return `<div class="grid g3">${stat("Teachers away today",away.length,away.map(tname).join(", "))}${stat("Periods to cover",total)}${stat("Covered",done+" / "+total,"target: 90% within 15 minutes",{bar:pct(done,total)})}</div>
      <div class="row"><button class="btn primary" data-act="autoFill">Auto-fill all with the least busy free teacher</button></div>
      ${table(["Period","Class","Subject","Absent teacher","Cover","" ],rows,860)}
      ${flow([["Leave applied","in the app"],["Head approves","within a day"],["Cover arranged","automatically"],["Free teachers told","by app"]],done===total?4:2,"orange")}`;
  }};
function freeTeachers(p){
  return TEACHERS.filter(t=>!STAFF_TODAY[t.id]||STAFF_TODAY[t.id].state==="Late").filter(t=>!teacherSlots(t.id)[TODAY.day][p]&&!Object.entries(SUBS).some(([k,v])=>v===t.id&&k.endsWith("|"+p)))
    .map(t=>({id:t.id,n:t.n,load:Object.keys(teacherSlots(t.id)[TODAY.day]).length+Object.entries(SUBS).filter(([,v])=>v===t.id).length})).sort((a,b)=>a.load-b.load);
}
ACT.assign=d=>{const el=document.getElementById(`cv-${d.cls}-${d.p}`);if(!el||!el.value){toast("No free teacher in this period");return;}SUBS[d.cls+"|"+d.p]=el.value;if(rule("cover"))message(tname(el.value),`Cover ${cl(d.cls)} in period ${d.p}`,"App","cover");audit(`Assigned ${tname(el.value)} to cover ${d.cls} period ${d.p}`,"Staff only");toast(tname(el.value)+" told by app");render(true);};
ACT.unassign=d=>{delete SUBS[d.k];SUBS_AUTO.delete(d.k);render(true);};
ACT.autoFill=()=>{let n=0;Object.keys(STAFF_TODAY).filter(id=>STAFF_TODAY[id].state!=="Late").forEach(id=>{const sl=teacherSlots(id)[TODAY.day];Object.keys(sl).forEach(p=>{const k=sl[p].cls+"|"+p;if(SUBS[k])return;if(S.role==="teacher"&&typeof ttOK==="function"&&!ttOK(S.user,sl[p].cls))return;const f=freeTeachers(p)[0];if(f){SUBS[k]=f.id;SUBS_AUTO.add(k);n++;if(rule("cover"))message(f.n,`Cover ${cl(sl[p].cls)} in period ${p}`,"App","cover");}});});audit("Auto-filled "+n+" cover periods","Staff only");toast(n?n+" periods covered and teachers told":"Everything is already covered");render(true);};

/* ---------------- syllabus tracker ---------------- */
PAGES.syllabus={name:"Syllabus tracker",icon:"book",mod:"teaching",title:"Syllabus tracker",sub:"Chapters finished in each class. The head can see if a class is falling behind.",
  view(){
    const c=tab("syc","all");
    const rows=[];
    CLASSES.filter(x=>c==="all"||x===c).forEach(x=>SUBJECTS[x].forEach(s=>{const y=SYLLABUS[x+"|"+s],p=pct(y.done,y.total),exp=Math.round(SYL_EXPECTED*100);
      rows.push({x,s,y,p,behind:p<exp-10});}));
    const behind=rows.filter(r=>r.behind);
    return `<div class="row">${selectUI("syc","Class",[["all","All classes"],...CLASSES.map(x=>[x,cl(x)])],"all")}${selectUI("syf","Show",[["all","All subjects"],["behind","Falling behind only"]],"all")}</div>
      <div class="grid g3">${stat("Planned by today",Math.round(SYL_EXPECTED*100)+"%","of the year's chapters")}${stat("On track",rows.length-behind.length,"class-subjects")}${stat("Falling behind",behind.length,"more than 10% short",{tone:behind.length?"red":"green"})}</div>
      ${table(["Class","Subject","Teacher","#Chapters","Progress","Status"],(tab("syf","all")==="behind"?behind:rows).map(r=>`<tr><td>${cl(r.x)}</td><td><b>${r.s}</b></td><td>${tname(teacherFor(r.x,r.s))}</td><td class="num">${r.y.done} / ${r.y.total}</td>
        <td style="min-width:160px"><div class="meter t-${r.behind?"red":"green"}"><i style="width:${r.p}%"></i></div></td><td>${r.behind?pill("Behind","bad"):pill("On track","ok")}</td></tr>`),760)}
      <p class="sub">Syllabus and lesson-plan lists follow your CBSE or state syllabus.</p>`;
  }};
