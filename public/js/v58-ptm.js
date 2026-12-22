/* v58 — parent meeting attendance: a checklist for each meeting, an automatic "Missed parent meeting" list,
   follow-up meetings until every parent is met, and the full history. Data: PTM_ATT {id:{id,cls,title,date,of,sids,by,byN,at,marks,closed}} */
(()=>{
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const P=()=>S.role==="principal",DIR=()=>S.role==="director";
const who=()=>({id:(S.user&&S.user.id)||S.role,n:(S.user&&(S.user.n||S.user.name))||"Principal"});
const iso=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const fmt=d=>{if(!d)return "";const x=new Date(d+(d.length===10?"T00:00":""));return isNaN(x)?esc(d):x.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});};
const tm=a=>{if(!a)return "";const x=new Date(a);return isNaN(x)?"":x.toLocaleDateString("en-IN",{day:"numeric",month:"short"})+", "+x.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});};
const nid=()=>"PM"+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,5).toUpperCase();

const myCls=()=>P()||DIR()?(S.ui.pmC&&CLASSES.includes(S.ui.pmC)?S.ui.pmC:CLASSES[0]):(S.user&&S.user.ct)||"";
const canNew=()=>P();
const canMark=c=>!DIR()&&(P()||(S.role==="teacher"&&S.user&&S.user.ct===c));
const kids=c=>STUDENTS.filter(s=>s.cls===c).sort((a,b)=>(+a.roll||0)-(+b.roll||0)||a.name.localeCompare(b.name));
const roots=c=>Object.values(PTM_ATT).filter(m=>m&&m.cls===c&&!m.of).sort((a,b)=>b.date.localeCompare(a.date)||String(b.at).localeCompare(String(a.at)));
const follows=r=>Object.values(PTM_ATT).filter(m=>m&&m.of===r.id).sort((a,b)=>a.date.localeCompare(b.date)||String(a.at).localeCompare(String(b.at)));
const markOf=(m,sid)=>(m.marks||{})[sid]||null;
/* where a parent stands across the meeting and its follow-ups */
function final(r,fl,sid){
  for(const m of [r,...fl]){const x=markOf(m,sid);if(x&&x.s==="P")return {s:"P",m,x};}
  const cx=(r.closed||{})[sid];if(cx)return {s:"C",x:cx};
  const lastA=[r,...fl].filter(m=>(markOf(m,sid)||{}).s==="A").pop();
  return lastA?{s:"A",m:lastA}:{s:"-"};
}
const parentOf=s=>s.father&&s.father!=="—"?s.father:s.mother&&s.mother!=="—"?s.mother:"—";
const STATUS={P:["Present","ok"],A:["Absent","bad"],"-":["Pending","wait"],C:["Closed","info"]};
const badge=s=>{const [t,k]=STATUS[s]||STATUS["-"];return `<span class="pm-badge ${k}">${t}</span>`;};

function statsOf(c,r){
  const L=kids(c),fl=follows(r),o={total:L.length,p0:0,a0:0,att:0,follow:0,closed:0};
  L.forEach(s=>{const x=markOf(r,s.id);if(x&&x.s==="P")o.p0++;else if(x&&x.s==="A")o.a0++;
    const f=final(r,fl,s.id);if(f.s==="P")o.att++;else if(f.s==="A")o.follow++;else if(f.s==="C")o.closed++;});
  o.pend=o.total-o.p0-o.a0;o.pct=o.total?Math.round(o.att*100/o.total):0;return o;
}
const match=(s,q)=>{if(!q)return true;q=q.toLowerCase().trim();return s.name.toLowerCase().includes(q)||String(s.id).toLowerCase().includes(q)||String(s.emis||"").includes(q)||String(s.roll)===q;};

