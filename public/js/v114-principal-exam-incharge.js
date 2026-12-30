/* v114 · Principal: assign the Exam work duty (exam in-charge). 28 Dec 2026, user's request.
   The simpler principal portal removed the Exams section, and faculty duties are otherwise
   Admin-only. This gives the principal ONE focused page to make a teacher the exam in-charge
   (duties.ew). That teacher then gets the "Exam work" section with every exam screen and can
   open/close marks entry, set exam timetables, allot halls and publish results.
   Server already allows a principal to write TEACHERS (rules.js W.TEACHERS=["principal","hr"]);
   only the Exam work duty is exposed here, nothing else. */
(function(){
"use strict";
if(typeof PAGES==="undefined"||typeof MENUS==="undefined")return;
const canP=()=>S.role==="principal"||(S.role==="office"&&S.okey==="admin");
const nrm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim();
const reD=()=>{if(typeof reDerive==="function")reDerive();else if(typeof deriveAll==="function")deriveAll();};
const save=()=>{if(typeof render==="function")render(true);if(typeof queueFlush==="function")queueFlush();};

PAGES.pexic={name:"Exam in-charge",icon:"cap",mod:"core",title:"Exam in-charge",
  sub:"Give a teacher the Exam work duty. They can then open marks entry, set exam timetables, allot halls and publish results.",
  view(){
    if(!canP())return note("Principal only","This page is for the principal.","red");
    const q=nrm(S.ui.exicQ);
    const T=TEACHERS.filter(t=>!t.left&&(!q||nrm(t.n+" "+t.id+" "+(t.subs||[]).join(" ")).includes(q))).sort((a,b)=>a.n.localeCompare(b.n));
    const cur=TEACHERS.filter(t=>(t.duties||{}).ew&&!t.left);
    return `${cur.length
        ?note("Exam in-charge now",cur.map(t=>esc(t.n)).join(", ")+". They open marks entry from their Exam work section.","ok")
        :note("No exam in-charge yet","Tick Exam work next to a teacher below. They can then open marks entry and run exams.","blue")}
      <div class="field cm-q"><label for="exic-q">Find a teacher</label><input id="exic-q" type="search" placeholder="Name, ID or subject" value="${esc(S.ui.exicQ||"")}" data-set="exicQ" autocomplete="off"></div>
      ${table(["Teacher","Class in-charge","Exam work"],T.map(t=>`<tr><td><b>${esc(t.n)}</b><div class="sub mono">${t.id} · ${esc((t.subs||[]).join(", ")||"—")}</div></td>
        <td>${t.ct?esc(cl(t.ct)):'<span class="sub">—</span>'}</td>
        <td><label class="cm-tog"><input type="checkbox" data-chg="exicTog" data-id="${t.id}"${(t.duties||{}).ew?" checked":""}><span class="vh">Exam work for ${esc(t.n)}</span></label></td></tr>`),620)}
      <p class="sub">Usually only one or two teachers need this. Every change is saved in History with your name.</p>`;
  }};

if(typeof ACT!=="undefined"){
  ACT.exicTog=(d,el)=>{
    if(!canP())return;
    const t=TEACHERS.find(x=>x.id===d.id);if(!t)return;
    t.duties=Object.assign({},t.duties);
    if(el.checked)t.duties.ew=true;else delete t.duties.ew;
    audit((el.checked?"Gave ":"Took back ")+"Exam work "+(el.checked?"to ":"from ")+t.n,"Staff only");
    toast(t.n+": Exam work "+(el.checked?"given · they can open marks entry and run exams":"taken back"));
    if(el.checked&&typeof message==="function")message(t.n,"You are now the Exam work in-charge. Open the Exam work section to set exam timetables, open marks entry, allot halls and publish results.","App","exam");
    reD();save();
  };
}

/* add it to the principal menu, next to the other faculty assignments (class in-charge, subject allotment) */
if(MENUS.principal){
  let g=MENUS.principal.find(x=>x[0]==="Faculty assignments")
      ||MENUS.principal.find(x=>x[0]==="Staff")
      ||MENUS.principal.find(x=>x[0]==="Teaching");
  if(!g){g=["Faculty assignments",[]];MENUS.principal.push(g);}
  if(!g[1].includes("pexic"))g[1].push("pexic");
}
if(typeof SHORT_NAMES!=="undefined")SHORT_NAMES.pexic="Exam in-charge";
})();
