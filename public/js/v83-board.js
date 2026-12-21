"use strict";
/* v83 · Board exam results for Classes 10 and 12, CBSE and State Board (22 Dec 2026, user's request)
   Exam work → "Board exam results": upload the result sheet (Excel or PDF). Each row is matched to a student by
   admission number, register number or name; the exam work checks the list, saves it, then sends the results.
   Sending shows the result in the student's and parent's login (Results) and emails the family when the school
   has an email address (from the sheet's Email column or the student record).
   The saved results go straight into Student promotion: Pass in Class 10 → moves up to Class 11 (group chosen
   automatically, can be changed), Pass in Class 12 → completes school, Not passed → stays. */
(function(){
const EW=()=>S.role==="teacher"&&!!(((S.user||{}).duties)||{}).ew;
const CAN=()=>EW()||roleKey()==="exam"||roleKey()==="principal"||roleKey()==="admin";
const BMAX={"10":500,"12":600};
const BD=b=>b==="CBSE"?"CBSE":"State Board";
const gradeOf=c=>String(c).split("-")[0];
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const boardOfS=s=>BOARDS[s.cls]==="CBSE"?"CBSE":"Matric";
const PB=()=>{PROMO.board=PROMO.board||{};return PROMO.board;};
const U={rows:null,name:"",miss:[]};   /* the sheet being checked */
const pool=(g,b)=>STUDENTS.filter(s=>gradeOf(s.cls)===g&&boardOfS(s)===b);
const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff]+/g," ").trim();