/* one row of a checklist: marks belong to meeting m */
function row(s,m,r,fl,ed,opt={}){
  const x=markOf(m,s.id),cur=x?x.s:"-",f=final(r,fl,s.id),ph=String(s.phone||"").trim();
  const later=m===r&&cur==="A"&&f.s==="P"?`<small class="pm-ok">Met at the follow-up on ${fmt(f.m.date)}</small>`:m===r&&f.s==="C"?`<small>Closed: ${esc(f.x.why)}</small>`:"";
  const elsewhere=opt.fu&&f.s==="P"&&f.m!==m?`<small class="pm-ok">Attended on ${fmt(f.m.date)}</small>`:"";
  const btn=(v,t)=>`<button type="button" class="pm-b ${v==="P"?"p":"a"}${cur===v?" on":""}" aria-pressed="${cur===v}" data-act="pmMark" data-m="${m.id}" data-sid="${s.id}" data-s="${v}" aria-label="${t}: ${esc(s.name)}">${v==="P"?"✓ ":"✕ "}${t}</button>`;
  return `<li class="pm-row s-${cur==="-"?"wait":cur==="P"?"ok":"bad"}">
    <div class="pm-c pm-n"><b>${esc(s.name)}</b><small>Roll ${esc(s.roll)}</small></div>
    <div class="pm-c" data-l="Register no."><span class="mono">${esc(s.id)}</span></div>
    <div class="pm-c" data-l="Class">${cl(s.cls)}${s.group?`<small>${esc(s.group)}</small>`:""}</div>
    <div class="pm-c" data-l="Parent">${esc(parentOf(s))}</div>
    <div class="pm-c" data-l="Contact">${ph?`<a href="tel:${esc(ph.replace(/\s/g,""))}">${esc(ph)}</a>`:"—"}</div>
    <div class="pm-c" data-l="Status">${badge(cur)}${x?`<small>${esc(x.n||"")} · ${tm(x.at)}</small>`:""}${later}${elsewhere}</div>
    <div class="pm-c pm-act">${ed?btn("P","Present")+btn("A","Absent"):`<span class="sub">View only</span>`}</div></li>`;
}
const HEAD=`<li class="pm-row pm-head" aria-hidden="true"><div>Student</div><div>Register no.</div><div>Class</div><div>Parent</div><div>Contact</div><div>Status</div><div>Mark</div></li>`;
const list=rows=>rows.length?`<ul class="pm-list">${HEAD}${rows.join("")}</ul>`:`<div class="pm-empty">No students match.</div>`;

function checklist(c,r,fl,ed){
  const q=S.ui.pmQ||"",F=tab("pmF","all"),L=kids(c),st=statsOf(c,r);
  const rows=L.filter(s=>match(s,q)).filter(s=>{const x=markOf(r,s.id),v=x?x.s:"-";return F==="all"||(F==="P"&&v==="P")||(F==="A"&&v==="A")||(F==="-"&&v==="-");}).map(s=>row(s,r,r,fl,ed));
  const chip=(k,t,n)=>`<button type="button" class="pm-f${F===k?" on":""}" data-ui="pmF:${k}" aria-pressed="${F===k}">${t} <b>${n}</b></button>`;
  return `<div class="pm-tools"><div class="pm-search"><input type="search" id="pm-q" data-set="pmQ" value="${esc(q)}" placeholder="Search by name or register number" aria-label="Search students"></div>
      <div class="pm-fs" role="group" aria-label="Filter">${chip("all","All",st.total)}${chip("P","Present",st.p0)}${chip("A","Absent",st.a0)}${chip("-","Pending",st.pend)}</div>
      ${ed&&st.pend?`<button type="button" class="btn sm" data-act="pmRestAbsent" data-m="${r.id}">Mark the ${st.pend} pending as absent</button>`:""}</div>
    ${L.length?list(rows):`<div class="pm-empty">There are no students in ${cl(c)}.</div>`}
    ${ed?`<p class="pm-help">Tap <b>Present</b> or <b>Absent</b> for each parent. Tap the same button again to set it back to pending. Absent parents move to <b>Missed parent meeting</b> on their own.</p>`:""}`;
}

