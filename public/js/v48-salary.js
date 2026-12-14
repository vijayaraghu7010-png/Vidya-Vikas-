/* v48 + v49 · Salary for the accountant, on autopilot.
   The ERP does the work; the accountant only steps in when something needs a person.
   Automatic (server, every hour · server.js autoPayroll):
     · on the 1st, last month's salary is worked out from each person's pay and the staff attendance
     · advances are recovered every month from the salary plan, monthly deductions are applied
     · the figures stay up to date while the month is open
     · on the set day it goes to the director by itself when every check passes; otherwise the accountant is emailed why
     · after approval the slips are released and staff are emailed (v45 / rules.js)
   People: the director approves; the accountant taps "Mark as paid" when the bank has paid.
   The formula and the automation live in payroll.js, shared with the server. */
(()=>{
const MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
const monName=ym=>{const [y,m]=String(ym).split("-").map(Number);return MON[m-1]+" "+y;};
const monShort=ym=>{const [y,m]=String(ym).split("-").map(Number);return MON[m-1].slice(0,3)+" "+y;};
const ymAdd=(ym,n)=>{let [y,m]=ym.split("-").map(Number);m+=n;while(m<1){m+=12;y--;}while(m>12){m-=12;y++;}return y+"-"+String(m).padStart(2,"0");};
const THIS_YM=todayISO.slice(0,7),LAST_YM=ymAdd(THIS_YM,-1);
const stampNow=()=>{const d=new Date();return d.getDate()+" "+MONTHS[d.getMonth()]+" "+now();};
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const n0=v=>{const x=Math.round(+String(v==null?"":v).replace(/[₹,\s]/g,""));return isFinite(x)&&x>0?x:0;};
const rup=v=>v?Number(v).toLocaleString("en-IN"):"—";
const ALL=()=>[...TEACHERS,...OFFICE,...WORKERS];
const byId=id=>ALL().find(s=>s.id===id);
const GROUPS=["Faculty","Office","Support staff"];
const CAN=()=>["accounts","principal"].includes(roleKey());
const OPEN=st=>["none","draft","sent"].includes(st);
const EDIT=PAY_EDITS;
const LABEL={oAdv:"Advance due",nAdv:"New advance",lessAdv:"Recover now",ded1:"Deduction 1",ded2:"Deduction 2",other:"Other"};
const ESI_SCHOOL=0.0325;
const fmtDay=iso=>{const [y,m,d]=String(iso||"").split("-").map(Number);return d?d+" "+MON[m-1].slice(0,3)+" "+y:String(iso||"");};
const SET=()=>paySet(PAYPLAN);

/* ---------- figures (shared with the server) ---------- */
const DATA=()=>({TEACHERS,OFFICE,WORKERS,SATT,SATT_MONTH,PAYRUNS,PAYPLAN});
const runOf=ym=>PAYRUNS[ym]||null;
const prevYm=ym=>lastReleased(ym,PAYRUNS);
const buildRows=ym=>buildPayRows(ym,DATA());
const totals=rows=>{const t={};["fixed","cash","con","basic","da","hra","gross","lopAmt","epfAmt","esiAmt","oAdv","nAdv","lessAdv","ded1","ded2","other","total","balAdv","net","lop"].forEach(k=>{t[k]=sum(rows.map(r=>+r[k]||0));});return t;};
const kindOf=r=>r.kind||"Support staff";
function rowsFor(ym){const R=runOf(ym),st=R?R.status:"none";return OPEN(st)?buildRows(ym):R.rows;}
const flagged=cs=>{const m=new Map();cs.forEach(c=>{if(c.id==="gone")return;c.list.forEach(r=>{if(!m.has(r.id))m.set(r.id,c);});});return m;};
/* the month the accountant should look at: an open one, else last month */
function focusYm(){const open=Object.keys(PAYRUNS).filter(k=>OPEN(PAYRUNS[k].status)).sort();if(open.length)return open[0];
  const rel=Object.keys(PAYRUNS).filter(k=>PAYRUNS[k].status==="released"&&!PAYRUNS[k].paid).sort();if(rel.length)return rel[0];
  const ap=Object.keys(PAYRUNS).filter(k=>PAYRUNS[k].status==="approval").sort();return ap[0]||LAST_YM;}
const sendDate=ym=>{const d=SET().sendDay;const n=ymAdd(ym,1);return d+" "+monShort(n);};

/* ---------- the top card: what is happening, and the one thing to do ---------- */
function hero(ym,R,rows,cs){
  const st=R?R.status:"none",can=CAN(),set=SET(),stops=payStops(cs),t=totals(rows),bad=cs.some(c=>c.tone==="bad");
  const card=(tone,icon,title,text,btns)=>`<section class="sx-hero t-${tone}"><div class="sx-hi" aria-hidden="true">${icon}</div><div class="sx-hb"><h3>${title}</h3><p>${text}</p>${btns&&can?`<div class="row">${btns}</div>`:""}</div></section>`;
  if(ym>=THIS_YM)return card("info","◔",monName(ym)+" is still running",`The ERP works out this month's salary by itself on 1 ${monShort(ymAdd(ym,1))}, from the attendance. The figures below are a preview.`,"");
  if(st==="none")return card("info","◔","Not worked out yet",set.autoPrep?"The ERP works it out by itself within the hour. You can also do it now.":"Automatic work-out is off. Work it out now.",`<button class="btn primary" data-act="sxFresh" data-ym="${ym}">Work it out now</button>`);
  if(OPEN(st)){
    if(R.note&&/^Director/.test(R.note))return card("bad","↩","The director sent it back",esc(R.note.replace(/^Director:\s*/,""))+". Fix it and send it again.",`<button class="btn primary" data-act="sxAsk" data-ym="${ym}">Send to the director again</button>`);
    if(stops.length)return card(bad?"bad":"warn","!",stops.length+(stops.length>1?" things need":" thing needs")+" a look",(bad?"It can't go to the director until this is fixed.":"Check the names below. If they are right, send it yourself.")+" Everything else is done.",
      `${bad?"":`<button class="btn primary" data-act="sxAsk" data-ym="${ym}">They're right · send to the director</button>`}<button class="btn" data-ui="sxT:all">See everyone</button>`);
    const auto=set.autoSend&&!R.hold;
    return card("ok","✓","Ready · every check passed",`${rows.length} staff, net pay <b>${inr(t.net)}</b>. ${auto?`The ERP sends it to the director on <b>${sendDate(ym)}</b> by itself. Nothing to do.`:R.hold?"Automatic sending is on hold for this month.":"Automatic sending is off."}`,
      `<button class="btn primary" data-act="sxAsk" data-ym="${ym}">Send now</button>${set.autoSend?`<button class="btn" data-act="sxHold" data-ym="${ym}">${R.hold?"Let the ERP send it":"Hold, don't send yet"}</button>`:""}`);
  }
  if(st==="approval")return card("info","⧗","With the director",`Sent ${esc(R.reqAt||"")}${R.reqBy?" · "+esc(R.reqBy):""}. Staff get their slips as soon as it is approved. Nothing to do.`,"");
  if(!R.paid)return card("warn","₹","Approved · pay the staff",`The director approved ${esc(R.relAt||"")}. Slips are with the staff. Transfer <b>${inr(t.net)}</b>${t.cash?` (and ${inr(t.cash)} cash pay)`:""}, then tap Mark as paid.`,
    `<button class="btn primary" data-act="sxPaid" data-ym="${ym}">Mark as paid</button><button class="btn" data-act="sxBank" data-ym="${ym}">Payment list</button>`);
  return card("ok","✓","All done for "+monName(ym),`Paid on ${esc(fmtDay(R.paid.on))} by ${esc(R.paid.mode)}${R.paid.ref?" · ref "+esc(R.paid.ref):""}. ${ymAdd(ym,1)<THIS_YM?"":`${monName(ymAdd(ym,1))} is worked out by itself on 1 ${monShort(ymAdd(ym,2))}.`}`,
    `<button class="btn" data-act="spSlipsAll" data-ym="${ym}">Print all slips</button><button class="btn" data-act="sxUnpaid" data-ym="${ym}">Undo paid</button>`);
}
/* ---------- what the ERP did by itself ---------- */
function autoLog(ym,R,rows){
  const t=totals(rows),lop=rows.filter(r=>r.lop),adv=rows.filter(r=>r.lessAdv),nadv=rows.filter(r=>r.nAdv),ded=rows.filter(r=>r.ded1),man=rows.filter(r=>(r.man||[]).length);
  const li=(ok,txt)=>`<li class="${ok?"ok":""}"><span aria-hidden="true">${ok?"✓":"•"}</span>${txt}</li>`;
  const items=[
    li(true,R&&R.auto?`Worked out by the ERP on ${esc(R.at||"")}`:R?`Worked out ${esc(R.at||"")}`:"Worked out from today's records"),
    li(true,lop.length?`Loss of pay from HR attendance: ${lop.length} staff, ${t.lop} days, ${inr(t.lopAmt)}`:"Attendance checked: no loss of pay"),
    li(true,`EPF ${inr(t.epfAmt)} and ESI ${inr(t.esiAmt)} worked out`),
    adv.length?li(true,`Advances recovered: ${adv.length} staff, ${inr(t.lessAdv)}`):"",
    nadv.length?li(true,`New advances added: ${nadv.length} staff, ${inr(t.nAdv)}`):"",
    ded.length?li(true,`Monthly deductions: ${ded.length} staff, ${inr(t.ded1)}`):"",
    R&&R.autoAt&&R.autoAt!==R.at?li(true,`Kept up to date with the latest attendance · ${esc(R.autoAt)}`):"",
    R&&R.reqBy&&/ERP/.test(R.reqBy)?li(true,`Sent to the director by itself · ${esc(R.reqAt||"")}`):"",
    man.length?li(false,`${man.length} staff have figures typed by hand this month (kept as typed)`):""];
  return `<section class="block sx-log"><h2>What the ERP did <small>${monName(ym)}</small></h2><ul>${items.join("")}</ul></section>`;
}
function kpis(ym,rows){
  const t=totals(rows),p=prevYm(ym),pn=p?sum((PAYRUNS[p].rows||[]).map(r=>+r.net||0)):null,d=pn!=null?t.net-pn:null;
  const by=GROUPS.map(g=>[g,rows.filter(r=>kindOf(r)===g).length]).filter(x=>x[1]).map(x=>x[1]+" "+(x[0]==="Support staff"?"support":x[0].toLowerCase())).join(" · ");
  return `<div class="grid g4 sx-kpi">${stat("Net pay to transfer",inr(t.net),d==null?"no earlier month to compare":(d>=0?"▲ ":"▼ ")+inr(Math.abs(d))+" from "+monShort(p))}
    ${stat("Staff",rows.length,by||"—")}
    ${stat("Gross",inr(t.gross),t.lop?t.lop+" days loss of pay · "+inr(t.lopAmt):"no loss of pay")}
    ${stat("Deductions",inr(t.total),"EPF "+inr(t.epfAmt)+" · ESI "+inr(t.esiAmt)+(t.lessAdv?" · advance "+inr(t.lessAdv):""))}</div>
    ${t.cash?`<p class="sub sx-cash">Cash pay of <b>${inr(t.cash)}</b> is paid separately, not through the bank.</p>`:""}`;
}
function checksBlock(cs){
  if(!cs.length)return "";
  return `<section class="sx-checks" aria-label="Checks">${cs.map(c=>`<div class="sx-chk t-${c.tone}"><div><b>${c.title} <span class="pill ${c.tone}">${c.list.length}</span></b><span>${c.why}</span>
    <div class="sx-names">${c.list.slice(0,8).map(r=>`<button type="button" class="sx-name" data-act="sxPerson" data-id="${r.id}">${esc(r.n)}</button>`).join("")}${c.list.length>8?`<span class="sub">+${c.list.length-8} more</span>`:""}</div></div></div>`).join("")}</section>`;
}
/* ---------- everyone ---------- */
const inp=(r,k,edit)=>edit?`<input class="sp-num${(r.man||[]).includes(k)?" sx-man":""}" id="sx-${r.id}-${k}" type="number" min="0" step="1" inputmode="numeric" aria-label="${LABEL[k]} for ${esc(r.n)}" title="${(r.man||[]).includes(k)?"Typed by hand":"Filled in by the ERP"}" data-chg="sxEdit" data-id="${r.id}" data-k="${k}" value="${r[k]||""}">`:rup(r[k]);
function deskTable(ym,rows,edit,flags,full){
  const p=prevYm(ym),pr=p?new Map((PAYRUNS[p].rows||[]).map(r=>[r.id,r])):null;
  const COLS=full?[["con","Con. pay"],["cash","Cash"],["basic","Basic"],["da","DA"],["hra","HRA"],["gross","Gross"],["lopAmt","LOP ₹"],["epfAmt","EPF"],["esiAmt","ESI"],["oAdv","Adv. due"],["nAdv","New adv."],["lessAdv","Recover"],["ded1","Ded 1"],["ded2","Ded 2"],["other","Other"],["total","Deductions"],["balAdv","Adv. left"],["net","Net pay"]]
    :[["gross","Gross"],["stat","EPF + ESI"],["oAdv","Adv. due"],["nAdv","New adv."],["lessAdv","Recover"],["ded1","Ded 1"],["ded2","Ded 2"],["other","Other"],["total","Deductions"],["net","Net pay"]];
  const head=["Name","#LOP",...COLS.map(c=>"#"+c[1]),...(pr?["#vs "+monShort(p)]:[])];
  const cell=(r,k)=>k==="stat"?`<td class="num">${rup((+r.epfAmt||0)+(+r.esiAmt||0))}</td>`:EDIT.includes(k)?`<td class="num">${inp(r,k,edit)}</td>`:`<td class="num">${k==="net"?`<b${r.net<0?' class="sx-neg"':""}>${rup(r.net)}</b>`:rup(r[k])}</td>`;
  const body=[];
  GROUPS.forEach(g=>{const list=rows.filter(r=>kindOf(r)===g);if(!list.length)return;
    body.push(`<tr class="sx-grp"><td colspan="${head.length}"><b>${g}</b> <span class="sub">${list.length} · net ${inr(sum(list.map(r=>r.net)))}</span></td></tr>`);
    list.forEach(r=>{const f=flags.get(r.id),o=pr&&pr.get(r.id),dv=o?r.net-o.net:null;
      body.push(`<tr class="${f?"sx-f-"+f.tone:""}"><td><button type="button" class="sx-who" data-act="sxPerson" data-id="${r.id}"><b>${esc(r.n)}</b><span>${esc(r.eno||r.id)} · ${esc(r.dept||"")}</span></button>${f?` <span class="pill ${f.tone}" title="${esc(f.why)}">${esc(f.title)}</span>`:""}</td>
        <td class="num">${r.lop||""}</td>${COLS.map(([k])=>cell(r,k)).join("")}${pr?`<td class="num sx-dv">${dv==null?'<span class="pill info">new</span>':dv?`<span class="${dv>0?"up":"down"}">${dv>0?"+":"−"}${rup(Math.abs(dv))}</span>`:"same"}</td>`:""}</tr>`);});});
  const t=totals(rows);
  body.push(`<tr class="sp-tot"><td><b>Total · ${rows.length}</b></td><td class="num">${t.lop||""}</td>${COLS.map(([k])=>`<td class="num"><b>${rup(k==="stat"?t.epfAmt+t.esiAmt:t[k])}</b></td>`).join("")}${pr?"<td></td>":""}</tr>`);
  return `<div class="sx-tbl${full?" full":""}">${table(head,body,full?1600:1000)}</div>`;
}
function mobList(ym,rows,flags){
  return GROUPS.map(g=>{const list=rows.filter(r=>kindOf(r)===g);if(!list.length)return "";
    return `<div class="sx-mhd"><b>${g}</b><span>${list.length} · net ${inr(sum(list.map(r=>r.net)))}</span></div>`+list.map(r=>{const f=flags.get(r.id);
      return `<button type="button" class="sx-mrow${f?" sx-f-"+f.tone:""}" data-act="sxPerson" data-id="${r.id}"><div><b>${esc(r.n)}</b><span>${esc(r.dept||"")}${r.lop?" · "+r.lop+" LOP":""}${r.total?" · cut "+inr(r.total):""}</span>${f?`<span class="pill ${f.tone}">${esc(f.title)}</span>`:""}</div><strong${r.net<0?' class="sx-neg"':""}>${inr(r.net)}</strong></button>`;}).join("");}).join("")
    +`<div class="sx-mtot"><span>Total net · ${rows.length} staff</span><b>${inr(sum(rows.map(r=>r.net)))}</b></div>`;
}
function everyone(ym,rows,edit,flags){
  const q=String(tab("sxQ","")).trim().toLowerCase(),fl=tab("sxF","all"),full=tab("sxV","short")==="full";
  const shown=rows.filter(r=>(!q||(r.n+" "+r.id+" "+(r.eno||"")+" "+(r.dept||"")).toLowerCase().includes(q))&&
    (fl==="all"||(fl==="flag"?flags.has(r.id):fl==="ded"?(r.lessAdv||r.ded1||r.ded2||r.nAdv||r.oAdv):fl==="man"?(r.man||[]).length:kindOf(r)===fl)));
  return `${edit?`<p class="sub">Everything is filled in by the ERP. Type in a box only to change one month for one person; it is then kept as typed (shown with a dot). Tap a name to put the automatic figures back.</p>`:""}
    <div class="sx-tools"><div class="field sx-q"><label for="sx-q">Find a person</label><input id="sx-q" type="search" data-set="sxQ" value="${esc(tab("sxQ",""))}" placeholder="Name, ID or department" autocomplete="off"></div>
      ${subtabs("sxF",[["all","All "+rows.length],...GROUPS.filter(g=>rows.some(r=>kindOf(r)===g)).map(g=>[g,g==="Support staff"?"Support":g]),["ded","With advances or cuts"],...(flags.size?[["flag","Needs a look "+flags.size]]:[]),...(rows.some(r=>(r.man||[]).length)?[["man","Typed by hand"]]:[])])}
      <div class="ec-desk">${subtabs("sxV",[["short","Short view"],["full","Full pay sheet"]])}</div></div>
    ${shown.length?`<div class="ec-desk">${deskTable(ym,shown,edit,flags,full)}</div><div class="ec-mob">${mobList(ym,shown,flags)}</div>`:note("No one matches","Clear the search or pick another filter.","blue")}`;
}
/* ---------- advances and monthly deductions (entered once) ---------- */
const people=()=>ALL().filter(s=>!s.left&&payBase(s).con>0).sort((a,b)=>a.n.localeCompare(b.n));
const planYm=()=>{const f=focusYm(),R=runOf(f);return R&&!OPEN(R.status)?ymAdd(f,1)<=THIS_YM?ymAdd(f,1):THIS_YM:f;};
function planTab(){
  const ym=planYm(),can=CAN(),A=PAYPLAN.adv||[],D=PAYPLAN.ded||[];
  const ppl=people(),opt=ppl.map(s=>`<option value="${s.id}">${esc(s.n)} · ${esc(s.eno||s.id)}</option>`).join("");
  const mOpts=sel=>Array.from({length:8},(_,i)=>ymAdd(THIS_YM,i-3)).map(m=>`<option value="${m}"${m===sel?" selected":""}>${monName(m)}</option>`).join("");
  const advRows=A.slice().sort((a,b)=>(b.from+b.id).localeCompare(a.from+a.id)).map(a=>{const pf=planFor(a.sid,ym,PAYRUNS,PAYPLAN),left=((pf.left||[]).find(x=>x.id===a.id)||{left:+a.amt}).left,done=left<=0,months=done?0:Math.ceil(left/(+a.emi||left));
    return `<tr><td><b>${esc((byId(a.sid)||{n:a.sid}).n)}</b>${a.note?`<div class="sub">${esc(a.note)}</div>`:""}</td><td>${monShort(a.from)}</td><td class="num">${inr(+a.amt)}</td><td class="num">${inr(+a.emi)}</td><td class="num">${done?pill("Cleared","ok"):inr(left)}</td><td class="num">${done?"—":months}</td><td>${can?`<button class="btn sm" data-act="sxPlanDel" data-k="adv" data-id="${a.id}">Remove</button>`:""}</td></tr>`;});
  const dedRows=D.slice().sort((a,b)=>(b.from+b.id).localeCompare(a.from+a.id)).map(x=>{const on=x.from<=ym&&(!x.to||x.to>=ym);
    return `<tr><td><b>${esc((byId(x.sid)||{n:x.sid}).n)}</b></td><td>${esc(x.label)}</td><td class="num">${inr(+x.amt)}</td><td>${monShort(x.from)} → ${x.to?monShort(x.to):"until removed"}</td><td>${on?pill("Running","ok"):x.from>ym?pill("Not started","mute"):pill("Ended","mute")}</td><td>${can?`<button class="btn sm" data-act="sxPlanDel" data-k="ded" data-id="${x.id}">Remove</button>`:""}</td></tr>`;});
  return `<p class="lead sx-lead">Enter an advance or a regular deduction <b>once</b>. The ERP takes it from every salary until it is cleared. No typing each month.</p>
  <div class="sx-plan one">
    <section class="block"><h2>Advances <small>recovered every month</small></h2>
      ${can?`<form data-form="sxAdvAdd" class="formgrid sx-pf">
        <div class="field full"><label for="pa-s">Staff member</label><select id="pa-s" name="sid" required><option value="">Choose…</option>${opt}</select></div>
        <div class="field"><label for="pa-a">Advance (₹)</label><input id="pa-a" name="amt" type="number" min="1" inputmode="numeric" required></div>
        <div class="field"><label for="pa-e">Recover each month (₹)</label><input id="pa-e" name="emi" type="number" min="1" inputmode="numeric" required></div>
        <div class="field"><label for="pa-m">Given in</label><select id="pa-m" name="from">${mOpts(ym)}</select></div>
        <div class="field"><label for="pa-n">Note <span class="sub">(optional)</span></label><input id="pa-n" name="note" maxlength="60"></div>
        <div class="field full"><button class="btn primary">Add advance</button></div></form>`:""}
      ${A.length?table(["Staff","Given","#Amount","#Each month","#Still due","#Months left",""],advRows,620):`<p class="sub">No advances yet.</p>`}</section>
    <section class="block"><h2>Monthly deductions <small>loan, mess, society…</small></h2>
      ${can?`<form data-form="sxDedAdd" class="formgrid sx-pf">
        <div class="field full"><label for="pd-s">Staff member</label><select id="pd-s" name="sid" required><option value="">Choose…</option>${opt}</select></div>
        <div class="field"><label for="pd-l">What for</label><input id="pd-l" name="label" maxlength="40" required placeholder="e.g. Staff society"></div>
        <div class="field"><label for="pd-a">Each month (₹)</label><input id="pd-a" name="amt" type="number" min="1" inputmode="numeric" required></div>
        <div class="field"><label for="pd-f">From</label><select id="pd-f" name="from">${mOpts(ym)}</select></div>
        <div class="field"><label for="pd-t">Until</label><select id="pd-t" name="to"><option value="">Until removed</option>${mOpts("")}</select></div>
        <div class="field full"><button class="btn primary">Add deduction</button></div></form>`:""}
      ${D.length?table(["Staff","For","#Each month","Months","Now",""],dedRows,560):`<p class="sub">No monthly deductions yet.</p>`}</section>
  </div>`;
}
/* ---------- automation settings ---------- */
function autoTab(){
  const s=SET(),can=CAN(),dis=can?"":" disabled";
  const row=(on,t,d)=>`<li class="${on?"on":""}"><span class="sx-dot" aria-hidden="true">${on?"✓":"–"}</span><div><b>${t}</b><span>${d}</span></div></li>`;
  return `<div class="sx-plan">
    <section class="block"><h2>Settings</h2>
      <form data-form="sxSet" class="sx-set">
        <label class="sx-tg"><input type="checkbox" name="autoPrep"${s.autoPrep?" checked":""}${dis}><span><b>Work out the salary by itself</b><small>On the 1st, for the month that just ended, from the attendance.</small></span></label>
        <label class="sx-tg"><input type="checkbox" name="autoSend"${s.autoSend?" checked":""}${dis}><span><b>Send it to the director by itself</b><small>Only when every check passes. Otherwise you get an email saying what to look at.</small></span></label>
        <div class="field sx-day"><label for="sx-day">Send on day</label><select id="sx-day" name="sendDay"${dis}>${Array.from({length:28},(_,i)=>`<option${i+1===+s.sendDay?" selected":""}>${i+1}</option>`).join("")}</select><small class="sub">of the next month</small></div>
        ${can?`<button class="btn primary">Save settings</button>`:""}
      </form></section>
    <section class="block"><h2>What runs by itself</h2><ul class="sx-auto">
      ${row(true,"Loss of pay","From HR's staff attendance: absent 1 day, half day ½, leave with pay 0.")}
      ${row(true,"Basic, DA, HRA, EPF and ESI","Worked out from each person's pay, every month.")}
      ${row(true,"Advance carried forward","What is still due moves to the next month.")}
      ${row(true,"Advances and monthly deductions","From the Advances & deductions tab, until cleared or ended.")}
      ${row(s.autoPrep,"Work out on the 1st",s.autoPrep?"On.":"Off. Press Work it out now each month.")}
      ${row(s.autoSend,"Send to the director on day "+s.sendDay,s.autoSend?"On, when every check passes.":"Off. Press Send each month.")}
      ${row(true,"Salary slips and emails","Released to every staff member as soon as the director approves.")}
      ${row(true,"PF and ESI to deposit","Totals with the school's share and the due date.")}
      ${row(false,"Two taps for people","The director approves. You tap Mark as paid after the bank transfer.")}
    </ul></section></div>`;
}
function statutory(ym,rows){
  const t=totals(rows),epfS=t.epfAmt,esiS=sum(rows.filter(r=>r.esiAmt>0).map(r=>Math.round(r.gross*ESI_SCHOOL+1e-9)));
  const n1=rows.filter(r=>r.epfAmt>0).length,n2=rows.filter(r=>r.esiAmt>0).length,due=fmtDay(ymAdd(ym,1)+"-15");
  return block("PF and ESI to deposit",`<div class="sx-stat">
    <div><span>EPF · ${n1} staff</span><b>${inr(t.epfAmt+epfS)}</b><small>staff ${inr(t.epfAmt)} + school ${inr(epfS)}</small></div>
    <div><span>ESI · ${n2} staff</span><b>${inr(t.esiAmt+esiS)}</b><small>staff ${inr(t.esiAmt)} + school ${inr(esiS)}</small></div>
    <div><span>Due by</span><b>${due}</b><small>15th of the next month</small></div></div>
    ${rows.some(r=>r.pfNo)?"":`<p class="sub">PF numbers aren't in the staff records yet. Add them in each person's pay details so they print on the slips.</p>`}
    <p class="sub">School share worked out at 12% for EPF (same wage as the staff share) and 3.25% of gross for ESI. Check it against the challan before paying.</p>`,monName(ym));
}
function history(){
  const ks=Object.keys(PAYRUNS).sort().reverse().slice(0,6);if(!ks.length)return "";
  const ST={draft:["Being prepared","warn"],sent:["Being checked","warn"],approval:["With the director","info"],released:["Released","ok"]};
  return block("Recent months",table(["Month","#Staff","#Gross","#Net pay","Status","Paid"],ks.map(k=>{const R=PAYRUNS[k],t=totals(R.rows||[]),s=ST[R.status]||[R.status,"mute"];
    return `<tr><td><button type="button" class="linkbtn" data-ui="payYm:${k}">${monName(k)}</button></td><td class="num">${(R.rows||[]).length}</td><td class="num">${inr(t.gross)}</td><td class="num"><b>${inr(t.net)}</b></td><td>${pill(R.status==="released"&&R.paid?"Paid":s[0],R.status==="released"&&R.paid?"ok":s[1])}</td><td>${R.paid?esc(fmtDay(R.paid.on)):R.status==="released"?pill("Not yet","warn"):"—"}</td></tr>`;}),560));
}

/* ---------- the page ---------- */
PAGES.accsal={name:"Salary",icon:"money",mod:"core",title:"Salary",
  sub:"The ERP works out the salary, recovers advances and sends it to the director. You only step in when something needs a person.",
  view(){
    const can=CAN();
    const months=[...new Set([...Array.from({length:12},(_,i)=>ymAdd(THIS_YM,-i)),...Object.keys(PAYRUNS)])].sort().reverse();
    const ym=tab("payYm",focusYm());S.ui.payYm=ym;
    const R=runOf(ym),st=R?R.status:"none",edit=can&&OPEN(st)&&ym<THIS_YM,rows=rowsFor(ym);
    const cs=OPEN(st)||st==="approval"?payChecks(ym,rows,PAYRUNS):[],flags=flagged(cs);
    const T=tab("sxT","month");
    const tabs=subtabs("sxT",[["month","This month"],["all","Everyone"],["plan","Advances & deductions"+((PAYPLAN.adv||[]).length+(PAYPLAN.ded||[]).length?" · "+((PAYPLAN.adv||[]).length+(PAYPLAN.ded||[]).length):"")],["auto","Automation"]]);
    let body;
    if(T==="plan")body=planTab();
    else if(T==="auto")body=autoTab();
    else{
      const pick=selectUI("payYm","Month",months.map(m=>[m,monName(m)+" · "+lbl(m)]),ym);
      body=T==="all"?`<div class="ad-bar sx-bar">${pick}<div class="row ad-btns">${tools(ym,R)}</div></div>`+everyone(ym,rows,edit,flags)
        :`<div class="sx-mon">${pick}</div>`+hero(ym,R,rows,cs)+kpis(ym,rows)+`<div class="row sx-dl"><span class="sub">Download or print:</span>${tools(ym,R)}</div>`+(OPEN(st)?checksBlock(payStops(cs).concat(cs.filter(c=>c.tone==="info"))):"")+autoLog(ym,R,rows)+(R?statutory(ym,rows):"")+history();
    }
    return `<div class="ec-page sx-page">${tabs}${body}</div>`;
  }};
const lbl=m=>{const x=PAYRUNS[m];if(m>=THIS_YM)return "running";if(!x)return "not worked out";return x.status==="released"?(x.paid?"paid":"approved"):x.status==="approval"?"with the director":"ready to check";};
function tools(ym,R){
  const b=[`<button class="btn" data-act="sxBank" data-ym="${ym}">Payment list</button>`,`<button class="btn" data-act="sxCsv" data-ym="${ym}">Excel (CSV)</button>`,`<button class="btn" data-act="sxPrint" data-ym="${ym}">Print pay list</button>`];
  if(R&&R.status==="released")b.unshift(`<button class="btn" data-act="spSlipsAll" data-ym="${ym}">All slips</button>`);
  return b.join("");
}

/* ---------- actions ---------- */
function keep(ym,rows,extra){const R=runOf(ym);
  PAYRUNS[ym]=Object.assign({},R||{},{ym,days:daysIn(ym),status:R?R.status:"draft",rows,by:R&&R.by||S.user.id,at:R&&R.at||stampNow(),edAt:stampNow(),edBy:S.user.n},extra||{});}
const openOK=ym=>{const R=runOf(ym);if(!CAN()||!OPEN(R?R.status:"none")||ym>=THIS_YM){toast("This month can't be changed now");return false;}return true;};
ACT.sxEdit=(d,el)=>{const ym=S.ui.payYm;if(!openOK(ym))return;const rows=buildRows(ym),r=rows.find(x=>x.id===d.id);if(!r)return;
  r[d.k]=n0(el.value);r.man=[...new Set([...(r.man||[]),d.k])];const due=(+r.oAdv||0)+(+r.nAdv||0);
  if(r.lessAdv>due){r.lessAdv=due;toast("Can't recover more than the advance due ("+inr(due)+")");}
  Object.assign(r,payRow(r));keep(ym,rows);save();};
ACT.sxFresh=d=>{if(!openOK(d.ym))return;const rows=buildRows(d.ym);if(!rows.length){toast("No staff with pay");return;}keep(d.ym,rows);audit("Worked out the salary for "+monName(d.ym),"Locked");toast("Worked out · "+rows.length+" staff");save();};
ACT.sxHold=d=>{if(!openOK(d.ym))return;const R=runOf(d.ym);keep(d.ym,buildRows(d.ym),{hold:!(R&&R.hold)});toast(runOf(d.ym).hold?"On hold · the ERP won't send it":"The ERP will send it on the set day");save();};
ACT.sxAsk=d=>{if(!openOK(d.ym))return;const rows=buildRows(d.ym);if(!rows.length){toast("No staff with pay to send");return;}
  const neg=rows.filter(r=>r.net<0);if(neg.length){toast(neg[0].n+"'s net pay is below zero. Reduce the deductions first");return;}
  if(APPROVALS.some(a=>a.type==="payroll"&&a.status!=="done"&&(a.data||{}).ym===d.ym)){toast("Already with the director");return;}
  const t=totals(rows),cs=payStops(payChecks(d.ym,rows,PAYRUNS));
  openModal(()=>modalFrame("Send the "+monName(d.ym)+" salary to the director?",`<div class="sx-sum"><div><span>Staff</span><b>${rows.length}</b></div><div><span>Gross</span><b>${inr(t.gross)}</b></div><div><span>Deductions</span><b>${inr(t.total)}</b></div><div><span>Net pay to transfer</span><b>${inr(t.net)}</b></div></div>
    ${cs.length?note("You checked these",`<ul>${cs.map(c=>`<li>${c.title}: ${c.list.slice(0,4).map(r=>esc(r.n)).join(", ")}${c.list.length>4?" and "+(c.list.length-4)+" more":""}</li>`).join("")}</ul>`,"amber"):""}
    <p class="sub">The director approves it, then slips go to the staff by themselves.</p>`,
    {actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="sxAskYes" data-ym="${d.ym}">Send</button>`}));};
ACT.sxAskYes=d=>{if(!openOK(d.ym))return;keep(d.ym,buildRows(d.ym),{note:"",hold:false});ACT.spReleaseYes({ym:d.ym});};
ACT.sxPaid=d=>{const R=runOf(d.ym);if(!R||R.status!=="released")return;
  openModal(()=>modalFrame("Mark "+monName(d.ym)+" salary as paid",`<form data-form="sxPaidGo" class="formgrid"><input type="hidden" name="ym" value="${d.ym}">
    <div class="field"><label for="sx-on">Paid on</label><input id="sx-on" name="on" type="date" required value="${new Date().toISOString().slice(0,10)}"></div>
    <div class="field"><label for="sx-mode">How</label><select id="sx-mode" name="mode">${["Bank transfer","Cheque","Cash","UPI"].map(m=>`<option>${m}</option>`).join("")}</select></div>
    <div class="field full"><label for="sx-ref">Reference <span class="sub">(optional: bank batch, UTR or cheque number)</span></label><input id="sx-ref" name="ref" maxlength="60" autocomplete="off"></div>
    <p class="sub full">Net pay ${inr(totals(R.rows).net)} for ${R.rows.length} staff.</p>
    <div class="field full"><button class="btn primary">Mark as paid</button></div></form>`));};
FORM.sxPaidGo=f=>{const R=runOf(f.ym);if(!R||R.status!=="released")return;if(!/^\d{4}-\d{2}-\d{2}$/.test(f.on||"")){toast("Pick the date it was paid");return;}
  R.paid={on:f.on,mode:String(f.mode||"Bank transfer").slice(0,30),ref:String(f.ref||"").trim().slice(0,60),by:S.user.n,at:stampNow()};
  closeModal();audit("Marked the "+monName(f.ym)+" salary as paid","Locked");toast("Marked as paid");save();};
ACT.sxUnpaid=d=>{const R=runOf(d.ym);if(!R||!R.paid)return;delete R.paid;audit("Undid paid for the "+monName(d.ym)+" salary","Locked");toast("Paid mark removed");save();};
ACT.sxCsv=d=>{const rows=rowsFor(d.ym),C=[["fixed","Fixed pay"],["cash","Cash pay"],["con","Con. pay"],["basic","Basic"],["da","DA"],["hra","HRA"],["gross","Gross"],["lopAmt","LOP amount"],["epfAmt","EPF"],["esiAmt","ESI"],["oAdv","Advance due"],["nAdv","New advance"],["lessAdv","Advance recovered"],["ded1","Ded 1"],["ded2","Ded 2"],["other","Other"],["total","Total deductions"],["balAdv","Advance left"],["net","Net pay"]];
  csvDownload("salary-"+d.ym+".csv",["S.No","E.No","ID","Name","Group","Dept","PF No","ESI No","LOP days",...C.map(c=>c[1])],rows.map((r,i)=>[i+1,r.eno||"",r.id,r.n,kindOf(r),r.dept||"",r.pfNo||"",r.esiNo||"",r.lop||0,...C.map(([k])=>r[k]||0)]));audit("Downloaded the "+monName(d.ym)+" pay list","Locked");};
ACT.sxBank=d=>{const rows=rowsFor(d.ym);
  csvDownload("salary-payments-"+d.ym+".csv",["S.No","ID","E.No","Name","Dept","Net pay (bank)","Cash pay","Total to the person"],rows.map((r,i)=>[i+1,r.id,r.eno||"",r.n,r.dept||"",r.net,r.cash||0,r.net+(r.cash||0)]));audit("Downloaded the "+monName(d.ym)+" payment list","Locked");};
ACT.sxPrint=d=>{const rows=rowsFor(d.ym),t=totals(rows);
  const body=table(["S.No","Name","Dept","#LOP","#Gross","#EPF","#ESI","#Adv.","#Other cuts","#Net pay","#Cash","Sign"],rows.map((r,i)=>`<tr><td class="num">${i+1}</td><td><b>${esc(r.n)}</b><div class="sub">${esc(r.eno||r.id)}</div></td><td class="sub">${esc(r.dept||"")}</td><td class="num">${r.lop||""}</td><td class="num">${rup(r.gross)}</td><td class="num">${rup(r.epfAmt)}</td><td class="num">${rup(r.esiAmt)}</td><td class="num">${rup(r.lessAdv)}</td><td class="num">${rup(r.ded1+r.ded2+r.other)}</td><td class="num"><b>${rup(r.net)}</b></td><td class="num">${rup(r.cash)}</td><td class="sx-sign"></td></tr>`)
    .concat(`<tr class="sp-tot"><td></td><td><b>Total</b></td><td></td><td class="num">${t.lop||""}</td><td class="num"><b>${rup(t.gross)}</b></td><td class="num"><b>${rup(t.epfAmt)}</b></td><td class="num"><b>${rup(t.esiAmt)}</b></td><td class="num"><b>${rup(t.lessAdv)}</b></td><td class="num"><b>${rup(t.ded1+t.ded2+t.other)}</b></td><td class="num"><b>${rup(t.net)}</b></td><td class="num"><b>${rup(t.cash)}</b></td><td></td></tr>`),900);
  const R=runOf(d.ym);
  openModal(()=>modalFrame(esc(SCHOOL.name)+" · staff pay list",`<p class="sub">Salary for ${monName(d.ym)} · ${daysIn(d.ym)} days · ${rows.length} staff${R?" · "+(R.status==="released"?"released "+esc(R.relAt||""):"not released yet"):""}</p><div class="sp-print">${body}</div>
    <div class="sx-signs"><span>Prepared by (Accountant)</span><span>Checked by (Principal)</span><span>Approved by (Director)</span></div>`,{actions:`<button class="btn primary" data-act="print">Print or save as PDF</button>`}),{wide:true});};
/* one person: breakdown, and the boxes while the month is open */
ACT.sxPerson=d=>{const ym=S.ui.payYm,R=runOf(ym),edit=CAN()&&OPEN(R?R.status:"none")&&ym<THIS_YM,r=rowsFor(ym).find(x=>x.id===d.id);if(!r)return;
  const pr=(PAYRUNS[prevYm(ym)]&&PAYRUNS[prevYm(ym)].rows||[]).find(x=>x.id===r.id),line=(k,v,c)=>`<div${c?` class="${c}"`:""}><span>${k}</span><b>${v}</b></div>`,man=r.man||[];
  openModal(()=>modalFrame(esc(r.n),`<p class="sub">${esc(r.eno||r.id)} · ${esc(r.dept||"")} · ${monName(ym)} · ${r.days} days${r.lop?" · "+r.lop+" loss of pay":""}</p>
    <div class="sx-brk"><div><h3>Earnings</h3>${line("Con. pay",inr(r.con))}${line("Basic",inr(r.basic))}${line("DA",inr(r.da))}${line("HRA",inr(r.hra))}${r.lopAmt?line("Loss of pay",inr(-r.lopAmt)):""}${line("Gross",inr(r.gross),"t")}</div>
      <div><h3>Deductions</h3>${line("EPF",inr(r.epfAmt))}${line("ESI",inr(r.esiAmt))}${r.lessAdv?line("Advance recovered",inr(r.lessAdv)):""}${r.ded1?line("Deduction 1",inr(r.ded1)):""}${r.ded2?line("Deduction 2",inr(r.ded2)):""}${r.other?line("Other",inr(r.other)):""}${line("Total",inr(r.total),"t")}</div></div>
    <div class="sx-netline"><span>Net pay</span><b${r.net<0?' class="sx-neg"':""}>${inr(r.net)}</b>${pr?`<small>${monShort(prevYm(ym))}: ${inr(pr.net)}</small>`:""}</div>
    ${r.cash?`<p class="sub">Cash pay ${inr(r.cash)} is paid separately.</p>`:""}
    ${edit?`<form data-form="sxPersonGo" class="formgrid sx-pform"><input type="hidden" name="id" value="${r.id}">${EDIT.map(k=>`<div class="field"><label for="sxp-${k}">${LABEL[k]}${man.includes(k)?' <span class="sx-mandot" title="Typed by hand">●</span>':""}</label><input id="sxp-${k}" name="${k}" type="number" min="0" step="1" inputmode="numeric" value="${r[k]||""}"></div>`).join("")}
      <p class="sub full">Advance left after this month: ${inr(r.balAdv)}. For an advance or a deduction every month, use the Advances & deductions tab instead.</p><div class="field full row"><button class="btn primary">Save for ${monShort(ym)}</button>${man.length?`<button type="button" class="btn" data-act="sxAuto" data-id="${r.id}">Use the automatic figures</button>`:""}</div></form>`:""}`,
    {actions:`<button class="btn" data-act="spSlip" data-ym="${ym}" data-id="${r.id}">Salary slip</button>`}));};
FORM.sxPersonGo=f=>{const ym=S.ui.payYm;if(!openOK(ym))return;const rows=buildRows(ym),r=rows.find(x=>x.id===f.id);if(!r)return;
  const man=new Set(r.man||[]);EDIT.forEach(k=>{const v=n0(f[k]);if(v!==(+r[k]||0)){r[k]=v;man.add(k);}});r.man=[...man];
  const due=r.oAdv+r.nAdv;if(r.lessAdv>due){r.lessAdv=due;toast("Recover capped at the advance due ("+inr(due)+")");}
  Object.assign(r,payRow(r));if(r.net<0){toast("Net pay would be below zero. Reduce the deductions");return;}
  keep(ym,rows);closeModal();toast("Saved for "+r.n);save();};
ACT.sxAuto=d=>{const ym=S.ui.payYm;if(!openOK(ym))return;const R=runOf(ym);if(R){const o=R.rows.find(x=>x.id===d.id);if(o)o.man=[];}
  const rows=buildRows(ym);keep(ym,rows);closeModal();toast("Automatic figures back");save();};
/* the plan */
const pid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const PLAN_OK=()=>{if(!CAN()){toast("Only the accountant can change this");return false;}PAYPLAN.adv=PAYPLAN.adv||[];PAYPLAN.ded=PAYPLAN.ded||[];return true;};
FORM.sxAdvAdd=f=>{if(!PLAN_OK())return;const amt=n0(f.amt),emi=n0(f.emi);
  if(!f.sid||!amt||!emi){toast("Choose the person and give both amounts");return;}if(emi>amt){toast("The monthly recovery can't be more than the advance");return;}
  PAYPLAN.adv.push({id:pid("AV-"),sid:f.sid,amt,emi,from:f.from,note:String(f.note||"").trim().slice(0,60),by:S.user.n,at:stampNow()});
  audit(`Advance ${inr(amt)} for ${(byId(f.sid)||{}).n}, ${inr(emi)} a month`,"Locked");toast("Advance added · recovered "+inr(emi)+" a month");save();};
FORM.sxDedAdd=f=>{if(!PLAN_OK())return;const amt=n0(f.amt),label=String(f.label||"").trim();
  if(!f.sid||!amt||!label){toast("Choose the person, what for and the amount");return;}if(f.to&&f.to<f.from){toast("“Until” is before “From”");return;}
  PAYPLAN.ded.push({id:pid("MD-"),sid:f.sid,label:label.slice(0,40),amt,from:f.from,to:f.to||"",by:S.user.n,at:stampNow()});
  audit(`Monthly deduction ${label} ${inr(amt)} for ${(byId(f.sid)||{}).n}`,"Locked");toast("Monthly deduction added");save();};
ACT.sxPlanDel=d=>{if(!PLAN_OK())return;const L=PAYPLAN[d.k],i=L.findIndex(x=>x.id===d.id);if(i<0)return;L.splice(i,1);audit("Removed a salary plan entry","Locked");toast("Removed");save();};
FORM.sxSet=f=>{if(!PLAN_OK())return;PAYPLAN.set={autoPrep:!!f.autoPrep,autoSend:!!f.autoSend,sendDay:Math.min(28,Math.max(1,+f.sendDay||2))};audit("Changed the salary automation settings","Locked");toast("Settings saved");save();};
READ_ACTS.add("sxPerson");READ_ACTS.add("sxCsv");READ_ACTS.add("sxBank");READ_ACTS.add("sxPrint");

/* ---------- menus: one Salary page for the accountant ---------- */
OFFICE_ROLES.accounts.menu=OFFICE_ROLES.accounts.menu.map(([g,ids])=>[g,ids.filter(i=>i!=="adpay")]);
if(S.page==="adpay"&&S.role==="office"&&S.okey==="accounts")S.page="accsal";
})();