/* ---------- reading the sheet ---------- */
function readGrid(grid,g,b,max){
  const rows=grid.map(r=>r.map(c=>String(c==null?"":c).trim()));
  const hi=rows.findIndex(r=>r.some(c=>/name|reg|adm|roll/i.test(c))&&r.some(c=>/total|result|marks|grand/i.test(c)));
  if(hi<0)return {err:"The sheet needs a header row with the student's name (or admission / register number) and Total or Result."};
  const H=rows[hi].map(c=>c.toLowerCase()),find=re=>H.findIndex(c=>re.test(c));
  const ci={adm:find(/adm|admission|student id/),reg:find(/reg|roll no|register|hall/),name:find(/name/),total:find(/total|grand|aggregate/),res:find(/result|status|pass/),email:find(/mail/)};
  const skip=new Set(Object.values(ci).filter(i=>i>=0));
  const subCols=H.map((h,i)=>i).filter(i=>!skip.has(i)&&H[i]&&!/^(s\.?\s*no|sl|#|class|sec|section|dob|date|gender|father|mother|phone|grade|percent|%)/i.test(H[i]));
  const list=pool(g,b),used=new Set(),out=[],miss=[];
  rows.slice(hi+1).forEach((r,ix)=>{
    if(!r.some(Boolean))return;
    const cell=i=>i>=0?(r[i]||""):"";
    let st=null;const am=(cell(ci.adm)+" "+r.join(" ")).match(/\bST\d{4,}\b/i),adm=am?am[0].toUpperCase():"";
    if(adm)st=list.find(s=>s.id===adm);
    if(!st&&cell(ci.reg))st=list.find(s=>String((PB()[s.id]||{}).reg||"")===cell(ci.reg));
    if(!st&&cell(ci.name)){const n=norm(cell(ci.name)).replace(/\bst\d+\b/g,"").trim(),sorted=w=>w.split(" ").sort().join(" ");
      st=list.find(s=>norm(s.name)===n)||list.find(s=>sorted(norm(s.name))===sorted(n))||list.find(s=>n.length>3&&(norm(s.name).startsWith(n)||n.startsWith(norm(s.name))));}
    const subs={};subCols.forEach(i=>{const v=cell(i);if(v!=="")subs[rows[hi][i]]=v;});
    let total=parseInt(String(cell(ci.total)).replace(/[^\d]/g,""),10);
    if(!isFinite(total)){const nums=Object.values(subs).map(v=>parseInt(v,10)).filter(isFinite);if(nums.length)total=nums.reduce((a,x)=>a+x,0);}
    const rt=cell(ci.res);let res=/^\s*(pass|p|passed|qualified|q)\b/i.test(rt)?"Pass":/fail|not|comp|absent|^ab$|^f$|rl|withheld/i.test(rt)?"Fail":"";
    if(!res&&isFinite(total)){const nums=Object.values(subs).map(v=>parseInt(v,10)).filter(isFinite);
      res=nums.length?(nums.every(v=>v>=35)?"Pass":"Fail"):(total>=max*.35?"Pass":"Fail");}
    const email=cell(ci.email);
    const row={line:hi+ix+2,name:cell(ci.name)||adm||cell(ci.reg),st,reg:cell(ci.reg),total:isFinite(total)?Math.min(total,max):null,res,subs,email:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)?email:""};
    if(!st||used.has(st.id)){miss.push(row);return;}used.add(st.id);out.push(row);});
  return {rows:out,miss,left:list.filter(s=>!used.has(s.id))};
}

/* ---------- the page ---------- */
PAGES.ecboard={name:"Board exam results",icon:"doc",mod:"exams",title:"Board exam results",
  sub:"Upload the Class 10 and 12 public exam results (CBSE or State Board), check them, then send them to students and parents. Student promotion uses them by itself.",
  view(){
    const g=S.ui.bdG==="12"?"12":"10",b=S.ui.bdB==="CBSE"?"CBSE":"Matric",max=+(S.ui.bdM||BMAX[g]),list=pool(g,b),B=PB();
    const q=String(S.ui.bdQ||"").toLowerCase().trim();
    const done=list.filter(s=>B[s.id]&&B[s.id].res),sent=done.filter(s=>B[s.id].sent),pass=done.filter(s=>B[s.id].res==="Pass");
    const pick=`<div class="bd-pick">
      <div class="seg" role="group" aria-label="Board">${[["Matric","State Board"],["CBSE","CBSE"]].map(([k,l])=>`<button type="button" data-act="bdSet" data-k="bdB" data-v="${k}" aria-pressed="${b===k}">${l}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Class">${["10","12"].map(k=>`<button type="button" data-act="bdSet" data-k="bdG" data-v="${k}" aria-pressed="${g===k}">Class ${k}</button>`).join("")}</div></div>`;
    const stats=`<div class="pr-sum">${[[list.length,"students"],[done.length,"results in"],[pass.length,"passed"],[done.length-pass.length,"not passed"],[sent.length,"sent to families"]].map(([n,l],i)=>`<div class="pr-s${i===3&&n?" pr-repeat":""}"><b>${n}</b><span>${l}</span></div>`).join("")}</div>`;
    const up=CAN()?card(`<div class="qb-up"><div class="mimp-ic" aria-hidden="true">${svg("doc")}</div>
      <div class="mimp-tx"><b>Upload the ${BD(b)} Class ${g} result sheet</b><span class="sub">Excel (.xlsx, .xls, .csv) or PDF. Columns: Name or Admission no. or Register no., the subject marks, Total and Result. An Email column is used to email the family.</span></div>
      <div class="mimp-bt"><label class="field bd-max"><span class="flabel">Total out of</span><input type="number" min="100" max="1000" value="${max}" data-set="bdM" aria-label="Total out of"></label>
        <label class="btn primary">Upload results<input type="file" class="vh" accept=".xlsx,.xls,.csv,.pdf" data-chg="bdFile"></label></div></div>`,"sheet"):"";
    const rows=list.filter(s=>!q||(s.name+" "+s.id+" "+s.cls).toLowerCase().includes(q)).sort((a,c)=>a.cls.localeCompare(c.cls)||a.roll-c.roll).map(s=>{const r=B[s.id]||{};
      return `<tr><td><b>${esc(s.name)}</b><div class="sub mono">${s.id} · ${s.cls}${r.reg?" · Reg "+esc(r.reg):""}</div></td>
        <td class="num">${r.total!=null?r.total+" / "+(r.max||max):"—"}</td>
        <td>${r.res?pill(r.res==="Pass"?"Pass":"Not passed",r.res==="Pass"?"ok":"bad"):pill("Not in","mute")}</td>
        <td>${r.sent?`<span class="sub">Sent ${esc(r.sent)}</span>`:r.res?`<span class="sub">Not sent yet</span>`:""}</td>
        <td class="sub">${r.res?(g==="10"?(r.res==="Pass"?"Moves up to Class 11":"Stays in Class 10"):(r.res==="Pass"?"Completes school":"Stays in Class 12")):""}</td></tr>`;});
    const unsent=done.filter(s=>!B[s.id].sent).length;
    const send=CAN()&&done.length?`<div class="pr-go"><div><b>${unsent?`Send ${unsent} result${unsent>1?"s":""} to families`:"Every result is sent"}</b><span>Shows in the student and parent login (Results) and emails the family when the school has their email.</span></div>
      <button type="button" class="btn primary" data-act="bdSend"${unsent?"":" disabled"}>Send results</button></div>`:"";
    return pick+stats+up+send+`<div class="pr-search"><input type="search" data-set="bdQ" value="${esc(S.ui.bdQ||"")}" placeholder="Search a student by name or admission no." aria-label="Search students"></div>`+
      (list.length?table(["Student","#Total","Result","Sent","Promotion"],rows,720):note("No students",`There are no ${BD(b)} Class ${g} students.`,"blue"));
  }};
ACT.bdSet=d=>{S.ui[d.k]=d.v;if(d.k==="bdG")delete S.ui.bdM;render(true);};
ACT.bdFile=async(d,el)=>{const f=el.files&&el.files[0];el.value="";if(!f)return;if(!CAN())return;
  if(f.size>20e6){toast("The file is too big (over 20 MB)");return;}
  const g=S.ui.bdG==="12"?"12":"10",b=S.ui.bdB==="CBSE"?"CBSE":"Matric",max=+(S.ui.bdM||BMAX[g]);
  toast("Reading the result sheet…");
  try{const sheets=await window.vvReadSheets(f);let best=null;
    for(const sh of sheets){const r=readGrid(sh.grid,g,b,max);if(!r.err&&(!best||r.rows.length>best.rows.length))best=r;else if(!best&&r.err)best=r;}
    if(!best||best.err){toast(best?best.err:"Nothing could be read from this file");return;}
    if(!best.rows.length){toast("No row matched a "+BD(b)+" Class "+g+" student. Check the board and class above.");return;}
    Object.assign(U,best,{name:f.name,g,b,max});openModal(review);}
  catch(e){toast("The file could not be read: "+(e.message||e));}};
function review(){
  const r=U.rows;
  const body=`<p><b>${r.length}</b> students matched from ${esc(U.name)} · ${r.filter(x=>x.res==="Pass").length} passed, ${r.filter(x=>x.res==="Fail").length} not passed.${U.miss.length?` <span class="pr-bad">${U.miss.length} row${U.miss.length>1?"s":""} not matched.</span>`:""}${U.left.length?` ${U.left.length} student${U.left.length>1?"s have":" has"} no row in the sheet.`:""}</p>
    <div class="bd-rev">${table(["Student","#Total","Result","Email"],r.map(x=>`<tr><td><b>${esc(x.st.name)}</b><div class="sub mono">${x.st.id} · ${x.st.cls}</div></td><td class="num">${x.total!=null?x.total:"—"}</td><td>${x.res?pill(x.res==="Pass"?"Pass":"Not passed",x.res==="Pass"?"ok":"bad"):pill("No result","warn")}</td><td class="sub">${esc(x.email||"—")}</td></tr>`),560)}</div>
    ${U.miss.length?`<details class="bd-miss"><summary>Rows not matched (${U.miss.length})</summary><ul>${U.miss.slice(0,40).map(x=>`<li>Line ${x.line}: ${esc(x.name||"(no name)")}</li>`).join("")}</ul></details>`:""}`;
  return modalFrame("Check the results",body,{sub:BD(U.b)+" · Class "+U.g,actions:`<button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="bdSave">Save ${r.length} results</button>`});
}
ACT.bdSave=()=>{if(!CAN()||!U.rows)return;const B=PB(),by=(S.user||{}).id||"";let n=0;
  U.rows.forEach(x=>{if(!x.res)return;const old=B[x.st.id]||{};
    B[x.st.id]={total:x.total,max:U.max,res:x.res,subs:x.subs,reg:x.reg||old.reg||undefined,email:x.email||old.email||undefined,src:U.name.slice(0,80),by,
      sent:old.sent&&old.res===x.res&&old.total===x.total?old.sent:undefined};
    Object.keys(B[x.st.id]).forEach(k=>B[x.st.id][k]===undefined&&delete B[x.st.id][k]);n++;});
  closeModal();audit(`Uploaded ${n} ${BD(U.b)} Class ${U.g} board results (${U.name})`,"Staff only");U.rows=null;
  toast(n+" results saved · Student promotion is updated. Press Send results to tell the families.");save();render(true);};
ACT.bdSend=()=>{if(!CAN())return;const g=S.ui.bdG==="12"?"12":"10",b=S.ui.bdB==="CBSE"?"CBSE":"Matric",B=PB();
  const l=pool(g,b).filter(s=>B[s.id]&&B[s.id].res&&!B[s.id].sent);if(!l.length)return;
  const at=typeof isoShort==="function"?isoShort(todayISO):String(todayISO);
  l.forEach(s=>{B[s.id].sent=at;});const em=l.filter(s=>B[s.id].email||s.email).length;
  audit(`Sent ${l.length} ${BD(b)} Class ${g} board results to families`,"Staff only");
  toast(`Sent · ${l.length} families see it in their login${em?`, ${em} by email`:""}`);save();render(true);};

/* ---------- the student's and parent's Results page ---------- */
function card4(s){const r=s&&(PROMO.board||{})[s.id];if(!r||!r.sent||!r.res)return "";const g=gradeOf(s.cls);
  const subs=Object.entries(r.subs||{});
  return `<section class="bd-card ${r.res==="Pass"?"ok":"bad"}"><div class="bd-head"><div><span class="sub">Class ${g} board exam · ${BD(boardOfS(s))}${r.reg?" · Reg. no. "+esc(r.reg):""}</span>
    <b>${r.res==="Pass"?"Passed":"Not passed"}</b></div><div class="bd-tot"><b>${r.total!=null?r.total:"—"}</b><span>out of ${r.max||BMAX[g]}</span></div></div>
    ${subs.length?`<div class="bd-subs">${subs.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`:""}
    <p class="sub">${r.res==="Pass"?(g==="10"?"Moves up to Class 11 at the year-end promotion.":"Completes school. Congratulations!"):"Please meet the class in-charge about the next steps."}</p></section>`;}
["presult","sresult"].forEach(id=>{const P0=PAGES[id];if(!P0)return;const v=P0.view;P0.view=function(){const h=v.apply(this,arguments);
  const s=id==="sresult"?STUDENTS.find(x=>x.id===(S.user||{}).id)||S.user:(typeof kid==="function"?kid():null);const c=card4(s);
  if(!c)return h;const kb=id==="presult"&&typeof kidsBar==="function"?kidsBar():"";return kb&&h.startsWith(kb)?kb+c+h.slice(kb.length):c+h;};});

/* ---------- menus: in Exam work, beside the other exam screens ---------- */
{const rk=roleKey;roleKey=function(){if(EW()&&S.page==="ecboard")return "exam";return rk.apply(this,arguments);};}
{const old=teacherMenu;teacherMenu=function(u){const m=old(u);if(((u||{}).duties||{}).ew){const gr=m.find(([t])=>t==="Exam work");if(gr&&!gr[1].includes("ecboard")){const i=gr[1].indexOf("ecresults");gr[1].splice(i<0?gr[1].length:i+1,0,"ecboard");}}return m;};}
if(OFFICE_ROLES.exam){const gl=OFFICE_ROLES.exam.menu[0][1];if(!gl.includes("ecboard")){const i=gl.indexOf("ecresults");gl.splice(i<0?gl.length:i+1,0,"ecboard");}}
if(typeof READ_ACTS!=="undefined"&&READ_ACTS.add)["bdSet"].forEach(a=>READ_ACTS.add(a));
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.ecboard="Board";
})();