function missed(c,r,fl,ed){
  const L=kids(c),pend=L.filter(s=>final(r,fl,s.id).s==="A"),closed=L.filter(s=>final(r,fl,s.id).s==="C");
  const plan=ed&&pend.length?card(`<form data-form="pmFollowSave" class="pm-plan"><input type="hidden" name="r" value="${r.id}">
      <h3>Arrange a follow-up meeting</h3><p class="sub">For the parents who have not attended yet. Untick anyone you will meet another way.</p>
      <div class="pm-pf"><div class="field"><label for="pm-fd">Date</label><input type="date" id="pm-fd" name="date" required min="${r.date}" value="${iso()>r.date?iso():r.date}"></div>
      <div class="field"><label for="pm-ft">Name</label><input id="pm-ft" name="title" maxlength="80" value="Follow-up meeting ${fl.length+1}"></div></div>
      <div class="pm-inv">${pend.map(s=>`<label><input type="checkbox" name="s_${s.id}" checked> ${esc(s.name)} <small>· ${esc(parentOf(s))}</small></label>`).join("")}</div>
      <button class="btn primary">Arrange the follow-up for the ticked parents</button></form>`):"";
  const pendRows=pend.map(s=>{const f=final(r,fl,s.id),nA=[r,...fl].filter(m=>(markOf(m,s.id)||{}).s==="A").length,ph=String(s.phone||"").trim();
    return `<li class="pm-row s-bad"><div class="pm-c pm-n"><b>${esc(s.name)}</b><small>Roll ${esc(s.roll)} · ${esc(s.id)}</small></div>
      <div class="pm-c" data-l="Parent">${esc(parentOf(s))}</div><div class="pm-c" data-l="Contact">${ph?`<a href="tel:${esc(ph.replace(/\s/g,""))}">${esc(ph)}</a>`:"—"}</div>
      <div class="pm-c" data-l="Missed">${nA} meeting${nA===1?"":"s"}<small>last: ${fmt(f.m.date)}</small></div>
      <div class="pm-c pm-act">${ed?`<button type="button" class="btn sm" data-act="pmClose" data-r="${r.id}" data-sid="${s.id}">Close…</button>`:""}</div></li>`;});
  const fus=fl.slice().reverse().map(m=>{const inv=m.sids.map(id=>STUDENTS.find(s=>s.id===id)).filter(Boolean),got=inv.filter(s=>(markOf(m,s.id)||{}).s==="P").length,ab=inv.filter(s=>(markOf(m,s.id)||{}).s==="A").length;
    return `<section class="pm-fu"><header><div><h3>${esc(m.title)}</h3><span class="sub">${fmt(m.date)} · arranged by ${esc(m.byN||"")} · ${got} attended · ${ab} absent · ${inv.length-got-ab} pending</span></div>
      ${ed&&!Object.keys(m.marks||{}).length?`<button type="button" class="btn sm danger-soft" data-act="pmDel" data-m="${m.id}">Delete</button>`:""}</header>
      ${list(inv.map(s=>row(s,m,r,fl,ed,{fu:1})))}</section>`;}).join("");
  return `<div class="pm-miss">
    ${pend.length?note("Missed parent meeting",`${pend.length} parent${pend.length===1?" has":"s have"} not attended yet. They stay here until they attend a follow-up meeting, or until you close their case.`,"amber"):
      note("Every parent is accounted for",st0(c,r,fl),"green")}
    ${pend.length?`<ul class="pm-list pm-list2">${pendRows.join("")}</ul>`:""}
    ${plan}
    ${fus?`<h3 class="pm-h">Follow-up meetings</h3>${fus}`:""}
    ${closed.length?`<h3 class="pm-h">Closed without a meeting</h3><ul class="pm-list pm-list2">${closed.map(s=>{const x=r.closed[s.id];return `<li class="pm-row s-info"><div class="pm-c pm-n"><b>${esc(s.name)}</b><small>Roll ${esc(s.roll)}</small></div><div class="pm-c" data-l="Reason">${esc(x.why)}</div><div class="pm-c" data-l="By">${esc(x.n||"")}<small>${tm(x.at)}</small></div><div class="pm-c pm-act">${ed?`<button type="button" class="btn sm" data-act="pmReopen" data-r="${r.id}" data-sid="${s.id}">Reopen</button>`:""}</div></li>`;}).join("")}</ul>`:""}
  </div>`;
}
function st0(c,r,fl){const s=statsOf(c,r);return s.pend?`${s.pend} parent${s.pend===1?" is":"s are"} still pending on the checklist. Mark them first.`:`Nobody is waiting for a follow-up.`;}

