"use strict";
/* =====================================================================
   Parent portal (ch.10) and student portal (ch.03).
   A parent sees only their own children; brothers and sisters are linked.
   ===================================================================== */
const kid=()=>sById(S.parent?S.child:S.user.id);
const kids=()=>famOf(S.user.fam);
function kidsBar(){
  const k=kids();if(!S.parent||k.length<2)return "";
  return `<div class="kids" role="group" aria-label="Choose a child">${k.map((c,i)=>`<button data-act="pickKid" data-sid="${c.id}" aria-pressed="${c.id===S.child}">Child ${i+1} · ${esc(c.first)} · ${c.cls}</button>`).join("")}</div>`;
}
ACT.pickKid=d=>{S.child=d.sid;render(true);};
const famDue=()=>{const k=kids();return{over:sum(k.map(c=>feeOf(c).overdue)),up:sum(k.map(c=>feeOf(c).upcoming))};};
function todayLine(st){const r=TODAY_REG[st.cls];return !r.marked?["Not marked yet","register opens 08:00","mute"]:r.marks[st.id]==="A"?["Absent","marked at "+r.at,"red"]:r.marks[st.id]==="L"?["Late","marked at "+r.at,"amber"]:["Present","since "+(BOARDED[st.id]?"08:02":r.at),"green"];}
function hwFor(st){return HOMEWORK.filter(h=>h.cls===st.cls);}

/* ---------------- parent home ---------------- */
PAGES.phome={name:"Home",icon:"home",mod:"core",title:"Good morning, Parent",sub:()=>TODAY.long+" · "+kids().map(c=>c.first).join(" and "),
  view(){
    const st=kid(),a=todayLine(st),r=st.route&&ROUTES.find(x=>x.id===st.route),hw=hwFor(st).filter(h=>!h.done[st.id]),fd=famDue();
    const g=GRID[st.cls][TODAY.day],slot=PTM.slots.find(s=>{const t=STAFF.find(x=>x.ct===st.cls);return t&&PTM.booked[t.id+"|"+s]===st.id;});
    const ev=EVENTS.filter(e=>(e.cls==="all"||e.cls.includes(st.cls))&&CONSENT[e.id][st.id]==null);
    return `${kidsBar()}
      <div class="ptiles">
        <button class="ptile t-green" data-go="patt"><span class="tag">Attendance</span><b style="color:var(--${a[2]})">${a[0]}</b><span>${a[1]}</span></button>
        <button class="ptile t-blue" data-go="${r?"pbus":"phome"}"><span class="tag">School bus</span><b>${r?(BOARDED[st.id]?"On board":"Not boarded"):"Own transport"}</b><span>${r?(BOARDED[st.id]?"boarded at "+BOARDED[st.id]+" · drop 15:20":r.id+" · "+r.status):"no bus route"}</span></button>
        <button class="ptile t-orange" data-go="phw"><span class="tag">Homework</span><b>${hw.length} due</b><span>${hw[0]?hw[0].sub+" · "+hw[0].due:"all done"}</span></button>
        <button class="ptile t-purple" data-go="pfees"><span class="tag">Fees</span><b>${fd.over+fd.up?inr(fd.over+fd.up):"Paid up"}</b><span>${fd.over?"overdue · please pay":fd.up?"due by 10 Dec":"nothing pending"}</span></button>
      </div>
      <div class="grid split">
        ${block("Today",table(["Period","Time","Subject","Teacher"],PIDS.map(p=>`<tr${p==="IV"&&st.cls==="5-B"?' style="background:var(--wash)"':""}><td><b>${p}</b></td><td class="mono">${PTIME[p]}</td><td>${esc(g[p].sub)}${p==="IV"&&st.cls==="5-B"?" "+pill("Fractions quiz","info"):""}</td><td class="sub">${g[p].extra?"—":esc(tname(g[p].t))}</td></tr>`),420))}
        <div class="block"><h2>Coming up</h2>
          ${card(`<div class="list">
            <div class="t-pink"><span class="dot"></span><div class="grow">Parent-teacher meeting<small>${slot?PTM.date+" · "+slot+" · booked":PTM.date+" · not booked"}</small></div><button class="btn sm" data-go="pptm">${slot?"View":"Book"}</button></div>
            ${ev.map(e=>`<div class="t-orange"><span class="dot"></span><div class="grow">${esc(e.title)}<small>${e.date} · your consent is needed</small></div><button class="btn sm" data-go="pnotices">Answer</button></div>`).join("")}
            ${fd.up||fd.over?`<div class="t-purple"><span class="dot"></span><div class="grow">Fees ${inr(fd.over+fd.up)}<small>${fd.over?"overdue":"due 10 Dec"}</small></div><button class="btn sm primary" data-go="pfees">Pay</button></div>`:""}
          </div>`)}
          ${feed(visibleNotices(st).slice(0,2))}
        </div>
      </div>`;
  }};

