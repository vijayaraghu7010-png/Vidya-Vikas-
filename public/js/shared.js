"use strict";
/* =====================================================================
   Shared pieces used by several portals: today's numbers, the student
   profile, report card, certificates, receipts, timetable and approvals.
   ===================================================================== */

function todayStats(){
  let tot=0,pres=0,abs=0,late=0;
  CLASSES.forEach(c=>{const r=TODAY_REG[c];if(!r.marked)return;Object.values(r.marks).forEach(v=>{tot++;if(v==="A")abs++;else{pres++;if(v==="L")late++;}});});
  return{tot,pres,abs,late,p:pct(pres,tot),unmarked:CLASSES.filter(c=>!TODAY_REG[c].marked)};
}
const isAbsentToday=st=>TODAY_REG[st.cls].marked&&TODAY_REG[st.cls].marks[st.id]==="A";
const visibleNotices=st=>NOTICES.filter(n=>["All parents","Everyone","Faculty and parents",boardOf(st.cls)+" board parents"].includes(n.aud)||n.aud===cl(st.cls)||n.aud==="Class "+st.cls||(st.route&&n.aud==="Route "+st.route));

/* ---------- student table ---------- */
function studentTable(list,showClass=true){
  const rows=list.map(s=>{return `<tr data-student="${s.id}" tabindex="0">
    <td><div class="cell"><span class="av">${ini(s.name)}</span><div><b>${esc(s.name)}</b>${(s.admno||s.rte)?`<div class="sub">${esc(s.admno||"")}${s.rte?((s.admno?" · ":"")+"RTE"):""}</div>`:""}</div></div></td>
    ${showClass?`<td>${s.cls}</td>`:""}<td class="num">${s.roll}</td>
    <td>${attPill(s.att)}</td><td class="num">${term1Pct(s)}%</td>
<td class="sub">${s.route?s.route:"—"}</td></tr>`;});
  return table(["Student",...(showClass?["Class"]:[]),"#Roll","Attendance","#Term 1","Bus"],rows,showClass?780:720);
}

/* ---------- timetable ---------- */
function timetableTable(grid,mode,cls){
  if(window.matchMedia&&window.matchMedia("(max-width:760px)").matches&&!S.overlay){
    const day=tab("vtd",pickDay());
    return `<div class="daychips" role="group" aria-label="Day">${DAYS.map(d=>`<button data-ui="vtd:${d}" aria-pressed="${d===day}">${d}${d===TODAY.day?"<small>today</small>":""}</button>`).join("")}</div>
    <div class="ttlist">${PERIODS.map(([p,time])=>{
      if(p==="Break")return `<div class="ttbrk">Break · ${time} · 20 min</div>`;
      const c=grid[day]&&grid[day][p];
      if(!c)return `<div class="ttrow free"><span class="pt"><b>${p}</b><small>${time}</small></span><span class="grow"><b>Free</b><small>No class</small></span></div>`;
      const cover=mode!=="teacher"&&cls&&day===TODAY.day&&SUBS[cls+"|"+p];
      const who=mode==="teacher"?cl(c.cls)+(c.subFor?" · cover":""):c.extra?"Activity":cover?tname(cover)+" (cover)":tname(c.t);
      return `<div class="ttrow t-${(typeof SUB_TONE!=="undefined"&&SUB_TONE[c.sub])||"teal"}${c.extra?" act":""}"><span class="pt"><b>${p}</b><small>${time}</small></span><span class="grow"><b>${esc(c.sub)}</b><small>${esc(who)}</small></span>${c.subFor||cover?pill("Cover","lock"):""}</div>`;
    }).join("")}</div>`;
  }
  return `<div class="tt tablewrap"><table><thead><tr><th>Period</th>${DAYS.map(d=>`<th${d===TODAY.day?' style="color:var(--accent-ink)"':""}>${d}${d===TODAY.day?" · today":""}</th>`).join("")}</tr></thead>
    <tbody>${PERIODS.map(([p,time])=>{
      if(p==="Break")return `<tr style="background:var(--sheet)"><td><b>Break</b><br><span class="sub">${time}</span></td><td colspan="6" class="sub">Short break · 20 minutes</td></tr>`;
      return `<tr><td><b>${p}</b><br><span class="sub">${time}</span></td>${DAYS.map(d=>{
        const c=grid[d]&&grid[d][p],now=d===TODAY.day?' class="now"':"";
        if(!c)return `<td${now}><span class="sub">Free</span></td>`;
        if(mode==="teacher")return `<td${now}><span class="slot${c.subFor?" sub":""}"><b>${esc(c.sub)}</b><small>${cl(c.cls)}${c.subFor?" · cover":""}</small></span></td>`;
        const cover=cls&&d===TODAY.day&&SUBS[cls+"|"+p];
        return `<td${now}><span class="slot${c.extra?" x":""}${cover?" sub":""}"><b>${esc(c.sub)}</b><small>${c.extra?"—":esc(cover?tname(cover)+" (cover)":tname(c.t))}</small></span></td>`;
      }).join("")}</tr>`;
    }).join("")}</tbody></table></div>`;
}