function history(c,r,fl){
  const q=S.ui.pmQ||"",L=kids(c).filter(s=>match(s,q)),chain=[r,...fl];
  const log=chain.map((m,i)=>{const n=Object.values(m.marks||{}),p=n.filter(x=>x.s==="P").length,a=n.filter(x=>x.s==="A").length,inv=i?m.sids.length:kids(c).length;
    return `<tr><td><b>${esc(m.title)}</b><div class="sub">${i?"Follow-up":"Original meeting"}</div></td><td>${fmt(m.date)}</td><td class="num">${inv}</td><td class="num">${p}</td><td class="num">${a}</td><td class="sub">${esc(m.byN||"")}<br>${tm(m.at)}</td></tr>`;});
  const rows=L.map(s=>{const f=final(r,fl,s.id),steps=chain.map(m=>{const x=markOf(m,s.id);if(!x)return "";return `<span class="pm-step ${x.s==="P"?"ok":"bad"}">${fmt(m.date)}: ${x.s==="P"?"Present":"Absent"}<small>${esc(x.n||"")}</small></span>`;}).filter(Boolean);
    if(f.s==="C")steps.push(`<span class="pm-step info">Closed: ${esc(f.x.why)}<small>${esc(f.x.n||"")}</small></span>`);
    return `<tr><td><b>${esc(s.name)}</b><div class="sub">Roll ${esc(s.roll)} · ${esc(s.id)}</div></td><td class="pm-steps">${steps.join("<i aria-hidden=\"true\">→</i>")||`<span class="sub">Not marked</span>`}</td><td>${badge(f.s==="A"?"A":f.s)}${f.s==="A"?`<small class="pm-bad"> follow-up needed</small>`:""}</td></tr>`;});
  return `${block("Meetings",table(["Meeting","Date","#Parents invited","#Present","#Absent","Created by"],log,620))}
    <div class="pm-tools"><div class="pm-search"><input type="search" id="pm-q2" data-set="pmQ" value="${esc(q)}" placeholder="Search by name or register number" aria-label="Search students"></div></div>
    ${block("Each parent",table(["Student","History","Final"],rows,620))}`;
}

const oldView=PAGES.tptm.view;
PAGES.tptm.title="Parent meetings";
PAGES.tptm.sub="Mark each parent present or absent. Parents who miss the meeting move to a follow-up list.";
PAGES.tptm.view=function(){
  const isT=S.role==="teacher";
  if(isT&&!(S.user&&S.user.ct))return oldView.call(this);
  const c=myCls(),ed=canMark(c),R=roots(c),sel=R.find(m=>m.id===S.ui.pmM)||R[0];
  const pick=P()||DIR()?`<div class="field"><label for="pm-c">Class</label><select id="pm-c" data-set="pmC">${opts(CLASSES.map(x=>[x,cl(x)+(roots(x).length?"":" · no meeting")]),c)}</select></div>`:"";
  const msel=R.length?`<div class="field"><label for="pm-m">Meeting</label><select id="pm-m" data-set="pmM">${opts(R.map(m=>[m.id,fmt(m.date)+" · "+m.title]),sel.id)}</select></div>`:"";
  const bar=`<div class="pm-bar">${pick}${msel}${ed&&canNew()?`<button type="button" class="btn${R.length?"":" primary"}" data-act="pmNew" data-c="${c}">+ New meeting</button>`:""}</div>`;
  if(!sel)return `${bar}<div class="pm-blank"><div class="pm-ico" aria-hidden="true">✓</div><h3>No parent meeting for ${cl(c)} yet</h3>
    <p>${canNew()?`Create the meeting. You then get every student of ${cl(c)} in a checklist to mark their parent present or absent.`:`The principal schedules parent meetings. When one is scheduled for ${cl(c)}, it appears here with every student in a checklist to mark their parent present or absent.`}</p>
    ${ed&&canNew()?`<button type="button" class="btn primary" data-act="pmNew" data-c="${c}">Create the first meeting</button>`:""}</div>
    ${isT?`<h3 class="pm-h">Slot bookings</h3>`+oldView.call(this):""}`;
  const fl=follows(sel),st=statsOf(c,sel),T=tab("pmTab","list");
  const head=`<div class="pm-meet"><div><h3>${esc(sel.title)}</h3><span class="sub">${fmt(sel.date)} · ${cl(c)} · created by ${esc(sel.byN||"")}${fl.length?" · "+fl.length+" follow-up"+(fl.length===1?"":"s"):""}</span></div>
    ${ed&&canNew()&&!Object.keys(sel.marks||{}).length&&!fl.length?`<button type="button" class="btn sm danger-soft" data-act="pmDel" data-m="${sel.id}">Delete this meeting</button>`:""}</div>`;
  const cards=`<div class="grid g5 pm-stats">${stat("Total students",st.total,cl(c))}
    ${stat("Parents attended",st.att,st.p0+" at the meeting"+(st.att>st.p0?" · "+(st.att-st.p0)+" at a follow-up":""),{tone:"green"})}
    ${stat("Parents absent",st.a0,st.pend?st.pend+" not marked yet":"at the meeting",{tone:st.a0?"red":""})}
    ${stat("Attendance",st.pct+"%","attended of "+st.total,{bar:st.pct})}
    ${stat("Follow-up required",st.follow,st.follow?"still to meet":st.closed?st.closed+" closed":"none",{tone:st.follow?"amber":""})}</div>`;
  const tabs=subtabs("pmTab",[["list","Checklist"],["miss","Missed parent meeting · "+st.follow],["hist","History"]].concat(isT?[["slots","Slot bookings"]]:[]));
  const body=T==="miss"?missed(c,sel,fl,ed):T==="hist"?history(c,sel,fl):T==="slots"&&isT?oldView.call(this):checklist(c,sel,fl,ed);
  return `${bar}${head}${cards}${tabs}${body}`;
};