/* ---------------- attendance ---------------- */
function attView(st){
  const h=novemberHistory(st),dec=attendanceHistory(st);
  const p=h.filter(x=>x.v==="p").length,a=h.filter(x=>x.v==="a").length,l=h.filter(x=>x.v==="l").length;
  const t=todayLine(st);
  return `<div class="grid g4">${stat("Term attendance",st.att+"%",st.att>=75?"meets the 75% rule":"below the 75% rule",{bar:st.att})}${stat("Today",t[0],t[1])}${stat("Absent in November",a,"days")}${stat("Late in November",l,"three late marks count as one absence")}</div>
    ${block("December",card(`<div class="chips">${dec.map(x=>`<span class="chip ${x.v==="p"?"":x.v}" title="${{p:"Present",a:"Absent",l:"Late",h:"Holiday",f:"Coming up"}[x.v]}">${x.d}</span>`).join("")}</div>`))}
    ${block("November",card(`<div class="chips">${h.map(x=>`<span class="chip ${x.v==="p"?"":x.v}" title="${{p:"Present",a:"Absent",l:"Late",h:"Holiday"}[x.v]}">${x.d}</span>`).join("")}</div>
      <div class="key" style="margin-top:14px"><span><i style="background:var(--green-wash)"></i>Present ${p}</span><span><i style="background:var(--red-wash)"></i>Absent ${a}</span><span><i style="background:var(--amber-wash)"></i>Late ${l}</span><span><i style="background:var(--sheet)"></i>Holiday</span></div>`))}
    ${st.att<75?note("Attendance is short","Below 75% a child needs the principal's permission to sit the exams. Please speak to the class teacher.","red"):""}`;
}
PAGES.patt={name:"Attendance",icon:"check",mod:"teaching",title:"Attendance",sub:"Day by day. You get a message the same morning if your child is absent.",view(){return kidsBar()+attView(kid());}};

/* ---------------- homework ---------------- */
function hwView(st,canTick){
  const list=hwFor(st);
  return `${table(["Subject","Work","Teacher","Posted","Due","Status"],list.map(h=>`<tr><td><b>${h.sub}</b></td><td class="wrap">${esc(h.text)}</td><td class="sub">${esc(tname(h.by))}</td><td>${h.posted}</td><td>${h.due}</td>
      <td>${h.done[st.id]?pill("Done","ok"):canTick?`<button class="btn sm" data-act="hwDone" data-id="${h.id}" data-sid="${st.id}">Mark done</button>`:pill("Pending","warn")}</td></tr>`),760)}
    ${block("Class diary",feed(DIARY.filter(d=>d.cls===st.cls).map(d=>({tag:"Diary",title:d.text,body:"from "+tname(d.by),date:d.date}))))}`;
}
ACT.hwDone=d=>{HOMEWORK.find(h=>h.id===d.id).done[d.sid]=true;toast("Marked as done. Hand the work in to the teacher in class");render(true);};
PAGES.phw={name:"Homework",icon:"book",mod:"teaching",title:"Homework and diary",sub:"What is due and what the teacher wrote in the class diary.",view(){return kidsBar()+hwView(kid(),true);}};

