/* v64 · HR office: hard copies for the management (17 Dec 2026, user's list)
   - "Classes and sections" is off every portal (Reception, HR, principal, admission-desk teachers, the admin's Class management tab).
   - "All data" is off the HR office menu.
   - New HR page "Hard copies": print or download, ready for the office file,
       1. Student attendance, class by class: today's register (forenoon and afternoon) or a whole month's register.
       2. Class performance for meetings: one class, every exam (exam summary, subject averages, each student, who needs attention).
   Attendance for past days comes from the same month calendars the record sheet and the parent portal show (vvMonthDays, v54);
   today's column comes from the live registers. */
(function(){
const byNum=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
const HRK=()=>S.role==="office"&&S.okey==="hr";
const MN=["January","February","March","April","May","June","July","August","September","October","November","December"];
const WD=["S","M","T","W","T","F","S"];
const r1=v=>Math.round(v*10)/10;
const bName=c=>(typeof boardOf==="function"&&boardOf(c)==="CBSE")?"CBSE":"State board";

/* ---------- 1 · menus: no Classes and sections anywhere, no All data for HR ---------- */
const GONE=["acsec"];
{const old=menu;menu=function(){return old.apply(this,arguments).map(([g,ids])=>[g,ids.filter(id=>!GONE.includes(id)&&!(id==="hdata"&&HRK()))]).filter(([,ids])=>ids.length);};}
const homeOf=()=>{const m=menu();return m.length&&m[0][1].length?m[0][1][0]:null;};
const bounce=id=>{if(!PAGES[id])return;const v=PAGES[id].view;PAGES[id].view=function(){
  if(S.page===id&&(id!=="hdata"||HRK())){const h=homeOf();if(h&&h!==id){S.page=h;return PAGES[h].view.apply(PAGES[h],arguments);}return note("Removed","This page is no longer part of the ERP.","blue");}
  return v.apply(this,arguments);};};
GONE.forEach(bounce);bounce("hdata");

/* ---------- 2 · hard copies: shared bits ---------- */
const NOW=()=>typeof DEMO_NOW!=="undefined"?DEMO_NOW:new Date();
const allCls=()=>[...CLASSES].sort(byNum);
const kids=c=>STUDENTS.filter(s=>s.cls===c).sort((a,b)=>(+a.roll||0)-(+b.roll||0)||String(a.name).localeCompare(String(b.name)));
const stamp=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const head=(t,sub)=>`<div class="pr-hd"><img class="pr-logo" src="${SCHOOL.logo}" alt=""><div><b>${esc(SCHOOL.name)}</b><span>${esc(sub||SCHOOL.year||"")}</span></div><em>${esc(t)}</em></div>`;
const signs=(a,b,c)=>`<div class="pr-sign">${[a,b,c].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join("")}</div>`;
function printSheets(html,landscape){
  let el=document.getElementById("ecPrint");if(!el){el=document.createElement("div");el.id="ecPrint";document.body.appendChild(el);}
  el.innerHTML=`<style>@page{size:A4 ${landscape?"landscape":"portrait"};margin:10mm}</style>`+html;document.body.classList.add("ec-printing");
  const done=()=>{document.body.classList.remove("ec-printing");el.innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);setTimeout(()=>{try{window.print();}catch(e){done();}},80);
}
async function xlsx(file,sheets){
  if(!window.XLSX)await loadScript("vendor/xlsx.full.min.js");
  const wb=XLSX.utils.book_new(),used=new Set();
  sheets.forEach(([name,rows])=>{let n=String(name).replace(/[\\\/\?\*\[\]:]/g," ").slice(0,31),i=2;while(used.has(n))n=String(name).slice(0,28)+" "+(i++);used.add(n);
    const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=(rows[0]||[]).map((_,j)=>({wch:Math.min(34,Math.max(4,...rows.slice(0,60).map(r=>String(r[j]==null?"":r[j]).length+1)))}));
    XLSX.utils.book_append_sheet(wb,ws,n);});
  XLSX.writeFile(wb,file);
}
/* the filter shared by both tabs: board and a range of classes */
const gradeOf=c=>String(c).split("-")[0];
const gRank=g=>{const n=parseInt(g,10);if(!isNaN(n))return n;const u=String(g).toUpperCase();return u.includes("PRE")?-3:u.startsWith("LKG")?-2:u.startsWith("UKG")?-1:-4;};
const gName=g=>isNaN(parseInt(g,10))?g:"Class "+g;
const grades=()=>[...new Set(CLASSES.map(gradeOf))].sort((a,b)=>gRank(a)-gRank(b));
const PRESETS=[["UKG–5",-1,5],["1–9",1,9],["6–8",6,8],["9–10",9,10],["11–12",11,12]];
function scopeOf(){
  const G=grades(),bd=["CBSE","State board"].includes(S.ui.hfB)?S.ui.hfB:"all";
  let f=G.includes(S.ui.hfF)?S.ui.hfF:G[0],t=G.includes(S.ui.hfT)?S.ui.hfT:G[G.length-1];
  if(gRank(f)>gRank(t))[f,t]=[t,f];
  const list=allCls().filter(c=>(bd==="all"||bName(c)===bd)&&gRank(gradeOf(c))>=gRank(f)&&gRank(gradeOf(c))<=gRank(t));
  const whole=f===G[0]&&t===G[G.length-1];
  const range=whole?"All classes":f===t?gName(f):gName(f)+" to "+(isNaN(parseInt(t,10))?t:t);
  const label=(bd==="all"?"":bd+" · ")+range;
  return {G,bd,f,t,list,label,file:((bd==="all"?"":bd.replace(/\s+/g,"-").toLowerCase()+"-")+(whole?"all":gradeOf(f)+"-to-"+gradeOf(t))).toLowerCase()};
}
const pickCls=v=>{const sc=scopeOf();return v&&v!=="all"&&sc.list.includes(v)?v:"all";};
const clsOpts=(cur,extra)=>{const sc=scopeOf();return opts([["all","All "+sc.list.length+" matching class"+(sc.list.length===1?"":"es")],...sc.list.map(c=>[c,cl(c)+" · "+bName(c)+(extra?extra(c):"")])],cur);};
function filterBar(){
  const sc=scopeOf(),G=sc.G,cnt=b=>allCls().filter(c=>b==="all"||bName(c)===b).length;
  const pre=PRESETS.filter(([,a,b])=>G.some(g=>gRank(g)===a)&&G.some(g=>gRank(g)===b));
  const on=([,a,b])=>gRank(sc.f)===a&&gRank(sc.t)===b;
  const gOpt=G.map(g=>[g,gName(g)]);
  return `<div class="hc-filter" role="group" aria-label="Which classes">
    <div class="hc-fb"><span class="hc-fl">Board</span><div class="seg" role="group" aria-label="Board">${[["all","Both"],["CBSE","CBSE"],["State board","State board"]].map(([k,l])=>`<button type="button" class="segbtn${sc.bd===k?" on":""}" data-ui="hfB:${k}" aria-pressed="${sc.bd===k}">${l} <small>${cnt(k)}</small></button>`).join("")}</div></div>
    <div class="hc-fb"><span class="hc-fl">Classes</span><div class="hc-range">
      <label class="vh" for="hf-f">From</label><select id="hf-f" data-set="hfF">${opts(gOpt,sc.f)}</select><span>to</span><label class="vh" for="hf-t">To</label><select id="hf-t" data-set="hfT">${opts(gOpt,sc.t)}</select></div></div>
    <div class="hc-fb"><span class="hc-fl">Quick</span><div class="hc-chips"><button type="button" class="hc-chip" data-act="hcRange" data-f="${G[0]}" data-t="${G[G.length-1]}" aria-pressed="${sc.f===G[0]&&sc.t===G[G.length-1]}">All</button>${pre.map(p=>`<button type="button" class="hc-chip" data-act="hcRange" data-f="${G.find(g=>gRank(g)===p[1])}" data-t="${G.find(g=>gRank(g)===p[2])}" aria-pressed="${on(p)}">${p[0]}</button>`).join("")}</div></div>
    <p class="hc-fsum"><b>${sc.list.length}</b> class${sc.list.length===1?"":"es"} · ${sc.list.reduce((a,c)=>a+kids(c).length,0)} students · ${esc(sc.label)}</p></div>`;
}
ACT.hcRange=d=>{S.ui.hfF=d.f;S.ui.hfT=d.t;render(true);};
const logIt=t=>{try{audit(t,"Staff only");}catch(e){}};

/* ---------- 3 · attendance ---------- */
const months=()=>{const n=NOW(),out=[];let y=2026,m=5;while(y<n.getFullYear()||(y===n.getFullYear()&&m<=n.getMonth())){out.push([y,m]);m++;if(m>11){m=0;y++;}}return out.reverse();};
const ymKey=(y,m)=>y+"-"+String(m+1).padStart(2,"0");
const regOf=(c,an)=>((an?(typeof TODAY_REG_AN!=="undefined"?TODAY_REG_AN:{}):TODAY_REG)||{})[c]||{};
const TW={P:"Present",A:"Absent",L:"Late"};
/* today: one mark for the day from both registers */
function todayMark(s){
  const f=regOf(s.cls),a=regOf(s.cls,true),fm=f.marked?(f.marks||{})[s.id]||"P":null,am=a.marked?(a.marks||{})[s.id]||"P":null;
  if(!fm&&!am)return null;
  const ab=x=>x==="A";
  if(fm&&am&&ab(fm)!==ab(am))return "½";
  const x=fm||am;return x==="A"?"A":x==="L"?"L":"P";
}
/* one student's month: [{d,v}] with v P A L ½ H "" (future) "–" (not marked today) */
function monthOf(s,y,m){
  const n=new Date(y,m+1,0).getDate(),now=NOW(),isNow=y===now.getFullYear()&&m===now.getMonth(),today=now.getDate();
  const h=(typeof window.vvMonthDays==="function"&&window.vvMonthDays(s,y,m))||[];
  const at=Object.fromEntries(h.map(x=>[x.d,x.half?"½":x.v]));
  const out=[];
  for(let d=1;d<=n;d++){
    if(isNow&&d>today){out.push({d,v:""});continue;}
    const wd=new Date(y,m,d).getDay(),gen=at[d];
    if(gen==="h"){out.push({d,v:"H"});continue;}
    if(isNow&&d===today){const t=todayMark(s);out.push({d,v:t||"–"});continue;}
    if(gen==="f"||gen==null){out.push({d,v:wd===0?"H":""});continue;}
    out.push({d,v:gen==="½"?"½":gen==="p"?"P":gen==="a"?"A":"L"});
  }
  return out;
}
const tally=days=>{let wd=0,pr=0,ab=0,late=0;days.forEach(({v})=>{if(v==="P"){wd++;pr++;}else if(v==="L"){wd++;pr++;late++;}else if(v==="A"){wd++;ab++;}else if(v==="½"){wd++;pr+=.5;ab+=.5;}});
  return {wd,pr,ab,late,pc:wd?r1(pr*100/wd):null};};
function monthReg(c,y,m){
  const L=kids(c).map(s=>{const days=monthOf(s,y,m);return {s,days,t:tally(days)};});
  const n=new Date(y,m+1,0).getDate(),hol=new Set();
  for(let d=1;d<=n;d++){if(L.length&&L.every(x=>x.days[d-1].v==="H"))hol.add(d);}
  const wd=L.length?Math.max(...L.map(x=>x.t.wd)):0,pr=L.reduce((a,x)=>a+x.t.pr,0),pos=L.reduce((a,x)=>a+x.t.wd,0);
  return {c,y,m,n,L,hol,wd,pc:pos?r1(pr*100/pos):null,low:L.filter(x=>x.t.pc!=null&&x.t.pc<75)};
}
function todayReg(c){
  const f=regOf(c),a=regOf(c,true);
  const L=kids(c).map(s=>({s,fn:f.marked?TW[(f.marks||{})[s.id]||"P"]:"Not marked",an:a.marked?TW[(a.marks||{})[s.id]||"P"]:"Not marked"}));
  const cnt=k=>L.filter(x=>x[k]==="Absent").length;
  return {c,L,f,a,fnAb:cnt("fn"),anAb:cnt("an"),fnPr:f.marked?L.length-cnt("fn"):null,anPr:a.marked?L.length-cnt("an"):null};
}
const todayLabel=()=>TODAY.long||TODAY.short||"Today";
const ctOf=c=>(TEACHERS.find(t=>t.ct===c)||{}).n||"";

function attView(){
  const sc=scopeOf(),cls=pickCls(S.ui.hcC);
  const per=S.ui.hcP==="month"?"month":"today";
  const ms=months(),mk=ms.some(([y,m])=>ymKey(y,m)===S.ui.hcM)?S.ui.hcM:ymKey(...ms[0]);
  const [y,m]=mk.split("-").map(Number).map((v,i)=>i?v-1:v);
  const list=cls==="all"?sc.list:[cls];
  const controls=`<div class="hc-bar">
    <div class="seg" role="group" aria-label="Period">${[["today","Today"],["month","A month"]].map(([k,l])=>`<button type="button" class="segbtn${per===k?" on":""}" data-ui="hcP:${k}" aria-pressed="${per===k}">${l}</button>`).join("")}</div>
    <div class="field"><label for="hc-c">Class</label><select id="hc-c" data-set="hcC">${clsOpts(cls)}</select></div>
    ${per==="month"?`<div class="field"><label for="hc-m">Month</label><select id="hc-m" data-set="hcM">${opts(ms.map(([yy,mm])=>[ymKey(yy,mm),MN[mm]+" "+yy+(yy===NOW().getFullYear()&&mm===NOW().getMonth()?" (so far)":"")]),mk)}</select></div>`:""}
    <div class="hc-btns"><button class="btn primary" data-act="hcAttPrint">Print hard copy</button><button class="btn" data-act="hcAttXls">Download Excel</button></div></div>`;
  const what=per==="today"?`Today's register · ${esc(todayLabel())}`:`Month register · ${MN[m]} ${y}`;
  let body;
  if(!list.length)return controls+note("No class matches","Change the board or the classes above.","blue");
  if(per==="today"){
    const R=list.map(todayReg);
    if(cls==="all"){
      const notM=R.filter(r=>!r.f.marked).length;
      body=`<div class="hc-kpis">${[["Students",R.reduce((a,r)=>a+r.L.length,0)],["Absent (forenoon)",R.reduce((a,r)=>a+r.fnAb,0)],["Absent (afternoon)",R.reduce((a,r)=>a+r.anAb,0)],["Registers not marked",notM]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
        ${table(["Class","#Students","#Forenoon present","#Afternoon present","Absent today","Class in-charge"],R.map(r=>`<tr><td><b>${esc(cl(r.c))}</b><div class="sub">${bName(r.c)}</div></td><td class="num">${r.L.length}</td>
          <td class="num">${r.fnPr==null?'<span class="pm-bad">Not marked</span>':r.fnPr}</td><td class="num">${r.anPr==null?'<span class="sub">Not marked</span>':r.anPr}</td>
          <td>${r.L.filter(x=>x.fn==="Absent"||x.an==="Absent").map(x=>esc(x.s.name)).join(", ")||'<span class="sub">—</span>'}</td><td>${esc(ctOf(r.c))||'<span class="sub">—</span>'}</td></tr>`),720)}`;
    }else{const r=R[0];
      body=`<div class="hc-kpis">${[["Students",r.L.length],["Present (forenoon)",r.fnPr==null?"—":r.fnPr],["Absent (forenoon)",r.f.marked?r.fnAb:"—"],["Absent (afternoon)",r.a.marked?r.anAb:"—"]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
        ${r.f.marked?"":note("Forenoon register not marked yet","The hard copy shows the names with empty boxes, so it can be filled by hand.","amber")}
        ${table(["Roll","Adm. no.","Name","Forenoon","Afternoon"],r.L.map(x=>`<tr${x.fn==="Absent"||x.an==="Absent"?' class="hc-ab"':""}><td class="num">${esc(x.s.roll)}</td><td class="mono">${x.s.id}</td><td><b>${esc(x.s.name)}</b></td><td>${tag(x.fn)}</td><td>${tag(x.an)}</td></tr>`),560)}`;}
  }else{
    const R=list.map(c=>monthReg(c,y,m));
    if(cls==="all"){
      body=`<div class="hc-kpis">${[["Students",R.reduce((a,r)=>a+r.L.length,0)],["Working days",R.length?Math.max(...R.map(r=>r.wd)):0],["School attendance",(()=>{const p=R.filter(r=>r.pc!=null);return p.length?r1(p.reduce((a,r)=>a+r.pc*r.L.length,0)/p.reduce((a,r)=>a+r.L.length,0))+"%":"—";})()],["Below 75%",R.reduce((a,r)=>a+r.low.length,0)]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
        ${table(["Class","#Students","#Working days","#Attendance","#Below 75%","Class in-charge"],R.map(r=>`<tr><td><b>${esc(cl(r.c))}</b><div class="sub">${bName(r.c)}</div></td><td class="num">${r.L.length}</td><td class="num">${r.wd}</td>
          <td class="num"><b>${r.pc==null?"—":r.pc+"%"}</b></td><td class="num">${r.low.length?`<span class="pm-bad">${r.low.length}</span>`:0}</td><td>${esc(ctOf(r.c))||'<span class="sub">—</span>'}</td></tr>`),720)}
        <p class="sub">The hard copy and the Excel file hold the full day-by-day register of every class, one class to a page or sheet.</p>`;
    }else{const r=R[0];
      body=`<div class="hc-kpis">${[["Students",r.L.length],["Working days",r.wd],["Class attendance",r.pc==null?"—":r.pc+"%"],["Below 75%",r.low.length]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
        <div class="hc-grid tablewrap"><table class="hc-month"><thead><tr><th class="hc-nm">Name</th>${Array.from({length:r.n},(_,i)=>`<th class="${r.hol.has(i+1)?"hc-h":""}"><span>${i+1}</span><small>${WD[new Date(y,m,i+1).getDay()]}</small></th>`).join("")}<th>P</th><th>A</th><th>%</th></tr></thead>
        <tbody>${r.L.map(x=>`<tr><td class="hc-nm"><b>${esc(x.s.name)}</b><small>${esc(x.s.roll)} · ${x.s.id}</small></td>${x.days.map(({d,v})=>`<td class="hc-${v==="P"?"p":v==="A"?"a":v==="L"?"l":v==="½"?"hd":v==="H"?"h":"e"}">${v==="P"?"·":esc(v)}</td>`).join("")}<td class="num">${x.t.pr}</td><td class="num">${x.t.ab}</td><td class="num"><b${x.t.pc!=null&&x.t.pc<75?' class="pm-bad"':""}>${x.t.pc==null?"—":x.t.pc}</b></td></tr>`).join("")}</tbody></table></div>
        <p class="sub hc-key">· present &nbsp; A absent &nbsp; L late &nbsp; ½ half day &nbsp; H holiday${r.low.length?` &nbsp;·&nbsp; Below 75%: ${r.low.map(x=>esc(x.s.name)).join(", ")}`:""}</p>`;}
  }
  return `${controls}<h3 class="hc-what">${what}${cls==="all"?" · "+esc(sc.label)+" ("+list.length+" class"+(list.length===1?"":"es")+")":" · "+esc(cl(cls))}</h3>${body}`;
}
const tag=t=>t==="Absent"?'<span class="pill bad">Absent</span>':t==="Late"?'<span class="pill warn">Late</span>':t==="Present"?'<span class="pill ok">Present</span>':`<span class="sub">${esc(t)}</span>`;
const attSel=()=>{const per=S.ui.hcP==="month"?"month":"today",ms=months(),mk=ms.some(([y,m])=>ymKey(y,m)===S.ui.hcM)?S.ui.hcM:ymKey(...ms[0]);
  const sc=scopeOf(),cls=pickCls(S.ui.hcC);const [y,m]=mk.split("-").map(Number).map((v,i)=>i?v-1:v);
  return {per,cls,list:cls==="all"?sc.list:[cls],y,m,mk,sc};};

ACT.hcAttPrint=()=>{const A=attSel();
  if(A.per==="today"){
    printSheets(A.list.map(todayReg).map(r=>`<div class="pr-page">${head("ATTENDANCE REGISTER",SCHOOL.year)}
      <div class="pr-meta"><span><b>${esc(cl(r.c))}</b> · ${bName(r.c)}</span><span>${esc(todayLabel())}</span><span>Class in-charge: ${esc(ctOf(r.c)||"—")}</span></div>
      <table class="pr-tb"><thead><tr><th style="width:44px">Roll</th><th style="width:90px">Adm. no.</th><th>Name of the student</th><th style="width:96px">Forenoon</th><th style="width:96px">Afternoon</th></tr></thead>
      <tbody>${r.L.map(x=>`<tr><td>${esc(x.s.roll)}</td><td>${x.s.id}</td><td>${esc(x.s.name)}</td><td>${x.fn==="Not marked"?"":esc(x.fn)}</td><td>${x.an==="Not marked"?"":esc(x.an)}</td></tr>`).join("")}</tbody></table>
      <p class="pr-meta" style="margin-top:8px"><span>Total: ${r.L.length}</span><span>Forenoon present: ${r.fnPr==null?"____":r.fnPr} · absent: ${r.f.marked?r.fnAb:"____"}</span><span>Afternoon present: ${r.anPr==null?"____":r.anPr} · absent: ${r.a.marked?r.anAb:"____"}</span></p>
      ${signs("Class in-charge","HR office","Principal")}</div>`).join(""),false);
    logIt("Printed today's attendance register ("+(A.cls==="all"?A.sc.label:cl(A.cls))+")");
  }else{
    printSheets(A.list.map(c=>monthReg(c,A.y,A.m)).map(r=>`<div class="pr-page">${head("MONTHLY ATTENDANCE",MN[A.m]+" "+A.y)}
      <div class="pr-meta"><span><b>${esc(cl(r.c))}</b> · ${bName(r.c)}</span><span>Working days: ${r.wd}</span><span>Class attendance: ${r.pc==null?"—":r.pc+"%"}</span><span>Class in-charge: ${esc(ctOf(r.c)||"—")}</span></div>
      <table class="pr-tb hc-ptb"><thead><tr><th>Roll</th><th class="hc-pn">Name</th>${Array.from({length:r.n},(_,i)=>`<th${r.hol.has(i+1)?' class="hc-ph"':""}>${i+1}</th>`).join("")}<th>P</th><th>A</th><th>%</th></tr></thead>
      <tbody>${r.L.map(x=>`<tr><td>${esc(x.s.roll)}</td><td class="hc-pn">${esc(x.s.name)}</td>${x.days.map(({d,v})=>`<td${r.hol.has(d)?' class="hc-ph"':""}>${v==="P"?"P":esc(v==="–"?"":v)}</td>`).join("")}<td>${x.t.pr}</td><td>${x.t.ab}</td><td>${x.t.pc==null?"":x.t.pc}</td></tr>`).join("")}</tbody></table>
      <p class="hc-pkey">P present · A absent · L late · ½ half day · H holiday${r.low.length?" · Below 75%: "+r.low.map(x=>esc(x.s.name)).join(", "):""}</p>
      ${signs("Class in-charge","HR office","Principal")}</div>`).join(""),true);
    logIt("Printed the attendance register for "+MN[A.m]+" "+A.y+" ("+(A.cls==="all"?A.sc.label:cl(A.cls))+")");
  }};
ACT.hcAttXls=async()=>{const A=attSel();toast("Preparing the Excel file…");
  try{
    if(A.per==="today"){
      const sheets=A.list.map(todayReg).map(r=>[cl(r.c),[["Roll","Adm. no.","Name","Forenoon","Afternoon"],...r.L.map(x=>[x.s.roll,x.s.id,x.s.name,x.fn,x.an])]]);
      if(A.cls==="all")sheets.unshift(["Summary",[["Class","Board","Students","Forenoon present","Forenoon absent","Afternoon present","Afternoon absent","Class in-charge"],...A.list.map(todayReg).map(r=>[cl(r.c),bName(r.c),r.L.length,r.fnPr==null?"Not marked":r.fnPr,r.f.marked?r.fnAb:"",r.anPr==null?"Not marked":r.anPr,r.a.marked?r.anAb:"",ctOf(r.c)])]]);
      await xlsx("attendance-"+(A.cls==="all"?A.sc.file:A.cls)+"-"+stamp()+".xlsx",sheets);
      logIt("Downloaded today's attendance ("+(A.cls==="all"?A.sc.label:cl(A.cls))+")");
    }else{
      const R=A.list.map(c=>monthReg(c,A.y,A.m));
      const sheets=R.map(r=>[cl(r.c),[["Roll","Adm. no.","Name",...Array.from({length:r.n},(_,i)=>String(i+1)),"Present","Absent","Late","Attendance %"],...r.L.map(x=>[x.s.roll,x.s.id,x.s.name,...x.days.map(d=>d.v==="–"?"":d.v),x.t.pr,x.t.ab,x.t.late,x.t.pc==null?"":x.t.pc])]]);
      if(A.cls==="all")sheets.unshift(["Summary",[["Class","Board","Students","Working days","Attendance %","Below 75%","Class in-charge"],...R.map(r=>[cl(r.c),bName(r.c),r.L.length,r.wd,r.pc==null?"":r.pc,r.low.length,ctOf(r.c)])]]);
      await xlsx("attendance-"+A.mk+"-"+(A.cls==="all"?A.sc.file:A.cls)+".xlsx",sheets);
      logIt("Downloaded the attendance register for "+MN[A.m]+" "+A.y+" ("+(A.cls==="all"?A.sc.label:cl(A.cls))+")");
    }
    toast("Downloaded");
  }catch(e){toast(e.message||"Could not prepare the file");}};

/* ---------- 4 · class performance (marks) ---------- */
const passOf=E=>E.pass!=null&&E.pass!==""?+E.pass:Math.ceil((E.max||100)*.35);
const num=v=>v!=null&&v!==""&&!isNaN(+v);
function perf(c){
  const L=kids(c),subs=[...new Set([...(SUBJECTS[c]||[]),...L.flatMap(s=>typeof subsOf==="function"?subsOf(s):[])])];
  const EX=(EXAMS||[]).filter(E=>L.some(s=>Object.values((MARKS[s.id]||{})[E.id]||{}).some(num)));
  const st=L.map(s=>{const per={};EX.forEach(E=>{const M=(MARKS[s.id]||{})[E.id]||{},ks=Object.keys(M).filter(k=>num(M[k]));
      if(!ks.length)return;const tot=ks.reduce((a,k)=>a+ +M[k],0),fail=ks.filter(k=>+M[k]<passOf(E));
      per[E.id]={tot,max:ks.length*(E.max||100),pc:r1(tot*100/(ks.length*(E.max||100))),fail,M};});
    const v=Object.values(per),avg=v.length?r1(v.reduce((a,x)=>a+x.pc,0)/v.length):null;
    const f=EX.find(E=>per[E.id]),l=[...EX].reverse().find(E=>per[E.id]);
    return {s,per,avg,trend:f&&l&&f!==l?r1(per[l.id].pc-per[f.id].pc):null};});
  const ranked=st.filter(x=>x.avg!=null).sort((a,b)=>b.avg-a.avg);ranked.forEach((x,i)=>{x.rank=i+1;});
  const ex=EX.map(E=>{const w=st.filter(x=>x.per[E.id]);const pcs=w.map(x=>x.per[E.id].pc);
    const hi=w.slice().sort((a,b)=>b.per[E.id].pc-a.per[E.id].pc)[0],lo=w.slice().sort((a,b)=>a.per[E.id].pc-b.per[E.id].pc)[0];
    const sub={};subs.forEach(k=>{const vs=w.map(x=>x.per[E.id].M[k]).filter(num).map(Number);if(vs.length)sub[k]={avg:r1(vs.reduce((a,v)=>a+v,0)*100/(vs.length*(E.max||100))),fail:vs.filter(v=>v<passOf(E)).length};});
    return {E,n:w.length,avg:pcs.length?r1(pcs.reduce((a,v)=>a+v,0)/pcs.length):null,pass:w.length?Math.round(w.filter(x=>!x.per[E.id].fail.length).length*100/w.length):null,hi,lo,sub};});
  const last=ex[ex.length-1];
  const watch=st.filter(x=>x.avg!=null&&(x.avg<50||(last&&x.per[last.E.id]&&x.per[last.E.id].fail.length)||(x.trend!=null&&x.trend<=-10)))
    .map(x=>({...x,why:[x.avg<50?"average "+x.avg+"%":"",last&&x.per[last.E.id]&&x.per[last.E.id].fail.length?"failed "+x.per[last.E.id].fail.join(", ")+" in "+last.E.name:"",x.trend!=null&&x.trend<=-10?"down "+Math.abs(x.trend)+" points":""].filter(Boolean)}))
    .sort((a,b)=>a.avg-b.avg);
  return {c,L,subs:subs.filter(k=>ex.some(e=>e.sub[k])),EX,ex,st,ranked,watch,last};
}
const tr=v=>v==null?"—":v>0?`<span class="hc-up">▲ ${v}</span>`:v<0?`<span class="hc-dn">▼ ${Math.abs(v)}</span>`:"0";
const sortRank=P=>P.st.slice().sort((a,b)=>(a.rank||999)-(b.rank||999));
function mkPages(cls,P){
  const th=a=>a.map(x=>`<th>${esc(x)}</th>`).join("");
  return `<div class="pr-page">${head("CLASS PERFORMANCE",SCHOOL.year)}
    <div class="pr-meta"><span><b>${esc(cl(cls))}</b> · ${bName(cls)} · ${P.L.length} students</span><span>Class in-charge: ${esc(ctOf(cls)||"—")}</span><span>Printed ${esc(todayLabel())}</span></div>
    <h3>Exam by exam</h3><table class="pr-tb"><thead><tr>${th(["Exam","Out of","Attended","Class average","Passed all subjects","Highest","Lowest"])}</tr></thead><tbody>${P.ex.map(x=>`<tr><td>${esc(x.E.name)}</td><td>${x.E.max}</td><td>${x.n}</td><td>${x.avg}%</td><td>${x.pass}%</td><td>${x.hi?esc(x.hi.s.name)+" ("+x.hi.per[x.E.id].pc+"%)":""}</td><td>${x.lo?esc(x.lo.s.name)+" ("+x.lo.per[x.E.id].pc+"%)":""}</td></tr>`).join("")}</tbody></table>
    <h3>Subject averages (%)</h3><table class="pr-tb"><thead><tr>${th(["Subject",...P.ex.map(x=>x.E.name)])}</tr></thead><tbody>${P.subs.map(k=>`<tr><td>${esc(k)}</td>${P.ex.map(x=>`<td>${x.sub[k]?x.sub[k].avg+(x.sub[k].fail?" ("+x.sub[k].fail+" below pass)":""):""}</td>`).join("")}</tr>`).join("")}</tbody></table>
    ${P.watch.length?`<h3>Need attention</h3><table class="pr-tb"><thead><tr>${th(["Roll","Name","Why"])}</tr></thead><tbody>${P.watch.map(x=>`<tr><td>${esc(x.s.roll)}</td><td>${esc(x.s.name)}</td><td>${esc(x.why.join("; "))}</td></tr>`).join("")}</tbody></table>`:""}</div>
    <div class="pr-page">${head("CLASS PERFORMANCE",cl(cls)+" · every student")}
    <table class="pr-tb"><thead><tr>${th(["Rank","Roll","Name",...P.ex.map(x=>x.E.name+" %"),"Average %","Change"])}</tr></thead><tbody>${sortRank(P).map(x=>`<tr><td>${x.rank||""}</td><td>${esc(x.s.roll)}</td><td>${esc(x.s.name)}</td>${P.ex.map(e=>{const p=x.per[e.E.id];return `<td>${p?p.pc+(p.fail.length?" ("+p.fail.length+" fail)":""):""}</td>`;}).join("")}<td><b>${x.avg==null?"":x.avg}</b></td><td>${x.trend==null?"":(x.trend>0?"+":"")+x.trend}</td></tr>`).join("")}</tbody></table>
    ${signs("Class in-charge","HR office","Principal")}</div>`;
}
const stuRows=P=>[["Rank","Roll","Adm. no.","Name",...P.ex.map(x=>x.E.name+" %"),"Average %","Change"],...sortRank(P).map(x=>[x.rank||"",x.s.roll,x.s.id,x.s.name,...P.ex.map(e=>x.per[e.E.id]?x.per[e.E.id].pc:""),x.avg==null?"":x.avg,x.trend==null?"":x.trend])];
/* one row per class, for a group of classes */
const ovRow=(c,P)=>{const L=P.last,top=P.ranked[0];return {c,P,n:P.L.length,ex:P.EX.length,avg:L?L.avg:null,pass:L?L.pass:null,lastName:L?L.E.name:"",top,watch:P.watch.length};};
function marksView(){
  const sc=scopeOf(),cls=pickCls(S.ui.hkC);
  const head1=`<div class="hc-bar">
    <div class="field"><label for="hk-c">Class</label><select id="hk-c" data-set="hkC">${clsOpts(cls,c=>" · "+kids(c).length+" students")}</select></div>
    <div class="hc-btns"><button class="btn primary" data-act="hcMkPrint"${sc.list.length?"":" disabled"}>Print for the meeting</button><button class="btn" data-act="hcMkXls"${sc.list.length?"":" disabled"}>Download Excel</button></div></div>`;
  if(!sc.list.length)return head1+note("No class matches","Change the board or the classes above.","blue");
  if(cls==="all"){
    const R=sc.list.map(c=>ovRow(c,perf(c))),W=R.filter(r=>r.ex),tot=R.reduce((a,r)=>a+r.n,0);
    const avg=W.length?r1(W.reduce((a,r)=>a+r.avg*r.n,0)/W.reduce((a,r)=>a+r.n,0)):null;
    const best=W.slice().sort((a,b)=>b.avg-a.avg)[0],low=W.slice().sort((a,b)=>a.avg-b.avg)[0];
    return `${head1}<h3 class="hc-what">Class performance · ${esc(sc.label)} · ${sc.list.length} classes</h3>
      <div class="hc-kpis">${[["Classes",sc.list.length],["Students",tot],["Average (latest exam)",avg==null?"—":avg+"%"],["Best class",best?esc(cl(best.c))+" · "+best.avg+"%":"—"],["Lowest class",low?esc(cl(low.c))+" · "+low.avg+"%":"—"],["Need attention",R.reduce((a,r)=>a+r.watch,0)]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
      ${table(["Class","#Students","#Exams","#Class average","#Passed all","Topper","#Need attention",""],R.map(r=>`<tr><td><b>${esc(cl(r.c))}</b><div class="sub">${bName(r.c)}</div></td><td class="num">${r.n}</td><td class="num">${r.ex}</td>
        <td class="num"><b>${r.avg==null?"—":r.avg+"%"}</b>${r.lastName?`<div class="sub">${esc(r.lastName)}</div>`:""}</td><td class="num">${r.pass==null?"—":r.pass+"%"}</td>
        <td>${r.top?esc(r.top.s.name)+` <span class="sub">${r.top.avg}%</span>`:"—"}</td><td class="num">${r.watch?`<span class="pm-bad">${r.watch}</span>`:0}</td>
        <td><button class="btn sm" data-ui="hkC:${r.c}">Open</button></td></tr>`),760)}
      <p class="sub">Print and Excel hold the full report of every class listed: exam by exam, subject averages, who needs attention and every student.</p>`;
  }
  const P=perf(cls);
  if(!P.EX.length)return head1+note("No marks yet","No exam has marks for "+esc(cl(cls))+" yet.","blue");
  const L=P.last;
  return `${head1}<h3 class="hc-what">Class performance · ${esc(cl(cls))} · ${bName(cls)} · ${P.EX.map(E=>esc(E.name)).join(", ")}</h3>
    <div class="hc-kpis">${[["Students",P.L.length],["Exams with marks",P.EX.length],["Class average ("+esc(L.E.name)+")",L.avg==null?"—":L.avg+"%"],["Passed all subjects ("+esc(L.E.name)+")",L.pass==null?"—":L.pass+"%"],["Need attention",P.watch.length]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
    ${block("Exam by exam",table(["Exam","#Out of","#Attended","#Class average","#Passed all","Highest","Lowest"],P.ex.map(x=>`<tr><td><b>${esc(x.E.name)}</b></td><td class="num">${x.E.max}</td><td class="num">${x.n}</td><td class="num"><b>${x.avg}%</b></td><td class="num">${x.pass}%</td>
      <td>${x.hi?esc(x.hi.s.name)+" <span class=\"sub\">"+x.hi.per[x.E.id].pc+"%</span>":"—"}</td><td>${x.lo?esc(x.lo.s.name)+" <span class=\"sub\">"+x.lo.per[x.E.id].pc+"%</span>":"—"}</td></tr>`),680))}
    ${block("Subject averages",table(["Subject",...P.ex.map(x=>"#"+esc(x.E.name)),"#Change"],P.subs.map(k=>{const v=P.ex.map(x=>x.sub[k]),a=v.find(Boolean),b=[...v].reverse().find(Boolean);
      return `<tr><td><b>${esc(k)}</b></td>${v.map(y=>`<td class="num">${y?y.avg+"%"+(y.fail?` <span class="pm-bad" title="failed">${y.fail}✗</span>`:""):"—"}</td>`).join("")}<td class="num">${a&&b&&a!==b?tr(r1(b.avg-a.avg)):"—"}</td></tr>`;}),560),"✗ = students below the pass mark")}
    ${P.watch.length?block("Need attention",`<ul class="hc-watch">${P.watch.map(x=>`<li data-student="${x.s.id}" tabindex="0"><b>${esc(x.s.name)}</b><span>${esc(x.why.join(" · "))}</span></li>`).join("")}</ul>`):""}
    ${block("Every student",table(["Rank","Name",...P.ex.map(x=>"#"+esc(x.E.name)),"#Average","#Change"],sortRank(P).map(x=>`<tr><td class="num">${x.rank||"—"}</td><td><b>${esc(x.s.name)}</b><div class="sub">Roll ${esc(x.s.roll)} · ${x.s.id}</div></td>
      ${P.ex.map(e=>{const p=x.per[e.E.id];return `<td class="num">${p?p.pc+"%"+(p.fail.length?` <span class="pm-bad">${p.fail.length}✗</span>`:""):"—"}</td>`;}).join("")}<td class="num"><b>${x.avg==null?"—":x.avg+"%"}</b></td><td class="num">${tr(x.trend)}</td></tr>`),640),"percent of the marks; ✗ = subjects below the pass mark")}`;
}
const mkSel=()=>{const sc=scopeOf(),cls=pickCls(S.ui.hkC);return {sc,cls,list:(cls==="all"?sc.list:[cls]).map(c=>[c,perf(c)]).filter(([,P])=>P.EX.length)};};
ACT.hcMkPrint=()=>{const {sc,cls,list}=mkSel();if(!list.length){toast("No marks to print");return;}
  const th=a=>a.map(x=>`<th>${esc(x)}</th>`).join("");
  const front=cls==="all"?`<div class="pr-page">${head("CLASS PERFORMANCE",sc.label)}
    <div class="pr-meta"><span><b>${esc(sc.label)}</b> · ${list.length} classes</span><span>Printed ${esc(todayLabel())}</span></div>
    <table class="pr-tb"><thead><tr>${th(["Class","Board","Students","Latest exam","Class average","Passed all","Topper","Need attention"])}</tr></thead><tbody>${list.map(([c,P])=>{const r=ovRow(c,P);return `<tr><td>${esc(cl(c))}</td><td>${bName(c)}</td><td>${r.n}</td><td>${esc(r.lastName)}</td><td>${r.avg==null?"":r.avg+"%"}</td><td>${r.pass==null?"":r.pass+"%"}</td><td>${r.top?esc(r.top.s.name)+" ("+r.top.avg+"%)":""}</td><td>${r.watch}</td></tr>`;}).join("")}</tbody></table>
    ${signs("HR office","Principal")}</div>`:"";
  printSheets(front+list.map(([c,P])=>mkPages(c,P)).join(""),true);
  logIt("Printed the class performance report ("+(cls==="all"?sc.label:cl(cls))+")");};
ACT.hcMkXls=async()=>{const {sc,cls,list}=mkSel();if(!list.length){toast("No marks to download");return;}toast("Preparing the Excel file…");
  try{let sheets;
    if(cls==="all"){
      sheets=[["Summary",[["Class","Board","Students","Exams with marks","Latest exam","Class average %","Passed all subjects %","Topper","Topper average %","Need attention"],...list.map(([c,P])=>{const r=ovRow(c,P);return [cl(c),bName(c),r.n,r.ex,r.lastName,r.avg==null?"":r.avg,r.pass==null?"":r.pass,r.top?r.top.s.name:"",r.top?r.top.avg:"",r.watch];})]],
        ["Need attention",[["Class","Roll","Adm. no.","Name","Average %","Why"],...list.flatMap(([c,P])=>P.watch.map(x=>[cl(c),x.s.roll,x.s.id,x.s.name,x.avg,x.why.join("; ")]))]],
        ...list.map(([c,P])=>[cl(c),stuRows(P)])];
    }else{const P=list[0][1];
      sheets=[["Exam summary",[["Exam","Out of (per subject)","Pass mark","Attended","Class average %","Passed all subjects %","Highest","Highest %","Lowest","Lowest %"],...P.ex.map(x=>[x.E.name,x.E.max,passOf(x.E),x.n,x.avg,x.pass,x.hi?x.hi.s.name:"",x.hi?x.hi.per[x.E.id].pc:"",x.lo?x.lo.s.name:"",x.lo?x.lo.per[x.E.id].pc:""])]],
        ["Subject averages",[["Subject",...P.ex.flatMap(x=>[x.E.name+" avg %",x.E.name+" below pass"])],...P.subs.map(k=>[k,...P.ex.flatMap(x=>x.sub[k]?[x.sub[k].avg,x.sub[k].fail]:["",""])])]],
        ["Students",stuRows(P)],
        ["Need attention",[["Roll","Adm. no.","Name","Average %","Why"],...P.watch.map(x=>[x.s.roll,x.s.id,x.s.name,x.avg,x.why.join("; ")])]],
        ...P.ex.map(x=>[x.E.name+" marks",[["Roll","Adm. no.","Name",...P.subs,"Total","Out of","%","Result"],...P.st.map(s=>{const p=s.per[x.E.id];return [s.s.roll,s.s.id,s.s.name,...P.subs.map(k=>p&&num(p.M[k])?+p.M[k]:""),p?p.tot:"",p?p.max:"",p?p.pc:"",p?(p.fail.length?"Below pass in "+p.fail.join(", "):"Pass"):"Absent"];})]])];}
    await xlsx("class-performance-"+(cls==="all"?sc.file:cls)+"-"+stamp()+".xlsx",sheets);toast("Downloaded");
    logIt("Downloaded the class performance report ("+(cls==="all"?sc.label:cl(cls))+")");
  }catch(e){toast(e.message||"Could not prepare the file");}};
/* ---------- 4b · hostel students' performance (18 Dec 2026) ---------- */
const H=()=>typeof HSTL!=="undefined"?HSTL:{stay:{},rooms:[],blocks:[],outpass:[]};
const roomOf=s=>{const x=(H().stay||{})[s.id];if(!x)return "Waiting for a room";const r=(H().rooms||[]).find(r=>r.id===x.room)||{},b=(H().blocks||[]).find(b=>b.id===r.block);return "Room "+String(x.room).replace(/-/g,"\u2011")+(x.bed!=null?" · bed "+(+x.bed+1):"")+(b?" ("+String(b.name).replace(/\s*hostel$/i,"")+")":"");};
const outN=s=>(H().outpass||[]).filter(o=>o.sid===s.id&&o.status!=="rejected").length;
function hostelData(){
  const sc=scopeOf(),cls=pickCls(S.ui.hcC),list=cls==="all"?sc.list:[cls],PC={};
  const rows=[];list.forEach(c=>{const P=perf(c);PC[c]=P;P.st.forEach(x=>{if(x.s.hostel)rows.push({...x,c,P});});});
  const EX=(EXAMS||[]).filter(E=>rows.some(r=>r.per[E.id]));
  const day=[];list.forEach(c=>PC[c].st.forEach(x=>{if(!x.s.hostel&&x.avg!=null)day.push(x.avg);}));
  const W=rows.filter(r=>r.avg!=null),avg=W.length?r1(W.reduce((a,r)=>a+r.avg,0)/W.length):null,dayAvg=day.length?r1(day.reduce((a,v)=>a+v,0)/day.length):null;
  const why=r=>{const L=r.P.last,f=L&&r.per[L.E.id]&&r.per[L.E.id].fail.length;return [r.avg!=null&&r.avg<50?"average "+r.avg+"%":"",f?"below pass in "+r.per[L.E.id].fail.join(", "):"",r.trend!=null&&r.trend<=-10?"down "+Math.abs(r.trend)+" points":"",r.s.att!=null&&r.s.att<75?"attendance "+r.s.att+"%":""].filter(Boolean);};
  rows.forEach(r=>{r.why=why(r);});
  const sort=S.ui.hhSort||"high";
  rows.sort(sort==="name"?(a,b)=>String(a.s.name).localeCompare(String(b.s.name)):sort==="class"?(a,b)=>String(a.c).localeCompare(String(b.c),undefined,{numeric:true})||String(a.s.name).localeCompare(String(b.s.name)):sort==="low"?(a,b)=>(a.avg==null?999:a.avg)-(b.avg==null?999:b.avg):(a,b)=>(b.avg==null?-1:b.avg)-(a.avg==null?-1:a.avg));
  return {sc,cls,list,rows,EX,avg,dayAvg,watch:rows.filter(r=>r.why.length),top:rows.filter(r=>r.avg!=null&&r.avg>=75).length};
}
function hostelView(){
  const D=hostelData();
  const head=`<div class="hc-bar">
    <div class="field"><label for="hh-c">Class</label><select id="hh-c" data-set="hcC">${clsOpts(D.cls,c=>" · "+kids(c).filter(s=>s.hostel).length+" in hostel")}</select></div>
    <div class="field"><label for="hh-s">Order</label><select id="hh-s" data-set="hhSort">${opts([["high","Highest average first"],["low","Lowest average first"],["class","By class"],["name","By name"]],S.ui.hhSort||"high")}</select></div>
    <div class="hc-btns"><button class="btn primary" data-act="hcHsPrint"${D.rows.length?"":" disabled"}>Print hard copy</button><button class="btn" data-act="hcHsXls"${D.rows.length?"":" disabled"}>Download Excel</button></div></div>`;
  if(!D.rows.length)return head+note("No hostel students","No hostel student in "+esc(D.cls==="all"?D.sc.label:cl(D.cls))+".","blue");
  const cmp=D.avg!=null&&D.dayAvg!=null?r1(D.avg-D.dayAvg):null;
  return `${head}<h3 class="hc-what">Hostel students' performance · ${esc(D.cls==="all"?D.sc.label:cl(D.cls))} · ${D.EX.map(E=>esc(E.name)).join(", ")}</h3>
    <div class="hc-kpis">${[["Hostel students",D.rows.length],["Hostel average",D.avg==null?"—":D.avg+"%"],["Day scholars' average",D.dayAvg==null?"—":D.dayAvg+"%"],["Difference",cmp==null?"—":(cmp>0?"+":"")+cmp+" points"],["75% and above",D.top],["Need attention",D.watch.length]].map(([l,v])=>`<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
    ${D.watch.length?block("Need attention",`<ul class="hc-watch">${D.watch.map(r=>`<li data-student="${r.s.id}" tabindex="0"><b>${esc(r.s.name)} · ${esc(r.c)}</b><span>${esc(r.why.join(" · "))}</span></li>`).join("")}</ul>`):""}
    ${block("Every hostel student",table(["Student","Class","Room",...D.EX.map(E=>"#"+esc(E.name)),"#Average","#Change","#Attendance","#Outpasses"],D.rows.map(r=>`<tr data-student="${r.s.id}"><td><b>${esc(r.s.name)}</b><div class="sub mono">${r.s.id}</div></td><td>${esc(r.c)}</td><td class="sub hc-room">${esc(roomOf(r.s))}</td>
      ${D.EX.map(E=>{const p=r.per[E.id];return `<td class="num">${p?p.pc+"%"+(p.fail.length?` <span class="pm-bad">${p.fail.length}✗</span>`:""):"—"}</td>`;}).join("")}
      <td class="num"><b${r.avg!=null&&r.avg<50?' class="pm-bad"':""}>${r.avg==null?"—":r.avg+"%"}</b></td><td class="num">${tr(r.trend)}</td><td class="num">${r.s.att!=null?r.s.att+"%":"—"}</td><td class="num">${outN(r.s)}</td></tr>`),860),"percent of the marks; ✗ = subjects below the pass mark")}`;
}
ACT.hcHsPrint=()=>{const D=hostelData();if(!D.rows.length)return;const th=a=>a.map(x=>`<th>${esc(x)}</th>`).join("");
  printSheets(`<div class="pr-page">${head("HOSTEL STUDENTS' PERFORMANCE",SCHOOL.year)}
    <div class="pr-meta"><span><b>${esc(D.cls==="all"?D.sc.label:cl(D.cls))}</b> · ${D.rows.length} hostel students</span><span>Hostel average: ${D.avg==null?"—":D.avg+"%"} · day scholars: ${D.dayAvg==null?"—":D.dayAvg+"%"}</span><span>Printed ${esc(todayLabel())}</span></div>
    <table class="pr-tb"><thead><tr>${th(["#","Name","Class","Room",...D.EX.map(E=>E.name+" %"),"Average %","Change","Attendance","Outpasses"])}</tr></thead><tbody>${D.rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.s.name)}</td><td>${esc(r.c)}</td><td>${esc(roomOf(r.s))}</td>${D.EX.map(E=>{const p=r.per[E.id];return `<td>${p?p.pc+(p.fail.length?" ("+p.fail.length+" fail)":""):""}</td>`;}).join("")}<td><b>${r.avg==null?"":r.avg}</b></td><td>${r.trend==null?"":(r.trend>0?"+":"")+r.trend}</td><td>${r.s.att!=null?r.s.att+"%":""}</td><td>${outN(r.s)}</td></tr>`).join("")}</tbody></table>
    ${D.watch.length?`<h3>Need attention</h3><table class="pr-tb"><thead><tr>${th(["Name","Class","Why"])}</tr></thead><tbody>${D.watch.map(r=>`<tr><td>${esc(r.s.name)}</td><td>${esc(r.c)}</td><td>${esc(r.why.join("; "))}</td></tr>`).join("")}</tbody></table>`:""}
    ${signs("Hostel warden","HR office","Principal")}</div>`,true);
  logIt("Printed the hostel students' performance ("+(D.cls==="all"?D.sc.label:cl(D.cls))+")");};