/* ---------- actions ---------- */
const meeting=id=>PTM_ATT[id];
ACT.pmNew=d=>{const c=d.c;if(!canNew()||!canMark(c))return;
  openModal(()=>modalFrame("New parent meeting",`<form data-form="pmNewSave" class="formgrid"><input type="hidden" name="c" value="${c}">
    <div class="field full"><label for="pm-nt">Name</label><input id="pm-nt" name="title" maxlength="80" required value="Parent-teacher meeting"></div>
    <div class="field"><label for="pm-nd">Date</label><input type="date" id="pm-nd" name="date" required value="${iso()}"></div>
    <div class="field"><label>Class</label><input value="${esc(cl(c))} · ${kids(c).length} students" readonly tabindex="-1"></div>
    <div class="field full"><button class="btn primary">Create and open the checklist</button></div></form>`));};
FORM.pmNewSave=d=>{const c=d.c;if(!canNew()||!canMark(c)){toast("Only the principal creates parent meetings");return;}if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")){toast("Choose the meeting date");return;}
  if(roots(c).some(m=>m.date===d.date)){toast("There is already a parent meeting for "+cl(c)+" on "+fmt(d.date));return;}
  const w=who(),id=nid();PTM_ATT[id]={id,cls:c,title:String(d.title||"Parent-teacher meeting").slice(0,80),date:d.date,of:null,by:w.id,byN:w.n,at:new Date().toISOString(),marks:{},closed:{}};
  S.ui.pmM=id;S.ui.pmTab="list";S.ui.pmF="all";audit(`Parent meeting created for ${cl(c)} on ${d.date}`,"Staff only");closeModal();toast("Meeting created · mark each parent present or absent");save();};
ACT.pmMark=d=>{const m=meeting(d.m);if(!m||!canMark(m.cls))return;const s=STUDENTS.find(x=>x.id===d.sid);if(!s)return;
  if(m.of&&!(m.sids||[]).includes(s.id))return;if(!m.of&&s.cls!==m.cls)return;
  m.marks=m.marks||{};const cur=m.marks[s.id];
  if(cur&&cur.s===d.s){delete m.marks[s.id];toast(s.name+" · back to pending");}
  else{const w=who();m.marks[s.id]={s:d.s,by:w.id,n:w.n,at:new Date().toISOString()};
    toast(d.s==="P"?`Present · ${parentOf(s)} (${s.name})`:m.of?`Absent again · ${s.name} stays on the follow-up list`:`Absent · ${s.name} moved to Missed parent meeting`);}
  save();};
ACT.pmRestAbsent=d=>{const m=meeting(d.m);if(!m||!canMark(m.cls))return;const L=kids(m.cls).filter(s=>!markOf(m,s.id));if(!L.length)return;
  openModal(()=>modalFrame("Mark the pending parents absent?",`<p>${L.length} parent${L.length===1?"":"s"} of ${cl(m.cls)} ${L.length===1?"is":"are"} not marked. They will be marked absent and moved to <b>Missed parent meeting</b>.</p>
    <p class="sub">${L.slice(0,12).map(s=>esc(s.name)).join(", ")}${L.length>12?" and "+(L.length-12)+" more":""}</p>
    <div class="asc-btns"><button type="button" class="btn" data-act="closeModal">Cancel</button><button type="button" class="btn primary" data-act="pmRestYes" data-m="${m.id}">Mark ${L.length} absent</button></div>`));};