/* ---------------- results ---------------- */
function resultView(st){
  const u2=SUBJECTS[st.cls].map(s=>[s,MARKS[st.id].UT2[s]]);
  return `${reportCard(st)}
    <div class="row"><button class="btn primary" data-act="openReport" data-sid="${st.id}">Print or save as PDF</button></div>
    ${block("Unit Test 2",PUBLISHED.UT2?table(["Subject","#Marks out of 20","Grade"],u2.map(([s,v])=>`<tr><td>${s}</td><td class="num">${v==null?"—":v}</td><td>${v==null?pill("Awaited","mute"):grade(v*5)}</td></tr>`),360):note("Not published yet","Unit Test 2 results appear here once the exam cell publishes them. You will get a message.","purple"))}`;
}
PAGES.presult={name:"Results",icon:"doc",mod:"exams",title:"Results and report card",sub:"Marks out of 100 with CBSE grades. The QR code proves the report card is real.",view(){return kidsBar()+resultView(kid());}};

/* ---------------- fees: family account ---------------- */
PAGES.pfees={name:"Fees",icon:"money",mod:"fees",title:"Fees · family account",sub:"One statement for all your children. Pay online and download receipts any time.",
  view(){
    const k=kids(),fd=famDue(),paid=sum(PAYMENTS.filter(p=>p.fam===S.user.fam).map(p=>p.amount));
    const lines=k.flatMap(c=>billsOf(c).filter(b=>b.term==="T3"||(TERMS.find(t=>t.id===b.term).past&&feeOf(c).overdue)).map(b=>({c,b})));
    const sib=k.some(isYoungerSibling);
    const tuitionFY=sum(PAYMENTS.filter(p=>p.fam===S.user.fam).map(p=>p.amount))-sum(k.map(c=>c.route?TRANSPORT_TERM*PAYMENTS.filter(p=>p.sid===c.id).length:0));
    return `<div class="grid split">
      ${card(`<span class="sub">${fd.over?"Overdue now":"Due by 10 Dec"}</span><div style="font-family:var(--display);font-size:38px;font-weight:600;line-height:1.1">${inr(fd.over+fd.up)}</div>
        <span class="sub" style="color:var(--purple)">${k.map(c=>esc(c.first)).join(" + ")}${sib?" · sibling discount applied":""}</span>
        <div class="rows" style="margin-top:12px">${lines.filter(x=>x.b.term==="T3").map(({c,b})=>`<div><span>${b.term} ${b.item.toLowerCase()} · ${esc(c.first)}</span><b>${inr(b.amount)}</b></div>`).join("")}
          ${fd.over?`<div><span>Term 2 balance (overdue)</span><b style="color:var(--red)">${inr(fd.over)}</b></div>`:""}
          <div><span>Paid so far this year</span><b>${inr(paid)}</b></div></div>
        <div class="row" style="margin-top:14px"><button class="btn primary" data-act="payUPI"${fd.over+fd.up?"":" disabled"}>Pay with UPI</button>
          <button class="btn" data-act="autopay">${AUTOPAY[S.user.fam]?"Auto-pay is on · turn off":"Set up auto-pay"}</button></div>`)}
      <div class="block">${note("Ways to pay","UPI, card or net banking here, or cash and cheque at the office counter from 09:00 to 13:00. A late fee of ₹250 applies from 11 December.","purple")}
        ${card(`<div class="row c" style="justify-content:space-between"><div><b>Fee certificate for tax (80C)</b><div class="sub">Tuition paid this financial year</div></div><button class="btn sm" data-act="cert80c">Download</button></div>`)}</div>
    </div>
    ${block("Receipts",table(["Receipt","Date","Child","Term","Mode","#Amount"],PAYMENTS.filter(p=>p.fam===S.user.fam).slice().reverse().map(p=>`<tr><td class="mono"><a href="#" data-act="receipt" data-rc="${p.rc}">${p.rc}</a></td><td>${p.date}</td><td>${esc(sById(p.sid).first)}</td><td>${p.term}</td><td class="sub">${p.mode}</td><td class="num">${inr(p.amount)}</td></tr>`),620),"download any time")}`;
    void tuitionFY;
  }};
ACT.payUPI=()=>openModal(()=>{const fd=famDue();return modalFrame("Pay with UPI",`<div class="rows"><div><span>Pay to</span><b>School fees · school@upi (demo)</b></div><div><span>Amount</span><b>${inr(fd.over+fd.up)}</b></div><div><span>For</span><b>${kids().map(c=>esc(c.first)).join(" + ")}</b></div></div>
  ${note("Demo payment","No real payment is made. In the full build, your UPI app opens and asks for your UPI PIN.","amber")}`,{actions:`<button class="btn primary" data-act="payConfirm">Approve in UPI app (demo)</button><button class="btn" data-act="closeModal">Cancel</button>`});});