/* ---------- report card (chapter 08) ---------- */
function reportCard(st,{edit}={}){
  const subs=subsOf(st),M=MARKS[st.id]||{},p=term1Pct(st);
  const prog=[["UT-1",examPct(st,"UT1")],["Half-yr",examPct(st,"HY")]];
  const u2=examPct(st,"UT2");if(u2!=null&&PUBLISHED.UT2)prog.push(["UT-2",u2]);
  const remark=REMARKS[st.id]||suggestRemark(st);
  return `<div class="rc">
    <div class="rc-hd">${logoImg("rc-logo")}<div style="flex:1;min-width:0"><b>${esc(SCHOOL.name)}</b><b>Progress Report Card · Term 1 · ${SCHOOL.year} · ${boardOf(st.cls)==="CBSE"?"CBSE format":"Matriculation format"}</b><span class="sub">${esc(st.name)} · ${cl(st.cls)} · Admission no. ${esc(st.admno||"—")} · Roll ${st.roll}</span></div>${pill("Rank "+classRank(st)+" of "+STUDENTS.filter(x=>x.cls===st.cls).length,"info")}</div>
    <div class="rc-body">
      <div class="block"><h2 style="color:var(--purple)">Scholastic</h2>
        <div class="tablewrap"><table><thead><tr><th>Subject</th><th class="num">UT-1 /20</th><th class="num">Half-yr /80</th><th class="num">Total</th><th>Level</th></tr></thead><tbody>
        ${subs.map(s=>{const t=term1(st,s);return `<tr><td><b>${s}</b></td><td class="num">${M.UT1&&M.UT1[s]!=null?M.UT1[s]:"—"}</td><td class="num">${M.HY&&M.HY[s]!=null?M.HY[s]:"—"}</td><td class="num"${t<33?' style="color:var(--red);font-weight:600"':""}>${t}</td><td class="sub">${level(t)}</td></tr>`;}).join("")}
        <tr><td><b>Overall</b></td><td></td><td></td><td class="num"><b>${p}%</b></td><td class="sub">${level(p)}</td></tr>
        </tbody></table></div>
        <p class="sub"><i>Attendance ${st.att}% · ${st.att<75?"below the 75% board rule":"meets the 75% board rule"}</i></p>
        ${edit?`<form data-form="remark" class="block"><input type="hidden" name="sid" value="${st.id}"><label class="flabel" for="rm-${st.id}">Class teacher remark (suggested, edit before saving)</label><textarea id="rm-${st.id}" name="text">${esc(remark)}</textarea><div class="row"><button class="btn sm primary">Save remark</button><button type="button" class="btn sm" data-act="resetRemark" data-sid="${st.id}">Use suggestion</button></div></form>`
          :`<div class="remark"><b>Class teacher remark${REMARKS[st.id]?"":" (suggested, edited by teacher)"}</b>${esc(remark)}</div>`}
      </div>
      <div class="block"><h2 style="color:var(--purple)">Skills and activities</h2>
        ${hbars(skillsOf(st).map(([k,v],i)=>({label:k,value:v,tone:["green","teal","blue","orange","green","green"][i]})),true)}
        <p class="sub"><i>Rated by the class teacher</i></p>
        <div class="row" style="align-items:flex-end;justify-content:space-between">
          <div style="flex:1;min-width:160px"><div class="flabel" style="color:var(--purple);font-weight:600;margin-bottom:4px">Progress across tests</div>${bars(prog,{tone:"purple",fmt:v=>Math.round(v)})}</div>
          ${qr(st.id+"|T1|"+SCHOOL.year)}
        </div>
      </div>
    </div></div>`;
}
function reportModal(sid){
  openModal(()=>modalFrame("Report card",reportCard(sById(sid)),{sub:"Made by the system from marks entered once",actions:`<button class="btn primary" data-act="print">Print or save as PDF</button><button class="btn" data-act="shareReport" data-sid="${sid}">Share to parent app</button>`}),{wide:true});
}
ACT.shareReport=d=>{toast("Report card shared to the parent app"+(rule("report")?" · parent told by app and e-mail":""));message(sById(d.sid).father,"Term 1 report card is ready","App + e-mail","report");audit("Shared report card of "+d.sid);};
ACT.resetRemark=d=>{delete REMARKS[d.sid];render(true);};
FORM.remark=d=>{REMARKS[d.sid]=d.text;audit("Edited report card remark for "+d.sid);toast("Remark saved");render(true);};

