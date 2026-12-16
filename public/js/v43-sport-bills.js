/* v43 · Sports items: a list by sport with − / + counts, and bill requests to the accountant
   P.E.T: Items tab (grouped by sport, change counts with − and +) and Bill requests tab (shop, items and quantities,
   amount, bill photo). The accountant pays (written in Expenses) or rejects with a reason. When paid, the P.E.T adds
   the bought items to the stock with one tap.
   Records: SBILLS [{id,date,vendor,lines:[{itemId,name,sport,qty}],amount,note,file,by,at,status,decidedBy,decidedAt,reason,mode,ref,stocked}] */
(function(){
const page=h=>`<div class="ec-page pt-page">${h}</div>`;
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const nrm=x=>String(x||"").toLowerCase().trim();
const isoToday=()=>DAY_DATE[TODAY.day];
const seq=(list,pre)=>pre+(Math.max(0,...list.map(x=>+String(x.id).split("-").pop()||0))+1);
const ICON={Football:"⚽",Cricket:"🏏",Volleyball:"🏐",Basketball:"🏀",Kabaddi:"🤼","Kho-Kho":"🏃",Athletics:"🏃",Badminton:"🏸","Table tennis":"🏓",Throwball:"🏐",Hockey:"🏑",Handball:"🤾",Chess:"♟",Yoga:"🧘",Swimming:"🏊",Carrom:"🎯",General:"🧰",Other:"🏅"};
const ic=s=>ICON[s]||"🏅";
const SPORTS=["Football","Cricket","Volleyball","Basketball","Kabaddi","Kho-Kho","Athletics","Badminton","Table tennis","Throwball","Hockey","Handball","Chess","Yoga","Swimming","Carrom","General","Other"];
const out=x=>(x.issues||[]).filter(i=>!i.back).reduce((a,i)=>a+(+i.qty||0),0);
const avail=x=>(+x.qty||0)-(+x.damaged||0)-out(x);
const fmtD=iso=>{const d=new Date(String(iso||"")+"T00:00:00");return isNaN(d)?String(iso||""):d.toLocaleDateString("en-IN",{day:"numeric",month:"short"});};
const stamp=()=>new Date().toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const BST={pending:["With the accountant","warn"],paid:["Paid","ok"],rejected:["Rejected","bad"]};
const PET=()=>S.role==="teacher"&&(S.user.subs||[]).includes("Physical Education");

/* ================= P.E.T: Sports items with two tabs ================= */
if(PAGES.petitems){const oldView=PAGES.petitems.view;
  PAGES.petitems.sub="Every ball, bat and net: change the count with − and +, give items out, and send bills to the accountant.";
  PAGES.petitems.view=function(){
    const t=tab("piT","items")==="bills"?"bills":"items",pend=SBILLS.filter(b=>b.status==="pending").length,toStock=SBILLS.filter(b=>b.status==="paid"&&!b.stocked).length;
    const tabs=`<div class="seg ad-seg">${[["items","Items"],["bills","Bill requests"]].map(([k,l])=>`<button class="segbtn${t===k?" on":""}" data-ui="piT:${k}" aria-pressed="${t===k}">${l}${k==="bills"&&(pend||toStock)?` <small>${pend+toStock}</small>`:""}</button>`).join("")}</div>`;
    return page(itemsView());   /* bill requests removed with the money features */
  };}
function itemsView(){
  const sp=tab("piS","all"),q=nrm(tab("piQ",""));
  const list=SPORT_ITEMS.filter(x=>(sp==="all"||x.sport===sp)&&(!q||nrm(x.name+" "+x.sport+" "+x.place).includes(q)));
  const sports=[...new Set(SPORT_ITEMS.map(x=>x.sport))].sort();
  const tot=SPORT_ITEMS.reduce((a,x)=>a+(+x.qty||0),0),o=SPORT_ITEMS.reduce((a,x)=>a+out(x),0),dmg=SPORT_ITEMS.reduce((a,x)=>a+(+x.damaged||0),0);
  const low=SPORT_ITEMS.filter(x=>x.qty>0&&avail(x)<=2);
  const groups=[...new Set(list.map(x=>x.sport))].sort((a,b)=>a.localeCompare(b));
  const shut=S.ui.siShut||{};
  const chip=(v,l,n)=>`<button type="button" class="si-chip${sp===v?" on":""}" data-ui="piS:${esc(v)}" aria-pressed="${sp===v}">${v==="all"?"":`<span aria-hidden="true">${ic(v)}</span>`}${esc(l)}<small>${n}</small></button>`;
  const row=x=>{const a=avail(x),ot=out(x),dm=+x.damaged||0,min=ot+dm,isLow=x.qty>0&&a<=2;
    const issues=(x.issues||[]).filter(i=>!i.back);
    return `<div class="si-row${isLow?" low":""}">
      <div class="si-name"><b>${esc(x.name)}</b>
        <span class="si-meta"><span class="si-free">${a} free</span>${ot?`<span class="si-out">${ot} out</span>`:""}${dm?`<span class="si-dmg">${dm} damaged</span>`:""}${isLow?`<span class="si-low">Low</span>`:""}<span class="si-place">${esc(x.place||"")}</span></span>
        ${x.qty?`<span class="si-bar" aria-hidden="true"><i class="f" style="width:${a/x.qty*100}%"></i><i class="o" style="width:${ot/x.qty*100}%"></i><i class="d" style="width:${dm/x.qty*100}%"></i></span>`:""}
        ${issues.map(i=>`<span class="si-iss2">↗ ${i.qty} with <b>${esc(i.toName)}</b>${i.due?` · back ${esc(fmtD(i.due))}`:""}${i.due&&i.due<isoToday()?` <em>late</em>`:""}</span>`).join("")}</div>
      <div class="si-step" role="group" aria-label="How many ${esc(x.name)}"><button type="button" data-act="siStep" data-id="${x.id}" data-n="-1" aria-label="One less ${esc(x.name)}"${x.qty<=min?" disabled":""}>−</button><b>${x.qty}</b><button type="button" data-act="siStep" data-id="${x.id}" data-n="1" aria-label="One more ${esc(x.name)}">+</button></div>
      <button type="button" class="si-dots" data-act="siMenu" data-id="${x.id}" aria-label="More for ${esc(x.name)}">⋯</button></div>`;};
  return `<div class="si-sum"><span><b>${SPORT_ITEMS.length}</b> items</span><span><b>${tot-o-dmg}</b> free</span><span><b>${o}</b> given out</span><span${dmg?' class="warn"':""}><b>${dmg}</b> damaged</span>${low.length?`<span class="warn"><b>${low.length}</b> low</span>`:""}</div>
    <div class="si-tools"><div class="field si-search"><label for="ui-piQ" class="vh">Search</label><input id="ui-piQ" type="search" data-set="piQ" value="${esc(tab("piQ",""))}" placeholder="Search items"></div>
      <button class="btn" data-act="piCsv" aria-label="Download the list">Download</button><button class="btn primary" data-act="piNew">+ Add item</button></div>
    <div class="si-chips" role="group" aria-label="Sport">${chip("all","All",SPORT_ITEMS.length)}${sports.map(s=>chip(s,s,SPORT_ITEMS.filter(x=>x.sport===s).length)).join("")}</div>
    ${groups.map(g=>{const its=list.filter(x=>x.sport===g).sort((a,b)=>a.name.localeCompare(b.name)),closed=!!shut[g]&&!q;
      return `<section class="card si-grp${closed?" shut":""}"><h3><button type="button" class="si-gh" data-act="siFold" data-s="${esc(g)}" aria-expanded="${!closed}"><span aria-hidden="true">${ic(g)}</span>${esc(g)}<small>${its.length} item${its.length===1?"":"s"} · ${its.reduce((a,x)=>a+(+x.qty||0),0)} pieces</small><i class="si-car" aria-hidden="true">${closed?"▸":"▾"}</i></button><button class="btn sm si-add" data-act="siAddIn" data-s="${esc(g)}" aria-label="Add an item to ${esc(g)}">+ Item</button></h3>
        ${closed?"":its.map(row).join("")}</section>`;}).join("")||card(`<div class="empty">No items match.</div>`)}`;
}
ACT.siFold=d=>{const m=S.ui.siShut||(S.ui.siShut={});m[d.s]=!m[d.s];render(true);};
ACT.siMenu=d=>{const x=SPORT_ITEMS.find(i=>i.id===d.id);if(!x)return;const a=avail(x);
  const iss=(x.issues||[]).filter(i=>!i.back);
  openModal(()=>modalFrame(`<span aria-hidden="true">${ic(x.sport)}</span> ${esc(x.name)}`,`<div class="si-sheet-sum"><span><b>${x.qty}</b> in all</span><span><b>${a}</b> free</span><span><b>${out(x)}</b> out</span><span><b>${x.damaged||0}</b> damaged</span></div>
    <div class="si-sheet">
      <button type="button" data-act="siDo" data-k="give" data-id="${x.id}"${a>0?"":" disabled"}><span aria-hidden="true">↗</span><b>Give out</b><small>To a team, a house or a student</small></button>
      <button type="button" data-act="siDo" data-k="dmg" data-id="${x.id}"${a>0?"":" disabled"}><span aria-hidden="true">⚠</span><b>Mark one damaged</b><small>${a} free now</small></button>
      ${x.damaged?`<button type="button" data-act="siDo" data-k="fix" data-id="${x.id}"><span aria-hidden="true">✓</span><b>One repaired</b><small>Back in use</small></button>`:""}
      <button type="button" data-act="siDo" data-k="edit" data-id="${x.id}"><span aria-hidden="true">✎</span><b>Edit</b><small>Name, sport, count, kept in</small></button>
    </div>
    ${iss.length?`<h4 class="si-h4">Given out</h4>${iss.map(i=>`<div class="pi-iss"><span class="grow">${i.qty} with <b>${esc(i.toName)}</b><small>since ${esc(fmtD(i.on))}${i.due?" · back by "+esc(fmtD(i.due)):""}</small></span><button class="btn sm" data-act="siDo" data-k="back" data-id="${x.id}" data-i="${i.id}">Returned</button></div>`).join("")}`:""}`,
    {sub:esc(x.place||"")}));};
ACT.siDo=d=>{const k=d.k;if(k!=="back")closeModal();
  if(k==="give")setTimeout(()=>ACT.piIssue({id:d.id}),30);
  if(k==="dmg")ACT.piDmg({id:d.id});
  if(k==="fix")ACT.piFix({id:d.id});
  if(k==="edit")setTimeout(()=>ACT.piEdit({id:d.id}),30);
  if(k==="back"){ACT.piBack({id:d.id,i:d.i});setTimeout(()=>ACT.siMenu({id:d.id}),60);}};
ACT.siStep=d=>{const x=SPORT_ITEMS.find(i=>i.id===d.id);if(!x)return;const n=+d.n,min=out(x)+(+x.damaged||0);
  if(n<0&&x.qty<=min){toast(min?`${out(x)} given out and ${x.damaged||0} damaged: the count can't go lower`:"Already 0");return;}
  x.qty=Math.max(0,(+x.qty||0)+n);clearTimeout(S.ui.siT);const id=x.id;
  S.ui.siT=setTimeout(()=>{const y=SPORT_ITEMS.find(i=>i.id===id);if(y)audit(`Sports item ${y.name}: now ${y.qty}`,"Staff only");},1500);save();};
ACT.siAddIn=d=>{S.ui.piEd=null;ACT.piNew();setTimeout(()=>{const s=document.getElementById("pi-s");if(s)s.value=d.s;const n=document.getElementById("pi-n");if(n)n.focus();},30);};

/* ----- bill requests (P.E.T side) ----- */
function billsView(){
  const mine=SBILLS.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  return `<div class="pt-top"><button class="btn primary" data-act="sbNew">+ New bill request</button></div>
    ${mine.length?`<div class="od-list">${mine.map(b=>billCard(b,"pet")).join("")}</div>`:card(`<div class="pt-empty"><span aria-hidden="true">🧾</span><b>No bills yet</b><p class="sub">Bought balls, bats or nets? Send the bill to the accountant here.</p></div>`)}`;
}
function billCard(b,side){const by=TEACHERS.find(t=>t.id===b.by);
  return `<div class="card od-card sb-card"><div class="od-ch"><div class="grow"><b>${esc(b.vendor)} · ${inr(+b.amount)}</b><small>${esc(b.id)} · ${esc(fmtD(b.date))}${side==="acc"?" · from "+esc(by?by.n:"P.E.T"):""}</small></div>${pill(BST[b.status][0],BST[b.status][1])}</div>
    <ul class="sb-lines">${(b.lines||[]).map(l=>`<li><span aria-hidden="true">${ic(l.sport)}</span>${esc(l.name)} <b>× ${l.qty}</b></li>`).join("")}</ul>
    ${b.note?`<div class="sub">${esc(b.note)}</div>`:""}
    ${b.file?`<a class="btn sm" href="/api/file/${esc(b.file.id)}" download>Bill photo · ${esc(b.file.name||"file")}</a>`:""}
    ${b.status==="rejected"&&b.reason?`<div class="od-note"><b>Accountant:</b> ${esc(b.reason)}</div>`:""}
    ${b.status==="paid"?`<div class="sub">Paid ${esc(b.decidedAt||"")} · ${esc(b.mode||"")}${b.ref?" "+esc(b.ref):""}</div>`:""}
    <div class="acts">${side==="acc"&&b.status==="pending"?`<button class="btn sm" data-act="sbNo" data-id="${b.id}">Reject</button><button class="btn sm primary" data-act="sbPay" data-id="${b.id}">Pay</button>`:""}
      ${side==="pet"&&b.status==="paid"&&!b.stocked?`<button class="btn sm primary" data-act="sbStock" data-id="${b.id}">Add to stock</button>`:""}${side==="pet"&&b.stocked?pill("Added to stock","info"):""}</div></div>`;}
const SB=()=>S.ui.sbF||(S.ui.sbF={vendor:"",date:isoToday(),amount:"",note:"",lines:[{itemId:"",name:"",sport:"Cricket",qty:1}]});
ACT.sbNew=()=>{S.ui.sbF=null;SB();openModal(sbForm,{wide:true});};
function sbForm(){const f=SB();
  const opt=l=>`<option value="">New item (type the name)</option>`+SPORT_ITEMS.slice().sort((a,b)=>a.sport.localeCompare(b.sport)||a.name.localeCompare(b.name)).map(x=>`<option value="${x.id}"${l.itemId===x.id?" selected":""}>${esc(x.sport)} · ${esc(x.name)}</option>`).join("");
  return modalFrame("New bill request",`<div class="formgrid">
    <div class="field"><label for="sb-v">Shop / vendor</label><input id="sb-v" data-chg="sbSet" data-k="vendor" value="${esc(f.vendor)}" placeholder="e.g. Sri Murugan Sports, Karur" maxlength="60"></div>
    <div class="field"><label for="sb-d">Bill date</label><input id="sb-d" type="date" data-chg="sbSet" data-k="date" value="${esc(f.date)}"></div>
    <div class="field full"><span class="flabel">Items bought</span>
      <div class="sb-rows">${f.lines.map((l,i)=>`<div class="sb-row"><select data-chg="sbLine" data-i="${i}" data-k="itemId" aria-label="Item">${opt(l)}</select>
        ${l.itemId?"":`<input data-chg="sbLine" data-i="${i}" data-k="name" value="${esc(l.name)}" placeholder="Item name" aria-label="New item name"><select data-chg="sbLine" data-i="${i}" data-k="sport" aria-label="Sport">${opts(SPORTS.map(s=>[s,s]),l.sport)}</select>`}
        <div class="si-step sm"><button type="button" data-act="sbQty" data-i="${i}" data-n="-1" aria-label="One less">−</button><b>${l.qty}</b><button type="button" data-act="sbQty" data-i="${i}" data-n="1" aria-label="One more">+</button></div>
        ${f.lines.length>1?`<button type="button" class="pt-x" data-act="sbDel" data-i="${i}" aria-label="Remove line">✕</button>`:""}</div>`).join("")}</div>
      <button type="button" class="btn sm" data-act="sbAdd" style="margin-top:6px">+ Another item</button></div>
    <div class="field"><label for="sb-a">Total amount (₹)</label><input id="sb-a" type="number" min="1" data-chg="sbSet" data-k="amount" value="${esc(f.amount)}" inputmode="numeric"></div>
    <div class="field"><label for="sb-f">Bill photo or PDF</label><input id="sb-f" type="file" accept="image/*,application/pdf"></div>
    <div class="field full"><label for="sb-n">Note (optional)</label><input id="sb-n" data-chg="sbSet" data-k="note" value="${esc(f.note)}" maxlength="120" placeholder="e.g. For the zonal tournament"></div></div>`,
    {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="sbSend">Send to the accountant</button>`});}
const reopen=()=>openModal(sbForm,{wide:true});
const keepSB=()=>{const f=SB();document.querySelectorAll('[data-chg="sbSet"]').forEach(el=>{f[el.dataset.k]=el.value;});document.querySelectorAll('[data-chg="sbLine"]').forEach(el=>{const l=f.lines[+el.dataset.i];if(l)l[el.dataset.k]=el.value;});};
ACT.sbSet=(d,el)=>{SB()[d.k]=el.value;};
ACT.sbLine=(d,el)=>{keepSB();const l=SB().lines[+d.i];if(!l)return;l[d.k]=el.value;if(d.k==="itemId"){const x=SPORT_ITEMS.find(i=>i.id===el.value);if(x){l.name=x.name;l.sport=x.sport;}else{l.name="";}reopen();}};
ACT.sbQty=d=>{keepSB();const l=SB().lines[+d.i];if(!l)return;l.qty=Math.max(1,Math.min(999,(+l.qty||1)+(+d.n)));reopen();};
ACT.sbAdd=()=>{keepSB();SB().lines.push({itemId:"",name:"",sport:"Cricket",qty:1});reopen();};
ACT.sbDel=d=>{keepSB();SB().lines.splice(+d.i,1);reopen();};
ACT.sbSend=async()=>{keepSB();const f=SB();
  const lines=f.lines.map(l=>{const x=SPORT_ITEMS.find(i=>i.id===l.itemId);return {itemId:x?x.id:"",name:x?x.name:String(l.name||"").trim(),sport:x?x.sport:l.sport,qty:+l.qty||1};});
  if(!String(f.vendor||"").trim()){toast("Enter the shop or vendor");return;}
  if(lines.some(l=>!l.name)){toast("Choose or type every item");return;}
  if(!(+f.amount>0)){toast("Enter the total amount");return;}
  const el=document.getElementById("sb-f"),file=el&&el.files&&el.files[0];let fileRec=null;
  if(file){if(file.size>8e6){toast("The bill photo is too big (over 8 MB)");return;}try{toast("Uploading the bill…");const r=await uploadFile(file);fileRec={id:r.id,name:r.name};}catch(e){toast("Upload failed: "+e.message);return;}}
  const b={id:seq(SBILLS,"SB-"),date:f.date||isoToday(),vendor:String(f.vendor).trim(),lines,amount:Math.round(+f.amount),note:String(f.note||"").trim(),file:fileRec,by:me().id,at:new Date().toISOString(),status:"pending"};
  SBILLS.unshift(b);S.ui.sbF=null;closeModal();S.ui.piT="bills";audit(`Sports bill ${b.id} sent to the accountant: ${b.vendor} ${inr(b.amount)}`,"Staff only");toast("Sent to the accountant");save();};
ACT.sbStock=d=>{const b=SBILLS.find(x=>x.id===d.id);if(!b||b.status!=="paid"||b.stocked)return;
  b.lines.forEach(l=>{let x=l.itemId&&SPORT_ITEMS.find(i=>i.id===l.itemId);
    if(!x)x=SPORT_ITEMS.find(i=>nrm(i.name)===nrm(l.name)&&i.sport===l.sport);
    if(x)x.qty=(+x.qty||0)+(+l.qty||0);else SPORT_ITEMS.push({id:seq(SPORT_ITEMS,"SI-"),name:l.name,sport:l.sport,qty:+l.qty||0,damaged:0,place:"Store room",issues:[]});});
  b.stocked=true;audit(`Added bill ${b.id} items to the sports stock`,"Staff only");toast("Added to stock");save();};

/* ================= accountant: bill requests ================= */
if(OFFICE_ROLES.accounts){const g=OFFICE_ROLES.accounts.menu[0][1];if(!g.includes("acbills"))g.splice(Math.max(0,g.indexOf("accsal"))+1,0,"acbills");}
if(typeof SHORT_NAMES!=="undefined")Object.assign(SHORT_NAMES,{acbills:"Bills"});
PAGES.acbills={name:"Bill requests",icon:"money",mod:"core",title:"Bill requests",sub:"Bills sent by the P.E.T for sports items. Pay them (written in Expenses) or reject with a reason.",
  view(){
    const t=tab("abT","pending")==="all"?"all":"pending",list=SBILLS.filter(b=>t==="all"||b.status==="pending");
    const pend=SBILLS.filter(b=>b.status==="pending");
    const tabs=`<div class="seg ad-seg">${[["pending","Waiting"],["all","All bills"]].map(([k,l])=>`<button class="segbtn${t===k?" on":""}" data-ui="abT:${k}" aria-pressed="${t===k}">${l}${k==="pending"?` <small>${pend.length}</small>`:""}</button>`).join("")}</div>`;
    return `<div class="ec-page">${tabs}<div class="grid g3">${stat("Waiting",pend.length,inr(pend.reduce((a,b)=>a+(+b.amount||0),0)))}${stat("Paid this year",SBILLS.filter(b=>b.status==="paid").length,inr(SBILLS.filter(b=>b.status==="paid").reduce((a,b)=>a+(+b.amount||0),0)))}${stat("Rejected",SBILLS.filter(b=>b.status==="rejected").length,"")}</div>
      ${list.length?`<div class="od-list">${list.map(b=>billCard(b,"acc")).join("")}</div>`:card(`<div class="empty">${t==="pending"?"No bills waiting.":"No bills yet."}</div>`)}
      ${note("Transport bills","Bills from the transport head are in Transport accounts → Bill requests.","blue")}</div>`;
  }};
const ACC=()=>roleKey()==="accounts"||S.role==="principal";
ACT.sbPay=d=>{const b=SBILLS.find(x=>x.id===d.id);if(!b||!ACC())return;
  openModal(()=>modalFrame("Pay "+esc(b.id),`<p>${esc(b.vendor)} · <b>${inr(+b.amount)}</b></p><form data-form="sbPayGo" class="formgrid"><input type="hidden" name="id" value="${b.id}">
    <div class="field"><label for="sp-m">Paid by</label><select id="sp-m" name="mode">${opts(["Cash","UPI","Bank transfer","Cheque"].map(x=>[x,x]),"UPI")}</select></div>
    <div class="field"><label for="sp-r">Reference (optional)</label><input id="sp-r" name="ref" maxlength="40" placeholder="UPI ref / cheque no."></div>
    <div class="field full"><button class="btn primary">Pay ${inr(+b.amount)}</button></div></form>`));};
FORM.sbPayGo=d=>{const b=SBILLS.find(x=>x.id===d.id);if(!b||b.status!=="pending"||!ACC())return;
  Object.assign(b,{status:"paid",decidedBy:S.user.n,decidedAt:stamp(),mode:d.mode,ref:String(d.ref||"").trim()});
  EXPENSES.unshift({date:"Today",head:`Sports items · bill ${b.id}`,vendor:b.vendor,amount:+b.amount,mode:d.mode});
  const pet=TEACHERS.find(t=>t.id===b.by);if(pet)message(pet.n,`Your sports bill ${b.id} (${b.vendor}, ${inr(+b.amount)}) is paid. Add the items to the stock.`,"App","bill");
  closeModal();audit(`Paid sports bill ${b.id} ${inr(+b.amount)} to ${b.vendor}`,"Staff only");toast("Paid · written in Expenses");save();};
ACT.sbNo=d=>{const b=SBILLS.find(x=>x.id===d.id);if(!b||!ACC())return;S.ui.sbNoId=b.id;
  openModal(()=>modalFrame("Reject "+esc(b.id),`<form data-form="sbNoGo" class="formgrid"><div class="field full"><label for="sn-r">Reason</label><input id="sn-r" name="reason" required maxlength="160" placeholder="e.g. Bill photo not clear"></div><div class="field full"><button class="btn primary">Reject the bill</button></div></form>`));};
FORM.sbNoGo=d=>{const b=SBILLS.find(x=>x.id===S.ui.sbNoId);if(!b||b.status!=="pending"||!ACC())return;
  Object.assign(b,{status:"rejected",decidedBy:S.user.n,decidedAt:stamp(),reason:String(d.reason||"").trim()});
  const pet=TEACHERS.find(t=>t.id===b.by);if(pet)message(pet.n,`Your sports bill ${b.id} was rejected: ${b.reason}`,"App","bill");
  closeModal();audit(`Rejected sports bill ${b.id}: ${b.reason}`,"Staff only");toast("Rejected · P.E.T told");save();};
})();