ACT.pmRestYes=d=>{const m=meeting(d.m);if(!m||!canMark(m.cls))return;const w=who(),at=new Date().toISOString();let n=0;
  kids(m.cls).forEach(s=>{if(!markOf(m,s.id)){m.marks[s.id]={s:"A",by:w.id,n:w.n,at};n++;}});closeModal();toast(n+" marked absent · see Missed parent meeting");save();};
FORM.pmFollowSave=d=>{const r=meeting(d.r);if(!r||!canMark(r.cls))return;if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")){toast("Choose the follow-up date");return;}
  if(d.date<r.date){toast("The follow-up must be on or after "+fmt(r.date));return;}
  const fl=follows(r),sids=kids(r.cls).filter(s=>final(r,fl,s.id).s==="A"&&d["s_"+s.id]).map(s=>s.id);if(!sids.length){toast("Tick at least one parent");return;}
  if(fl.some(m=>m.date===d.date)){toast("A follow-up on "+fmt(d.date)+" already exists · mark it below");return;}
  const w=who(),id=nid();PTM_ATT[id]={id,cls:r.cls,title:String(d.title||"Follow-up meeting").slice(0,80),date:d.date,of:r.id,sids,by:w.id,byN:w.n,at:new Date().toISOString(),marks:{}};
  audit(`Follow-up parent meeting for ${cl(r.cls)} on ${d.date} (${sids.length} parents)`,"Staff only");toast(`Follow-up arranged for ${sids.length} parent${sids.length===1?"":"s"} on ${fmt(d.date)}`);save();};
ACT.pmClose=d=>{const r=meeting(d.r),s=STUDENTS.find(x=>x.id===d.sid);if(!r||!s||!canMark(r.cls))return;
  openModal(()=>modalFrame("Close without a meeting",`<form data-form="pmCloseSave" class="formgrid"><input type="hidden" name="r" value="${r.id}"><input type="hidden" name="sid" value="${s.id}">
    <p class="full">${esc(s.name)} · ${esc(parentOf(s))}. The parent leaves the follow-up list. The history keeps the reason.</p>
    <div class="field full"><label for="pm-why">Reason</label><select id="pm-why" name="why">${opts(["Met the parent on another day","Spoke to the parent on the phone","The student has left the school","Other"].map(x=>[x,x]))}</select></div>
    <div class="field full"><label for="pm-wn">Note (optional)</label><input id="pm-wn" name="note" maxlength="120" placeholder="e.g. Mother came on 22 Dec"></div>
    <div class="field full"><button class="btn primary">Close the follow-up</button></div></form>`));};
FORM.pmCloseSave=d=>{const r=meeting(d.r);if(!r||!canMark(r.cls))return;const w=who();r.closed=r.closed||{};
  r.closed[d.sid]={why:(d.why+(d.note?" · "+d.note:"")).slice(0,200),by:w.id,n:w.n,at:new Date().toISOString()};closeModal();toast("Closed · removed from the follow-up list");save();};
ACT.pmReopen=d=>{const r=meeting(d.r);if(!r||!canMark(r.cls)||!r.closed)return;delete r.closed[d.sid];toast("Back on the follow-up list");save();};
ACT.pmDel=d=>{const m=meeting(d.m);if(!m||!canMark(m.cls)||(!m.of&&!canNew()))return;if(Object.keys(m.marks||{}).length){toast("Attendance is marked · it can't be deleted");return;}
  if(follows(m).length){toast("Delete its follow-up meetings first");return;}
  delete PTM_ATT[m.id];if(S.ui.pmM===m.id)S.ui.pmM="";toast("Meeting deleted");save();};

/* the principal sees every class */
if(typeof MENUS==="object"&&MENUS.principal){const g=MENUS.principal.find(([,i])=>i.includes("messages"));if(g&&!g[1].includes("tptm"))g[1].splice(g[1].indexOf("messages")+1,0,"tptm");}
})();