ACT.hcHsXls=async()=>{const D=hostelData();if(!D.rows.length)return;toast("Preparing the Excel file…");
  try{const subs=[...new Set(D.rows.flatMap(r=>r.P.subs))];
    await xlsx("hostel-performance-"+(D.cls==="all"?D.sc.file:D.cls)+"-"+stamp()+".xlsx",[
      ["Summary",[["Area",D.cls==="all"?D.sc.label:cl(D.cls)],["Hostel students",D.rows.length],["Hostel average %",D.avg==null?"":D.avg],["Day scholars' average %",D.dayAvg==null?"":D.dayAvg],["75% and above",D.top],["Need attention",D.watch.length]]],
      ["Hostel students",[["Adm. no.","Name","Class","Room",...D.EX.map(E=>E.name+" %"),"Average %","Change","Attendance %","Outpasses"],...D.rows.map(r=>[r.s.id,r.s.name,r.c,roomOf(r.s),...D.EX.map(E=>r.per[E.id]?r.per[E.id].pc:""),r.avg==null?"":r.avg,r.trend==null?"":r.trend,r.s.att!=null?r.s.att:"",outN(r.s)])]],
      ["Need attention",[["Adm. no.","Name","Class","Why"],...D.watch.map(r=>[r.s.id,r.s.name,r.c,r.why.join("; ")])]],
      ...D.EX.map(E=>[E.name+" marks",[["Adm. no.","Name","Class",...subs,"Total","Out of","%"],...D.rows.map(r=>{const p=r.per[E.id];return [r.s.id,r.s.name,r.c,...subs.map(k=>p&&num(p.M[k])?+p.M[k]:""),p?p.tot:"",p?p.max:"",p?p.pc:"Absent"];})]])]);
    toast("Downloaded");logIt("Downloaded the hostel students' performance ("+(D.cls==="all"?D.sc.label:cl(D.cls))+")");}
  catch(e){toast(e.message||"Could not prepare the file");}};
["hcAttPrint","hcAttXls","hcMkPrint","hcMkXls","hcRange","hcHsPrint","hcHsXls"].forEach(a=>{if(typeof READ_ACTS!=="undefined")READ_ACTS.add(a);});

/* ---------- 5 · the page ---------- */
PAGES.hcopy={name:"Hard copies",icon:"doc",mod:"core",title:"Hard copies for the management",
  sub:"Print or download student attendance, a class's performance in every exam, and hostel students' performance.",
  view(){
    if(!HRK()&&S.role!=="principal")return note("HR only","This page is for the HR office.","red");
    const t=["marks","hostel"].includes(S.ui.hcT)?S.ui.hcT:"att";
    return `<div class="hc-page">${subtabs("hcT",[["att","Student attendance"],["marks","Class performance (marks)"],["hostel","Hostel students"]])}${filterBar()}${t==="marks"?marksView():t==="hostel"?hostelView():attView()}</div>`;
  }};
if(OFFICE_ROLES.hr){const g=OFFICE_ROLES.hr.menu[0][1];if(!g.includes("hcopy")){const i=g.indexOf("hdata");if(i>=0)g.splice(i,1,"hcopy");else g.push("hcopy");}}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.hcopy="Hard copies";
})();