ACT.payConfirm=()=>{
  const made=[];
  kids().forEach(c=>{TERMS.forEach(t=>{const due=termBill(c,t.id)-termPaid(c,t.id);if(due>0&&(t.past||t.id==="T3")){const p={rc:"R-"+(RECEIPT_SEQ++),sid:c.id,fam:c.fam,term:t.id,amount:due,date:"Today",mode:MODES[0]};PAYMENTS.push(p);made.push(p);}});});
  if(rule("paid"))message(S.user.father,`Received ${inr(sum(made.map(p=>p.amount)))}. Receipts ${made.map(p=>p.rc).join(", ")}`,"App + e-mail","paid");
  audit("Parent paid "+inr(sum(made.map(p=>p.amount)))+" by UPI");
  openModal(()=>modalFrame("Payment received",`${note("Thank you","Paid "+inr(sum(made.map(p=>p.amount)))+" by UPI. Receipts were sent by app and e-mail.","green")}${made.map(p=>receiptHTML(p)).join("")}`,{actions:`<button class="btn primary" data-act="print">Print receipts</button><button class="btn" data-act="closeModal">Done</button>`}));
};
ACT.autopay=()=>{AUTOPAY[S.user.fam]=!AUTOPAY[S.user.fam];toast(AUTOPAY[S.user.fam]?"Auto-pay set up · fees are taken on each due date (demo)":"Auto-pay turned off");render(true);};
ACT.cert80c=()=>openModal(()=>{const k=kids();const tu=k.map(c=>[c,sum(PAYMENTS.filter(p=>p.sid===c.id).map(p=>Math.min(p.amount,termBill(c,p.term)-(billsOf(c).filter(b=>b.term===p.term&&b.item!=="Tuition"&&b.item!=="Sibling discount"&&b.item!=="Concession").reduce((a,b)=>a+b.amount,0)))))]);
  return modalFrame("Fee certificate (80C)",`<div class="cert"><div class="meta"><span>FY 2026-27</span><span>${TODAY.long.replace(/^\w+ /,"")}</span></div><div class="cert-logo">${logoImg()}</div><h2>${esc(SCHOOL.name.toUpperCase())}</h2><h2 style="font-size:17px;text-decoration:underline">TUITION FEE CERTIFICATE</h2>
    <p>Certified that ${esc(S.user.father)} has paid the following tuition fees in the financial year 2026-27 for full-time education:</p>
    <div class="rows">${tu.map(([c,v])=>`<div><span>${esc(c.name)} · ${c.id}</span><b>${inr(Math.max(0,v))}</b></div>`).join("")}</div>
    <p style="font-size:12.5px">Transport, books and activity charges are not included.</p><div class="sign">${qr(S.user.fam+"80c",76)}<div>______________________<br>Accountant</div></div></div>`,{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`});});

/* ---------------- bus ---------------- */
PAGES.pbus={name:"School bus",icon:"bus",mod:"safety",title:"School bus · live",sub:"See the bus on the map. You get a message when your child gets on and off.",
  view(){
    const st=kid();
    if(!st.route)return kidsBar()+note("Own transport",esc(st.first)+" is not on a school bus route. To add one, ask the transport in-charge.","blue");
    const r=ROUTES.find(x=>x.id===st.route);
    return `${kidsBar()}<div class="grid split">${block(r.id+" · "+(r.eta?"Live":"At school"),busMap(r),r.bus)}
      ${card(`<b style="font-family:var(--display);font-size:20px">${BOARDED[st.id]?"Reached school":isAbsentToday(st)?"Absent today":"Not boarded"}</b>
        <div class="rows" style="margin-top:8px"><div><span>Home stop</span><b>${esc(r.stops[st.stop])}</b></div>
        ${BOARDED[st.id]?`<div><span>Boarded</span><b style="color:var(--green)">✓ at ${BOARDED[st.id]} AM</b></div>`:""}
        <div><span>Afternoon drop</span><b>Leaves school 15:05 · your stop about 15:${String(20+st.stop*6).padStart(2,"0")}</b></div>
        <div><span>Attendant</span><b>${esc(r.attendant)}</b></div><div><span>Driver</span><b>${esc(r.driver)}</b></div></div>
        <div class="row" style="margin-top:12px"><button class="btn danger" data-act="callAtt" data-p="${r.phone}">Call attendant</button></div>`)}</div>
      ${note("Boarding alerts","You get an app message when your child gets on and off the bus, and when the bus is about 8 minutes from your stop.","blue")}`;
  }};
ACT.callAtt=d=>toast("Calling the attendant on "+d.p+" (demo)");

/* ---------------- notices and consent ---------------- */
function noticesView(st,consent){
  const list=visibleNotices(st);
  const ev=EVENTS.filter(e=>e.cls==="all"||e.cls.includes(st.cls));
  return `${consent?block("Events and permission",table(["Event","Date","Your answer"],ev.map(e=>{const v=CONSENT[e.id][st.id];return `<tr><td><b>${esc(e.title)}</b></td><td>${e.date}</td><td>${v===true?pill("Consent given","ok"):v===false?pill("Declined","bad"):`<div class="row c"><button class="btn sm primary" data-act="consent" data-id="${e.id}" data-v="1">I agree</button><button class="btn sm" data-act="consent" data-id="${e.id}" data-v="0">No</button></div>`}</td></tr>`;}),520),"for "+esc(st.first)):""}
    ${card(`<div class="feed">${list.map(n=>{const read=READ_BY[n.id]&&READ_BY[n.id][S.user.fam];return `<div class="item"><div style="min-width:0"><span class="tag">${esc(n.tag)}</span><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p></div><div class="when">${n.date}<br>${read?pill("Read","ok"):`<button class="btn sm" data-act="readNotice" data-id="${n.id}">Mark read</button>`}</div></div>`;}).join("")}</div>`)}`;
}
ACT.consent=d=>{CONSENT[d.id][kid().id]=d.v==="1";audit((d.v==="1"?"Gave":"Declined")+" consent for "+d.id+" ("+kid().id+")","Private");toast(d.v==="1"?"Consent recorded":"Recorded: you declined");render(true);};
ACT.readNotice=d=>{(READ_BY[d.id]=READ_BY[d.id]||{})[S.user.fam]=true;const n=NOTICES.find(x=>x.id===d.id);n.read=Math.min(n.total,n.read+1);render(true);};
PAGES.pnotices={name:"Notices and consent",icon:"bell",mod:"parents",title:"Notices and consent",sub:"Circulars for your child's class and bus, and permission for trips and events.",view(){return kidsBar()+noticesView(kid(),true);}};

/* ---------------- parent meetings ---------------- */
PAGES.pptm={name:"Parent meeting",icon:"chat",mod:"parents",title:"Book a parent-teacher meeting",sub:()=>PTM.date+" · 10-minute slots",
  view(){
    const st=kid(),t=STAFF.find(x=>x.ct===st.cls);
    if(!t)return kidsBar()+note("No class teacher","Ask the front office to book a slot.","pink");
    const mine=PTM.slots.find(s=>PTM.booked[t.id+"|"+s]===st.id);
    return `${kidsBar()}${note("With "+esc(t.n),`Class teacher of ${cl(st.cls)}. ${mine?"You are booked at "+mine+".":"Pick a free slot."}`,"pink")}
      <div class="tiles">${PTM.slots.map(s=>{const b=PTM.booked[t.id+"|"+s];return `<button class="tile t-${b===st.id?"green":b?"mute":"pink"}" ${b&&b!==st.id?"disabled":`data-act="bookPTM" data-t="${t.id}" data-s="${s}"`}><header>${s}</header><div><b>${b===st.id?"Your slot":b?"Taken":"Free"}</b>${b===st.id?"tap to cancel":b?"booked by another parent":"tap to book"}</div></button>`;}).join("")}</div>`;
  }};
ACT.bookPTM=d=>{const st=kid(),k=d.t+"|"+d.s;if(PTM.booked[k]===st.id){delete PTM.booked[k];toast("Booking cancelled");}else{PTM.slots.forEach(s=>{if(PTM.booked[d.t+"|"+s]===st.id)delete PTM.booked[d.t+"|"+s];});PTM.booked[k]=st.id;toast("Booked for "+d.s+" · the teacher is told");}render(true);};

/* ---------------- pickup and requests ---------------- */
PAGES.ppickup={name:"Pickup and requests",icon:"shield",mod:"safety",title:"Pickup persons and requests",sub:"Choose exactly who may collect your child, ask for early leave, or request a certificate.",
  view(){
    const st=kid(),mine=EARLY.filter(e=>e.sid===st.id);
    return `${kidsBar()}
      ${block("Approved pickup persons",table(["Name","Relation","Phone","Code",""],st.pickup.map((p,i)=>`<tr><td><b>${esc(p.name)}</b></td><td>${p.rel}</td><td class="mono">${p.phone}</td><td>${S.ui["pc"+i]?`<code>${p.code}</code>`:`<button class="btn sm" data-ui="pc${i}:1">Show code</button>`}</td><td>${i>1?`<button class="btn sm danger" data-act="rmPickup" data-i="${i}">Remove</button>`:""}</td></tr>`),620),"only these people can collect "+esc(st.first))}
      ${card(`<form data-form="addPickup" class="formgrid"><div class="field"><label for="pp1">Name</label><input id="pp1" name="name" required></div><div class="field"><label for="pp2">Relation</label><input id="pp2" name="rel" placeholder="e.g. Aunt, Driver" required></div><div class="field"><label for="pp3">Phone</label><input id="pp3" name="phone" required></div><div class="field"><button class="btn primary">Add pickup person</button></div></form>`,"sheet")}
      ${flow([["Parent adds","pickup person"],["Code sent","to that person"],["Gate checks","photo and code"],["Teacher releases","the child"],["Handover logged","time and guard"]],1,"red")}
      <div class="grid g2">${block("Ask for early leave",card(`<form data-form="early" class="formgrid"><div class="field"><label for="el1">Leaves at</label><input id="el1" name="time" type="time" value="12:30"></div><div class="field"><label for="el2">Collected by</label><select id="el2" name="who">${opts(st.pickup.map(p=>p.rel+": "+p.name))}</select></div><div class="field full"><label for="el3">Reason</label><input id="el3" name="reason" required></div><div class="field"><button class="btn primary">Send request</button></div></form>`,"sheet"))}
        ${block("Certificates",card(`<p class="sub">The office makes certificates from the school record. A transfer certificate needs fees, library books and bus dues to be clear.</p><div class="row" style="margin-top:10px"><button class="btn" data-act="reqCert" data-t="Bonafide">Request bonafide certificate</button><button class="btn" data-act="reqCert" data-t="TC">Request transfer certificate</button></div>`,"sheet"))}</div>
      ${mine.length?block("My early leave requests",table(["Leaves at","Reason","Progress"],mine.map(e=>`<tr><td>${e.time}</td><td>${esc(e.reason)}</td><td style="min-width:250px">${e.step<0?pill("Rejected","bad"):flow(EARLY_STEPS.map(x=>[x[0],""]),e.step,"red",true)}</td></tr>`),620)):""}`;
  }};
FORM.addPickup=d=>{if(!d.name||!d.phone||!d.rel){toast("Fill in all three");return;}const code=String(1000+Math.floor(Math.random()*8999));kid().pickup.push({name:d.name,rel:d.rel,phone:d.phone,code,ok:true});audit("Added pickup person for "+kid().id,"Private");toast("Added · code sent by SMS to "+d.name);render(true);};
ACT.rmPickup=d=>{kid().pickup.splice(+d.i,1);audit("Removed a pickup person for "+kid().id,"Private");toast("Removed");render(true);};
FORM.early=d=>{if(!d.reason){toast("Give a reason");return;}const st=kid(),id="EL-"+(78+EARLY.length-2);EARLY.unshift({id,sid:st.id,time:d.time,reason:d.reason,who:d.who.split(":")[0],step:1,raised:now()});newApproval("early",`Early leave at ${d.time} · ${d.reason}`,["teacher","principal"],"30 minutes",{el:id});toast("Sent to the class teacher · decision within 30 minutes");render(true);};
ACT.reqCert=d=>{const st=kid();if(d.t==="TC"){if(TC_REQ.some(r=>r.sid===st.id&&r.step<5)){toast("A TC request is already open");return;}TC_REQ.unshift({id:"TCR-0"+(32+TC_REQ.length),sid:st.id,reason:"Requested by the parent in the app",asked:"Today",step:1});audit("Parent requested TC for "+st.id);toast("TC requested · the office checks dues first");}else{audit("Parent requested bonafide certificate for "+st.id);toast("Request sent · the office will share the certificate in the app");}};

/* ---------------- chat ---------------- */
PAGES.pchat={name:"Chat with teacher",icon:"chat",mod:"parents",title:"Chat with the class teacher",sub:"Messages are saved, and the teacher answers during school hours.",view(){return kidsBar()+chatBox(kid().id,"parent");}};

/* ======================= student portal ======================= */
PAGES.shome={name:"My day",icon:"home",mod:"core",title:()=>"Hi, "+S.user.first,sub:()=>TODAY.long+" · "+cl(S.user.cls),
  view(){
    const st=S.user,g=GRID[st.cls][TODAY.day],hw=hwFor(st).filter(h=>!h.done[st.id]),books=ISSUES.filter(i=>i.sid===st.id&&!i.ret);
    return `<div class="grid g4">${stat("Attendance",st.att+"%",st.att>=75?"meets the 75% rule":"below 75%",{bar:st.att})}${stat("Term 1",term1Pct(st)+"%","grade "+grade(term1Pct(st)))}${stat("Homework due",hw.length,hw[0]?hw[0].sub+" · "+hw[0].due:"all done")}${stat("Library books",books.length,books.length?"return in "+Math.max(0,LIB_DAYS-books[0].issued)+" days":"none out")}</div>
      <div class="grid split">${block("Today's classes",table(["Period","Time","Subject","Teacher"],PIDS.map(p=>`<tr><td><b>${p}</b></td><td class="mono">${PTIME[p]}</td><td>${esc(g[p].sub)}</td><td class="sub">${g[p].extra?"—":esc(tname(g[p].t))}</td></tr>`),420))}
      ${block("Notices",feed(visibleNotices(st).slice(0,3)))}</div>`;
  }};
PAGES.stime={name:"Timetable",icon:"grid",mod:"teaching",title:"Timetable",sub:()=>cl(S.user.cls)+" · "+ROOM[S.user.cls]+" · today is highlighted",view(){return timetableTable(GRID[S.user.cls],"class",S.user.cls);}};
PAGES.shw={name:"Homework",icon:"book",mod:"teaching",title:"Homework",sub:"What is due and what you have finished.",view(){return hwView(S.user,true);}};
PAGES.sresult={name:"Results",icon:"doc",mod:"exams",title:"My results",sub:"Marks out of 100 with CBSE grades.",view(){return resultView(S.user);}};
PAGES.slib={name:"Library",icon:"book",mod:"services",title:"Library",sub:"Your books and the catalogue.",
  view(){
    const mine=ISSUES.filter(i=>i.sid===S.user.id&&!i.ret),q=(tab("slq","")||"").toLowerCase();
    return `${block("My books",mine.length?table(["Book","Issued","Due"],mine.map(i=>`<tr><td><b>${esc(BOOKS.find(b=>b.acc===i.acc).title)}</b></td><td>${i.issued} days ago</td><td>${i.issued>LIB_DAYS?pill((i.issued-LIB_DAYS)+" days late · fine "+inr((i.issued-LIB_DAYS)*FINE_PER_DAY),"bad"):pill("in "+(LIB_DAYS-i.issued)+" days","ok")}</td></tr>`),440):`<p class="sub">You have no books out.</p>`)}
      ${block("Catalogue",`<div class="row"><div class="field" style="flex:1 1 260px"><label for="slq">Search</label><input id="slq" type="search" data-set="slq" value="${esc(tab("slq",""))}" placeholder="Title, author or category"></div></div>`+table(["Title","Author","Category","#Available"],BOOKS.filter(b=>!q||(b.title+b.author+b.cat).toLowerCase().includes(q)).map(b=>`<tr><td><b>${esc(b.title)}</b></td><td>${esc(b.author)}</td><td>${b.cat}</td><td class="num">${bookAvail(b)}</td></tr>`),560))}`;
  }};
PAGES.snotices={name:"Notices",icon:"bell",mod:"parents",title:"Notices",sub:"Circulars for your class and bus.",view(){return noticesView(S.user,false);}};