/* ---------- student profile drawer (chapter 06) ---------- */
function openStudent(id){
  if(!can("student"))return;
  S.ui.ptab="profile";
  openModal(()=>profileHTML(id),{drawer:true});
}
/* Group (stream) row in the profile. For Class 11/12 it is an editable dropdown for the
   principal/HR and the student's own class in-charge; read-only for everyone else. */
/* the principal, HR, or the class in-charge of the student's own class may set the group */
function canSetGroup(s){return S.role==="principal"||S.role==="hr"||(typeof me==="function"&&me()&&me().ct===s.cls);}
function groupRow(s){
  const hasG=typeof groupOf==="function"&&groupOf(s);
  if(typeof SENIOR!=="function"||!SENIOR(s.cls))return hasG?`<div><span>Group</span><b>${esc(groupOf(s).name)}</b></div>`:"";
  if(!canSetGroup(s))return `<div><span>Group</span><b>${hasG?esc(groupOf(s).name):"—"}</b></div>`;
  const list=(typeof groupsFor==="function"?groupsFor(s.cls):[]).map(x=>[x[0],x[1]]);
  return `<div><span>Group</span><select data-chg="setStuGroup" data-sid="${s.id}" aria-label="Group of ${esc(s.name)}"><option value="">— None (all subjects) —</option>${opts(list,s.group||"")}</select></div>`;
}
ACT.setStuGroup=(d,el)=>{
  const s=sById(d.sid);if(!s||!canSetGroup(s)){render(true);return;}
  const v=el.value||null;s.group=v;
  if(typeof refreshSeniorSubjects==="function")refreshSeniorSubjects();
  audit("Group of "+s.id+": "+(v||"none"));
  toast(v?("Group set · "+((groupOf(s)||{}).name||v)):"Group cleared · all subjects");
  render(true);if(typeof queueFlush==="function")queueFlush();
};
function profileHTML(id){
  const s=sById(id),f=feeOf(s),fam=famOf(s.fam).filter(x=>x.id!==s.id);
  const t=tab("ptab","profile");
  let body="";
  if(t==="profile")body=`<div class="rows">
    <div><span>Admission number</span><b class="mono">—</b></div><div><span>Class and roll</span><b>${cl(s.cls)} · ${s.roll}</b></div>${groupRow(s)}
    <div><span>Phone number</span><b class="mono">${esc(s.phone||"—")}</b></div>
    <div><span>Date of birth</span><b>—</b></div><div><span>Gender</span><b>—</b></div>
    <div><span>House</span><b>—</b></div>
    <div><span>Aadhaar</span><b class="mono">—</b></div><div><span>RTE seat</span><b>—</b></div>
    <div><span>Photo consent</span><b>—</b></div>
    <div><span>Brothers and sisters</span><b>—</b></div></div>
    <p class="sub">Aadhaar is collected only where a rule requires it, and is shown masked.</p>
    ${((typeof me==="function"&&me()&&me().ct===s.cls)||S.role==="principal")?`<div class="row"><button class="btn primary" data-act="ctEditStu" data-sid="${s.id}">Edit details</button></div>`:""}`;
  if(t==="parents")body=`<div class="rows"><div><span>Father</span><b>${esc(s.father)} · <span class="mono">${s.phone}</span></b></div><div><span>Mother</span><b>${esc(s.mother)} · <span class="mono">${s.phone2}</span></b></div></div>
    ${block("Approved pickup persons",table(["Name","Relation","Phone","Pickup code"],s.pickup.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${p.rel}</td><td class="mono">${p.phone}</td><td>${pill("Code set","ok")}</td></tr>`),420),"only these people can collect the child")}`;
  if(t==="academics"){const subs=subsOf(s);body=`<div class="grid g3">${stat("Attendance",s.att+"%",s.att<75?"below 75% rule":"term to date",{bar:s.att})}${stat("Term 1",term1Pct(s)+"%","term to date",{bar:term1Pct(s)})}${stat("Rank",classRank(s),"in "+s.cls)}</div>
    ${(()=>{const M=MARKS[s.id]||{};
      const exs=EXAMS.filter(e=>typeof examForCls!=="function"||examForCls(e,s.cls));
      if(!exs.length)return `<p class="sub">No exams for this class yet.</p>`;
      const cell=(e,x)=>{const v=(M[e.id]||{})[x];return v==null?"—":v==="AB"?"AB":v+"/"+e.max;};
      return table(["Subject",...exs.map(e=>"#"+esc(e.name))],subs.map(x=>`<tr><td>${esc(x)}</td>${exs.map(e=>`<td class="num">${cell(e,x)}</td>`).join("")}</tr>`),Math.min(1000,220+exs.length*95));})()}
    <div class="row"><button class="btn sm" data-act="openReport" data-sid="${s.id}">Open report card</button></div>`;}
  if(t==="fees")body=`<div class="grid g3">${stat("Annual bill",inr(f.total))}${stat("Paid",inr(f.paid))}${stat("Balance",f.bal?inr(f.bal):"Nil",f.status)}</div>
    ${table(["Term","Item","#Amount"],f.bills.map(b=>`<tr><td>${b.term}</td><td>${b.item}</td><td class="num">${inr(b.amount)}</td></tr>`),360)}
    ${table(["Receipt","Date","Term","Mode","#Amount"],PAYMENTS.filter(p=>p.sid===s.id).map(p=>`<tr><td class="mono"><a href="#" data-act="receipt" data-rc="${p.rc}">${p.rc}</a></td><td>${p.date}</td><td>${p.term}</td><td class="sub">${p.mode}</td><td class="num">${inr(p.amount)}</td></tr>`),420)}`;
  if(t==="transport"){const r=s.route&&ROUTES.find(x=>x.id===s.route);const books=ISSUES.filter(i=>i.sid===s.id&&!i.ret);body=`<div class="rows">
    <div><span>Bus</span><b>${r?r.bus:"Bus not chosen yet"}</b></div>${r?`<div><span>Stop</span><b>${r.stops[s.stop]}</b></div><div><span>Boarded today</span><b>${BOARDED[s.id]?BOARDED[s.id]:"Not boarded"}</b></div>`:""}
    <div><span>Library books out</span><b>${books.length?books.map(i=>esc(BOOKS.find(b=>b.acc===i.acc).title)).join(", "):"None"}</b></div></div>`;}
  if(t==="health"){
    if(!can("health"))body=lockedBox("Locked record","Health and counselling notes are open only to the nurse, counsellor and principal.");
    else if(!S.ui["hv"+s.id])body=lockedBox("Locked record","Opening it writes your name to the audit log.","viewHealth",`data-sid="${s.id}"`);
    else{const v=HEALTH.filter(h=>h.sid===s.id),c=COUNSEL.filter(h=>h.sid===s.id);body=`<div class="rows"><div><span>Blood group</span><b>${s.blood}</b></div><div><span>Allergies</span><b>None recorded</b></div></div>
      ${block("Health room visits",table(["Time","Complaint","Action"],v.map(h=>`<tr><td>${h.time}</td><td>${esc(h.what)}</td><td class="wrap">${esc(h.action)}</td></tr>`),380))}
      ${block("Counselling notes",c.length?c.map(x=>note(x.date+" · "+x.by,esc(x.note),"purple")).join(""):`<p class="sub">No notes.</p>`)}`;}
  }
  if(t==="docs")body=table(["Document","Status","Verified"],[["Birth certificate","12 Apr 2024"],["Photographs","12 Apr 2024"],["Address proof","12 Apr 2024"],["Previous school record",s.cls.startsWith("UKG")||s.cls.startsWith("1-")?null:"15 Apr 2024"]].map(([d,v])=>`<tr><td>${d}</td><td>${v?pill("Verified","ok"):pill("Not needed","mute")}</td><td class="sub">${v||"—"}</td></tr>`),380);
  if(t==="feedback"&&typeof fbListHTML==="function")body=fbListHTML(s.id,{drawer:true});
  return `<div class="mhd"><div class="av lg">${ini(s.name)}</div><div style="min-width:0"><h2>${esc(s.name)}</h2><p class="sub">${cl(s.cls)} · roll ${s.roll} · ${s.id}</p></div><button class="x" data-act="closeModal" aria-label="Close">✕</button></div>
    ${subtabs("ptab",[["profile","Profile"],["parents","Parents"],["academics","Marks"],["fees","Fees"],["transport","Bus & library"],["health","Health"],["docs","Documents"]].filter(x=>!(x[0]==="fees"&&window.MONEY_OFF)).flatMap(x=>x[0]==="profile"&&typeof fbTabOK==="function"&&fbTabOK()?[x,["feedback","Feedback"]]:[x]))}
    ${body}
    <div class="row" style="margin-top:auto"><button class="btn sm" data-act="certFor" data-sid="${s.id}" data-type="Bonafide">Bonafide certificate</button>${isAdminSide()?`<button class="btn sm" data-act="startTC" data-sid="${s.id}">Start TC</button>`:""}</div>`;
}
ACT.openReport=d=>reportModal(d.sid);
ACT.viewHealth=d=>{S.ui["hv"+d.sid]=true;audit("Viewed health record of "+d.sid,"Locked");toast("Opened. Your view is recorded in the audit log");render(true);};

/* ---------- certificates and receipts ---------- */
function certNo(type){const pre={Bonafide:"BON",Conduct:"CON",TC:"TC"}[type];CERT_SEQ[type]++;return `${pre}/2026/${String(CERT_SEQ[type]).padStart(3,"0")}`;}
function certHTML(type,s,no){
  const he=s.gender==="F"?"She":"He",his=s.gender==="F"?"her":"his",son=s.gender==="F"?"daughter":"son";
  const text=type==="Bonafide"?`This is to certify that <b>${esc(s.name)}</b>, ${son} of ${esc(s.father)}, is a bonafide student of this school, studying in <b>${cl(s.cls)}</b> in the academic year ${SCHOOL.year}. ${his[0].toUpperCase()+his.slice(1)} date of birth as per our records is ${s.dob}.`
    :type==="Conduct"?`This is to certify that <b>${esc(s.name)}</b>, ${son} of ${esc(s.father)}, has been a student of this school since ${s.joined}. ${he} bears a good moral character and ${his} conduct has been satisfactory.`
    :`Certified that <b>${esc(s.name)}</b>, ${son} of ${esc(s.father)}, admission no. ${s.id}, date of birth ${s.dob}, was a student of ${cl(s.cls)} in this school. All dues to the school have been paid. ${he} is eligible for promotion to the next class. Reason for leaving: as requested by the parent.`;
  return `<div class="cert"><div class="meta"><span>No. ${no}</span><span>Date: ${TODAY.long.replace(/^\w+ /,"")}</span></div>
    <div class="cert-logo">${logoImg()}</div><h2>${esc(SCHOOL.name.toUpperCase())}</h2><p style="text-align:center;margin-top:-10px;font-size:13px">${boardOf(s.cls)==="CBSE"?"Affiliated to CBSE":"Matriculation (Tamil Nadu State Board)"} · ${SCHOOL.phone}</p>
    <h2 style="font-size:18px;text-decoration:underline">${type==="TC"?"TRANSFER CERTIFICATE":type.toUpperCase()+" CERTIFICATE"}</h2>
    <p>${text}</p><div class="sign">${qr(no,84)}<div style="text-align:center">______________________<br>Principal</div></div></div>`;
}
function certModal(type,sid,no){openModal(()=>modalFrame(type==="TC"?"Transfer certificate":type+" certificate",certHTML(type,sById(sid),no),{sub:"Running number and verification code added by the system",actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}),{wide:true});}
ACT.certFor=d=>{const no=certNo(d.type);CERTS.unshift({no,type:d.type,sid:d.sid,date:"Today",by:S.user.n||"Office"});audit(`Issued ${d.type} certificate ${no} for ${d.sid}`);certModal(d.type,d.sid,no);};
ACT.startTC=d=>{if(TC_REQ.some(r=>r.sid===d.sid&&r.step<5)){toast("A TC request is already open for this student");return;}TC_REQ.unshift({id:"TCR-0"+(32+TC_REQ.length),sid:d.sid,reason:"Requested at the office",asked:"Today",step:1});audit("Started TC for "+d.sid);S.overlay=null;S.ui.certtab="tc";go("certificates");toast("TC request started · dues check is next");};
function receiptHTML(p){
  const s=sById(p.sid);
  return `<div class="cert" style="font-family:var(--body)"><div class="meta"><span>Receipt ${p.rc}</span><span>${p.date==="Today"?TODAY.long:isoLong(p.date)}</span></div>
    <div class="doc-hd">${logoImg()}<div><b>${esc(SCHOOL.name)}</b><small>${SCHOOL.web} · ${SCHOOL.phone}</small></div></div><h2 style="font-family:var(--display)">FEE RECEIPT</h2>
    <div class="rows"><div><span>Student</span><b>${esc(s.name)} · ${s.cls} · ${s.id}</b></div><div><span>Term</span><b>${termName(p.term)}</b></div>
    <div><span>Paid by</span><b>${p.mode}</b></div><div><span>Amount</span><b>${inr(p.amount)}</b></div></div>
    <div class="sign">${qr(p.rc,76)}<div class="sub">System-generated receipt. No signature needed.</div></div></div>`;
}
ACT.receipt=d=>{const p=PAYMENTS.find(x=>x.rc===d.rc);openModal(()=>modalFrame("Fee receipt",receiptHTML(p),{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}));};

/* ---------- approvals (chapter 18) ---------- */
function apStudent(a){return a.type==="early"?sById(EARLY.find(e=>e.id===a.data.el).sid):a.data.sid?sById(a.data.sid):null;}
function canAct(a){
  if(a.status==="done")return false;
  if(S.role==="principal")return true;
  const need=a.chain[a.step];
  if(need==="teacher")return S.role==="teacher"&&apStudent(a)&&apStudent(a).cls===S.user.ct;
  return roleKey()===need;
}
const APPROVAL_TYPES={leave:"Staff leave",early:"Early leave",concession:"Fee concession",marks:"Marks change",purchase:"Purchase",tc:"Transfer certificate"};
function apDetail(a){
  const d=a.data;
  if(a.type==="leave")return `${tname(d.staff)} · ${d.type} · ${esc(d.reason)}`;
  if(a.type==="concession")return `${sname(d.sid)} (${d.sid}) · ${esc(d.reason)}`;
  if(a.type==="marks")return `${sname(d.sid)} · ${d.sub} ${d.from} → ${d.to} · ${esc(d.reason)}`;
  if(a.type==="purchase"){const p=PURCHASES.find(x=>x.id===d.pr);return `${esc(p.dept)} · ${esc(p.qty)} · raised by ${tname(p.by)}`;}
  if(a.type==="early"){const e=EARLY.find(x=>x.id===d.el),s=sById(e.sid);return `${esc(s.name)} · ${s.cls} · leaves ${e.time} · ${esc(e.reason)} · collected by ${e.who}`;}
  return "";
}
function decide(id,ok){
  const a=APPROVALS.find(x=>x.id===id);if(!a||!canAct(a))return;
  const who=ROLE_NAME[roleKey()]||roleLabel();
  if(!ok){
    a.status="done";a.result="Rejected";a.doneBy=who;
    if(a.type==="leave")LEAVE_HISTORY.unshift({...a.data,state:"Rejected"});
    if(a.type==="early")EARLY.find(e=>e.id===a.data.el).step=-1;
    if(a.type==="purchase")PURCHASES.find(p=>p.id===a.data.pr).step=-1;
    audit("Rejected "+a.id+" · "+a.title);toast("Rejected · the requester is told");render(true);return;
  }
  a.step++;
  if(a.type==="early")EARLY.find(e=>e.id===a.data.el).step=1+a.step;
  if(a.step>=a.chain.length){
    a.status="done";a.result="Approved";a.doneBy=who;
    const d=a.data;
    if(a.type==="leave"){LEAVE_HISTORY.unshift({...d,state:"Approved"});LEAVE_BAL[d.staff][d.type]=Math.max(0,LEAVE_BAL[d.staff][d.type]-d.days);}
    if(a.type==="concession")CONCESSIONS[d.sid]={amount:d.amount,reason:d.reason};
    if(a.type==="marks")MARKS[d.sid][d.exam][d.sub]=d.to;
    if(a.type==="purchase")PURCHASES.find(p=>p.id===d.pr).step=2;
    toast("Approved · "+APPROVAL_TYPES[a.type].toLowerCase()+" done");
  }else toast("Approved");
  audit("Approved step "+a.step+" of "+a.id+" · "+a.title);
  render(true);
}
ACT.approve=d=>decide(d.id,true);
ACT.reject=d=>decide(d.id,false);
/* the status of a request, without showing who approves it after whom */
function apStatus(a){if(a.status==="done")return pill(a.result,a.result==="Approved"?"ok":"bad");return typeof canAct==="function"&&canAct(a)?pill("Waiting for you","warn"):pill("Waiting","mute");}
function approvalRows(list,actions=true){
  return list.map(a=>`<tr><td class="wrap" style="min-width:190px"><b>${esc(a.title)}</b><div class="sub">${a.id} · ${APPROVAL_TYPES[a.type]}</div></td><td class="wrap sub" style="min-width:150px">${apDetail(a)}</td>
    <td>${apStatus(a)}</td>
    <td>${a.status==="done"?pill(a.result,a.result==="Approved"?"ok":"bad"):pill(a.sla,a.late?"bad":"mute")}${a.late&&a.status!=="done"?`<div class="sub" style="color:var(--red)">past time limit</div>`:""}</td>
    <td>${a.status!=="done"&&actions&&canAct(a)?`<div class="acts"><button class="btn sm primary" data-act="approve" data-id="${a.id}">Approve</button><button class="btn sm danger" data-act="reject" data-id="${a.id}">Reject</button></div>`:a.status==="done"?`<span class="sub">by ${a.doneBy||"—"}</span>`:`<span class="sub">waiting</span>`}</td></tr>`);
}
function newApproval(type,title,chain,sla,data){
  const a={id:"AP-"+(AP_SEQ++),type,title,by:S.user.id||"parent",chain,step:0,sla,raised:"Today "+now(),data};
  APPROVALS.unshift(a);audit("Raised "+a.id+" · "+title);return a;
}

/* ---------- bus map ---------- */
function busMap(route,{live=true}={}){
  const pts=[[30,170],[110,140],[170,150],[240,95],[300,105],[370,40]];
  const path="M"+pts.map(p=>p.join(",")).join(" L");
  const grid=range(9).map(i=>`<path d="M${i*50} 0V200M0 ${i*25}H400" stroke="var(--line)" stroke-width="1"/>`).join("");
  return `<div class="map"><svg viewBox="0 0 400 200" role="img" aria-label="Map of ${route.id}">${grid}
    <path d="${path}" fill="none" stroke="var(--blue)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.slice(0,5).map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="var(--bg)" stroke="var(--blue)" stroke-width="2"/><text x="${p[0]+7}" y="${p[1]+16}" font-size="9" fill="var(--muted)">${esc(route.stops[i])}</text>`).join("")}
    <circle cx="370" cy="40" r="7" fill="var(--green)"/><text x="300" y="26" font-size="10" font-weight="700" fill="var(--green)">School</text>
    ${live?`<g><circle r="9" fill="var(--red)" opacity=".25"><animateMotion dur="24s" repeatCount="indefinite" path="${path}"/></circle><circle r="5.5" fill="var(--red)"><animateMotion dur="24s" repeatCount="indefinite" path="${path}"/></circle></g>`:""}
  </svg></div>`;
}
