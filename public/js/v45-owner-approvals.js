/* v45 · what the owner approves, and a smarter Decisions page
   New: the monthly salary release and any fee structure change need the director.
   The server checks both again and applies them only after the director approves (server/rules.js). */
(()=>{
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const FE=()=>["accounts","principal"].includes(roleKey());
const n0=v=>{const x=Math.round(+v);return isFinite(x)&&x>=0?x:0;};
const LV=[["pre","UKG and LKG"],["primary","Classes 1 to 5"],["middle","Classes 6 to 8"],["secondary","Classes 9 to 12"]];
const stamp=()=>{const d=new Date();return d.getDate()+" "+MONTHS[d.getMonth()]+" "+now();};
Object.assign(APPROVAL_TYPES,{payroll:"Salary release",feeplan:"Fee structure"});
APPROVAL_RULES.push(
  ["Monthly salary release","Accountant, then the director","2 working days"],
  ["Any change to the fee structure","Accountant or principal, then the director","3 working days"]);
{const old=needsDirector;needsDirector=function(type,data){return type==="payroll"||type==="feeplan"||old(type,data);};}
const monName=ym=>{const [y,m]=String(ym).split("-").map(Number);return ["January","February","March","April","May","June","July","August","September","October","November","December"][m-1]+" "+y;};
const pend=t=>APPROVALS.find(a=>a.type===t&&a.status!=="done");

/* ---------- 1 · salary release goes to the director ---------- */
const netOf=R=>sum((R.rows||[]).map(r=>+r.net||0));
const prevRun=ym=>Object.keys(PAYRUNS).filter(k=>k<ym&&PAYRUNS[k].status==="released").sort().pop();
ACT.spRelease=d=>{const R=PAYRUNS[d.ym];if(!R)return;const neg=R.rows.filter(r=>r.net<0);
  if(neg.length){toast(neg[0].n+"'s net pay is below zero. Reduce the deductions first");return;}
  openModal(()=>modalFrame("Send the "+monName(d.ym)+" salary to the director?",`<p>${R.rows.length} staff · net pay <b>${inr(netOf(R))}</b>.</p><p class="sub">The director approves the salary before it is released. Staff get their slips as soon as it is approved. The pay list can't be changed while it waits.</p>`,
    {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="spReleaseYes" data-ym="${d.ym}">Send for approval</button>`}));};
ACT.spReleaseYes=d=>{const R=PAYRUNS[d.ym];if(!R)return;if(pend("payroll")&&pend("payroll").data.ym===d.ym){toast("Already with the director");closeModal();return;}
  const p=prevRun(d.ym),pn=p?netOf(PAYRUNS[p]):0,net=netOf(R);
  R.status="approval";R.reqAt=stamp();R.reqBy=S.user.n;
  newApproval("payroll",`Salary for ${monName(d.ym)}`,["director"],"2 working days",
    {ym:d.ym,n:R.rows.length,net,gross:sum(R.rows.map(r=>+r.gross||0)),lop:sum(R.rows.map(r=>+r.lop||0)),prev:p||"",prevNet:pn});
  closeModal();audit("Sent the "+monName(d.ym)+" salary to the director for approval","Locked");toast("Sent to the director");save();};
/* the accountant sees that it is waiting */
["accsal","adpay"].filter(id=>PAGES[id]).forEach(id=>{const old=PAGES[id].view;PAGES[id].view=function(){let h=old.apply(this,arguments);
  const R=PAYRUNS[S.ui.payYm];
  if(R&&R.status==="approval")h=h.replace(/(<div class="row ad-btns">)/,`<div class="note amber" role="status"><b>Waiting for the director</b><div>Sent ${esc(R.reqAt||"")}${R.reqBy?" by "+esc(R.reqBy):""}. Slips go to staff as soon as the director approves.</div></div>$1`);
  if(R&&R.status==="sent"&&R.note&&/^Director/.test(R.note))h=h.replace(/(<div class="row ad-btns">)/,`<div class="note red" role="status"><b>The director did not approve</b><div>${esc(R.note)}</div></div>$1`);
  return h.replace(/>Release salary slips</g,">Send to the director for approval<");};});

/* ---------- 2 · fee structure changes go to the director ---------- */
const FIELDS=()=>[...LV.flatMap(([k,l])=>[[["levels",k,"tuition"],l+" · tuition each term"],[["levels",k,"books"],l+" · books"],[["levels",k,"activity"],l+" · activity"]]),
  [["board","CBSE"],"CBSE extra each term"],[["board","Matric"],"State Board extra each term"],[["transport"],"School bus each term"],[["hostel"],"Hostel each term"],[["sibling"],"Sibling discount (%)"],[["admission"],"Admission fee"]];
const at=(o,p)=>p.reduce((x,k)=>x==null?x:x[k],o);
/* what a plan brings in this year, for the students we have now */
const yearIncome=P=>{const T=TERMS.length;return sum(STUDENTS.filter(s=>!s.rte).map(s=>{const lv=LEVEL(s.cls),f=(P.levels||{})[lv];if(!f)return 0;const bd=(typeof BOARDS!=="undefined"&&BOARDS[s.cls])||"Matric";
  return (+f.tuition||0)*T+(+(P.board||{})[bd]||0)*T+(+f.books||0)+(+f.activity||0)+(s.route?(+P.transport||0)*T:0)+(s.hostel?(+P.hostel||0)*T:0);}));};
FORM.acFeeSave=d=>{if(!FE())return;
  const old=FEE_PLAN,P=JSON.parse(JSON.stringify({levels:old.levels,board:old.board,transport:old.transport,hostel:old.hostel||0,sibling:old.sibling,admission:old.admission}));
  LV.forEach(([k])=>{P.levels[k]={tuition:n0(d["t_"+k]),books:n0(d["b_"+k]),activity:n0(d["a_"+k])};});
  P.board={CBSE:n0(d.cbse),Matric:n0(d.matric)};P.transport=n0(d.transport);P.hostel=n0(d.hostel);P.sibling=Math.min(50,n0(d.sibling));P.admission=n0(d.admission);
  const changes=FIELDS().map(([p,l])=>({l,from:+at(old,p)||0,to:+at(P,p)||0})).filter(c=>c.from!==c.to);
  if(!changes.length){toast("No fee has changed");return;}
  if(pend("feeplan")){toast("A fee change is already with the director");return;}
  const before=yearIncome(old),after=yearIncome(P);
  newApproval("feeplan",`Fee structure change · ${changes.length} amount${changes.length>1?"s":""}`,["director"],"3 working days",{plan:P,changes,before,after});
  audit("Sent a fee structure change to the director","Staff only");toast("Sent to the director for approval");save();};
if(PAGES.acfees){const old=PAGES.acfees.view;PAGES.acfees.view=function(){let h=old.apply(this,arguments);const a=pend("feeplan");if(!a||!FE())return h;
  const box=`<div class="note amber" role="status"><b>Waiting for the director</b><div>${a.data.changes.map(c=>`${esc(c.l)}: ${inr(c.from)} → ${inr(c.to)}`).join(" · ")}. The fees below stay as they are until the director approves.</div></div>`;
  return h.replace(/<form data-form="acFeeSave">/,box+'<form data-form="acFeeSave">').replace(">Save fee structure<",">Send changes to the director<");};
  const os=PAGES.acfees.view;PAGES.acfees.view=function(){return os.apply(this,arguments).replace(">Save fee structure<",">Send changes to the director<");};}

/* ---------- what the director sees for these ---------- */
{const oldD=apDetail;apDetail=function(a){const d=a.data||{};
  if(a.type==="payroll")return `${d.n} staff · net ${inr(d.net)}${d.prev?` · last released ${inr(d.prevNet)}`:""}`;
  if(a.type==="feeplan")return d.changes.slice(0,3).map(c=>`${esc(c.l)} ${inr(c.from)} → ${inr(c.to)}`).join(" · ")+(d.changes.length>3?" …":"");
  return oldD(a);};}
{const oldF=apFacts;apFacts=function(a){const d=a.data||{};
  const rows=r=>`<div class="rows">${r.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join("")}</div>`;
  if(a.type==="payroll"){const diff=d.prevNet?d.net-d.prevNet:null;
    return rows([["Month",esc(monName(d.ym))],["Staff",d.n],["Gross pay",inr(d.gross)],["Net pay to transfer",inr(d.net)],["Loss-of-pay days",d.lop||0],
      ...(d.prev?[["Last released ("+esc(monName(d.prev))+")",inr(d.prevNet)],["Change",(diff>=0?"+":"")+inr(diff)]]:[]),["Sent by",esc(nameOf(a.by))+" · "+esc(a.raised||"")]]);}
  if(a.type==="feeplan"){const diff=d.after-d.before;
    return `${table(["Fee","#Now","#New"],d.changes.map(c=>`<tr><td>${esc(c.l)}</td><td class="num">${inr(c.from)}</td><td class="num"><b>${inr(c.to)}</b></td></tr>`))}
      ${rows([["Year's fees, present students",inr(d.before)+" → "+inr(d.after)],["Difference for the year",(diff>=0?"+":"")+inr(diff)],["Sent by",esc(nameOf(a.by))+" · "+esc(a.raised||"")]])}`;}
  return oldF(a);};}
/* "send back" on a one-step request means "not approved, with a note" */
{const oldB=ACT.dirBackSend;ACT.dirBackSend=d=>{const a=APPROVALS.find(x=>x.id===d.id);
  if(!a||!["payroll","feeplan"].includes(a.type))return oldB(d);
  const txt=(($("#dirNote")||{}).value||"").trim();if(!txt){toast("Write a short note");return;}
  a.status="done";a.result="Rejected";a.doneBy="Director";a.back={note:txt.slice(0,400),at:"Today "+now()};
  audit(`Director returned ${a.id} · ${a.title}: ${txt}`,"Staff only");S.ui.dirBack=null;closeModal();toast("Returned with your note");save();};}

/* ---------- the Decisions page, as cards ---------- */
const ICON={hire:"👤",expense:"₹",purchase:"🛒",concession:"％",leave:"🗓",payroll:"💼",feeplan:"🏷"};
const amountOf=a=>{const d=a.data||{};if(a.type==="payroll")return d.net;if(a.type==="hire")return d.basic;if(a.type==="purchase"){const p=PURCHASES.find(x=>x.id===d.pr);return p&&p.amount;}if(a.type==="feeplan")return d.after-d.before;return d.amount;};
const amtLabel=a=>{const v=amountOf(a);if(v==null||isNaN(v))return "";if(a.type==="hire")return inr(v)+"<small>/month</small>";if(a.type==="feeplan")return (v>=0?"+":"")+inr(v)+"<small>/year</small>";return inr(v);};
const waited=a=>{const m=String(a.raised||"").match(/^(Today|Yesterday)/);return m?(m[1]==="Today"?"today":"since yesterday"):esc(a.raised||"");};
const card1=a=>{const mine=canAct(a);return `<article class="dc ${mine?"mine":""}">
  <div class="dc-ic" aria-hidden="true">${ICON[a.type]||"•"}</div>
  <div class="dc-b"><div class="dc-t"><span class="dc-k">${esc(APPROVAL_TYPES[a.type]||a.type)}</span><span class="dc-w">waiting ${waited(a)}</span></div>
    <h3>${esc(a.title)}</h3><p>${apDetail(a)||""}</p><div class="dc-by">From ${esc(nameOf(a.by))}${a.chain.length>1?" · checked by "+a.chain.slice(0,a.step).map(k=>ROLE_NAME[k]||k).join(", "):""}</div>
    ${a.back&&a.status!=="done"?`<div class="dc-note">You asked: ${esc(a.back.note)}</div>`:""}</div>
  <div class="dc-r">${amtLabel(a)?`<div class="dc-amt">${amtLabel(a)}</div>`:""}
    ${mine?`<div class="dc-acts"><button class="btn primary" data-act="approve" data-id="${a.id}">Approve</button><button class="btn" data-act="apView" data-id="${a.id}">Details</button></div>`:`<button class="btn sm" data-act="apView" data-id="${a.id}">Details</button>`}</div></article>`;};
const doneRow=a=>`<button type="button" class="dc-done" data-act="apView" data-id="${a.id}"><span class="pill ${a.result==="Approved"?"ok":"bad"}">${esc(a.result)}</span><span class="grow">${esc(a.title)}</span><small>${esc(APPROVAL_TYPES[a.type]||a.type)}</small></button>`;
PAGES.dirapprovals.title="Decisions";
PAGES.dirapprovals.sub="Big money and people decisions come to you last. Approve, or open Details to return with a note or reject.";
PAGES.dirapprovals.view=function(){
  const mine=forDirector(),withSchool=APPROVALS.filter(a=>a.status!=="done"&&a.chain.includes("director")&&a.chain[a.step]!=="director");
  const done=APPROVALS.filter(a=>a.status==="done"&&a.chain.includes("director")).slice(0,12);
  const t=tab("dirap","mine"),money=sum(mine.map(a=>["payroll","expense","purchase","concession"].includes(a.type)?(+amountOf(a)||0):0));
  return `<div class="dcw">
    <div class="dc-sum"><div><b>${mine.length}</b><span>waiting for you</span></div><div><b>${inr(money)}</b><span>money in these requests</span></div><div><b>${withSchool.length}</b><span>coming to you next</span></div></div>
    ${subtabs("dirap",[["mine",`For you (${mine.length})`],["open",`Coming next (${withSchool.length})`],["done","Decided"],["rules","What comes to you"]])}
    ${t==="mine"?(mine.length?mine.map(card1).join(""):`<div class="dc-empty">✓ You're all caught up</div>`)
     :t==="open"?(withSchool.length?withSchool.map(card1).join(""):`<div class="dc-empty">Nothing on the way</div>`)
     :t==="done"?(done.length?`<div class="card dc-list">${done.map(doneRow).join("")}</div>`:`<div class="dc-empty">No decisions yet</div>`)
     :`<div class="card dc-rules">${APPROVAL_RULES.filter(r=>/director/i.test(r[1])).map(r=>`<div><b>${esc(r[0])}</b><span>${esc(r[1])}</span><small>${esc(r[2])}</small></div>`).join("")}</div>`}
  </div>`;};
})();
